import { describe, expect, it } from 'vitest'
import type { DiceRoll, DiceRollContext, RollBreakdownItem } from '../../../../shared/types'
import { GROUP_MAX, GROUP_MIN, groupRows, groupSummary, isCheckRoll, spreadTags, takeNext, watchedCheck } from './watchModel'

function roll(breakdown: RollBreakdownItem[], context: DiceRollContext | null, result = 15): DiceRoll {
  return {
    id: 'r', campaign_id: 'c', user_id: 'u', die_type: 'd20', result, quantity: 1, modifier: 0, individual_results: null, total_result: result,
    roll_mode: 'sum', kept_result: null, formula: '1d20+5', roll_breakdown: breakdown, is_private: false, created_at: '', roll_label: 'Furtividade',
    roll_context: context, dice_skin: null, no_floor: true,
  }
}
const d20 = (v: number): RollBreakdownItem => ({ type: 'sum', notation: '1d20', quantity: 1, sides: 20, results: [v], subtotal: v })

describe('rolagens dos outros jogadores', () => {
  it('só é teste quando o contexto diz e o d20 vem primeiro', () => {
    expect(isCheckRoll(roll([d20(12), { type: 'modifier', value: 5 }], { kind: 'skill', natural: 12 }))).toBe(true)
    expect(isCheckRoll(roll([d20(12)], { kind: 'damage', natural: 12 }))).toBe(false)
    expect(isCheckRoll(roll([d20(12)], { kind: 'skill' }))).toBe(false)
    expect(isCheckRoll(roll([d20(12)], null))).toBe(false)
    expect(isCheckRoll(roll([{ type: 'sum', notation: '2d6', quantity: 2, sides: 6, results: [3, 4], subtotal: 7 }], { kind: 'skill', natural: 3 }))).toBe(false)
  })

  it('lê o bônus, a CD e o resultado gravados', () => {
    const w = watchedCheck(roll([d20(12), { type: 'modifier', value: 5 }], { kind: 'save', natural: 12, dc: 15, outcome: 'failure', character: 'Zé', advantage: 'advantage' }, 17))
    expect(w).toMatchObject({ label: 'Furtividade', character: 'Zé', dc: 15, dcHidden: false, bonus: 5, outcome: 'failure', crit: null, advantage: 'advantage' })
    expect(w.reading.natural).toBe(12)
    expect(w.reading.total).toBe(17)
  })

  it('CD oculta: quem vê não sabe a CD nem o resultado', () => {
    const w = watchedCheck(roll([d20(9)], { kind: 'skill', natural: 9, dc: 14, dc_hidden: true, outcome: 'failure' }))
    expect(w.dc).toBeNull()
    expect(w.dcHidden).toBe(true)
    expect(w.outcome).toBeNull()
  })

  it('20 e 1 naturais são crítico e falha crítica; reações viram dados com valor', () => {
    expect(watchedCheck(roll([d20(20)], { kind: 'attack', natural: 20 })).crit).toBe('crit')
    expect(watchedCheck(roll([d20(1)], { kind: 'attack', natural: 1 })).crit).toBe('fumble')
    const bless: RollBreakdownItem = { type: 'sum', notation: '1d4', quantity: 1, sides: 4, results: [3], subtotal: 3 }
    const w = watchedCheck(roll([d20(10), bless, { type: 'modifier', value: 2 }], { kind: 'attack', natural: 10, reactions: ['bless'] }, 15))
    expect(w.reactions).toEqual([{ label: 'Bênção', die: 4, value: 3 }])
    expect(w.bonus).toBe(2)
    expect(w.situational).toBe(0)
    expect(watchedCheck(roll([d20(10), { type: 'modifier', value: 4 }], { kind: 'attack', natural: 10, situational: -2 })).situational).toBe(-2)
  })
})

