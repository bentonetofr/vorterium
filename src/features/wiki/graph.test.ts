import { describe, expect, it } from 'vitest'
import { articulationPoints, buildGraph, buildInsights, fitBox, layoutGraph, neighborhood, stepLive, unresolvedMentions } from './graphPure'
import type { WikiEntry, WikiLink } from './wikiPure'

const U = (c: string) => `${c.repeat(8)}-${c.repeat(4)}-4${c.repeat(3)}-8${c.repeat(3)}-${c.repeat(12)}`

function entry(c: string, title: string, over: Partial<WikiEntry> = {}): WikiEntry {
  return { id: U(c), campaign_id: 'c', kind: 'personagem', title, summary: 'x', body: '', cover_url: null, tags: [], facts: [], published: true, created_at: '', updated_at: '', ...over }
}
const link = (a: string, b: string, relation = 'aliado'): WikiLink => ({ id: `${a}${b}`, campaign_id: 'c', from_id: U(a), to_id: U(b), relation, created_at: '' })

// a - b - c - d   e (solta)   f - g (grupo solto)
const entries = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((c) => entry(c, c.toUpperCase()))
const links = [link('a', 'b'), link('b', 'c', 'inimigo'), link('c', 'd'), link('f', 'g')]

describe('buildGraph', () => {
  it('conta ligações, grupos e vizinhos', () => {
    const g = buildGraph(entries, links)
    expect(g.byId.get(U('b'))!.degree).toBe(2)
    expect(g.byId.get(U('e'))!.degree).toBe(0)
    expect(g.components.map((c) => c.length)).toEqual([4, 2, 1])
    expect(g.byId.get(U('a'))!.component).toBe(0)
    expect(g.edges.find((e) => e.id === 'l:bc')!.group).toBe('conflito')
  })

  it('ignora conexão com entrada que não está na lista', () => {
    const g = buildGraph([entry('a', 'A')], [link('a', 'b')])
    expect(g.edges).toHaveLength(0)
  })

  it('citações no texto viram linhas, sem repetir uma conexão que já existe', () => {
    const es = [
      entry('a', 'A', { body: `<p><span class="wiki-mention" data-ref="${U('b')}">B</span> <span data-ref="${U('c')}">C</span></p>` }),
      entry('b', 'B'), entry('c', 'C'),
    ]
    const g = buildGraph(es, [link('a', 'b')])
    expect(g.edges.filter((e) => e.kind === 'mention').map((e) => e.to)).toEqual([U('c')])
    expect(buildGraph(es, [link('a', 'b')], { mentions: false }).edges).toHaveLength(1)
  })

  it('entende o texto antigo com @[Nome]', () => {
    const es = [entry('a', 'A', { body: 'vai a @[b]' }), entry('b', 'B')]
    expect(buildGraph(es, []).edges).toHaveLength(1)
  })
})

describe('layoutGraph', () => {
  it('é repetível e separa os pontos', () => {
    const one = layoutGraph(buildGraph(entries, links))
    const two = layoutGraph(buildGraph(entries, links))
    expect(one.nodes.map((n) => [n.x, n.y])).toEqual(two.nodes.map((n) => [n.x, n.y]))
    for (const n of one.nodes) { expect(Number.isFinite(n.x)).toBe(true); expect(Number.isFinite(n.y)).toBe(true) }
    for (let i = 0; i < one.nodes.length; i++) for (let j = i + 1; j < one.nodes.length; j++) {
      expect(Math.hypot(one.nodes[i].x - one.nodes[j].x, one.nodes[i].y - one.nodes[j].y)).toBeGreaterThan(14)
    }
  })

  it('aguenta muitas entradas', () => {
    const many = Array.from({ length: 1500 }, (_, i) => entry('a', `E${i}`, { id: `${String(i).padStart(8, '0')}-0000-4000-8000-000000000000` }))
    const ls = many.slice(1).map((e, i) => ({ id: `l${i}`, campaign_id: 'c', from_id: many[i].id, to_id: e.id, relation: 'relacionado', created_at: '' }))
    const t = Date.now()
    layoutGraph(buildGraph(many, ls))
    expect(Date.now() - t).toBeLessThan(8000)
  })

  it('um ponto só fica no centro e o quadro tem tamanho mínimo', () => {
    const g = layoutGraph(buildGraph([entry('a', 'A')], []))
    expect([g.nodes[0].x, g.nodes[0].y]).toEqual([0, 0])
    expect(fitBox(g.nodes).w).toBeGreaterThanOrEqual(240)
    expect(fitBox([]).w).toBeGreaterThan(0)
  })
})

