import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// O canal de mentira guarda a função que o banco chamaria quando chega uma rolagem nova.
const bus = vi.hoisted(() => ({ handler: null as null | ((p: { new: Record<string, unknown> }) => void) }))
vi.mock('../../../shared/lib/supabase', () => ({
  uniqueChannel: (b: string) => b,
  supabase: {
    channel: () => ({ on: (_e: string, _f: unknown, h: (p: { new: Record<string, unknown> }) => void) => { bus.handler = h; return { subscribe: () => ({}) } } }),
    removeChannel: () => {},
  },
}))
vi.mock('../../activity/services/activityService', () => ({ logActivity: () => {} }))

import { PANEL_DELAY_MS, REVEAL_DELAY_MS } from '../../dice3d/timing'
import { subscribeToRolls } from './diceService'

beforeEach(() => { vi.useFakeTimers(); bus.handler = null })
afterEach(() => { vi.useRealTimers() })

describe('quando os outros jogadores recebem a rolagem de alguém', () => {
  it('o painel do dado rolando abre quase junto (os dois dados rolam ao mesmo tempo, sem atraso de vários segundos)', () => {
    const seen = vi.fn()
    subscribeToRolls('c1', seen, { when: 'panel' })
    bus.handler!({ new: { id: 'r1' } })
    expect(seen).not.toHaveBeenCalled()
    vi.advanceTimersByTime(PANEL_DELAY_MS)
    expect(seen).toHaveBeenCalledTimes(1)
    expect(PANEL_DELAY_MS).toBeLessThan(1500)
  })

  it('o resultado escrito (listas, avisos) espera o dado de quem rolou parar', () => {
    const seen = vi.fn()
    subscribeToRolls('c1', seen)
    bus.handler!({ new: { id: 'r1' } })
    vi.advanceTimersByTime(PANEL_DELAY_MS + 100)
    expect(seen).not.toHaveBeenCalled()
    vi.advanceTimersByTime(REVEAL_DELAY_MS)
    expect(seen).toHaveBeenCalledTimes(1)
    expect(REVEAL_DELAY_MS).toBeGreaterThan(5000)
  })

  it('ao sair da tela, o que ainda não saiu é cancelado', () => {
    const seen = vi.fn()
    const off = subscribeToRolls('c1', seen, { when: 'panel' })
    bus.handler!({ new: { id: 'r1' } })
    off()
    vi.advanceTimersByTime(REVEAL_DELAY_MS)
    expect(seen).not.toHaveBeenCalled()
  })
})
