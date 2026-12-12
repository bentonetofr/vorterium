import { relationInfo, type WikiEntry, type WikiLink } from '../wiki/wikiPure'
import { type CalendarConfig, type PartialDate, type TimelineEvent } from '../chronicle/chroniclePure'

// ────────────────────────────────────────────────────────
// Genealogia: tudo que é conta, sem tela e sem banco. Lê as conexões de
// família da Wiki (pai/mãe, irmão, cônjuge, avô, padrinho) e as datas de
// nascimento e morte do Cronos, e devolve a árvore já com gerações e posições.
// ────────────────────────────────────────────────────────

export const GENEALOGY_FEATURE = 'genealogia'

/** Tamanho do cartão de uma pessoa e dos espaços entre eles (unidades do desenho). */
export const CARD_W = 116
export const CARD_H = 186
export const H_GAP = 30
export const COUPLE_GAP = 26
export const ROW_GAP = 100
const FAMILY_GAP = 160

export interface Person {
  id: string
  entry: WikiEntry
  /** Geração (0 = a mais antiga da família). */
  gen: number
  /** Centro do cartão. */
  x: number
  /** Topo do cartão. */
  y: number
  family: number
  birth: PartialDate | null
  death: PartialDate | null
  dead: boolean
  /** "1000 – 1047", "n. 1000", "† 1047"… (vazio se não há datas). */
  life: string
  /** Idade (ao morrer, ou hoje no mundo), quando há nascimento. */
  age: number | null
  unit: number
}

export interface FamilyEdge { id: string; parents: string[]; children: string[] }
export interface Marriage { a: string; b: string }
export interface Godparent { from: string; to: string }
export interface SiblingBar { children: string[] }

export interface TreeWarning { id: string; text: string; ids: string[] }

export interface FamilyGroup {
  index: number
  name: string
  ids: string[]
  box: { x0: number; y0: number; x1: number; y1: number }
}

export interface TreeModel {
  people: Person[]
  byId: Map<string, Person>
  families: FamilyGroup[]
  edges: FamilyEdge[]
  marriages: Marriage[]
  godparents: Godparent[]
  siblingBars: SiblingBar[]
  warnings: TreeWarning[]
  parents: Map<string, string[]>
  children: Map<string, string[]>
  spouses: Map<string, string[]>
  siblings: Map<string, string[]>
  grandparents: Map<string, string[]>
  godparentsOf: Map<string, string[]>
}

// ── Datas de vida (Cronos) ──────────────────────────────

const suffix = (cfg: Pick<CalendarConfig, 'yearSuffix'>) => (cfg.yearSuffix ? ` ${cfg.yearSuffix}` : '')

const dateKey = (d: PartialDate) => d.year * 1000 + (d.month ?? 0) * 40 + (d.day ?? 0)

export interface LifeDates { birth: PartialDate | null; death: PartialDate | null; fallback: string }

/** Nascimento e morte de cada entrada: eventos do Cronos (tipo Nascimento/Morte ligados à entrada), ou fatos escritos na Wiki. */
export function lifeDates(entry: WikiEntry, events: TimelineEvent[]): LifeDates {
  let birth: PartialDate | null = null
  let death: PartialDate | null = null
  for (const ev of events) {
    if (ev.wiki_entry_id !== entry.id) continue
    const d: PartialDate = { year: ev.year, month: ev.month, day: ev.day }
    if (ev.category === 'nascimento' && (!birth || dateKey(d) < dateKey(birth))) birth = d
    if (ev.category === 'morte' && (!death || dateKey(d) > dateKey(death))) death = d
  }
  let fallback = ''
  for (const f of entry.facts) {
    const label = f.label.toLowerCase()
    const value = f.value.trim()
    if (!value) continue
    if (!fallback && /idade/.test(label)) fallback = /^\d+$/.test(value) ? `${value} anos` : value
    if (!birth && /nasc|nasceu/.test(label)) fallback = `n. ${value}`
    if (!death && /morte|morreu|faleci/.test(label)) fallback = fallback ? `${fallback} · † ${value}` : `† ${value}`
  }
  return { birth, death, fallback }
}

