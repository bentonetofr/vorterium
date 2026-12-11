// Supabase de mentira só com o Realtime (canais de broadcast em memória) pra testar a sessão da Mesa.
// Uso nos testes:   vi.mock('../../../shared/lib/supabase', () => import('./fakeSupabase'))

type Cb = (msg: { payload: unknown }) => void
type StatusCb = (status: string, err?: { message: string }) => void

export class FakeChannel {
  readonly topic: string
  readonly tag: string
  joined = false
  removed = false
  private readonly handlers = new Map<string, Cb[]>()
  private statusCb: StatusCb | null = null
  constructor(private readonly hub: FakeHub, name: string) {
    this.topic = `realtime:${name}`
    this.tag = hub.currentTag
  }
  on(_type: string, filter: { event: string }, cb: Cb) {
    const list = this.handlers.get(filter.event) ?? []
    list.push(cb)
    this.handlers.set(filter.event, list)
    return this
  }
  subscribe(cb: StatusCb) {
    this.statusCb = cb
    queueMicrotask(() => {
      if (this.removed) return
      if (this.hub.failJoin) { cb('CHANNEL_ERROR', { message: 'falha de teste' }); return }
      this.joined = true
      cb('SUBSCRIBED')
    })
    return this
  }
  send(msg: { type: string; event: string; payload: unknown }) {
    if (this.removed || !this.joined) return Promise.resolve('error')
    this.hub.sent.push({ tag: this.tag, topic: this.topic, event: msg.event })
    if (this.hub.cut.has(this.tag)) return Promise.resolve('ok')
    for (const other of this.hub.channels) {
      if (other === this || other.topic !== this.topic || !other.joined || other.removed) continue
      if (this.hub.cut.has(other.tag)) continue
      const list = other.handlers.get(msg.event) ?? []
      for (const cb of list) queueMicrotask(() => { if (!other.removed) cb({ payload: structuredClone(msg.payload) }) })
    }
    return Promise.resolve('ok')
  }
  /** Derruba o canal pelo servidor. */
  kill(status = 'CLOSED') {
    this.joined = false
    this.statusCb?.(status)
  }
}

export class FakeHub {
  readonly channels: FakeChannel[] = []
  /** Pra marcar de quem é o próximo canal criado (os testes mudam antes de conectar cada sessão). */
  currentTag = 'x'
  readonly cut = new Set<string>()
  readonly sent: { tag: string; topic: string; event: string }[] = []
  failJoin = false
  reset() {
    this.channels.length = 0
    this.cut.clear()
    this.sent.length = 0
    this.failJoin = false
    this.currentTag = 'x'
  }
}

export const hub = new FakeHub()

export const supabase = {
  realtime: { setAuth: async () => {} },
  // cada navegador (tag) tem o seu cliente: só os canais da própria tag aparecem
  getChannels: () => hub.channels.filter((c) => !c.removed && c.tag === hub.currentTag),
  channel: (name: string) => {
    const ch = new FakeChannel(hub, name)
    hub.channels.push(ch)
    return ch
  },
  removeChannel: async (ch: FakeChannel) => { ch.removed = true; ch.joined = false; return 'ok' },
}

export const uniqueChannel = (base: string) => base
