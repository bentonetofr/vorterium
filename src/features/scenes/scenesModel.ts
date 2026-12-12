import { newId } from '../board/boardGeometry'
import { compareDates, type CalendarConfig, type CalendarDate, type TimelineEvent } from '../chronicle/chroniclePure'
import { relationInfo, type RelationGroup, type WikiEntry, type WikiLink } from '../wiki/wikiPure'
import { lifeDates } from '../genealogy/genealogyPure'

// ────────────────────────────────────────────────────────
// O conteúdo estruturado de uma cena: palco, elenco, em jogo, segredos, caminhos
// em árvore (com efeitos) e anotações. Tudo que é conta, sem tela e sem banco:
// normalizar o que veio do banco, cruzar com a Wiki e a Cronos (fichas,
// tensões, avisos) e planejar os efeitos de um caminho.
// ────────────────────────────────────────────────────────

export const MAX_PATH_DEPTH = 3
const MAX_CAST = 40
const MAX_STAKES = 40
const MAX_SECRETS = 60
const MAX_PATHS = 80
const MAX_EFFECTS = 12
const TEXT = 2000
const SHORT = 280

// ── Tipos ───────────────────────────────────────────────

export interface CastMember { id: string; entryId: string; wants: string; hides: string; pressed: string }
export type StakeKind = 'ganha' | 'perde' | 'risco'
export interface Stake { id: string; kind: StakeKind; text: string }
export interface Secret { id: string; text: string; knownBy: string[]; how: string }

export type Effect =
  | { id: string; type: 'morte'; entryId: string }
  | { id: string; type: 'relacao'; op: 'criar' | 'remover'; fromId: string; toId: string; relation: string }
  | { id: string; type: 'evento'; title: string; summary: string }
  | { id: string; type: 'revelar'; target: 'wiki' | 'evento'; refId: string }
  | { id: string; type: 'avancar'; days: number }

/** O que um efeito fez no mundo (guardado pra poder desfazer). */
export interface AppliedRecord {
  effectId: string
  kind: 'evento' | 'link' | 'link-removido' | 'revelado' | 'calendario'
  refId?: string
  /** Pra desfazer: ligação apagada (de, pra, relação), estado de publicação anterior ou o "hoje" anterior. */
  prev?: { fromId?: string; toId?: string; relation?: string; published?: boolean; today?: CalendarDate }
}

export interface PathNode {
  id: string
  condition: string
  outcome: string
  nextSceneId: string | null
  effects: Effect[]
  status: 'pendente' | 'aconteceu'
  applied: AppliedRecord[]
  children: PathNode[]
}

export interface SceneContent {
  v: 1
  stage: { placeId: string | null; date: CalendarDate | null; mood: string; intro: string }
  cast: CastMember[]
  stakes: Stake[]
  secrets: Secret[]
  paths: PathNode[]
  notes: string
}

export function newCast(entryId: string): CastMember {
  return { id: newId(), entryId, wants: '', hides: '', pressed: '' }
}

export const STAKE_KINDS: { id: StakeKind; label: string }[] = [
  { id: 'ganha', label: 'Se ganha' },
  { id: 'perde', label: 'Se perde' },
  { id: 'risco', label: 'Em risco' },
]

export function emptyContent(): SceneContent {
  return { v: 1, stage: { placeId: null, date: null, mood: '', intro: '' }, cast: [], stakes: [], secrets: [], paths: [], notes: '' }
}

// ── Normalizar o que veio do banco ──────────────────────

const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '')
const id = (v: unknown): string => (typeof v === 'string' && v.length > 0 && v.length <= 60 ? v : newId())
const optId = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 && v.length <= 60 ? v : null)
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})

function num(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback
}

function normalizeEffect(raw: unknown): Effect | null {
  const o = obj(raw)
  switch (o.type) {
    case 'morte': { const entryId = optId(o.entryId); return entryId ? { id: id(o.id), type: 'morte', entryId } : null }
    case 'relacao': {
      const fromId = optId(o.fromId), toId = optId(o.toId), relation = str(o.relation, 60).trim()
      return fromId && toId && fromId !== toId && relation ? { id: id(o.id), type: 'relacao', op: o.op === 'remover' ? 'remover' : 'criar', fromId, toId, relation } : null
    }
    case 'evento': { const title = str(o.title, 120).trim(); return title ? { id: id(o.id), type: 'evento', title, summary: str(o.summary, SHORT) } : null }
    case 'revelar': { const refId = optId(o.refId); return refId ? { id: id(o.id), type: 'revelar', target: o.target === 'evento' ? 'evento' : 'wiki', refId } : null }
    case 'avancar': { const days = Math.round(num(o.days, 0)); return days >= 1 && days <= 36500 ? { id: id(o.id), type: 'avancar', days } : null }
    default: return null
  }
}

