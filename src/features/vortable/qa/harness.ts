import { vi } from 'vitest'
import { VortableNet, type RelayFactory, type RelayPayload, type Signal, type Signaling } from '../net/VortableNet'

// ────────────────────────────────────────────────────────
// Bancada de testes cruéis da rede do Vortable (QA).
//
//  • World: a "internet" de mentira. Sala (sinalização) e reserva (canais do Supabase) em memória, com defeitos
//    ajustáveis: atraso, perda, duplicação, embaralhamento, pessoas cortadas e a reserva fora do ar.
//  • FakeRtc: um RTCPeerConnection de mentira (o Node não tem), pra exercitar também a ligação DIRETA
//    (abre, falha, cai, trava) e a troca pra reserva.
//  • Harness: mestre + jogadores, cada um com um "jogo" mínimo (quem eu vejo no mapa) e um registro do que aconteceu.
//
// Tudo roda com relógio falso (vi.useFakeTimers): `h.wait(ms)` anda o tempo.
// ────────────────────────────────────────────────────────

type Handler = (p: Signal) => void
type RelayOn = Parameters<RelayFactory>[1]

/** Sorteio repetível (os testes não podem depender da sorte). */
export function rng(seed = 12345) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface RelayEntry { tag: string; on: RelayOn; closed: boolean }

export class World {
  /** Quem está sem internet (nem manda nem recebe), por tag. */
  readonly cut = new Set<string>()
  latency = 0
  jitter = 0
  dup = 0
  drop = 0
  /** A reserva (Supabase) fora do ar: ninguém abre canal nem manda pacote. */
  relayDown = false
  readonly random = rng()
  readonly stats = { signals: 0, joins: 0, relayPackets: 0, relayMsgs: 0, relayBytes: 0, relayRefused: 0 }
  /** Cada pacote da reserva, na ordem em que saiu (pra provar ordem e volume). */
  readonly packets: { from: string; to: string; n: number; tag: string }[] = []
  rtc: FakeRtc | null = null
  private readonly room = new Set<{ tag: string; fn: Handler }>()
  readonly topics = new Map<string, Set<RelayEntry>>()

  /** Entrega com atraso, duplicação e perda. */
  private deliver(fn: () => void) {
    if (this.drop > 0 && this.random() < this.drop) return
    const copies = this.dup > 0 && this.random() < this.dup ? 2 : 1
    for (let i = 0; i < copies; i++) {
      const wait = this.latency + (this.jitter > 0 ? this.random() * this.jitter : 0)
      if (wait > 0) setTimeout(fn, wait)
      else queueMicrotask(fn)
    }
  }

  signaling(tag: string): Signaling {
    return {
      send: (p) => {
        if (this.cut.has(tag)) return
        this.stats.signals++
        if (p.kind === 'join') this.stats.joins++
        if (p.kind === 'offer' && p.sdp && p.to) this.rtc?.label(p.sdp, p.to)
        for (const s of this.room) {
          if (s.tag === tag) continue
          this.deliver(() => { if (!this.cut.has(s.tag)) s.fn(structuredClone(p)) })
        }
      },
      subscribe: (fn) => {
        const entry = { tag, fn }
        this.room.add(entry)
        return () => { this.room.delete(entry) }
      },
    }
  }

  relay(tag: string): RelayFactory {
    return (suffix, on) => {
      const set = this.topics.get(suffix) ?? new Set<RelayEntry>()
      this.topics.set(suffix, set)
      const entry: RelayEntry = { tag, on, closed: false }
      set.add(entry)
      queueMicrotask(() => { if (!entry.closed) on.status(!this.relayDown, this.relayDown ? 'CHANNEL_ERROR' : undefined) })
      return {
        send: (payload: RelayPayload) => {
          if (entry.closed || this.cut.has(tag) || this.relayDown) { this.stats.relayRefused++; return false }
          this.stats.relayPackets++
          this.stats.relayMsgs += payload.b.length
          this.stats.relayBytes += payload.b.reduce((s, x) => s + x.length, 0)
          this.packets.push({ from: payload.from, to: payload.to, n: payload.b.length, tag })
          for (const other of set) {
            if (other === entry) continue
            this.deliver(() => { if (!other.closed && !this.cut.has(other.tag)) other.on.message(structuredClone(payload)) })
          }
          return true
        },
        close: () => { entry.closed = true; set.delete(entry) },
      }
    }
  }

