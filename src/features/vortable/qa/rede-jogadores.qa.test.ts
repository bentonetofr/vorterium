import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../errors/vtErrors', () => import('./vtErrorsMock'))

import { FakeRtc, Harness, hello, ofType, state, type Peer } from './harness'
import { clearErrors, count } from './vtErrorsMock'

// ────────────────────────────────────────────────────────
// QA: o JOGADOR cai, volta, recarrega a página, abre em duas abas, entra no meio da sessão, é expulso...
// Regra: nunca duplicar o boneco, nunca deixar fantasma, e a sala não depende de quem entra ou sai.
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
const online = (ps: Peer[]) => ps.every((p) => p.net.status === 'online')

describe('jogador cai e volta', () => {
  it('cai 10 vezes seguidas: nunca duplica a ligação nem o boneco, e termina consistente', async () => {
    const { master, players } = await h.table(4)
    const flaky = players[1]
    for (let i = 0; i < 10; i++) {
      h.world.cut.add(flaky.tag)
      await h.wait(13_000) // mestre tira por silêncio; jogador percebe a queda
      h.world.cut.delete(flaky.tag)
      await h.until(() => flaky.net.status === 'online' && h.open(master).includes(flaky.id), 40_000)
      expect(master.net.connected.filter((c) => c.id === flaky.id)).toHaveLength(1)
    }
    await h.wait(8000)
    expect(h.open(master)).toEqual(['P1', 'P2', 'P3', 'P4'])
    for (const p of players) expect(viewOf(p)).toEqual(['M', ...players.filter((o) => o !== p).map((o) => o.id)].sort())
    // o canal da reserva do jogador instável não vazou: mestre + jogador, só
    expect(h.world.topicSize(`vt:${flaky.id}`)).toBe(2)
    expect(flaky.net.issue).toBe(null)
  })

  it('queda curta (15 s, dentro do prazo do fantasma): o boneco fica no mapa dos outros, sem "bye", sem piscar e sem duplicar', async () => {
    const { master, players } = await h.table(3)
    const [a, b] = players
    const before = b.helloCount.get(a.id) ?? 0
    h.world.cut.add(a.tag)
    await h.wait(15_000)
    expect(b.view.has(a.id)).toBe(true) // continua parado no lugar dele enquanto reconecta
    h.world.cut.delete(a.tag)
    await h.until(() => a.net.status === 'online' && h.open(master).includes(a.id), 40_000)
    await h.wait(2000)
    expect(b.byeCount.get(a.id) ?? 0).toBe(0)
    expect((b.helloCount.get(a.id) ?? 0) - before).toBeLessThanOrEqual(1) // reanunciar o mesmo boneco não o duplica
    expect(viewOf(b).filter((id) => id === a.id)).toHaveLength(1)
  })

  it('queda longa (40 s, passou do prazo do fantasma): os outros recebem exatamente um "bye" e, ao voltar, um "hello"', async () => {
    const { master, players } = await h.table(3)
    const [a, b] = players
    const before = b.helloCount.get(a.id) ?? 0
    h.world.cut.add(a.tag)
    await h.wait(40_000)
    expect(b.byeCount.get(a.id)).toBe(1)
    expect(b.view.has(a.id)).toBe(false)
    h.world.cut.delete(a.tag)
    await h.until(() => a.net.status === 'online' && h.open(master).includes(a.id), 40_000)
    await h.wait(2000)
    expect(b.byeCount.get(a.id)).toBe(1)
    expect((b.helloCount.get(a.id) ?? 0) - before).toBe(1)
    expect(b.view.has(a.id)).toBe(true)
  })

  it('a posição de quem voltou volta a chegar aos outros', async () => {
    const { master, players } = await h.table(3)
    const [a, b] = players
    h.world.cut.add(a.tag)
    await h.wait(13_000)
    h.world.cut.delete(a.tag)
    await h.until(() => a.net.status === 'online' && h.open(master).includes(a.id), 40_000)
    await h.wait(1500)
    b.got.length = 0
    a.net.send(state(a.id, 777))
    await h.wait(700)
    expect(b.got.some((m) => m.t === 'state' && m.id === a.id && m.x === 777)).toBe(true)
  })

  it('cortado por 1 minuto inteiro e reconectado: volta sem pedir nada ao jogador (sem issue)', async () => {
    const { master, players } = await h.table(3)
    const a = players[0]
    h.world.cut.add(a.tag)
    await h.wait(60_000)
    expect(a.net.status).toBe('connecting')
    h.world.cut.delete(a.tag)
    await h.until(() => a.net.status === 'online' && h.open(master).includes(a.id), 40_000)
    expect(a.issues.size).toBe(0)
  })
})