function normalizeApplied(raw: unknown): AppliedRecord | null {
  const o = obj(raw)
  const kinds = ['evento', 'link', 'link-removido', 'revelado', 'calendario']
  if (typeof o.effectId !== 'string' || !kinds.includes(o.kind as string)) return null
  const p = obj(o.prev)
  const t = obj(p.today)
  return {
    effectId: o.effectId.slice(0, 60),
    kind: o.kind as AppliedRecord['kind'],
    refId: optId(o.refId) ?? undefined,
    prev: {
      fromId: optId(p.fromId) ?? undefined, toId: optId(p.toId) ?? undefined, relation: typeof p.relation === 'string' ? p.relation.slice(0, 60) : undefined,
      published: typeof p.published === 'boolean' ? p.published : undefined,
      today: Number.isFinite(t.year) ? { year: num(t.year, 1), month: num(t.month, 1), day: num(t.day, 1) } : undefined,
    },
  }
}

let pathCount = 0
function normalizePath(raw: unknown, depth: number): PathNode | null {
  if (pathCount >= MAX_PATHS) return null
  const o = obj(raw)
  pathCount++
  const effects = arr(o.effects).map(normalizeEffect).filter((e): e is Effect => !!e).slice(0, MAX_EFFECTS)
  const children = depth < MAX_PATH_DEPTH ? arr(o.children).map((c) => normalizePath(c, depth + 1)).filter((c): c is PathNode => !!c) : []
  return {
    id: id(o.id), condition: str(o.condition, SHORT), outcome: str(o.outcome, TEXT), nextSceneId: optId(o.nextSceneId),
    effects, status: o.status === 'aconteceu' ? 'aconteceu' : 'pendente',
    applied: arr(o.applied).map(normalizeApplied).filter((a): a is AppliedRecord => !!a),
    children,
  }
}

/** Conteúdo vindo do banco (ou vazio/antigo) com tudo no lugar: nada de campo faltando, limites respeitados. */
export function normalizeContent(raw: unknown): SceneContent {
  const o = obj(raw)
  const st = obj(o.stage)
  const d = obj(st.date)
  pathCount = 0
  return {
    v: 1,
    stage: {
      placeId: optId(st.placeId),
      date: Number.isFinite(d.year) ? { year: num(d.year, 1), month: Math.max(1, num(d.month, 1)), day: Math.max(1, num(d.day, 1)) } : null,
      mood: str(st.mood, SHORT), intro: str(st.intro, TEXT),
    },
    cast: arr(o.cast).slice(0, MAX_CAST).flatMap((c): CastMember[] => {
      const m = obj(c); const entryId = optId(m.entryId)
      return entryId ? [{ id: id(m.id), entryId, wants: str(m.wants, SHORT), hides: str(m.hides, SHORT), pressed: str(m.pressed, SHORT) }] : []
    }),
    stakes: arr(o.stakes).slice(0, MAX_STAKES).map((s): Stake => {
      const m = obj(s)
      return { id: id(m.id), kind: m.kind === 'perde' || m.kind === 'risco' ? m.kind : 'ganha', text: str(m.text, SHORT) }
    }),
    secrets: arr(o.secrets).slice(0, MAX_SECRETS).map((s): Secret => {
      const m = obj(s)
      return { id: id(m.id), text: str(m.text, SHORT), knownBy: arr(m.knownBy).filter((x): x is string => typeof x === 'string').slice(0, MAX_CAST), how: str(m.how, SHORT) }
    }),
    paths: arr(o.paths).map((p) => normalizePath(p, 1)).filter((p): p is PathNode => !!p),
    notes: str(o.notes, 20000),
  }
}

// ── Caminhos (árvore) ───────────────────────────────────