describe('rolagem em grupo (vários jogadores ao mesmo tempo)', () => {
  const check = (id: string, user: string, natural: number, total: number, ctx: DiceRollContext = {}): DiceRoll => ({
    ...roll([d20(natural), { type: 'modifier', value: total - natural }], { kind: 'skill', natural, ...ctx }, total), id, user_id: user,
  })
  const damage = (id: string): DiceRoll => ({ ...roll([{ type: 'sum', notation: '2d6', quantity: 2, sides: 6, results: [3, 4], subtotal: 7 }], { kind: 'damage' }, 7), id })
  const names: Record<string, string> = { a: 'Ana', b: 'Beto', c: 'Caio', d: 'Duda' }
  const playerOf = (r: DiceRoll) => names[r.user_id] ?? 'Alguém'

  it('com um teste só esperando, mostra ele sozinho, como sempre', () => {
    const q = [check('1', 'a', 10, 14)]
    expect(takeNext(q)).toEqual({ shown: [q[0]], rest: [] })
    expect(takeNext([])).toEqual({ shown: [], rest: [] })
  })

  it(`com ${GROUP_MIN} testes ou mais, junta todos numa rolagem só, na ordem em que chegaram`, () => {
    const q = [check('1', 'a', 10, 14), check('2', 'b', 12, 16), check('3', 'c', 5, 9)]
    const out = takeNext(q)
    expect(out.shown.map((r) => r.id)).toEqual(['1', '2', '3'])
    expect(out.rest).toEqual([])
  })

  it('o que não é teste (dano, dado de vida) fica de fora do grupo e espera a vez', () => {
    const q = [damage('d1'), check('1', 'a', 10, 14), check('2', 'b', 12, 16), damage('d2'), check('3', 'c', 5, 9)]
    const out = takeNext(q)
    expect(out.shown.map((r) => r.id)).toEqual(['1', '2', '3'])
    expect(out.rest.map((r) => r.id)).toEqual(['d1', 'd2'])
    // com um dano e só 1 teste: nada de grupo, vai a primeira rolagem da fila
    expect(takeNext([damage('d1'), check('1', 'a', 10, 14)]).shown.map((r) => r.id)).toEqual(['d1'])
    // com 2 testes juntos já é grupo, e o dano espera
    expect(takeNext([damage('d1'), check('1', 'a', 10, 14), check('2', 'b', 12, 16)]).shown.map((r) => r.id)).toEqual(['1', '2'])
  })

  it(`o grupo tem no máximo ${GROUP_MAX}; o resto vem na rodada seguinte`, () => {
    const q = Array.from({ length: GROUP_MAX + 3 }, (_, i) => check(String(i), 'a', 10, 14))
    const out = takeNext(q)
    expect(out.shown).toHaveLength(GROUP_MAX)
    expect(out.rest.map((r) => r.id)).toEqual(['12', '13', '14'])
    expect(takeNext(out.rest).shown).toHaveLength(3)
  })

  it('a lista de resultados vem do maior total para o menor, com o veredito de cada um', () => {
    const rows = groupRows([
      check('1', 'a', 10, 14, { dc: 15, outcome: 'failure' }),
      check('2', 'b', 18, 22, { dc: 15, outcome: 'success' }),
      check('3', 'c', 20, 24, { dc: 15, outcome: 'success' }),
      check('4', 'd', 1, 5, { dc: 15, outcome: 'failure' }),
    ], playerOf)
    expect(rows.map((r) => r.player)).toEqual(['Caio', 'Beto', 'Ana', 'Duda'])
    expect(rows[0]).toMatchObject({ natural: 20, total: 24, outcome: 'success', crit: 'crit' })
    expect(rows[3]).toMatchObject({ natural: 1, crit: 'fumble', outcome: 'failure' })
    expect(groupSummary(rows)).toEqual({ passed: 2, failed: 2, open: 0 })
  })

  it('sem CD não há veredito; empate de total desempata pelo nome', () => {
    const rows = groupRows([check('1', 'b', 10, 14), check('2', 'a', 11, 14)], playerOf)
    expect(rows.map((r) => r.player)).toEqual(['Ana', 'Beto'])
    expect(rows.every((r) => r.outcome === null)).toBe(true)
    expect(groupSummary(rows)).toEqual({ passed: 0, failed: 0, open: 2 })
  })

  it('CD oculta: sem a CD revelada não tem veredito (e fica marcado); com ela, o veredito sai na hora', () => {
    const hidden = (id: string, user: string, natural: number, total: number) => check(id, user, natural, total, { dc: 14, dc_hidden: true, request_id: 'req' })
    const rolls = [hidden('1', 'a', 9, 13), hidden('2', 'b', 12, 16)]
    const before = groupRows(rolls, playerOf)
    expect(before.every((r) => r.hidden && r.outcome === null)).toBe(true)
    const after = groupRows(rolls, playerOf, () => 14)
    expect(after.map((r) => [r.player, r.outcome, r.hidden])).toEqual([['Beto', 'success', false], ['Ana', 'failure', false]])
  })

  it('os nomes de dados vizinhos não se sobrepõem: o que bateria é empurrado para baixo, dentro da mesa', () => {
    const tag = (text: string, x: number, y: number) => ({ text, x, y })
    const out = spreadTags([tag('Ana', 100, 40), tag('Beto', 110, 42), tag('Caio', 105, 44), tag('Duda', 300, 40)], 260)
    // Ana fica onde estava, Beto e Caio descem uma e duas linhas; Duda, longe, não mexe
    expect(out.map((t) => t.y)).toEqual([40, 61, 82, 40])
    // sem conflito, nada muda; e nunca passa da mesa
    expect(spreadTags([tag('Ana', 50, 10), tag('Beto', 400, 10)], 260).map((t) => t.y)).toEqual([10, 10])
    const crowded = spreadTags(Array.from({ length: 10 }, (_, i) => tag(`J${i}`, 100 + i, 30)), 120)
    expect(Math.max(...crowded.map((t) => t.y))).toBeLessThanOrEqual(120)
  })

  it('vantagem: mostra os dois d20 e o que valeu', () => {
    const adv: RollBreakdownItem = { type: 'keep_highest', notation: '2d20kh1', quantity: 2, sides: 20, results: [7, 15], kept: 15, subtotal: 15 }
    const r = { ...roll([adv, { type: 'modifier', value: 3 }], { kind: 'skill', natural: 15, advantage: 'advantage' }, 18), id: 'v', user_id: 'a' }
    expect(groupRows([r], playerOf)[0]).toMatchObject({ d20s: [7, 15], natural: 15, total: 18 })
  })
})
