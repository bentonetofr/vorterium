import { simulateThrow, type SimOptions } from './simulate'
import type { DieKind } from './polyhedra'

// ────────────────────────────────────────────────────────
// A física dos dados num trabalhador separado (Web Worker): a conta inteira de um lançamento leva de 10 a 400 ms, e na página ela
// travava tudo (o botão, o painel abrindo, a rolagem dos outros) antes de o dado sair da mão. Aqui ela roda ao lado, sem travar nada.
// ────────────────────────────────────────────────────────

interface Ask { id: number; kinds: DieKind[]; opts: SimOptions }
interface WorkerScope {
  onmessage: ((e: MessageEvent<Ask>) => void) | null
  postMessage: (msg: unknown, transfer?: Transferable[]) => void
}

const scope = self as unknown as WorkerScope

scope.onmessage = (e) => {
  const { id, kinds, opts } = e.data
  try {
    const sim = simulateThrow(kinds, opts)
    // cada gravação vira um bloco próprio, do tamanho certo, e vai sem cópia
    const frames = sim.frames.map((f) => f.slice())
    scope.postMessage({ id, sim: { ...sim, frames } }, frames.map((f) => f.buffer))
  } catch (err) {
    scope.postMessage({ id, error: err instanceof Error ? err.message : String(err) })
  }
}
