import { describe, expect, it } from 'vitest'
import {
  autoSummary, backlinks, cleanFacts, cleanTag, countByKind, filterEntries, mentionNames, normalize,
  otherEnd, parseBody, parseInline, plainText, relationInfo, relationLabelFor, resolveMention, tagCloud, timeAgo,
  type WikiEntry, type WikiLink,
} from './wikiPure'

function entry(over: Partial<WikiEntry> & { title: string }): WikiEntry {
  return {
    id: over.title, campaign_id: 'c', kind: 'personagem', summary: '', body: '', tags: [], facts: [],
    published: true, cover_url: null, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z', ...over,
  }
}

describe('texto da entrada', () => {
  it('lê negrito, itálico e menção', () => {
    expect(parseInline('Oi **forte** e *leve* com @[Ânia].')).toEqual([
      { t: 'text', text: 'Oi ' }, { t: 'b', text: 'forte' }, { t: 'text', text: ' e ' }, { t: 'i', text: 'leve' },
      { t: 'text', text: ' com ' }, { t: 'mention', name: 'Ânia' }, { t: 'text', text: '.' },
    ])
  })

  it('monta títulos, listas, citação e parágrafos', () => {
    const blocks = parseBody('# Reino\n\nTexto um\ncontinua\n\n- a\n- b\n\n1. x\n2. y\n\n> frase\n> mais')
    expect(blocks.map((b) => b.t)).toEqual(['h', 'p', 'ul', 'ol', 'quote'])
    expect(blocks[2]).toMatchObject({ t: 'ul', items: [[{ t: 'text', text: 'a' }], [{ t: 'text', text: 'b' }]] })
  })

  it('não deixa HTML virar elemento: fica como texto', () => {
    const [p] = parseBody('<script>alert(1)</script>')
    expect(p).toEqual({ t: 'p', inlines: [{ t: 'text', text: '<script>alert(1)</script>' }] })
  })

  it('tira as marcas pra busca e prévia', () => {
    expect(plainText('# Título\n- **a** e @[B]\n> c')).toBe('Título\na e B\nc')
  })

  it('lista as menções sem repetir, ignorando acento', () => {
    expect(mentionNames('@[Ânia] viu @[ania] e @[Bruno]')).toEqual(['Ânia', 'Bruno'])
  })

  it('resumo automático corta no fim de uma palavra', () => {
    const s = autoSummary('palavra '.repeat(40), 30)
    expect(s.endsWith('…')).toBe(true)
    expect(s.length).toBeLessThanOrEqual(31)
    expect(autoSummary('curto')).toBe('curto')
  })
})

describe('menções e retornos', () => {
  const ania = entry({ title: 'Ânia' })
  const rei = entry({ title: 'Rei', body: 'Confia em @[ania].' })
  it('acha a entrada pelo nome sem ligar pra acento', () => {
    expect(resolveMention('ania', [ania, rei])?.id).toBe('Ânia')
    expect(resolveMention('ninguém', [ania, rei])).toBeUndefined()
  })
  it('lista quem cita a entrada', () => {
    expect(backlinks(ania, [ania, rei]).map((e) => e.title)).toEqual(['Rei'])
    expect(backlinks(rei, [ania, rei])).toEqual([])
  })
})

describe('relações', () => {
  const link: WikiLink = { id: 'l', campaign_id: 'c', from_id: 'a', to_id: 'b', relation: 'pai-mae', created_at: '' }
  it('lê dos dois lados', () => {
    expect(relationLabelFor(link, 'a')).toBe('Pai/Mãe de')
    expect(relationLabelFor(link, 'b')).toBe('Filho(a) de')
    expect(otherEnd(link, 'a')).toBe('b')
    expect(otherEnd(link, 'b')).toBe('a')
  })
  it('relação escrita à mão vale igual nos dois lados', () => {
    expect(relationInfo('Devedor de')).toMatchObject({ label: 'Devedor de', inverse: 'Devedor de' })
  })
})

