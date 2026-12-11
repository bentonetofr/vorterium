import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// ────────────────────────────────────────────────────────
// QA: NPCs que seguem um jogador, NPC montado em cavalo/lobo, NPC na garupa, e tirar do mapa gente que está montada.
// (O motor em si, WorldScene, só roda no navegador; aqui estão as regras do lado do site.)
// ────────────────────────────────────────────────────────

type SavedZone = { npcs: { id: string; x: number; y: number; dir: string; steed?: { id: string }; rides?: string }[] }
const sent: Record<string, unknown>[] = []
const saved: SavedZone[] = []
const announced: { kind: 'add' | 'remove'; ids: string[] }[] = []
let zone: Record<string, unknown> & { npcs: SavedZone['npcs'] }
let saveDelay = 0

vi.mock('../enemies/enemies', () => ({
  broadcast: (_net: unknown, msg: Record<string, unknown>) => { sent.push(msg) },
  announceAdd: (_net: unknown, _zone: string, npcs: { id: string }[]) => { announced.push({ kind: 'add', ids: npcs.map((n) => n.id) }) },
  announceRemove: (_net: unknown, _zone: string, ids: string[]) => { announced.push({ kind: 'remove', ids }) },
  zoneStorage: async () => ({
    load: async () => structuredClone(zone),
    save: async (z: SavedZone) => {
      if (saveDelay) await new Promise((r) => setTimeout(r, saveDelay))
      saved.push(structuredClone(z))
      zone = structuredClone(z) as typeof zone
    },
  }),
}))

import { FollowCrew, type FollowOptions } from '../follow/follow'
import { removeAnimals } from '../animals/animals'
import { removePeople } from '../people/people'

const look = { version: 2, slots: {} }
const horse = (id: string) => ({ id, name: 'Cavalo', role: 'Cavalo', appearance: look })
const npc = (id: string, x: number, extra: Record<string, unknown> = {}) => ({ id, name: id, role: '', appearance: look, x, y: 200, dir: 'down', ...extra })