export function lifeText(cfg: Pick<CalendarConfig, 'yearSuffix'>, d: LifeDates): string {
  const { birth, death } = d
  if (birth && death) return `${birth.year} – ${death.year}${suffix(cfg)}`
  if (birth) return `n. ${birth.year}${suffix(cfg)}`
  if (death) return `† ${death.year}${suffix(cfg)}`
  return d.fallback
}

// ── Nome em até N linhas (o cartão não tem quebra automática) ──

export function wrapName(title: string, max = 15, lines = 2): string[] {
  const words = title.trim().split(/\s+/).filter(Boolean)
  const out: string[] = []
  let cur = ''
  for (const raw of words) {
    const w = raw.length > max ? `${raw.slice(0, max - 1)}…` : raw
    if (!cur) cur = w
    else if ((cur + ' ' + w).length <= max) cur += ' ' + w
    else { out.push(cur); cur = w }
  }
  if (cur) out.push(cur)
  if (out.length > lines) {
    const kept = out.slice(0, lines)
    const last = kept[lines - 1]
    kept[lines - 1] = last.endsWith('…') ? last : `${last.length >= max ? last.slice(0, max - 1) : last}…`
    return kept
  }
  return out.length ? out : ['']
}

// ── Montagem ────────────────────────────────────────────

class DSU {
  p = new Map<string, string>()
  find(a: string): string {
    if (!this.p.has(a)) this.p.set(a, a)
    let r = a
    while (this.p.get(r) !== r) r = this.p.get(r)!
    let c = a
    while (this.p.get(c) !== r) { const n = this.p.get(c)!; this.p.set(c, r); c = n }
    return r
  }
  union(a: string, b: string) { this.p.set(this.find(a), this.find(b)) }
}

const push = (m: Map<string, string[]>, k: string, v: string) => {
  const arr = m.get(k)
  if (!arr) m.set(k, [v]); else if (!arr.includes(v)) arr.push(v)
}

interface Con { a: string; b: string; d: number; kind: 'parent' | 'grand' | 'god' | 'eq' }

/** gen[b] ≥ gen[a] + d para todas as regras. Devolve null se alguma regra se contradiz (ciclo). */
function solveGenerations(ids: string[], cons: Con[]): Map<string, number> | null {
  const gen = new Map(ids.map((id) => [id, 0]))
  for (let round = 0; round <= ids.length + 1; round++) {
    let changed = false
    for (const c of cons) {
      const need = gen.get(c.a)! + c.d
      if (gen.get(c.b)! < need) { gen.set(c.b, need); changed = true }
    }
    if (!changed) return gen
  }
  return null
}

const roman = /^(?:[ivxlcdm]+)$/i

function familyName(people: Person[], rootTitle: string): string {
  const counts = new Map<string, number>()
  let multi = 0
  for (const p of people) {
    const words = p.entry.title.trim().split(/\s+/)
    if (words.length < 2) continue
    multi++
    const last = words[words.length - 1]
    if (roman.test(last) || last.length < 3) continue
    counts.set(last, (counts.get(last) ?? 0) + 1)
  }
  let best = '', n = 0
  for (const [w, c] of counts) if (c > n) { best = w; n = c }
  if (best && n >= 2 && n >= multi * 0.5) return `Casa ${best}`
  return `Família de ${rootTitle}`
}

export interface BuildOptions { calendar?: Pick<CalendarConfig, 'yearSuffix' | 'today'> | null }

