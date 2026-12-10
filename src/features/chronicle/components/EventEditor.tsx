import { useCallback, useState } from 'react'
import { ModalOverlay } from '../../../shared/components/ModalOverlay'
import { WikiRichEditor } from '../../wiki/components/WikiRichEditor'
import type { WikiEntry } from '../../wiki/wikiPure'
import {
  EVENT_CATEGORIES, EVENT_SUMMARY_MAX, EVENT_TITLE_MAX, EVENT_BODY_MAX, eventDateProblem, eventEnd, eventStart,
  type CalendarConfig, type CampaignTimeline, type PartialDate, type TimelineEvent,
} from '../chroniclePure'
import type { EventInput } from '../chronicleService'

// ────────────────────────────────────────────────────────
// Janela de criar/editar um evento. Serve ao Calendário e ao Cronos.
// ────────────────────────────────────────────────────────

interface EventEditorProps {
  cfg: CalendarConfig
  /** Evento existente (editar) ou null (criar). */
  event: TimelineEvent | null
  /** Data já escolhida ao criar (ex.: o dia clicado no calendário). */
  initialDate?: PartialDate
  entries: WikiEntry[]
  /** Linhas do tempo da campanha (o evento escolhe em qual aparece). */
  timelines?: CampaignTimeline[]
  /** Linha já escolhida ao criar (a que está aberta no Cronos). */
  defaultTimelineId?: string | null
  onSave: (input: EventInput) => Promise<void>
  onClose: () => void
}

/** Campo numérico que aceita ficar vazio. */
function toNum(text: string): number | null {
  if (text.trim() === '' || text.trim() === '-') return null
  const n = Number(text)
  return Number.isFinite(n) ? Math.trunc(n) : null
}

interface DateFieldsProps {
  cfg: CalendarConfig
  label: string
  year: string
  month: number | null
  day: string
  onYear: (v: string) => void
  onMonth: (v: number | null) => void
  onDay: (v: string) => void
}

function DateFields({ cfg, label, year, month, day, onYear, onMonth, onDay }: DateFieldsProps) {
  const maxDay = month ? cfg.months[month - 1]?.days ?? 30 : 30
  return (
    <fieldset className="chron-date">
      <legend>{label}</legend>
      <label>
        <span>Ano{cfg.yearSuffix ? ` (${cfg.yearSuffix})` : ''}</span>
        <input className="wiki-input" inputMode="numeric" value={year} onChange={(e) => onYear(e.target.value.replace(/[^\d-]/g, ''))} aria-label={`${label}: ano`} />
      </label>
      <label>
        <span>Mês</span>
        <select className="wiki-input" value={month ?? ''} onChange={(e) => onMonth(e.target.value ? Number(e.target.value) : null)} aria-label={`${label}: mês`}>
          <option value="">Não sei / não importa</option>
          {cfg.months.map((m, i) => <option key={i} value={i + 1}>{m.name}</option>)}
        </select>
      </label>
      <label>
        <span>Dia</span>
        <input
          className="wiki-input"
          inputMode="numeric"
          value={day}
          disabled={!month}
          placeholder={month ? `1 a ${maxDay}` : '—'}
          onChange={(e) => onDay(e.target.value.replace(/\D/g, ''))}
          aria-label={`${label}: dia`}
        />
      </label>
    </fieldset>
  )
}

