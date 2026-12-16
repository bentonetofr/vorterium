// ────────────────────────────────────────────────────────
// Calendário e Cronos: tudo que é conta de data, sem tela e sem banco.
// Cada mundo tem o seu calendário (meses com tantos dias, dias da semana com
// tais nomes). Uma data é {year, month, day}; mês e dia são contados a partir
// de 1 e podem faltar num evento ("no ano 1040", "no mês de Geada de 1040").
// ────────────────────────────────────────────────────────

export const CALENDAR_FEATURE = 'calendario'
export const CRONOS_FEATURE = 'cronos'

export const MAX_MONTHS = 24
export const MAX_DAYS_PER_MONTH = 100
export const MAX_WEEKDAYS = 14
export const MAX_YEAR = 1_000_000
export const EVENT_TITLE_MAX = 120
export const EVENT_SUMMARY_MAX = 280
export const EVENT_BODY_MAX = 60000
export const MAX_EVENTS = 3000
export const MAX_TIMELINES = 30
export const TIMELINE_NAME_MAX = 60

export interface CalendarMonth { name: string; days: number }

export interface CalendarDate { year: number; month: number; day: number }

export interface CalendarConfig {
  /** Nome do calendário ("Calendário de Alvorada"). */
  name: string
  months: CalendarMonth[]
  weekdays: string[]
  /** Vai depois do número do ano ("d.A.", "da Queda"). Pode ser vazio. */
  yearSuffix: string
  /** Que dia da semana (posição em `weekdays`, de 0) é o 1º dia do ano 0. */
  startWeekday: number
  /** "Hoje" no mundo: a data em que o grupo está. */
  today: CalendarDate
}

// ── Calendários prontos ─────────────────────────────────

export function defaultCalendar(): CalendarConfig {
  const names = ['Primeira Lua', 'Geada', 'Degelo', 'Semeadura', 'Florada', 'Sol Alto', 'Ceifa', 'Colheita', 'Névoa', 'Queda', 'Sombra', 'Solstício']
  return {
    name: 'Calendário do mundo',
    months: names.map((name) => ({ name, days: 30 })),
    weekdays: ['Solis', 'Lunis', 'Martis', 'Mercis', 'Jovis', 'Venis', 'Saturnis'],
    yearSuffix: '',
    startWeekday: 0,
    today: { year: 1, month: 1, day: 1 },
  }
}

/** 12 meses com os nomes e os tamanhos de verdade (sem ano bissexto). */
export function gregorianCalendar(): CalendarConfig {
  const m: [string, number][] = [
    ['Janeiro', 31], ['Fevereiro', 28], ['Março', 31], ['Abril', 30], ['Maio', 31], ['Junho', 30],
    ['Julho', 31], ['Agosto', 31], ['Setembro', 30], ['Outubro', 31], ['Novembro', 30], ['Dezembro', 31],
  ]
  return {
    name: 'Calendário comum',
    months: m.map(([name, days]) => ({ name, days })),
    weekdays: ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'],
    yearSuffix: '',
    startWeekday: 0,
    today: { year: 1, month: 1, day: 1 },
  }
}

// ── Leitura segura do que vem do banco / limpeza do que o mestre digita ──

const cleanName = (v: unknown, fallback: string, max = 30): string => {
  const s = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : ''
  return s || fallback
}

const intIn = (v: unknown, min: number, max: number, fallback: number): number => {
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.trunc(n))) : fallback
}

/** Aceita qualquer JSON (inclusive vazio ou estragado) e devolve um calendário válido. */
export function normalizeCalendar(raw: unknown): CalendarConfig {
  const base = defaultCalendar()
  if (!raw || typeof raw !== 'object') return base
  const o = raw as Record<string, unknown>

  const months = Array.isArray(o.months)
    ? (o.months as unknown[]).slice(0, MAX_MONTHS).flatMap((m, i) => {
        if (!m || typeof m !== 'object') return []
        const mm = m as Record<string, unknown>
        return [{ name: cleanName(mm.name, `Mês ${i + 1}`), days: intIn(mm.days, 1, MAX_DAYS_PER_MONTH, 30) }]
      })
    : []
  const weekdays = Array.isArray(o.weekdays)
    ? (o.weekdays as unknown[]).slice(0, MAX_WEEKDAYS).map((w, i) => cleanName(w, `Dia ${i + 1}`))
    : []

  const cfg: CalendarConfig = {
    name: cleanName(o.name, base.name, 60),
    months: months.length ? months : base.months,
    weekdays: weekdays.length ? weekdays : base.weekdays,
    yearSuffix: typeof o.yearSuffix === 'string' ? o.yearSuffix.trim().slice(0, 20) : '',
    startWeekday: 0,
    today: base.today,
  }
  cfg.startWeekday = intIn(o.startWeekday, 0, cfg.weekdays.length - 1, 0)
  const t = (o.today && typeof o.today === 'object' ? o.today : {}) as Record<string, unknown>
  cfg.today = clampDate(cfg, { year: intIn(t.year, -MAX_YEAR, MAX_YEAR, 1), month: intIn(t.month, 1, MAX_MONTHS, 1), day: intIn(t.day, 1, MAX_DAYS_PER_MONTH, 1) })
  return cfg
}