  /** A reserva cai ou volta pra todo mundo que já está nela. */
  setRelayDown(down: boolean) {
    this.relayDown = down
    for (const set of this.topics.values()) for (const e of set) e.on.status(!down, down ? 'CHANNEL_ERROR' : undefined)
  }

  /** O servidor fecha o canal de uma pessoa (status CLOSED). */
  closeRelayFor(tag: string) {
    for (const set of this.topics.values()) for (const e of set) if (e.tag === tag) e.on.status(false, 'CLOSED')
  }

  /** Cola um pacote cru num canal (alguém mal-intencionado, ou um cliente com defeito). */
  inject(suffix: string, payload: unknown, exceptTag?: string) {
    for (const e of this.topics.get(suffix) ?? []) if (e.tag !== exceptTag) e.on.message(payload as RelayPayload)
  }

  injectSignal(p: Partial<Signal> & { kind: Signal['kind'] }, exceptTag?: string) {
    for (const s of this.room) if (s.tag !== exceptTag) s.fn(structuredClone(p) as Signal)
  }

  /** Quantos estão com este canal aberto agora. */
  topicSize(suffix: string) {
    return this.topics.get(suffix)?.size ?? 0
  }

  openTopics() {
    return [...this.topics.entries()].filter(([, s]) => s.size > 0).map(([k, s]) => `${k}:${s.size}`)
  }
}

// ────────────────────────────────────────────────────────
// RTCPeerConnection de mentira
// ────────────────────────────────────────────────────────

/** ok = abre; fail = ICE falha; stuck = ICE em "checking" pra sempre; hang = nem começa o ICE. */
type Policy = 'ok' | 'fail' | 'hang' | 'stuck'

class FakeDC {
  readyState: 'connecting' | 'open' | 'closed' = 'connecting'
  bufferedAmount = 0
  onopen: (() => void) | null = null
  onclose: (() => void) | null = null
  onmessage: ((e: { data: string }) => void) | null = null
  peer: FakeDC | null = null
  constructor(readonly label: string, readonly owner: FakePC) {}
  send(data: string) {
    if (this.readyState !== 'open') throw new Error('InvalidStateError: canal fechado')
    const peer = this.peer
    const rtc = this.owner.rtc
    if (!peer || rtc.dead(this.owner.uid)) return
    // o canal rápido (sem retransmissão) pode perder
    if (this.label === 'vortable-fast' && rtc.fastLoss > 0 && rtc.random() < rtc.fastLoss) return
    rtc.sent++
    queueMicrotask(() => { if (peer.readyState === 'open' && !rtc.dead(this.owner.uid)) peer.onmessage?.({ data }) })
  }
  close() {
    if (this.readyState === 'closed') return
    this.readyState = 'closed'
    this.onclose?.()
    const peer = this.peer
    if (peer && peer.readyState !== 'closed') queueMicrotask(() => { if (peer.readyState !== 'closed') { peer.readyState = 'closed'; peer.onclose?.() } })
  }
}

