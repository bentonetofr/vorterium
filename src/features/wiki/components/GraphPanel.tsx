import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { reloadOnReturn } from '../../../shared/lib/reloadOnReturn'
import { useNavigate } from 'react-router-dom'
import type { CampaignWithRole } from '../../../shared/types'
import { Loader } from '../../../shared/components/Loader'
import { WIKI_KINDS, autoSummary, kindInfo, otherEnd, relationLabelFor, type WikiEntry, type WikiKind, type WikiLink, normalize } from '../wikiPure'
import { listWikiEntries, listWikiLinks } from '../wikiService'
import { LIVE_MAX_NODES, buildGraph, buildInsights, fitBox, layoutGraph, neighborhood, stepLive, type EdgeGroup, type GraphNode, type Insight } from '../graphPure'
import './Graph.css'

// ────────────────────────────────────────────────────────
// Aba Grafo: o mapa das ligações do mundo. Cada entrada da Wiki é um ponto,
// cada conexão (ou citação no texto) é uma linha. O mestre ainda vê
// "insights": o que está solto, o que sustenta o resto, o que falta.
// ────────────────────────────────────────────────────────

const EDGE_LABEL: Record<EdgeGroup, string> = {
  alianca: 'Aliança', conflito: 'Conflito', familia: 'Família', geral: 'Outras ligações', mention: 'Citada no texto',
}

interface Box { x: number; y: number; w: number; h: number }

