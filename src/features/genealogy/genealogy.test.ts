import { describe, expect, it } from 'vitest'
import { CARD_W, buildTree, kinOf, lifeDates, lifeText, lineage, wrapName, withoutFamily } from './genealogyPure'
import type { WikiEntry, WikiLink } from '../wiki/wikiPure'
import type { TimelineEvent } from '../chronicle/chroniclePure'

const U = (c: string) => `${c.repeat(8)}-${c.repeat(4)}-4${c.repeat(3)}-8${c.repeat(3)}-${c.repeat(12)}`
function entry(c: string, title: string, over: Partial<WikiEntry> = {}): WikiEntry {
  return { id: U(c), campaign_id: 'c', kind: 'personagem', title, summary: '', body: '', cover_url: null, tags: [], facts: [], published: true, created_at: '', updated_at: '', ...over }
}
let n = 0
const link = (a: string, b: string, relation: string): WikiLink => ({ id: `l${n++}`, campaign_id: 'c', from_id: U(a), to_id: U(b), relation, created_at: '' })
const ev = (c: string, category: string, year: number): TimelineEvent => ({
  id: `e${n++}`, campaign_id: 'c', title: category, summary: '', body: '', category, year, month: null, day: null,
  end_year: null, end_month: null, end_day: null, wiki_entry_id: U(c), published: true, created_at: '', updated_at: '',
})

// a + b (casal) → c, d ; c + e → f
const names = { a: 'Rhavor Kaldren', b: 'Thalya Tharion', c: 'Zalvros Kaldren', d: 'Alistar Kaldren', e: 'Mira Voss', f: 'Godric Kaldren', z: 'Solto' }
const entries = Object.entries(names).map(([c, t]) => entry(c, t))
const links = [
  link('a', 'c', 'pai-mae'), link('b', 'c', 'pai-mae'), link('a', 'd', 'pai-mae'), link('b', 'd', 'pai-mae'),
  link('a', 'b', 'conjuge'), link('c', 'e', 'conjuge'), link('c', 'f', 'pai-mae'), link('e', 'f', 'pai-mae'),
]

