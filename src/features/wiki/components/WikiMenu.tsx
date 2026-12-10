import { useEffect, useRef, useState, type ReactNode } from 'react'

// ────────────────────────────────────────────────────────
// Botão com menu suspenso (Tags, Ordem…). Fecha ao clicar fora ou apertar Esc.
// ────────────────────────────────────────────────────────

export interface WikiMenuOption<T extends string> {
  value: T
  label: string
  /** Número pequeno ao lado (quantas entradas). */
  count?: number
}

interface WikiMenuProps<T extends string> {
  /** Texto do botão (ex.: "Tags", "A → Z"). */
  label: ReactNode
  options: WikiMenuOption<T>[]
  value: T | null
  onChange: (value: T | null) => void
  /** Aparece no alto da lista e limpa a escolha (ex.: "Todas as tags"). */
  clearLabel?: string
  /** O botão fica destacado quando há algo escolhido. */
  active?: boolean
  ariaLabel: string
  align?: 'left' | 'right'
}

export function WikiMenu<T extends string>({ label, options, value, onChange, clearLabel, active, ariaLabel, align = 'left' }: WikiMenuProps<T>) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  return (
    <div className="wiki-menu" ref={box}>
      <button
        type="button"
        className={`wiki-menu__btn${active || open ? ' wiki-menu__btn--on' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((v) => !v)}
      >
        {label}
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && (
        <ul className={`wiki-menu__list wiki-menu__list--${align}`} role="listbox" aria-label={ariaLabel}>
          {clearLabel && (
            <li>
              <button type="button" role="option" aria-selected={value === null} className={value === null ? 'is-on' : ''} onClick={() => { onChange(null); setOpen(false) }}>
                {clearLabel}
              </button>
            </li>
          )}
          {options.map((o) => (
            <li key={o.value}>
              <button type="button" role="option" aria-selected={value === o.value} className={value === o.value ? 'is-on' : ''} onClick={() => { onChange(o.value); setOpen(false) }}>
                <span>{o.label}</span>
                {o.count !== undefined && <small>{o.count}</small>}
              </button>
            </li>
          ))}
          {options.length === 0 && <li className="wiki-menu__empty">Nada por aqui ainda.</li>}
        </ul>
      )}
    </div>
  )
}