class FakePC {
  readonly id = Math.random().toString(36).slice(2, 10)
  uid = ''
  localDescription: { type: string; sdp: string } | null = null
  remoteDescription: { type: string; sdp: string } | null = null
  connectionState: 'new' | 'connecting' | 'connected' | 'disconnected' | 'failed' | 'closed' = 'new'
  iceConnectionState = 'new'
  signalingState: 'stable' | 'have-local-offer' | 'have-remote-offer' = 'stable'
  onicecandidate: unknown = null
  onconnectionstatechange: (() => void) | null = null
  oniceconnectionstatechange: (() => void) | null = null
  ondatachannel: ((e: { channel: FakeDC }) => void) | null = null
  readonly channels: FakeDC[] = []
  peer: FakePC | null = null
  isOfferer = false
  readonly rtc: FakeRtc
  constructor() {
    this.rtc = FakeRtc.current!
    this.rtc.pcs.push(this)
  }
  createDataChannel(label: string) {
    this.isOfferer = true
    const dc = new FakeDC(label, this)
    this.channels.push(dc)
    return dc
  }
  async createOffer() { return { type: 'offer', sdp: `fake:${this.id}` } }
  async createAnswer() { return { type: 'answer', sdp: `fake:${this.id}` } }
  async setLocalDescription(d: { type: string; sdp: string }) {
    this.localDescription = d
    this.signalingState = d.type === 'offer' ? 'have-local-offer' : 'stable'
  }
  async setRemoteDescription(d: { type: string; sdp: string }) {
    if (this.rtc.failSetRemote) throw new Error('OperationError: SDP inválido')
    this.remoteDescription = d
    const other = this.rtc.pcs.find((p) => `fake:${p.id}` === d.sdp)
    if (d.type === 'offer') {
      this.signalingState = 'have-remote-offer'
      if (other) { this.peer = other; this.uid = other.uid }
    } else {
      this.signalingState = 'stable'
      if (other) { this.peer = other; other.peer = this }
      if (other) this.rtc.connect(other, this)
    }
  }
  async addIceCandidate() {}
  setState(s: FakePC['connectionState']) {
    if (this.connectionState === 'closed') return
    this.connectionState = s
    this.onconnectionstatechange?.()
  }
  close() {
    if (this.connectionState === 'closed') return
    this.connectionState = 'closed'
    for (const dc of this.channels) {
      if (dc.readyState === 'closed') continue
      dc.readyState = 'closed'
      const peer = dc.peer
      if (peer) queueMicrotask(() => { if (peer.readyState !== 'closed') { peer.readyState = 'closed'; peer.onclose?.() } })
    }
  }
}

export class FakeRtc {
  static current: FakeRtc | null = null
  readonly pcs: FakePC[] = []
  /** O que acontece com a ligação direta de cada jogador, a cada tentativa. */
  policy: (uid: string, attempt: number) => Policy = () => 'ok'
  readonly attempts = new Map<string, number>()
  /** Jogadores com os dados cortados (a ligação "abre" mas nada passa). */
  readonly cutUids = new Set<string>()
  fastLoss = 0
  failSetRemote = false
  sent = 0
  connectDelay = 100
  readonly random = rng(777)

  constructor(private readonly world: World) {
    world.rtc = this
  }

  static install(world: World): FakeRtc {
    const rtc = new FakeRtc(world)
    FakeRtc.current = rtc
    vi.stubGlobal('RTCPeerConnection', FakePC)
    return rtc
  }

  uninstall() {
    FakeRtc.current = null
    this.world.rtc = null
  }

  label(sdp: string, uid: string) {
    const pc = this.pcs.find((p) => `fake:${p.id}` === sdp)
    if (pc) pc.uid = uid
  }

  dead(uid: string) {
    return this.cutUids.has(uid)
  }

  connect(answerer: FakePC, offerer: FakePC) {
    const uid = offerer.uid
    const attempt = (this.attempts.get(uid) ?? 0) + 1
    this.attempts.set(uid, attempt)
    const mode = this.policy(uid, attempt)
    if (mode === 'hang') return
    if (mode === 'stuck') { setTimeout(() => { answerer.iceConnectionState = 'checking'; answerer.oniceconnectionstatechange?.() }, this.connectDelay); return }
    setTimeout(() => {
      if (offerer.connectionState === 'closed' || answerer.connectionState === 'closed') return
      if (mode === 'fail') {
        answerer.iceConnectionState = 'checking'
        answerer.oniceconnectionstatechange?.()
        answerer.setState('failed')
        offerer.setState('failed')
        return
      }
      answerer.setState('connected')
      offerer.setState('connected')
      for (const ch of offerer.channels) {
        const remote = new FakeDC(ch.label, answerer)
        ch.peer = remote
        remote.peer = ch
        answerer.channels.push(remote)
        answerer.ondatachannel?.({ channel: remote })
      }
      for (const ch of offerer.channels) {
        const remote = ch.peer!
        ch.readyState = 'open'
        remote.readyState = 'open'
        remote.onopen?.()
        ch.onopen?.()
      }
    }, this.connectDelay)
  }

