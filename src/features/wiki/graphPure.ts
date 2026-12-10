import {
  bodyMentionIds, isWikiHtml, mentionNames, normalize, relationInfo, resolveMention,
  type RelationGroup, type WikiEntry, type WikiLink,
} from './wikiPure'

// ────────────────────────────────────────────────────────
// Grafo da Wiki: as entradas viram pontos e as conexões (e citações no texto)
// viram linhas. Tudo aqui é conta pura, sem tela: monta o grafo, acha os grupos,
// posiciona os pontos e gera os "insights" (o que falta, o que está solto…).
// ────────────────────────────────────────────────────────

export const GRAPH_FEATURE = 'grafo'

export type EdgeKind = 'link' | 'mention'
export type EdgeGroup = RelationGroup | 'mention'

export interface GraphEdge {
  id: string
  from: string
  to: string
  kind: EdgeKind
  group: EdgeGroup
  /** "Aliado de", "Pai/Mãe de"… (vazio nas citações). */
  label: string
}

export interface GraphNode {
  id: string
  entry: WikiEntry
  /** Quantas ligações (conexões + citações, sem contar repetida). */
  degree: number
  /** Número do grupo ligado (0 = o maior). */
  component: number
  x: number
  y: number
  r: number
  /** Velocidade do movimento ao vivo (só existe depois que o ponto começa a se mexer). */
  vx?: number
  vy?: number
}

export interface GraphModel {
  nodes: GraphNode[]
  edges: GraphEdge[]
  byId: Map<string, GraphNode>
  /** Vizinhos de cada ponto. */
  adj: Map<string, Set<string>>
  /** Grupos ligados entre si, o maior primeiro. */
  components: string[][]
}

export interface GraphOptions {
  /** Desenhar também as citações feitas no texto (@menção). */
  mentions: boolean
}

