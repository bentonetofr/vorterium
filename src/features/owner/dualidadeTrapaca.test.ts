import { beforeEach, describe, expect, it, vi } from 'vitest'

type Recorded = { rolled: { forced?: boolean; total: number; breakdown: { results?: number[] }[] }; label: string }
const calls = vi.hoisted(() => ({ deletes: [] as Record<string, string>[], recorded: [] as unknown[] }))
vi.mock('../../shared/lib/supabase', () => ({
  uniqueChannel: (b: string) => b,
  supabase: {
    from: () => ({
      delete: () => {
        const filters: Record<string, string> = {}
        const q: Record<string, unknown> = {}
        q.eq = (k: string, v: string) => { filters[k] = v; return q }
        q.then = (res: (v: unknown) => unknown) => { calls.deletes.push(filters); return res({ error: null }) }
        return q
      },
    }),
  },
}))
vi.mock('../activity/services/activityService', () => ({ logActivity: () => {} }))
vi.mock('../dice3d/diceSkinService', () => ({ getMyDiceSkin: async () => 'padrao' }))
vi.mock('../sheets/daggerheart/services/dhFearService', () => ({ gainFear: async () => {} }))
vi.mock('../dice/services/diceService', async (orig) => {
  const real = await orig<typeof import('../dice/services/diceService')>()
  return {
    ...real,
    recordRoll: async (_c: string, rolled: Recorded['rolled'], _p: boolean, meta: { label: string }) => {
      calls.recorded.push({ rolled, label: meta.label })
      return { id: `r${calls.recorded.length}` }
    },
  }
})

import { resetOwnerTools, setOwnerTools } from './ownerTools'
import { resetNudges, type Nudge } from './rollNudge'
import { rollDualityStaged } from '../sheets/daggerheart/services/dhRolls'

const rec = (i: number) => calls.recorded[i] as Recorded
const target = { campaignId: 'c1', sheetId: 's1', character: 'Palingo' }
const base = { ...target, label: 'Ataque', modifier: 2, difficulty: 14 }
const nudge = (over: Partial<Nudge> = {}): Nudge => ({ campaign_id: 'c1', target_user_id: 'u1', mode: 'esperanca', fixed: 20, d20_only: false, ...over })
const tick = () => new Promise<void>((r) => setTimeout(r, 0))

beforeEach(() => { resetOwnerTools(); resetNudges(); calls.deletes = []; calls.recorded = [] })

describe('trapaça no teste de Dualidade do DaggerHeart', () => {
  it('sem trapaça o teste sai normal, sem marca de forçado', async () => {
    const r = await rollDualityStaged(base)
    expect(r.result.hope).toBeGreaterThanOrEqual(1)
    expect(rec(0).rolled.forced).toBeUndefined()
  })

  it('modo do dono: Esperança, Medo, Crítico e Falha escolhem o resultado e marcam a rolagem como forçada', async () => {
    setOwnerTools({ armed: true, dh: 'esperanca' })
    const a = await rollDualityStaged(base)
    expect(a.result.kind).toBe('esperanca')
    expect(a.result.hope).toBe(12)
    expect(a.dice.map((d) => d.value)).toEqual([a.result.hope, a.result.fear])
    expect(rec(0).rolled.forced).toBe(true)
    // o histórico guarda os mesmos dados que o teste mostra
    expect(rec(0).rolled.breakdown[0].results).toEqual([a.result.hope, a.result.fear])
    expect(rec(0).rolled.total).toBe(a.result.hope + a.result.fear)

    setOwnerTools({ dh: 'medo' })
    expect((await rollDualityStaged(base)).result.kind).toBe('medo')
    setOwnerTools({ dh: 'critico' })
    const c = await rollDualityStaged({ ...base, modifier: -4, difficulty: 40 })
    expect(c.result.kind).toBe('critico')
    expect(c.result.success).toBe(true)
    setOwnerTools({ dh: 'falha' })
    const f = await rollDualityStaged(base)
    expect([f.result.hope, f.result.fear]).toEqual([1, 2])
    expect(f.result.success).toBe(false)
  })

  it('o modo só vale com o botão armado (conta do dono)', async () => {
    setOwnerTools({ armed: false, dh: 'falha' })
    const r = await rollDualityStaged(base)
    expect(rec(0).rolled.forced).toBeUndefined()
    expect(r.result.hope).toBeGreaterThanOrEqual(1)
  })

  it('d6 de vantagem e desvantagem acompanham o modo, e o Dado de Esperança d20 também', async () => {
    setOwnerTools({ armed: true, dh: 'esperanca' })
    const v = await rollDualityStaged({ ...base, advantage: 'vantagem' })
    expect(v.result.advantageDie).toBe(6)
    const d = await rollDualityStaged({ ...base, advantage: 'desvantagem' })
    expect(d.result.advantageDie).toBe(1)
    const h = await rollDualityStaged({ ...base, hopeSides: 20 })
    expect(h.result.hope).toBe(20)
  })

  it('o modo de Dualidade manda no teste mesmo com o modo genérico ligado (que deixaria os dois d12 iguais)', async () => {
    setOwnerTools({ armed: true, dice: 'max', dh: 'medo' })
    const r = await rollDualityStaged(base)
    expect(r.result.kind).toBe('medo')
  })
})

describe('ajuste do próximo teste de Dualidade (lado do jogador)', () => {
  it('o ajuste vale só pro próximo teste, depois é apagado e o seguinte é normal', async () => {
    resetNudges([nudge({ mode: 'critico' })], 'c1')
    const a = await rollDualityStaged(base)
    expect(a.result.kind).toBe('critico')
    expect(rec(0).rolled.forced).toBe(true)
    await tick()
    expect(calls.deletes).toEqual([{ campaign_id: 'c1', target_user_id: 'u1' }])
    await rollDualityStaged(base)
    expect(rec(1).rolled.forced).toBeUndefined()
  })

  it('só vale na campanha do ajuste', async () => {
    resetNudges([nudge()], 'outra')
    await rollDualityStaged(base)
    expect(rec(0).rolled.forced).toBeUndefined()
    expect(calls.deletes).toEqual([])
  })

  it('um ajuste de Dualidade não é gasto por um dado solto (dano), só pelo teste de Dualidade', async () => {
    const { rollParsedFormula, parseDiceFormula } = await import('../dice/services/diceService')
    resetNudges([nudge({ mode: 'falha' })], 'c1')
    expect(rollParsedFormula(parseDiceFormula('2d6')).forced).toBeUndefined()
    await tick()
    expect(calls.deletes).toEqual([])
    const r = await rollDualityStaged(base)
    expect([r.result.hope, r.result.fear]).toEqual([1, 2])
  })

  it('um ajuste genérico (máximo) sai pelo sorteio forçado de sempre: os dois d12 no 12, dados iguais', async () => {
    resetNudges([nudge({ mode: 'max' })], 'c1')
    const r = await rollDualityStaged(base)
    expect([r.result.hope, r.result.fear]).toEqual([12, 12])
    expect(r.result.kind).toBe('critico')
  })
})
