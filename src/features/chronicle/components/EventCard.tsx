import { useState } from 'react'
import { WikiBody } from '../../wiki/components/WikiBody'
import { kindInfo, type WikiEntry } from '../../wiki/wikiPure'
import {
  categoryInfo, eventEnd, eventStart, eventTense, formatDate, formatShort,
  type CalendarConfig, type CalendarDate, type TimelineEvent,
} from '../chroniclePure'

// ────────────────────────────────────────────────────────
// Cartão de um evento (Calendário e Cronos). Clicar abre os detalhes.
// ────────────────────────────────────────────────────────

interface EventCardProps {
  event: TimelineEvent
  cfg: CalendarConfig
  today: CalendarDate
  entries: WikiEntry[]
  canEdit: boolean
  /** Já começa aberto (usado no painel do dia). */
  startOpen?: boolean
  /** Esconde a data (quando ela já está no título do bloco). */
  hideDate?: boolean
  onEdit: () => void
  onTogglePublished: () => void
  onDelete: () => void
  onOpenWiki: (id: string) => void
}

export function EventCard({ event, cfg, today, entries, canEdit, startOpen, hideDate, onEdit, onTogglePublished, onDelete, onOpenWiki }: EventCardProps) {
  const [open, setOpen] = useState(!!startOpen)
  const cat = categoryInfo(event.category)
  const tense = eventTense(eventStart(event), today)
  const end = eventEnd(event)
  const linked = event.wiki_entry_id ? entries.find((e) => e.id === event.wiki_entry_id) : undefined
  const hasBody = event.body.replace(/<[^>]*>/g, '').trim().length > 0
  const when = end ? `${formatShort(cfg, eventStart(event))} → ${formatShort(cfg, end)}` : formatDate(cfg, eventStart(event))

  return (
    <article className={`chron-card${open ? ' is-open' : ''}${tense === 'futuro' ? ' is-future' : ''}${!event.published ? ' is-hidden' : ''}`} style={{ '--cat': cat.color } as React.CSSProperties}>
      <button type="button" className="chron-card__head" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="chron-card__meta">
          <span className="chron-card__cat"><span className="wiki-glyph" aria-hidden="true" style={{ '--kind': cat.color } as React.CSSProperties} />{cat.label}</span>
          {!hideDate && <span className="chron-card__when">{when}</span>}
          {tense === 'futuro' && <span className="chron-tag">Ainda por vir</span>}
          {tense === 'hoje' && <span className="chron-tag chron-tag--now">Agora</span>}
          {canEdit && !event.published && <span className="chron-tag chron-tag--hidden">Escondido</span>}
        </span>
        <span className="chron-card__title">{event.title}</span>
        {event.summary && <span className="chron-card__sum">{event.summary}</span>}
      </button>

      {open && (
        <div className="chron-card__more">
          {hasBody ? <WikiBody text={event.body} entries={entries} onOpen={onOpenWiki} /> : !event.summary && <p className="wiki-hint">Sem mais detalhes.</p>}
          {end && hideDate && <p className="wiki-hint">Até {formatDate(cfg, end)}</p>}
          {linked && (
            <button type="button" className="chron-wiki" style={{ '--kind': kindInfo(linked.kind).color } as React.CSSProperties} onClick={() => onOpenWiki(linked.id)}>
              <span className="wiki-glyph wiki-glyph--sm" aria-hidden="true" />{linked.title}<small>{kindInfo(linked.kind).label}</small>
            </button>
          )}
          {canEdit && (
            <div className="chron-card__actions">
              <button type="button" className="btn btn-ghost btn-sm" onClick={onEdit}>Editar</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={onTogglePublished}>{event.published ? 'Esconder dos jogadores' : 'Mostrar aos jogadores'}</button>
              <button type="button" className="btn btn-ghost btn-sm chron-card__danger" onClick={onDelete}>Apagar</button>
            </div>
          )}
        </div>
      )}
    </article>
  )
}
