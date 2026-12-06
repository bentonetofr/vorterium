import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { BETINHA_SKIN, DICE_SKINS, getSkin } from '../dice3d/skins'
import { achievementForSkin, achievementOf, didOf } from './achievements'
import type { UnlockInfo } from './collectionService'
import { TIER_COLOR, TIER_LABEL } from './tiers'
import './SkinTip.css'

// ────────────────────────────────────────────────────────
// O cardzinho que aparece quando o mouse (ou o foco) está em cima de um conjunto de dados: a raridade e, nos da coleção,
// o que a pessoa fez pra ganhar e quando. Os iniciais e o exclusivo dizem de onde vêm. Vai pra fora da janela (portal),
// então nenhuma lista com rolagem ou janela flutuante o corta.
// ────────────────────────────────────────────────────────

interface Anchor { id: string; el: HTMLElement }

/** Liga o cardzinho a uma lista de conjuntos: `bind(id, hover)` devolve os eventos do botão (e ainda chama `hover` do dado 3D). */
export function useSkinTip() {
  const [anchor, setAnchor] = useState<Anchor | null>(null)

  const bind = useCallback((id: string, hover?: (id: string | null) => void) => ({
    onMouseEnter: (e: MouseEvent<HTMLElement>) => { hover?.(id); setAnchor({ id, el: e.currentTarget }) },
    onMouseLeave: () => { hover?.(null); setAnchor(null) },
    onFocus: (e: FocusEvent<HTMLElement>) => { hover?.(id); setAnchor({ id, el: e.currentTarget }) },
    onBlur: () => { hover?.(null); setAnchor(null) },
  }), [])

  // rolar a lista ou mexer na janela solta o cardzinho do lugar: some
  useEffect(() => {
    if (!anchor) return
    const close = () => setAnchor(null)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => { window.removeEventListener('scroll', close, true); window.removeEventListener('resize', close) }
  }, [anchor])

  return { bind, anchor }
}

const dateOf = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })
}

/** O que dizer de um conjunto: [selo, título da origem, texto]. */
function describe(id: string, info: ReadonlyMap<string, UnlockInfo>): { badge: string; title: string; text: string; date: string | null } {
  const skin = getSkin(id)
  if (skin.tier) {
    const got = info.get(id)
    const ach = (got && achievementOf(got.achievement)) || achievementForSkin(id)
    return {
      badge: TIER_LABEL[skin.tier],
      title: ach?.title ?? 'Conquista da coleção',
      text: (ach && didOf(ach.id)) ?? 'Ganho por uma conquista da coleção.',
      date: got ? dateOf(got.at) : null,
    }
  }
  if (skin.exclusive || skin.id === BETINHA_SKIN) return { badge: 'Exclusivo', title: 'Presente dos betas', text: 'Liberado só para quem testou o D&D no começo.', date: null }
  if (DICE_SKINS.some((s) => s.id === id)) return { badge: 'Inicial', title: 'Dado inicial', text: 'Todo jogador já começa com ele.', date: null }
  return { badge: '', title: '', text: '', date: null }
}

export function SkinTip({ anchor, info }: { anchor: Anchor | null; info: ReadonlyMap<string, UnlockInfo> }) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number; below: boolean } | null>(null)

  useLayoutEffect(() => {
    if (!anchor || !ref.current) { setPos(null); return }
    const r = anchor.el.getBoundingClientRect()
    const w = ref.current.offsetWidth, h = ref.current.offsetHeight
    const left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), window.innerWidth - w - 8)
    const below = r.top - h - 12 < 8
    setPos({ left, top: below ? r.bottom + 10 : r.top - h - 10, below })
  }, [anchor])

  if (!anchor) return null
  const skin = getSkin(anchor.id)
  const d = describe(anchor.id, info)
  if (!d.badge) return null
  const [c1, c2] = TIER_COLOR[skin.tier ?? 'comum']
  const plain = !skin.tier

  return createPortal(
    <div ref={ref} className={`stip${plain ? ' stip--plain' : ''}${pos ? '' : ' stip--measure'}`} role="tooltip" data-below={pos?.below ? 'true' : undefined}
      style={{ left: pos?.left ?? 0, top: pos?.top ?? 0, ['--tc' as string]: c1, ['--tc2' as string]: c2 }}>
      <div className="stip__head">
        <strong className="stip__name">{skin.name}</strong>
        <span className="stip__badge">{d.badge}</span>
      </div>
      <p className="stip__how"><span className="stip__title">{d.title}</span>{d.text}</p>
      {d.date && <p className="stip__date">Ganho em {d.date}</p>}
    </div>,
    document.body,
  )
}
