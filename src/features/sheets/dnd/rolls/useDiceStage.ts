import { useEffect, useState, type RefObject } from 'react'
import type { DiceStage } from '../../../dice3d/DiceStage'
import type { ThrowStyle } from '../../../dice3d/simulate'

// ────────────────────────────────────────────────────────
// Liga o palco 3D a um elemento da tela. O motor (Three.js + física) só é
// baixado na primeira vez, num pedaço separado do site. Sem WebGL ou com
// "reduzir movimento", `simple` fica true e a tela mostra o modo simples.
// Com `enabled` falso o palco não existe (cada palco é um contexto WebGL, e o
// navegador só aguenta poucos): quem fica o tempo todo na tela só liga o
// palco enquanto há o que rolar. Ao fechar, o palco não é destruído: fica
// guardado para o próximo painel (dice3d/stagePool.ts).
// ────────────────────────────────────────────────────────

export function useDiceStage(host: RefObject<HTMLElement | null>, style: ThrowStyle, enabled = true): { stage: DiceStage | null; simple: boolean } {
  const [stage, setStage] = useState<DiceStage | null>(null)
  const [simple, setSimple] = useState(false)

  useEffect(() => {
    if (!enabled) { setStage(null); return }
    let alive = true
    let release: (() => void) | null = null
    let timer = 0

    // Pega um palco. Só cai no modo simples (só o número) quando o aparelho realmente não tem WebGL ou pediu menos movimento:
    // se faltou contexto na hora (o navegador só aguenta uns 16), tenta de novo depois de soltar os palcos guardados, e se o
    // navegador derrubar o contexto do palco em uso, troca por um novo em vez de deixar a mesa vazia.
    const acquire = (attempt: number) => {
      void Promise.all([import('../../../dice3d/DiceStage'), import('../../../dice3d/stagePool')]).then(([m, pool]) => {
        if (!alive || !host.current) return
        if (!m.diceMotionAllowed()) { setSimple(true); return }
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

  return { stage, simple }
}
