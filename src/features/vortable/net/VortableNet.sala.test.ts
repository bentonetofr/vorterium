import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// A central de erros fala com o Supabase: aqui ela só anota o que foi pedido (código e opções).
const errors = vi.hoisted(() => ({ list: [] as { code: string; opts: Record<string, unknown> }[] }))
vi.mock('../errors/vtErrors', () => ({
  vtError: (code: string, opts: Record<string, unknown> = {}) => { errors.list.push({ code, opts }) },
  vtResolve: () => {},
}))

import { VortableNet, type NetSnapshot, type NetStore, type RelayFactory, type RelayPayload, type Signal, type Signaling } from './VortableNet'

// ────────────────────────────────────────────────────────
// A SALA do Vortable: o mestre recarrega e os jogadores continuam no mapa; quem cai e volta não pisca nem duplica;
// duas pessoas não montam o mesmo cavalo; mensagens em dobro ou fora de ordem não bagunçam; a sala tem limite.
// (Sem WebRTC no Node, todo mundo fala pela reserva: a lógica da sala é a mesma.)
// ────────────────────────────────────────────────────────

type Handler = (p: Signal) => void

class FakeNet {
  readonly cut = new Set<string>()
  private readonly room = new Set<{ id: string; fn: Handler }>()
  private readonly topics = new Map<string, Set<{ id: string; on: Parameters<RelayFactory>[1] }>>()
  signaling(id: string): Signaling {
    return {
      send: (p) => {
        if (this.cut.has(id)) return
        for (const s of this.room) if (s.id !== id && !this.cut.has(s.id)) queueMicrotask(() => s.fn(structuredClone(p)))
      },
      subscribe: (fn) => {
        const entry = { id, fn }
        this.room.add(entry)
        return () => { this.room.delete(entry) }
      },
    }
  }
  relay(id: string): RelayFactory {
    return (suffix, on) => {
      const set = this.topics.get(suffix) ?? new Set()
      this.topics.set(suffix, set)
      const entry = { id, on }
      set.add(entry)
      queueMicrotask(() => on.status(true))
      return {
        send: (payload: RelayPayload) => {
          if (this.cut.has(id) || !set.has(entry)) return false
          for (const other of set) if (other !== entry && !this.cut.has(other.id)) queueMicrotask(() => other.on.message(structuredClone(payload)))
          return true
        },
        close: () => { set.delete(entry) },
      }
    }
  }
}

interface Node { id: string; net: VortableNet; got: Record<string, unknown>[]; opens: number }
interface NodeOptions { tag?: string; store?: NetStore; epoch?: string | null; maxPeers?: number; persist?: (m: unknown) => void; masterAway?: () => boolean }

let web: FakeNet
let nodes: Node[]

const memStore = (): NetStore & { snap: NetSnapshot | null } => {
  const s = { snap: null as NetSnapshot | null, load: () => (s.snap ? structuredClone(s.snap) : null), save: (x: NetSnapshot) => { s.snap = structuredClone(x) }, clear: () => { s.snap = null } }
  return s
}

function node(id: string, isMaster = false, o: NodeOptions = {}): Node {
  const tag = o.tag ?? id
  const net = new VortableNet({
    selfId: id, name: `Nome ${id}`, isMaster, signaling: web.signaling(tag), relay: web.relay(tag), currentZone: () => 'z1',
    store: o.store, epoch: o.epoch === undefined ? undefined : () => o.epoch!, maxPeers: o.maxPeers,
    persistNpcMove: o.persist as never, masterAway: o.masterAway,
  })
  const n: Node = { id, net, got: [], opens: 0 }
  net.sink = (m) => n.got.push(m as Record<string, unknown>)
  // o jogo reanuncia o boneco toda vez que a ligação abre
  if (!isMaster) net.onOpen = () => { n.opens++; net.send(hello(id)) }
  nodes.push(n)
  return n
}

