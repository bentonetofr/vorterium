import { describe, expect, it } from 'vitest'
import {
  addDays, addPathTo, castTensions, countPaths, describeEffect, effectReady, emptyContent, entryProfile, findPath, flattenPaths, isDeadAt, isDeadEnd,
  mapPath, newEffect, normalizeContent, sceneEdges, sceneWarnings, unreachableScenes, MAX_PATH_DEPTH, type SceneContent, type SceneRef,
} from './scenesModel'
import type { WikiEntry, WikiLink } from '../wiki/wikiPure'
import type { TimelineEvent } from '../chronicle/chroniclePure'

function entry(id: string, title: string, kind: WikiEntry['kind'] = 'personagem'): WikiEntry {
  return { id, campaign_id: 'c', kind, title, summary: '', body: '', cover_url: null, tags: [], facts: [], published: true, created_at: '', updated_at: '' }
}
let n = 0
const link = (a: string, b: string, relation: string): WikiLink => ({ id: `l${n++}`, campaign_id: 'c', from_id: a, to_id: b, relation, created_at: '' })
const death = (who: string, year: number): TimelineEvent => ({
  id: `e${n++}`, campaign_id: 'c', title: 'Morte', summary: '', body: '', category: 'morte', year, month: null, day: null,
  end_year: null, end_month: null, end_day: null, wiki_entry_id: who, published: true, created_at: '', updated_at: '',
})
const cal = { today: { year: 1050, month: 1, day: 1 } }
const ctx = (entries: WikiEntry[], links: WikiLink[] = [], events: TimelineEvent[] = []) => ({ entries, links, events, calendar: cal })

describe('normalizeContent', () => {
  it('conteúdo vazio, nulo ou torto vira uma cena em branco', () => {
    for (const raw of [undefined, null, {}, 'x', 7, []]) {
      const c = normalizeContent(raw)
      expect(c.cast).toEqual([]); expect(c.paths).toEqual([]); expect(c.stage.placeId).toBeNull(); expect(c.v).toBe(1)
    }
  })

  it('ignora lixo dentro das listas e respeita os limites de texto', () => {
    const c = normalizeContent({
      stage: { placeId: 'p', mood: 'x'.repeat(999), date: { year: 1042, month: 3, day: 9 } },
      cast: [{ entryId: 'a', wants: 'y'.repeat(999) }, { wants: 'sem entrada' }, null, 5],
      stakes: [{ kind: 'qualquer', text: 'oi' }],
      secrets: [{ text: 's', knownBy: ['a', 7, null] }],
    })
    expect(c.stage.mood).toHaveLength(280)
    expect(c.stage.date).toEqual({ year: 1042, month: 3, day: 9 })
    expect(c.cast).toHaveLength(1)
    expect(c.cast[0].wants).toHaveLength(280)
    expect(c.stakes[0].kind).toBe('ganha')
    expect(c.secrets[0].knownBy).toEqual(['a'])
  })

  it('descarta efeitos inválidos e corta a árvore na profundidade máxima', () => {
    const deep = (d: number): unknown => ({ id: `n${d}`, condition: `nivel ${d}`, effects: [{ type: 'morte', entryId: 'a' }, { type: 'morte' }, { type: 'avancar', days: 0 }], children: d < 6 ? [deep(d + 1)] : [] })
    const c = normalizeContent({ paths: [deep(1)] })
    expect(flattenPaths(c.paths).map((p) => p.depth)).toEqual([1, 2, 3])
    expect(flattenPaths(c.paths).length).toBe(MAX_PATH_DEPTH)
    expect(c.paths[0].effects).toHaveLength(1)
  })

  it('o que foi normalizado continua igual se normalizar de novo', () => {
    const a = normalizeContent({ cast: [{ id: 'x', entryId: 'e', wants: 'q' }], paths: [{ id: 'p', condition: 'c', nextSceneId: 's' }] })
    expect(normalizeContent(JSON.parse(JSON.stringify(a)))).toEqual(a)
  })
})

describe('caminhos em árvore', () => {
  it('addPathTo cria na raiz e dentro de outro, até a profundidade máxima', () => {
    let paths = addPathTo([], null)
    expect(paths).toHaveLength(1)
    paths = addPathTo(paths, paths[0].id)
    const child = paths[0].children[0]
    paths = addPathTo(paths, child.id)
    const grand = paths[0].children[0].children[0]
    const blocked = addPathTo(paths, grand.id)
    expect(countPaths(blocked)).toBe(3)
  })

  it('mapPath troca ou remove um caminho em qualquer nível', () => {
    let paths = addPathTo(addPathTo([], null), null)
    paths = addPathTo(paths, paths[0].id)
    const inner = paths[0].children[0].id
    const renamed = mapPath(paths, inner, (p) => ({ ...p, condition: 'novo' }))
    expect(findPath(renamed, inner)?.condition).toBe('novo')
    expect(countPaths(mapPath(renamed, inner, () => null))).toBe(2)
  })

  it('isDeadEnd: só é beco sem saída quem não tem destino, filhos nem efeitos', () => {
    const p = addPathTo([], null)[0]
    expect(isDeadEnd(p)).toBe(true)
    expect(isDeadEnd({ ...p, nextSceneId: 's' })).toBe(false)
    expect(isDeadEnd({ ...p, effects: [newEffect('avancar')] })).toBe(false)
    expect(isDeadEnd({ ...p, children: [addPathTo([], null)[0]] })).toBe(false)
  })
})