beforeEach(() => {
  sent.length = 0
  saved.length = 0
  announced.length = 0
  saveDelay = 0
  zone = {
    id: 'z1', width: 40, height: 30,
    npcs: [
      npc('pess-condutor', 100, { steed: horse('anim-cavalo-preto-a') }),
      npc('pess-garupa', 130, { rides: 'pess-condutor' }),
      npc('pess-a pé', 160),
    ],
  }
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout', 'Date', 'performance'] })
  vi.stubGlobal('window', globalThis)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const options = (over: Partial<FollowOptions> = {}): FollowOptions => ({
  campaignId: 'c', worldId: 'w', worldName: 'W', zoneId: 'z1', net: null,
  kinds: { pessoa: true, animal: true, inimigo: true }, skip: [], target: { id: 'user-1', name: 'Gutris' },
  peers: () => [{ id: 'user-1', name: 'Gutris', zone: 'z1', x: 600, y: 200 }],
  ...over,
})
const byes = () => sent.filter((m) => m.t === 'bye').map((m) => m.id)
const lastState = (id: string) => [...sent].reverse().find((m) => m.t === 'state' && m.id === id) as { x: number; y: number } | undefined

describe('seguidores montados', () => {
  it('o condutor anuncia o cavalo e quem vai na garupa anuncia "seat: back" no cavalo do condutor', async () => {
    const crew = await FollowCrew.create(options())
    const helloDriver = sent.find((m) => m.t === 'hello' && m.id === 'npc:pess-condutor') as { mount?: { npc: string; seat?: string } }
    const helloBack = sent.find((m) => m.t === 'hello' && m.id === 'npc:pess-garupa') as { mount?: { npc: string; seat?: string } }
    expect(helloDriver.mount).toMatchObject({ npc: 'anim-cavalo-preto-a' })
    expect(helloDriver.mount?.seat).toBeUndefined()
    expect(helloBack.mount).toMatchObject({ npc: 'anim-cavalo-preto-a', seat: 'back' })
    await crew.stop()
  })

  it('a garupa anda junto com o condutor, no mesmo ponto', async () => {
    const crew = await FollowCrew.create(options())
    await vi.advanceTimersByTimeAsync(2000)
    const d = lastState('npc:pess-condutor')!
    const g = lastState('npc:pess-garupa')!
    expect(Math.abs(d.x - g.x)).toBeLessThan(40)
    expect(g.x).toBeGreaterThan(130)
    await crew.stop()
  })

  it('soltar o CONDUTOR (o mestre vai controlá-lo): quem estava na garupa não pode ficar andando sozinho sobre um cavalo que ficou parado', async () => {
    const crew = await FollowCrew.create(options())
    await vi.advanceTimersByTimeAsync(1000)
    await crew.release('pess-condutor')
    const gone = byes().includes('npc:pess-garupa')
    sent.length = 0
    await vi.advanceTimersByTimeAsync(3000)
    // ou a garupa saiu da sala (bye), ou continua sendo atualizada; "anunciada e congelada" é um fantasma preso no mapa de todos
    const moving = sent.filter((m) => m.t === 'state' && m.id === 'npc:pess-garupa').length > 0
    expect(gone || moving).toBe(true)
    await crew.stop()
  })

  it('soltar o condutor também larga a garupa onde ela está (npcmove + bye), com a vinculação "rides" preservada', async () => {
    const crew = await FollowCrew.create(options())
    await vi.advanceTimersByTimeAsync(1000)
    await crew.release('pess-condutor')
    const moveBack = sent.find((m) => m.t === 'npcmove' && m.id === 'pess-garupa') as { rides?: string; zone?: string; x?: number; y?: number } | undefined
    expect(moveBack).toMatchObject({ t: 'npcmove', id: 'pess-garupa', zone: 'z1', rides: 'pess-condutor' })
    expect(Number.isFinite(moveBack?.x)).toBe(true)
    expect(Number.isFinite(moveBack?.y)).toBe(true)
    expect(byes()).toContain('npc:pess-garupa')
    await crew.stop()
  })

  it('o condutor sai do mapa (drop): a garupa dele também sai dos seguidores (sem fantasma na sala)', async () => {
    const crew = await FollowCrew.create(options())
    crew.drop('pess-condutor')
    expect(byes()).toContain('npc:pess-condutor')
    expect(crew.has('pess-garupa')).toBe(false)
    expect(byes()).toContain('npc:pess-garupa')
    await crew.stop()
  })

  it('sem o condutor na lista (ele é o NPC que o mestre controla): a garupa fica sentada onde está e não segue', async () => {
    const crew = await FollowCrew.create(options({ skip: ['pess-condutor'] }))
    expect(crew.has('pess-garupa')).toBe(false)
    expect(crew.has('pess-a pé')).toBe(true)
    await crew.stop()
  })

  it('soltar só a garupa: o condutor segue andando e a garupa fica parada ao lado do cavalo', async () => {
    const crew = await FollowCrew.create(options())
    await crew.release('pess-garupa')
    expect(crew.has('pess-condutor')).toBe(true)
    await vi.advanceTimersByTimeAsync(1000)
    // o condutor continua mandando posição de verdade (não só "existe uma mensagem") e a garupa solta não o acompanha mais
    const cond = lastState('npc:pess-condutor')
    expect(Number.isFinite(cond?.x)).toBe(true)
    expect(Number.isFinite(cond?.y)).toBe(true)
    sent.length = 0
    await vi.advanceTimersByTimeAsync(2000)
    expect(sent.some((m) => m.t === 'state' && m.id === 'npc:pess-condutor')).toBe(true)
    expect(sent.some((m) => m.t === 'state' && m.id === 'npc:pess-garupa')).toBe(false)
    await crew.stop()
  })

  it('parar grava condutor e garupa na zona com o steed/rides intactos', async () => {
    const crew = await FollowCrew.create(options())
    await vi.advanceTimersByTimeAsync(2000)
    await crew.stop()
    const z = saved[saved.length - 1]
    expect(z.npcs.find((n) => n.id === 'pess-condutor')?.steed?.id).toBe('anim-cavalo-preto-a')
    expect(z.npcs.find((n) => n.id === 'pess-garupa')?.rides).toBe('pess-condutor')
    expect(z.npcs.find((n) => n.id === 'pess-condutor')!.x).toBeGreaterThan(100)
  })
})

describe('seguir: ciclo de vida e erros', () => {
  it('parar duas vezes (clique duplo) não manda o "bye" em dobro nem grava duas vezes', async () => {
    const crew = await FollowCrew.create(options())
    await Promise.all([crew.stop(), crew.stop()])
    await crew.stop()
    const ids = byes()
    expect(new Set(ids).size).toBe(ids.length)
    expect(crew.running).toBe(false)
  })

  it('soltar/largar depois de parado não faz nada', async () => {
    const crew = await FollowCrew.create(options())
    await crew.stop()
    const before = sent.length
    await crew.release('pess-a pé')
    crew.drop('pess-a pé')
    expect(sent.length).toBe(before)
  })

  it('zona apagada: avisa com erro claro em vez de seguir ninguém', async () => {
    const real = zone
    zone = null as never
    await expect(FollowCrew.create(options())).rejects.toThrow(/zona/i)
    zone = real
  })

  it('o jogador some da sessão (gone): os NPCs ficam parados e não mandam posição nova de movimento', async () => {
    const crew = await FollowCrew.create(options({ peers: () => [] }))
    await vi.advanceTimersByTimeAsync(3000)
    expect(crew.info().state).toBe('gone')
    expect(sent.filter((m) => m.t === 'state').every((m) => m.anim === 'idle')).toBe(true)
    await crew.stop()
  })

  it('posição do jogador inválida (NaN) não contamina a posição dos NPCs', async () => {
    const crew = await FollowCrew.create(options({ peers: () => [{ id: 'user-1', name: 'G', zone: 'z1', x: Number.NaN, y: 200 }] }))
    await vi.advanceTimersByTimeAsync(2000)
    const states = sent.filter((m) => m.t === 'state') as { x: number; y: number }[]
    expect(states.every((s) => Number.isFinite(s.x) && Number.isFinite(s.y))).toBe(true)
    await crew.stop()
    expect(saved[saved.length - 1].npcs.every((n) => Number.isFinite(n.x) && Number.isFinite(n.y))).toBe(true)
  })

  it('a gravação demora 5 s e o mestre manda parar: a posição FINAL é a que fica gravada', async () => {
    saveDelay = 5000
    const crew = await FollowCrew.create(options())
    await vi.advanceTimersByTimeAsync(16_000) // dispara a gravação periódica (a cada 15 s)
    const stop = crew.stop()
    await vi.advanceTimersByTimeAsync(30_000)
    await stop
    const last = saved[saved.length - 1]
    const finalX = last.npcs.find((n) => n.id === 'pess-a pé')!.x
    const lastBroadcast = lastState('npc:pess-a pé')!
    expect(Math.abs(finalX - lastBroadcast.x)).toBeLessThan(80)
  })

  it('50 seguidores: cada um num lugar diferente e o laço de 50 ms não explode', async () => {
    zone.npcs = Array.from({ length: 50 }, (_, i) => npc(`pess-${i}`, 50 + i * 3)) as never
    const crew = await FollowCrew.create(options())
    expect(crew.count).toBe(50)
    await vi.advanceTimersByTimeAsync(10_000)
    const finals = Array.from({ length: 50 }, (_, i) => lastState(`npc:pess-${i}`)!)
    expect(finals.every(Boolean)).toBe(true)
    const keys = new Set(finals.map((s) => `${Math.round(s.x / 6)}:${Math.round(s.y / 6)}`))
    expect(keys.size).toBeGreaterThan(40) // ninguém empilhado no mesmo ponto
    await crew.stop()
  })

  it('"retarget" pra outro jogador: passa a seguir o novo sem teleportar', async () => {
    const peers = [
      { id: 'a', name: 'A', zone: 'z1', x: 200, y: 200 },
      { id: 'b', name: 'B', zone: 'z1', x: 1000, y: 200 },
    ]
    const crew = await FollowCrew.create(options({ target: { id: 'a', name: 'A' }, peers: () => peers }))
    await vi.advanceTimersByTimeAsync(3000)
    const before = lastState('npc:pess-a pé')!
    crew.retarget('b', 'B')
    await vi.advanceTimersByTimeAsync(100)
    const after = lastState('npc:pess-a pé')!
    expect(Math.abs(after.x - before.x)).toBeLessThan(60)
    await crew.stop()
  })
})

describe('tirar do mapa quem está montado', () => {
  it('tirar o CONDUTOR pelo id não deixa a garupa órfã (rides apontando pra ninguém) na zona gravada', async () => {
    await removePeople({ campaignId: 'c', worldId: 'w', worldName: 'W', zoneId: 'z1', net: null, ids: ['pess-condutor'] })
    const z = saved[saved.length - 1]
    const orphans = z.npcs.filter((n) => n.rides && !z.npcs.some((o) => o.id === n.rides))
    expect(orphans).toEqual([])
  })

  it('tirar todas as pessoas geradas: some também a garupa (id pess-) e o animal que o condutor montava vai embora com ele', async () => {
    const n = await removePeople({ campaignId: 'c', worldId: 'w', worldName: 'W', zoneId: 'z1', net: null })
    expect(n).toBe(3)
    expect(saved[saved.length - 1].npcs).toHaveLength(0)
  })

  it('tirar todos os animais não deixa nenhum animal na zona, nem o que um NPC está montando', async () => {
    zone.npcs.push(npc('anim-cavalo-malhado-b', 400) as never)
    await removeAnimals({ campaignId: 'c', worldId: 'w', worldName: 'W', zoneId: 'z1', net: null })
    const z = saved[saved.length - 1]
    const animals = [...z.npcs.filter((n) => n.id.startsWith('anim-')), ...z.npcs.map((n) => n.steed).filter(Boolean)]
    expect(animals).toEqual([])
  })

  it('tirar um cavalo que está livre avisa a sala com "saiu" e grava a zona sem ele', async () => {
    zone.npcs.push(npc('anim-cavalo-malhado-b', 400) as never)
    const n = await removeAnimals({ campaignId: 'c', worldId: 'w', worldName: 'W', zoneId: 'z1', net: null, ids: ['anim-cavalo-malhado-b'] })
    expect(n).toBe(1)
    expect(announced).toEqual([{ kind: 'remove', ids: ['anim-cavalo-malhado-b'] }])
    expect(saved[saved.length - 1].npcs.some((x) => x.id === 'anim-cavalo-malhado-b')).toBe(false)
  })

  it('tirar um id que não existe: 0, sem gravar nem avisar', async () => {
    const n = await removeAnimals({ campaignId: 'c', worldId: 'w', worldName: 'W', zoneId: 'z1', net: null, ids: ['anim-fantasma'] })
    expect(n).toBe(0)
    expect(saved).toHaveLength(0)
    expect(announced).toHaveLength(0)
  })

  it('tirar da zona que não existe: erro claro', async () => {
    const real = zone
    zone = null as never
    await expect(removeAnimals({ campaignId: 'c', worldId: 'w', worldName: 'W', zoneId: 'x', net: null })).rejects.toThrow(/zona/i)
    zone = real
  })
})