describe('busca, filtro e ordem', () => {
  const list = [
    entry({ title: 'Zélia', kind: 'personagem', tags: ['Corte'], updated_at: '2026-03-01T00:00:00Z' }),
    entry({ title: 'Alvorada', kind: 'local', summary: 'Cidade do porto', updated_at: '2026-02-01T00:00:00Z' }),
    entry({ title: 'Éter', kind: 'conceito', body: 'A **magia** do mundo', facts: [{ label: 'Origem', value: 'Antiga' }], updated_at: '2026-04-01T00:00:00Z' }),
  ]
  const base = { kind: 'todos' as const, query: '', tag: null, sort: 'recent' as const }
  it('ordena', () => {
    expect(filterEntries(list, base).map((e) => e.title)).toEqual(['Éter', 'Zélia', 'Alvorada'])
    expect(filterEntries(list, { ...base, sort: 'az' }).map((e) => e.title)).toEqual(['Alvorada', 'Éter', 'Zélia'])
    expect(filterEntries(list, { ...base, sort: 'kind' }).map((e) => e.title)).toEqual(['Zélia', 'Alvorada', 'Éter'])
  })
  it('busca por título, resumo, texto, fatos e tag, sem acento', () => {
    expect(filterEntries(list, { ...base, query: 'eter' }).map((e) => e.title)).toEqual(['Éter'])
    expect(filterEntries(list, { ...base, query: 'porto' }).map((e) => e.title)).toEqual(['Alvorada'])
    expect(filterEntries(list, { ...base, query: 'magia mundo' }).map((e) => e.title)).toEqual(['Éter'])
    expect(filterEntries(list, { ...base, query: 'antiga' }).map((e) => e.title)).toEqual(['Éter'])
    expect(filterEntries(list, { ...base, query: 'corte' }).map((e) => e.title)).toEqual(['Zélia'])
  })
  it('filtra por tipo e por tag', () => {
    expect(filterEntries(list, { ...base, kind: 'local' }).map((e) => e.title)).toEqual(['Alvorada'])
    expect(filterEntries(list, { ...base, tag: 'corte' }).map((e) => e.title)).toEqual(['Zélia'])
  })
  it('conta por tipo e monta a nuvem de tags', () => {
    expect(countByKind(list)).toMatchObject({ personagem: 1, local: 1, conceito: 1, evento: 0 })
    expect(tagCloud([entry({ title: 'a', tags: ['Norte', 'Corte'] }), entry({ title: 'b', tags: ['norte'] })])).toEqual([
      { tag: 'Norte', count: 2 }, { tag: 'Corte', count: 1 },
    ])
  })
})

describe('limpeza', () => {
  it('tag sem # e com no máximo 30 letras', () => {
    expect(cleanTag('  ##reino   do norte ')).toBe('reino do norte')
    expect(cleanTag('x'.repeat(50))).toHaveLength(30)
  })
  it('fatos sem linha vazia', () => {
    expect(cleanFacts([{ label: ' Clima ', value: ' frio ' }, { label: '', value: '' }])).toEqual([{ label: 'Clima', value: 'frio' }])
  })
  it('normaliza acento e caixa', () => {
    expect(normalize('  ÁRVORE  ')).toBe('arvore')
  })
  it('há quanto tempo', () => {
    const now = Date.parse('2026-06-10T12:00:00Z')
    expect(timeAgo('2026-06-10T11:59:50Z', now)).toBe('agora há pouco')
    expect(timeAgo('2026-06-10T11:30:00Z', now)).toBe('há 30 min')
    expect(timeAgo('2026-06-09T12:00:00Z', now)).toBe('ontem')
    expect(timeAgo('2026-06-01T12:00:00Z', now)).toBe('há 9 dias')
  })
})

describe('relationInfo com o texto da relação', () => {
  it('reconhece a relação pelo texto, sem diferenciar maiúsculas', async () => {
    const { relationInfo } = await import('./wikiPure')
    expect(relationInfo('pai-mae').group).toBe('familia')
    expect(relationInfo('Pai/Mãe de').id).toBe('pai-mae')
    expect(relationInfo(' cônjuge de ').id).toBe('conjuge')
    expect(relationInfo('Aliado de').group).toBe('alianca')
  })

  it('texto que não é de nenhuma relação continua valendo igual nos dois lados', async () => {
    const { relationInfo } = await import('./wikiPure')
    const r = relationInfo('tio de criação')
    expect(r.group).toBe('geral')
    expect(r.label).toBe('tio de criação')
    expect(r.inverse).toBe('tio de criação')
  })
})
