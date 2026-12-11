import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../errors/vtErrors', () => import('./vtErrorsMock'))

import { Harness, state, type Peer } from './harness'
import type { NetSnapshot, NetStore } from '../net/VortableNet'
import { clearErrors } from './vtErrorsMock'

// ────────────────────────────────────────────────────────
// QA: o desenho novo da sala: sala guardada no navegador do mestre (store + época), fantasmas
// (quem cai fica no mapa por um prazo) e limite de pessoas. Cada teste é uma história que o dono contaria.
// ────────────────────────────────────────────────────────

let h: Harness

beforeEach(() => {
  vi.useFakeTimers()
  ;(globalThis as unknown as { window: unknown }).window = globalThis
  vi.stubGlobal('navigator', { onLine: true })
  h = new Harness()
  clearErrors()
})

afterEach(() => {
  h.disposeAll()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

/** O "navegador do mestre": guarda o que a rede pede pra guardar e sobrevive ao recarregar a página. */
function browserStore(initial: NetSnapshot | null = null) {
  let snap: NetSnapshot | null = initial
  const store: NetStore = {
    load: () => (snap ? structuredClone(snap) : null),
    save: (s) => { snap = structuredClone(s) },
    clear: () => { snap = null },
  }
  return { store, get snap() { return snap }, set snap(v: NetSnapshot | null) { snap = v } }
}

const viewOf = (p: Peer) => [...p.view].sort()

/** Mestre com o navegador dele, n jogadores dentro e cada um parado num lugar. */
async function mesa(n: number, epoch = 'sala-A') {
  const b = browserStore()
  const master = h.master('M', { net: { store: b.store, epoch: () => epoch } })
  const players = Array.from({ length: n }, (_, i) => h.player(`P${i + 1}`))
  await h.until(() => players.every((p) => p.net.status === 'online'), 30_000)
  players.forEach((p, i) => p.net.send(state(p.id, 100 + i * 10)))
  await h.wait(8000)
  return { b, master, players }
}

describe('a sala guardada no navegador do mestre', () => {
  it('o mestre guarda a sala sozinho enquanto joga (não só ao sair)', async () => {
    const { b } = await mesa(3)
    expect(b.snap).not.toBeNull()
    expect(b.snap!.epoch).toBe('sala-A')
    expect(Object.keys(b.snap!.known).sort()).toEqual(['M', 'P1', 'P2', 'P3'].filter((id) => id in b.snap!.known))
    expect(Object.keys(b.snap!.known)).toEqual(expect.arrayContaining(['P1', 'P2', 'P3']))
  })

  it('mestre recarrega: quem entra na sala NOVA já vê todo mundo no lugar onde estava, sem esperar ninguém reconectar', async () => {
    const { b, master } = await mesa(3)
    master.net.dispose()
    const m2 = h.master('M', { tag: 'M2', net: { store: b.store, epoch: () => 'sala-A' } })
    // um jogador novo entra enquanto os três ainda estão reconectando
    const late = h.player('P9')
    await h.until(() => late.net.status === 'online', 30_000)
    await h.wait(1000)
    expect(viewOf(late)).toEqual(expect.arrayContaining(['P1', 'P2', 'P3']))
    const seen = late.got.filter((g) => g.t === 'state').map((g) => g.id)
    expect(seen).toEqual(expect.arrayContaining(['P1', 'P2', 'P3']))
    void m2
  })

  it('mestre recarrega e um jogador foi embora de vez enquanto isso: o mapa não guarda o fantasma dele para sempre', async () => {
    const { b, master, players } = await mesa(3)
    const [a, c] = players
    master.net.dispose()
    a.net.dispose() // saiu sem o mestre ver
    const m2 = h.master('M', { tag: 'M2', net: { store: b.store, epoch: () => 'sala-A' } })
    await h.wait(120_000)
    expect(viewOf(c)).not.toContain(a.id)
    expect(m2.view.has(a.id)).toBe(false)
    expect(c.net.status).toBe('online')
  })

  it('a sala de OUTRA sessão (época diferente) não vale: ninguém do guardado aparece pra quem entra', async () => {
    const { b, master, players } = await mesa(3)
    master.net.dispose()
    players.forEach((p) => p.net.dispose())
    const m2 = h.master('M', { tag: 'M2', net: { store: b.store, epoch: () => 'sala-B' } })
    const late = h.player('P9')
    await h.until(() => late.net.status === 'online', 30_000)
    await h.wait(30_000)
    expect(viewOf(late)).toEqual(['M']) // só o mestre; ninguém da sala antiga
    expect([...m2.view]).toEqual(['P9'])
  })

  const LIXOS: [string, unknown][] = [
    ['nulo', null], ['texto', 'texto'], ['número', 42], ['objeto vazio', {}], ['época que não é texto', { epoch: 3 }],
    ['velho demais', { epoch: 'x', at: 1, known: { P1: '{"t":"hello","id":"P1"}' }, zoneSeq: [], envs: [] }],
    ['known que não é objeto', { epoch: 'x', at: Date.now(), known: 'não é objeto', zoneSeq: [], envs: [] }],
    ['states que não é objeto', { epoch: 'x', at: Date.now(), known: {}, states: 7, zoneSeq: [], envs: [] }],
    ['zoneSeq que não é lista', { epoch: 'x', at: Date.now(), known: {}, zoneSeq: 'x', envs: [] }],
    ['envs que não é lista', { epoch: 'x', at: Date.now(), known: {}, zoneSeq: [], envs: 5 }],
    ['envs com lixo dentro', { epoch: 'x', at: Date.now(), known: {}, zoneSeq: [], envs: [null, 1, 'x'] }],
    ['hellos e posições quebrados', { epoch: 'x', at: Date.now(), known: { P1: 123, P2: '{quebrado' }, states: { P1: '{', P2: '{"zone":1}' }, zoneSeq: [[1, 'a'], 'b'], envs: [] }],
  ]
  it.each(LIXOS)('o guardado vem estragado (%s): o mestre abre do mesmo jeito', async (_nome, lixo) => {
    const b = browserStore(lixo as NetSnapshot)
    const m = h.master('M', { net: { store: b.store, epoch: () => 'x' } })
    const p = h.player('P1')
    await h.until(() => p.net.status === 'online', 30_000)
    expect(p.net.issue).toBe(null)
    expect(m.net.connected.length).toBe(1)
  })

  it('um guardado que explode ao ler (armazenamento bloqueado) não derruba o mestre', async () => {
    const store: NetStore = { load: () => { throw new Error('SecurityError') }, save: () => { throw new Error('QuotaExceeded') } }
    const m = h.master('M', { net: { store, epoch: () => 'x' } })
    const p = h.player('P1')
    await h.until(() => p.net.status === 'online', 30_000)
    p.net.send(state('P1', 1))
    await h.wait(20_000)
    expect(p.net.status).toBe('online')
    expect(m.net.connected.length).toBe(1)
  })
})

describe('fantasmas: quem cai continua no mapa por um prazo', () => {
  it('a conta do prazo: some do mapa dos outros só depois dos 25 s (e não antes)', async () => {
    const { master, players } = await mesa(3)
    const [a, b] = players
    void master
    h.world.cut.add(a.tag)
    await h.wait(20_000)
    expect(b.view.has(a.id), 'aos 20 s ainda está lá').toBe(true)
    await h.wait(25_000)
    expect(b.view.has(a.id), 'aos 45 s já saiu').toBe(false)
  })

  it('sair de propósito (fechar a aba) some na hora, sem esperar o prazo', async () => {
    const { players } = await mesa(3)
    const [a, b] = players
    a.net.dispose()
    await h.wait(2000)
    expect(b.view.has(a.id)).toBe(false)
  })

  it('o mestre expulsa: some na hora também', async () => {
    const { master, players } = await mesa(3)
    const [a, b] = players
    master.net.kick(a.id)
    await h.wait(3000)
    expect(b.view.has(a.id)).toBe(false)
    expect(a.net.issue).toBe('kicked')
  })

  it('várias quedas curtas seguidas do mesmo jogador não deixam duas cópias do boneco nem piscam', async () => {
    const { master, players } = await mesa(3)
    const [a, b] = players
    for (let i = 0; i < 5; i++) {
      h.world.cut.add(a.tag)
      await h.wait(14_000)
      h.world.cut.delete(a.tag)
      await h.until(() => a.net.status === 'online' && h.open(master).includes(a.id), 60_000)
      await h.wait(3000)
    }
    expect(b.byeCount.get(a.id) ?? 0).toBe(0)
    expect(viewOf(b).filter((id) => id === a.id)).toHaveLength(1)
  })

  it('o mesmo fantasma na reserva e depois o jogador volta com OUTRA aba (recarregou a página): uma cópia só', async () => {
    const { master, players } = await mesa(3)
    const [a, b] = players
    h.world.cut.add(a.tag)
    a.net.dispose()
    h.world.cut.delete(a.tag)
    const a2 = h.player(a.id, { tag: `${a.id}-nova` })
    await h.until(() => a2.net.status === 'online' && h.open(master).includes(a.id), 60_000)
    await h.wait(30_000)
    expect(viewOf(b).filter((id) => id === a.id)).toHaveLength(1)
    expect(viewOf(a2)).toEqual(expect.arrayContaining(['P2', 'P3']))
  })
})

describe('limite de pessoas na sala', () => {
  it('sala cheia: quem passa do limite espera (sem erro de expulsão) e entra quando abre uma vaga', async () => {
    const master = h.master('M', { net: { maxPeers: 3 } })
    const ps = Array.from({ length: 5 }, (_, i) => h.player(`P${i + 1}`))
    await h.wait(40_000)
    const inside = ps.filter((p) => p.net.status === 'online')
    expect(inside).toHaveLength(3)
    expect(h.open(master)).toHaveLength(3)
    for (const p of ps) expect(p.net.issue, `${p.id} não é expulso por a sala estar cheia`).toBe(null)
    // um dos de dentro sai: um dos de fora entra sozinho
    inside[0].net.dispose()
    await h.until(() => ps.filter((p) => p.net.status === 'online' && p !== inside[0]).length === 3, 90_000)
    expect(h.open(master)).toHaveLength(3)
  })

  it('o limite não conta a mesma pessoa duas vezes: quem recarrega a página com a sala cheia volta pra própria vaga', async () => {
    const master = h.master('M', { net: { maxPeers: 3 } })
    const ps = Array.from({ length: 3 }, (_, i) => h.player(`P${i + 1}`))
    await h.until(() => ps.every((p) => p.net.status === 'online'), 30_000)
    ps[0].net.dispose()
    const again = h.player('P1', { tag: 'P1-nova' })
    await h.until(() => again.net.status === 'online', 60_000)
    expect(h.open(master).sort()).toEqual(['P1', 'P2', 'P3'])
  })

  it('o limite padrão aguenta 32 e o 33º espera', async () => {
    const master = h.master('M')
    const ps = Array.from({ length: 33 }, (_, i) => h.player(`P${i + 1}`))
    await h.wait(120_000)
    expect(ps.filter((p) => p.net.status === 'online')).toHaveLength(32)
    expect(h.open(master)).toHaveLength(32)
  })
})
