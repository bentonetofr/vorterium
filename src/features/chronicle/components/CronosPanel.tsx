import { Fragment, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { CampaignWithRole } from '../../../shared/types'
import { Loader } from '../../../shared/components/Loader'
import {
  EVENT_CATEGORIES, categoryInfo, eventStart, eventTense, filterEvents, formatWithWeekday, sortEvents, type TimelineEvent,
} from '../chroniclePure'
import { useChronicle } from '../useChronicle'
import { useEventActions, useNotice } from '../useEventActions'
import { EventCard } from './EventCard'
import { EventEditor } from './EventEditor'
import './Chronicle.css'

// ────────────────────────────────────────────────────────
// Aba Cronos: a linha do tempo do mundo. Os eventos em ordem, com a data de
// "hoje" marcada no meio. Passado de um lado, o que ainda vem do outro.
// ────────────────────────────────────────────────────────

export function CronosPanel({ campaign }: { campaign: CampaignWithRole }) {
  const canEdit = campaign.role === 'master' && !campaign.observer && !campaign.ghost
  const navigate = useNavigate()
  const { calendar: cfg, setEvents, events, entries, loading, error, reload } = useChronicle(campaign.id)
  const { notice, say } = useNotice()
  const actions = useEventActions(campaign.id, setEvents, say)

  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<string | null>(null)
  const [dir, setDir] = useState<'asc' | 'desc'>('asc')

  const today = cfg.today
  const shown = useMemo(() => sortEvents(filterEvents(events, { query, category }), dir), [events, query, category, dir])
  const hiddenCount = events.filter((e) => !e.published).length
  const usedCategories = useMemo(() => EVENT_CATEGORIES.filter((c) => events.some((e) => e.category === c.id)), [events])

  // Onde fica a marca "Hoje": antes do primeiro evento que ainda não é passado (ou, de trás pra frente, que não é futuro).
  const markerAt = useMemo(() => {
    const i = shown.findIndex((e) => {
      const t = eventTense(eventStart(e), today)
      return dir === 'asc' ? t !== 'passado' : t !== 'futuro'
    })
    return i === -1 ? shown.length : i
  }, [shown, today, dir])

  const openWiki = (id: string) => navigate(`/campanhas/${campaign.id}/wiki?e=${id}`)

  if (loading) return <Loader />
  if (error) return <div className="wiki-state"><p>{error}</p><button type="button" className="btn btn-ghost" onClick={() => void reload()}>Tentar de novo</button></div>

  const filtering = !!query.trim() || !!category
  const marker = (
    <li className="chron-now" aria-label="Hoje no mundo">
      <span className="chron-now__dot" aria-hidden="true" />
      <span className="chron-now__text">Hoje · {formatWithWeekday(cfg, today)}</span>
    </li>
  )

  const items: React.ReactNode[] = []
  let lastYear: number | null = null
  const row = (e: TimelineEvent) => {
    if (e.year !== lastYear) {
      lastYear = e.year
      items.push(
        <li key={`y${e.year}-${e.id}`} className="chron-year" aria-hidden="true">
          <span>{e.year}{cfg.yearSuffix ? ` ${cfg.yearSuffix}` : ''}</span>
        </li>,
      )
    }
    items.push(
      <li key={e.id} className="chron-item" style={{ '--cat': categoryInfo(e.category).color } as React.CSSProperties}>
        <span className="chron-item__dot" aria-hidden="true" />
        <EventCard
          event={e} cfg={cfg} today={today} entries={entries} canEdit={canEdit}
          onEdit={() => actions.setEditing({ event: e })}
          onTogglePublished={() => void actions.togglePublished(e)}
          onDelete={() => void actions.remove(e)}
          onOpenWiki={openWiki}
        />
      </li>,
    )
  }
  shown.forEach((e, i) => {
    if (i === markerAt) items.push(<Fragment key="now">{marker}</Fragment>)
    row(e)
  })
  if (markerAt >= shown.length) items.push(<Fragment key="now">{marker}</Fragment>)

  return (
    <div className="wiki-panel chron-panel">
      <header className="wiki-head">
        <div>
          <h3 className="wiki-head__title">Cronos</h3>
          <p className="wiki-head__sub">
            A linha do tempo de {campaign.name}
            {events.length > 0 ? ` · ${events.length} ${events.length === 1 ? 'evento' : 'eventos'}` : ''}
          </p>
        </div>
        {canEdit && (
          <div className="wiki-head__actions">
            {hiddenCount > 0 && (
              <button type="button" className="btn btn-ghost" onClick={() => void actions.publishAll(events)} title="Mostrar aos jogadores todos os eventos que ainda estão escondidos">
                Publicar todos <span className="wiki-head__n">{hiddenCount}</span>
              </button>
            )}
            <button type="button" className="btn btn-primary" onClick={() => actions.setEditing({ event: null, date: today })}>+ Novo evento</button>
          </div>
        )}
      </header>

      {notice && <p className="wiki-notice" role="status">{notice}</p>}

      {events.length === 0 ? (
        canEdit ? (
          <section className="wiki-welcome">
            <h4>Comece a história do mundo</h4>
            <p>Marque o que aconteceu: guerras, coroações, nascimentos, festivais. Cada evento tem uma data no calendário do seu mundo e pode ficar escondido até o grupo descobrir.</p>
            <div className="wiki-head__actions">
              <button type="button" className="btn btn-primary" onClick={() => actions.setEditing({ event: null, date: today })}>Criar o primeiro evento</button>
              <button type="button" className="btn btn-ghost" onClick={() => navigate(`/campanhas/${campaign.id}/calendario`)}>Montar o calendário</button>
            </div>
          </section>
        ) : (
          <div className="wiki-state">
            <p>O mestre ainda não liberou nenhum evento.</p>
            <small>Quando ele liberar, a história do mundo aparece aqui.</small>
          </div>
        )
      ) : (
        <>
          <div className="wiki-toolbar">
            <div className="wiki-search">
              <svg className="wiki-search__icon" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.75" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="m10.5 10.5 3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
              <input type="search" className="wiki-input" value={query} placeholder="Buscar eventos…" aria-label="Buscar no Cronos" onChange={(e) => setQuery(e.target.value)} />
            </div>
            <div className="wiki-seg" role="group" aria-label="Ordem">
              <button type="button" className={dir === 'asc' ? 'is-on' : ''} aria-pressed={dir === 'asc'} onClick={() => setDir('asc')}>Mais antigos primeiro</button>
              <button type="button" className={dir === 'desc' ? 'is-on' : ''} aria-pressed={dir === 'desc'} onClick={() => setDir('desc')}>Mais recentes primeiro</button>
            </div>
          </div>

          {usedCategories.length > 1 && (
            <div className="wiki-filters" role="group" aria-label="Filtrar por tipo">
              {usedCategories.map((c) => (
                <button
                  key={c.id} type="button" aria-pressed={category === c.id}
                  className={`wiki-filter${category === c.id ? ' wiki-filter--on' : ''}`}
                  style={{ '--kind': c.color } as React.CSSProperties}
                  onClick={() => setCategory(category === c.id ? null : c.id)}
                >
                  <span className="wiki-glyph" aria-hidden="true" />{c.label} <b>{events.filter((e) => e.category === c.id).length}</b>
                </button>
              ))}
              {filtering && <button type="button" className="wiki-clear" onClick={() => { setQuery(''); setCategory(null) }}>Limpar filtros</button>}
            </div>
          )}

          {shown.length === 0 ? (
            <div className="wiki-state"><p>Nenhum evento com esses filtros.</p></div>
          ) : (
            <ol className="chron-timeline">{items}</ol>
          )}
        </>
      )}

      {actions.editing && canEdit && (
        <EventEditor
          cfg={cfg}
          event={actions.editing.event}
          initialDate={actions.editing.date}
          entries={entries}
          onSave={actions.save}
          onClose={() => actions.setEditing(null)}
        />
      )}
    </div>
  )
}
