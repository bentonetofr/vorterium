import { beforeEach, describe, expect, it, vi } from 'vitest'

// O banco de mentira: cada leitura devolve o que `db.next` mandar, quando o teste liberar (para simular leitura atrasada e erro de rede).
const db = vi.hoisted(() => ({
  rows: [] as Record<string, unknown>[],
  error: false,
  pending: [] as (() => void)[],
  hold: false,
  deletes: 0,
}))
vi.mock('../../shared/lib/supabase', () => ({
  uniqueChannel: (b: string) => b,
  supabase: {
    channel: () => ({ on: () => ({ subscribe: () => ({}) }) }),
    removeChannel: () => {},
    from: () => ({
      select: () => ({
        eq: () => {
          const snapshot = db.error ? { data: null, error: { message: 'rede' } } : { data: db.rows.map((r) => ({ ...r })), error: null }
          return new Promise((resolve) => { if (db.hold) db.pending.push(() => resolve(snapshot)); else resolve(snapshot) })
        },
      }),
      delete: () => { const q: Record<string, unknown> = {}; q.eq = () => q; q.then = (res: (v: unknown) => unknown) => { db.deletes++; return res({ error: null }) }; return q },
    }),
  },
}))
vi.mock('../activity/services/activityService', () => ({ logActivity: () => {} }))

import { parseDiceFormula, rollParsedFormula } from '../dice/services/diceService'
import { resetOwnerTools } from './ownerTools'
import { pendingNudges, reloadNudgesNow, resetNudges, startNudgeSync } from './rollNudge'

const row = (created_at: string, over: Record<string, unknown> = {}) => ({ campaign_id: 'c1', target_user_id: 'u1', mode: 'max', fixed: 20, d20_only: true, created_at, ...over })
const tick = () => new Promise<void>((r) => setTimeout(r, 0))

beforeEach(() => {
  resetOwnerTools(); resetNudges([], 'c1')
  db.rows = []; db.error = false; db.pending = []; db.hold = false; db.deletes = 0
})

describe('o jogador recebe o ajuste do dono sem falhar', () => {
  it('lê o ajuste e o primeiro d20 cai no crítico (20 natural), e só ele', async () => {
    db.rows = [row('2026-11-29T10:00:00Z')]
    const stop = startNudgeSync('u1')
    await tick()
    expect(pendingNudges()).toHaveLength(1)
    const roll = rollParsedFormula(parseDiceFormula('1d20+3'), { floor: false })
    expect(roll.breakdown[0]).toMatchObject({ results: [20] })
    expect(roll.total).toBe(23)
    expect(roll.forced).toBe(true)
    await tick()                                  // o ajuste foi gasto: a rolagem seguinte é normal
    expect(rollParsedFormula(parseDiceFormula('1d20')).forced).toBeUndefined()
    stop()
  })

  it('vantagem e desvantagem: os dois d20 saem 20 (a desvantagem não fica no menor)', async () => {
    db.rows = [row('2026-11-29T10:00:00Z')]
    const stop = startNudgeSync('u1'); await tick()
    const dis = rollParsedFormula(parseDiceFormula('2@d20'), { floor: false })
    expect(dis.breakdown[0]).toMatchObject({ type: 'keep_lowest', results: [20, 20], kept: 20 })
    stop()
  })

  it('uma leitura que estava a caminho quando o ajuste foi gasto não o traz de volta', async () => {
    db.rows = [row('2026-11-29T10:00:00Z')]
    const stop = startNudgeSync('u1'); await tick()
    db.hold = true
    const slow = reloadNudgesNow()               // começou antes de gastar: ainda mostra a linha
    expect(rollParsedFormula(parseDiceFormula('1d20')).forced).toBe(true)
    db.pending.forEach((release) => release()); db.pending = []
    await slow; await tick()
    expect(pendingNudges()).toHaveLength(0)       // o ajuste gasto não ressuscita
    expect(rollParsedFormula(parseDiceFormula('1d20')).forced).toBeUndefined()
    stop()
  })

  it('se o dono renova o ajuste depois de gasto, o novo vale', async () => {
    db.rows = [row('2026-11-29T10:00:00Z')]
    const stop = startNudgeSync('u1'); await tick()
    expect(rollParsedFormula(parseDiceFormula('1d20')).forced).toBe(true)
    await tick()
    db.rows = [row('2026-11-29T10:05:00Z', { mode: 'min' })]    // outro "Ajustar", com data nova
    await reloadNudgesNow()
    expect(pendingNudges()).toHaveLength(1)
    expect(rollParsedFormula(parseDiceFormula('1d20')).total).toBe(1)
    stop()
  })

  it('erro de rede ao ler não apaga o ajuste que já estava na mão', async () => {
    db.rows = [row('2026-11-29T10:00:00Z')]
    const stop = startNudgeSync('u1'); await tick()
    db.error = true
    await reloadNudgesNow()
    expect(pendingNudges()).toHaveLength(1)
    expect(rollParsedFormula(parseDiceFormula('1d20')).total).toBe(20)
    stop()
  })

  it('d20 só: um dado de dano antes não gasta o ajuste, e o d20 seguinte sai crítico', async () => {
    db.rows = [row('2026-11-29T10:00:00Z', { d20_only: true })]
    const stop = startNudgeSync('u1'); await tick()
    expect(rollParsedFormula(parseDiceFormula('2d6+4')).forced).toBeUndefined()
    expect(rollParsedFormula(parseDiceFormula('1d20')).total).toBe(20)
    stop()
  })

  it('sem o "só d20", o primeiro dado qualquer gasta o ajuste (o d20 seguinte sai normal): por isso o padrão é só d20', async () => {
    db.rows = [row('2026-11-29T10:00:00Z', { d20_only: false })]
    const stop = startNudgeSync('u1'); await tick()
    expect(rollParsedFormula(parseDiceFormula('1d6')).total).toBe(6)
    await tick()
    expect(rollParsedFormula(parseDiceFormula('1d20')).forced).toBeUndefined()
    stop()
  })
})