export function EventEditor({ cfg, event, initialDate, entries, timelines = [], defaultTimelineId = null, onSave, onClose }: EventEditorProps) {
  const start0: PartialDate = event ? eventStart(event) : initialDate ?? cfg.today
  const end0 = event ? eventEnd(event) : null

  const [title, setTitle] = useState(event?.title ?? '')
  const [summary, setSummary] = useState(event?.summary ?? '')
  const [body, setBody] = useState(event?.body ?? '')
  const [category, setCategory] = useState(event?.category ?? 'historia')
  const [year, setYear] = useState(String(start0.year))
  const [month, setMonth] = useState<number | null>(start0.month ?? null)
  const [day, setDay] = useState(start0.day ? String(start0.day) : '')
  const [hasEnd, setHasEnd] = useState(!!end0)
  const [endYear, setEndYear] = useState(end0 ? String(end0.year) : String(start0.year))
  const [endMonth, setEndMonth] = useState<number | null>(end0?.month ?? null)
  const [endDay, setEndDay] = useState(end0?.day ? String(end0.day) : '')
  const [wikiId, setWikiId] = useState(event?.wiki_entry_id ?? '')
  const [published, setPublished] = useState(event?.published ?? false)
  const [timelineId, setTimelineId] = useState(event ? event.timeline_id ?? '' : defaultTimelineId ?? timelines[0]?.id ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onBody = useCallback((html: string) => setBody(html), [])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy) return
    const y = toNum(year)
    if (y === null) { setError('Escreva o ano.'); return }
    const start: PartialDate = { year: y, month, day: month ? toNum(day) : null }
    let end: PartialDate | null = null
    if (hasEnd) {
      const ey = toNum(endYear)
      if (ey === null) { setError('Escreva o ano do fim.'); return }
      end = { year: ey, month: endMonth, day: endMonth ? toNum(endDay) : null }
    }
    const problem = eventDateProblem(cfg, start, end)
    if (problem) { setError(problem); return }
    if (!title.trim()) { setError('O evento precisa de um nome.'); return }
    setBusy(true); setError(null)
    try {
      await onSave({ title, summary, body, category, start, end, wiki_entry_id: wikiId || null, published, timeline_id: timelines.length > 0 ? timelineId || null : undefined })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar.')
      setBusy(false)
    }
  }

  const sortedEntries = [...entries].sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'))

  return (
    <ModalOverlay onClose={busy ? () => {} : onClose}>
      <form className="chron-dialog" role="dialog" aria-modal="true" aria-labelledby="chron-dialog-title" onSubmit={(e) => void submit(e)}>
        <header className="chron-dialog__head">
          <h4 id="chron-dialog-title">{event ? 'Editar evento' : 'Novo evento'}</h4>
          <button type="button" className="modal-close" onClick={onClose} disabled={busy} aria-label="Fechar">×</button>
        </header>

        <div className="chron-dialog__body">
          <input
            className="wiki-input wiki-input--title chron-dialog__title"
            aria-label="Nome do evento"
            placeholder="O que aconteceu? Ex.: A queda do rei"
            value={title}
            maxLength={EVENT_TITLE_MAX}
            autoFocus
            onChange={(e) => setTitle(e.target.value)}
          />
          <input
            className="wiki-input"
            aria-label="Resumo"
            placeholder="Um resumo de uma frase (aparece na linha do tempo)"
            value={summary}
            maxLength={EVENT_SUMMARY_MAX}
            onChange={(e) => setSummary(e.target.value)}
          />

          <DateFields cfg={cfg} label="Quando" year={year} month={month} day={day} onYear={setYear} onMonth={setMonth} onDay={setDay} />
          <label className="graph-check chron-dialog__check">
            <input type="checkbox" checked={hasEnd} onChange={(e) => setHasEnd(e.target.checked)} />
            <span>Durou um tempo (tem data de fim)</span>
          </label>
          {hasEnd && <DateFields cfg={cfg} label="Até" year={endYear} month={endMonth} day={endDay} onYear={setEndYear} onMonth={setEndMonth} onDay={setEndDay} />}

          <div className="chron-dialog__row">
            <div className="chron-dialog__field">
              <span className="chron-label">Tipo</span>
              <div className="wiki-kind-grid" role="radiogroup" aria-label="Tipo do evento">
                {EVENT_CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    role="radio"
                    aria-checked={category === c.id}
                    className={`wiki-kind-pick${category === c.id ? ' wiki-kind-pick--on' : ''}`}
                    style={{ '--kind': c.color } as React.CSSProperties}
                    onClick={() => setCategory(c.id)}
                  >
                    <span className="wiki-glyph" aria-hidden="true" />{c.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {timelines.length > 0 && (
            <label className="chron-dialog__field">
              <span className="chron-label">Linha do tempo</span>
              <select className="wiki-input" value={timelineId} onChange={(e) => setTimelineId(e.target.value)} aria-label="Linha do tempo">
                {timelines.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                <option value="">Nenhuma (só aparece no Calendário)</option>
              </select>
            </label>
          )}

          {entries.length > 0 && (
            <label className="chron-dialog__field">
              <span className="chron-label">Ligado a uma entrada da Wiki</span>
              <select className="wiki-input" value={wikiId} onChange={(e) => setWikiId(e.target.value)}>
                <option value="">Nenhuma</option>
                {sortedEntries.map((en) => <option key={en.id} value={en.id}>{en.title}</option>)}
              </select>
            </label>
          )}

          <div className="chron-dialog__field">
            <span className="chron-label">Detalhes</span>
            <WikiRichEditor value={event?.body ?? ''} entries={entries} excludeId="" onChange={onBody} ariaLabel="Detalhes do evento" placeholder="Conte o que aconteceu. Digite @ para citar uma entrada da Wiki." minHeight={150} />
            {body.length > EVENT_BODY_MAX * 0.9 && <p className="wiki-hint">O texto está quase no limite.</p>}
          </div>

          <label className="wiki-switch">
            <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} />
            <span className="wiki-switch__track" aria-hidden="true"><span /></span>
            <span className="wiki-switch__text">
              <strong>{published ? 'Visível para os jogadores' : 'Escondido dos jogadores'}</strong>
              <small>{published ? 'Eles veem este evento no Calendário e no Cronos.' : 'Só você vê. Libere quando o grupo descobrir.'}</small>
            </span>
          </label>
        </div>

        <footer className="chron-dialog__foot">
          {error && <span className="wiki-error" role="alert">{error}</span>}
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancelar</button>
          <button type="submit" className="btn btn-primary" disabled={busy || !title.trim()}>{busy ? 'Salvando…' : 'Salvar'}</button>
        </footer>
      </form>
    </ModalOverlay>
  )
}
