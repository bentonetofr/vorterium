import {
  useCallback, useEffect, useId, useLayoutEffect, useRef, useState,
  type CSSProperties, type KeyboardEvent, type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { Presence } from './Presence'
import './Menu.css'

// ────────────────────────────────────────────────────────
// Menu "⋯" do site (docs/redesign/proposta.md 4.4): um botão que abre uma
// lista de ações. Um só molde para o site inteiro (classe .menu).
//
// Teclado (padrão menu button da WAI-ARIA): Enter/Espaço/↓ abrem no primeiro
// item, ↑ abre no último; dentro, ↑/↓/Home/End andam, Enter/Espaço escolhem,
// Esc fecha e devolve o foco ao botão, Tab fecha. A lista vai por portal para
// o <body> (não é cortada por overflow) e abre para cima quando não cabe.
//
// Selo herdado: se algum item tem `badge`, o botão que abre o menu mostra o
// selo também (a novidade não fica escondida dentro do "⋯").
// ────────────────────────────────────────────────────────

export interface MenuItem {
  id: string
  label: string
  onSelect: () => void
  icon?: ReactNode
  /** Ação destrutiva: aparece em vermelho. */
  danger?: boolean
  disabled?: boolean
  /** Novidade neste item (número ou true para um ponto). */
  badge?: number | boolean
}

interface MenuProps {
  items: MenuItem[]
  /** Nome do botão para leitor de tela (o botão mostra só "⋯" se não houver `trigger`). */
  label: string
  /** Conteúdo do botão; padrão: "⋯". */
  trigger?: ReactNode
  /** Classes extras do botão (padrão: .btn .btn-quiet .btn-icon .btn-sm). */
  triggerClassName?: string
  /** Lado em que a lista se alinha ao botão. */
  align?: 'start' | 'end'
}

const GAP = 6
const MAX_HEIGHT = 320

interface Placement { left: number; top?: number; bottom?: number; minWidth: number }

export function Menu({ items, label, trigger, triggerClassName, align = 'end' }: MenuProps) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [placement, setPlacement] = useState<Placement | null>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])
  const menuId = useId()

  const enabled = items.map((it, i) => (it.disabled ? -1 : i)).filter((i) => i >= 0)
  const inherited = items.reduce<number | boolean>((acc, it) => {
    if (typeof it.badge === 'number') return (typeof acc === 'number' ? acc : 0) + it.badge
    if (it.badge) return acc === false ? true : acc
    return acc
  }, false)

  const place = useCallback(() => {
    const b = buttonRef.current
    if (!b) return
    const r = b.getBoundingClientRect()
    const below = window.innerHeight - r.bottom
    const up = below < Math.min(MAX_HEIGHT, 44 * items.length + 16) && r.top > below
    const left = align === 'end' ? r.right : r.left
    setPlacement({
      left,
      minWidth: Math.max(r.width, 200),
      ...(up ? { bottom: window.innerHeight - r.top + GAP } : { top: r.bottom + GAP }),
    })
  }, [align, items.length])

  const openAt = (index: number) => {
    place()
    setOpen(true)
    setActive(index)
  }

  const close = (focusButton = true) => {
    setOpen(false)
    setActive(-1)
    if (focusButton) buttonRef.current?.focus()
  }

  useLayoutEffect(() => {
    if (!open) return
    place()
    const onWin = () => place()
    window.addEventListener('resize', onWin)
    window.addEventListener('scroll', onWin, true)
    return () => { window.removeEventListener('resize', onWin); window.removeEventListener('scroll', onWin, true) }
  }, [open, place])

  // foco segue o item ativo
  useEffect(() => {
    if (open && active >= 0) itemRefs.current[active]?.focus()
  }, [open, active])

  // clique fora fecha
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (buttonRef.current?.contains(t) || listRef.current?.contains(t)) return
      close(false)
    }
    document.addEventListener('pointerdown', onDown, true)
    return () => document.removeEventListener('pointerdown', onDown, true)
  }, [open])

  const move = (dir: 1 | -1) => {
    if (!enabled.length) return
    const pos = enabled.indexOf(active)
    const next = pos < 0 ? (dir === 1 ? 0 : enabled.length - 1) : (pos + dir + enabled.length) % enabled.length
    setActive(enabled[next])
  }

  const onButtonKey = (e: KeyboardEvent) => {
    if (open && e.key === 'Escape') { e.preventDefault(); close(); return }
    if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openAt(enabled[0] ?? -1) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); openAt(enabled[enabled.length - 1] ?? -1) }
  }

  const onListKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1) }
    else if (e.key === 'Home') { e.preventDefault(); setActive(enabled[0] ?? -1) }
    else if (e.key === 'End') { e.preventDefault(); setActive(enabled[enabled.length - 1] ?? -1) }
    else if (e.key === 'Escape') { e.preventDefault(); close() }
    else if (e.key === 'Tab') close(false)
  }

  const choose = (it: MenuItem) => {
    if (it.disabled) return
    close()
    it.onSelect()
  }

  const style: CSSProperties | undefined = placement
    ? {
        left: placement.left,
        top: placement.top,
        bottom: placement.bottom,
        minWidth: placement.minWidth,
        transform: align === 'end' ? 'translateX(-100%)' : undefined,
      }
    : undefined

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={triggerClassName ?? 'btn btn-quiet btn-icon btn-sm menu__trigger'}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => (open ? close(false) : openAt(-1))}
        onKeyDown={onButtonKey}
      >
        {trigger ?? <span aria-hidden="true">⋯</span>}
        {inherited !== false && (
          <span className="menu__badge" aria-label={typeof inherited === 'number' ? `${inherited} novidades` : 'novidade'}>
            {typeof inherited === 'number' ? inherited : ''}
          </span>
        )}
      </button>
      {createPortal(
        <Presence show={open} exitMs={150}>
          {(state) => (
            <div ref={listRef} id={menuId} className="menu" data-state={state} role="menu" aria-label={label} style={style} onKeyDown={onListKey}>
              {items.map((it, i) => (
                <button
                  key={it.id}
                  ref={(el) => { itemRefs.current[i] = el }}
                  type="button"
                  role="menuitem"
                  tabIndex={i === active ? 0 : -1}
                  disabled={it.disabled}
                  className={`menu__item${it.danger ? ' menu__item--danger' : ''}`}
                  onClick={() => choose(it)}
                  onPointerEnter={() => { if (!it.disabled) setActive(i) }}
                >
                  {it.icon && <span className="menu__icon" aria-hidden="true">{it.icon}</span>}
                  <span className="menu__label">{it.label}</span>
                  {it.badge ? <span className="menu__item-badge">{typeof it.badge === 'number' ? it.badge : ''}</span> : null}
                </button>
              ))}
            </div>
          )}
        </Presence>,
        document.body,
      )}
    </>
  )
}
