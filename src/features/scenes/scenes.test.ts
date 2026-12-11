import { describe, expect, it } from 'vitest'
import { buildSceneFrames, filterWikiForScene, itemsInSlot, kindsPresent, linkedSceneIds, SCENE_SLOTS, splitConsequence, statusLabel } from './scenesPure'
import { linkedEntries } from './components/SceneSidePanel'
import { isSceneBoard, normalize, sceneBoardId, type BoardItem } from '../board/services/boardService'
import { editableText, DEFAULT_SIZE } from '../board/boardGeometry'
import type { WikiEntry, WikiLink } from '../wiki/wikiPure'

const SCENE = '0b1f6a3e-5c2d-4a8e-9f10-123456789abc'

function entry(id: string, title: string, kind: WikiEntry['kind'] = 'personagem', extra: Partial<WikiEntry> = {}): WikiEntry {
  return { id, campaign_id: 'c', kind, title, summary: '', body: '', cover_url: null, tags: [], facts: [], published: true, created_at: '', updated_at: '', ...extra } as WikiEntry
}
const link = (from_id: string, to_id: string): WikiLink => ({ id: `${from_id}-${to_id}`, campaign_id: 'c', from_id, to_id, relation: 'x', created_at: '' })

describe('espaços da cena', () => {
  it('são os sete combinados, com chaves únicas', () => {
    expect(SCENE_SLOTS.map((s) => s.key)).toEqual(['palco', 'elenco', 'em-jogo', 'segredos', 'caminhos', 'consequencias', 'anotacoes'])
    expect(new Set(SCENE_SLOTS.map((s) => s.key)).size).toBe(7)
  })

  it('nenhum espaço se sobrepõe a outro', () => {
    for (const a of SCENE_SLOTS) for (const b of SCENE_SLOTS) {
      if (a === b) continue
      const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y
      expect(apart, `${a.key} x ${b.key}`).toBe(true)
    }
  })

  it('buildSceneFrames cria uma moldura por espaço, no quadro da cena', () => {
    const items = buildSceneFrames('camp', SCENE, 'user')
    expect(items).toHaveLength(7)
    expect(items.every((i) => i.kind === 'frame' && i.board === `cena:${SCENE}` && i.campaign_id === 'camp')).toBe(true)
    expect(items.map((i) => i.data.slot)).toEqual(SCENE_SLOTS.map((s) => s.key))
    expect(new Set(items.map((i) => i.id)).size).toBe(7)
  })
})

describe('quadro da cena', () => {
  it('sceneBoardId e isSceneBoard andam juntos', () => {
    expect(sceneBoardId(SCENE)).toBe(`cena:${SCENE}`)
    expect(isSceneBoard(sceneBoardId(SCENE))).toBe(true)
    expect(isSceneBoard('geral')).toBe(false)
    expect(isSceneBoard('mestre')).toBe(false)
  })

  it('normalize mantém o quadro da cena (e continua caindo em "geral" no que é estranho)', () => {
    const base = { id: 'i', campaign_id: 'c', kind: 'note', x: 0, y: 0, w: 1, h: 1, z: 0, data: {}, locked: false } as unknown as BoardItem
    expect(normalize({ ...base, board: sceneBoardId(SCENE) }).board).toBe(`cena:${SCENE}`)
    expect(normalize({ ...base, board: 'mestre' }).board).toBe('mestre')
    expect(normalize({ ...base, board: 'qualquer' as never }).board).toBe('geral')
  })

  it('cartão da Wiki edita a anotação e tem tamanho próprio; o de cena não edita texto', () => {
    expect(editableText('wiki')).toBe(true)
    expect(editableText('cena')).toBe(false)
    expect(DEFAULT_SIZE.wiki).toBeDefined()
    expect(DEFAULT_SIZE.cena).toBeDefined()
  })
})

