import { describe, expect, it } from 'vitest'
import type { DiceRoll } from '../../../../shared/types'
import { DEFAULT_SKIN, DH_FEAR_SKIN, DH_HOPE_SKIN } from '../../../dice3d/skins'
import { GROUP_MAX, dualityStageDice, groupRows, groupSummary, isDualityRoll, takeNext, testLabel, verdictText, watchedDuality } from './watch'

type Dual = NonNullable<NonNullable<DiceRoll['roll_context']>['duality']>
const roll = (id: string, d: Partial<Dual> = {}, over: Partial<DiceRoll> = {}, ctx: Record<string, unknown> = {}): DiceRoll => ({
  id, campaign_id: 'c', user_id: id, die_type: 'd12', result: 0, quantity: 2, modifier: null, individual_results: null, total_result: 0, roll_mode: 'sum',
  kept_result: null, formula: '2d12', roll_breakdown: null, is_private: false, created_at: '2026-11-29T00:00:00Z',
  roll_label: 'Agilidade: 7+5 +2 = 14 · Sucesso com Medo', dice_skin: 'granito',
  roll_context: { system: 'daggerheart', kind: 'custom', character: 'Kael', duality: { hope: 5, fear: 7, modifier: 2, ...d }, ...ctx },
  ...over,
} as unknown as DiceRoll)

describe('os dados de uma Dualidade no palco', () => {
  it('Esperança dourado, Medo roxo e, na vantagem, o d6 com o conjunto da pessoa', () => {
    const dice = dualityStageDice({ hope: 5, fear: 7, adv: 'vantagem', advDie: 4 }, 'granito')
    expect(dice.map((x) => [x.kind, x.value, x.skin])).toEqual([['d12', 5, DH_HOPE_SKIN], ['d12', 7, DH_FEAR_SKIN], ['d6', 4, 'granito']])
  })
  it('Esperança em d20 vira um d20', () => {
    expect(dualityStageDice({ hope: 17, fear: 3, hopeSides: 20 }, null)[0]).toMatchObject({ kind: 'd20', value: 17 })
  })
  it('com a opção do conjunto próprio, os dois dados usam o conjunto da pessoa', () => {
    const dice = dualityStageDice({ hope: 5, fear: 7, ownSkin: true }, 'granito')
    expect(dice.map((x) => x.skin)).toEqual(['granito', 'granito'])
    expect(dualityStageDice({ hope: 5, fear: 7, ownSkin: true }, null).map((x) => x.skin)).toEqual([DEFAULT_SKIN, DEFAULT_SKIN])
  })
  it('sem vantagem não há d6', () => {
    expect(dualityStageDice({ hope: 5, fear: 7, adv: null, advDie: 0 }, 'x')).toHaveLength(2)
  })
})

describe('ler a Dualidade de uma rolagem gravada', () => {
  it('só é Dualidade o que o rolador do DaggerHeart gravou', () => {
    expect(isDualityRoll(roll('a'))).toBe(true)
    expect(isDualityRoll(roll('a', {}, {}, { system: 'dnd5e' }))).toBe(false)
    expect(isDualityRoll(roll('a', {}, { roll_context: { system: 'daggerheart', kind: 'damage' } }))).toBe(false)
  })
  it('o total, quem tirou mais e o veredito com a Dificuldade', () => {
    const w = watchedDuality(roll('a', { difficulty: 12 }))
    expect(w.total).toBe(14)           // 5 + 7 + 2
    expect(w.kind).toBe('medo')
    expect(w.success).toBe(true)
    expect(verdictText(w)).toBe('Sucesso com Medo')
    expect(w.label).toBe('Agilidade')
    expect(w.character).toBe('Kael')
  })
  it('vantagem soma o d6 e desvantagem subtrai', () => {
    expect(watchedDuality(roll('a', { adv: 'vantagem', advDie: 4 })).total).toBe(18)
    expect(watchedDuality(roll('a', { adv: 'desvantagem', advDie: 4 })).total).toBe(10)
  })
  it('dados iguais são sucesso crítico, mesmo abaixo da Dificuldade', () => {
    const w = watchedDuality(roll('a', { hope: 6, fear: 6, modifier: 0, difficulty: 30 }))
    expect(w.kind).toBe('critico')
    expect(verdictText(w)).toBe('Sucesso crítico')
  })
  it('Dificuldade oculta: sem a CD revelada não há veredito, e com ela há', () => {
    const r = roll('a', { difficulty: null }, {}, { dc_hidden: true })
    const w = watchedDuality(r)
    expect(w.success).toBeNull()
    expect(w.hidden).toBe(true)
    expect(verdictText(w)).toBe('com Medo')
    const open = watchedDuality(r, 20)
    expect(open.success).toBe(false)
    expect(verdictText(open)).toBe('Falha com Medo')
  })
  it('uma Dificuldade oculta nunca vaza pela própria rolagem', () => {
    const r = roll('a', { difficulty: 99 }, {}, { dc_hidden: true })
    expect(watchedDuality(r).difficulty).toBeNull()
  })
  it('o nome do teste é o que vem antes da conta', () => {
    expect(testLabel('Agilidade (Furtivo): 7+5 = 12')).toBe('Agilidade (Furtivo)')
    expect(testLabel(null)).toBe('Dualidade')
  })
})

describe('vários jogadores rolando juntos', () => {
  const dmg = roll('d', {}, {}, { kind: 'damage' }) // continua com .duality: troca para uma rolagem comum
  const plain = { ...dmg, id: 'dano', roll_context: { system: 'daggerheart', kind: 'damage' } } as DiceRoll

  it('uma rolagem sozinha sai sozinha', () => {
    const t = takeNext([roll('a')])
    expect(t.shown.map((r) => r.id)).toEqual(['a'])
    expect(t.rest).toEqual([])
  })
  it('a partir de duas Dualidades, elas rolam juntas na ordem em que chegaram', () => {
    const t = takeNext([roll('a'), plain, roll('b'), roll('c')])
    expect(t.shown.map((r) => r.id)).toEqual(['a', 'b', 'c'])
    expect(t.rest.map((r) => r.id)).toEqual(['dano'])
  })
  it('o grupo tem teto, e o resto vem na rodada seguinte', () => {
    const many = Array.from({ length: GROUP_MAX + 2 }, (_, i) => roll(`r${i}`))
    const t = takeNext(many)
    expect(t.shown).toHaveLength(GROUP_MAX)
    expect(t.rest).toHaveLength(2)
  })
  it('a lista de resultados vai do maior total para o menor', () => {
    const rows = groupRows([roll('a', { modifier: 0 }), roll('b', { modifier: 5 }), roll('c', { modifier: 2 })], (r) => `J${r.id}`)
    expect(rows.map((r) => r.player)).toEqual(['Jb', 'Jc', 'Ja'])
  })
  it('o resumo conta passaram, falharam, sem Dificuldade e o que cada um tirou', () => {
    const rows = groupRows([
      roll('a', { difficulty: 10 }), roll('b', { difficulty: 20 }), roll('c', { hope: 9, fear: 3, modifier: 0 }), roll('d', { hope: 4, fear: 4, modifier: 0, difficulty: 30 }),
    ], (r) => r.id)
    expect(groupSummary(rows)).toEqual({ passed: 2, failed: 1, open: 1, hope: 1, fear: 2, crit: 1 })
  })
})