const hello = (id: string, mount?: { npc: string; seat?: string }) => ({ t: 'hello', id, name: `Nome ${id}`, appearance: { version: 2, slots: {} }, ...(mount ? { mount } : {}) })
const state = (id: string, x = 10, zone = 'z1') => ({ t: 'state', id, zone, x, y: 20, dir: 'down', anim: 'idle' })
const ofType = (n: Node, t: string, id?: string) => n.got.filter((m) => m.t === t && (id === undefined || m.id === id))
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms)
async function until(ok: () => boolean, ms = 30_000) {
  for (let t = 0; t < ms && !ok(); t += 250) await wait(250)
}
const online = (ps: Node[]) => ps.every((p) => p.net.status === 'online')
const codes = () => errors.list.map((e) => e.code)

beforeEach(() => {
  vi.useFakeTimers()
  ;(globalThis as unknown as { window: unknown }).window = globalThis
  vi.stubGlobal('navigator', { onLine: true })
  web = new FakeNet()
  nodes = []
  errors.list = []
})

afterEach(() => {
  for (const n of nodes) n.net.dispose()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function room(n = 5, o: NodeOptions = {}) {
  const master = node('M', true, o)
  const players = Array.from({ length: n }, (_, i) => node(`P${i + 1}`))
  for (const p of players) p.net.setLive(true)
  await until(() => online(players) && master.net.connected.filter((c) => c.connected).length === n)
  await wait(1500)
  return { master, players }
}

describe('o mestre recarrega a página com 5 jogadores', () => {
  it('ninguém sai do mapa: nenhum "bye", a zona não recarrega e todos reentram sozinhos', async () => {
    const store = memStore()
    const { master, players } = await room(5, { store, epoch: 'L1' })
    master.net.send({ ...hello('M'), id: 'M' })
    for (const p of players) p.net.send(state(p.id, 50))
    await wait(500)
    const before = players.map((p) => ofType(p, 'hello').length)
    master.net.dispose() // pagehide
    expect(store.snap?.epoch).toBe('L1')
    await wait(2000)
    // os jogadores esperam o mestre, sem alarme (ele avisou que saiu)
    for (const p of players) {
      expect(p.net.status).toBe('connecting')
      expect(p.net.masterGone).toBe(true)
    }
    const popups = errors.list.filter((e) => ['VT-NET-002', 'VT-NET-009'].includes(e.code) && e.opts.popup !== false)
    expect(popups).toEqual([])

    const back = node('M', true, { tag: 'M2', store, epoch: 'L1' })
    await until(() => online(players) && back.net.connected.filter((c) => c.connected).length === 5, 40_000)
    await wait(2000)

    for (const p of players) {
      expect(p.net.status).toBe('online')
      expect(ofType(p, 'bye')).toEqual([])
      expect(ofType(p, 'zone')).toEqual([])
    }
    // todos se veem, cada um uma vez só (o hello repetido atualiza o mesmo boneco)
    for (const [i, p] of players.entries()) {
      const seen = new Set(ofType(p, 'hello').map((m) => m.id))
      expect([...seen].sort()).toEqual(['M', ...players.filter((o) => o !== p).map((o) => o.id)].sort())
      expect(ofType(p, 'hello').length).toBeGreaterThanOrEqual(before[i])
    }
    expect(back.net.onMap.filter((m) => m.id.startsWith('P')).every((m) => !m.ghost)).toBe(true)
    expect(back.net.onMap.map((m) => m.id).sort()).toEqual(['M', 'P1', 'P2', 'P3', 'P4', 'P5'].sort())
  })

  it('o mestre que volta já sabe onde cada um está: quem entra depois vê todo mundo no lugar', async () => {
    const store = memStore()
    const { master, players } = await room(3, { store, epoch: 'L1' })
    for (const [i, p] of players.entries()) p.net.send(state(p.id, 100 + i))
    await wait(500)
    master.net.dispose()
    const back = node('M', true, { tag: 'M2', store, epoch: 'L1' })
    const late = node('P9')
    late.net.setLive(true)
    await until(() => late.net.status === 'online' && online(players))
    await wait(1000)
    const xs = ofType(late, 'state').map((m) => [m.id, m.x])
    expect(xs).toEqual(expect.arrayContaining([['P1', 100], ['P2', 101], ['P3', 102]]))
    void back
  })

  it('quem estava no mapa e nunca volta some depois do prazo (um só "bye")', async () => {
    const store = memStore()
    const { master, players } = await room(3, { store, epoch: 'L1' })
    master.net.dispose()
    const back = node('M', true, { tag: 'M2', store, epoch: 'L1' })
    const gone = players[2]
    gone.net.dispose() // este jogador fechou a página durante a recarga do mestre
    await until(() => players.slice(0, 2).every((p) => p.net.status === 'online'))
    await wait(40_000)
    for (const p of players.slice(0, 2)) expect(ofType(p, 'bye', 'P3')).toHaveLength(1)
    expect(back.net.onMap.map((m) => m.id)).not.toContain('P3')
  })

  it('a sala de OUTRA sessão não vale: com a época nova, o que estava guardado é descartado e a zona recarrega', async () => {
    const store = memStore()
    const { master, players } = await room(2, { store, epoch: 'L1' })
    master.net.dispose()
    for (const p of players) p.net.dispose() // ninguém da sala antiga volta
    expect(Object.keys(store.snap!.known).length).toBeGreaterThan(0)
    const back = node('M', true, { tag: 'M2', store, epoch: 'L2' })
    await wait(2000)
    expect(back.net.onMap.filter((m) => m.id.startsWith('P'))).toEqual([])
  })

  it('o mestre encerra a sessão de propósito: a sala guardada é apagada', async () => {
    const store = memStore()
    const { master } = await room(2, { store, epoch: 'L1' })
    master.net.dispose()
    expect(store.snap).not.toBeNull()
    const back = node('M', true, { tag: 'M2', store, epoch: 'L1' })
    back.net.endRoom()
    expect(store.snap).toBeNull()
    expect(back.net.onMap).toEqual([])
  })
})

describe('jogador cai e volta', () => {
  it('queda curta: continua no mapa dos outros, sem "bye" nem boneco em dobro', async () => {
    const { master, players } = await room(3)
    const [a, b] = players
    const hellosBefore = ofType(b, 'hello', a.id).length
    web.cut.add(a.id)
    await wait(14_000) // o mestre percebe o silêncio e passa a esperar
    expect(master.net.onMap.find((m) => m.id === a.id)?.ghost).toBe(true)
    expect(ofType(b, 'bye', a.id)).toEqual([])
    web.cut.delete(a.id)
    await until(() => a.net.status === 'online' && master.net.connected.some((c) => c.id === a.id && c.connected))
    await wait(2000)
    expect(ofType(b, 'bye', a.id)).toEqual([])
    expect(ofType(b, 'hello', a.id).length - hellosBefore).toBe(1) // o reanúncio do jogo, uma vez só
    expect(master.net.onMap.find((m) => m.id === a.id)?.ghost).toBe(false)
    expect(master.net.connected.filter((c) => c.id === a.id)).toHaveLength(1)
  })

  it('queda longa: some do mapa de todos uma vez só, e quem volta depois entra de novo limpo', async () => {
    const { master, players } = await room(3)
    const [a, b] = players
    web.cut.add(a.id)
    await wait(45_000)
    expect(ofType(b, 'bye', a.id)).toHaveLength(1)
    expect(master.net.onMap.map((m) => m.id)).not.toContain(a.id)
    web.cut.delete(a.id)
    await until(() => a.net.status === 'online' && master.net.onMap.some((m) => m.id === a.id))
    await wait(1500)
    expect(master.net.onMap.filter((m) => m.id === a.id)).toHaveLength(1)
    expect(ofType(b, 'bye', a.id)).toHaveLength(1)
  })

  it('saída de propósito (fechou a página): some na hora', async () => {
    const { players } = await room(3)
    const [a, b] = players
    a.net.dispose()
    await wait(1500)
    expect(ofType(b, 'bye', a.id)).toHaveLength(1)
  })

  it('mesma conta em duas abas: a mais nova assume e o boneco não duplica', async () => {
    const { master, players } = await room(2)
    const [a, b] = players
    const second = node('P1', false, { tag: 'P1-aba2' })
    await wait(500)
    second.net.retry() // "Usar aqui": pede a vez
    second.net.setLive(true)
    await until(() => second.net.status === 'online' && a.net.issue === 'replaced', 40_000)
    expect(a.net.issue).toBe('replaced')
    expect(master.net.connected.filter((c) => c.id === 'P1')).toHaveLength(1)
    expect(ofType(b, 'hello', 'P1').length).toBeGreaterThanOrEqual(1)
  })
})

describe('mensagens fora de ordem e em dobro', () => {
  it('a posição mais velha que chega depois não faz o boneco voltar', async () => {
    const { master, players } = await room(2)
    const [a, b] = players
    const link = (master.net as unknown as { links: Map<string, unknown> }).links.get(a.id)
    const feed = (master.net as unknown as { fromPeer(l: unknown, d: string): void }).fromPeer.bind(master.net)
    b.got.length = 0
    feed(link, JSON.stringify({ ...state(a.id, 300), q: 2000 }))
    feed(link, JSON.stringify({ ...state(a.id, 200), q: 1000 })) // chegou atrasada
    feed(link, JSON.stringify({ ...state(a.id, 300), q: 2000 })) // repetida
    await wait(1000)
    const xs = ofType(b, 'state', a.id).map((m) => m.x)
    expect(xs).toEqual([300])
    expect(master.net.onMap.some((m) => m.id === a.id)).toBe(true)
  })

  it('o mestre numera as posições que manda: cada uma maior que a anterior', async () => {
    const { master, players } = await room(1)
    master.net.send(hello('M'))
    for (let i = 0; i < 5; i++) master.net.send(state('M', i))
    await wait(1000)
    const qs = ofType(players[0], 'state', 'M').map((m) => m.q as number)
    expect(qs.length).toBeGreaterThan(0)
    expect([...qs].sort((x, y) => x - y)).toEqual(qs)
    expect(new Set(qs).size).toBe(qs.length)
  })

  it('um jogador não fala pelo boneco de outro nem manda o que é do mestre', async () => {
    const { players } = await room(3)
    const [a, b, c] = players
    c.got.length = 0
    a.net.send({ ...state('P2', 999) })           // posição do boneco do outro
    a.net.send({ t: 'bye', id: b.id })            // tirar o outro do mapa
    a.net.send({ t: 'env', zone: '*', hour: 3 })   // ambiente é do mestre
    a.net.send({ t: 'teleport', zone: 'z2', x: 1, y: 1 })
    await wait(1000)
    expect(c.got.filter((m) => m.t !== 'roster')).toEqual([])
  })
})

describe('montaria: um cavalo, um cavaleiro', () => {
  const horse = { npc: 'anim-cavalo-preto-x' }

  it('dois jogadores pedem o mesmo cavalo: o segundo desce, recebe aviso, e os outros só veem o primeiro em cima', async () => {
    const { master, players } = await room(3)
    const [a, b, c] = players
    for (const p of players) p.net.send(state(p.id, 100))
    await wait(300)
    a.net.send(hello(a.id, horse))
    await wait(300)
    b.got.length = 0
    c.got.length = 0
    b.net.send(hello(b.id, horse))
    await wait(1000)
    const lastB = ofType(c, 'hello', b.id).pop() as { mount?: unknown } | undefined
    // o jogador C TEM que ter recebido um hello do perdedor (senão o `mount` indefinido abaixo provaria nada) e sem montaria
    expect(lastB).toMatchObject({ t: 'hello', id: b.id })
    expect(lastB?.mount).toBeUndefined()
    // quem perdeu é posto no chão onde está (o motor desmonta ao teleportar) e é avisado
    expect(ofType(b, 'teleport')).toHaveLength(1)
    expect(codes()).toContain('VT-MONT-003')
    expect(master.net.onMap.some((m) => m.id === b.id)).toBe(true)
  })

  it('o jogador recebe o aviso "Montaria ocupada" do mestre', async () => {
    const { players } = await room(2)
    const [a, b] = players
    a.net.send(state(a.id, 1))
    b.net.send(state(b.id, 1))
    await wait(300)
    a.net.send(hello(a.id, horse))
    await wait(300)
    errors.list = []
    b.net.send(hello(b.id, horse))
    await wait(1000)
    expect(codes()).toContain('VT-MONT-001')
  })

  it('o cavaleiro sai da rede de vez sem descer: o cavalo fica onde ele estava, pra todos e pro motor do mestre', async () => {
    const persisted: unknown[] = []
    const { master, players } = await room(3, { persist: (m) => persisted.push(m) })
    const [a, b] = players
    a.net.send(state(a.id, 321))
    await wait(300)
    a.net.send(hello(a.id, horse))
    await wait(300)
    b.got.length = 0
    master.got.length = 0
    web.cut.add(a.id)
    await wait(45_000)
    const moveB = ofType(b, 'npcmove', horse.npc)
    expect(moveB).toHaveLength(1)
    expect(moveB[0]).toMatchObject({ zone: 'z1', x: 321, saved: true })
    expect(ofType(master, 'npcmove', horse.npc)).toHaveLength(1)
    expect(persisted).toHaveLength(1)
    expect(ofType(b, 'bye', a.id)).toHaveLength(1)
  })

  it('quem caiu não segura o cavalo: outro monta, e quando o primeiro volta o cavalo já é do outro', async () => {
    const { master, players } = await room(3)
    const [a, b, c] = players
    for (const p of players) p.net.send(state(p.id, 100))
    a.net.send(hello(a.id, horse))
    await wait(300)
    web.cut.add(a.id)
    await wait(14_000) // a caiu: fantasma
    b.net.send(hello(b.id, horse))
    await wait(500)
    web.cut.delete(a.id)
    // o jogo de A, ao reabrir, ainda se anuncia montado
    a.net.onOpen = () => a.net.send(hello(a.id, horse))
    await until(() => a.net.status === 'online' && master.net.connected.some((x) => x.id === a.id && x.connected))
    await wait(1500)
    const lastOf = (id: string) => (ofType(c, 'hello', id).pop() as { mount?: { npc?: string } } | undefined)?.mount?.npc
    const riders = [a.id, b.id].filter((id) => lastOf(id) === horse.npc)
    expect(riders).toEqual([b.id])
  })

  it('o cavaleiro desce e larga o cavalo: vale o ponto onde ele largou; um estranho não consegue mexer no cavalo', async () => {
    const { players } = await room(3)
    const [a, b, c] = players
    a.net.send(state(a.id, 10))
    await wait(200)
    a.net.send(hello(a.id, horse))
    await wait(200)
    c.got.length = 0
    b.net.send({ t: 'npcmove', zone: 'z1', id: horse.npc, x: 1, y: 1, dir: 'down' })
    await wait(300)
    expect(ofType(c, 'npcmove')).toEqual([])
    a.net.send(hello(a.id)) // desceu
    a.net.send({ t: 'npcmove', zone: 'z1', id: horse.npc, x: 77, y: 88, dir: 'left' })
    await wait(300)
    expect(ofType(c, 'npcmove')).toHaveLength(1)
    expect(ofType(c, 'npcmove')[0]).toMatchObject({ x: 77, y: 88 })
  })
})

describe('limite de pessoas e mestre fora', () => {
  it('sala cheia: o de fora espera e entra quando alguém sai', async () => {
    const master = node('M', true, { maxPeers: 2 })
    const [a, b, c] = ['P1', 'P2', 'P3'].map((id) => node(id))
    for (const p of [a, b, c]) p.net.setLive(true)
    await wait(6000)
    expect(master.net.connected).toHaveLength(2)
    expect(codes()).toContain('VT-SALA-012')
    const out = [a, b, c].find((p) => p.net.status !== 'online')!
    const inn = [a, b, c].find((p) => p.net.status === 'online')!
    inn.net.dispose()
    await until(() => out.net.status === 'online', 60_000)
    expect(out.net.status).toBe('online')
  })

  it('o jogador entra depressa quando o mestre aparece (não espera o pedido seguinte)', async () => {
    const p = node('P1')
    p.net.setLive(true)
    await wait(60_000) // sem mestre: pedidos cada vez mais espaçados
    const master = node('M', true)
    await until(() => p.net.status === 'online', 10_000)
    expect(p.net.status).toBe('online')
    void master
  })

  it('duas abas de mestre: a mais velha dorme, e acorda se a mais nova some', async () => {
    const { master, players } = await room(2)
    const m2 = node('M', true, { tag: 'M-aba2' })
    await until(() => master.net.issue === 'dormant', 10_000)
    expect(master.net.issue).toBe('dormant')
    m2.net.dispose()
    await wait(90_000)
    expect(master.net.issue).toBeNull()
    await until(() => online(players) && master.net.connected.filter((c) => c.connected).length === 2, 60_000)
    expect(online(players)).toBe(true)
  })
})