  /** Derruba a ligação direta de um jogador: 'close' = o canal fecha; 'disconnect' = fica instável; 'fail' = falha. */
  breakLink(uid: string, how: 'close' | 'disconnect' | 'fail' = 'close') {
    for (const pc of this.pcs.filter((p) => p.uid === uid && p.connectionState !== 'closed')) {
      if (how === 'close') for (const dc of pc.channels) dc.close()
      else pc.setState(how === 'fail' ? 'failed' : 'disconnected')
    }
  }

  liveFor(uid: string) {
    return this.pcs.filter((p) => p.uid === uid && p.connectionState !== 'closed' && p.connectionState !== 'failed')
  }
}

// ────────────────────────────────────────────────────────
// Mestre + jogadores
// ────────────────────────────────────────────────────────

export const hello = (id: string, extra: Record<string, unknown> = {}) => ({ t: 'hello', id, name: `Nome ${id}`, appearance: { version: 2, slots: {} }, ...extra })
export const state = (id: string, x = 10, zone = 'z1') => ({ t: 'state', id, zone, x, y: 20, dir: 'down', anim: 'idle' })

export interface Peer {
  id: string
  tag: string
  isMaster: boolean
  net: VortableNet
  /** Tudo que o "jogo" desta pessoa recebeu, na ordem. */
  got: Record<string, unknown>[]
  /** Quem esta pessoa vê no mapa agora (hello põe, bye tira). */
  view: Set<string>
  helloCount: Map<string, number>
  byeCount: Map<string, number>
  /** Cada motivo (issue) que esta pessoa chegou a ter. */
  issues: Set<string>
  /** Cada status por onde passou, na ordem. */
  statuses: string[]
  opens: number
  /** Linha do tempo (ms desde o início do harness): o que o jogo recebeu (hello/bye) e cada mudança de status. */
  timeline: { at: number; what: string }[]
  /** O jogo manda o próprio boneco quando a ligação abre (como o NetHub.resync). */
  announce: boolean
}

export interface PeerOptions {
  tag?: string
  announce?: boolean
  zone?: string
  envStore?: { load(): unknown[]; save(list: unknown[]): void }
  name?: string
  /** Opções extras da rede (store, epoch, maxPeers, ghostMs...), repassadas ao VortableNet. */
  net?: Partial<ConstructorParameters<typeof VortableNet>[0]>
}

export class Harness {
  readonly world = new World()
  readonly peers: Peer[] = []
  readonly t0 = Date.now()
  zone = 'z1'

  /** Deixa os sorteios da própria rede (espera aleatória, ids de aba) repetíveis: o mesmo número dá a mesma história. */
  seedRandom(seed: number) {
    const r = rng(seed ^ 0x9e3779b9)
    vi.spyOn(Math, 'random').mockImplementation(r)
    let n = 0
    vi.stubGlobal('crypto', { randomUUID: () => `${(Math.floor(r() * 0xffffffff) >>> 0).toString(16).padStart(8, '0')}-${(n++).toString(16).padStart(4, '0')}-0000-0000-${(Math.floor(r() * 0xffffffff) >>> 0).toString(16).padStart(8, '0')}0000` })
  }

  /** Anda o relógio. */
  wait(ms: number) {
    return vi.advanceTimersByTimeAsync(ms)
  }

