import {
  MAX_YEAR, clampDate, fromAbsoluteDay, toAbsoluteDay, yearLength,
  type CalendarConfig, type CalendarDate, type PartialDate,
} from './chroniclePure'

// ────────────────────────────────────────────────────────
// Cronos horizontal: as contas da linha (sem tela). A linha é um eixo de dias
// contados desde o ano 0 (os mesmos "dias absolutos" do calendário). A vista é
// só dois números: que dia está no meio da tela e quantos pixels vale um dia.
// ────────────────────────────────────────────────────────

export interface AxisView {
  /** Dia (pode ter vírgula) que está no centro da tela. */
  center: number
  /** Pixels por dia. */
  ppd: number
}

export const MAX_PPD = 160
/** Espaço mínimo entre duas marcas com número, em pixels. */
export const LABEL_SPACE = 64
/** Quanto vale um ano na vista inicial (como no WorldCraft). */
export const DEFAULT_YEAR_PX = 200

export function minPpd(cfg: CalendarConfig): number {
  return LABEL_SPACE / (yearLength(cfg) * 1_000_000)
}

export function clampPpd(cfg: CalendarConfig, ppd: number): number {
  return Math.min(MAX_PPD, Math.max(minPpd(cfg), ppd))
}

function clampCenter(cfg: CalendarConfig, center: number): number {
  const lim = MAX_YEAR * yearLength(cfg)
  return Math.min(lim, Math.max(-lim, center))
}

export const dayToX = (v: AxisView, width: number, abs: number): number => width / 2 + (abs - v.center) * v.ppd
export const xToDay = (v: AxisView, width: number, x: number): number => v.center + (x - width / 2) / v.ppd

/** Muda o zoom mantendo o dia que está debaixo de `x` no mesmo lugar. */
export function zoomAt(cfg: CalendarConfig, v: AxisView, width: number, x: number, factor: number): AxisView {
  const ppd = clampPpd(cfg, v.ppd * factor)
  const under = xToDay(v, width, x)
  return { ppd, center: clampCenter(cfg, under - (x - width / 2) / ppd) }
}

export function panBy(cfg: CalendarConfig, v: AxisView, dxPixels: number): AxisView {
  return { ppd: v.ppd, center: clampCenter(cfg, v.center - dxPixels / v.ppd) }
}

export function centerOn(cfg: CalendarConfig, v: AxisView, abs: number): AxisView {
  return { ppd: v.ppd, center: clampCenter(cfg, abs) }
}

// ── Onde cada evento cai ────────────────────────────────

/** Dia em que o período começa (ano só = 1º dia do ano; mês só = 1º dia do mês). */
export function eventAbs(cfg: CalendarConfig, p: PartialDate): number {
  const d = clampDate(cfg, { year: p.year, month: p.month || 1, day: p.day || 1 })
  return toAbsoluteDay(cfg, d)
}

/** Borda onde o período termina (o início do dia seguinte ao último dia do período). */
export function periodEndAbs(cfg: CalendarConfig, p: PartialDate): number {
  if (!p.month) return toAbsoluteDay(cfg, { year: p.year, month: 1, day: 1 }) + yearLength(cfg)
  const m = cfg.months[Math.min(cfg.months.length, Math.max(1, p.month)) - 1]
  if (!p.day) return eventAbs(cfg, { year: p.year, month: p.month }) + m.days
  return eventAbs(cfg, p) + 1
}

/** Data que o clique representa: dia exato se o zoom deixa, senão mês, senão só o ano. */
export function pickDate(cfg: CalendarConfig, abs: number, ppd: number): PartialDate {
  const d: CalendarDate = fromAbsoluteDay(cfg, Math.floor(abs))
  if (ppd >= 6) return d
  const avgMonthPx = (yearLength(cfg) / cfg.months.length) * ppd
  if (avgMonthPx >= 24) return { year: d.year, month: d.month }
  return { year: d.year }
}

// ── Marcas da régua ─────────────────────────────────────

export interface Tick {
  abs: number
  kind: 'year' | 'month' | 'day' | 'minor'
  label?: string
  /** Ano a que a marca pertence (pra destacar). */
  year: number
}

/** Menor passo "redondo" (1, 2, 5, 10, 20, 50, 100…) que seja ≥ `min`. */
export function niceYearStep(min: number): number {
  if (!(min > 1)) return 1
  const p = Math.pow(10, Math.floor(Math.log10(min)))
  for (const m of [1, 2, 5, 10]) if (m * p >= min) return m * p
  return 10 * p
}