/** Mantém a data dentro do calendário (mês existe, dia cabe no mês). */
export function clampDate(cfg: CalendarConfig, d: CalendarDate): CalendarDate {
  const month = Math.min(Math.max(d.month, 1), cfg.months.length)
  const day = Math.min(Math.max(d.day, 1), cfg.months[month - 1].days)
  return { year: Math.min(MAX_YEAR, Math.max(-MAX_YEAR, d.year)), month, day }
}

/** Dá erro legível se o calendário editado não presta. */
export function calendarProblem(cfg: CalendarConfig): string | null {
  if (cfg.months.length < 1) return 'O calendário precisa de pelo menos 1 mês.'
  if (cfg.months.length > MAX_MONTHS) return `No máximo ${MAX_MONTHS} meses.`
  if (cfg.weekdays.length < 1) return 'O calendário precisa de pelo menos 1 dia da semana.'
  if (cfg.weekdays.length > MAX_WEEKDAYS) return `No máximo ${MAX_WEEKDAYS} dias da semana.`
  if (cfg.months.some((m) => !m.name.trim())) return 'Todo mês precisa de um nome.'
  if (cfg.weekdays.some((w) => !w.trim())) return 'Todo dia da semana precisa de um nome.'
  if (cfg.months.some((m) => !Number.isInteger(m.days) || m.days < 1 || m.days > MAX_DAYS_PER_MONTH)) return `Cada mês tem de 1 a ${MAX_DAYS_PER_MONTH} dias.`
  return null
}

// ── Contas com dias ─────────────────────────────────────

export function yearLength(cfg: CalendarConfig): number {
  return cfg.months.reduce((s, m) => s + m.days, 0)
}

/** Número do dia dentro do ano (1 = primeiro dia). */
export function dayOfYear(cfg: CalendarConfig, month: number, day: number): number {
  let n = 0
  for (let i = 0; i < month - 1 && i < cfg.months.length; i++) n += cfg.months[i].days
  return n + day
}

/** Dias contados desde o 1º dia do ano 0 (negativo antes disso). */
export function toAbsoluteDay(cfg: CalendarConfig, d: CalendarDate): number {
  const c = clampDate(cfg, d)
  return c.year * yearLength(cfg) + dayOfYear(cfg, c.month, c.day) - 1
}

export function fromAbsoluteDay(cfg: CalendarConfig, abs: number): CalendarDate {
  const len = yearLength(cfg)
  const year = Math.floor(abs / len)
  let rest = abs - year * len
  for (let i = 0; i < cfg.months.length; i++) {
    if (rest < cfg.months[i].days) return { year, month: i + 1, day: rest + 1 }
    rest -= cfg.months[i].days
  }
  return { year, month: cfg.months.length, day: cfg.months[cfg.months.length - 1].days }
}

export function addDays(cfg: CalendarConfig, d: CalendarDate, n: number): CalendarDate {
  return clampYear(fromAbsoluteDay(cfg, toAbsoluteDay(cfg, d) + n))
}

/** Soma meses mantendo o dia (ou o último dia do mês, se não couber). */
export function addMonths(cfg: CalendarConfig, d: CalendarDate, n: number): CalendarDate {
  const total = d.year * cfg.months.length + (d.month - 1) + n
  const year = Math.floor(total / cfg.months.length)
  const month = total - year * cfg.months.length + 1
  return clampYear(clampDate(cfg, { year, month, day: d.day }))
}

function clampYear(d: CalendarDate): CalendarDate {
  return { ...d, year: Math.min(MAX_YEAR, Math.max(-MAX_YEAR, d.year)) }
}

/** Posição do dia da semana (0 = o primeiro da lista). */
export function weekdayIndex(cfg: CalendarConfig, d: CalendarDate): number {
  const w = cfg.weekdays.length
  return (((toAbsoluteDay(cfg, d) + cfg.startWeekday) % w) + w) % w
}

