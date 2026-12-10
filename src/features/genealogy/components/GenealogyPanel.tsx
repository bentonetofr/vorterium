import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { reloadOnReturn } from '../../../shared/lib/reloadOnReturn'
import type { CampaignWithRole } from '../../../shared/types'
import { Loader } from '../../../shared/components/Loader'
import { kindInfo, normalize, type WikiEntry, type WikiLink } from '../../wiki/wikiPure'
import { listWikiEntries, listWikiLinks } from '../../wiki/wikiService'
import { WikiAvatar } from '../../wiki/components/WikiAvatar'
import { WikiConnectionsDialog } from '../../wiki/components/WikiConnectionsDialog'
import { defaultCalendar, formatShort, type CalendarConfig, type TimelineEvent, categoryInfo, sortEvents } from '../../chronicle/chroniclePure'
import { getCalendar, listEvents } from '../../chronicle/chronicleService'
import {
  CARD_H, CARD_W, buildTree, kinOf, lineage, withoutFamily, wrapName, type Person, type TreeModel,
} from '../genealogyPure'
import './Genealogy.css'

// ────────────────────────────────────────────────────────
// Aba Genealogia: a árvore das famílias do mundo. Lê as conexões de família
// da Wiki (pai/mãe, irmão, cônjuge, avô, padrinho) e as datas de nascimento e
// morte do Cronos. Cada pessoa é um cartão com a foto da Wiki; clicar numa
// pessoa mostra a linhagem dela e abre os detalhes.
// ────────────────────────────────────────────────────────

interface Box { x: number; y: number; w: number; h: number }
type Mode = 'tudo' | 'linhagem' | 'acima' | 'abaixo'

const MODE_LABEL: Record<Mode, string> = { tudo: 'Tudo', linhagem: 'Linhagem', acima: 'Ancestrais', abaixo: 'Descendentes' }

/** Caminho com cantos arredondados passando por `pts`. */
function roundedPath(pts: [number, number][], r = 14): string {
  const p = pts.filter((q, i) => i === 0 || q[0] !== pts[i - 1][0] || q[1] !== pts[i - 1][1])
  if (p.length < 2) return ''
  let d = `M${p[0][0]} ${p[0][1]}`
  for (let i = 1; i < p.length - 1; i++) {
    const [x0, y0] = p[i - 1], [x1, y1] = p[i], [x2, y2] = p[i + 1]
    const l1 = Math.hypot(x1 - x0, y1 - y0), l2 = Math.hypot(x2 - x1, y2 - y1)
    const k = Math.min(r, l1 / 2, l2 / 2)
    d += `L${x1 - ((x1 - x0) / l1) * k} ${y1 - ((y1 - y0) / l1) * k}Q${x1} ${y1} ${x1 + ((x2 - x1) / l2) * k} ${y1 + ((y2 - y1) / l2) * k}`
  }
  const last = p[p.length - 1]
  return `${d}L${last[0]} ${last[1]}`
}