describe('buildTree', () => {
  it('só entra quem tem ligação de família', () => {
    const t = buildTree(entries, links)
    expect(t.people.map((p) => p.id)).not.toContain(U('z'))
    expect(t.people).toHaveLength(6)
    expect(withoutFamily(entries, t).map((e) => e.id)).toEqual([U('z')])
  })

  it('separa as gerações: avós em cima, netos embaixo', () => {
    const t = buildTree(entries, links)
    const g = (c: string) => t.byId.get(U(c))!.gen
    expect([g('a'), g('b')]).toEqual([0, 0])
    expect([g('c'), g('d'), g('e')]).toEqual([1, 1, 1])
    expect(g('f')).toBe(2)
  })

  it('cônjuges ficam lado a lado e filhos embaixo, sem cartões sobrepostos', () => {
    const t = buildTree(entries, links)
    const a = t.byId.get(U('a'))!, b = t.byId.get(U('b'))!
    expect(a.y).toBe(b.y)
    expect(Math.abs(a.x - b.x)).toBeGreaterThan(CARD_W)
    expect(t.marriages).toHaveLength(2)
    const sameRow = t.people.filter((p) => p.gen === 1).sort((p, q) => p.x - q.x)
    for (let i = 1; i < sameRow.length; i++) expect(sameRow[i].x - sameRow[i - 1].x).toBeGreaterThanOrEqual(CARD_W)
    // os filhos ficam centrados sob o casal
    const kids = [U('c'), U('e'), U('d')].map((id) => t.byId.get(id)!.x)
    expect((a.x + b.x) / 2).toBeCloseTo((Math.min(...kids) + Math.max(...kids)) / 2, 0)
  })

  it('agrupa os filhos do mesmo casal numa família só', () => {
    const t = buildTree(entries, links)
    const fam = t.edges.find((f) => f.parents.length === 2 && f.parents.includes(U('a')))!
    expect(fam.children.sort()).toEqual([U('c'), U('d')].sort())
  })

  it('irmão ligado só por "irmão de" herda os pais e fica na mesma geração', () => {
    const es = [entry('a', 'Pai'), entry('b', 'Filha'), entry('c', 'Irmão')]
    const t = buildTree(es, [link('a', 'b', 'pai-mae'), link('b', 'c', 'irmao')])
    expect(t.parents.get(U('c'))).toEqual([U('a')])
    expect(t.byId.get(U('c'))!.gen).toBe(1)
  })

  it('irmãos sem pais conhecidos ficam juntos, com uma barra de irmãos', () => {
    const es = [entry('a', 'Ana'), entry('b', 'Beto')]
    const t = buildTree(es, [link('a', 'b', 'irmao')])
    expect(t.siblingBars).toHaveLength(1)
    expect(t.byId.get(U('a'))!.gen).toBe(t.byId.get(U('b'))!.gen)
    expect(Math.abs(t.byId.get(U('a'))!.x - t.byId.get(U('b'))!.x)).toBeGreaterThanOrEqual(CARD_W)
  })

  it('avô sem o pai no meio pula uma geração', () => {
    const es = [entry('a', 'Avô'), entry('b', 'Neto')]
    const t = buildTree(es, [link('a', 'b', 'avo')])
    expect(t.byId.get(U('b'))!.gen - t.byId.get(U('a'))!.gen).toBe(2)
  })

  it('padrinho não manda na geração para baixo e vira uma linha à parte', () => {
    const es = [entry('a', 'Padrinho'), entry('b', 'Afilhada')]
    const t = buildTree(es, [link('a', 'b', 'padrinho')])
    expect(t.godparents).toEqual([{ from: U('a'), to: U('b') }])
  })

  it('parentesco que se contradiz é ignorado e vira aviso', () => {
    const es = [entry('a', 'A'), entry('b', 'B')]
    const t = buildTree(es, [link('a', 'b', 'pai-mae'), link('b', 'a', 'pai-mae')])
    expect(t.warnings.some((w) => w.id.startsWith('ciclo'))).toBe(true)
    expect(t.people).toHaveLength(2)
  })

  it('várias famílias ficam lado a lado, a maior primeiro, com nome pelo sobrenome', () => {
    const es = [...entries, entry('x', 'Xena Lorne'), entry('y', 'Yan Lorne')]
    const t = buildTree(es, [...links, link('x', 'y', 'pai-mae')])
    expect(t.families).toHaveLength(2)
    expect(t.families[0].name).toBe('Casa Kaldren')
    expect(t.families[1].box.x0).toBeGreaterThan(t.families[0].box.x1)
  })

  it('quem tem mais de um cônjuge fica no meio', () => {
    const es = [entry('a', 'Rei'), entry('b', 'Rainha 1'), entry('c', 'Rainha 2')]
    const t = buildTree(es, [link('a', 'b', 'conjuge'), link('a', 'c', 'conjuge')])
    const a = t.byId.get(U('a'))!.x, b = t.byId.get(U('b'))!.x, c = t.byId.get(U('c'))!.x
    expect((a - b) * (a - c)).toBeLessThan(0) // a está entre os dois
  })

  it('devolve vazio sem conexões de família', () => {
    expect(buildTree(entries, [link('a', 'b', 'aliado')]).people).toEqual([])
  })
})

