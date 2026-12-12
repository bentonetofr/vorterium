import { simulateThrow, type SimOptions, type SimResult } from './simulate'
import type { DieKind } from './polyhedra'

// ────────────────────────────────────────────────────────
// Pede a física de um lançamento ao trabalhador (simWorker.ts), sem travar a página. Onde não há trabalhador (testes, navegador
// antigo, bloqueio do navegador) ou ele falhar/demorar demais, a conta é feita aqui mesmo, como sempre foi: o dado nunca deixa de rolar.
// ────────────────────────────────────────────────────────

/** Quanto se espera pelo trabalhador antes de fazer a conta aqui (o pior lançamento leva uns 400 ms; o primeiro ainda baixa o código). */
const WORKER_TIMEOUT_MS = 4000

interface Pending { resolve: (s: SimResult) => void; kinds: DieKind[]; opts: SimOptions; timer: number }

let worker: Worker | null = null
let broken = false
let nextId = 1
const pending = new Map<number, Pending>()

function fallback(p: Pending): void {
  window.clearTimeout(p.timer)
  p.resolve(simulateThrow(p.kinds, p.opts))
}

/** O trabalhador quebrou: tudo o que esperava por ele é calculado aqui, e os próximos lançamentos também. */
function giveUp(): void {
  broken = true
  try { worker?.terminate() } catch { /* já foi */ }
  worker = null
  const all = [...pending.values()]
  pending.clear()
  for (const p of all) fallback(p)
}

function getWorker(): Worker | null {
  if (broken || typeof Worker === 'undefined' || typeof window === 'undefined') return null
  if (worker) return worker
  try {
    worker = new Worker(new URL('./simWorker.ts', import.meta.url), { type: 'module', name: 'dados-fisica' })
  } catch {
    broken = true
    return null
  }
  worker.onmessage = (e: MessageEvent<{ id: number; sim?: SimResult; error?: string }>) => {
    const p = pending.get(e.data.id)
    if (!p) return
    pending.delete(e.data.id)
    window.clearTimeout(p.timer)
    if (e.data.sim) p.resolve(e.data.sim)
    else fallback(p)
  }
  worker.onerror = (e) => { e.preventDefault?.(); giveUp() }
  worker.onmessageerror = () => giveUp()
  return worker
}

/** A física de um lançamento (a mesma de simulateThrow), calculada fora da página sempre que dá. */
export function simulateThrowAsync(kinds: readonly DieKind[], opts: SimOptions): Promise<SimResult> {
  const w = getWorker()
  if (!w) return Promise.resolve(simulateThrow(kinds, opts))
  return new Promise<SimResult>((resolve) => {
    const id = nextId++
    const p: Pending = { resolve, kinds: [...kinds], opts: { ...opts, arena: { ...opts.arena } }, timer: 0 }
    p.timer = window.setTimeout(() => { if (pending.delete(id)) fallback(p) }, WORKER_TIMEOUT_MS)
    pending.set(id, p)
    try { w.postMessage({ id, kinds: p.kinds, opts: p.opts }) } catch { pending.delete(id); fallback(p) }
  })
}

/** Liga o trabalhador antes da primeira rolagem (baixa o código dele enquanto ninguém está rolando). */
export function warmSimulation(): void {
  getWorker()
}