describe('jogador recarrega a página', () => {
  it('a página nova entra com a mesma conta: o boneco antigo sai e só existe um', async () => {
    const { master, players } = await h.table(3)
    const [a, b] = players
    a.net.dispose() // pagehide
    const fresh = h.player(a.id, { tag: `${a.tag}-nova` })
    await h.until(() => fresh.net.status === 'online' && h.open(master).includes(a.id), 40_000)
    await h.wait(1500)
    expect(master.net.connected.filter((c) => c.id === a.id)).toHaveLength(1)
    expect(viewOf(b)).toContain(a.id)
    expect(fresh.issues.size).toBe(0)
  })

  it('a página nova chega ANTES do "leave" da velha (atraso na sala): a nova continua e a velha não derruba ninguém', async () => {
    const { master, players } = await h.table(3)
    const [a, b] = players
    h.world.latency = 3000
    const fresh = h.player(a.id, { tag: `${a.tag}-nova` })
    a.net.dispose() // o leave (sid velho) sai agora, mas chega junto do join novo
    await h.until(() => fresh.net.status === 'online' && h.open(master).includes(a.id), 60_000)
    h.world.latency = 0
    await h.wait(10_000)
    expect(fresh.net.status).toBe('online')
    expect(master.net.connected.filter((c) => c.id === a.id && c.connected)).toHaveLength(1)
    expect(viewOf(b)).toContain(a.id)
  })

  it('o mestre vê o mesmo jogador só uma vez mesmo com 5 páginas novas em sequência', async () => {
    const { master } = await h.table(2)
    let cur = h.peers.find((p) => p.id === 'P1')!
    for (let i = 0; i < 5; i++) {
      cur.net.dispose()
      cur = h.player('P1', { tag: `P1-${i}` })
      await h.wait(1200)
    }
    await h.until(() => cur.net.status === 'online' && h.open(master).includes('P1'), 40_000)
    expect(master.net.connected.filter((c) => c.id === 'P1')).toHaveLength(1)
    expect(h.world.topicSize('vt:P1')).toBe(2)
  })
})

describe('mesma conta em várias abas', () => {
  it('3 abas: só a mais nova fica; as outras ficam "replaced" e não brigam depois', async () => {
    const { master } = await h.table(1)
    await h.wait(500)
    const t2 = h.player('P1', { tag: 'P1-t2' })
    await h.wait(5000)
    const t3 = h.player('P1', { tag: 'P1-t3' })
    await h.wait(8000)
    expect(t3.net.status).toBe('online')
    expect(h.peers.find((p) => p.tag === 'P1')!.net.issue).toBe('replaced')
    expect(t2.net.issue).toBe('replaced')
    const joinsBefore = h.world.stats.joins
    await h.wait(60_000)
    // as abas "replaced" não ficam pedindo entrada o tempo todo
    expect(h.world.stats.joins - joinsBefore).toBeLessThan(5)
    expect(h.open(master)).toEqual(['P1'])
  })

  it('a aba nova FECHA: a antiga fica parada em "replaced" (pelo desenho, só volta por "Usar aqui"); e o mestre tira o boneco', async () => {
    const { master } = await h.table(2)
    const old = h.peers.find((p) => p.id === 'P1')!
    const t2 = h.player('P1', { tag: 'P1-t2' })
    await h.until(() => t2.net.status === 'online', 20_000)
    t2.net.dispose()
    await h.wait(30_000)
    expect(old.net.issue).toBe('replaced')
    expect(h.open(master)).not.toContain('P1')
    // "Usar aqui" funciona
    old.net.retry()
    await h.until(() => old.net.status === 'online', 20_000)
    expect(h.open(master)).toContain('P1')
  })
})

