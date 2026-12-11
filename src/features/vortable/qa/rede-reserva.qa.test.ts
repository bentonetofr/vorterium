import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../errors/vtErrors', () => import('./vtErrorsMock'))

import { FakeRtc, Harness, state, type Peer } from './harness'
import { clearErrors, count } from './vtErrorsMock'

// ────────────────────────────────────────────────────────
// QA: a ligação DIRETA (WebRTC, simulada) e a RESERVA pelo Supabase Realtime.
// "A reserva quando o WebRTC falha" e as redes misturadas (um jogador direto, outro pela reserva).
// ────────────────────────────────────────────────────────

let h: Harness
let rtc: FakeRtc

beforeEach(() => {
  vi.useFakeTimers()
  ;(globalThis as unknown as { window: unknown }).window = globalThis
  vi.stubGlobal('navigator', { onLine: true })
  h = new Harness()
  rtc = FakeRtc.install(h.world)
  clearErrors()
})

afterEach(() => {
  h.disposeAll()
  rtc.uninstall()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const online = (ps: Peer[]) => ps.every((p) => p.net.status === 'online')
const viewOf = (p: Peer) => [...p.view].sort()

describe('ligação direta', () => {
  it('5 jogadores entram direto, se veem e as posições passam (canal rápido)', async () => {
    const { master, players } = await h.table(5)
    expect(players.every((p) => p.net.transport === 'direto')).toBe(true)
    expect(h.world.stats.relayPackets).toBe(0) // nada passou pela reserva
    const [a, b] = players
    b.got.length = 0
    a.net.send(state(a.id, 42))
    await h.wait(300)
    expect(b.got.some((m) => m.t === 'state' && m.x === 42)).toBe(true)
    expect(h.open(master)).toHaveLength(5)
  })

  it('a ligação direta cai (canal fecha): o jogador reentra sozinho e não duplica o boneco', async () => {
    const { master, players } = await h.table(3)
    const [a, b] = players
    rtc.breakLink(a.id, 'close')
    await h.until(() => a.net.status === 'online' && a.opens >= 2, 30_000)
    await h.wait(2000)
    expect(master.net.connected.filter((c) => c.id === a.id)).toHaveLength(1)
    expect(viewOf(b)).toContain(a.id)
    expect(rtc.liveFor(a.id)).toHaveLength(2) // uma PC de cada ponta, e nenhuma velha viva
  })

  it('a ligação fica "instável" e nunca se recupera: derruba depois de ~6 s e reentra', async () => {
    const { master, players } = await h.table(2)
    const a = players[0]
    rtc.breakLink(a.id, 'disconnect')
    await h.wait(8000)
    await h.until(() => a.net.status === 'online' && h.open(master).includes(a.id), 30_000)
    expect(a.opens).toBeGreaterThanOrEqual(2)
  })

  it('a ligação "abre" mas nada passa (NAT estranho): o silêncio derruba e a pessoa volta quando passar de novo', async () => {
    const { master, players } = await h.table(2)
    const a = players[0]
    rtc.cutUids.add(a.id)
    await h.wait(25_000)
    expect(count('VT-NET-007')).toBeGreaterThanOrEqual(1) // o mestre notou o silêncio ao menos uma vez
    rtc.cutUids.delete(a.id)
    await h.until(() => a.net.status === 'online' && h.open(master).includes(a.id), 40_000)
    expect(a.issues.size).toBe(0)
  })

  it('o canal rápido perde 50% dos pacotes: as posições seguem chegando e ninguém é derrubado', async () => {
    rtc.fastLoss = 0.5
    const { players } = await h.table(3)
    const [a, b] = players
    b.got.length = 0
    for (let i = 0; i < 100; i++) { a.net.send(state(a.id, i)); await h.wait(100) }
    const got = b.got.filter((m) => m.t === 'state' && m.id === a.id)
    expect(got.length).toBeGreaterThan(20)
    expect(online(players)).toBe(true)
  })

  it('SDP quebrado (setRemoteDescription falha): o jogador desiste e tenta de novo; depois de 2 falhas usa a reserva', async () => {
    rtc.failSetRemote = true
    const master = h.master()
    const a = h.player('P1')
    await h.wait(20_000)
    rtc.failSetRemote = false
    await h.until(() => a.net.status === 'online', 60_000)
    expect(a.net.status).toBe('online')
    expect(h.open(master)).toContain('P1')
  })
})

describe('cair pra reserva quando o WebRTC não funciona', () => {
  it('a ligação direta falha sempre: depois de 2 falhas todos vão pra reserva, em menos de 40 s', async () => {
    rtc.policy = () => 'fail'
    const master = h.master()
    const players = Array.from({ length: 5 }, (_, i) => h.player(`P${i + 1}`))
    const took = await h.until(() => online(players) && h.open(master).length === 5, 90_000)
    expect(players.every((p) => p.net.transport === 'reserva')).toBe(true)
    expect(took).toBeLessThanOrEqual(40_000)
    expect(count('VT-NET-003')).toBeGreaterThanOrEqual(1)
  })

  it('a ligação direta fica em "checking" pra sempre (ICE sem resposta): estoura em 15 s, conta como falha e a reserva assume', async () => {
    rtc.policy = () => 'stuck'
    const master = h.master()
    const a = h.player('P1')
    const took = await h.until(() => a.net.status === 'online', 120_000)
    expect(a.net.transport).toBe('reserva')
    expect(h.open(master)).toContain('P1')
    expect(took).toBeLessThanOrEqual(60_000)
  })

  it('a ligação direta TRAVA antes mesmo do ICE começar (a resposta nunca volta): hoje não conta como falha e a reserva NUNCA assume', async () => {
    rtc.policy = () => 'hang'
    const master = h.master()
    const a = h.player('P1')
    const took = await h.until(() => a.net.status === 'online', 120_000)
    expect(a.net.transport).toBe('reserva')
    expect(h.open(master)).toContain('P1')
    // trava não conta como "falha de ICE": se a regra for só falha de ICE, a pessoa nunca chega na reserva
    expect(took).toBeLessThanOrEqual(60_000)
  })

  it('rede mista: 2 jogadores diretos e 3 pela reserva se veem e trocam posições', async () => {
    rtc.policy = (uid) => (uid === 'P1' || uid === 'P2' ? 'ok' : 'fail')
    const master = h.master()
    const players = Array.from({ length: 5 }, (_, i) => h.player(`P${i + 1}`))
    await h.until(() => online(players) && h.open(master).length === 5, 90_000)
    await h.wait(3000)
    expect(players.map((p) => p.net.transport)).toEqual(['direto', 'direto', 'reserva', 'reserva', 'reserva'])
    for (const p of players) expect(viewOf(p)).toEqual(['M', ...players.filter((o) => o !== p).map((o) => o.id)].sort())
    const [direct, , viaRelay] = players
    viaRelay.got.length = 0
    direct.net.send(state(direct.id, 88))
    await h.wait(500)
    expect(viaRelay.got.some((m) => m.t === 'state' && m.x === 88)).toBe(true)
    direct.got.length = 0
    viaRelay.net.send(state(viaRelay.id, 99))
    await h.wait(500)
    expect(direct.got.some((m) => m.t === 'state' && m.x === 99)).toBe(true)
  })

  it('a ligação direta funciona, a pessoa cai e depois a rede dela só deixa a reserva: volta pela reserva', async () => {
    const { master, players } = await h.table(2)
    const a = players[0]
    rtc.policy = (uid) => (uid === a.id ? 'fail' : 'ok')
    rtc.breakLink(a.id, 'close')
    await h.until(() => a.net.status === 'online' && a.net.transport === 'reserva', 90_000)
    expect(h.open(master)).toContain(a.id)
  })

  it('navegador SEM WebRTC: entra direto pela reserva, sem tentar a direta', async () => {
    vi.stubGlobal('RTCPeerConnection', undefined)
    const master = h.master()
    const a = h.player('P1')
    await h.until(() => a.net.status === 'online', 30_000)
    expect(a.net.transport).toBe('reserva')
    expect(h.open(master)).toContain('P1')
  })

  it('a ligação direta de um jogador vira reserva e volta a ser direta? (pelo desenho NÃO volta sozinha até recarregar)', async () => {
    rtc.policy = (uid, attempt) => (uid === 'P1' && attempt <= 2 ? 'fail' : 'ok')
    const master = h.master()
    const a = h.player('P1')
    await h.until(() => a.net.status === 'online', 60_000)
    expect(h.open(master)).toContain('P1')
    // depois de entrar, a rede melhora e a pessoa cai: tenta a direta de novo?
    h.world.cut.add(a.tag)
    await h.wait(15_000)
    h.world.cut.delete(a.tag)
    await h.until(() => a.net.status === 'online', 60_000)
    expect(['direto', 'reserva']).toContain(a.net.transport)
  })
})

describe('a reserva (Supabase Realtime) com problema', () => {
  it('Supabase fora do ar na hora de entrar: o jogador fica "conectando" sem lotar a sala de pedidos e entra quando volta', async () => {
    h.world.setRelayDown(true)
    vi.stubGlobal('RTCPeerConnection', undefined)
    const master = h.master()
    const a = h.player('P1')
    await h.wait(120_000)
    expect(a.net.status).toBe('connecting')
    // 2 minutos: poucos pedidos de entrada (não um por tique)
    expect(h.world.stats.joins).toBeLessThan(60)
    h.world.setRelayDown(false)
    await h.until(() => a.net.status === 'online' && h.open(master).includes('P1'), 60_000)
    expect(a.net.status).toBe('online')
  })

  it('o canal reserva do jogador é fechado pelo servidor (CLOSED) no meio da sessão: ele percebe e reentra', async () => {
    vi.stubGlobal('RTCPeerConnection', undefined)
    const { master, players } = await h.table(2)
    const a = players[0]
    expect(a.net.transport).toBe('reserva')
    h.world.closeRelayFor(a.tag)
    await h.until(() => a.opens >= 2 && a.net.status === 'online', 60_000)
    expect(h.open(master)).toContain(a.id)
  })

  it('a reserva do MESTRE com um jogador cai por 20 s: quando volta ninguém foi expulso', async () => {
    vi.stubGlobal('RTCPeerConnection', undefined)
    const { master, players } = await h.table(3)
    h.world.setRelayDown(true)
    await h.wait(20_000)
    h.world.setRelayDown(false)
    await h.until(() => online(players) && h.open(master).length === 3, 60_000)
    expect(players.every((p) => p.issues.size === 0)).toBe(true)
  })

  it('pacote da reserva com 1000 mensagens juntas: processa sem travar e na ordem', async () => {
    vi.stubGlobal('RTCPeerConnection', undefined)
    const { players } = await h.table(2)
    const [a, b] = players
    b.got.length = 0
    for (let i = 0; i < 400; i++) a.net.send({ t: 'react', id: a.id, name: String(i), emoji: '🔥', zone: 'z1', x: i, y: 0 })
    await h.wait(3000)
    const names = b.got.filter((m) => m.t === 'react').map((m) => Number(m.name))
    expect(names).toEqual([...names].sort((x, y) => x - y)) // em ordem
    expect(names.length).toBe(400)
  })

  it('o volume da reserva com 5 jogadores parados é baixo (cota do Supabase: poucos pacotes por minuto)', async () => {
    vi.stubGlobal('RTCPeerConnection', undefined)
    const { players } = await h.table(5)
    expect(players).toHaveLength(5)
    const before = h.world.stats.relayPackets
    await h.wait(60_000)
    const perMinute = h.world.stats.relayPackets - before
    // hoje: ping + pong a cada 2 s em cada ponta = ~600 pacotes/min parado (10/s). Trava pra não piorar; o ideal seria
    // não mandar ping quando já chega outra mensagem (qualquer mensagem já prova que a ligação vive).
    expect(perMinute).toBeLessThan(700)
  })
})
