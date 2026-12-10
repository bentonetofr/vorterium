import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import {
  buildTicks, centerOn, dayToX, eventAbs, fitView, layoutLabels, panBy, periodEndAbs, pickDate, pillWidth, xToDay, zoomAt,
  type AxisView,
} from '../axisPure'
import {
  categoryInfo, eventEnd, eventStart, formatDate, toAbsoluteDay,
  type CalendarConfig, type CalendarDate, type PartialDate, type TimelineEvent,
} from '../chroniclePure'

// ────────────────────────────────────────────────────────
// A linha do tempo na horizontal: uma régua que se arrasta e se amplia, com os
// eventos como etiquetas presas à linha por uma haste. Clicar na linha (mestre)
// marca um evento novo naquele ponto.
// ────────────────────────────────────────────────────────

export interface TimelineCanvasHandle {
  fit: () => void
  goToday: () => void
}

interface TimelineCanvasProps {
  cfg: CalendarConfig
  events: TimelineEvent[]
  today: CalendarDate
  canEdit: boolean
  selectedId: string | null
  onSelect: (id: string | null) => void
  onCreateAt: (date: PartialDate) => void
  /** Muda quando é outra linha do tempo: a vista enquadra tudo de novo. */
  resetKey: string
}

const PILL_H = 30
const HIT = 22 // altura (pra cada lado) da faixa da linha que aceita clique

