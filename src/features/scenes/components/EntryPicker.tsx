import { useEffect, useMemo, useRef, useState } from 'react'
import { kindInfo, type WikiEntry, type WikiKind } from '../../wiki/wikiPure'
import { WikiAvatar } from '../../wiki/components/WikiAvatar'
import { filterWikiForScene, kindsPresent } from '../scenesPure'
import { WIKI_KINDS } from '../../wiki/wikiPure'

// ────────────────────────────────────────────────────────
// Lista pra escolher uma entrada da Wiki (com busca e filtro por tipo). Aparece
// no lugar, logo abaixo do botão que a abriu.
// ────────────────────────────────────────────────────────

interface Props {
  entries:  WikiEntry[]
  /** Só estes tipos (ex.: só locais). */
  kinds?:   WikiKind[]
  /** Ids que não podem ser escolhidos (já estão na lista). */
  exclude?: Set<string>
  onPick:   (entry: WikiEntry) => void
  onClose:  () => void
  title?:   string
}

export function EntryPicker({ entries, kinds, exclude, onPick, onClose, title = 'Escolher da Wiki' }: Props) {
  const pool = useMemo(() => entries.filter((e) => (!kinds || kinds.includes(e.kind)) && !exclude?.has(e.id)), [entries, kinds, exclude])
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState<WikiKind | 'todos'>('todos')
  const rootRef = useRef<HTMLDivElement>(null)
  const present = useMemo(() => kindsPresent(pool), [pool])

  // Fecha com Esc ou ao clicar fora.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    const onDown = (e: MouseEvent) => { if (rootRef.current && !rootRef.current.contains(e.target as Node)) onClose() }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onDown) }
  }, [onClose])
  const shown = useMemo(() => filterWikiForScene(pool, query, kind).slice(0, 60), [pool, query, kind])

  return (
    <div ref={rootRef} className="entry-picker" role="dialog" aria-label={title}>
      <div className="entry-picker__head">
        <strong>{title}</strong>
        <button type="button" className="entry-picker__close" onClick={onClose} aria-label="Fechar">×</button>
      </div>
      <input className="entry-picker__search" type="search" autoFocus placeholder="Buscar pelo nome" value={query} onChange={(e) => setQuery(e.target.value)} />
      {present.length > 1 && (
        <div className="entry-picker__kinds">
          <button type="button" className={kind === 'todos' ? 'is-on' : ''} onClick={() => setKind('todos')}>Tudo</button>
          {present.map((k) => (
            <button key={k} type="button" className={kind === k ? 'is-on' : ''} onClick={() => setKind(k)}>{WIKI_KINDS.find((i) => i.id === k)?.plural}</button>
          ))}
        </div>
      )}
      <ul className="entry-picker__list">
        {shown.map((e) => (
          <li key={e.id} style={{ '--kind': kindInfo(e.kind).color } as React.CSSProperties}>
            <button type="button" onClick={() => onPick(e)}>
              <WikiAvatar entry={e} size={32} />
              <span><strong>{e.title}</strong><small>{kindInfo(e.kind).label}</small></span>
            </button>
          </li>
        ))}
        {shown.length === 0 && <li className="entry-picker__empty">{pool.length === 0 ? 'Não há mais entradas para escolher.' : 'Nada encontrado.'}</li>}
      </ul>
    </div>
  )
}

/** Campo que mostra a entrada escolhida e abre a lista pra trocar. */
export function EntryField({ entries, value, onChange, kinds, placeholder = 'Escolher…' }: {
  entries: WikiEntry[]
  value: string
  onChange: (id: string) => void
  kinds?: WikiKind[]
  placeholder?: string
}) {
  const [open, setOpen] = useState(false)
  const current = value ? entries.find((e) => e.id === value) : undefined
  return (
    <span className="entry-field">
      <button type="button" className="entry-field__btn" onClick={() => setOpen(true)}>
        {current ? <><WikiAvatar entry={current} size={20} /> {current.title}</> : value ? 'Entrada removida' : placeholder}
      </button>
      {open && <EntryPicker entries={entries} kinds={kinds} onPick={(e) => { onChange(e.id); setOpen(false) }} onClose={() => setOpen(false)} />}
    </span>
  )
}
