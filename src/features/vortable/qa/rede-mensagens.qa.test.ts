import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../errors/vtErrors', () => import('./vtErrorsMock'))

import { Harness, hello, ofType, state, type Peer } from './harness'
import { clearErrors, count } from './vtErrorsMock'

// ────────────────────────────────────────────────────────
// QA: mensagens duplicadas, perdidas, fora de ordem, atrasadas, ilegíveis, enormes, em enxurrada;
// e "quem manda em quê" (um jogador não pode falar por outro nem mandar o que é do mestre).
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
const everyoneSeesEveryone = (players: Peer[]) =>
  players.every((p) => viewOf(p).join() === ['M', ...players.filter((o) => o !== p).map((o) => o.id)].sort().join())

describe('rede ruim: duplicada, atrasada, embaralhada', () => {
  it('50% das mensagens chegam em dobro: tudo continua consistente e ninguém cai', async () => {
    h.world.dup = 0.5
    const master = h.master()
    const players = Array.from({ length: 5 }, (_, i) => h.player(`P${i + 1}`))
    await h.until(() => online(players) && h.open(master).length === 5, 60_000)
    await h.wait(20_000)
    expect(online(players)).toBe(true)
    expect(everyoneSeesEveryone(players)).toBe(true)
    expect(players.every((p) => p.issues.size === 0)).toBe(true)
    expect(master.net.connected).toHaveLength(5)
  })

  it('embaralhada (atraso de 0 a 2 s por mensagem): termina com a visão certa e sem "motivo de parada"', async () => {
    h.world.latency = 50
    h.world.jitter = 2000
    const master = h.master()
    const players = Array.from({ length: 5 }, (_, i) => h.player(`P${i + 1}`))
    await h.until(() => online(players) && h.open(master).length === 5, 90_000)
    h.world.latency = 0
    h.world.jitter = 0
    await h.wait(30_000)
    expect(players.every((p) => p.issues.size === 0)).toBe(true)
    expect(everyoneSeesEveryone(players)).toBe(true)
  })

  it('um boneco que ficou fora da lista do mestre (hello perdido ou "bye" enganado) é reanunciado pelo próprio jogador quando o roster chega sem ele', async () => {
    const { master, players } = await h.table(3)
    const [a, b] = players
    // o mestre perde o "hello" de A (reconexão do canal do Supabase, por exemplo), mas A continua conectado e vivo
    master.net.send({ t: 'bye', id: a.id })
    await h.wait(20_000)
    expect(a.net.status).toBe('online')
    expect(viewOf(b)).toContain(a.id)
  })

  it('latência de 4 s em cada sentido (satélite, 4G ruim): ninguém fica "caindo" e voltando', async () => {
    h.world.latency = 4000
    const master = h.master()
    const players = Array.from({ length: 3 }, (_, i) => h.player(`P${i + 1}`))
    await h.until(() => online(players) && h.open(master).length === 3, 120_000)
    const opens = players.map((p) => p.opens)
    await h.wait(180_000)
    expect(online(players)).toBe(true)
    expect(players.map((p) => p.opens)).toEqual(opens) // nenhuma reconexão em 3 minutos
  })

  it('latência alta avisa "conexão lenta" (VT-NET-004) para o jogador', async () => {
    h.world.latency = 1500
    const master = h.master()
    const players = [h.player('P1')]
    await h.until(() => online(players) && h.open(master).length === 1, 60_000)
    await h.wait(60_000)
    expect(count('VT-NET-004')).toBeGreaterThanOrEqual(1)
  })

  it('pacotes perdidos durante a entrada (20% por 10 s): depois de estabilizar, todos se veem (cada "hello" perdido é refeito)', async () => {
    h.world.drop = 0.2
    const master = h.master()
    const players = Array.from({ length: 5 }, (_, i) => h.player(`P${i + 1}`))
    await h.wait(10_000)
    h.world.drop = 0
    await h.until(() => online(players) && h.open(master).length === 5, 60_000)
    await h.wait(40_000)
    expect(everyoneSeesEveryone(players)).toBe(true)
  })

  it('queda CURTA (4 s, menor que o tempo de silêncio) enquanto outro jogador entra: depois que a rede volta, os dois se veem', async () => {
    const { master, players } = await h.table(3)
    const [a] = players
    h.world.cut.add(a.tag)
    await h.wait(1000)
    const late = h.player('P9')
    await h.until(() => late.net.status === 'online' && h.open(master).includes('P9'), 20_000)
    await h.wait(1000)
    h.world.cut.delete(a.tag) // voltou antes de o mestre achar que caiu (10 s): nada reabre, nada é reenviado
    await h.wait(60_000)
    expect(a.net.status).toBe('online')
    expect(viewOf(a)).toContain('P9')
    expect(viewOf(late)).toContain(a.id)
  })

  it('a reserva fica fora do ar por 5 s no meio da sessão e volta: posições continuam e ninguém é removido', async () => {
    const { master, players } = await h.table(3)
    h.world.setRelayDown(true)
    await h.wait(5000)
    h.world.setRelayDown(false)
    await h.wait(20_000)
    expect(players.every((p) => p.net.status === 'online')).toBe(true)
    expect(h.open(master)).toEqual(['P1', 'P2', 'P3'])
    const [a, b] = players
    b.got.length = 0
    a.net.send(state(a.id, 5150))
    await h.wait(700)
    expect(b.got.some((m) => m.t === 'state' && m.x === 5150)).toBe(true)
  })

  it('uma mensagem de jogo enviada ao mesmo tempo que a queda não é entregue em dobro depois', async () => {
    const { master, players } = await h.table(2)
    const [a, b] = players
    a.net.send({ t: 'react', id: a.id, name: 'x', emoji: '🔥', zone: 'z1', x: 1, y: 2 })
    h.world.cut.add(a.tag)
    await h.wait(13_000)
    h.world.cut.delete(a.tag)
    await h.until(() => a.net.status === 'online' && h.open(master).includes(a.id), 40_000)
    await h.wait(2000)
    expect(ofType(b, 'react').length).toBeLessThanOrEqual(1)
  })
})