describe('entrada no meio da sessão', () => {
  it('quem chega depois vê todos os bonecos já anunciados (incluindo o do mestre) e a hora do mundo', async () => {
    const { master, players } = await h.table(4)
    master.net.send({ t: 'env', zone: '*', hour: 5, weather: 'fog', wind: null })
    const late = h.player('P9')
    await h.until(() => late.net.status === 'online', 20_000)
    await h.wait(2000)
    expect(viewOf(late)).toEqual(['M', ...players.map((p) => p.id)].sort())
    expect(ofType(late, 'env')).toHaveLength(1)
    // e os que já estavam passam a ver o novo
    for (const p of players) expect(viewOf(p)).toContain('P9')
  })

  it('12 jogadores ao mesmo tempo (acima de 6): todos entram e se veem (não há trava de lotação)', async () => {
    const master = h.master()
    const ps = Array.from({ length: 12 }, (_, i) => h.player(`P${i + 1}`))
    await h.until(() => online(ps), 60_000)
    await h.wait(3000)
    expect(h.open(master)).toHaveLength(12)
    for (const p of ps) expect(viewOf(p)).toHaveLength(12) // 11 outros + o mestre
  })

  it('entram 6 de uma vez com atraso e perda de pacotes na sala (jitter de 1,5 s): todos entram', async () => {
    h.world.latency = 100
    h.world.jitter = 1500
    const master = h.master()
    const ps = Array.from({ length: 6 }, (_, i) => h.player(`P${i + 1}`))
    await h.until(() => online(ps) && h.open(master).length === 6, 90_000)
    expect(online(ps)).toBe(true)
    expect(ps.every((p) => p.issues.size === 0)).toBe(true)
  })

  it('o jogador entra ANTES de o mestre abrir a sala: segue procurando e entra quando o mestre aparece', async () => {
    const ps = ['P1', 'P2'].map((id) => h.player(id))
    await h.wait(30_000)
    expect(ps.every((p) => p.net.status === 'connecting' && p.net.issue === null)).toBe(true)
    const master = h.master()
    await h.until(() => online(ps) && h.open(master).length === 2, 30_000)
    expect(online(ps)).toBe(true)
  })

  it('alterna "mestre ao vivo" liga/desliga 20 vezes: termina online, sem canal vazando', async () => {
    const { master, players } = await h.table(2)
    const a = players[0]
    for (let i = 0; i < 20; i++) {
      a.net.setLive(false)
      await h.wait(200)
      a.net.setLive(true)
      await h.wait(300)
    }
    await h.until(() => a.net.status === 'online' && h.open(master).includes(a.id), 30_000)
    expect(h.world.topicSize(`vt:${a.id}`)).toBe(2)
    expect(master.net.connected.filter((c) => c.id === a.id)).toHaveLength(1)
  })
})

describe('expulsão e papéis', () => {
  it('expulso: não volta sozinho, mesmo com o mestre recarregando; "retry" volta', async () => {
    const { master, players } = await h.table(3)
    const [a] = players
    master.net.kick(a.id)
    await h.wait(2000)
    expect(a.net.issue).toBe('kicked')
    const m2 = h.reloadMaster(master)
    await h.wait(60_000)
    expect(a.net.issue).toBe('kicked')
    expect(h.open(m2)).not.toContain(a.id)
    a.net.retry()
    await h.until(() => a.net.status === 'online', 30_000)
    expect(h.open(m2)).toContain(a.id)
  })

  it('o papel (jogando/assistindo) chega ao mestre e sobrevive a uma queda do jogador', async () => {
    const { master, players } = await h.table(2)
    const a = players[0]
    a.net.setRole('spectator')
    await h.wait(500)
    expect(master.net.connected.find((c) => c.id === a.id)?.role).toBe('spectator')
    h.world.cut.add(a.tag)
    await h.wait(13_000)
    h.world.cut.delete(a.tag)
    await h.until(() => a.net.status === 'online' && h.open(master).includes(a.id), 40_000)
    await h.wait(500)
    expect(master.net.connected.find((c) => c.id === a.id)?.role).toBe('spectator')
  })

  it('o papel também sobrevive ao mestre recarregar', async () => {
    const { master, players } = await h.table(2)
    const a = players[0]
    a.net.setRole('spectator')
    await h.wait(500)
    const m2 = h.reloadMaster(master)
    await h.until(() => online(players) && h.open(m2).length === 2, 60_000)
    await h.wait(500)
    expect(m2.net.connected.find((c) => c.id === a.id)?.role).toBe('spectator')
  })
})