export function compareDates(a: CalendarDate, b: CalendarDate): number {
  return a.year - b.year || a.month - b.month || a.day - b.day
}

// ── Escrever a data por extenso ─────────────────────────

/** Data parcial (evento): mês e dia podem faltar. */
export interface PartialDate { year: number; month?: number | null; day?: number | null }

function yearText(cfg: CalendarConfig, year: number): string {
  return `${year}${cfg.yearSuffix ? ` ${cfg.yearSuffix}` : ''}`
}

/** "12 de Geada de 1042 d.A." · "Geada de 1042" · "Ano 1042". */
export function formatDate(cfg: CalendarConfig, d: PartialDate): string {
  const y = yearText(cfg, d.year)
  if (!d.month) return `Ano ${y}`
  const name = cfg.months[d.month - 1]?.name ?? `mês ${d.month}`
  return d.day ? `${d.day} de ${name} de ${y}` : `${name} de ${y}`
}

/** Só a parte curta pra cartão: "12 Geada 1042" · "Geada 1042" · "1042". */
export function formatShort(cfg: CalendarConfig, d: PartialDate): string {
  const y = yearText(cfg, d.year)
  if (!d.month) return y
  const name = cfg.months[d.month - 1]?.name ?? `mês ${d.month}`
  return d.day ? `${d.day} ${name} ${y}` : `${name} ${y}`
}

/** "Lunis, 12 de Geada de 1042 d.A." */
export function formatWithWeekday(cfg: CalendarConfig, d: CalendarDate): string {
  return `${cfg.weekdays[weekdayIndex(cfg, d)]}, ${formatDate(cfg, d)}`
}

// ── Grade de um mês ─────────────────────────────────────

export interface MonthCell { day: number | null }

/** Semanas do mês: cada linha tem tantas células quantos dias da semana; null = vazio. */
export function monthGrid(cfg: CalendarConfig, year: number, month: number): MonthCell[][] {
  const m = Math.min(Math.max(month, 1), cfg.months.length)
  const days = cfg.months[m - 1].days
  const w = cfg.weekdays.length
  const offset = weekdayIndex(cfg, { year, month: m, day: 1 })
  const cells: MonthCell[] = []
  for (let i = 0; i < offset; i++) cells.push({ day: null })
  for (let d = 1; d <= days; d++) cells.push({ day: d })
  while (cells.length % w !== 0) cells.push({ day: null })
  const rows: MonthCell[][] = []
  for (let i = 0; i < cells.length; i += w) rows.push(cells.slice(i, i + w))
  return rows
}

// ── Eventos ─────────────────────────────────────────────

export interface EventCategory { id: string; label: string; color: string }

/** Cor = var(--cat-*) (triplo "r, g, b" do tema), pra usar em rgb()/rgba() no CSS. */
export const EVENT_CATEGORIES: EventCategory[] = [
  { id: 'historia',  label: 'História',   color: 'var(--cat-personagem)' },
  { id: 'guerra',    label: 'Guerra',     color: 'var(--cat-evento)' },
  { id: 'politica',  label: 'Política',   color: 'var(--cat-organizacao)' },
  { id: 'magia',     label: 'Magia',      color: 'var(--cat-local)' },
  { id: 'natureza',  label: 'Natureza',   color: 'var(--cat-sessao)' },
  { id: 'nascimento', label: 'Nascimento', color: 'var(--cat-divindade)' },
  { id: 'morte',     label: 'Morte',      color: 'var(--cat-conceito)' },
  { id: 'festival',  label: 'Festival',   color: 'var(--cat-criatura)' },
  { id: 'sessao',    label: 'Na mesa',    color: 'var(--cat-povo)' },
]

export function categoryInfo(id: string): EventCategory {
  return EVENT_CATEGORIES.find((c) => c.id === id) ?? EVENT_CATEGORIES[0]
}

export interface TimelineEvent {
  id: string
  campaign_id: string
  title: string
  summary: string
  body: string
  category: string
  year: number
  month: number | null
  day: number | null
  end_year: number | null
  end_month: number | null
  end_day: number | null
  wiki_entry_id: string | null
  published: boolean
  /** A qual linha do tempo pertence (vazio = só aparece no Calendário). */
  timeline_id?: string | null
  created_at: string
  updated_at: string
}

/** Uma linha do tempo da campanha (o Cronos tem várias). */
export interface CampaignTimeline {
  id: string
  campaign_id: string
  name: string
  published: boolean
  position: number
}

export const eventStart = (e: TimelineEvent): PartialDate => ({ year: e.year, month: e.month, day: e.day })
export const eventEnd = (e: TimelineEvent): PartialDate | null =>
  e.end_year === null ? null : { year: e.end_year, month: e.end_month, day: e.end_day }