/** Monta pontos, linhas e grupos (ainda sem posição). */
export function buildGraph(entries: WikiEntry[], links: WikiLink[], opts: GraphOptions = { mentions: true }): GraphModel {
  const ids = new Set(entries.map((e) => e.id))
  const edges: GraphEdge[] = []
  const pair = new Set<string>()
  const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`)

  for (const l of links) {
    if (!ids.has(l.from_id) || !ids.has(l.to_id) || l.from_id === l.to_id) continue
    const info = relationInfo(l.relation)
    edges.push({ id: `l:${l.id}`, from: l.from_id, to: l.to_id, kind: 'link', group: info.group, label: info.label })
    pair.add(key(l.from_id, l.to_id))
  }

  if (opts.mentions) {
    for (const e of entries) {
      for (const target of bodyMentionIds(e.body, entries)) {
        const to = entries.find((x) => x.id.toLowerCase() === target)?.id
        if (!to || to === e.id) continue
        const k = key(e.id, to)
        if (pair.has(k)) continue // já existe uma conexão entre os dois: não repete
        pair.add(k)
        edges.push({ id: `m:${e.id}>${to}`, from: e.id, to, kind: 'mention', group: 'mention', label: '' })
      }
    }
  }

  const adj = new Map<string, Set<string>>(entries.map((e) => [e.id, new Set<string>()]))
  for (const ed of edges) { adj.get(ed.from)!.add(ed.to); adj.get(ed.to)!.add(ed.from) }

  // Grupos ligados (busca em largura), do maior pro menor.
  const seen = new Set<string>()
  const components: string[][] = []
  for (const e of entries) {
    if (seen.has(e.id)) continue
    const comp: string[] = []
    const queue = [e.id]
    seen.add(e.id)
    while (queue.length) {
      const cur = queue.pop()!
      comp.push(cur)
      for (const n of adj.get(cur)!) if (!seen.has(n)) { seen.add(n); queue.push(n) }
    }
    components.push(comp)
  }
  components.sort((a, b) => b.length - a.length)
  const compOf = new Map<string, number>()
  components.forEach((c, i) => c.forEach((id) => compOf.set(id, i)))

  const nodes: GraphNode[] = entries.map((entry) => {
    const degree = adj.get(entry.id)!.size
    return { id: entry.id, entry, degree, component: compOf.get(entry.id) ?? 0, x: 0, y: 0, r: nodeRadius(degree) }
  })
  return { nodes, edges, byId: new Map(nodes.map((n) => [n.id, n])), adj, components }
}

export function nodeRadius(degree: number): number {
  return Math.round((17 + Math.sqrt(degree) * 3.4) * 10) / 10
}

// ── Posição dos pontos (força: ligados se atraem, todos se afastam) ──

/** Sorteio repetível (mesma entrada, mesmo desenho). */
function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 }
}

function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

/** Posiciona os pontos perto de (0, 0). Mexe nos `x`/`y` do próprio modelo. */
export function layoutGraph(model: GraphModel, iterations?: number): GraphModel {
  const nodes = model.nodes
  const n = nodes.length
  if (n === 0) return model
  const rnd = seeded(hash(nodes.map((x) => x.id).sort().join(',')))
  const spread = 60 + Math.sqrt(n) * 38
  nodes.forEach((nd, i) => {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.6
    const rad = spread * (0.35 + rnd() * 0.65)
    nd.x = Math.cos(a) * rad
    nd.y = Math.sin(a) * rad
  })
  if (n === 1) { nodes[0].x = 0; nodes[0].y = 0; return model }

  const idx = new Map(nodes.map((nd, i) => [nd.id, i]))
  const pairs = model.edges.map((e) => [idx.get(e.from)!, idx.get(e.to)!] as const)
  const px = new Float64Array(n), py = new Float64Array(n)
  const fx = new Float64Array(n), fy = new Float64Array(n)
  nodes.forEach((nd, i) => { px[i] = nd.x; py[i] = nd.y })

  const rest = 120           // tamanho "natural" de uma linha
  const cutoff = 330        // além disso, dois pontos nem se empurram
  const steps = iterations ?? Math.max(60, Math.min(320, Math.round(900000 / Math.max(n, 1) / 12)))

  for (let it = 0; it < steps; it++) {
    const cool = 1 - it / steps
    fx.fill(0); fy.fill(0)

    // Repulsão só entre vizinhos próximos (grade), pra aguentar milhares de entradas.
    const cell = cutoff
    const grid = new Map<number, number[]>()
    for (let i = 0; i < n; i++) {
      const k = Math.floor(px[i] / cell) * 100003 + Math.floor(py[i] / cell)
      const arr = grid.get(k)
      if (arr) arr.push(i); else grid.set(k, [i])
    }
    for (let i = 0; i < n; i++) {
      const cx = Math.floor(px[i] / cell), cy = Math.floor(py[i] / cell)
      for (let gx = cx - 1; gx <= cx + 1; gx++) {
        for (let gy = cy - 1; gy <= cy + 1; gy++) {
          const bucket = grid.get(gx * 100003 + gy)
          if (!bucket) continue
          for (const j of bucket) {
            if (j <= i) continue
            let dx = px[i] - px[j], dy = py[i] - py[j]
            let d2 = dx * dx + dy * dy
            if (d2 > cutoff * cutoff) continue
            if (d2 < 0.01) { dx = rnd() - 0.5; dy = rnd() - 0.5; d2 = dx * dx + dy * dy + 0.01 }
            const d = Math.sqrt(d2)
            const f = 11000 / d2
            fx[i] += (dx / d) * f; fy[i] += (dy / d) * f
            fx[j] -= (dx / d) * f; fy[j] -= (dy / d) * f
          }
        }
      }
    }
    // Mola nas linhas.
    for (const [a, b] of pairs) {
      const dx = px[b] - px[a], dy = py[b] - py[a]
      const d = Math.sqrt(dx * dx + dy * dy) || 0.01
      const f = (d - rest) * 0.045
      fx[a] += (dx / d) * f; fy[a] += (dy / d) * f
      fx[b] -= (dx / d) * f; fy[b] -= (dy / d) * f
    }
    // Gravidade leve pro centro (segura os grupos soltos por perto).
    for (let i = 0; i < n; i++) { fx[i] -= px[i] * 0.02; fy[i] -= py[i] * 0.02 }
    const maxStep = 40 * cool + 1.5
    for (let i = 0; i < n; i++) {
      const m = Math.sqrt(fx[i] * fx[i] + fy[i] * fy[i])
      const k = m > maxStep ? maxStep / m : 1
      px[i] += fx[i] * k; py[i] += fy[i] * k
    }
  }
  nodes.forEach((nd, i) => { nd.x = Math.round(px[i] * 10) / 10; nd.y = Math.round(py[i] * 10) / 10 })
  return model
}

// ── Movimento ao vivo (arrastar um ponto e o resto acompanha) ──

/** Acima disso, não há simulação ao vivo: o ponto arrastado anda sozinho. */
export const LIVE_MAX_NODES = 700

/**
 * Um passo da física: pontos se afastam (e não se sobrepõem), linhas puxam
 * quem está ligado, uma gravidade leve segura o conjunto. `alpha` (1 → 0) é o
 * quanto o mundo ainda está "quente"; `pinned` é o ponto que o mouse segura.
 * Mexe nos `x`/`y`/`vx`/`vy` dos próprios pontos e devolve o maior deslocamento.
 */
export function stepLive(model: GraphModel, alpha: number, pinned?: string | null): number {
  const nodes = model.nodes
  const n = nodes.length
  if (n < 2) return 0
  const idx = new Map(nodes.map((nd, i) => [nd.id, i]))
  const fx = new Float64Array(n), fy = new Float64Array(n)
  const cutoff = 330
  const grid = new Map<number, number[]>()
  for (let i = 0; i < n; i++) {
    const k = Math.floor(nodes[i].x / cutoff) * 100003 + Math.floor(nodes[i].y / cutoff)
    const arr = grid.get(k)
    if (arr) arr.push(i); else grid.set(k, [i])
  }
  for (let i = 0; i < n; i++) {
    const a = nodes[i]
    const cx = Math.floor(a.x / cutoff), cy = Math.floor(a.y / cutoff)
    for (let gx = cx - 1; gx <= cx + 1; gx++) {
      for (let gy = cy - 1; gy <= cy + 1; gy++) {
        const bucket = grid.get(gx * 100003 + gy)
        if (!bucket) continue
        for (const j of bucket) {
          if (j <= i) continue
          const b = nodes[j]
          let dx = a.x - b.x, dy = a.y - b.y
          let d2 = dx * dx + dy * dy
          if (d2 > cutoff * cutoff) continue
          if (d2 < 0.01) { dx = (i % 7) - 3 + 0.5; dy = (j % 5) - 2 + 0.5; d2 = dx * dx + dy * dy }
          const d = Math.sqrt(d2)
          // repulsão + "colchão" para as fotos não se encostarem
          let f = 11000 / d2
          const min = a.r + b.r + 14
          if (d < min) f += (min - d) * 0.6
          fx[i] += (dx / d) * f; fy[i] += (dy / d) * f
          fx[j] -= (dx / d) * f; fy[j] -= (dy / d) * f
        }
      }
    }
  }
  for (const e of model.edges) {
    const ai = idx.get(e.from), bi = idx.get(e.to)
    if (ai === undefined || bi === undefined) continue
    const a = nodes[ai], b = nodes[bi]
    const dx = b.x - a.x, dy = b.y - a.y
    const d = Math.sqrt(dx * dx + dy * dy) || 0.01
    const f = (d - 130) * 0.045
    fx[ai] += (dx / d) * f; fy[ai] += (dy / d) * f
    fx[bi] -= (dx / d) * f; fy[bi] -= (dy / d) * f
  }
  let moved = 0
  for (let i = 0; i < n; i++) {
    const nd = nodes[i]
    fx[i] -= nd.x * 0.012; fy[i] -= nd.y * 0.012
    if (nd.id === pinned) { nd.vx = 0; nd.vy = 0; continue }
    let vx = ((nd.vx ?? 0) + fx[i] * alpha) * 0.62
    let vy = ((nd.vy ?? 0) + fy[i] * alpha) * 0.62
    const m = Math.hypot(vx, vy)
    if (m > 28) { vx = (vx / m) * 28; vy = (vy / m) * 28 }
    nd.vx = vx; nd.vy = vy
    nd.x += vx; nd.y += vy
    moved = Math.max(moved, Math.abs(vx) + Math.abs(vy))
  }
  return moved
}

/** Quadro (x, y, largura, altura) que cabe todos os pontos, com folga. */
export function fitBox(nodes: { x: number; y: number; r: number }[], pad = 60): { x: number; y: number; w: number; h: number } {
  if (nodes.length === 0) return { x: -200, y: -150, w: 400, h: 300 }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const n of nodes) {
    x0 = Math.min(x0, n.x - n.r); y0 = Math.min(y0, n.y - n.r)
    x1 = Math.max(x1, n.x + n.r); y1 = Math.max(y1, n.y + n.r)
  }
  return { x: x0 - pad, y: y0 - pad, w: Math.max(x1 - x0 + pad * 2, 240), h: Math.max(y1 - y0 + pad * 2, 180) }
}

// ── Foco: só uma entrada e quem está perto dela ──────────

/** Ids a até `depth` passos de `start` (inclui o próprio). */
export function neighborhood(model: GraphModel, start: string, depth: number): Set<string> {
  const out = new Set<string>([start])
  let frontier = [start]
  for (let d = 0; d < depth; d++) {
    const next: string[] = []
    for (const id of frontier) for (const n of model.adj.get(id) ?? []) if (!out.has(n)) { out.add(n); next.push(n) }
    frontier = next
  }
  return out
}

// ── Insights ────────────────────────────────────────────

export type InsightId = 'solitarias' | 'centrais' | 'ilhas' | 'pontes' | 'citadas-sem-entrada' | 'escondidas-citadas' | 'vazias'

export interface InsightItem {
  /** Entrada a que se refere (clicar leva até ela no grafo). */
  entryId?: string
  label: string
  note?: string
}

export interface Insight {
  id: InsightId
  title: string
  /** Pra que serve saber isso, numa frase. */
  hint: string
  tone: 'tip' | 'info' | 'warn'
  items: InsightItem[]
}

/** Nomes citados no texto que não apontam pra nenhuma entrada (apagada ou nunca criada). */
export function unresolvedMentions(entry: WikiEntry, entries: WikiEntry[]): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  const add = (name: string) => {
    const k = normalize(name)
    if (!k || seen.has(k)) return
    seen.add(k); out.push(name.trim())
  }
  if (isWikiHtml(entry.body)) {
    const ids = new Set(entries.map((e) => e.id.toLowerCase()))
    for (const m of entry.body.matchAll(/<span\b[^>]*\bdata-ref="([0-9a-f-]{36})"[^>]*>([\s\S]*?)<\/span>/gi)) {
      if (!ids.has(m[1].toLowerCase())) add(m[2].replace(/<[^>]*>/g, ''))
    }
  } else {
    for (const name of mentionNames(entry.body)) if (!resolveMention(name, entries)) add(name)
  }
  return out
}

const hasContent = (e: WikiEntry) => !!(e.summary.trim() || e.facts.length || e.body.replace(/<[^>]*>/g, '').trim())

/** Pontos que, se sumirem, partem o grupo em pedaços (algoritmo de Tarjan, sem recursão). */
export function articulationPoints(model: GraphModel): string[] {
  const disc = new Map<string, number>()
  const low = new Map<string, number>()
  const result = new Set<string>()
  let time = 0
  for (const root of model.nodes) {
    if (disc.has(root.id)) continue
    let rootChildren = 0
    const stack: { id: string; parent: string | null; it: Iterator<string> }[] = []
    disc.set(root.id, ++time); low.set(root.id, time)
    stack.push({ id: root.id, parent: null, it: model.adj.get(root.id)![Symbol.iterator]() })
    while (stack.length) {
      const top = stack[stack.length - 1]
      const nxt = top.it.next()
      if (nxt.done) {
        stack.pop()
        const parent = stack[stack.length - 1]
        if (parent) {
          low.set(parent.id, Math.min(low.get(parent.id)!, low.get(top.id)!))
          if (parent.parent !== null && low.get(top.id)! >= disc.get(parent.id)!) result.add(parent.id)
        }
        continue
      }
      const v = nxt.value
      if (v === top.parent) continue
      if (disc.has(v)) { low.set(top.id, Math.min(low.get(top.id)!, disc.get(v)!)); continue }
      if (top.parent === null) rootChildren++
      disc.set(v, ++time); low.set(v, time)
      stack.push({ id: v, parent: top.id, it: model.adj.get(v)![Symbol.iterator]() })
    }
    if (rootChildren > 1) result.add(root.id)
  }
  return [...result]
}

/** O que o grafo diz sobre o mundo: vazios, pontas soltas e pontos de apoio. */
export function buildInsights(model: GraphModel, entries: WikiEntry[]): Insight[] {
  const out: Insight[] = []
  const byTitle = (a: GraphNode, b: GraphNode) => a.entry.title.localeCompare(b.entry.title, 'pt-BR')

  const solitary = model.nodes.filter((n) => n.degree === 0).sort(byTitle)
  if (solitary.length && model.nodes.length > 1) {
    out.push({
      id: 'solitarias', tone: 'tip',
      title: `${solitary.length} sem nenhuma ligação`,
      hint: 'Ninguém aponta pra elas e elas não apontam pra ninguém. Ligue a algo que já existe pra entrarem no mundo.',
      items: solitary.map((n) => ({ entryId: n.id, label: n.entry.title })),
    })
  }

  const hubs = [...model.nodes].filter((n) => n.degree >= 3).sort((a, b) => b.degree - a.degree || byTitle(a, b)).slice(0, 5)
  if (hubs.length) {
    out.push({
      id: 'centrais', tone: 'info',
      title: 'As mais ligadas',
      hint: 'O mundo gira em torno delas. Vale caprichar nessas entradas.',
      items: hubs.map((n) => ({ entryId: n.id, label: n.entry.title, note: `${n.degree} ligações` })),
    })
  }

  const islands = model.components.slice(1).filter((c) => c.length > 1)
  if (islands.length) {
    out.push({
      id: 'ilhas', tone: 'warn',
      title: `${islands.length} ${islands.length === 1 ? 'grupo solto' : 'grupos soltos'}`,
      hint: 'Pedaços do mundo que não se encontram com o resto. Uma conexão entre eles já os junta.',
      items: islands.map((c) => {
        const sorted = c.map((id) => model.byId.get(id)!).sort((a, b) => b.degree - a.degree || byTitle(a, b))
        return { entryId: sorted[0].id, label: sorted.slice(0, 3).map((x) => x.entry.title).join(', ') + (c.length > 3 ? '…' : ''), note: `${c.length} entradas` }
      }),
    })
  }

  const bridges = articulationPoints(model).map((id) => model.byId.get(id)!).sort((a, b) => b.degree - a.degree || byTitle(a, b))
  if (bridges.length) {
    out.push({
      id: 'pontes', tone: 'info',
      title: 'Pontos de apoio',
      hint: 'Se uma destas sumir da história, parte do mundo perde a ligação com o resto.',
      items: bridges.slice(0, 8).map((n) => ({ entryId: n.id, label: n.entry.title, note: `${n.degree} ligações` })),
    })
  }

  const missing: InsightItem[] = []
  for (const e of entries) {
    for (const name of unresolvedMentions(e, entries)) missing.push({ entryId: e.id, label: name, note: `citada em ${e.title}` })
  }
  if (missing.length) {
    out.push({
      id: 'citadas-sem-entrada', tone: 'tip',
      title: `${missing.length} ${missing.length === 1 ? 'nome citado sem entrada' : 'nomes citados sem entrada'}`,
      hint: 'Você citou com @ algo que não existe (mais). Crie a entrada ou corrija o texto.',
      items: missing.slice(0, 20),
    })
  }

  const hidden: InsightItem[] = []
  for (const n of model.nodes) {
    if (!n.entry.published) continue
    for (const m of model.adj.get(n.id) ?? []) {
      const other = model.byId.get(m)
      if (other && !other.entry.published) hidden.push({ entryId: n.id, label: other.entry.title, note: `ligada a ${n.entry.title}, que os jogadores veem` })
    }
  }
  if (hidden.length) {
    const seen = new Set<string>()
    const items = hidden.filter((h) => { const k = h.label + h.note; if (seen.has(k)) return false; seen.add(k); return true })
    out.push({
      id: 'escondidas-citadas', tone: 'warn',
      title: `${items.length} escondida${items.length === 1 ? '' : 's'} ligada${items.length === 1 ? '' : 's'} a entradas visíveis`,
      hint: 'Os jogadores não veem essas entradas, então a ligação some pra eles (e a citação vira um nome sem atalho). Confira se é isso mesmo.',
      items: items.slice(0, 20),
    })
  }

  const empty = model.nodes.filter((n) => !hasContent(n.entry)).sort(byTitle)
  if (empty.length) {
    out.push({
      id: 'vazias', tone: 'tip',
      title: `${empty.length} ainda em branco`,
      hint: 'Só têm o nome. Um resumo de uma frase já ajuda.',
      items: empty.map((n) => ({ entryId: n.id, label: n.entry.title })),
    })
  }

  return out
}