describe('mapa das cenas', () => {
  const scene = (id: string, next: string[] = []): SceneRef => ({
    id, title: id, content: { ...emptyContent(), paths: next.map((nx) => ({ ...addPathTo([], null)[0], nextSceneId: nx })) },
  })

  it('sceneEdges liga cena a cena e ignora destinos que não existem', () => {
    const edges = sceneEdges([scene('a', ['b', 'fantasma']), scene('b')])
    expect(edges.map((e) => `${e.from}>${e.to}`)).toEqual(['a>b'])
  })

  it('unreachableScenes: a primeira é o começo; as outras precisam ser alcançadas', () => {
    expect(unreachableScenes([scene('a', ['b']), scene('b'), scene('c')])).toEqual(['c'])
    expect(unreachableScenes([scene('a')])).toEqual([])
    expect(unreachableScenes([scene('a', ['b']), scene('b', ['a'])])).toEqual([])
  })
})

describe('tensões e ficha do elenco', () => {
  const [a, b, c, home] = [entry('a', 'Alistar'), entry('b', 'Zalvros'), entry('c', 'Lenard'), entry('h', 'Torre', 'local')]
  const links = [link('a', 'b', 'inimigo'), link('a', 'c', 'pai-mae'), link('b', 'c', 'relacionado'), link('a', 'h', 'localizado'), link('c', 'a', 'Aliado de')]
  const cast = (...ids: string[]) => ids.map((entryId, i) => ({ id: `m${i}`, entryId, wants: '', hides: '', pressed: '' }))

  it('castTensions só traz pares do elenco, por grupo, e ignora relações gerais', () => {
    const t = castTensions(cast('a', 'b', 'c'), links)
    expect(t.map((x) => x.group).sort()).toEqual(['alianca', 'conflito', 'familia'])
    expect(castTensions(cast('a', 'h'), links)).toEqual([])
  })

  it('entryProfile reúne família, aliados, inimigos, local e eventos', () => {
    const p = entryProfile(a, [a, b, c, home], links, [death('a', 1040)])
    expect(p.enemies).toEqual(['b'])
    expect(p.family).toEqual(['c'])
    expect(p.allies).toEqual(['c'])
    expect(p.place).toBe('h')
    expect(p.deathYear).toBe(1040)
    expect(p.events).toHaveLength(1)
  })

  it('isDeadAt compara com a data da cena (ou hoje, sem data)', () => {
    const ev = [death('a', 1042)]
    expect(isDeadAt(a, ev, { year: 1041, month: 1, day: 1 }, cal.today)).toBe(false)
    expect(isDeadAt(a, ev, { year: 1043, month: 1, day: 1 }, cal.today)).toBe(true)
    expect(isDeadAt(a, ev, null, cal.today)).toBe(true)
    expect(isDeadAt(b, ev, null, cal.today)).toBe(false)
  })
})