describe('datas de vida (Cronos)', () => {
  it('usa os eventos de nascimento e morte ligados à entrada', () => {
    const d = lifeDates(entries[0], [ev('a', 'nascimento', 1000), ev('a', 'morte', 1047), ev('b', 'nascimento', 1010)])
    expect(d.birth?.year).toBe(1000)
    expect(lifeText({ yearSuffix: 'd.A.' }, d)).toBe('1000 – 1047 d.A.')
  })

  it('sem morte mostra só o nascimento; sem nada, cai nos fatos da Wiki', () => {
    expect(lifeText({ yearSuffix: '' }, lifeDates(entries[0], [ev('a', 'nascimento', 1000)]))).toBe('n. 1000')
    const e = entry('q', 'Q', { facts: [{ label: 'Idade', value: '47' }] })
    expect(lifeText({ yearSuffix: '' }, lifeDates(e, []))).toBe('47 anos')
  })

  it('marca quem já morreu e avisa quando as datas não batem', () => {
    const t = buildTree(entries, links, [ev('a', 'nascimento', 1000), ev('a', 'morte', 1040), ev('c', 'nascimento', 990), ev('d', 'nascimento', 1050)], { calendar: { yearSuffix: '', today: { year: 1100, month: 1, day: 1 } } })
    expect(t.byId.get(U('a'))!.dead).toBe(true)
    expect(t.byId.get(U('b'))!.dead).toBe(false)
    expect(t.warnings.some((w) => w.id === `nasc:${U('a')}>${U('c')}`)).toBe(true)
    expect(t.warnings.some((w) => w.id === `pos:${U('a')}>${U('d')}`)).toBe(true)
  })

  it('o filho mais velho fica à esquerda', () => {
    const t = buildTree(entries, links, [ev('c', 'nascimento', 1030), ev('d', 'nascimento', 1025)])
    expect(t.byId.get(U('d'))!.x).toBeLessThan(t.byId.get(U('c'))!.x)
  })
})

describe('consultas', () => {
  it('lineage separa quem vem de cima e de baixo', () => {
    const t = buildTree(entries, links)
    expect([...lineage(t, U('c'), 'acima')].sort()).toEqual([U('a'), U('b'), U('c')].sort())
    expect([...lineage(t, U('c'), 'abaixo')].sort()).toEqual([U('c'), U('f')].sort())
    expect(lineage(t, U('c'), 'tudo').has(U('f'))).toBe(true)
  })

  it('kinOf dá pais, cônjuge, irmãos, filhos, avós e netos', () => {
    const t = buildTree(entries, links)
    const k = Object.fromEntries(kinOf(t, U('c')).map((g) => [g.label, g.ids]))
    expect(k['Pais'].sort()).toEqual([U('a'), U('b')].sort())
    expect(k['Cônjuges']).toEqual([U('e')])
    expect(k['Irmãos']).toEqual([U('d')])
    expect(k['Filhos']).toEqual([U('f')])
    const avo = Object.fromEntries(kinOf(t, U('f')).map((g) => [g.label, g.ids]))
    expect(avo['Avós'].sort()).toEqual([U('a'), U('b')].sort())
  })
})

describe('wrapName', () => {
  it('quebra em até duas linhas e corta com reticências', () => {
    expect(wrapName('Capitã Ysolde')).toEqual(['Capitã Ysolde'])
    expect(wrapName('Maren, Senhora das Marés')).toEqual(['Maren, Senhora', 'das Marés'])
    expect(wrapName('Um nome extremamente comprido de verdade mesmo')[1].endsWith('…')).toBe(true)
    expect(wrapName('Supercalifragilisticoespialidoso')[0].length).toBeLessThanOrEqual(15)
  })
})

describe('conexões gravadas com o texto no lugar do código', () => {
  // A janela de conexões chegou a gravar "Pai/Mãe de" em vez de "pai-mae": essas ligações têm que valer igual.
  const byLabel = [
    link('a', 'c', 'Pai/Mãe de'), link('b', 'c', 'pai/mãe de'), link('a', 'd', 'Pai/Mãe de'), link('b', 'd', 'Pai/Mãe de'),
    link('a', 'b', 'Cônjuge de'), link('c', 'e', 'Cônjuge de'), link('c', 'f', 'Pai/Mãe de'), link('e', 'f', 'Pai/Mãe de'),
  ]

  it('monta a mesma árvore que com os códigos', () => {
    const t = buildTree(entries, byLabel)
    const ref = buildTree(entries, links)
    expect(t.people.map((p) => [p.id, p.gen]).sort()).toEqual(ref.people.map((p) => [p.id, p.gen]).sort())
    expect(t.marriages).toHaveLength(ref.marriages.length)
  })
})