/** Marcas visíveis (com uma folga nas bordas). Quanto mais perto, mais fino o detalhe: anos, meses, dias. */
export function buildTicks(cfg: CalendarConfig, v: AxisView, width: number): Tick[] {
  const yl = yearLength(cfg)
  const margin = 90
  const a0 = xToDay(v, width, -margin)
  const a1 = xToDay(v, width, width + margin)
  const y0 = Math.floor(a0 / yl)
  const y1 = Math.floor(a1 / yl)
  const yearPx = yl * v.ppd
  const step = niceYearStep(LABEL_SPACE / yearPx)
  const out: Tick[] = []

  const first = Math.ceil(y0 / step) * step
  for (let y = first; y <= y1; y += step) out.push({ abs: y * yl, kind: 'year', label: String(y), year: y })

  if (step > 1) {
    const minor = step === 2 || step === 5 ? 1 : step / 5
    const mFirst = Math.ceil(y0 / minor) * minor
    for (let y = mFirst; y <= y1; y += minor) {
      if (y % step === 0) continue
      out.push({ abs: y * yl, kind: 'minor', year: y })
    }
    return out
  }

  const avgMonthPx = (yl / cfg.months.length) * v.ppd
  if (avgMonthPx < 7) return out
  for (let y = y0; y <= y1; y++) {
    let off = 0
    cfg.months.forEach((m, i) => {
      const abs = y * yl + off
      off += m.days
      if (i === 0) return // o começo do mês 1 já é a marca do ano
      if (abs < a0 || abs > a1) return
      const labeled = m.days * v.ppd >= LABEL_SPACE - 4
      out.push({ abs, kind: labeled ? 'month' : 'minor', label: labeled ? m.name : undefined, year: y })
    })
  }

  if (v.ppd >= 9) {
    const dFirst = Math.floor(a0)
    const dLast = Math.ceil(a1)
    for (let abs = dFirst; abs <= dLast; abs++) {
      const d = fromAbsoluteDay(cfg, abs)
      if (d.day === 1) continue // o começo do mês já tem marca
      out.push({ abs, kind: 'day', label: v.ppd >= 28 ? String(d.day) : undefined, year: d.year })
    }
  }
  return out
}

// ── Rótulos sem se atropelar ────────────────────────────

export interface LabelBox { id: string; /** posição no eixo, em pixels do "mundo" (dia × ppd) */ x: number; w: number }

/** Largura estimada do rótulo de um evento. */
export const pillWidth = (title: string): number => Math.min(220, 30 + title.length * 7)

/**
 * Distribui os rótulos em faixas: 0 = em cima, 1 = embaixo, 2 = em cima mais alto, 3 = embaixo mais fundo…
 * Cada rótulo vai pra primeira faixa onde cabe. -1 = não coube (fica só o ponto).
 * Só depende do zoom (não de onde a tela está), então não pula quando se arrasta.
 */
export function layoutLabels(boxes: LabelBox[], maxLanes = 8, gap = 10): Map<string, number> {
  const sorted = [...boxes].sort((a, b) => a.x - b.x || a.id.localeCompare(b.id))
  const lastRight: number[] = new Array(maxLanes).fill(-Infinity)
  const out = new Map<string, number>()
  for (const b of sorted) {
    const left = b.x - b.w / 2
    let lane = -1
    for (let k = 0; k < maxLanes; k++) {
      if (left >= lastRight[k] + gap) { lane = k; break }
    }
    if (lane >= 0) lastRight[lane] = b.x + b.w / 2
    out.set(b.id, lane)
  }
  return out
}

// ── Vista que mostra tudo ───────────────────────────────

/** Vista que enquadra os dias dados (ou o "hoje", se não há nenhum). */
export function fitView(cfg: CalendarConfig, days: number[], width: number, fallbackDay: number): AxisView {
  const defaultPpd = DEFAULT_YEAR_PX / yearLength(cfg)
  if (days.length === 0) return { center: fallbackDay, ppd: clampPpd(cfg, defaultPpd) }
  const lo = Math.min(...days)
  const hi = Math.max(...days)
  if (hi - lo < 1e-9) return { center: lo, ppd: clampPpd(cfg, defaultPpd) }
  const usable = Math.max(240, width - 320)
  const ppd = clampPpd(cfg, Math.min(40, usable / (hi - lo)))
  return { center: clampCenter(cfg, (lo + hi) / 2), ppd }
}
