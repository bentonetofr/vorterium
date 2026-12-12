import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import type { DiceStage } from '../../../dice3d/DiceStage'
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
}

export function useDiceStage(host: RefObject<HTMLElement | null>, style: ThrowStyle, enabled = true): DiceStageState {
  const [stage, setStage] = useState<DiceStage | null>(null)
  const [simple, setSimple] = useState(false)
  const stageNow = useRef(stage)
  stageNow.current = stage
  const simpleNow = useRef(simple)
  simpleNow.current = simple
  const waitStage = useCallback(async () => {
    for (let i = 0; i < 60 && !stageNow.current && !simpleNow.current; i++) await new Promise((r) => setTimeout(r, 75))
    return stageNow.current
  }, [])

  useEffect(() => {
    if (!enabled) { setStage(null); return }
    let alive = true
    let release: (() => void) | null = null
    let timer = 0

    // Pega um palco. Só cai no modo simples (só o número) quando o aparelho realmente não tem WebGL ou pediu menos movimento:
    // se faltou contexto na hora (o navegador só aguenta uns 16), tenta de novo depois de soltar os palcos guardados, e se o
    // navegador derrubar o contexto do palco em uso, troca por um novo em vez de deixar a mesa vazia.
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

  return { stage, simple, waitStage }
}