export function buildTree(entries: WikiEntry[], links: WikiLink[], events: TimelineEvent[] = [], opts: BuildOptions = {}): TreeModel {
  const cfg = opts.calendar ?? { yearSuffix: '', today: { year: Number.MAX_SAFE_INTEGER, month: 1, day: 1 } }
  const byEntry = new Map(entries.map((e) => [e.id, e]))

  const parentsOf = new Map<string, string[]>()
  const spouses = new Map<string, string[]>()
  const siblings = new Map<string, string[]>()
  const grand = new Map<string, string[]>()       // neto → avós
  const godOf = new Map<string, string[]>()       // afilhado → padrinhos
  const sibDsu = new DSU()
  const all = new DSU()
  const involved = new Set<string>()

  for (const l of links) {
    if (relationInfo(l.relation).group !== 'familia') continue
    if (!byEntry.has(l.from_id) || !byEntry.has(l.to_id) || l.from_id === l.to_id) continue
    const a = l.from_id, b = l.to_id
    switch (relationInfo(l.relation).id) {
      case 'pai-mae': push(parentsOf, b, a); break
      case 'irmao': push(siblings, a, b); push(siblings, b, a); sibDsu.union(a, b); break
      case 'conjuge': push(spouses, a, b); push(spouses, b, a); break
      case 'avo': push(grand, b, a); break
      case 'padrinho': push(godOf, b, a); break
      default: continue
    }
    involved.add(a); involved.add(b); all.union(a, b)
  }

  // Irmãos dividem os pais: quem tem pais conhecidos "empresta" aos irmãos.
  const sibGroups = new Map<string, string[]>()
  for (const id of siblings.keys()) {
    const r = sibDsu.find(id)
    sibGroups.set(r, [...(sibGroups.get(r) ?? []), id])
  }
  for (const group of sibGroups.values()) {
    const shared = new Set<string>()
    for (const m of group) for (const p of parentsOf.get(m) ?? []) shared.add(p)
    for (const m of group) for (const p of shared) { if (p !== m) { push(parentsOf, m, p); involved.add(p); all.union(m, p) } }
  }

  const ids = [...involved].sort()
  const empty: TreeModel = {
    people: [], byId: new Map(), families: [], edges: [], marriages: [], godparents: [], siblingBars: [], warnings: [],
    parents: new Map(), children: new Map(), spouses, siblings, grandparents: grand, godparentsOf: godOf,
  }
  if (ids.length === 0) return empty

  // ── Gerações ──
  const parentEdges: [string, string][] = []
  for (const [c, ps] of parentsOf) for (const p of ps) parentEdges.push([p, c])
  const mkCons = (pe: [string, string][], withExtras: boolean): Con[] => {
    const cons: Con[] = pe.map(([p, c]) => ({ a: p, b: c, d: 1, kind: 'parent' as const }))
    for (const [a, bs] of spouses) for (const b of bs) cons.push({ a, b, d: 0, kind: 'eq' })
    for (const [a, bs] of siblings) for (const b of bs) cons.push({ a, b, d: 0, kind: 'eq' })
    if (withExtras) {
      for (const [c, gs] of grand) for (const g of gs) cons.push({ a: g, b: c, d: 2, kind: 'grand' })
      for (const [c, gs] of godOf) for (const g of gs) cons.push({ a: g, b: c, d: 0, kind: 'god' })
    }
    return cons
  }
  const warnings: TreeWarning[] = []
  let kept = parentEdges.slice()
  let gen = solveGenerations(ids, mkCons(kept, true))
  if (!gen) gen = solveGenerations(ids, mkCons(kept, false))
  let guard = 0
  while (!gen && kept.length > 0 && guard++ < 200) {
    const dropped = kept.pop()!
    const t = (id: string) => byEntry.get(id)!.title
    warnings.push({ id: `ciclo:${dropped[0]}>${dropped[1]}`, text: `${t(dropped[0])} e ${t(dropped[1])}: o parentesco se contradiz (um acaba sendo pai do outro de volta). Essa ligação foi ignorada no desenho.`, ids: [dropped[0], dropped[1]] })
    gen = solveGenerations(ids, mkCons(kept, false))
  }
  if (!gen) gen = new Map(ids.map((id) => [id, 0]))
  const keptSet = new Set(kept.map(([p, c]) => `${p}>${c}`))
  const parents = new Map<string, string[]>()
  const children = new Map<string, string[]>()
  for (const [p, c] of parentEdges) {
    if (!keptSet.has(`${p}>${c}`)) continue
    push(parents, c, p); push(children, p, c)
  }

  // normaliza: a geração mais antiga de cada família vira 0
  const compOf = new Map(ids.map((id) => [id, all.find(id)]))
  const minGen = new Map<string, number>()
  for (const id of ids) { const r = compOf.get(id)!; minGen.set(r, Math.min(minGen.get(r) ?? Infinity, gen.get(id)!)) }
  for (const id of ids) gen.set(id, gen.get(id)! - minGen.get(compOf.get(id)!)!)

  // ── Pessoas (datas de vida) ──
  const people: Person[] = ids.map((id) => {
    const entry = byEntry.get(id)!
    const ld = lifeDates(entry, events)
    const dead = !!ld.death && ld.death.year <= cfg.today.year
    return { id, entry, gen: gen!.get(id)!, x: 0, y: 0, family: 0, birth: ld.birth, death: ld.death, dead, life: lifeText(cfg, ld), age: ld.birth ? Math.max(0, (ld.death ?? (Number.isFinite(cfg.today.year) && cfg.today.year < 1e9 ? cfg.today : ld.birth)).year - ld.birth.year) : null, unit: 0 }
  })
  const byId = new Map(people.map((p) => [p.id, p]))
  const birthKey = (id: string) => { const b = byId.get(id)!.birth; return b ? dateKey(b) : Infinity }
  const titleOf = (id: string) => byId.get(id)!.entry.title

  // ── Casais (blocos de cônjuges lado a lado) ──
  interface Unit { id: number; members: string[]; gen: number; parentUnit: number | null; kids: number[]; ghost: boolean; w: number; sub: number }
  const units: Unit[] = []
  const unitOf = new Map<string, number>()
  for (const id of ids) {
    if (unitOf.has(id)) continue
    // anda pelos cônjuges a partir de uma ponta (quem tem só um cônjuge), pra a corrente ficar em linha
    const comp: string[] = []
    const stack = [id]
    const seen = new Set([id])
    while (stack.length) {
      const c = stack.pop()!
      comp.push(c)
      for (const s of spouses.get(c) ?? []) if (!seen.has(s)) { seen.add(s); stack.push(s) }
    }
    const start = comp.find((c) => (spouses.get(c)?.length ?? 0) <= 1) ?? comp[0]
    const order: string[] = []
    const visited = new Set<string>()
    const walk = (c: string) => {
      visited.add(c); order.push(c)
      for (const s of (spouses.get(c) ?? []).slice().sort((a, b) => birthKey(a) - birthKey(b) || titleOf(a).localeCompare(titleOf(b), 'pt-BR'))) if (!visited.has(s)) walk(s)
    }
    walk(start)
    for (const c of comp) if (!visited.has(c)) order.push(c)
    // quem tem mais de um cônjuge fica no meio
    if (order.length >= 3) {
      const hub = order.reduce((best, c) => ((spouses.get(c)?.length ?? 0) > (spouses.get(best)?.length ?? 0) ? c : best), order[0])
      if ((spouses.get(hub)?.length ?? 0) >= 2) {
        const others = order.filter((c) => c !== hub)
        const left = others.filter((_, i) => i % 2 === 0), right = others.filter((_, i) => i % 2 === 1)
        order.splice(0, order.length, ...left, hub, ...right)
      }
    }
    const u: Unit = { id: units.length, members: order, gen: gen.get(order[0])!, parentUnit: null, kids: [], ghost: false, w: 0, sub: 0 }
    units.push(u)
    order.forEach((m) => unitOf.set(m, u.id))
  }

  // pai primário de cada casal: a primeira pessoa do casal que tem pais conhecidos
  for (const u of units) {
    for (const m of u.members) {
      const ps = parents.get(m)
      if (!ps?.length) continue
      const pick = ps.find((p) => ps.some((q) => q !== p && unitOf.get(q) === unitOf.get(p))) ?? ps[0]
      const pu = unitOf.get(pick)!
      if (pu !== u.id) { u.parentUnit = pu; break }
    }
    if (u.parentUnit !== null) units[u.parentUnit].kids.push(u.id)
  }

  // irmãos sem pais conhecidos: um "pai invisível" os mantém juntos
  const siblingBars: SiblingBar[] = []
  for (const group of sibGroups.values()) {
    const orphanUnits = [...new Set(group.map((m) => unitOf.get(m)!))].filter((uid) => units[uid].parentUnit === null && !units[uid].members.some((m) => parents.has(m)))
    if (orphanUnits.length < 2) continue
    const ghost: Unit = { id: units.length, members: [], gen: Math.min(...orphanUnits.map((uid) => units[uid].gen)) - 1, parentUnit: null, kids: orphanUnits, ghost: true, w: 0, sub: 0 }
    units.push(ghost)
    for (const uid of orphanUnits) units[uid].parentUnit = ghost.id
    siblingBars.push({ children: group.filter((m) => orphanUnits.includes(unitOf.get(m)!)) })
  }

  // ── Posições: cada árvore de casais, lado a lado ──
  const unitSortKey = (u: Unit) => Math.min(...u.members.map(birthKey), Infinity)
  const unitTitle = (u: Unit) => (u.members.length ? titleOf(u.members[0]) : '')
  const orderKids = (list: number[]) => list.sort((a, b) => unitSortKey(units[a]) - unitSortKey(units[b]) || unitTitle(units[a]).localeCompare(unitTitle(units[b]), 'pt-BR'))
  for (const u of units) {
    u.w = u.members.length ? u.members.length * CARD_W + (u.members.length - 1) * COUPLE_GAP : 0
    orderKids(u.kids)
  }
  const measure = (u: Unit): number => {
    let kidsW = 0
    u.kids.forEach((k, i) => { kidsW += measure(units[k]) + (i ? H_GAP : 0) })
    u.sub = Math.max(u.w, kidsW)
    return u.sub
  }
  const place = (u: Unit, left: number) => {
    const cx = left + u.sub / 2
    const start = cx - u.w / 2
    u.members.forEach((m, i) => {
      const p = byId.get(m)!
      p.x = start + CARD_W / 2 + i * (CARD_W + COUPLE_GAP)
      p.y = p.gen * (CARD_H + ROW_GAP)
      p.unit = u.id
    })
    let kidsW = 0
    u.kids.forEach((k, i) => { kidsW += units[k].sub + (i ? H_GAP : 0) })
    let x = left + (u.sub - kidsW) / 2
    for (const k of u.kids) { place(units[k], x); x += units[k].sub + H_GAP }
  }

  // famílias (conjuntos ligados), a maior primeiro
  const byComp = new Map<string, string[]>()
  for (const id of ids) byComp.set(compOf.get(id)!, [...(byComp.get(compOf.get(id)!) ?? []), id])
  const comps = [...byComp.values()].sort((a, b) => b.length - a.length || titleOf(a[0]).localeCompare(titleOf(b[0]), 'pt-BR'))

  const families: FamilyGroup[] = []
  let cursor = 0
  comps.forEach((memberIds, fi) => {
    const compUnits = new Set(memberIds.map((m) => unitOf.get(m)!))
    const roots = units.filter((u) => u.parentUnit === null && (compUnits.has(u.id) || u.kids.some((k) => compUnits.has(k))))
    roots.sort((a, b) => b.sub - a.sub)
    roots.forEach((r) => measure(r))
    roots.sort((a, b) => b.sub - a.sub || unitSortKey(units[a.id]) - unitSortKey(units[b.id]))
    const start = cursor
    let x = cursor
    for (const r of roots) { place(r, x); x += r.sub + H_GAP * 2 }
    const group = memberIds.map((m) => byId.get(m)!)
    group.forEach((p) => { p.family = fi })
    const x0 = Math.min(...group.map((p) => p.x - CARD_W / 2)), x1 = Math.max(...group.map((p) => p.x + CARD_W / 2))
    const y0 = Math.min(...group.map((p) => p.y)), y1 = Math.max(...group.map((p) => p.y + CARD_H))
    // quem tem mais descendentes (e é mais velho) dá o nome da família
    const descendants = (id: string, seenIds = new Set<string>()): number => {
      for (const c of children.get(id) ?? []) if (!seenIds.has(c)) { seenIds.add(c); descendants(c, seenIds) }
      return seenIds.size
    }
    const root = group.slice().sort((a, b) => a.gen - b.gen || descendants(b.id) - descendants(a.id) || a.entry.title.localeCompare(b.entry.title, 'pt-BR'))[0]
    families.push({ index: fi, name: familyName(group, root.entry.title), ids: memberIds, box: { x0, y0, x1, y1 } })
    cursor = Math.max(x, x1 + H_GAP * 2) + FAMILY_GAP - H_GAP * 2
    void start
  })

  // ── Linhas ──
  const famMap = new Map<string, FamilyEdge>()
  for (const [c, ps] of parents) {
    const key = ps.slice().sort().join('+')
    const f = famMap.get(key) ?? { id: key, parents: ps.slice().sort(), children: [] }
    f.children.push(c)
    famMap.set(key, f)
  }
  const edges = [...famMap.values()]
  edges.forEach((f) => f.children.sort((a, b) => byId.get(a)!.x - byId.get(b)!.x))

  const marriages: Marriage[] = []
  for (const u of units) {
    for (let i = 0; i + 1 < u.members.length; i++) {
      if (spouses.get(u.members[i])?.includes(u.members[i + 1])) marriages.push({ a: u.members[i], b: u.members[i + 1] })
    }
  }
  const godparents: Godparent[] = []
  for (const [c, gs] of godOf) for (const g of gs) godparents.push({ from: g, to: c })

  // ── Datas que não batem ──
  for (const [c, ps] of parents) {
    const child = byId.get(c)!
    for (const p of ps) {
      const par = byId.get(p)!
      if (child.birth && par.birth && child.birth.year < par.birth.year + 1) {
        warnings.push({ id: `nasc:${p}>${c}`, text: `${child.entry.title} nasceu antes (ou junto) de ${par.entry.title}, que é pai/mãe dele(a).`, ids: [c, p] })
      } else if (child.birth && par.death && child.birth.year > par.death.year + 1) {
        warnings.push({ id: `pos:${p}>${c}`, text: `${child.entry.title} nasceu depois da morte de ${par.entry.title}.`, ids: [c, p] })
      }
    }
  }

  return { people, byId, families, edges, marriages, godparents, siblingBars, warnings, parents, children, spouses, siblings, grandparents: grand, godparentsOf: godOf }
}