export function GenealogyPanel({ campaign }: { campaign: CampaignWithRole }) {
  const canEdit = campaign.role === 'master' && !campaign.observer && !campaign.ghost
  const navigate = useNavigate()

  const [entries, setEntries] = useState<WikiEntry[]>([])
  const [links, setLinks] = useState<WikiLink[]>([])
  const [events, setEvents] = useState<TimelineEvent[]>([])
  const [calendar, setCalendar] = useState<CalendarConfig>(defaultCalendar)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const [e, l] = await Promise.all([listWikiEntries(campaign.id), listWikiLinks(campaign.id)])
      setEntries(e); setLinks(l); setError(null)
      // As datas vêm do Cronos; sem ele a árvore funciona do mesmo jeito.
      try {
        const [c, ev] = await Promise.all([getCalendar(campaign.id), listEvents(campaign.id)])
        setCalendar(c); setEvents(ev)
      } catch { setEvents([]) }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar a genealogia.')
    } finally { setLoading(false) }
  }, [campaign.id])

  useEffect(() => { setLoading(true); void load() }, [load])
  useEffect(() => reloadOnReturn(() => { void load() }), [load])

  const model: TreeModel = useMemo(() => buildTree(entries, links, events, { calendar }), [entries, links, events, calendar])

  // ── Seleção e filtros ──
  const [familyIdx, setFamilyIdx] = useState<number | 'all'>(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [mode, setMode] = useState<Mode>('tudo')
  const [query, setQuery] = useState('')
  const [connectFor, setConnectFor] = useState<WikiEntry | null>(null)

  const family = typeof familyIdx === 'number' ? model.families[familyIdx] ?? model.families[0] : null
  const sel = selected ? model.byId.get(selected) ?? null : null

  const lit = useMemo(() => {
    if (!sel) return null
    const base = lineage(model, sel.id, mode === 'acima' ? 'acima' : mode === 'abaixo' ? 'abaixo' : 'tudo')
    for (const id of [...base]) for (const s of model.spouses.get(id) ?? []) if (model.byId.has(s)) base.add(s)
    return base
  }, [model, sel, mode])

  const hideOthers = mode !== 'tudo'
  const shown: Person[] = useMemo(() => {
    let list = family ? model.people.filter((p) => p.family === family.index) : model.people
    if (lit && hideOthers) list = list.filter((p) => lit.has(p.id))
    return list
  }, [model, family, lit, hideOthers])
  const shownIds = useMemo(() => new Set(shown.map((p) => p.id)), [shown])

  const q = normalize(query)
  const hits = useMemo(() => (q ? model.people.filter((p) => normalize(p.entry.title).includes(q)) : []), [model, q])

  // ── Câmera ──
  const svgRef = useRef<SVGSVGElement>(null)
  const [box, setBox] = useState<Box>({ x: -300, y: -100, w: 800, h: 520 })
  const baseW = useRef(800)
  const fitted = useRef('')
  const fit = useCallback((list: Person[]) => {
    const el = svgRef.current
    const ratio = el && el.clientHeight > 0 ? el.clientWidth / el.clientHeight : 1.6
    if (list.length === 0) return
    const pad = 70
    const x0 = Math.min(...list.map((p) => p.x - CARD_W / 2)) - pad, x1 = Math.max(...list.map((p) => p.x + CARD_W / 2)) + pad
    const y0 = Math.min(...list.map((p) => p.y)) - pad, y1 = Math.max(...list.map((p) => p.y + CARD_H)) + pad
    let w = Math.max(x1 - x0, 520), h = Math.max(y1 - y0, 360)
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
    if (w / h < ratio) w = h * ratio; else h = w / ratio
    baseW.current = w
    setBox({ x: cx - w / 2, y: cy - h / 2, w, h })
  }, [])

  const sig = `${family?.index ?? 'all'}|${hideOthers ? [...shownIds].join(',') : ''}|${model.people.length}`
  useEffect(() => {
    if (loading || fitted.current === sig || shown.length === 0) return
    fitted.current = sig
    fit(shown)
  }, [loading, sig, shown, fit])

  const zoomAt = useCallback((factor: number, cx?: number, cy?: number) => {
    setBox((b) => {
      const w = Math.min(Math.max(b.w * factor, baseW.current / 6), baseW.current * 5)
      const f = w / b.w
      const px = cx ?? b.x + b.w / 2, py = cy ?? b.y + b.h / 2
      return { x: px - (px - b.x) * f, y: py - (py - b.y) * f, w, h: b.h * f }
    })
  }, [])

  const hasStage = !loading && model.people.length > 0
  useEffect(() => {
    const el = svgRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const m = el.getScreenCTM()
      if (!m) return
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse())
      zoomAt(Math.exp(e.deltaY * 0.0016), p.x, p.y)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [zoomAt, hasStage])

  const drag = useRef<{ sx: number; sy: number; box: Box; scale: number; moved: boolean } | null>(null)
  function onPointerDown(e: React.PointerEvent<SVGSVGElement>) {
    const m = svgRef.current?.getScreenCTM()
    if (!m) return
    drag.current = { sx: e.clientX, sy: e.clientY, box, scale: 1 / m.a, moved: false }
  }
  function onPointerMove(e: React.PointerEvent<SVGSVGElement>) {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.sx, dy = e.clientY - d.sy
    if (!d.moved && Math.abs(dx) + Math.abs(dy) <= 4) return
    if (!d.moved) { d.moved = true; ;(e.currentTarget as Element).setPointerCapture(e.pointerId) }
    setBox({ ...d.box, x: d.box.x - dx * d.scale, y: d.box.y - dy * d.scale })
  }
  function onPointerUp() {
    const d = drag.current
    drag.current = null
    if (d && !d.moved) { /* clique no vazio: mantém a seleção, o Esc solta */ }
  }

  function select(id: string, center = true) {
    const p = model.byId.get(id)
    if (!p) return
    setSelected(id)
    if (typeof familyIdx === 'number' && p.family !== familyIdx) setFamilyIdx(p.family)
    if (center) setBox((b) => ({ ...b, x: p.x - b.w / 2, y: p.y + CARD_H / 2 - b.h / 2 }))
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setSelected(null); setMode('tudo') } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // ── Linhas ──
  const dimmed = (ids: string[]) => !!lit && !ids.every((i) => lit.has(i))
  const paths = useMemo(() => {
    const out: { key: string; d: string; kind: 'parent' | 'sibling' | 'god'; ids: string[] }[] = []
    const marriedPair = new Set(model.marriages.map((m) => [m.a, m.b].sort().join('|')))
    for (const f of model.edges) {
      const ps = f.parents.map((id) => model.byId.get(id)!).filter(Boolean)
      const cs = f.children.map((id) => model.byId.get(id)!).filter(Boolean)
      if (!ps.length || !cs.length) continue
      const adjacent = ps.length === 2 && marriedPair.has([ps[0].id, ps[1].id].sort().join('|')) && ps[0].y === ps[1].y
      let anchor: [number, number]
      const pre: [number, number][][] = []
      if (adjacent) {
        anchor = [(ps[0].x + ps[1].x) / 2, ps[0].y + CARD_H * 0.42]
      } else {
        const busY = Math.max(...ps.map((p) => p.y + CARD_H)) + 22
        anchor = [ps.reduce((s, p) => s + p.x, 0) / ps.length, busY]
        for (const p of ps) pre.push([[p.x, p.y + CARD_H], [p.x, busY], anchor])
      }
      pre.forEach((pts, i) => out.push({ key: `${f.id}:p${i}`, d: roundedPath(pts, 10), kind: 'parent', ids: f.parents }))
      for (const c of cs) {
        const mid = c.y - 42
        out.push({ key: `${f.id}:${c.id}`, d: roundedPath([anchor, [anchor[0], mid], [c.x, mid], [c.x, c.y]]), kind: 'parent', ids: [...f.parents, c.id] })
      }
    }
    for (const bar of model.siblingBars) {
      const cs = bar.children.map((id) => model.byId.get(id)!).filter(Boolean)
      if (cs.length < 2) continue
      const mid = Math.min(...cs.map((c) => c.y)) - 42
      const cx = (Math.min(...cs.map((c) => c.x)) + Math.max(...cs.map((c) => c.x))) / 2
      cs.forEach((c) => out.push({ key: `sib:${c.id}`, d: roundedPath([[cx, mid], [c.x, mid], [c.x, c.y]]), kind: 'sibling', ids: bar.children }))
    }
    for (const g of model.godparents) {
      const a = model.byId.get(g.from), b = model.byId.get(g.to)
      if (!a || !b) continue
      const d = a.y === b.y
        ? `M${a.x} ${a.y + 14}C${a.x} ${a.y - 46} ${b.x} ${b.y - 46} ${b.x} ${b.y + 14}`
        : `M${a.x} ${a.y + CARD_H}C${a.x} ${a.y + CARD_H + 70} ${b.x} ${b.y - 70} ${b.x} ${b.y}`
      out.push({ key: `god:${g.from}:${g.to}`, d, kind: 'god', ids: [g.from, g.to] })
    }
    return out
  }, [model])

  const selectedEntry = sel?.entry ?? null
  const kin = useMemo(() => (sel ? kinOf(model, sel.id) : []), [model, sel])
  const selEvents = useMemo(() => (sel ? sortEvents(events.filter((e) => e.wiki_entry_id === sel.id)) : []), [events, sel])
  const missing = useMemo(() => (canEdit ? withoutFamily(entries, model) : []), [canEdit, entries, model])
  const hasDates = model.people.some((p) => p.birth || p.death)
  const openInWiki = (id: string) => navigate(`/campanhas/${campaign.id}/wiki?e=${id}`)

  if (loading) return <Loader />
  if (error) return <div className="wiki-state"><p>{error}</p><button type="button" className="btn btn-ghost" onClick={() => { setLoading(true); void load() }}>Tentar de novo</button></div>

  const dialog = connectFor && (
    <WikiConnectionsDialog
      entry={connectFor}
      entries={entries}
      links={links}
      initialGroup="familia"
      onLinkAdded={(l) => setLinks((prev) => [...prev, l])}
      onLinkRemoved={(id) => setLinks((prev) => prev.filter((l) => l.id !== id))}
      onClose={() => setConnectFor(null)}
    />
  )

  if (model.people.length === 0) {
    return (
      <div className="wiki-panel gen-panel">
        <header className="wiki-head"><div><h3 className="wiki-head__title">Genealogia</h3><p className="wiki-head__sub">A árvore das famílias de {campaign.name}</p></div></header>
        <div className="wiki-state">
          <p>{canEdit ? 'Ainda não há nenhum parentesco.' : 'O mestre ainda não mostrou nenhuma família.'}</p>
          <small>{canEdit ? 'Abra uma entrada da Wiki, vá em Conexões e ligue como Pai/Mãe de, Cônjuge de, Irmão/Irmã de… a árvore aparece aqui sozinha.' : 'Quando ele ligar os parentescos, a árvore aparece aqui.'}</small>
          {canEdit && missing.length > 0 && (
            <div className="gen-start">
              <span>Comece por alguém:</span>
              <div>{missing.slice(0, 8).map((e) => <button key={e.id} type="button" className="gen-chip" onClick={() => setConnectFor(e)}><WikiAvatar entry={e} size={22} />{e.title}</button>)}</div>
            </div>
          )}
          {canEdit && <button type="button" className="btn btn-ghost" onClick={() => navigate(`/campanhas/${campaign.id}/wiki`)}>Ir para a Wiki</button>}
        </div>
        {dialog}
      </div>
    )
  }

  const people = shown
  const lineWidth = 2

  return (
    <div className="wiki-panel gen-panel">
      <header className="wiki-head">
        <div>
          <h3 className="wiki-head__title">Genealogia</h3>
          <p className="wiki-head__sub">
            {model.people.length} {model.people.length === 1 ? 'pessoa' : 'pessoas'} em {model.families.length} {model.families.length === 1 ? 'família' : 'famílias'}
            {hasDates ? ' · datas do Cronos' : ''}
          </p>
        </div>
      </header>

      <div className="wiki-toolbar gen-toolbar">
        <select
          className="wiki-input gen-select"
          aria-label="Família"
          value={String(familyIdx)}
          onChange={(e) => { setFamilyIdx(e.target.value === 'all' ? 'all' : Number(e.target.value)); setSelected(null); setMode('tudo') }}
        >
          {model.families.map((f) => <option key={f.index} value={f.index}>{f.name} · {f.ids.length}</option>)}
          {model.families.length > 1 && <option value="all">Todas as famílias</option>}
        </select>
        <div className="wiki-search gen-search">
          <svg className="wiki-search__icon" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.75" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="m10.5 10.5 3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
          <input
            type="search" className="wiki-input" value={query} placeholder="Achar uma pessoa…" aria-label="Achar uma pessoa"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && hits[0]) { select(hits[0].id); setQuery('') } }}
          />
          {hits.length > 0 && (
            <ul className="wiki-mention-list gen-hits" role="listbox">
              {hits.slice(0, 6).map((p) => (
                <li key={p.id} role="option"><button type="button" onClick={() => { select(p.id); setQuery('') }}><WikiAvatar entry={p.entry} size={26} />{p.entry.title}<small>{family && p.family !== family.index ? model.families[p.family].name : p.life}</small></button></li>
              ))}
            </ul>
          )}
        </div>
        {sel && (
          <div className="wiki-seg" role="group" aria-label="O que mostrar">
            {(Object.keys(MODE_LABEL) as Mode[]).map((m) => (
              <button key={m} type="button" className={mode === m ? 'is-on' : ''} aria-pressed={mode === m} onClick={() => setMode(m)}>{MODE_LABEL[m]}</button>
            ))}
          </div>
        )}
      </div>

      <div className="gen-layout">
        <div className="gen-stage">
          <svg
            ref={svgRef}
            className="gen-svg"
            viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
            role="group"
            aria-label="Árvore genealógica. Use Tab para andar pelas pessoas e Enter para escolher."
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={() => { drag.current = null }}
          >
            <defs>
              <clipPath id="gen-photo"><rect x={6} y={6} width={CARD_W - 12} height={CARD_W - 12} rx={11} /></clipPath>
            </defs>

            <g className="gen-lines" strokeWidth={lineWidth}>
              {paths.filter((p) => p.ids.every((i) => shownIds.has(i))).map((p) => (
                <path key={p.key} d={p.d} className={`gen-line gen-line--${p.kind}${dimmed(p.ids) ? ' is-dim' : ''}`} />
              ))}
              {model.marriages.filter((m) => shownIds.has(m.a) && shownIds.has(m.b)).map((m) => {
                const a = model.byId.get(m.a)!, b = model.byId.get(m.b)!
                const y = a.y + CARD_H * 0.42
                const x0 = Math.min(a.x, b.x) + CARD_W / 2, x1 = Math.max(a.x, b.x) - CARD_W / 2
                const cx = (x0 + x1) / 2
                return (
                  <g key={`${m.a}|${m.b}`} className={`gen-marriage${dimmed([m.a, m.b]) ? ' is-dim' : ''}`}>
                    <line x1={x0} y1={y} x2={x1} y2={y} />
                    <circle cx={cx - 4} cy={y} r={5.5} /><circle cx={cx + 4} cy={y} r={5.5} />
                  </g>
                )
              })}
            </g>

            <g className="gen-cards">
              {people.map((p) => {
                const k = kindInfo(p.entry.kind)
                const lines = wrapName(p.entry.title)
                const isSel = p.id === selected
                const off = lit ? !lit.has(p.id) : false
                return (
                  <g
                    key={p.id}
                    className={`gen-card${isSel ? ' is-selected' : ''}${off ? ' is-dim' : ''}${p.dead ? ' is-dead' : ''}${!p.entry.published ? ' is-hidden' : ''}`}
                    style={{ '--kind': k.color } as React.CSSProperties}
                    transform={`translate(${p.x - CARD_W / 2} ${p.y})`}
                    tabIndex={0}
                    role="button"
                    aria-pressed={isSel}
                    aria-label={`${p.entry.title}${p.life ? `, ${p.life}` : ''}${!p.entry.published ? ', escondida dos jogadores' : ''}`}
                    onClick={() => (isSel ? setSelected(null) : select(p.id, false))}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(p.id, false) } }}
                  >
                    <rect className="gen-card__bg" width={CARD_W} height={CARD_H} rx={16} />
                    {p.entry.cover_url ? (
                      <image className="gen-card__img" href={p.entry.cover_url} x={0} y={0} width={CARD_W} height={CARD_W} preserveAspectRatio="xMidYMid slice" clipPath="url(#gen-photo)" />
                    ) : (
                      <g>
                        <rect className="gen-card__ph" x={6} y={6} width={CARD_W - 12} height={CARD_W - 12} rx={11} />
                        <text className="gen-card__initial" x={CARD_W / 2} y={CARD_W / 2 + 14} textAnchor="middle">{(p.entry.title.trim()[0] ?? '?').toUpperCase()}</text>
                      </g>
                    )}
                    {lines.map((t, i) => <text key={i} className="gen-card__name" x={CARD_W / 2} y={CARD_W + 18 + i * 15} textAnchor="middle">{t}</text>)}
                    {p.life && <text className="gen-card__life" x={CARD_W / 2} y={CARD_H - 10} textAnchor="middle">{p.life.length > 22 ? p.life.slice(0, 21) + '…' : p.life}</text>}
                  </g>
                )
              })}
            </g>
          </svg>

          <div className="gen-zoom" role="group" aria-label="Zoom">
            <button type="button" aria-label="Aproximar" onClick={() => zoomAt(1 / 1.3)}>+</button>
            <button type="button" aria-label="Afastar" onClick={() => zoomAt(1.3)}>−</button>
            <button type="button" aria-label="Ver tudo" title="Ver tudo" onClick={() => fit(shown)}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
          </div>
          <p className="gen-help">Arraste para andar · role para aproximar · clique numa pessoa</p>
        </div>

        <aside className="gen-side" aria-label="Detalhes da genealogia">
          {sel && selectedEntry ? (
            <div className="gen-detail" style={{ '--kind': kindInfo(selectedEntry.kind).color } as React.CSSProperties}>
              <div className="gen-detail__head">
                <WikiAvatar entry={selectedEntry} size={72} />
                <div>
                  <span className="wiki-kicker"><span className="wiki-glyph" aria-hidden="true" />{kindInfo(selectedEntry.kind).label}{!selectedEntry.published && ' · escondida'}</span>
                  <h4 className="gen-detail__title">{selectedEntry.title}</h4>
                  {sel.life && <p className="gen-detail__life">{sel.life}{sel.age !== null && ` · ${sel.age} ${sel.age === 1 ? 'ano' : 'anos'}${sel.dead ? ' ao morrer' : ''}`}</p>}
                </div>
              </div>
              {selectedEntry.summary && <p className="gen-detail__sum">{selectedEntry.summary}</p>}
              <div className="gen-detail__actions">
                <button type="button" className="btn btn-primary btn-sm" onClick={() => openInWiki(sel.id)}>Abrir na Wiki</button>
                {canEdit && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConnectFor(selectedEntry)}>Editar família</button>}
              </div>

              {kin.map((g) => (
                <section key={g.label}>
                  <h5 className="gen-detail__h">{g.label}</h5>
                  <ul className="gen-list">
                    {g.ids.map((id) => {
                      const p = model.byId.get(id)
                      if (!p) return null
                      return (
                        <li key={id}>
                          <button type="button" onClick={() => select(id)}>
                            <WikiAvatar entry={p.entry} size={34} />
                            <span className="gen-list__who"><strong>{p.entry.title}</strong>{p.life && <small>{p.life}</small>}</span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              ))}
              {kin.length === 0 && <p className="wiki-hint">Sem parentes ligados.</p>}

              {selEvents.length > 0 && (
                <section>
                  <h5 className="gen-detail__h">No Cronos</h5>
                  <ul className="gen-events">
                    {selEvents.map((ev) => (
                      <li key={ev.id} style={{ '--cat': categoryInfo(ev.category).color } as React.CSSProperties}>
                        <span className="gen-events__dot" aria-hidden="true" />
                        <span><strong>{ev.title}</strong><small>{formatShort(calendar, { year: ev.year, month: ev.month, day: ev.day })} · {categoryInfo(ev.category).label}</small></span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          ) : (
            <div className="gen-intro">
              <h4 className="gen-detail__title">{family ? family.name : 'Todas as famílias'}</h4>
              <p className="wiki-hint">
                {family ? `${family.ids.length} pessoas em ${new Set(shown.map((p) => p.gen)).size} gerações.` : `${model.people.length} pessoas.`} Clique em alguém para ver a linhagem e os detalhes.
              </p>
              <ul className="gen-legend">
                <li><svg width="34" height="14" aria-hidden="true"><path d="M17 0v7M5 7h24M5 7v7M29 7v7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>Pais e filhos</li>
                <li><svg width="34" height="14" aria-hidden="true"><circle cx="13" cy="7" r="5.5" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="21" cy="7" r="5.5" fill="none" stroke="currentColor" strokeWidth="2" /></svg>Casamento</li>
                <li><svg width="34" height="14" aria-hidden="true"><path d="M2 12C14 -4 20 -4 32 12" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" /></svg>Padrinho ou madrinha</li>
                <li><span className="gen-legend__ph" aria-hidden="true" />Foto apagada: já morreu</li>
              </ul>
              {canEdit && !hasDates && <p className="wiki-hint">As datas vêm do Cronos: crie eventos de Nascimento e Morte ligados à entrada da pessoa.</p>}

              {canEdit && model.warnings.length > 0 && (
                <section>
                  <h5 className="gen-detail__h">Atenção</h5>
                  <ul className="gen-warn">
                    {model.warnings.slice(0, 6).map((w) => <li key={w.id}><button type="button" onClick={() => select(w.ids[0])}>{w.text}</button></li>)}
                  </ul>
                </section>
              )}
              {canEdit && missing.length > 0 && (
                <section>
                  <h5 className="gen-detail__h">Sem família ainda <span>{missing.length}</span></h5>
                  <ul className="gen-list">
                    {missing.slice(0, 8).map((e) => (
                      <li key={e.id}><button type="button" onClick={() => setConnectFor(e)}><WikiAvatar entry={e} size={34} /><span className="gen-list__who"><strong>{e.title}</strong><small>Ligar a alguém</small></span></button></li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}
        </aside>
      </div>
      {dialog}
    </div>
  )
}
