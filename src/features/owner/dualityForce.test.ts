import { describe, expect, it } from 'vitest'
import { duality } from '../sheets/daggerheart/model/dice'
import { DUALITY_FORCES, forceDuality, isDualityForce } from './dualityForce'

/** Sorteio de mentira que percorre o intervalo: 0 = menor valor, 0.999 = maior. */
const low = () => 0
const high = () => 0.999

describe('trapaça nos Dados de Dualidade', () => {
  it('Esperança: Esperança no 12, Medo baixo, resultado "esperança"', () => {
    for (const rnd of [low, high, Math.random]) {
      const f = forceDuality('esperanca', { rnd })
      expect(f.hope).toBe(12)
      expect(f.fear).toBeGreaterThanOrEqual(1)
      expect(f.fear).toBeLessThanOrEqual(11)
      expect(duality({ hope: f.hope, fear: f.fear, modifier: 0 }).kind).toBe('esperanca')
    }
  })

  it('Medo: Medo no 12, Esperança menor, resultado "medo"', () => {
    for (const rnd of [low, high, Math.random]) {
      const f = forceDuality('medo', { rnd })
      expect(f.fear).toBe(12)
      expect(f.hope).toBeLessThanOrEqual(11)
      expect(duality({ hope: f.hope, fear: f.fear, modifier: 0 }).kind).toBe('medo')
    }
  })

  it('Crítico: dados iguais (sucesso crítico, que vale mesmo abaixo da Dificuldade)', () => {
    for (const rnd of [low, high, Math.random]) {
      const f = forceDuality('critico', { rnd })
      expect(f.hope).toBe(f.fear)
      expect(f.hope).toBeGreaterThanOrEqual(6)
      expect(f.hope).toBeLessThanOrEqual(12)
      const r = duality({ hope: f.hope, fear: f.fear, modifier: -5, difficulty: 30 })
      expect(r.kind).toBe('critico')
      expect(r.success).toBe(true)
    }
  })

  it('Falha: 1 e 2, a menor soma, com Medo', () => {
    const f = forceDuality('falha')
    expect(f).toEqual({ hope: 1, fear: 2, advDie: null })
    expect(duality({ hope: f.hope, fear: f.fear, modifier: 0 }).kind).toBe('medo')
  })

  it('Dado de Esperança d20 (algumas habilidades): o modo Esperança usa o d20 inteiro', () => {
    expect(forceDuality('esperanca', { hopeSides: 20, rnd: low }).hope).toBe(20)
    expect(forceDuality('medo', { hopeSides: 20, rnd: high }).hope).toBeLessThanOrEqual(11)
    expect(forceDuality('critico', { hopeSides: 20, rnd: high })).toMatchObject({ hope: 12, fear: 12 })
  })

  it('d6 de vantagem e desvantagem: o melhor resultado põe 6 na vantagem e 1 na desvantagem, a falha faz o contrário', () => {
    expect(forceDuality('esperanca', { advantage: 'vantagem' }).advDie).toBe(6)
    expect(forceDuality('esperanca', { advantage: 'desvantagem' }).advDie).toBe(1)
    expect(forceDuality('critico', { advantage: 'vantagem' }).advDie).toBe(6)
    expect(forceDuality('falha', { advantage: 'vantagem' }).advDie).toBe(1)
    expect(forceDuality('falha', { advantage: 'desvantagem' }).advDie).toBe(6)
    expect(forceDuality('esperanca', { advantage: null }).advDie).toBeNull()
    expect(forceDuality('medo', { advantage: 'vantagem' }).advDie).toBeNull()
  })

  it('só reconhece os quatro modos', () => {
    for (const m of DUALITY_FORCES) expect(isDualityForce(m)).toBe(true)
    for (const x of ['max', 'min', 'fixed', 'off', '', null, 3]) expect(isDualityForce(x)).toBe(false)
  })
})
