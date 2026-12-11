import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../errors/vtErrors', () => import('./vtErrorsMock'))

import { FakeRtc, Harness, hello, ofType, state, type Peer } from './harness'
import { clearErrors, codes, count } from './vtErrorsMock'

// ────────────────────────────────────────────────────────
// QA: o MESTRE sai, recarrega, some, aparece em duas abas. A regra do dono do site:
//   "se o mestre recarrega a página, TODOS os jogadores saem — isso não pode acontecer".
// Aqui, na camada da rede (VortableNet): ninguém pode receber um "motivo" de parada
// (expulso / outra aba / versão / dormente), e a sala tem que voltar sozinha.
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

const viewOf = (p: Peer) => [...p.view].sort()
const online = (players: Peer[]) => players.every((p) => p.net.status === 'online')
const noIssue = (players: Peer[]) => players.every((p) => p.issues.size === 0 && p.net.issue === null)

describe('mestre recarrega a página (reserva)', () => {
  it('com 5 jogadores: ninguém é expulso e todo mundo volta sozinho', async () => {
    const { master, players } = await h.table(5)
    expect(online(players)).toBe(true)
    const newMaster = h.reloadMaster(master)
    const took = await h.until(() => online(players) && h.open(newMaster).length === 5, 60_000)
    expect(noIssue(players)).toBe(true)
    expect(h.open(newMaster)).toEqual(['P1', 'P2', 'P3', 'P4', 'P5'])
    // tempo de recuperação: 12 s de silêncio + o pedido de entrada; passar de 30 s é sessão perdida pro jogador
    expect(took).toBeLessThanOrEqual(30_000)
  })

  it('depois de voltar, cada jogador vê os outros 4 e o mestre (e ninguém a mais)', async () => {
    const { master, players } = await h.table(5)
    const newMaster = h.reloadMaster(master)
    await h.until(() => online(players) && h.open(newMaster).length === 5, 60_000)
    await h.wait(8000) // dá tempo da lista de quem está no mapa (roster) corrigir tudo
    for (const p of players) {
      expect(viewOf(p)).toEqual(['M', ...players.filter((o) => o !== p).map((o) => o.id)].sort())
    }
    expect(viewOf(newMaster)).toEqual(['P1', 'P2', 'P3', 'P4', 'P5']) // o mestre não recebe o próprio hello
  })

  it('o jogador reanuncia o boneco (onOpen again) e as posições voltam a circular entre eles', async () => {
    const { master, players } = await h.table(3)
    const newMaster = h.reloadMaster(master)
    await h.until(() => online(players) && h.open(newMaster).length === 3, 60_000)
    await h.wait(3000)
    const [p1, p2] = players
    p2.got.length = 0
    p1.net.send(state('P1', 321))
    await h.wait(800)
    expect(p2.got.some((m) => m.t === 'state' && m.id === 'P1' && m.x === 321)).toBe(true)
    // o mestre também vê a posição
    expect(newMaster.got.some((m) => m.t === 'state' && m.id === 'P1' && m.x === 321)).toBe(true)
  })

  it('recarregar 3 vezes seguidas, rápido: continua tudo de pé (sem boneco duplicado, sem conexão a mais)', async () => {
    const { master, players } = await h.table(5)
    let m = master
    for (let i = 0; i < 3; i++) {
      m = h.reloadMaster(m)
      await h.wait(1500)
    }
    await h.until(() => online(players) && h.open(m).length === 5, 90_000)
    expect(noIssue(players)).toBe(true)
    expect(h.open(m)).toEqual(['P1', 'P2', 'P3', 'P4', 'P5'])
    expect(m.net.connected).toHaveLength(5) // nenhuma ligação "abrindo" sobrando
    // cada jogador tem UM canal de reserva com o mestre (nada de canais velhos vazando)
    for (const p of players) expect(h.world.topicSize(`vt:${p.id}`)).toBe(2)
  })

  it('o mestre some 10 minutos: os jogadores seguem tentando, sem motivo de parada, e voltam quando ele volta', async () => {
    const { master, players } = await h.table(5)
    master.net.dispose()
    h.world.stats.joins = 0
    await h.wait(10 * 60_000)
    expect(players.every((p) => p.net.status === 'connecting')).toBe(true)
    expect(noIssue(players)).toBe(true)
    // ninguém some do mapa dos outros só porque o mestre sumiu
    for (const p of players) expect(p.byeCount.size).toBe(0)
    const back = h.master('M')
    await h.until(() => online(players) && h.open(back).length === 5, 60_000)
    expect(noIssue(players)).toBe(true)
  })

  it('o mestre fora por 10 minutos NÃO gera uma enxurrada de pedidos de entrada (cota do Supabase)', async () => {
    const { master, players } = await h.table(5)
    master.net.dispose()
    h.world.stats.joins = 0
    h.world.stats.signals = 0
    await h.wait(10 * 60_000)
    // 5 jogadores × 10 min a cada ~3,75 s ≈ 800 pedidos hoje. Uma espera crescente (backoff) ficaria bem abaixo de 300.
    expect(players.length).toBe(5)
    expect(h.world.stats.joins).toBeLessThan(300)
  })

  it('o mestre é derrubado SEM avisar (internet cai), jogadores e mestre se reencontram quando a rede volta', async () => {
    const { master, players } = await h.table(5)
    h.world.cut.add('M')
    await h.wait(40_000)
    expect(master.net.connected.filter((c) => c.connected)).toHaveLength(0) // o mestre achou que todos caíram
    expect(noIssue(players)).toBe(true)
    h.world.cut.delete('M')
    await h.until(() => online(players) && h.open(master).length === 5, 60_000)
    expect(noIssue(players)).toBe(true)
    expect(master.issues.size).toBe(0)
  })

  it('o mestre recarrega enquanto um jogador está sem internet: o jogador volta quando a rede volta', async () => {
    const { master, players } = await h.table(5)
    h.world.cut.add('P3')
    const m2 = h.reloadMaster(master)
    await h.wait(30_000)
    expect(h.open(m2)).not.toContain('P3')
    h.world.cut.delete('P3')
    await h.until(() => online(players) && h.open(m2).length === 5, 60_000)
    expect(noIssue(players)).toBe(true)
  })

  it('o mestre manda zona salva depois de recarregar: quem estava nela é mandado recarregar; quem estava em outra, não', async () => {
    const { master, players } = await h.table(2)
    const [a, b] = players
    h.zone = 'z1'
    const m2 = h.reloadMaster(master)
    await h.until(() => online(players) && h.open(m2).length === 2, 60_000)
    await h.wait(1000)
    // o mestre novo é outra "época": quem está na zona aberta recarrega uma vez
    expect(a.got.filter((m) => m.t === 'zone' && m.id === 'z1').length).toBeGreaterThanOrEqual(1)
    expect(b.got.filter((m) => m.t === 'zone' && m.id === 'z1').length).toBeGreaterThanOrEqual(1)
    expect(codes()).toContain('VT-SYNC-005')
  })

  it('hora/tempo do mestre sobrevivem ao recarregar e chegam a todos', async () => {
    const store: unknown[] = []
    const envStore = { load: () => [...store], save: (list: unknown[]) => { store.length = 0; store.push(...list) } }
    const master = h.master('M', { envStore })
    const players = ['P1', 'P2'].map((id) => h.player(id))
    await h.until(() => online(players), 30_000)
    master.net.send({ t: 'env', zone: '*', hour: 23, weather: 'rain', wind: null })
    await h.wait(500)
    const m2 = h.reloadMaster(master, { envStore })
    await h.until(() => online(players) && h.open(m2).length === 2, 60_000)
    await h.wait(1000)
    for (const p of players) {
      const envs = ofType(p, 'env') as { hour: number }[]
      expect(envs[envs.length - 1].hour).toBe(23)
    }
    expect(m2.net.envList()).toHaveLength(1)
  })

  it('jogador cai e o mestre recarrega ao mesmo tempo: sem boneco fantasma no fim', async () => {
    const { master, players } = await h.table(5)
    const p5 = players[4]
    p5.net.dispose() // saiu de vez
    const m2 = h.reloadMaster(master)
    const rest = players.slice(0, 4)
    await h.until(() => online(rest) && h.open(m2).length === 4, 60_000)
    await h.wait(10_000) // o roster do mestre novo tira quem não está mais
    for (const p of rest) expect(viewOf(p)).toEqual(['M', 'P1', 'P2', 'P3', 'P4'].filter((x) => x !== p.id).sort())
  })
})