describe('mensagens ilegíveis, enormes e em enxurrada', () => {
  async function raw(p: Peer, texts: string[]) {
    // pacote cru, como se o jogador tivesse mandado: da aba dele ('from' = sid) pro mestre
    const sid = (p.net as unknown as { sid: string }).sid
    h.world.inject(`vt:${p.id}`, { from: sid, to: 'M', b: texts }, 'M')
    await h.wait(50)
  }

  it('lixo no canal (JSON quebrado, null, número, array, texto, __proto__) não derruba o mestre nem os outros', async () => {
    const { master, players } = await h.table(3)
    await raw(players[0], ['not json', '123', 'null', '[]', '"str"', '{"sys":"nope"}', '{"t":"hello"}', '{"t":"state","id":5}',
      '{"__proto__":{"polluted":1}}', '{"sys":{"a":1}}', '{"t":"who"}', '['.repeat(100_000), '{"t":'.repeat(50_000), ''])
    await h.wait(5000)
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
    expect(players.every((p) => p.net.status === 'online')).toBe(true)
    expect(h.open(master)).toEqual(['P1', 'P2', 'P3'])
  })

  it('pacote com formato errado (b não é lista, from trocado, to errado) é ignorado', async () => {
    const { master, players } = await h.table(2)
    const sid = (players[0].net as unknown as { sid: string }).sid
    const before = master.got.length
    h.world.inject('vt:P1', { from: sid, to: 'M', b: 'x' }, 'M')
    h.world.inject('vt:P1', { from: 'outro-sid', to: 'M', b: [JSON.stringify(hello('FAKE'))] }, 'M')
    h.world.inject('vt:P1', { from: sid, to: 'alguem', b: [JSON.stringify(hello('FAKE'))] }, 'M')
    h.world.inject('vt:P1', null, 'M')
    h.world.inject('vt:P1', 42, 'M')
    h.world.inject('vt:P1', { b: [JSON.stringify(hello('FAKE'))] }, 'M')
    await h.wait(200)
    expect(master.got.length).toBe(before)
  })

  it('1000 mensagens ilegíveis seguidas geram poucos avisos de erro (não 1000 pop-ups)', async () => {
    const { players } = await h.table(2)
    await raw(players[0], Array.from({ length: 1000 }, () => 'isso não é json'))
    expect(count('VT-SYNC-003')).toBeLessThan(20)
  })

  it('mensagem enorme (2 MB) de um jogador NÃO é repassada aos outros (a reserva do Supabase rejeita pacotes grandes)', async () => {
    const { players } = await h.table(3)
    const [a, b] = players
    b.got.length = 0
    a.net.send({ t: 'hello', id: a.id, name: 'x'.repeat(2_000_000), appearance: { version: 2, slots: {} } })
    await h.wait(1000)
    const big = b.got.find((m) => m.t === 'hello' && String(m.name).length > 100_000)
    expect(big).toBeUndefined()
  })

  it('o mestre não deixa passar um nome gigante no "join" (corta em 60)', async () => {
    const master = h.master()
    h.world.injectSignal({ kind: 'join', from: 'PX', sid: 'sid1', at: 1, v: 2, via: 'relay', nid: 'n1', name: 'N'.repeat(100_000) })
    await h.wait(500)
    expect(master.net.connected.find((c) => c.id === 'PX')?.name.length).toBeLessThanOrEqual(60)
  })

  it('enxurrada: 5000 posições + 3000 reações de um jogador em 1 s — todos continuam online e o mestre continua respondendo', async () => {
    const { master, players } = await h.table(5)
    const [a] = players
    for (let i = 0; i < 5000; i++) a.net.send(state(a.id, i))
    for (let i = 0; i < 3000; i++) a.net.send({ t: 'react', id: a.id, name: 'x', emoji: '🔥', zone: 'z1', x: i, y: 0 })
    await h.wait(15_000)
    expect(online(players)).toBe(true)
    expect(h.open(master)).toHaveLength(5)
    expect(players.every((p) => p.issues.size === 0)).toBe(true)
    // e o mestre ainda mede a latência dos jogadores (o ping/pong não ficou preso atrás da enxurrada)
    expect(master.net.connected.every((c) => c.rtt !== null)).toBe(true)
  })

  it('enxurrada de reações (3000) é limitada pela fila (500): os outros jogadores não recebem as 3000', async () => {
    const { players } = await h.table(3)
    const [a, b] = players
    b.got.length = 0
    for (let i = 0; i < 3000; i++) a.net.send({ t: 'react', id: a.id, name: 'x', emoji: '🔥', zone: 'z1', x: i, y: 0 })
    await h.wait(5000)
    expect(ofType(b, 'react').length).toBeLessThanOrEqual(500)
  })

  it('1000 "hello" de ids inventados por um jogador não enchem a memória do mestre nem dos outros', async () => {
    const { master, players } = await h.table(3)
    const [a, b] = players
    for (let i = 0; i < 1000; i++) a.net.send(hello(`fantasma-${i}`))
    await h.wait(3000)
    expect(viewOf(b).filter((id) => id.startsWith('fantasma-')).length).toBeLessThan(20)
    expect(master.view.size).toBeLessThan(30)
  })

  it('depois de uns segundos de ping/pong a latência medida de cada jogador existe, é finita e não é negativa', async () => {
    const { master } = await h.table(2)
    await h.wait(8000)
    const list = master.net.connected.filter((c) => c.connected)
    expect(list).toHaveLength(2)
    for (const c of list) {
      // `null` aqui seria "nunca mediu": o teste anterior passava com ele (rtt ?? 0)
      expect(typeof c.rtt).toBe('number')
      expect(Number.isFinite(c.rtt)).toBe(true)
      expect(c.rtt as number).toBeGreaterThanOrEqual(0)
    }
  })
})

