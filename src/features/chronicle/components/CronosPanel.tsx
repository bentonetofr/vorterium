import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { CampaignWithRole } from '../../../shared/types'
import { Loader } from '../../../shared/components/Loader'
import { confirmDialog, promptDialog } from '../../../shared/components/dialogs'
import { EVENT_CATEGORIES, TIMELINE_NAME_MAX, filterEvents, type PartialDate } from '../chroniclePure'
import { adoptOrphanEvents, createTimeline, deleteTimeline, updateTimeline } from '../chronicleService'
import { useChronicle } from '../useChronicle'
import { useEventActions, useNotice } from '../useEventActions'
import { EventCard } from './EventCard'
import { EventEditor } from './EventEditor'
import { TimelineCanvas, type TimelineCanvasHandle } from './TimelineCanvas'
import './Chronicle.css'

// ────────────────────────────────────────────────────────
// Aba Cronos: linhas do tempo na horizontal. Cada campanha pode ter várias
// ("História do mundo", "Os vilões"…); o mestre escolhe quais os jogadores veem.
// ────────────────────────────────────────────────────────

type MenuName = 'more' | 'filters' | null

const lastKey = (campaignId: string) => `vorterium.cronos.${campaignId}`

export function CronosPanel({ campaign }: { campaign: CampaignWithRole }) {
  const canEdit = campaign.role === 'master' && !campaign.observer && !campaign.ghost
  const navigate = useNavigate()
  const {
    calendar: cfg, setEvents, events, entries, timelines, setTimelines, timelinesFailed, loading, error, reload,
  } = useChronicle(campaign.id)
  const { notice, say } = useNotice()
  const actions = useEventActions(campaign.id, setEvents, say)
  const canvas = useRef<TimelineCanvasHandle>(null)
  const barRef = useRef<HTMLElement>(null)

  const [timelineId, setTimelineId] = useState<string | null>(() => {
    try { return localStorage.getItem(lastKey(campaign.id)) } catch { return null }
  })
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [menu, setMenu] = useState<MenuName>(null)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<string | null>(null)

  // A linha aberta precisa existir; se não, abre a primeira.
  const current = timelines.find((t) => t.id === timelineId) ?? timelines[0] ?? null
  useEffect(() => {
    if (current && current.id !== timelineId) setTimelineId(current.id)
  }, [current, timelineId])
  const choose = (id: string) => {
    setTimelineId(id); setSelectedId(null); setMenu(null)
    try { localStorage.setItem(lastKey(campaign.id), id) } catch { /* sem armazenamento: tudo bem */ }
  }

  // Fecha os menus ao clicar fora ou apertar Esc.
  useEffect(() => {
    if (!menu) return
    const onDown = (e: PointerEvent) => { if (!barRef.current?.contains(e.target as Node)) setMenu(null) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(null) }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey) }
  }, [menu])

  const mine = useMemo(() => (current ? events.filter((e) => e.timeline_id === current.id) : []), [events, current])
  const shown = useMemo(() => filterEvents(mine, { query, category }), [mine, query, category])
  const usedCategories = useMemo(() => EVENT_CATEGORIES.filter((c) => mine.some((e) => e.category === c.id)), [mine])
  const hiddenCount = mine.filter((e) => !e.published).length
  const selected = shown.find((e) => e.id === selectedId) ?? null
  const filtering = !!query.trim() || !!category

  const openWiki = (id: string) => navigate(`/campanhas/${campaign.id}/wiki?e=${id}`)
  const newEvent = useCallback((date?: PartialDate) => {
    actions.setEditing({ event: null, date: date ?? cfg.today })
  }, [actions, cfg.today])

  async function addTimeline() {
    setMenu(null)
    const name = await promptDialog({
      title: 'Nova linha do tempo',
      label: 'Nome',
      placeholder: 'Ex.: História do mundo, Os vilões',
      initial: timelines.length === 0 ? 'História do mundo' : '',
      maxLength: TIMELINE_NAME_MAX,
      confirmLabel: 'Criar',
    })
    if (!name) return
    try {
      const created = await createTimeline(campaign.id, name, timelines.length)
      setTimelines((prev) => [...prev, created])
      choose(created.id)
      if (timelines.length === 0) {
        const n = await adoptOrphanEvents(campaign.id, created.id).catch(() => 0)
        if (n > 0) {
          setEvents((prev) => prev.map((e) => (e.timeline_id ? e : { ...e, timeline_id: created.id })))
          say(`${n} ${n === 1 ? 'evento do Calendário veio' : 'eventos do Calendário vieram'} para esta linha.`)
        }
      }
    } catch (err) { say(err instanceof Error ? err.message : 'Não foi possível criar.') }
  }

  async function rename() {
    if (!current) return
    setMenu(null)
    const name = await promptDialog({ title: 'Renomear linha do tempo', label: 'Nome', initial: current.name, maxLength: TIMELINE_NAME_MAX, confirmLabel: 'Salvar' })
    if (!name || name === current.name) return
    try {
      await updateTimeline(current.id, { name })
      setTimelines((prev) => prev.map((t) => (t.id === current.id ? { ...t, name } : t)))
    } catch (err) { say(err instanceof Error ? err.message : 'Não foi possível renomear.') }
  }

  async function togglePublished() {
    if (!current) return
    setMenu(null)
    try {
      await updateTimeline(current.id, { published: !current.published })
      setTimelines((prev) => prev.map((t) => (t.id === current.id ? { ...t, published: !current.published } : t)))
      say(current.published ? 'Linha escondida dos jogadores.' : 'Agora os jogadores veem esta linha.')
    } catch (err) { say(err instanceof Error ? err.message : 'Não foi possível mudar.') }
  }

  async function removeTimeline() {
    if (!current) return
    setMenu(null)
    const n = mine.length
    const ok = await confirmDialog({
      title: 'Apagar linha do tempo',
      message: n > 0
        ? `Apagar "${current.name}"? Os ${n} ${n === 1 ? 'evento dela' : 'eventos dela'} também serão apagados. Não tem como desfazer.`
        : `Apagar "${current.name}"? Não tem como desfazer.`,
      tone: 'danger',
      confirmLabel: 'Apagar',
    })
    if (!ok) return
    try {
      await deleteTimeline(current.id)
      setTimelines((prev) => prev.filter((t) => t.id !== current.id))
      setEvents((prev) => prev.filter((e) => e.timeline_id !== current.id))
      setSelectedId(null)
      say('Linha do tempo apagada.')
    } catch (err) { say(err instanceof Error ? err.message : 'Não foi possível apagar.') }
  }

  if (loading) return <Loader />
  if (error) return <div className="wiki-state"><p>{error}</p><button type="button" className="btn btn-ghost" onClick={() => void reload()}>Tentar de novo</button></div>
  if (timelinesFailed) {
    return (
      <div className="wiki-state">
        <p>Não foi possível acessar as linhas do tempo.</p>
        <small>Confira se a migration 20240253 já rodou.</small>
        <button type="button" className="btn btn-ghost" onClick={() => void reload()}>Tentar de novo</button>
      </div>
    )
  }

  const brand = (
    <div className="chron-h__brand">
      <h3>Cronos<span>.</span></h3>
      <span className="chron-h__camp">{campaign.name}</span>
    </div>
  )

  if (!current) {
    return (
      <div className="chron-h chron-h--empty">
        <header className="chron-h__bar">{brand}</header>
        <div className="chron-h__welcome">
          {canEdit ? (
            <>
              <h4>Crie a primeira linha do tempo</h4>
              <p>Cada linha conta uma história: o mundo inteiro, os vilões, a vida de um personagem. Os eventos ficam presos a ela e você escolhe o que os jogadores veem.</p>
              <button type="button" className="btn btn-primary" onClick={() => void addTimeline()}>Criar linha do tempo</button>
              {events.length > 0 && <small>Os {events.length} eventos do Calendário vão para ela.</small>}
            </>
          ) : (
            <>
              <h4>Nada por aqui ainda</h4>
              <p>O mestre ainda não liberou nenhuma linha do tempo.</p>
            </>
          )}
        </div>
        {notice && <p className="chron-h__toast" role="status">{notice}</p>}
      </div>
    )
  }

  return (
    <div className="chron-h">
      <TimelineCanvas
        ref={canvas}
        cfg={cfg}
        events={shown}
        today={cfg.today}
        canEdit={canEdit}
        selectedId={selected?.id ?? null}
        onSelect={setSelectedId}
        onCreateAt={newEvent}
        resetKey={current.id}
      />

      <header className="chron-h__bar" ref={barRef}>
        {brand}

        <label className="chron-h__select">
          <span className="sr-only">Linha do tempo</span>
          <select value={current.id} onChange={(e) => choose(e.target.value)} aria-label="Linha do tempo">
            {timelines.map((t) => <option key={t.id} value={t.id}>{t.name}{canEdit && !t.published ? ' (escondida)' : ''}</option>)}
          </select>
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="m2.5 4.5 3.5 3.5 3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </label>

        {canEdit && (
          <button type="button" className="chron-h__icon" onClick={() => void addTimeline()} aria-label="Nova linha do tempo" title="Nova linha do tempo">
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M9 3.5v11M3.5 9h11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
          </button>
        )}

        {canEdit && (
          <div className="chron-h__menuwrap">
            <button type="button" className="chron-h__icon" aria-haspopup="menu" aria-expanded={menu === 'more'} aria-label="Mais ações" onClick={() => setMenu(menu === 'more' ? null : 'more')}>
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="4" r="1.5" fill="currentColor" /><circle cx="9" cy="9" r="1.5" fill="currentColor" /><circle cx="9" cy="14" r="1.5" fill="currentColor" /></svg>
            </button>
            {menu === 'more' && (
              <div className="chron-h__menu" role="menu">
                <button type="button" role="menuitem" onClick={() => { setMenu(null); newEvent() }}>Novo evento</button>
                <button type="button" role="menuitem" onClick={() => void rename()}>Renomear</button>
                <button type="button" role="menuitem" onClick={() => void togglePublished()}>{current.published ? 'Esconder dos jogadores' : 'Mostrar aos jogadores'}</button>
                {hiddenCount > 0 && <button type="button" role="menuitem" onClick={() => { setMenu(null); void actions.publishAll(mine) }}>Liberar os {hiddenCount} eventos escondidos</button>}
                <button type="button" role="menuitem" onClick={() => { setMenu(null); navigate(`/campanhas/${campaign.id}/calendario`) }}>Abrir o Calendário</button>
                <hr />
                <button type="button" role="menuitem" className="is-danger" onClick={() => void removeTimeline()}>Apagar linha do tempo</button>
              </div>
            )}
          </div>
        )}

        <div className="chron-h__menuwrap">
          <button
            type="button" className={`chron-h__icon${filtering ? ' is-on' : ''}`} aria-haspopup="dialog" aria-expanded={menu === 'filters'}
            aria-label="Filtros e ajustes" title="Filtros e ajustes" onClick={() => setMenu(menu === 'filters' ? null : 'filters')}
          >
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M2.5 5.5h6M12.5 5.5h3M2.5 12.5h3M9.5 12.5h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /><circle cx="10.5" cy="5.5" r="2" fill="none" stroke="currentColor" strokeWidth="1.5" /><circle cx="7.5" cy="12.5" r="2" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
          </button>
          {menu === 'filters' && (
            <div className="chron-h__menu chron-h__menu--wide" role="dialog" aria-label="Filtros e ajustes">
              <input type="search" className="wiki-input" value={query} placeholder="Buscar eventos…" aria-label="Buscar no Cronos" onChange={(e) => setQuery(e.target.value)} />
              {usedCategories.length > 1 && (
                <div className="wiki-filters" role="group" aria-label="Filtrar por tipo">
                  {usedCategories.map((c) => (
                    <button
                      key={c.id} type="button" aria-pressed={category === c.id}
                      className={`wiki-filter${category === c.id ? ' wiki-filter--on' : ''}`}
                      style={{ '--kind': c.color } as React.CSSProperties}
                      onClick={() => setCategory(category === c.id ? null : c.id)}
                    >
                      <span className="wiki-glyph" aria-hidden="true" />{c.label} <b>{mine.filter((e) => e.category === c.id).length}</b>
                    </button>
                  ))}
                </div>
              )}
              {filtering && <button type="button" className="wiki-clear" onClick={() => { setQuery(''); setCategory(null) }}>Limpar filtros</button>}
              <div className="chron-h__menurow">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setMenu(null); canvas.current?.goToday() }}>Ir para hoje</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setMenu(null); canvas.current?.fit() }}>Enquadrar tudo</button>
              </div>
            </div>
          )}
        </div>
      </header>

      {selected && (
        <aside className="chron-h__detail" aria-label={`Evento: ${selected.title}`}>
          <button type="button" className="chron-h__close" onClick={() => setSelectedId(null)} aria-label="Fechar">×</button>
          <EventCard
            key={selected.id}
            event={selected} cfg={cfg} today={cfg.today} entries={entries} canEdit={canEdit} startOpen
            onEdit={() => actions.setEditing({ event: selected })}
            onTogglePublished={() => void actions.togglePublished(selected)}
            onDelete={() => void actions.remove(selected)}
            onOpenWiki={openWiki}
          />
        </aside>
      )}

      {notice && <p className="chron-h__toast" role="status">{notice}</p>}

      {actions.editing && canEdit && (
        <EventEditor
          cfg={cfg}
          event={actions.editing.event}
          initialDate={actions.editing.date}
          entries={entries}
          timelines={timelines}
          defaultTimelineId={current.id}
          onSave={actions.save}
          onClose={() => actions.setEditing(null)}
        />
      )}
    </div>
  )
}
