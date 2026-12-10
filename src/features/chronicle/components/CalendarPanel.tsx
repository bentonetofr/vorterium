import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { CampaignWithRole } from '../../../shared/types'
import { Loader } from '../../../shared/components/Loader'
import {
  addDays, addMonths, categoryInfo, eventsByDayInMonth, formatDate, formatWithWeekday, monthGrid, sortEvents,
  type CalendarConfig, type CalendarDate,
} from '../chroniclePure'
import { saveCalendar } from '../chronicleService'
import { useChronicle } from '../useChronicle'
import { useEventActions, useNotice } from '../useEventActions'
import { CalendarSettings } from './CalendarSettings'
import { EventCard } from './EventCard'
import { EventEditor } from './EventEditor'
import './Chronicle.css'

// ────────────────────────────────────────────────────────
// Aba Calendário: o mês do mundo, com a data de "hoje" e os eventos de cada dia.
// O mestre monta o calendário, avança o tempo e cria eventos; o jogador vê o
// que foi liberado.
// ────────────────────────────────────────────────────────

const sameDay = (a: CalendarDate, b: CalendarDate) => a.year === b.year && a.month === b.month && a.day === b.day
const abbr = (name: string) => (name.length <= 4 ? name : name.slice(0, 3))

export function CalendarPanel({ campaign }: { campaign: CampaignWithRole }) {
  const canEdit = campaign.role === 'master' && !campaign.observer && !campaign.ghost
  const navigate = useNavigate()
  const { calendar: cfg, setCalendar, events, setEvents, entries, timelines, loading, error, reload } = useChronicle(campaign.id)
  const { notice, say } = useNotice()
  const actions = useEventActions(campaign.id, setEvents, say)

  const [view, setView] = useState<{ year: number; month: number } | null>(null)
  const [picked, setPicked] = useState<CalendarDate | null>(null)
  const [settings, setSettings] = useState(false)

  const today = cfg.today
  const shown = view ?? { year: today.year, month: today.month }
  const month = Math.min(shown.month, cfg.months.length)
  const selected = picked ?? today

  const grid = useMemo(() => monthGrid(cfg, shown.year, month), [cfg, shown.year, month])
  const byDay = useMemo(() => eventsByDayInMonth(events, shown.year, month), [events, shown.year, month])
  const dayEvents = useMemo(
    () => sortEvents(events.filter((e) => e.year === selected.year && e.month === selected.month && e.day === selected.day)),
    [events, selected],
  )
  const monthOnly = byDay.get(0) ?? []

  function go(next: { year: number; month: number }) { setView(next); setPicked(null) }
  const shiftMonth = (n: number) => {
    const d = addMonths(cfg, { year: shown.year, month, day: 1 }, n)
    go({ year: d.year, month: d.month })
  }

  async function setToday(next: CalendarDate) {
    try {
      const saved = await saveCalendar(campaign.id, { ...cfg, today: next })
      setCalendar(saved)
      say(`Hoje é ${formatDate(saved, saved.today)}`)
    } catch (err) { say(err instanceof Error ? err.message : 'Não foi possível mudar a data.') }
  }

  async function saveSettings(next: CalendarConfig) {
    const saved = await saveCalendar(campaign.id, next)
    setCalendar(saved)
    setView(null); setPicked(null); setSettings(false)
    say('Calendário salvo.')
  }

  const openWiki = (id: string) => navigate(`/campanhas/${campaign.id}/wiki?e=${id}`)

  if (loading) return <Loader />
  if (error) return <div className="wiki-state"><p>{error}</p><button type="button" className="btn btn-ghost" onClick={() => void reload()}>Tentar de novo</button></div>

  if (settings && canEdit) {
    return (
      <div className="wiki-panel chron-panel">
        <CalendarSettings cfg={cfg} eventCount={events.length} onSave={saveSettings} onCancel={() => setSettings(false)} />
      </div>
    )
  }

  return (
    <div className="wiki-panel chron-panel">
      <header className="wiki-head">
        <div>
          <h3 className="wiki-head__title">Calendário</h3>
          <p className="wiki-head__sub">{cfg.name} · hoje é <strong>{formatDate(cfg, today)}</strong></p>
        </div>
        {canEdit && (
          <div className="wiki-head__actions">
            <button type="button" className="btn btn-ghost" onClick={() => setSettings(true)}>Montar calendário</button>
            <button type="button" className="btn btn-primary" onClick={() => actions.setEditing({ event: null, date: selected })}>+ Novo evento</button>
          </div>
        )}
      </header>

      {notice && <p className="wiki-notice" role="status">{notice}</p>}

      <div className="chron-layout">
        <section className="chron-month" aria-label="Mês">
          <div className="chron-nav">
            <button type="button" className="chron-nav__btn" aria-label="Mês anterior" onClick={() => shiftMonth(-1)}>‹</button>
            <div className="chron-nav__title">
              <select className="chron-nav__select" aria-label="Mês" value={month} onChange={(e) => go({ year: shown.year, month: Number(e.target.value) })}>
                {cfg.months.map((m, i) => <option key={i} value={i + 1}>{m.name}</option>)}
              </select>
              <input
                className="chron-nav__year" aria-label="Ano" inputMode="numeric" value={shown.year}
                onChange={(e) => { const n = Number(e.target.value.replace(/[^\d-]/g, '')); if (Number.isFinite(n)) go({ year: Math.trunc(n), month }) }}
              />
              {cfg.yearSuffix && <span className="chron-nav__suffix">{cfg.yearSuffix}</span>}
            </div>
            <button type="button" className="chron-nav__btn" aria-label="Próximo mês" onClick={() => shiftMonth(1)}>›</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setView(null); setPicked(null) }}>Hoje</button>
          </div>

          <div className="chron-weekdays" style={{ gridTemplateColumns: `repeat(${cfg.weekdays.length}, minmax(0, 1fr))` }}>
            {cfg.weekdays.map((w, i) => <span key={i} title={w}>{abbr(w)}</span>)}
          </div>
          <div className="chron-grid" role="grid" aria-label={`${cfg.months[month - 1].name} de ${shown.year}`}>
            {grid.map((row, r) => (
              <div key={r} className="chron-week" role="row" style={{ gridTemplateColumns: `repeat(${cfg.weekdays.length}, minmax(0, 1fr))` }}>
                {row.map((cell, c) => {
                  if (cell.day === null) return <span key={c} className="chron-cell chron-cell--empty" role="gridcell" />
                  const date = { year: shown.year, month, day: cell.day }
                  const evs = byDay.get(cell.day) ?? []
                  const isToday = sameDay(date, today)
                  const isSel = sameDay(date, selected)
                  return (
                    <button
                      key={c}
                      type="button"
                      role="gridcell"
                      aria-selected={isSel}
                      aria-label={`${formatDate(cfg, date)}${isToday ? ', hoje' : ''}${evs.length ? `, ${evs.length} ${evs.length === 1 ? 'evento' : 'eventos'}` : ''}`}
                      className={`chron-cell${isToday ? ' is-today' : ''}${isSel ? ' is-selected' : ''}`}
                      onClick={() => setPicked(date)}
                    >
                      <span className="chron-cell__n">{cell.day}</span>
                      {evs.length > 0 && (
                        <span className="chron-cell__dots" aria-hidden="true">
                          {evs.slice(0, 3).map((e) => <i key={e.id} className={e.published ? '' : 'is-hidden'} style={{ '--cat': categoryInfo(e.category).color } as React.CSSProperties} />)}
                          {evs.length > 3 && <b>+{evs.length - 3}</b>}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>

          {monthOnly.length > 0 && (
            <div className="chron-monthly">
              <h5>Neste mês, sem dia marcado</h5>
              {sortEvents(monthOnly).map((e) => (
                <EventCard key={e.id} event={e} cfg={cfg} today={today} entries={entries} canEdit={canEdit}
                  onEdit={() => actions.setEditing({ event: e })} onTogglePublished={() => void actions.togglePublished(e)} onDelete={() => void actions.remove(e)} onOpenWiki={openWiki} />
              ))}
            </div>
          )}
        </section>

        <aside className="chron-side">
          <section className="wiki-panelbox chron-today">
            <span className="chron-label">Hoje no mundo</span>
            <strong className="chron-today__date">{formatWithWeekday(cfg, today)}</strong>
            {canEdit && (
              <div className="chron-today__btns" role="group" aria-label="Mudar a data de hoje">
                <button type="button" className="wiki-chip" onClick={() => void setToday(addDays(cfg, today, -1))}>−1 dia</button>
                <button type="button" className="wiki-chip" onClick={() => void setToday(addDays(cfg, today, 1))}>+1 dia</button>
                <button type="button" className="wiki-chip" onClick={() => void setToday(addDays(cfg, today, cfg.weekdays.length))}>+1 semana</button>
                <button type="button" className="wiki-chip" onClick={() => void setToday(addMonths(cfg, today, 1))}>+1 mês</button>
                {!sameDay(selected, today) && (
                  <button type="button" className="wiki-chip wiki-chip--accent" onClick={() => void setToday(selected)}>Hoje = dia escolhido</button>
                )}
              </div>
            )}
          </section>

          <section className="chron-day" aria-live="polite">
            <h4 className="chron-day__title">{formatWithWeekday(cfg, selected)}</h4>
            {dayEvents.length === 0 ? (
              <p className="wiki-hint">{canEdit ? 'Nada marcado neste dia.' : 'Nada neste dia.'}</p>
            ) : (
              dayEvents.map((e) => (
                <EventCard key={e.id} event={e} cfg={cfg} today={today} entries={entries} canEdit={canEdit} startOpen hideDate
                  onEdit={() => actions.setEditing({ event: e })} onTogglePublished={() => void actions.togglePublished(e)} onDelete={() => void actions.remove(e)} onOpenWiki={openWiki} />
              ))
            )}
            {canEdit && <button type="button" className="btn btn-ghost btn-sm" onClick={() => actions.setEditing({ event: null, date: selected })}>+ Evento neste dia</button>}
          </section>
        </aside>
      </div>

      {actions.editing && canEdit && (
        <EventEditor
          timelines={timelines}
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