  /** Anda o relógio até a condição valer (no máximo `ms`); devolve quanto andou. */
  async until(ok: () => boolean, ms = 30_000, step = 250): Promise<number> {
    let t = 0
    while (t < ms && !ok()) { await this.wait(step); t += step }
    return t
  }

  makeNet(id: string, isMaster: boolean, o: PeerOptions = {}): Peer {
    const tag = o.tag ?? id
    const net = new VortableNet({
      selfId: id, name: o.name ?? `Nome ${id}`, isMaster, signaling: this.world.signaling(tag), relay: this.world.relay(tag),
      currentZone: () => o.zone ?? this.zone, envStore: o.envStore, ...(o.net ?? {}),
    })
    const p: Peer = {
      id, tag, isMaster, net, got: [], view: new Set(), helloCount: new Map(), byeCount: new Map(), issues: new Set(), statuses: [], opens: 0, timeline: [],
      announce: o.announce ?? true,
    }
    net.sink = (m) => {
      const msg = m as Record<string, unknown>
      p.got.push(msg)
      if (msg.t === 'hello' || msg.t === 'bye') p.timeline.push({ at: Date.now() - this.t0, what: `${msg.t} ${String(msg.id)}` })
      const mid = typeof msg.id === 'string' ? msg.id : ''
      if (msg.t === 'hello') { p.view.add(mid); p.helloCount.set(mid, (p.helloCount.get(mid) ?? 0) + 1) }
      else if (msg.t === 'bye') { p.view.delete(mid); p.byeCount.set(mid, (p.byeCount.get(mid) ?? 0) + 1) }
    }
    net.onChange = () => {
      if (net.issue) p.issues.add(net.issue)
      if (p.statuses[p.statuses.length - 1] !== net.status) { p.statuses.push(net.status); p.timeline.push({ at: Date.now() - this.t0, what: `status ${net.status}` }) }
    }
    net.onOpen = () => {
      p.opens++
      p.timeline.push({ at: Date.now() - this.t0, what: 'ligação aberta' })
      if (p.announce) { net.send(hello(id)); net.send({ t: 'who' }) }
    }
    this.peers.push(p)
    return p
  }

  /** O mestre; o "jogo" dele anuncia o boneco (como a página do mestre faz ao montar). */
  master(id = 'M', o: PeerOptions = {}): Peer {
    const p = this.makeNet(id, true, o)
    if (o.announce !== false) p.net.send(hello(id, { name: 'Mestre' }))
    return p
  }

  /** Um jogador; já procura o mestre. */
  player(id: string, o: PeerOptions & { live?: boolean } = {}): Peer {
    const p = this.makeNet(id, false, o)
    if (o.live !== false) p.net.setLive(true)
    return p
  }

  /** Mestre + n jogadores (P1…Pn), todos dentro. */
  async table(n = 5, o: { rtc?: boolean } = {}) {
    const master = this.master()
    const players = Array.from({ length: n }, (_, i) => this.player(`P${i + 1}`))
    await this.until(() => players.every((p) => p.net.status === 'online'), 30_000)
    await this.wait(1500)
    void o
    return { master, players }
  }

  /** O que o mestre vê conectado e aberto. */
  open(master: Peer) {
    return master.net.connected.filter((p) => p.connected).map((p) => p.id).sort()
  }

  /** Reiniciar a página do mestre: sai limpo (pagehide) e uma página nova assume com a mesma conta. */
  reloadMaster(old: Peer, o: PeerOptions = {}): Peer {
    old.net.dispose()
    return this.master(old.id, { tag: old.tag, ...o })
  }

  disposeAll() {
    for (const p of this.peers) p.net.dispose()
  }
}

/** Mensagens de um tipo que a pessoa recebeu. */
export const ofType = (p: Peer, t: string) => p.got.filter((m) => m.t === t)

/** Quem cada jogador deveria ver: todos os outros (e o mestre). */
export function expectedView(all: Peer[], me: Peer): string[] {
  return all.filter((o) => o !== me && !(o.net.status === 'off' && !o.isMaster)).map((o) => o.id).sort()
}
