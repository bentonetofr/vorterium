import { useCallback, useEffect, useRef, useState, type MutableRefObject, type RefObject } from 'react'
import type { DiceShowcase } from '../dice3d/DiceShowcase'
import { skinsFor } from '../dice3d/skins'
import { useCollection } from '../collection/collectionService'
import { useFeatureAccess } from '../control/siteFeatures'

// ────────────────────────────────────────────────────────
// Liga a vitrine 3D (dice3d/DiceShowcase.ts) a uma lista de conjuntos de dados (Meus dados do D&D, do DaggerHeart e do Altherium):
// um d20 de cada conjunto girando no lugar do marcador dele. O motor só baixa na primeira vez; a vitrine usa a textura pequena das
// listas e fica guardada ao fechar (reabrir a aba mostra os dados na hora). Enquanto o dado de um conjunto não entrou, o marcador
// fica no lugar (o elemento ganha `data-die` quando o dado entra). Sem WebGL, `simple`: só os marcadores.
// ────────────────────────────────────────────────────────

export function useSkinShowcase(
  host: RefObject<HTMLElement | null>,
  pedestals: MutableRefObject<Map<string, HTMLElement>>,
  skinIds: readonly string[],
  /** Listas diferentes guardam vitrines diferentes (o tamanho dos dados muda). */
  key: string,
): { simple: boolean; setHover: (id: string | null) => void } {
  const showcase = useRef<DiceShowcase | null>(null)
  const [simple, setSimple] = useState(false)
  const skinKey = skinIds.join(',')

  useEffect(() => {
    let alive = true
    let release: (() => void) | null = null
    void Promise.all([import('../dice3d/DiceStage'), import('../dice3d/DiceShowcase'), import('../dice3d/dieMesh')]).then(([stageMod, showMod, meshMod]) => {
      if (!alive || !host.current) return
      if (!stageMod.diceStageSupported()) { setSimple(true); return }
      try {
        const lease = showMod.leaseShowcase(host.current, key, { atlas: meshMod.SHOWCASE_ATLAS })
        release = lease.release
        showcase.current = lease.showcase
        const items = skinKey.split(',').flatMap((id) => { const el = pedestals.current.get(id); return el ? [{ id, el }] : [] })
        void lease.showcase.show(items)
      } catch { setSimple(true) }
    }).catch(() => { if (alive) setSimple(true) })
    return () => { alive = false; showcase.current = null; release?.() }
  }, [host, pedestals, skinKey, key])

  const setHover = useCallback((id: string | null) => showcase.current?.setHover(id), [])
  return { simple, setHover }
}

/** Espera depois de o cartão de dados abrir, antes de preparar a vitrine (o cartão e o dado dele vêm primeiro). */
const WARM_DELAY_MS = 900

/**
 * Prepara a vitrine `key` em segundo plano enquanto o cartão de dados está aberto em outra aba (Rolagem): os dados dos conjuntos
 * desta conta vão sendo montados aos poucos, fora da tela, e quando a pessoa abre "Meus dados" eles já estão lá.
 */
export function useWarmSkinShowcase(key: string, enabled = true): void {
  const { unlocked } = useCollection()
  const skinKey = skinsFor(useFeatureAccess(), unlocked).map((s) => s.id).join(',')

  useEffect(() => {
    if (!enabled) return
    let alive = true
    let idle = 0
    const timer = window.setTimeout(() => {
      const go = () => {
        void Promise.all([import('../dice3d/DiceStage'), import('../dice3d/DiceShowcase'), import('../dice3d/dieMesh')]).then(([stageMod, showMod, meshMod]) => {
          if (!alive || !stageMod.diceStageSupported()) return
          showMod.warmShowcase(key, skinKey.split(','), { atlas: meshMod.SHOWCASE_ATLAS })
        }).catch(() => { /* a lista monta quando abrir */ })
      }
      if ('requestIdleCallback' in window) idle = window.requestIdleCallback(go, { timeout: 1500 })
      else go()
    }, WARM_DELAY_MS)
    return () => { alive = false; window.clearTimeout(timer); if (idle && 'cancelIdleCallback' in window) window.cancelIdleCallback(idle) }
  }, [key, skinKey, enabled])
}