/** Chave de ordem: ano, mês, dia (o que não foi dito vem antes do resto daquele ano/mês). */
export function eventSortKey(e: { year: number; month: number | null; day: number | null }): [number, number, number] {
  return [e.year, e.month ?? 0, e.day ?? 0]
}

export function sortEvents(list: TimelineEvent[], dir: 'asc' | 'desc' = 'asc'): TimelineEvent[] {
  const sign = dir === 'asc' ? 1 : -1
  return [...list].sort((a, b) => {
    const ka = eventSortKey(a), kb = eventSortKey(b)
    for (let i = 0; i < 3; i++) if (ka[i] !== kb[i]) return (ka[i] - kb[i]) * sign
    return a.title.localeCompare(b.title, 'pt-BR')
  })
}

/** Eventos que começam num dia exato. */
export function eventsOnDay(list: TimelineEvent[], d: CalendarDate): TimelineEvent[] {
  return sortEvents(list.filter((e) => e.year === d.year && e.month === d.month && e.day === d.day))
}

/** Eventos de um mês, por dia (inclui os que só dizem o mês, sob o dia 0). */
export function eventsByDayInMonth(list: TimelineEvent[], year: number, month: number): Map<number, TimelineEvent[]> {
  const out = new Map<number, TimelineEvent[]>()
  for (const e of list) {
    if (e.year !== year || e.month !== month) continue
    const k = e.day ?? 0
    const arr = out.get(k)
    if (arr) arr.push(e); else out.set(k, [e])
  }
  return out
}

/** O evento já aconteceu, é de hoje ou está por vir (compara pelo começo; sem mês/dia, o início do período). */
export function eventTense(e: PartialDate, today: CalendarDate): 'passado' | 'hoje' | 'futuro' {
  const a = { year: e.year, month: e.month ?? 1, day: e.day ?? 1 }
  const c = compareDates(a, today)
  if (c < 0) {
    // Um evento "do mês" ou "do ano" que contém hoje não é passado nem futuro: é de agora.
    if (!e.month && e.year === today.year) return 'hoje'
    if (!e.day && e.year === today.year && e.month === today.month) return 'hoje'
    return 'passado'
  }
  if (c === 0) return 'hoje'
  return 'futuro'
}

export interface TimelineFilter { query: string; category: string | null }

const fold = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export function filterEvents(list: TimelineEvent[], f: TimelineFilter): TimelineEvent[] {
  const q = fold(f.query.trim())
  return list.filter((e) => {
    if (f.category && e.category !== f.category) return false
    if (!q) return true
    return fold(`${e.title} ${e.summary}`).includes(q)
  })
}

export interface YearGroup { year: number; events: TimelineEvent[] }

/** Agrupa por ano, mantendo a ordem em que vieram. */
export function groupByYear(list: TimelineEvent[]): YearGroup[] {
  const groups: YearGroup[] = []
  for (const e of list) {
    const last = groups[groups.length - 1]
    if (last && last.year === e.year) last.events.push(e)
    else groups.push({ year: e.year, events: [e] })
  }
  return groups
}

/** Valida e arruma os campos de data de um evento contra o calendário. Devolve erro legível ou null. */
export function eventDateProblem(cfg: CalendarConfig, s: PartialDate, end: PartialDate | null): string | null {
  const one = (d: PartialDate, what: string): string | null => {
    if (!Number.isInteger(d.year) || Math.abs(d.year) > MAX_YEAR) return `${what}: o ano precisa ser um número.`
    if (d.month != null && (d.month < 1 || d.month > cfg.months.length)) return `${what}: esse calendário tem ${cfg.months.length} meses.`
    if (d.day != null && d.month == null) return `${what}: escolha o mês para usar o dia.`
    if (d.day != null && d.month != null && (d.day < 1 || d.day > cfg.months[d.month - 1].days)) return `${what}: ${cfg.months[d.month - 1].name} tem ${cfg.months[d.month - 1].days} dias.`
    return null
  }
  const a = one(s, 'Começo')
  if (a) return a
  if (end) {
    const b = one(end, 'Fim')
    if (b) return b
    const sa = { year: s.year, month: s.month ?? 1, day: s.day ?? 1 }
    const eb = { year: end.year, month: end.month ?? cfg.months.length, day: end.day ?? cfg.months[(end.month ?? cfg.months.length) - 1].days }
    if (compareDates(eb, sa) < 0) return 'O fim não pode ser antes do começo.'
  }
  return null
}
