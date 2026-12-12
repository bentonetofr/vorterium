import { DiceStage, markWebglBroken, webglAvailable } from './DiceStage'
import type { ThrowStyle } from './simulate'

// ────────────────────────────────────────────────────────
// Reaproveitamento dos palcos 3D. Cada painel de rolagem (a própria, a dos outros jogadores, o dano...) pedia um palco novo e o
// destruía ao fechar; montar um palco (renderizador WebGL, mapa de ambiente, sombras, shaders) leva uns 150 ms de página travada,
// e quando vários jogadores rolavam juntos eram dezenas dessas travadas seguidas. Agora o palco usado fica guardado, fora da tela,
// por um tempo, e o próximo painel do mesmo estilo o pega pronto. Fica no máximo um palco guardado por estilo (cada um é um
// contexto WebGL, e o navegador só aguenta poucos), e some sozinho se ninguém o pedir.
// ────────────────────────────────────────────────────────

/** Quanto tempo um palco guardado espera por outro painel antes de ser destruído. */
export const PARKED_MS = 45_000

interface Parked { stage: DiceStage; timer: number }
const parked = new Map<ThrowStyle, Parked>()

export interface StageLease {
  stage: DiceStage
  /** Devolve o palco (ele fica guardado para o próximo painel). Pode chamar mais de uma vez. */
  release: () => void
}

/** Pega um palco do estilo pedido, já montado se houver um guardado. */
export function leaseStage(host: HTMLElement, style: ThrowStyle): StageLease {
  let stage: DiceStage | null = null
  const hit = parked.get(style)
  if (hit) {
    window.clearTimeout(hit.timer)
    parked.delete(style)
    if (hit.stage.usable) { stage = hit.stage; stage.attach(host) } else hit.stage.dispose()
  }
  if (!stage) {
    if (!webglAvailable()) stage = new DiceStage(host, style, { flat: true })
    else {
      try { stage = new DiceStage(host, style) } catch {
        // sem contexto WebGL livre: solta os palcos guardados (que só estavam esperando) e tenta de novo
        disposeParkedStages()
        try { stage = new DiceStage(host, style) } catch {
          // o WebGL não funciona de verdade neste aparelho: os dados são desenhados em 2D (nunca só o número)
          markWebglBroken()
          stage = new DiceStage(host, style, { flat: true })
        }
      }
    }
  }
  const mine = stage
  let released = false
  return {
    stage: mine,
    release: () => {
      if (released) return
      released = true
      if (!mine.usable) { mine.dispose(); return }
      mine.park()
      // um palco só por estilo: se já tem outro guardado, o mais antigo sai
      const old = parked.get(style)
      if (old) { window.clearTimeout(old.timer); old.stage.dispose() }
      const timer = window.setTimeout(() => { if (parked.get(style)?.stage === mine) parked.delete(style); mine.dispose() }, PARKED_MS)
      parked.set(style, { stage: mine, timer })
    },
  }
}

/** Quantos palcos estão guardados (para testes e medições). */
export function parkedCount(): number { return parked.size }

/** Destrói todos os palcos guardados (ex.: ao sair da campanha). */
export function disposeParkedStages(): void {
  for (const [, p] of parked) { window.clearTimeout(p.timer); p.stage.dispose() }
  parked.clear()
}
