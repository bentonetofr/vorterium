import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const errors: string[] = []
vi.mock('../errors/vtErrors', () => ({ vtError: (c: string) => { errors.push(c) }, vtResolve: () => {}, setVtContext: () => {} }))

type Z = { id: string; npcs?: { id: string; x: number; y: number; dir: string; name: string }[] }
const zones = new Map<string, Z>()
const saves: Z[] = []
let failSave = false
vi.mock('../services/vortableService', () => ({
  createWorldStorage: async () => ({
    load: async (id: string) => structuredClone(zones.get(id) ?? null),
    save: async (z: Z) => {
      if (failSave) throw new Error('sem rede')
      saves.push(structuredClone(z)); zones.set(z.id, structuredClone(z))
    },
  }),
}))

import { createNpcPersister } from './npcPersist'

beforeEach(() => {
  vi.useFakeTimers()
  errors.length = 0; saves.length = 0; failSave = false; zones.clear()
  zones.set('z1', { id: 'z1', npcs: [{ id: 'cav', name: 'Cavalo', x: 10, y: 10, dir: 'down' }] })
  zones.set('z2', { id: 'z2', npcs: [] })
})
afterEach(() => vi.useRealTimers())

const make = (world: { id: string; name: string } | null = { id: 'w', name: 'W' }) => createNpcPersister({ campaignId: 'c', world: () => world })

describe('gravar o ponto do animal', () => {
  it('vários passos seguidos viram uma gravação só, com a posição final', async () => {
    const s = make()
    for (let i = 1; i <= 5; i++) s.persist({ t: 'npcmove', zone: 'z1', id: 'cav', x: 10 * i, y: 5, dir: 'left' })
    await vi.advanceTimersByTimeAsync(2000)
    expect(saves).toHaveLength(1)
    expect(zones.get('z1')?.npcs?.[0]).toMatchObject({ x: 50, y: 5, dir: 'left' })
  })

  it('animal levado a outra zona: sai de uma e entra na outra', async () => {
    const s = make()
    s.persist({ t: 'npcmove', zone: 'z2', from: 'z1', id: 'cav', x: 7, y: 8, dir: 'up' })
    await vi.advanceTimersByTimeAsync(500)
    expect(zones.get('z1')?.npcs ?? []).toHaveLength(0)
    expect(zones.get('z2')?.npcs?.[0]).toMatchObject({ id: 'cav', x: 7, y: 8, name: 'Cavalo' })
  })

  it('sem mundo ativo não grava e diz que não está pronto', async () => {
    const s = make(null)
    expect(s.ready()).toBe(false)
    s.persist({ t: 'npcmove', zone: 'z1', id: 'cav', x: 1, y: 1, dir: 'down' })
    await vi.advanceTimersByTimeAsync(2000)
    expect(saves).toEqual([])
  })

  it('animal que não existe na zona não cria nada', async () => {
    const s = make()
    s.persist({ t: 'npcmove', zone: 'z1', id: 'fantasma', x: 1, y: 1, dir: 'down' })
    await vi.advanceTimersByTimeAsync(2000)
    expect(saves).toEqual([])
  })

  it('falha ao gravar vira VT-BANCO-010 no registro e não derruba as gravações seguintes', async () => {
    const s = make()
    failSave = true
    s.persist({ t: 'npcmove', zone: 'z1', id: 'cav', x: 1, y: 1, dir: 'down' })
    await vi.advanceTimersByTimeAsync(2000)
    expect(errors).toContain('VT-BANCO-010')
    failSave = false
    s.persist({ t: 'npcmove', zone: 'z1', id: 'cav', x: 2, y: 2, dir: 'down' })
    await vi.advanceTimersByTimeAsync(2000)
    expect(zones.get('z1')?.npcs?.[0]).toMatchObject({ x: 2, y: 2 })
  })

  it('flush grava na hora o que estava esperando', async () => {
    const s = make()
    s.persist({ t: 'npcmove', zone: 'z1', id: 'cav', x: 9, y: 9, dir: 'down' })
    s.flush()
    await vi.advanceTimersByTimeAsync(10)
    expect(zones.get('z1')?.npcs?.[0]).toMatchObject({ x: 9, y: 9 })
  })
})