describe('quem manda em quê (regras do mestre)', () => {
  it('um jogador não pode anunciar o boneco de OUTRO (hello com id alheio é descartado)', async () => {
    const { players } = await h.table(3)
    const [a, b, c] = players
    const before = c.helloCount.get(b.id) ?? 0
    a.net.send({ ...hello(b.id), name: 'FALSO' })
    await h.wait(700)
    expect(c.helloCount.get(b.id) ?? 0).toBe(before)
    expect(c.got.some((m) => m.t === 'hello' && m.name === 'FALSO')).toBe(false)
  })

  it('um jogador não pode mover o boneco de OUTRO (state com id alheio é descartado)', async () => {
    const { players } = await h.table(3)
    const [a, b, c] = players
    c.got.length = 0
    a.net.send(state(b.id, 9999))
    await h.wait(700)
    expect(c.got.some((m) => m.t === 'state' && m.id === b.id && m.x === 9999)).toBe(false)
  })

  it('um jogador não pode mandar "bye" de outro (tirar o boneco de quem está jogando)', async () => {
    const { players } = await h.table(3)
    const [a, b, c] = players
    a.net.send({ t: 'bye', id: b.id })
    await h.wait(700)
    expect(viewOf(c)).toContain(b.id)
  })

  it('um jogador não pode recarregar a zona de todo mundo (zone é do mestre)', async () => {
    const { players } = await h.table(3)
    const [a, b, c] = players
    a.net.send({ t: 'zone', id: 'z1' })
    await h.wait(700)
    expect(ofType(b, 'zone')).toHaveLength(0)
    expect(ofType(c, 'zone')).toHaveLength(0)
  })

  it('um jogador não pode mudar a hora/tempo do mundo (env é do mestre) nem deixar isso guardado pra quem entra depois', async () => {
    const { master, players } = await h.table(2)
    players[0].net.send({ t: 'env', zone: '*', hour: 3, weather: 'storm', wind: 9 })
    await h.wait(700)
    expect(ofType(players[1], 'env')).toHaveLength(0)
    expect(master.net.envList()).toHaveLength(0)
    const late = h.player('P9')
    await h.until(() => late.net.status === 'online', 20_000)
    expect(ofType(late, 'env')).toHaveLength(0)
  })

  it('um jogador só pode mover (npcmove) um NPC que ele monta/desmonta, não qualquer NPC da zona', async () => {
    const { master, players } = await h.table(3)
    const [a, b] = players
    b.got.length = 0
    master.got.length = 0
    a.net.send({ t: 'npcmove', zone: 'z1', id: 'pess-qualquer', x: 1, y: 1, dir: 'down' }) // a não monta nada
    await h.wait(700)
    expect(ofType(b, 'npcmove')).toHaveLength(0)
    expect(ofType(master, 'npcmove')).toHaveLength(0) // e o jogo do mestre não grava o NPC no lugar errado
  })

  it('o estado "zs" (número da mudança da zona) não pode vir de jogador: só o mestre numera as zonas', async () => {
    const { master, players } = await h.table(2)
    const [a, b] = players
    a.net.send({ t: 'zone', id: 'z1', zs: 99999 })
    await h.wait(700)
    master.net.send({ t: 'zone', id: 'z1' })
    await h.wait(700)
    // se o "zs" do jogador valesse, o aviso real do mestre (zs=1) seria ignorado como velho
    expect(ofType(b, 'zone').length).toBeGreaterThanOrEqual(1)
  })
})