export const TimelineCanvas = forwardRef<TimelineCanvasHandle, TimelineCanvasProps>(function TimelineCanvas(
  { cfg, events, today, canEdit, selectedId, onSelect, onCreateAt, resetKey }, ref,
) {
  const stageRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const sizeRef = useRef(size)
  sizeRef.current = size
  const todayAbs = toAbsoluteDay(cfg, today)

  const [view, setView] = useState<AxisView>({ center: todayAbs, ppd: 200 / 360 })
  const fitState = useRef<{ key: string | null; empty: boolean }>({ key: null, empty: true })
  const drag = useRef<{ x: number; center: number; moved: boolean } | null>(null)
  const [hover, setHover] = useState<number | null>(null)
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const items = useMemo(() => events
    .map((e) => {
      const abs = eventAbs(cfg, eventStart(e))
      const end = eventEnd(e)
      const endAbs = end ? Math.max(abs + 1, periodEndAbs(cfg, end)) : null
      return { e, abs, endAbs, w: pillWidth(e.title), color: categoryInfo(e.category).color }
    })
    .sort((a, b) => a.abs - b.abs), [events, cfg])

  const doFit = () => {
    const days = items.flatMap((i) => (i.endAbs !== null ? [i.abs, i.endAbs] : [i.abs]))
    setView(fitView(cfg, days, sizeRef.current.w, todayAbs))
  }
  useImperativeHandle(ref, () => ({
    fit: doFit,
    goToday: () => setView((v) => centerOn(cfg, v, todayAbs + 0.5)),
  }))

  // Enquadra tudo na primeira vez que a tela tem tamanho, ao trocar de linha do tempo e quando
  // uma linha que estava vazia ganha os primeiros eventos.
  const hasItems = items.length > 0
  useEffect(() => {
    if (size.w === 0) return
    const st = fitState.current
    if (st.key === resetKey && !(st.empty && hasItems)) return
    fitState.current = { key: resetKey, empty: !hasItems }
    doFit()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.w, resetKey, hasItems])

  // Roda do mouse: amplia (Shift ou rolagem de lado: anda).
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const x = e.clientX - el.getBoundingClientRect().left
      if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        const d = e.deltaX || e.deltaY
        setView((v) => panBy(cfg, v, -d))
      } else {
        const f = Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.07 : 0.002))
        setView((v) => zoomAt(cfg, v, sizeRef.current.w, x, f))
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [cfg])

  const { w, h } = size
  const axisY = Math.max(190, Math.round(h * 0.42))
  const ticks = useMemo(() => (w > 0 ? buildTicks(cfg, view, w) : []), [cfg, view, w])
  const lanes = useMemo(
    () => layoutLabels(items.map((i) => ({ id: i.e.id, x: i.abs * view.ppd, w: i.w }))),
    [items, view.ppd],
  )
  const selectedYear = selectedId ? events.find((e) => e.id === selectedId)?.year ?? null : null

  const zoomBy = (factor: number) => setView((v) => zoomAt(cfg, v, sizeRef.current.w, sizeRef.current.w / 2, factor))

  // ── Mouse e toque ──
  const localPoint = (e: React.PointerEvent) => {
    const r = stageRef.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  const overPill = (e: React.PointerEvent) => !!(e.target as HTMLElement).closest('[data-pill]')

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || overPill(e)) return
    drag.current = { x: e.clientX, center: view.center, moved: false }
    stageRef.current?.setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    const p = localPoint(e)
    if (d) {
      const dx = e.clientX - d.x
      if (!d.moved && Math.abs(dx) > 3) { d.moved = true; setDragging(true) }
      if (d.moved) setView((v) => panBy(cfg, { center: d.center, ppd: v.ppd }, dx))
      return
    }
    setHover(canEdit && !overPill(e) && Math.abs(p.y - axisY) <= HIT ? p.x : null)
  }
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current
    drag.current = null
    setDragging(false)
    if (!d || d.moved) return
    const p = localPoint(e)
    if (canEdit && Math.abs(p.y - axisY) <= HIT) onCreateAt(pickDate(cfg, xToDay(view, w, p.x), view.ppd))
    else onSelect(null)
  }
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.target !== e.currentTarget) return
    if (e.key === 'ArrowLeft') { e.preventDefault(); setView((v) => panBy(cfg, v, 120)) }
    else if (e.key === 'ArrowRight') { e.preventDefault(); setView((v) => panBy(cfg, v, -120)) }
    else if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomBy(1.4) }
    else if (e.key === '-') { e.preventDefault(); zoomBy(1 / 1.4) }
    else if (e.key === '0') { e.preventDefault(); doFit() }
  }

  const todayX = dayToX(view, w, todayAbs + 0.5)
  const hoverDate = hover !== null ? pickDate(cfg, xToDay(view, w, hover), view.ppd) : null

  return (
    <div className="chron-h__world">
      <div
        ref={stageRef}
        className={`chron-h__stage${dragging ? ' is-dragging' : ''}`}
        tabIndex={0}
        role="application"
        aria-label="Linha do tempo. Arraste para andar, use a roda do mouse ou as teclas + e - para ampliar."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => { drag.current = null; setDragging(false) }}
        onPointerLeave={() => setHover(null)}
        onKeyDown={onKeyDown}
      >
        {w > 0 && (
          <>
            <div className="chron-h__axis" style={{ top: axisY }} />
            <i className="chron-h__origin" style={{ top: axisY }} aria-hidden="true" />

            {ticks.map((t) => {
              const x = dayToX(view, w, t.abs)
              return (
                <div
                  key={`${t.kind}${t.abs}`}
                  className={`chron-h__tick chron-h__tick--${t.kind}${t.kind === 'year' && t.year === selectedYear ? ' is-strong' : ''}`}
                  style={{ left: x, top: axisY }}
                  aria-hidden="true"
                >
                  {t.label && <span>{t.label}</span>}
                </div>
              )
            })}

            {todayX > -40 && todayX < w + 40 && (
              <div className="chron-h__today" style={{ left: todayX, top: axisY }} aria-hidden="true">
                <span>Hoje</span>
              </div>
            )}

            {items.map((it) => {
              if (it.endAbs === null) return null
              const x0 = dayToX(view, w, it.abs)
              const x1 = dayToX(view, w, it.endAbs)
              if (x1 < -20 || x0 > w + 20) return null
              return <i key={`r${it.e.id}`} className="chron-h__range" style={{ left: x0, width: Math.max(6, x1 - x0), top: axisY, '--cat': it.color } as React.CSSProperties} aria-hidden="true" />
            })}

            {items.map((it) => {
              const x = dayToX(view, w, it.abs)
              if (x + it.w / 2 < -40 || x - it.w / 2 > w + 40) return null
              const lane = lanes.get(it.e.id) ?? -1
              const up = lane % 2 === 0
              const level = Math.floor(Math.max(lane, 0) / 2)
              const stem = (up ? 34 : 62) + level * 44
              const when = it.endAbs !== null ? `${formatDate(cfg, eventStart(it.e))} até ${formatDate(cfg, eventEnd(it.e)!)}` : formatDate(cfg, eventStart(it.e))
              const cls = `${it.e.id === selectedId ? ' is-selected' : ''}${!it.e.published ? ' is-hidden' : ''}`
              return (
                <div key={it.e.id} className={`chron-h__event${cls}`} style={{ left: x, top: axisY, '--cat': it.color } as React.CSSProperties}>
                  {lane >= 0 && (
                    <>
                      <i className="chron-h__stem" style={up ? { bottom: 0, height: stem } : { top: 0, height: stem }} aria-hidden="true" />
                      <button
                        type="button"
                        data-pill
                        className="chron-h__pill"
                        style={up ? { bottom: stem, width: it.w } : { top: stem, width: it.w, height: PILL_H }}
                        aria-label={`${it.e.title}, ${when}`}
                        aria-pressed={it.e.id === selectedId}
                        onClick={() => onSelect(it.e.id === selectedId ? null : it.e.id)}
                      >
                        <span>{it.e.title}</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    data-pill
                    className="chron-h__dot"
                    title={lane < 0 ? `${it.e.title} · ${when}` : undefined}
                    aria-label={`${it.e.title}, ${when}`}
                    tabIndex={lane >= 0 ? -1 : 0}
                    onClick={() => onSelect(it.e.id === selectedId ? null : it.e.id)}
                  />
                </div>
              )
            })}

            {hover !== null && hoverDate && !dragging && (
              <div className="chron-h__ghost" style={{ left: hover, top: axisY }} aria-hidden="true">
                <b>+</b>
                <span>{formatDate(cfg, hoverDate)}</span>
              </div>
            )}

            {events.length === 0 && (
              <p className="chron-h__empty" style={{ top: axisY + 96 }}>
                {canEdit ? 'Clique na linha para marcar o primeiro evento.' : 'Nenhum evento nesta linha do tempo ainda.'}
              </p>
            )}
          </>
        )}
      </div>

      <div className="chron-h__zoom" role="group" aria-label="Zoom">
        <button type="button" onClick={() => zoomBy(1 / 1.5)} aria-label="Afastar" title="Afastar">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M5.5 8h5M12.2 12.2 15.5 15.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
        </button>
        <button type="button" onClick={() => zoomBy(1.5)} aria-label="Aproximar" title="Aproximar">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M5.5 8h5M8 5.5v5M12.2 12.2 15.5 15.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
        </button>
        <i aria-hidden="true" />
        <button type="button" onClick={doFit} aria-label="Enquadrar tudo" title="Enquadrar tudo">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 6.5V3h3.5M11.5 3H15v3.5M15 11.5V15h-3.5M6.5 15H3v-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </div>
    </div>
  )
})