export function newPath(): PathNode {
  return { id: newId(), condition: '', outcome: '', nextSceneId: null, effects: [], status: 'pendente', applied: [], children: [] }
}

export function countPaths(paths: PathNode[]): number {
  return paths.reduce((n, p) => n + 1 + countPaths(p.children), 0)
}

export function flattenPaths(paths: PathNode[], depth = 1): { path: PathNode; depth: number }[] {
  return paths.flatMap((p) => [{ path: p, depth }, ...flattenPaths(p.children, depth + 1)])
}

export function findPath(paths: PathNode[], pathId: string): PathNode | null {
  for (const p of paths) {
    if (p.id === pathId) return p
    const inner = findPath(p.children, pathId)
    if (inner) return inner
  }
  return null
}

/** Troca um caminho (devolve a árvore nova; null remove). */
export function mapPath(paths: PathNode[], pathId: string, fn: (p: PathNode) => PathNode | null): PathNode[] {
  return paths.flatMap((p) => {
    if (p.id === pathId) { const n = fn(p); return n ? [n] : [] }
    return [{ ...p, children: mapPath(p.children, pathId, fn) }]
  })
}

/** Põe um caminho novo na raiz (parentId null) ou dentro de outro (até MAX_PATH_DEPTH níveis, até MAX_PATHS no total). */
export function addPathTo(paths: PathNode[], parentId: string | null): PathNode[] {
  if (countPaths(paths) >= MAX_PATHS) return paths
  if (parentId === null) return [...paths, newPath()]
  const depthOf = (list: PathNode[], target: string, d = 1): number => {
    for (const p of list) { if (p.id === target) return d; const r = depthOf(p.children, target, d + 1); if (r) return r }
    return 0
  }
  if (depthOf(paths, parentId) >= MAX_PATH_DEPTH) return paths
  return mapPath(paths, parentId, (p) => ({ ...p, children: [...p.children, newPath()] }))
}

/** Caminho que termina sem ir pra lugar nenhum: sem cena de destino, sem caminhos dentro e sem efeito. */
export function isDeadEnd(p: PathNode): boolean {
  return p.children.length === 0 && !p.nextSceneId && p.effects.length === 0
}

// ── Mapa das cenas ──────────────────────────────────────

export interface SceneRef { id: string; title: string; content: SceneContent }

export interface SceneEdge { from: string; to: string; pathId: string; condition: string }

export function sceneEdges(scenes: SceneRef[]): SceneEdge[] {
  const ids = new Set(scenes.map((s) => s.id))
  return scenes.flatMap((s) => flattenPaths(s.content.paths)
    .filter(({ path }) => path.nextSceneId && ids.has(path.nextSceneId))
    .map(({ path }) => ({ from: s.id, to: path.nextSceneId!, pathId: path.id, condition: path.condition })))
}

/** Cenas que nenhum caminho alcança (a primeira da lista é o começo e não conta). */
export function unreachableScenes(scenes: SceneRef[]): string[] {
  if (scenes.length < 2) return []
  const reached = new Set(sceneEdges(scenes).filter((e) => e.from !== e.to).map((e) => e.to))
  return scenes.slice(1).filter((s) => !reached.has(s.id)).map((s) => s.id)
}

// ── Cruzar com a Wiki e a Cronos ────────────────────────

export interface Tension { a: string; b: string; group: RelationGroup; label: string }

/** Ligações da Wiki entre as pessoas da cena (uma por par e grupo), pro mapa de tensões. */
export function castTensions(cast: CastMember[], links: WikiLink[]): Tension[] {
  const inCast = new Set(cast.map((c) => c.entryId))
  const seen = new Set<string>()
  const out: Tension[] = []
  for (const l of links) {
    if (!inCast.has(l.from_id) || !inCast.has(l.to_id) || l.from_id === l.to_id) continue
    const info = relationInfo(l.relation)
    if (info.group === 'geral') continue
    const key = [l.from_id, l.to_id].sort().join('|') + ':' + info.group
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ a: l.from_id, b: l.to_id, group: info.group, label: info.label })
  }
  return out
}

export interface EntryProfile {
  family: string[]
  allies: string[]
  enemies: string[]
  place: string | null
  deathYear: number | null
  events: TimelineEvent[]
}