describe('sceneWarnings', () => {
  const [a, b] = [entry('a', 'Alistar'), entry('b', 'Zalvros')]
  const base = (over: Partial<SceneContent>): SceneContent => ({ ...emptyContent(), ...over })
  const member = (entryId: string) => ({ id: `m-${entryId}`, entryId, wants: '', hides: '', pressed: '' })
  const texts = (c: SceneContent, entries: WikiEntry[], links: WikiLink[] = [], events: TimelineEvent[] = []) => sceneWarnings(c, ctx(entries, links, events)).map((w) => w.text)

  it('avisa de morto no elenco, adversários juntos e entrada removida', () => {
    const c = base({ cast: [member('a'), member('b'), member('sumiu')] })
    const t = texts(c, [a, b], [link('a', 'b', 'inimigo')], [death('a', 1000)])
    expect(t.some((x) => x.includes('Alistar já morreu'))).toBe(true)
    expect(t.some((x) => x.includes('adversários'))).toBe(true)
    expect(t.some((x) => x.includes('removida da Wiki'))).toBe(true)
  })

  it('segredos: ninguém sabe (dica) e conhecido por quem está fora do elenco (aviso)', () => {
    const c = base({
      cast: [member('a')],
      secrets: [{ id: 's1', text: 'A coroa', knownBy: [], how: '' }, { id: 's2', text: 'O véu', knownBy: ['b'], how: '' }],
    })
    const w = sceneWarnings(c, ctx([a, b]))
    expect(w.find((x) => x.id === 'segredo:ninguem:s1')?.level).toBe('dica')
    expect(w.find((x) => x.id === 'segredo:fora:s2')?.level).toBe('aviso')
  })

  it('avisa do caminho sem saída e não avisa do que tem destino', () => {
    const open = addPathTo([], null)
    const c = base({ paths: [{ ...open[0], condition: 'Fogem' }, { ...addPathTo([], null)[0], condition: 'Lutam', nextSceneId: 'x' }] })
    const t = texts(c, [])
    expect(t.filter((x) => x.includes('termina sem ir'))).toHaveLength(1)
    expect(t.some((x) => x.includes('Fogem'))).toBe(true)
  })

  it('cena em ordem não gera aviso nenhum', () => {
    expect(texts(base({ cast: [member('a')] }), [a])).toEqual([])
  })
})

describe('efeitos', () => {
  it('effectReady exige os campos de cada tipo', () => {
    expect(effectReady(newEffect('morte'))).toBe(false)
    expect(effectReady({ ...newEffect('morte'), entryId: 'a' } as never)).toBe(true)
    expect(effectReady({ ...newEffect('relacao'), fromId: 'a', toId: 'a' } as never)).toBe(false)
    expect(effectReady({ ...newEffect('relacao'), fromId: 'a', toId: 'b' } as never)).toBe(true)
    expect(effectReady(newEffect('evento'))).toBe(false)
    expect(effectReady({ ...newEffect('avancar'), days: 0 } as never)).toBe(false)
    expect(effectReady(newEffect('avancar'))).toBe(true)
  })

  it('describeEffect usa o nome da entrada e o texto da relação', () => {
    const es = [entry('a', 'Alistar'), entry('b', 'Zalvros')]
    expect(describeEffect({ id: '1', type: 'morte', entryId: 'a' }, es)).toContain('Alistar morre')
    expect(describeEffect({ id: '2', type: 'relacao', op: 'criar', fromId: 'a', toId: 'b', relation: 'inimigo' }, es)).toBe('Alistar passa a ser "Inimigo de" Zalvros')
    expect(describeEffect({ id: '3', type: 'avancar', days: 1 }, es)).toBe('Avança o calendário em 1 dia')
  })

  it('addDays passa de mês e de ano com meses de tamanhos diferentes', () => {
    const months = { months: [{ name: 'A', days: 30 }, { name: 'B', days: 10 }] }
    expect(addDays(months, { year: 1, month: 1, day: 28 }, 2)).toEqual({ year: 1, month: 1, day: 30 })
    expect(addDays(months, { year: 1, month: 1, day: 30 }, 1)).toEqual({ year: 1, month: 2, day: 1 })
    expect(addDays(months, { year: 1, month: 2, day: 10 }, 1)).toEqual({ year: 2, month: 1, day: 1 })
    expect(addDays(months, { year: 1, month: 1, day: 1 }, 0)).toEqual({ year: 1, month: 1, day: 1 })
  })
})

describe('layoutSceneMap', () => {
  const scene = (id: string, next: string[] = []): SceneRef => ({
    id, title: id, content: { ...emptyContent(), paths: next.map((nx) => ({ ...addPathTo([], null)[0], nextSceneId: nx })) },
  })

  it('a primeira cena fica na camada 0 e cada saída uma camada à frente', async () => {
    const { layoutSceneMap } = await import('./scenesModel')
    const { nodes, layers } = layoutSceneMap([scene('a', ['b', 'c']), scene('b', ['d']), scene('c'), scene('d')])
    const layer = (id: string) => nodes.find((n) => n.id === id)!.layer
    expect([layer('a'), layer('b'), layer('c'), layer('d')]).toEqual([0, 1, 1, 2])
    expect(layers).toBe(3)
    expect(new Set(nodes.filter((n) => n.layer === 1).map((n) => n.row)).size).toBe(2)
  })

  it('cena que ninguém alcança vai pra camada 0, e ciclos não travam', async () => {
    const { layoutSceneMap } = await import('./scenesModel')
    expect(layoutSceneMap([scene('a'), scene('b')]).nodes.map((n) => n.layer)).toEqual([0, 0])
    const cyc = layoutSceneMap([scene('a', ['b']), scene('b', ['a'])])
    expect(cyc.nodes.map((n) => n.layer)).toEqual([0, 1])
    expect(layoutSceneMap([]).layers).toBe(0)
  })
})