describe('neighborhood e pontes', () => {
  it('foco por profundidade', () => {
    const g = buildGraph(entries, links)
    expect([...neighborhood(g, U('a'), 1)].sort()).toEqual([U('a'), U('b')].sort())
    expect(neighborhood(g, U('a'), 3).size).toBe(4)
  })

  it('acha os pontos que partem o grupo', () => {
    const g = buildGraph(entries, links)
    expect(articulationPoints(g).sort()).toEqual([U('b'), U('c')].sort())
    // num triângulo ninguém é ponte
    const tri = buildGraph(entries.slice(0, 3), [link('a', 'b'), link('b', 'c'), link('c', 'a')])
    expect(articulationPoints(tri)).toEqual([])
  })
})

describe('insights', () => {
  it('lista solitárias, grupos soltos e pontes', () => {
    const g = buildGraph(entries, links)
    const ins = buildInsights(g, entries)
    const get = (id: string) => ins.find((i) => i.id === id)
    expect(get('solitarias')!.items.map((i) => i.label)).toEqual(['E'])
    expect(get('ilhas')!.items).toHaveLength(1)
    expect(get('pontes')!.items.map((i) => i.label).sort()).toEqual(['B', 'C'])
    expect(get('vazias')).toBeUndefined()
  })

  it('acha citações sem entrada, nos dois formatos', () => {
    const e1 = entry('a', 'A', { body: `<p><span class="wiki-mention" data-ref="${U('9')}">Fantasma</span></p>` })
    const e2 = entry('b', 'B', { body: 'fala de @[Sumido] e @[A]' })
    expect(unresolvedMentions(e1, [e1, e2])).toEqual(['Fantasma'])
    expect(unresolvedMentions(e2, [e1, e2])).toEqual(['Sumido'])
    const ins = buildInsights(buildGraph([e1, e2], []), [e1, e2])
    expect(ins.find((i) => i.id === 'citadas-sem-entrada')!.items).toHaveLength(2)
  })

  it('avisa de escondida ligada a visível e de entrada em branco', () => {
    const a = entry('a', 'A'), b = entry('b', 'B', { published: false, summary: '' })
    const ins = buildInsights(buildGraph([a, b], [link('a', 'b')]), [a, b])
    expect(ins.find((i) => i.id === 'escondidas-citadas')!.items[0].label).toBe('B')
    expect(ins.find((i) => i.id === 'vazias')!.items.map((i) => i.label)).toEqual(['B'])
  })

  it('mundo vazio ou de uma entrada não gera alarme', () => {
    expect(buildInsights(buildGraph([], []), [])).toEqual([])
    expect(buildInsights(buildGraph([entry('a', 'A')], []), [entry('a', 'A')]).some((i) => i.id === 'solitarias')).toBe(false)
  })
})

describe('stepLive (movimento ao vivo)', () => {
  it('o ponto preso fica parado e quem está ligado vai atrás', () => {
    const g = layoutGraph(buildGraph(entries, links))
    const a = g.byId.get(U('a'))!, b = g.byId.get(U('b'))!
    const before = Math.hypot(a.x - b.x, a.y - b.y)
    a.x += 600 // arrastado pra longe
    const far = Math.hypot(a.x - b.x, a.y - b.y)
    const ax = a.x
    for (let i = 0; i < 40; i++) stepLive(g, 1, a.id)
    expect(a.x).toBe(ax)
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(far)
    expect(before).toBeLessThan(far)
  })

  it('esfria: com alpha 0 nada se mexe', () => {
    const g = layoutGraph(buildGraph(entries, links))
    for (let i = 0; i < 5; i++) stepLive(g, 1)
    // a velocidade que sobrou ainda anda um pouco, mas sem força nova ela morre
    for (let i = 0; i < 40; i++) stepLive(g, 0)
    expect(stepLive(g, 0)).toBeLessThan(0.01)
  })

  it('fotos não ficam uma em cima da outra', () => {
    const g = buildGraph([entry('a', 'A'), entry('b', 'B')], [])
    g.nodes[0].x = 0; g.nodes[0].y = 0; g.nodes[1].x = 5; g.nodes[1].y = 0
    for (let i = 0; i < 120; i++) stepLive(g, 1)
    expect(Math.hypot(g.nodes[0].x - g.nodes[1].x, g.nodes[0].y - g.nodes[1].y)).toBeGreaterThan(g.nodes[0].r + g.nodes[1].r)
  })
})