export function GraphPanel({ campaign }: { campaign: CampaignWithRole }) {
  const canSeeInsights = campaign.role === 'master' && !campaign.observer && !campaign.ghost
  const navigate = useNavigate()

  const [entries, setEntries] = useState<WikiEntry[]>([])
  const [links, setLinks] = useState<WikiLink[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const [e, l] = await Promise.all([listWikiEntries(campaign.id), listWikiLinks(campaign.id)])
      setEntries(e); setLinks(l); setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar o grafo.')
    } finally { setLoading(false) }
  }, [campaign.id])

  useEffect(() => { setLoading(true); void load() }, [load])
  useEffect(() => {
    return reloadOnReturn(() => { void load() })
  }, [load])

  // Posições calculadas uma vez por mudança dos dados (os filtros só escondem, não mexem no desenho).
  const model = useMemo(() => layoutGraph(buildGraph(entries, links, { mentions: true })), [entries, links])
  const insights = useMemo<Insight[]>(() => (canSeeInsights ? buildInsights(model, entries) : []), [model, entries, canSeeInsights])

  // ── Filtros ──
  const [kinds, setKinds] = useState<Set<WikiKind>>(new Set())
  const [showMentions, setShowMentions] = useState(true)
  const [hideSolitary, setHideSolitary] = useState(false)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const [hover, setHover] = useState<string | null>(null)
  const [focusDepth, setFocusDepth] = useState<0 | 1 | 2>(0)
  const [tab, setTab] = useState<'detalhes' | 'insights'>('detalhes')

  const visibleEdges = useMemo(() => model.edges.filter((e) => showMentions || e.kind === 'link'), [model, showMentions])

  const visibleIds = useMemo(() => {
    let ids = new Set(model.nodes.map((n) => n.id))
    if (kinds.size) ids = new Set([...ids].filter((id) => kinds.has(model.byId.get(id)!.entry.kind)))
    if (hideSolitary) {
      const linked = new Set<string>()
      for (const e of visibleEdges) { linked.add(e.from); linked.add(e.to) }
      ids = new Set([...ids].filter((id) => linked.has(id)))
    }
    if (focusDepth > 0 && selected && model.byId.has(selected)) {
      const near = neighborhood(model, selected, focusDepth)
      ids = new Set([...ids].filter((id) => near.has(id)))
      ids.add(selected)
    }
    return ids
  }, [model, kinds, hideSolitary, visibleEdges, focusDepth, selected])

  const nodes = useMemo(() => model.nodes.filter((n) => visibleIds.has(n.id)), [model, visibleIds])
  const edges = useMemo(() => visibleEdges.filter((e) => visibleIds.has(e.from) && visibleIds.has(e.to)), [visibleEdges, visibleIds])

  const q = normalize(query)
  const matches = useMemo(() => (q ? new Set(nodes.filter((n) => normalize(n.entry.title).includes(q)).map((n) => n.id)) : null), [nodes, q])

  // ── Câmera (zoom e arrastar) ──
  const svgRef = useRef<SVGSVGElement>(null)
  const [box, setBox] = useState<Box>({ x: -300, y: -200, w: 600, h: 400 })
  const baseW = useRef(600)
  const fitted = useRef('')

  const fit = useCallback((list: GraphNode[] = nodes) => {
    const el = svgRef.current
    const ratio = el && el.clientHeight > 0 ? el.clientWidth / el.clientHeight : 1.6
    const f = fitBox(list)
    // Mantém a proporção da tela, centralizando.
    let w = f.w, h = f.h
    if (w / h < ratio) w = h * ratio; else h = w / ratio
    const next = { x: f.x + f.w / 2 - w / 2, y: f.y + f.h / 2 - h / 2, w, h }
    baseW.current = w
    setBox(next)
  }, [nodes])

  // Encaixa tudo quando os dados mudam ou o conjunto visível muda de verdade.
  const sig = nodes.map((n) => n.id).join(',')
  useEffect(() => {
    if (loading || fitted.current === sig) return
    fitted.current = sig
    fit()
  }, [loading, sig, fit])

  const zoomAt = useCallback((factor: number, cx?: number, cy?: number) => {
    setBox((b) => {
      const w = Math.min(Math.max(b.w * factor, baseW.current / 12), baseW.current * 4)
      const f = w / b.w
      const px = cx ?? b.x + b.w / 2, py = cy ?? b.y + b.h / 2
      return { x: px - (px - b.x) * f, y: py - (py - b.y) * f, w, h: b.h * f }
    })
  }, [])

  useEffect(() => {
    const el = svgRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const m = el.getScreenCTM()
      if (!m) return
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse())
      zoomAt(e.deltaY > 0 ? 1.15 : 1 / 1.15, p.x, p.y)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [zoomAt, loading, entries.length])

  // ── Movimento ao vivo: arrastar um ponto puxa os ligados e empurra os vizinhos ──
  const [, setTick] = useState(0)
  const sim = useRef({ alpha: 0, raf: 0, pinned: null as string | null })
  const live = model.nodes.length <= LIVE_MAX_NODES
  const wake = useCallback((alpha: number) => {
    const s = sim.current
    s.alpha = Math.max(s.alpha, alpha)
    if (s.raf) return
    const loop = () => {
      const moved = stepLive(model, s.alpha, s.pinned)
      s.alpha = s.pinned ? Math.max(s.alpha * 0.985, 0.35) : s.alpha * 0.955
      setTick((t) => t + 1)
      if (!s.pinned && s.alpha < 0.03 && moved < 0.05) { s.raf = 0; s.alpha = 0; return }
      s.raf = requestAnimationFrame(loop)
    }
    s.raf = requestAnimationFrame(loop)
  }, [model])
  useEffect(() => {
    const s = sim.current
    return () => { cancelAnimationFrame(s.raf); s.raf = 0; s.alpha = 0; s.pinned = null }
  }, [model])

  const nodeDrag = useRef<{ id: string; sx: number; sy: number; dx: number; dy: number; moved: boolean; pid: number } | null>(null)
  const [dragging, setDragging] = useState<string | null>(null)
  const toGraph = (cx: number, cy: number) => {
    const m = svgRef.current?.getScreenCTM()
    return m ? new DOMPoint(cx, cy).matrixTransform(m.inverse()) : null
  }
  function onNodeDown(e: React.PointerEvent, n: GraphNode) {
    if (e.button !== 0) return
    const p = toGraph(e.clientX, e.clientY)
    if (!p) return
    nodeDrag.current = { id: n.id, sx: e.clientX, sy: e.clientY, dx: n.x - p.x, dy: n.y - p.y, moved: false, pid: e.pointerId }
  }

  const drag = useRef<{ sx: number; sy: number; box: Box; scale: number; moved: boolean } | null>(null)
  function onPointerDown(e: React.PointerEvent<SVGSVGElement>) {
    if ((e.target as Element).closest('.graph-node')) return
    const m = svgRef.current?.getScreenCTM()
    if (!m) return
    drag.current = { sx: e.clientX, sy: e.clientY, box, scale: 1 / m.a, moved: false }
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
  }
  function onPointerMove(e: React.PointerEvent<SVGSVGElement>) {
    const nd = nodeDrag.current
    if (nd) {
      if (!nd.moved) {
        if (Math.abs(e.clientX - nd.sx) + Math.abs(e.clientY - nd.sy) <= 4) return
        nd.moved = true
        setDragging(nd.id)
        sim.current.pinned = nd.id
        ;(e.currentTarget as Element).setPointerCapture(nd.pid)
      }
      const node = model.byId.get(nd.id)
      const p = toGraph(e.clientX, e.clientY)
      if (node && p) {
        node.x = p.x + nd.dx; node.y = p.y + nd.dy
        if (live) wake(0.7); else setTick((t) => t + 1)
      }
      return
    }
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.sx, dy = e.clientY - d.sy
    if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true
    setBox({ ...d.box, x: d.box.x - dx * d.scale, y: d.box.y - dy * d.scale })
  }
  function endNodeDrag() {
    const nd = nodeDrag.current
    nodeDrag.current = null
    if (nd?.moved) {
      sim.current.pinned = null
      setDragging(null)
      if (live) wake(0.35)
    }
  }
  function onPointerUp() {
    if (nodeDrag.current) { endNodeDrag(); return }
    const d = drag.current
    drag.current = null
    if (d && !d.moved) setSelected(null) // clique no vazio solta a seleção
  }

  function select(id: string) {
    setSelected(id)
    setTab('detalhes')
    const n = model.byId.get(id)
    if (n) setBox((b) => ({ ...b, x: n.x - b.w / 2, y: n.y - b.h / 2 }))
  }

  const zoomLevel = baseW.current / box.w
  // Quantos pixels da tela vale 1 unidade do desenho: os textos usam isso pra ficar sempre do mesmo tamanho.
  const unit = svgRef.current && box.w > 0 ? Math.max(svgRef.current.clientWidth, 1) / box.w : 1

  // ── Quem está em destaque ──
  const active = hover ?? selected
  const activeNear = useMemo(() => (active ? new Set([active, ...(model.adj.get(active) ?? [])]) : null), [active, model])
  const selectedNode = selected ? model.byId.get(selected) ?? null : null
  const selectedLinks = useMemo(
    () => (selected ? links.filter((l) => l.from_id === selected || l.to_id === selected) : []),
    [links, selected],
  )
  const cited = useMemo(() => {
    if (!selected) return { out: [] as WikiEntry[], inn: [] as WikiEntry[] }
    const linkedIds = new Set(selectedLinks.map((l) => otherEnd(l, selected)))
    const out: WikiEntry[] = [], inn: WikiEntry[] = []
    for (const e of model.edges) {
      if (e.kind !== 'mention') continue
      if (e.from === selected && !linkedIds.has(e.to)) out.push(model.byId.get(e.to)!.entry)
      if (e.to === selected && !linkedIds.has(e.from)) inn.push(model.byId.get(e.from)!.entry)
    }
    return { out, inn }
  }, [model, selected, selectedLinks])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setSelected(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const toggleKind = (k: WikiKind) => setKinds((prev) => { const n = new Set(prev); if (n.has(k)) n.delete(k); else n.add(k); return n })
  const presentKinds = useMemo(() => WIKI_KINDS.filter((k) => model.nodes.some((n) => n.entry.kind === k.id)), [model])
  const openInWiki = (id: string) => navigate(`/campanhas/${campaign.id}/wiki?e=${id}`)

  if (loading) return <Loader />
  if (error) return <div className="wiki-state"><p>{error}</p><button type="button" className="btn btn-ghost" onClick={() => { setLoading(true); void load() }}>Tentar de novo</button></div>

  const empty = model.nodes.length === 0

  return (
    <div className="wiki-panel graph-panel">
      <header className="wiki-head">
        <div>
          <h3 className="wiki-head__title">Grafo</h3>
          <p className="wiki-head__sub">
            Como as coisas de {campaign.name} se ligam
            {!empty ? ` · ${model.nodes.length} ${model.nodes.length === 1 ? 'entrada' : 'entradas'}, ${model.edges.filter((e) => e.kind === 'link').length} conexões` : ''}
          </p>
        </div>
      </header>

      {empty ? (
        <div className="wiki-state">
          <p>{canSeeInsights ? 'Ainda não há nada para mostrar.' : 'O mestre ainda não liberou nenhuma entrada.'}</p>
          <small>{canSeeInsights ? 'Crie entradas na Wiki e ligue umas às outras: elas aparecem aqui.' : 'Quando ele liberar, o mapa do mundo aparece aqui.'}</small>
          {canSeeInsights && <button type="button" className="btn btn-primary" onClick={() => navigate(`/campanhas/${campaign.id}/wiki`)}>Ir para a Wiki</button>}
        </div>
      ) : (
        <>
          <div className="wiki-toolbar">
            <div className="wiki-search">
              <svg className="wiki-search__icon" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.75" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="m10.5 10.5 3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
              <input
                type="search"
                className="wiki-input"
                value={query}
                placeholder="Achar no grafo…"
                aria-label="Achar uma entrada no grafo"
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && matches && matches.size) select([...matches][0]) }}
              />
            </div>
            <label className="graph-check">
              <input type="checkbox" checked={showMentions} onChange={(e) => setShowMentions(e.target.checked)} />
              <span>Citações no texto</span>
            </label>
            <label className="graph-check">
              <input type="checkbox" checked={hideSolitary} onChange={(e) => setHideSolitary(e.target.checked)} />
              <span>Esconder sem ligação</span>
            </label>
          </div>

          <div className="wiki-filters" role="group" aria-label="Filtrar por tipo">
            {presentKinds.map((k) => (
              <button
                key={k.id}
                type="button"
                aria-pressed={kinds.has(k.id)}
                className={`wiki-filter${kinds.has(k.id) ? ' wiki-filter--on' : ''}`}
                style={{ '--kind': k.color } as React.CSSProperties}
                onClick={() => toggleKind(k.id)}
              >
                <span className="wiki-glyph" aria-hidden="true">{k.glyph}</span>{k.plural} <b>{model.nodes.filter((n) => n.entry.kind === k.id).length}</b>
              </button>
            ))}
            {kinds.size > 0 && <button type="button" className="wiki-clear" onClick={() => setKinds(new Set())}>Mostrar todos</button>}
          </div>

          <div className="graph-layout">
            <div className="graph-stage">
              <svg
                ref={svgRef}
                className="graph-svg"
                viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
                role="group"
                aria-label="Grafo das entradas da Wiki. Use Tab para andar pelos pontos e Enter para escolher."
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={() => { drag.current = null; endNodeDrag() }}
              >
                <g className="graph-edges">
                  {edges.map((e) => {
                    const a = model.byId.get(e.from)!, b = model.byId.get(e.to)!
                    const lit = !activeNear || (activeNear.has(e.from) && activeNear.has(e.to) && (e.from === active || e.to === active))
                    return (
                      <g key={e.id} className={`graph-edge graph-edge--${e.group}${lit ? '' : ' is-dim'}${active && lit ? ' is-lit' : ''}`}>
                        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
                        {active && lit && e.label && (
                          <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 4 / unit} textAnchor="middle" style={{ fontSize: 11 / unit, strokeWidth: 4 / unit }}>{e.label}</text>
                        )}
                      </g>
                    )
                  })}
                </g>
                <g className="graph-nodes">
                  {nodes.map((n) => {
                    const k = kindInfo(n.entry.kind)
                    const dim = (activeNear && !activeNear.has(n.id)) || (matches && !matches.has(n.id))
                    const showLabel = n.id === selected || n.id === hover || (activeNear?.has(n.id) ?? false) || (matches?.has(n.id) ?? false) || nodes.length <= 40 || n.degree >= 3 || zoomLevel > 1.6
                    return (
                      <g
                        key={n.id}
                        className={`graph-node${n.id === dragging ? ' is-dragging' : ''}${n.id === selected ? ' is-selected' : ''}${dim ? ' is-dim' : ''}${!n.entry.published ? ' is-hidden' : ''}`}
                        style={{ '--kind': k.color } as React.CSSProperties}
                        transform={`translate(${n.x} ${n.y})`}
                        tabIndex={0}
                        role="button"
                        aria-label={`${n.entry.title}, ${k.label}, ${n.degree} ${n.degree === 1 ? 'ligação' : 'ligações'}${!n.entry.published ? ', escondida dos jogadores' : ''}`}
                        aria-pressed={n.id === selected}
                        onPointerDown={(e) => onNodeDown(e, n)}
                        onClick={() => select(n.id)}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(n.id) } }}
                        onPointerEnter={() => setHover(n.id)}
                        onPointerLeave={() => setHover(null)}
                        onFocus={() => setHover(n.id)}
                        onBlur={() => setHover(null)}
                      >
                        <clipPath id={`gc-${n.id}`}><circle r={n.r} /></clipPath>
                        <circle className="graph-node__halo" r={n.r + 6} />
                        <circle className="graph-node__dot" r={n.r} />
                        {n.entry.cover_url ? (
                          <image
                            href={n.entry.cover_url} x={-n.r} y={-n.r} width={n.r * 2} height={n.r * 2}
                            preserveAspectRatio="xMidYMid slice" clipPath={`url(#gc-${n.id})`}
                          />
                        ) : (
                          <text className="graph-node__initial" y={n.r * 0.36} textAnchor="middle" style={{ fontSize: n.r * 1.05 }}>{(n.entry.title.trim()[0] ?? '?').toUpperCase()}</text>
                        )}
                        <circle className="graph-node__ring" r={n.r} />
                        {showLabel && <text className="graph-node__label" y={n.r + 16 / unit} textAnchor="middle" style={{ fontSize: 12 / unit, strokeWidth: 4 / unit }}>{n.entry.title}</text>}
                      </g>
                    )
                  })}
                </g>
              </svg>

              <div className="graph-zoom" role="group" aria-label="Zoom">
                <button type="button" aria-label="Aproximar" onClick={() => zoomAt(1 / 1.3)}>+</button>
                <button type="button" aria-label="Afastar" onClick={() => zoomAt(1.3)}>−</button>
                <button type="button" aria-label="Ver tudo" title="Ver tudo" onClick={() => fit()}>
                  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </button>
              </div>
              {nodes.length === 0 && <div className="graph-none">Nenhuma entrada com esses filtros.</div>}
              <p className="graph-help">Arraste um ponto para mexer nele · arraste o fundo para andar · role para aproximar · clique para ver</p>
            </div>

            <aside className="graph-side" aria-label="Detalhes do grafo">
              {canSeeInsights && (
                <div className="wiki-seg graph-tabs" role="tablist" aria-label="Painel">
                  <button type="button" role="tab" aria-selected={tab === 'detalhes'} className={tab === 'detalhes' ? 'is-on' : ''} onClick={() => setTab('detalhes')}>Detalhes</button>
                  <button type="button" role="tab" aria-selected={tab === 'insights'} className={tab === 'insights' ? 'is-on' : ''} onClick={() => setTab('insights')}>
                    Insights{insights.filter((i) => i.tone !== 'info').length > 0 && <span className="graph-tabs__n">{insights.filter((i) => i.tone !== 'info').length}</span>}
                  </button>
                </div>
              )}

              {tab === 'insights' && canSeeInsights ? (
                <InsightsView insights={insights} onPick={(id) => id && select(id)} />
              ) : selectedNode ? (
                <div className="graph-detail" style={{ '--kind': kindInfo(selectedNode.entry.kind).color } as React.CSSProperties}>
                  <span className="wiki-kicker"><span className="wiki-glyph" aria-hidden="true">{kindInfo(selectedNode.entry.kind).glyph}</span>{kindInfo(selectedNode.entry.kind).label}{!selectedNode.entry.published && ' · escondida'}</span>
                  <h4 className="graph-detail__title">{selectedNode.entry.title}</h4>
                  {(selectedNode.entry.summary || autoSummary(selectedNode.entry.body, 120)) && (
                    <p className="graph-detail__sum">{selectedNode.entry.summary || autoSummary(selectedNode.entry.body, 120)}</p>
                  )}
                  <div className="graph-detail__actions">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => openInWiki(selectedNode.id)}>Abrir na Wiki</button>
                    <div className="wiki-seg" role="group" aria-label="Mostrar só o entorno">
                      <button type="button" className={focusDepth === 0 ? 'is-on' : ''} aria-pressed={focusDepth === 0} onClick={() => setFocusDepth(0)}>Tudo</button>
                      <button type="button" className={focusDepth === 1 ? 'is-on' : ''} aria-pressed={focusDepth === 1} onClick={() => setFocusDepth(1)}>Vizinhas</button>
                      <button type="button" className={focusDepth === 2 ? 'is-on' : ''} aria-pressed={focusDepth === 2} onClick={() => setFocusDepth(2)}>2 passos</button>
                    </div>
                  </div>

                  {selectedLinks.length === 0 && cited.out.length === 0 && cited.inn.length === 0 && (
                    <p className="wiki-hint">Esta entrada ainda não tem ligações.{canSeeInsights ? ' Abra na Wiki e conecte a outra.' : ''}</p>
                  )}
                  {selectedLinks.length > 0 && (
                    <section>
                      <h5 className="graph-detail__h">Conexões</h5>
                      <ul className="graph-list">
                        {selectedLinks.map((l) => {
                          const other = model.byId.get(otherEnd(l, selectedNode.id))
                          if (!other) return null
                          return <GraphRow key={l.id} entry={other.entry} note={relationLabelFor(l, selectedNode.id)} onPick={() => select(other.id)} />
                        })}
                      </ul>
                    </section>
                  )}
                  {cited.out.length > 0 && (
                    <section>
                      <h5 className="graph-detail__h">Cita no texto</h5>
                      <ul className="graph-list">{cited.out.map((e) => <GraphRow key={e.id} entry={e} onPick={() => select(e.id)} />)}</ul>
                    </section>
                  )}
                  {cited.inn.length > 0 && (
                    <section>
                      <h5 className="graph-detail__h">Citada em</h5>
                      <ul className="graph-list">{cited.inn.map((e) => <GraphRow key={e.id} entry={e} onPick={() => select(e.id)} />)}</ul>
                    </section>
                  )}
                </div>
              ) : (
                <Legend model={model} />
              )}
            </aside>
          </div>
        </>
      )}
    </div>
  )
}