describe('mestre recarrega (ligação direta WebRTC)', () => {
  it('com 5 jogadores pela ligação direta: o canal fecha com a página e todos voltam em poucos segundos', async () => {
    FakeRtc.install(h.world)
    const { master, players } = await h.table(5)
    expect(players.every((p) => p.net.transport === 'direto')).toBe(true)
    const m2 = h.reloadMaster(master)
    const took = await h.until(() => online(players) && h.open(m2).length === 5, 60_000)
    expect(noIssue(players)).toBe(true)
    expect(took).toBeLessThanOrEqual(15_000)
    expect(players.every((p) => p.net.transport === 'direto')).toBe(true)
  })

  it('o mestre cai e volta com a rede nova: se a direta falha 2 vezes, passa pra reserva e todos continuam', async () => {
    const rtc = FakeRtc.install(h.world)
    const { master, players } = await h.table(3)
    rtc.policy = () => 'fail' // a rede do mestre novo não deixa a ligação direta
    const m2 = h.reloadMaster(master)
    const took = await h.until(() => online(players) && h.open(m2).length === 3, 90_000)
    expect(noIssue(players)).toBe(true)
    expect(players.every((p) => p.net.transport === 'reserva')).toBe(true)
    expect(took).toBeLessThanOrEqual(60_000)
  })
})

