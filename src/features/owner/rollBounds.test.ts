import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../shared/lib/supabase', () => ({ supabase: {}, uniqueChannel: (b: string) => b }))
vi.mock('../activity/services/activityService', () => ({ logActivity: () => {} }))

import { parseDiceFormula, rollEvensPool, rollParsedFormula } from '../dice/services/diceService'
import { forcedDie, resetOwnerTools, setOwnerTools, takeForceUsed, resetForceUsed } from './ownerTools'
import { boundedDie, resetBound } from './rollBounds'

const cap = (below: number, over: Record<string, unknown> = {}) => resetBound({ campaign_id: 'c1', below, d20_only: false, ...over }, 'c1')
const sample = <T>(n: number, f: () => T) => Array.from({ length: n }, f)

beforeEach(() => { resetOwnerTools(); resetBound() })

describe('teto dos dados da mesa', () => {
  it('sem teto, nada muda', () => {
    expect(boundedDie(1, 20)).toBeNull()
    expect(forcedDie(1, 20)).toBeNull()
  })

  it('abaixo de 10: nunca sai 10 ou mais, e o sorteio é de verdade (não fica sempre no 9)', () => {
    cap(10)
    const d20 = sample(400, () => boundedDie(1, 20) as number)
    expect(Math.max(...d20)).toBe(9)
    expect(Math.min(...d20)).toBe(1)
    expect(new Set(d20).size).toBe(9)
    // distribuição razoavelmente uniforme: cada valor aparece algumas vezes
    for (let v = 1; v <= 9; v++) expect(d20.filter((x) => x === v).length).toBeGreaterThan(15)
  })

  it('vale pelo d20 da fórmula (jogador, conta que não é do dono)', () => {
    cap(10)
    for (let i = 0; i < 200; i++) {
      const r = rollParsedFormula(parseDiceFormula('1d20'))
      expect(r.total).toBeLessThan(10)
      expect(r.forced).toBe(true)
    }
  })

  it('o modificador soma por cima, só o dado fica abaixo do teto', () => {
    cap(10)
    const r = rollParsedFormula(parseDiceFormula('1d20+7'))
    expect(r.total).toBeGreaterThanOrEqual(8)
    expect(r.total).toBeLessThanOrEqual(16)
  })

  it('dado que já não chega ao teto sai no sorteio normal e não é marcado como forçado', () => {
    cap(10)
    expect(boundedDie(1, 6)).toBeNull()
    resetForceUsed()
    forcedDie(1, 6)
    expect(takeForceUsed()).toBe(false)
    forcedDie(1, 20)
    expect(takeForceUsed()).toBe(true)
  })

  it('só nos d20: os outros dados ficam no sorteio', () => {
    cap(4, { d20_only: true })
    expect(boundedDie(1, 8)).toBeNull()
    expect(boundedDie(1, 100)).toBeNull()
    const d20 = sample(100, () => boundedDie(1, 20) as number)
    expect(Math.max(...d20)).toBeLessThanOrEqual(3)
  })

  it('o teto vale em todos os dados quando não é só d20 (d100 abaixo de 30)', () => {
    cap(30)
    const d100 = sample(300, () => boundedDie(1, 100) as number)
    expect(Math.max(...d100)).toBeLessThan(30)
    expect(new Set(d100).size).toBeGreaterThan(10)
  })

  it('o teto de outra campanha não vale nesta', () => {
    resetBound({ campaign_id: 'outra', below: 5, d20_only: false }, 'c1')
    expect(boundedDie(1, 20)).toBeNull()
  })

  it('a conta do dono (armada) rola no sorteio normal, sem o teto', () => {
    cap(3)
    setOwnerTools({ armed: true })
    const d20 = sample(200, () => forcedDie(1, 20))
    expect(d20.every((v) => v === null)).toBe(true)
  })

  it('o modo próprio do dono manda no teto', () => {
    cap(3)
    setOwnerTools({ armed: true, dice: 'max' })
    expect(forcedDie(1, 20)).toBe(20)
  })

  it('teto 2: só dá 1 (não tem outro número abaixo)', () => {
    cap(2)
    expect(sample(30, () => boundedDie(1, 20) as number)).toEqual(Array(30).fill(1))
  })

  it('o dado extra do 6 (Terra Devastada) nunca vira 6 e o teste de pares termina', () => {
    cap(4)
    const pool = rollEvensPool(4)
    for (const v of [...pool.results, ...pool.bonus]) expect(v as number).toBeLessThan(4)
    for (let i = 0; i < 200; i++) expect(boundedDie(1, 6, true) as number).toBeLessThan(4)
  })
})