describe('montaria na rede: um cavalo, um cavaleiro', () => {
  const mount = (npc: string, seat?: 'back') => ({ mount: { appearance: { version: 2, slots: {} }, npc, ...(seat ? { seat } : {}) } })
  const riding = (viewer: Peer, horse: string) => viewer.got.filter((m) => m.t === 'hello' && (m.mount as { npc?: string } | undefined)?.npc === horse && !(m.mount as { seat?: string }).seat)

  it('dois jogadores montam no MESMO cavalo: só um fica com ele (o mestre decide)', async () => {
    const { master, players } = await h.table(3)
    const [a, b, c] = players
    a.net.send(hello(a.id, mount('anim-cavalo-preto-x')))
    await h.wait(300)
    b.net.send(hello(b.id, mount('anim-cavalo-preto-x')))
    await h.wait(700)
    const holders = ['P1', 'P2'].filter((id) => {
      const last = [...c.got].reverse().find((m) => m.t === 'hello' && m.id === id)
      return (last?.mount as { npc?: string } | undefined)?.npc === 'anim-cavalo-preto-x'
    })
    expect(holders).toHaveLength(1)
    void master
  })

  it('o cavaleiro cai da rede e outro monta no cavalo; quando o primeiro volta (reanuncia com o cavalo) não ficam dois em cima', async () => {
    const { master, players } = await h.table(3)
    const [a, b, c] = players
    a.net.send(hello(a.id, mount('anim-cavalo-preto-x')))
    await h.wait(500)
    h.world.cut.add(a.tag)
    await h.wait(13_000) // o mestre percebe a queda; o boneco fica parado no mapa por um prazo (fantasma) e NÃO segura a vaga do cavalo
    b.net.send(hello(b.id, mount('anim-cavalo-preto-x')))
    await h.wait(500)
    h.world.cut.delete(a.tag)
    await h.until(() => a.net.status === 'online' && h.open(master).includes(a.id), 40_000)
    // o jogo de A reanuncia como estava (montado)
    a.net.send(hello(a.id, mount('anim-cavalo-preto-x')))
    await h.wait(1000)
    const lastOf = (id: string) => [...c.got].reverse().find((m) => m.t === 'hello' && m.id === id)
    const on = [a.id, b.id].filter((id) => (lastOf(id)?.mount as { npc?: string } | undefined)?.npc === 'anim-cavalo-preto-x' && viewOf(c).includes(id))
    expect(on).toHaveLength(1)
  })

  it('o cavaleiro sai de vez (fecha a aba): o mestre manda um "bye" e quem entra depois não vê ninguém montado no cavalo', async () => {
    const { players } = await h.table(2)
    const [a] = players
    a.net.send(hello(a.id, mount('anim-cavalo-preto-x')))
    await h.wait(500)
    a.net.dispose()
    await h.wait(1000)
    const late = h.player('P9')
    await h.until(() => late.net.status === 'online', 20_000)
    await h.wait(1500)
    expect(riding(late, 'anim-cavalo-preto-x')).toHaveLength(0)
  })

  it('garupa: dois na garupa do mesmo cavalo não existem (a garupa tem 1 vaga)', async () => {
    const { players } = await h.table(4)
    const [a, b, c, d] = players
    a.net.send(hello(a.id, mount('anim-cavalo-preto-x')))
    await h.wait(300)
    b.net.send(hello(b.id, mount('anim-cavalo-preto-x', 'back')))
    c.net.send(hello(c.id, mount('anim-cavalo-preto-x', 'back')))
    await h.wait(700)
    const backs = ['P2', 'P3'].filter((id) => {
      const last = [...d.got].reverse().find((m) => m.t === 'hello' && m.id === id)
      return (last?.mount as { seat?: string } | undefined)?.seat === 'back'
    })
    expect(backs).toHaveLength(1)
  })

  it('NPC do mestre monta no cavalo que um jogador já está montando: o mestre não aceita a segunda montaria', async () => {
    const { master, players } = await h.table(2)
    const [a, b] = players
    a.net.send(hello(a.id, mount('anim-cavalo-preto-x')))
    await h.wait(500)
    master.net.send(hello('npc:pess-guarda', { npc: true, ...mount('anim-cavalo-preto-x') }))
    await h.wait(500)
    const lastOf = (id: string) => [...b.got].reverse().find((m) => m.t === 'hello' && m.id === id)
    const on = [a.id, 'npc:pess-guarda'].filter((id) => (lastOf(id)?.mount as { npc?: string } | undefined)?.npc === 'anim-cavalo-preto-x')
    expect(on).toHaveLength(1)
  })

  it('um cavaleiro que cai da rede libera o cavalo no mapa do mestre também', async () => {
    const { master, players } = await h.table(2)
    const [a] = players
    a.net.send(hello(a.id, mount('anim-cavalo-preto-x')))
    await h.wait(500)
    expect(master.view.has(a.id)).toBe(true)
    h.world.cut.add(a.tag)
    await h.wait(45_000) // passa do prazo do fantasma (25 s)
    expect(master.view.has(a.id)).toBe(false)
    expect((master.byeCount.get(a.id) ?? 0)).toBeGreaterThanOrEqual(1)
  })

  it('mensagens de montaria (hello com mount) sobrevivem ao mestre recarregar: o cavaleiro volta montado, uma vez só', async () => {
    const { master, players } = await h.table(3)
    const [a, b] = players
    a.net.send(hello(a.id, mount('anim-cavalo-preto-x')))
    await h.wait(500)
    // o jogo de A, ao reabrir a ligação, reanuncia o que sabe (aqui, montado)
    a.net.onOpen = () => { a.net.send(hello(a.id, mount('anim-cavalo-preto-x'))); a.net.send({ t: 'who' }) }
    const m2 = h.reloadMaster(master)
    await h.until(() => online(players) && h.open(m2).length === 3, 60_000)
    await h.wait(3000)
    const last = [...b.got].reverse().find((m) => m.t === 'hello' && m.id === a.id)
    expect((last?.mount as { npc?: string } | undefined)?.npc).toBe('anim-cavalo-preto-x')
    expect(viewOf(b)).toContain(a.id)
  })
})