describe('duas abas de mestre', () => {
  it('a aba nova assume; a antiga fica dormente e os jogadores passam pra nova', async () => {
    const { master, players } = await h.table(5)
    const m2 = h.makeNet('M', true, { tag: 'M-aba2' })
    m2.net.send(hello('M'))
    await h.until(() => online(players) && h.open(m2).length === 5, 60_000)
    expect(master.net.issue).toBe('dormant')
    expect(noIssue(players)).toBe(true)
    expect(h.open(m2)).toEqual(['P1', 'P2', 'P3', 'P4', 'P5'])
    expect(count('VT-SALA-008')).toBeGreaterThanOrEqual(1)
  })

  it('a aba nova do mestre FECHA: a antiga acorda e reassume (senão a sala fica sem mestre pra sempre)', async () => {
    const { master, players } = await h.table(5)
    const m2 = h.makeNet('M', true, { tag: 'M-aba2' })
    await h.until(() => master.net.issue === 'dormant', 10_000)
    expect(master.net.issue).toBe('dormant')
    m2.net.dispose() // o mestre fechou a aba extra
    await h.wait(120_000)
    // esperado: a aba antiga volta a comandar e os 5 reentram
    expect(master.net.issue).toBe(null)
    expect(online(players)).toBe(true)
    expect(h.open(master)).toEqual(['P1', 'P2', 'P3', 'P4', 'P5'])
  })

  it('o mestre recarrega a aba (a velha morre ao mesmo tempo em que a nova nasce): nenhuma das duas fica dormente', async () => {
    const { master, players } = await h.table(5)
    // ordem real do navegador: a página nova já começa a sinalizar antes de a velha receber o pagehide
    const m2 = h.makeNet('M', true, { tag: 'M-nova' })
    m2.net.send(hello('M'))
    await h.wait(500)
    master.net.dispose()
    await h.until(() => online(players) && h.open(m2).length === 5, 60_000)
    expect(m2.net.issue).toBe(null)
    expect(noIssue(players)).toBe(true)
  })

  it('o mestre abre a mesma campanha em 3 abas: só UMA comanda no fim', async () => {
    const { players } = await h.table(3)
    const m2 = h.makeNet('M', true, { tag: 'M2' })
    await h.wait(200)
    const m3 = h.makeNet('M', true, { tag: 'M3' })
    await h.wait(60_000)
    const owners = [m2, m3, h.peers.find((p) => p.isMaster && p.tag === 'M')!].filter((p) => p.net.issue === null)
    expect(owners).toHaveLength(1)
    await h.until(() => online(players) && h.open(owners[0]).length === 3, 60_000)
    expect(online(players)).toBe(true)
  })
})

describe('mestre: higiene de recursos', () => {
  it('depois que todos saem não sobra timer, canal de reserva nem ligação', async () => {
    const { master, players } = await h.table(5)
    master.net.send({ t: 'zone', id: 'z1' })
    for (const p of players) p.net.dispose()
    await h.wait(2000)
    master.net.dispose()
    await h.wait(60_000)
    expect(vi.getTimerCount()).toBe(0)
    expect(h.world.openTopics()).toEqual([])
  })

  it('mestre que recebe um "join" de uma versão antiga avisa só UMA vez a cada 5 minutos', async () => {
    const m = h.master()
    for (let i = 0; i < 50; i++) {
      h.world.injectSignal({ kind: 'join', from: 'Velho', sid: 'x', at: 1, v: 1, via: 'rtc' })
      await h.wait(50)
    }
    expect(count('VT-SYNC-004')).toBe(1)
    expect(m.net.connected).toHaveLength(0)
  })

  it('uma aba de mestre dormente não repassa nada mesmo se mandarem mensagens', async () => {
    const { master } = await h.table(2)
    const m2 = h.makeNet('M', true, { tag: 'M-aba2' })
    await h.until(() => master.net.issue === 'dormant', 10_000)
    const before = h.world.stats.relayMsgs
    master.net.send(state('M', 5))
    master.net.send({ t: 'zone', id: 'z1' })
    await h.wait(500)
    expect(h.world.stats.relayMsgs - before).toBeLessThan(50) // só o que a aba nova mandar
    expect(m2.net.issue).toBe(null)
  })
})