describe('painel da Wiki', () => {
  const list = [
    entry('1', 'Capitã Ysolde', 'personagem', { summary: 'Líder dos corvos', tags: ['nobre'] }),
    entry('2', 'Porto de Alvorada', 'local'),
    entry('3', 'Álvaro', 'personagem'),
  ]

  it('busca sem acento, no nome, no resumo e nas etiquetas', () => {
    expect(filterWikiForScene(list, 'alvaro', 'todos').map((e) => e.id)).toEqual(['3'])
    expect(filterWikiForScene(list, 'corvos', 'todos').map((e) => e.id)).toEqual(['1'])
    expect(filterWikiForScene(list, 'nobre', 'todos').map((e) => e.id)).toEqual(['1'])
  })

  it('filtra por tipo e ordena pelo nome', () => {
    expect(filterWikiForScene(list, '', 'personagem').map((e) => e.title)).toEqual(['Álvaro', 'Capitã Ysolde'])
    expect(filterWikiForScene(list, '', 'local').map((e) => e.id)).toEqual(['2'])
  })

  it('kindsPresent só lista os tipos que existem', () => {
    expect(kindsPresent(list)).toEqual(['personagem', 'local'])
  })

  it('linkedEntries traz os ligados nos dois sentidos, sem repetir nem trazer a própria', () => {
    const links = [link('1', '2'), link('3', '1'), link('1', '2'), link('1', '1')]
    expect(linkedEntries('1', list, links).map((e) => e.id)).toEqual(['2', '3'])
    expect(linkedEntries('2', list, links).map((e) => e.id)).toEqual(['1'])
  })

  it('linkedEntries respeita o máximo e ignora entradas que não estão na lista', () => {
    const many = Array.from({ length: 12 }, (_, i) => entry(`e${i}`, `E${i}`))
    const links = many.map((e) => link('x', e.id))
    expect(linkedEntries('x', [entry('x', 'X'), ...many], links, 5)).toHaveLength(5)
    expect(linkedEntries('1', list, [link('1', 'sumiu')])).toEqual([])
  })
})

describe('caminhos entre cenas', () => {
  it('linkedSceneIds junta as cenas citadas por cartões de cena, sem repetir', () => {
    const ids = linkedSceneIds([
      { kind: 'cena', data: { sceneId: 'a' } },
      { kind: 'cena', data: { sceneId: 'b' } },
      { kind: 'cena', data: { sceneId: 'a' } },
      { kind: 'wiki', data: { wikiId: 'a' } },
      { kind: 'cena', data: {} },
    ])
    expect(ids).toEqual(['a', 'b'])
  })

  it('statusLabel traduz as situações', () => {
    expect(statusLabel('rascunho')).toBe('Rascunho')
    expect(statusLabel('jogada')).toBe('Jogada')
    expect(statusLabel('outra')).toBe('outra')
  })
})

describe('consequências → Cronos e Wiki', () => {
  const frames = buildSceneFrames('c', SCENE, 'u')
  const cons = frames.find((f) => f.data.slot === 'consequencias')!
  const note = (id: string, x: number, y: number, text: string, kind: BoardItem['kind'] = 'note'): BoardItem =>
    ({ id, campaign_id: 'c', board: `cena:${SCENE}`, kind, x, y, w: 100, h: 100, z: 1, data: { text }, locked: false, created_by: null, updated_by: null, updated_at: '' }) as BoardItem

  it('itemsInSlot pega só as anotações com texto cujo centro cai dentro do espaço, de cima pra baixo', () => {
    const inside2 = note('b', cons.x + 20, cons.y + 200, 'segunda')
    const inside1 = note('a', cons.x + 20, cons.y + 40, 'primeira')
    const outside = note('c', 0, 0, 'fora')
    const empty = note('d', cons.x + 20, cons.y + 100, '   ')
    const card = { ...note('e', cons.x + 20, cons.y + 120, 'x'), kind: 'wiki' as const }
    const got = itemsInSlot([...frames, inside2, inside1, outside, empty, card], 'consequencias')
    expect(got.map((i) => i.id)).toEqual(['a', 'b'])
  })

  it('itemsInSlot devolve vazio se a cena não tem o espaço', () => {
    expect(itemsInSlot([note('a', 0, 0, 'oi')], 'consequencias')).toEqual([])
  })

  it('splitConsequence: primeira linha vira o nome e o resto o resumo', () => {
    expect(splitConsequence('A noiva some\nO véu aparece\nno rio')).toEqual({ title: 'A noiva some', summary: 'O véu aparece no rio' })
    expect(splitConsequence('  só uma linha  ')).toEqual({ title: 'só uma linha', summary: '' })
    expect(splitConsequence('  \n ')).toEqual({ title: '', summary: '' })
  })

  it('splitConsequence respeita os limites (nome 120, resumo 280)', () => {
    const long = 'a'.repeat(300)
    const r = splitConsequence(long)
    expect(r.title.length).toBeLessThanOrEqual(120)
    expect(r.title.endsWith('…')).toBe(true)
    expect(r.summary.length).toBe(280)
    expect(splitConsequence(`x\n${'b'.repeat(500)}`).summary.length).toBe(280)
  })

  it('o cartão da Cronos tem tamanho próprio e não edita texto', () => {
    expect(DEFAULT_SIZE.cronos).toBeDefined()
    expect(editableText('cronos')).toBe(false)
  })
})