function GraphRow({ entry, note, onPick }: { entry: WikiEntry; note?: string; onPick: () => void }) {
  const k = kindInfo(entry.kind)
  return (
    <li>
      <button type="button" style={{ '--kind': k.color } as React.CSSProperties} onClick={onPick}>
        <span className="wiki-glyph wiki-glyph--sm" aria-hidden="true">{k.glyph}</span>
        <span className="graph-list__name">{entry.title}</span>
        {note && <small>{note}</small>}
      </button>
    </li>
  )
}

function Legend({ model }: { model: ReturnType<typeof buildGraph> }) {
  const groups = (['alianca', 'conflito', 'familia', 'geral', 'mention'] as EdgeGroup[]).filter((g) => model.edges.some((e) => e.group === g))
  return (
    <div className="graph-legend">
      <h4 className="graph-detail__title">Como ler</h4>
      <p className="wiki-hint">Cada ponto é uma entrada; quanto maior, mais ligações tem. A cor mostra o tipo. Passe o mouse (ou use Tab) para ver só quem está ligado.</p>
      <ul className="graph-legend__lines">
        {groups.map((g) => (
          <li key={g}><svg width="34" height="8" aria-hidden="true"><line className={`graph-edge--${g}`} x1="1" y1="4" x2="33" y2="4" strokeWidth="2" strokeDasharray={g === 'mention' ? '4 4' : undefined} /></svg>{EDGE_LABEL[g]}</li>
        ))}
        <li><svg width="34" height="14" aria-hidden="true"><circle cx="17" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 3" /></svg>Escondida dos jogadores</li>
      </ul>
      <p className="wiki-hint">{model.components.length > 1 ? `O mundo tem ${model.components.length} grupos que não se tocam.` : 'Tudo está ligado em um grupo só.'}</p>
    </div>
  )
}

function InsightsView({ insights, onPick }: { insights: Insight[]; onPick: (id?: string) => void }) {
  if (insights.length === 0) {
    return <div className="graph-legend"><h4 className="graph-detail__title">Tudo em ordem</h4><p className="wiki-hint">Nenhum ponto solto por enquanto. Conforme o mundo cresce, as dicas aparecem aqui.</p></div>
  }
  return (
    <div className="graph-insights">
      {insights.map((ins) => (
        <section key={ins.id} className={`graph-insight graph-insight--${ins.tone}`}>
          <h5>{ins.title}</h5>
          <p>{ins.hint}</p>
          <ul>
            {ins.items.slice(0, 8).map((it, i) => (
              <li key={`${it.entryId}-${i}`}>
                <button type="button" onClick={() => onPick(it.entryId)}>
                  <span>{it.label}</span>{it.note && <small>{it.note}</small>}
                </button>
              </li>
            ))}
            {ins.items.length > 8 && <li className="graph-insight__more">e mais {ins.items.length - 8}…</li>}
          </ul>
        </section>
      ))}
    </div>
  )
}