/** Tudo que o site sabe de uma entrada: família, aliados, inimigos, onde mora, se morreu e os eventos dela. */
export function entryProfile(entry: WikiEntry, entries: WikiEntry[], links: WikiLink[], events: TimelineEvent[]): EntryProfile {
  const byId = new Map(entries.map((e) => [e.id, e]))
  const family = new Set<string>(), allies = new Set<string>(), enemies = new Set<string>()
  let place: string | null = null
  for (const l of links) {
    if (l.from_id !== entry.id && l.to_id !== entry.id) continue
    const other = l.from_id === entry.id ? l.to_id : l.from_id
    if (!byId.has(other)) continue
    const info = relationInfo(l.relation)
    if (info.id === 'localizado' && l.from_id === entry.id && byId.get(other)!.kind === 'local') place = other
    else if (info.group === 'familia') family.add(other)
    else if (info.group === 'alianca') allies.add(other)
    else if (info.group === 'conflito') enemies.add(other)
  }
  const mine = events.filter((e) => e.wiki_entry_id === entry.id)
  const death = lifeDates(entry, events).death
  return { family: [...family], allies: [...allies], enemies: [...enemies], place, deathYear: death ? death.year : null, events: mine }
}

const asDate = (d: { year: number; month?: number | null; day?: number | null }): CalendarDate => ({ year: d.year, month: d.month || 1, day: d.day || 1 })

/** A pessoa já tinha morrido na data da cena (ou hoje, se a cena não tem data)? */
export function isDeadAt(entry: WikiEntry, events: TimelineEvent[], when: CalendarDate | null, today: CalendarDate): boolean {
  const death = lifeDates(entry, events).death
  if (!death) return false
  return compareDates(asDate(death), when ?? today) <= 0
}

export interface SceneWarning { id: string; level: 'aviso' | 'dica'; text: string }

export interface WarningContext {
  entries: WikiEntry[]
  links: WikiLink[]
  events: TimelineEvent[]
  calendar: Pick<CalendarConfig, 'today'>
}

export function sceneWarnings(content: SceneContent, ctx: WarningContext): SceneWarning[] {
  const out: SceneWarning[] = []
  const byId = new Map(ctx.entries.map((e) => [e.id, e]))
  const name = (eid: string) => byId.get(eid)?.title ?? 'Entrada removida'
  const inCast = new Set(content.cast.map((c) => c.entryId))

  if (content.stage.placeId && !byId.has(content.stage.placeId)) out.push({ id: 'palco:sumiu', level: 'aviso', text: 'O local do Palco foi removido da Wiki.' })

  for (const c of content.cast) {
    const e = byId.get(c.entryId)
    if (!e) { out.push({ id: `elenco:sumiu:${c.id}`, level: 'aviso', text: 'Uma pessoa do elenco foi removida da Wiki.' }); continue }
    if (isDeadAt(e, ctx.events, content.stage.date, ctx.calendar.today)) {
      out.push({ id: `elenco:morto:${c.id}`, level: 'aviso', text: `${e.title} já morreu segundo a Cronos e está no elenco.` })
    }
  }
  for (const t of castTensions(content.cast, ctx.links)) {
    if (t.group === 'conflito') out.push({ id: `tensao:${t.a}:${t.b}`, level: 'dica', text: `${name(t.a)} e ${name(t.b)} são adversários (${t.label}) e estão na mesma cena.` })
  }
  for (const s of content.secrets) {
    const label = s.text.trim() ? `"${s.text.trim().slice(0, 40)}"` : 'Um segredo'
    if (s.knownBy.length === 0) out.push({ id: `segredo:ninguem:${s.id}`, level: 'dica', text: `${label}: ninguém sabe dele ainda.` })
    else if (s.knownBy.some((k) => !inCast.has(k))) out.push({ id: `segredo:fora:${s.id}`, level: 'aviso', text: `${label} é conhecido por quem não está no elenco.` })
  }
  for (const { path } of flattenPaths(content.paths)) {
    if (isDeadEnd(path)) out.push({ id: `caminho:fim:${path.id}`, level: 'aviso', text: `O caminho "${path.condition.trim() || 'sem nome'}" termina sem ir a lugar nenhum (sem cena, sem efeito).` })
  }
  return out
}

// ── Efeitos ─────────────────────────────────────────────