// ── Consultas ───────────────────────────────────────────

/** Ancestrais e/ou descendentes de uma pessoa (inclui ela mesma). */
export function lineage(model: TreeModel, id: string, mode: 'tudo' | 'acima' | 'abaixo' = 'tudo'): Set<string> {
  const out = new Set<string>([id])
  const walk = (start: string, map: Map<string, string[]>) => {
    const stack = [start]
    while (stack.length) {
      for (const n of map.get(stack.pop()!) ?? []) if (!out.has(n)) { out.add(n); stack.push(n) }
    }
  }
  if (mode !== 'abaixo') walk(id, model.parents)
  if (mode !== 'acima') walk(id, model.children)
  return out
}

export interface Kin { label: string; ids: string[] }

/** Parentes de alguém, em grupos com nome (pais, cônjuges, irmãos, filhos, avós, netos, padrinhos). */
export function kinOf(model: TreeModel, id: string): Kin[] {
  const uniq = (xs: string[]) => [...new Set(xs)].filter((x) => x !== id && model.byId.has(x))
  const parents = model.parents.get(id) ?? []
  const kids = model.children.get(id) ?? []
  const sibs = uniq([...(model.siblings.get(id) ?? []), ...parents.flatMap((p) => model.children.get(p) ?? [])])
  const grands = uniq([...(model.grandparents.get(id) ?? []), ...parents.flatMap((p) => model.parents.get(p) ?? [])])
  const grandKids = uniq([
    ...[...model.grandparents].filter(([, gs]) => gs.includes(id)).map(([c]) => c),
    ...kids.flatMap((c) => model.children.get(c) ?? []),
  ])
  const godKids = model.godparents.filter((g) => g.from === id).map((g) => g.to)
  const groups: Kin[] = [
    { label: 'Pais', ids: uniq(parents) },
    { label: 'Cônjuges', ids: uniq(model.spouses.get(id) ?? []) },
    { label: 'Irmãos', ids: sibs },
    { label: 'Filhos', ids: uniq(kids) },
    { label: 'Avós', ids: grands },
    { label: 'Netos', ids: grandKids },
    { label: 'Padrinhos', ids: uniq(model.godparentsOf.get(id) ?? []) },
    { label: 'Afilhados', ids: uniq(godKids) },
  ]
  return groups.filter((g) => g.ids.length > 0)
}

/** Entradas que poderiam ter família mas ainda não têm nenhuma ligação (só personagens, divindades e povos). */
export function withoutFamily(entries: WikiEntry[], model: TreeModel): WikiEntry[] {
  return entries.filter((e) => (e.kind === 'personagem' || e.kind === 'divindade') && !model.byId.has(e.id))
}
