import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MAX_ROLL_S, MAX_SPEEDUP, REVEAL_DELAY_MS, SETTLE_S, rollDurationS, rollSpeed } from '../../dice3d/timing'
import { createRevealScope } from './reveal'

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

describe('o resultado de quem rola aparece antes do aviso dos outros', () => {
  it('a animação nunca passa de MAX_ROLL_S, por mais longa que seja a gravação da física', () => {
    const hz = 60
    for (const seconds of [2, 3.6, 5, 7.4, 9.5, 10]) {
      const steps = Math.round(seconds * hz)
      expect(rollDurationS(steps, hz), `${seconds}s`).toBeLessThanOrEqual(MAX_ROLL_S + SETTLE_S + 1e-9)
    }
  })

  it('o arremesso curto toca na velocidade normal e o longo acelera, até o limite', () => {
    expect(rollSpeed(3 * 60, 60)).toBe(1)
    expect(rollSpeed(5 * 60, 60)).toBe(1)
    expect(rollSpeed(7.5 * 60, 60)).toBeCloseTo(1.5)
    expect(rollSpeed(30 * 60, 60)).toBe(MAX_SPEEDUP)
  })

  it('os outros esperam mais do que a animação mais longa possível', () => {
    expect(REVEAL_DELAY_MS).toBeGreaterThan((MAX_ROLL_S + SETTLE_S) * 1000)
    expect(REVEAL_DELAY_MS).toBeLessThan(8000)
  })

  it('o que os outros veem só sai depois do tempo e nunca antes', () => {
    const scope = createRevealScope()
    const seen = vi.fn()
    scope.later(seen)
    vi.advanceTimersByTime(REVEAL_DELAY_MS - 1)
    expect(seen).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(seen).toHaveBeenCalledTimes(1)
  })

  it('cada rolagem espera o seu próprio tempo, na ordem em que chegaram', () => {
    const scope = createRevealScope(1000)
    const order: string[] = []
    scope.later(() => order.push('a'))
    vi.advanceTimersByTime(400)
    scope.later(() => order.push('b'))
    vi.advanceTimersByTime(600)
    expect(order).toEqual(['a'])
    vi.advanceTimersByTime(400)
    expect(order).toEqual(['a', 'b'])
  })

  it('ao sair da tela, o que ainda não saiu é cancelado', () => {
    const scope = createRevealScope(1000)
    const seen = vi.fn()
    scope.later(seen)
    scope.cancelAll()
    vi.advanceTimersByTime(5000)
    expect(seen).not.toHaveBeenCalled()
  })
})
