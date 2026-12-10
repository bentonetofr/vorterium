import { useState } from 'react'
import { confirmDialog } from '../../../shared/components/dialogs'
import {
  MAX_DAYS_PER_MONTH, MAX_MONTHS, MAX_WEEKDAYS, calendarProblem, defaultCalendar, gregorianCalendar, normalizeCalendar, yearLength,
  type CalendarConfig,
} from '../chroniclePure'

// ────────────────────────────────────────────────────────
// Montar o calendário do mundo: nomes dos meses e quantos dias cada um tem,
// nomes dos dias da semana, como se escreve o ano.
// ────────────────────────────────────────────────────────

interface CalendarSettingsProps {
  cfg: CalendarConfig
  /** Quantos eventos já usam datas (pra avisar de mudança que pode bagunçar). */
  eventCount: number
  onSave: (cfg: CalendarConfig) => Promise<void>
  onCancel: () => void
}

export function CalendarSettings({ cfg, eventCount, onSave, onCancel }: CalendarSettingsProps) {
  const [draft, setDraft] = useState<CalendarConfig>(cfg)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)

  const change = (next: CalendarConfig) => { setDraft(next); setDirty(true); setError(null) }

  const setMonth = (i: number, patch: Partial<CalendarConfig['months'][number]>) =>
    change({ ...draft, months: draft.months.map((m, j) => (j === i ? { ...m, ...patch } : m)) })
  const setWeekday = (i: number, name: string) =>
    change({ ...draft, weekdays: draft.weekdays.map((w, j) => (j === i ? name : w)) })

  async function usePreset(make: () => CalendarConfig, label: string) {
    if (dirty && !(await confirmDialog({ message: `Trocar pelo modelo "${label}"? O que você mexeu aqui some.`, confirmLabel: 'Trocar' }))) return
    const p = make()
    change({ ...p, today: cfg.today, name: draft.name === cfg.name ? p.name : draft.name })
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const clean = normalizeCalendar({ ...draft, months: draft.months.map((m) => ({ ...m, name: m.name.trim() })), weekdays: draft.weekdays.map((w) => w.trim()) })
    const problem = calendarProblem({ ...draft, months: draft.months.map((m) => ({ ...m, name: m.name.trim() })), weekdays: draft.weekdays.map((w) => w.trim()) })
    if (problem) { setError(problem); return }
    if (eventCount > 0 && (clean.months.length !== cfg.months.length || clean.months.some((m, i) => m.days < (cfg.months[i]?.days ?? 0)))) {
      if (!(await confirmDialog({
        title: 'Mudar o calendário',
        message: 'Você tem eventos com data. Se um mês ficou mais curto ou sumiu, os eventos desses dias podem ficar com data inválida (continuam aparecendo no Cronos, mas não no Calendário). Continuar?',
        confirmLabel: 'Continuar',
      }))) return
    }
    setBusy(true); setError(null)
    try { await onSave(clean) } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar.')
      setBusy(false)
    }
  }

  async function cancel() {
    if (dirty && !(await confirmDialog({ message: 'Sair sem salvar? O que você mudou aqui vai ser perdido.', confirmLabel: 'Sair' }))) return
    onCancel()
  }

  return (
    <form className="chron-settings" onSubmit={(e) => void submit(e)}>
      <button type="button" className="wiki-back" onClick={() => void cancel()}><span aria-hidden="true">←</span> Voltar sem salvar</button>

      <header className="chron-settings__head">
        <h4>Calendário do mundo</h4>
        <p className="wiki-hint">Cada mundo conta o tempo do seu jeito. Escolha um modelo e ajuste, ou monte do zero.</p>
        <div className="chron-settings__presets">
          <button type="button" className="wiki-chip" onClick={() => void usePreset(defaultCalendar, 'Fantasia')}>Modelo fantasia · 12 meses de 30 dias</button>
          <button type="button" className="wiki-chip" onClick={() => void usePreset(gregorianCalendar, 'Comum')}>Modelo comum · meses reais</button>
        </div>
      </header>

      <div className="chron-settings__grid">
        <section className="wiki-panelbox">
          <h4 className="wiki-card__title">Geral</h4>
          <label className="chron-field">
            <span>Nome do calendário</span>
            <input className="wiki-input" value={draft.name} maxLength={60} onChange={(e) => change({ ...draft, name: e.target.value })} />
          </label>
          <label className="chron-field">
            <span>Depois do número do ano</span>
            <input className="wiki-input" value={draft.yearSuffix} maxLength={20} placeholder="Ex.: d.A. (deixe vazio para só o número)" onChange={(e) => change({ ...draft, yearSuffix: e.target.value })} />
          </label>
          <label className="chron-field">
            <span>Primeiro dia do ano 0 cai em</span>
            <select className="wiki-input" value={draft.startWeekday} onChange={(e) => change({ ...draft, startWeekday: Number(e.target.value) })}>
              {draft.weekdays.map((w, i) => <option key={i} value={i}>{w || `Dia ${i + 1}`}</option>)}
            </select>
          </label>
          <p className="wiki-hint">O ano tem {yearLength(draft)} dias. As datas do mundo contam a partir do ano 0; anos antes dele são negativos.</p>
        </section>

        <section className="wiki-panelbox">
          <h4 className="wiki-card__title">Dias da semana <span className="chron-count">{draft.weekdays.length}</span></h4>
          <ul className="chron-rows">
            {draft.weekdays.map((w, i) => (
              <li key={i}>
                <input className="wiki-input" aria-label={`Nome do dia ${i + 1}`} value={w} maxLength={30} onChange={(e) => setWeekday(i, e.target.value)} />
                <button
                  type="button" className="wiki-x" aria-label={`Tirar ${w || `o dia ${i + 1}`}`} disabled={draft.weekdays.length <= 1}
                  onClick={() => change({ ...draft, weekdays: draft.weekdays.filter((_, j) => j !== i), startWeekday: Math.min(draft.startWeekday, draft.weekdays.length - 2) })}
                >×</button>
              </li>
            ))}
          </ul>
          <button type="button" className="wiki-chip" disabled={draft.weekdays.length >= MAX_WEEKDAYS} onClick={() => change({ ...draft, weekdays: [...draft.weekdays, `Dia ${draft.weekdays.length + 1}`] })}>+ Dia da semana</button>
        </section>

        <section className="wiki-panelbox chron-settings__months">
          <h4 className="wiki-card__title">Meses <span className="chron-count">{draft.months.length}</span></h4>
          <ul className="chron-rows chron-rows--months">
            {draft.months.map((m, i) => (
              <li key={i}>
                <span className="chron-rows__n">{i + 1}</span>
                <input className="wiki-input" aria-label={`Nome do mês ${i + 1}`} value={m.name} maxLength={30} onChange={(e) => setMonth(i, { name: e.target.value })} />
                <input
                  className="wiki-input chron-rows__days" aria-label={`Dias do mês ${m.name || i + 1}`} inputMode="numeric" value={m.days || ''}
                  placeholder="dias" onChange={(e) => setMonth(i, { days: Math.min(MAX_DAYS_PER_MONTH, Number(e.target.value.replace(/\D/g, '')) || 0) })}
                />
                <span className="chron-rows__unit">dias</span>
                <button type="button" className="wiki-x" aria-label={`Tirar o mês ${m.name || i + 1}`} disabled={draft.months.length <= 1} onClick={() => change({ ...draft, months: draft.months.filter((_, j) => j !== i) })}>×</button>
              </li>
            ))}
          </ul>
          <button type="button" className="wiki-chip" disabled={draft.months.length >= MAX_MONTHS} onClick={() => change({ ...draft, months: [...draft.months, { name: `Mês ${draft.months.length + 1}`, days: 30 }] })}>+ Mês</button>
        </section>
      </div>

      <div className="wiki-savebar">
        {error && <span className="wiki-error" role="alert">{error}</span>}
        {dirty && !error && <span className="wiki-savebar__dirty">Alterações não salvas</span>}
        <button type="button" className="btn btn-ghost" onClick={() => void cancel()} disabled={busy}>Cancelar</button>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Salvando…' : 'Salvar calendário'}</button>
      </div>
    </form>
  )
}
