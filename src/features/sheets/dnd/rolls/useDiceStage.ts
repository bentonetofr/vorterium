import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { DiceStage, RollOptions, StageDie } from '../../../dice3d/DiceStage'
import type { ThrowStyle } from '../../../dice3d/simulate'

// ────────────────────────────────────────────────────────
// Liga o palco 3D a um elemento da tela. O motor (Three.js + física) só é
// baixado na primeira vez, num pedaço separado do site. Sem WebGL, o palco
// desenha os dados em 2D (dice3d/flatPainter.ts); `simple` (só o número) fica
// para quando nem o código do palco consegue baixar.
// Com `enabled` falso o palco não existe (cada palco é um contexto WebGL, e o
// navegador só aguenta poucos): quem fica o tempo todo na tela só liga o
// palco enquanto há o que rolar. Ao fechar, o palco não é destruído: fica
// guardado para o próximo painel (dice3d/stagePool.ts).
// ────────────────────────────────────────────────────────

export interface DiceStageState {
  stage:  DiceStage | null
  simple: boolean
  /**
   * O palco na hora de rolar: espera ele ficar pronto (o motor baixa na primeira vez; até ~4,5 s) em vez de usar o que havia no
   * clique. Devolve null só no modo simples (ou se o palco não chegou a tempo): aí a tela mostra o número girando.
   */
  waitStage: () => Promise<DiceStage | null>
  /**
   * Joga os dados: espera o palco (waitStage) e rola; sem palco, gira um número de 1 a `fallback.max` por um instante e para em
   * `fallback.last`. Resolve quando os dados param (ou na hora, se a tela fechou). Todas as telas de rolagem usam este, em vez de
   * cada uma ter a sua cópia da espera e do número girando.
   */
  play: (dice: readonly StageDie[], opts: RollOptions, fallback: { max: number; last: number }) => Promise<void>
  /** O número girando do modo simples (null antes de rolar). */
  spin: number | null
  resetSpin: () => void
}

/** Quanto o número do modo simples gira antes de parar no resultado. */
const SPIN_MS = 900

export function useDiceStage(host: RefObject<HTMLElement | null>, style: ThrowStyle, enabled = true): DiceStageState {
  const [stage, setStage] = useState<DiceStage | null>(null)
  const [simple, setSimple] = useState(false)
  const [spin, setSpin] = useState<number | null>(null)
  const stageNow = useRef(stage)
  stageNow.current = stage
  const simpleNow = useRef(simple)
  simpleNow.current = simple
  const mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])

  const waitStage = useCallback(async () => {
    for (let i = 0; i < 60 && !stageNow.current && !simpleNow.current && mounted.current; i++) await new Promise((r) => setTimeout(r, 75))
    return stageNow.current
  }, [])

  const resetSpin = useCallback(() => setSpin(null), [])

  const play = useCallback(async (dice: readonly StageDie[], opts: RollOptions, fallback: { max: number; last: number }) => {
    const st = await waitStage()
    if (!mounted.current) return
    if (st) { await st.roll(dice, opts); return }
    await new Promise<void>((resolve) => {
      const end = performance.now() + SPIN_MS
      const tick = () => {
        if (!mounted.current) return resolve()
        if (performance.now() < end) { setSpin(1 + Math.floor(Math.random() * Math.max(2, fallback.max))); requestAnimationFrame(tick) }
        else { setSpin(fallback.last); resolve() }
      }
      tick()
    })
  }, [waitStage])

  useEffect(() => {
    if (!enabled) { setStage(null); return }
    let alive = true
    let release: (() => void) | null = null
    let timer = 0

    // Pega um palco (3D ou, sem WebGL, desenhado em 2D). Se faltou contexto na hora (o navegador só aguenta uns 16), o reaproveitamento
    // solta os palcos guardados e tenta de novo; se o navegador derrubar o contexto do palco em uso, troca por um novo em vez de deixar
    // a mesa vazia. Só cai no modo simples (só o número) se o código do palco não baixar.
    const acquire = (attempt: number) => {
      void Promise.all([import('../../../dice3d/DiceStage'), import('../../../dice3d/stagePool'), import('../../../dice3d/simulateAsync')]).then(([m, pool, sim]) => {
        if (!alive || !host.current) return
        if (!m.diceMotionAllowed()) { setSimple(true); return }
        // o trabalhador da física já sobe agora, antes da primeira rolagem
        sim.warmSimulation()
        try {
          const lease = pool.leaseStage(host.current, style)
          release = lease.release
          setSimple(false)
          setStage(lease.stage)
          lease.stage.onContextLost = () => {
            // dá um instante para o navegador devolver o contexto sozinho; se não voltar, troca o palco
            window.clearTimeout(timer)
            timer = window.setTimeout(() => {
              if (!alive || lease.stage.usable) return
              lease.release()
              release = null
              setStage(null)
              acquire(0)
            }, 400)
          }
        } catch {
          if (attempt < 4) { window.clearTimeout(timer); timer = window.setTimeout(() => acquire(attempt + 1), 400 * (attempt + 1)); return }
          setSimple(true)
        }
      }).catch(() => {
        if (!alive) return
        if (attempt < 2) { window.clearTimeout(timer); timer = window.setTimeout(() => acquire(attempt + 1), 800); return }
        setSimple(true)
      })
    }
    acquire(0)
    return () => { alive = false; window.clearTimeout(timer); release?.() }
  }, [host, style, enabled])

  return { stage, simple, waitStage, play, spin, resetSpin }
}