/** Frase que descreve o que o efeito vai fazer (pra confirmar antes de aplicar). */
export function describeEffect(e: Effect, entries: WikiEntry[]): string {
  const name = (eid: string) => entries.find((x) => x.id === eid)?.title ?? 'entrada removida'
  switch (e.type) {
    case 'morte':   return `${name(e.entryId)} morre (evento de morte na Cronos, hoje)`
    case 'relacao': return e.op === 'criar' ? `${name(e.fromId)} passa a ser "${relationInfo(e.relation).label}" ${name(e.toId)}` : `Remove a ligação "${relationInfo(e.relation).label}" entre ${name(e.fromId)} e ${name(e.toId)}`
    case 'evento':  return `Cria o evento "${e.title}" na Cronos (hoje)`
    case 'revelar': return `Revela aos jogadores: ${e.target === 'wiki' ? name(e.refId) : 'um evento da Cronos'}`
    case 'avancar': return `Avança o calendário em ${e.days} dia${e.days === 1 ? '' : 's'}`
  }
}

export function newEffect(type: Effect['type']): Effect {
  const base = { id: newId() }
  switch (type) {
    case 'morte':   return { ...base, type, entryId: '' }
    case 'relacao': return { ...base, type, op: 'criar', fromId: '', toId: '', relation: 'inimigo' }
    case 'evento':  return { ...base, type, title: '', summary: '' }
    case 'revelar': return { ...base, type, target: 'wiki', refId: '' }
    case 'avancar': return { ...base, type, days: 1 }
  }
}

/** Efeito preenchido o bastante pra poder ser aplicado. */
export function effectReady(e: Effect): boolean {
  switch (e.type) {
    case 'morte':   return !!e.entryId
    case 'relacao': return !!e.fromId && !!e.toId && e.fromId !== e.toId && !!e.relation.trim()
    case 'evento':  return !!e.title.trim()
    case 'revelar': return !!e.refId
    case 'avancar': return e.days >= 1
  }
}

/** Soma dias ao calendário do mundo (meses de tamanhos diferentes). */
export function addDays(cfg: Pick<CalendarConfig, 'months'>, d: CalendarDate, days: number): CalendarDate {
  const months = cfg.months.length ? cfg.months : [{ name: '', days: 30 }]
  let { year, month, day } = d
  let left = Math.max(0, Math.floor(days))
  while (left > 0) {
    const size = Math.max(1, months[month - 1]?.days ?? 30)
    const room = size - day
    if (left <= room) { day += left; left = 0 }
    else { left -= room + 1; day = 1; month += 1; if (month > months.length) { month = 1; year += 1 } }
  }
  return { year, month, day }
}

// ── Desenho do mapa das cenas ───────────────────────────

export interface MapNode { id: string; layer: number; row: number }

/** Camadas do mapa: a primeira cena (e as que nenhum caminho alcança) na camada 0; cada saída, uma camada à frente. Aguenta ciclos. */
export function layoutSceneMap(scenes: SceneRef[]): { nodes: MapNode[]; layers: number } {
  if (scenes.length === 0) return { nodes: [], layers: 0 }
  const edges = sceneEdges(scenes).filter((e) => e.from !== e.to)
  const out = new Map<string, string[]>()
  for (const e of edges) out.set(e.from, [...(out.get(e.from) ?? []), e.to])
  const roots = [scenes[0].id, ...unreachableScenes(scenes)]
  const layer = new Map<string, number>()
  const queue: string[] = []
  for (const r of roots) { if (!layer.has(r)) { layer.set(r, 0); queue.push(r) } }
  while (queue.length) {
    const cur = queue.shift()!
    for (const nx of out.get(cur) ?? []) {
      if (!layer.has(nx)) { layer.set(nx, layer.get(cur)! + 1); queue.push(nx) }
    }
  }
  // quem só é alcançado por ciclo que não passa pelas raízes: camada 0
  for (const s of scenes) if (!layer.has(s.id)) layer.set(s.id, 0)
  const rows = new Map<number, number>()
  const nodes = scenes.map((s) => {
    const l = layer.get(s.id)!
    const row = rows.get(l) ?? 0
    rows.set(l, row + 1)
    return { id: s.id, layer: l, row }
  })
  return { nodes, layers: Math.max(...nodes.map((n) => n.layer)) + 1 }
}