describe('passagem de zona (portas)', () => {
  const info = { from: 'z1', fromName: 'Vila', to: 'z2', toName: 'Mata', via: 'Porteira' }

  it('o mestre recarrega com um pedido de passagem pendente: o jogador recebe "lost" logo (não espera 90 s) e pode pedir de novo', async () => {
    const { master, players } = await h.table(2)
    const a = players[0]
    const asked = a.net.askDoor(info)
    await h.wait(300)
    master.net.dispose()
    let settled: string | null = null
    void asked.then((r) => { settled = r })
    await h.wait(20_000)
    expect(settled).toBe('lost')
    const m2 = h.master('M')
    m2.net.onDoor = (r) => m2.net.answerDoor(r.peerId, r.id, true)
    await h.until(() => a.net.status === 'online' && h.open(m2).includes(a.id), 40_000)
    await expect(a.net.askDoor(info)).resolves.toBe('ok')
  })

  it('o jogador sai com pedido pendente: o mestre fica sabendo que o pedido acabou', async () => {
    const { master, players } = await h.table(2)
    const gone: string[] = []
    master.net.onDoor = () => {}
    master.net.onDoorGone = (peer) => { gone.push(peer) }
    const a = players[0]
    void a.net.askDoor(info)
    await h.wait(300)
    a.net.dispose()
    await h.wait(1000)
    expect(gone).toContain(a.id)
  })

  it('resposta atrasada (de pedido já cancelado por timeout) não explode nem confunde o pedido seguinte', async () => {
    const { master, players } = await h.table(2)
    const a = players[0]
    const answers: { peerId: string; id: string }[] = []
    master.net.onDoor = (r) => { answers.push({ peerId: r.peerId, id: r.id }) }
    const first = a.net.askDoor(info)
    await h.wait(91_000)
    await expect(first).resolves.toBe('timeout')
    // o mestre responde tarde ao primeiro pedido e o jogador faz um segundo
    master.net.answerDoor(answers[0].peerId, answers[0].id, true)
    const second = a.net.askDoor(info)
    await h.wait(500)
    master.net.answerDoor(answers[1].peerId, answers[1].id, false)
    await expect(second).resolves.toBe('no')
  })

  it('50 pedidos de passagem de uma vez: o mestre recebe todos e cada um resolve certo', async () => {
    const { master, players } = await h.table(2)
    master.net.onDoor = (r) => master.net.answerDoor(r.peerId, r.id, r.toName === 'ok')
    const a = players[0]
    const results = await Promise.all(Array.from({ length: 50 }, (_, i) => {
      const p = a.net.askDoor({ ...info, toName: i % 2 ? 'ok' : 'não' })
      return h.wait(10).then(() => p)
    }))
    expect(results.filter((r) => r === 'ok')).toHaveLength(25)
    expect(results.filter((r) => r === 'no')).toHaveLength(25)
  })
})

describe('jogador: estado coerente', () => {
  it('"retry" (Usar aqui / tentar de novo) com a ligação JÁ aberta não deixa o status preso em "conectando"', async () => {
    const { master, players } = await h.table(2)
    const a = players[0]
    expect(a.net.status).toBe('online')
    a.net.retry()
    await h.wait(30_000)
    expect(a.net.status).toBe('online')
    expect(h.open(master)).toContain(a.id)
  })

  it('"setLive(true)" repetido com a ligação aberta (o estado do mestre pisca) não muda o status', async () => {
    const { players } = await h.table(2)
    const a = players[0]
    a.net.setLive(true)
    a.net.setLive(true)
    await h.wait(10_000)
    expect(a.net.status).toBe('online')
  })
})

describe('jogador: higiene de recursos', () => {
  it('mandar mensagem depois do dispose não lança nem manda nada', async () => {
    const { players } = await h.table(2)
    const a = players[0]
    a.net.dispose()
    const before = h.world.packets.filter((x) => x.tag === a.tag).length
    expect(() => { a.net.send(state(a.id)); a.net.send({ t: 'who' }); a.net.setRole('spectator'); a.net.retry() }).not.toThrow()
    await h.wait(5000)
    expect(h.world.packets.filter((x) => x.tag === a.tag).length).toBe(before)
  })

  it('o jogador some sem avisar durante a negociação da ligação direta: o mestre desiste e não deixa ligação pendurada', async () => {
    const rtc = FakeRtc.install(h.world)
    rtc.policy = () => 'hang' // a ligação nunca abre
    const master = h.master()
    const a = h.player('P1')
    await h.wait(1000)
    a.net.dispose()
    await h.wait(60_000)
    expect(master.net.connected).toHaveLength(0)
    expect(rtc.liveFor('P1').length).toBeLessThanOrEqual(1)
    expect(vi.getTimerCount()).toBeLessThanOrEqual(1) // só o tique do mestre
  })

  it('todos saem: nenhum timer da rede fica vivo', async () => {
    const { master, players } = await h.table(4)
    for (const p of players) p.net.dispose()
    master.net.dispose()
    await h.wait(30_000)
    expect(vi.getTimerCount()).toBe(0)
    expect(count('VT-NET-006')).toBe(0)
  })

  it('o mestre manda mensagem pra um jogador que não existe/caiu: false, sem lançar', async () => {
    const { master } = await h.table(1)
    expect(master.net.sendTo('NINGUEM', { t: 'x' })).toBe(false)
    expect(master.net.command('NINGUEM', 'spectate')).toBe(false)
    expect(master.net.kick('NINGUEM')).toBe(false)
    expect(hello('x').t).toBe('hello')
  })
})
