import { FREED_GRACE_MS } from './protocol'

// ────────────────────────────────────────────────────────
// Lista de quem está no mapa, do ponto de vista do MESTRE (a fonte da verdade da sala em tempo real).
// É uma classe sem timers nem rede: o relógio entra por parâmetro, então dá pra testar sozinha.
//
//  • hello  = quem é cada boneco (jogadores, o do mestre e os NPCs que ele controla); chega a quem entra.
//  • estado = a última posição de cada um (quem entra no meio da sessão já vê todo mundo no lugar certo).
//  • fantasma = quem caiu continua no mapa por um prazo; se voltar antes, nada pisca nem duplica.
//  • montaria = quem conduz (ou vai na garupa de) qual animal; primeiro a pedir fica com a vaga.
// ────────────────────────────────────────────────────────

export interface SeenState {
  zone: string
  x: number
  y: number
  dir: string
  /** JSON da mensagem, pra reenviar a quem entra. */
  data: string
}

export interface MountClaim {
  uid: string
  npc: string
  seat: 'drive' | 'back'
  at: number
}

/** Um animal ficou sem cavaleiro (ele saiu do mapa sem descer): fica onde o cavaleiro estava. */
export interface Release {
  npc: string
  zone: string
  x: number
  y: number
  dir: string
  /** Quem o montava. */
  by: string
}

export type ClaimResult =
  /** Sem montaria (e nada solto). */
  | { kind: 'none'; released?: MountClaim }
  /** `yielded`: fantasmas (quem caiu) que estavam na vaga e a cederam a quem está aqui. */
  | { kind: 'ok'; yielded?: string[] }
  /** Já tem alguém nela: quem pediu depois fica sem. */
  | { kind: 'denied'; holder: string; npc: string }
  /** O mestre (um NPC dele) tomou a vaga: os jogadores que estavam nela descem. */
  | { kind: 'revoked'; victims: string[]; npc: string }

const isNpcPeer = (id: string) => id.startsWith('npc:')

export class MasterRoster {
  private readonly hellos = new Map<string, string>()
  private readonly states = new Map<string, SeenState>()
  /** id → desde quando está sem ligação (ainda no mapa, esperando voltar). */
  private readonly ghosts = new Map<string, number>()
  private readonly claims = new Map<string, MountClaim>()
  /** `${quem}|${animal}` → quando soltou a montaria. */
  private readonly freed = new Map<string, number>()

  // ── Quem está no mapa ──────────────────────────────

  setHello(id: string, data: string) {
    this.hellos.set(id, data)
    this.ghosts.delete(id)
  }

  has(id: string) { return this.hellos.has(id) }
  helloOf(id: string) { return this.hellos.get(id) }
  ids(): string[] { return [...this.hellos.keys()] }
  entries(): [string, string][] { return [...this.hellos] }
  get size() { return this.hellos.size }

  /** Guarda a posição de quem já se anunciou (de quem não se anunciou, não). */
  setState(id: string, s: Omit<SeenState, 'data'>, data: string): boolean {
    if (!this.hellos.has(id)) return false
    this.states.set(id, { ...s, data })
    return true
  }

  stateOf(id: string): SeenState | undefined { return this.states.get(id) }
  statesOf(skip?: string): SeenState[] {
    return [...this.states].filter(([id]) => id !== skip && this.hellos.has(id)).map(([, s]) => s)
  }

  /** Troca o JSON do hello de alguém (por exemplo, sem a montaria), mantendo-o no mapa. */
  rewriteHello(id: string, data: string) {
    if (this.hellos.has(id)) this.hellos.set(id, data)
  }

  // ── Fantasmas ──────────────────────────────────────

  /** A ligação dele caiu: continua no mapa por um prazo. */
  markLost(id: string, now: number) {
    if (this.hellos.has(id) && !this.ghosts.has(id)) this.ghosts.set(id, now)
  }

  /** Voltou (ou o mestre ouviu falar dele de novo). */
  revive(id: string) { this.ghosts.delete(id) }

  isGhost(id: string) { return this.ghosts.has(id) }

  /** Desde quando está sem ligação (se for fantasma). */
  ghostSince(id: string): number | undefined { return this.ghosts.get(id) }

  /** O nome que o boneco anunciou. */
  nameOf(id: string): string | undefined {
    try { const n = (JSON.parse(this.hellos.get(id) ?? 'null') as { name?: unknown } | null)?.name; return typeof n === 'string' ? n : undefined } catch { return undefined }
  }

  /** Entradas guardadas de uma sessão anterior (o mestre recarregou): somem se ninguém as anunciar de novo dentro do prazo. */
  restore(known: Record<string, string>, now: number, states: Record<string, string> = {}) {
    for (const [id, data] of Object.entries(known)) {
      if (typeof data !== 'string' || this.hellos.has(id)) continue
      // só vale um hello legível, do próprio id
      try {
        const h = JSON.parse(data) as { t?: unknown; id?: unknown } | null
        if (!h || h.t !== 'hello' || h.id !== id) continue
      } catch { continue }
      this.hellos.set(id, data)
      this.ghosts.set(id, now)
      // quem estava montado continua com a vaga (ninguém monta no cavalo dele enquanto ele não volta ou some)
      try {
        const m = (JSON.parse(data) as { mount?: { npc?: unknown; seat?: unknown } }).mount
        if (m && typeof m.npc === 'string' && m.npc) this.claims.set(id, { uid: id, npc: m.npc, seat: m.seat === 'back' ? 'back' : 'drive', at: now })
      } catch { /* hello ilegível: sem vaga */ }
      const raw = states[id]
      if (typeof raw !== 'string') continue
      try {
        const s = JSON.parse(raw) as { zone?: unknown; x?: unknown; y?: unknown; dir?: unknown }
        if (typeof s.zone === 'string' && typeof s.x === 'number' && typeof s.y === 'number') {
          this.states.set(id, { zone: s.zone, x: s.x, y: s.y, dir: typeof s.dir === 'string' ? s.dir : 'down', data: raw })
        }
      } catch { /* posição ilegível: o boneco só aparece quando mandar a nova */ }
    }
  }

  /** Pra guardar no navegador do mestre: a última posição de cada um. */
  snapshotStates(): Record<string, string> {
    const out: Record<string, string> = {}
    for (const [id, s] of this.states) if (this.hellos.has(id)) out[id] = s.data
    return out
  }

  /** Entradas que vieram de uma sessão guardada e ninguém reafirmou ainda. */
  ghostIds(): string[] { return [...this.ghosts.keys()] }

  /** Descarta de uma vez o que veio de uma sessão guardada de OUTRA sala (a sala foi fechada e aberta de novo). */
  dropGhosts() {
    for (const id of [...this.ghosts.keys()]) {
      this.hellos.delete(id)
      this.states.delete(id)
      this.claims.delete(id)
    }
    this.ghosts.clear()
  }

  /** Quem está fantasma há mais que `graceMs`. */
  expired(now: number, graceMs: number): string[] {
    const out: string[] = []
    for (const [id, since] of this.ghosts) if (now - since >= graceMs) out.push(id)
    return out
  }

  /** Tira do mapa. Devolve o animal que o cavaleiro deixou sem dono (pra ficar onde ele estava). */
  remove(id: string, now: number): Release | null {
    const had = this.hellos.delete(id)
    const state = this.states.get(id)
    this.states.delete(id)
    this.ghosts.delete(id)
    const claim = this.claims.get(id)
    this.claims.delete(id)
    if (!had && !claim) return null
    if (!claim || claim.seat !== 'drive') return null
    this.freed.set(`${id}|${claim.npc}`, now)
    if (!state) return null
    return { npc: claim.npc, zone: state.zone, x: state.x, y: state.y, dir: state.dir, by: id }
  }

  // ── Montaria ───────────────────────────────────────

  /**
   * `id` anunciou o que está montando agora (`mount` vazio = a pé). O primeiro a pedir uma vaga fica com ela;
   * um NPC do mestre (`npc:…`) tem prioridade sobre jogadores.
   */
  claim(id: string, mount: { npc: string; seat?: string } | undefined, now: number, priority = isNpcPeer(id)): ClaimResult {
    const mine = this.claims.get(id)
    if (!mount) {
      if (!mine) return { kind: 'none' }
      this.claims.delete(id)
      this.freed.set(`${id}|${mine.npc}`, now)
      return { kind: 'none', released: mine }
    }
    const seat: MountClaim['seat'] = mount.seat === 'back' ? 'back' : 'drive'
    if (mine && mine.npc === mount.npc && mine.seat === seat) return { kind: 'ok' }
    const zone = this.states.get(id)?.zone ?? null
    const rivals: MountClaim[] = []
    const yielded: string[] = []
    for (const c of [...this.claims.values()]) {
      if (c.uid === id || c.npc !== mount.npc || c.seat !== seat) continue
      const other = this.states.get(c.uid)?.zone ?? null
      // em zonas diferentes o mesmo id é outro animal (cada zona tem os seus NPCs)
      if (zone && other && zone !== other) continue
      // quem caiu da rede não segura a vaga contra quem está aqui: cede (se voltar, reanuncia e encontra a vaga ocupada)
      if (this.ghosts.has(c.uid)) { this.claims.delete(c.uid); yielded.push(c.uid); continue }
      rivals.push(c)
    }
    if (rivals.length > 0) {
      if (priority) {
        // quem perdeu a vaga desce: a mensagem de "larguei o animal" dele não vale (o animal agora é de outro)
        for (const r of rivals) this.claims.delete(r.uid)
        if (mine) this.freed.set(`${id}|${mine.npc}`, now)
        this.claims.set(id, { uid: id, npc: mount.npc, seat, at: now })
        return { kind: 'revoked', victims: [...rivals.map((r) => r.uid), ...yielded], npc: mount.npc }
      }
      return { kind: 'denied', holder: rivals[0].uid, npc: mount.npc }
    }
    if (mine) this.freed.set(`${id}|${mine.npc}`, now)
    this.claims.set(id, { uid: id, npc: mount.npc, seat, at: now })
    return yielded.length ? { kind: 'ok', yielded } : { kind: 'ok' }
  }

  claimOf(id: string): MountClaim | undefined { return this.claims.get(id) }

  /** Quem está montado no animal `npc` (conduzindo), se alguém estiver. */
  riderOf(npc: string): string | null {
    for (const c of this.claims.values()) if (c.npc === npc && c.seat === 'drive') return c.uid
    return null
  }

  /**
   * Esse jogador pode mexer no NPC `npc` (largar o animal onde desceu, levar ele pra outra zona)? Só quem
   * está nele (ou acabou de descer: a mensagem de "desci" chega junto com a de "larguei o cavalo").
   */
  mayMove(uid: string, npc: string, now: number): boolean {
    const c = this.claims.get(uid)
    if (c && c.npc === npc) return true
    const at = this.freed.get(`${uid}|${npc}`)
    return at !== undefined && now - at <= FREED_GRACE_MS
  }

  /** O mestre mexeu no animal `npc` (largou, levou pra outra zona): quem o montava como NPC dele não o monta mais. */
  npcMoved(npc: string, now: number) {
    for (const c of [...this.claims.values()]) {
      if (c.npc === npc && isNpcPeer(c.uid)) {
        this.claims.delete(c.uid)
        this.freed.set(`${c.uid}|${npc}`, now)
      }
    }
  }

  /** Esquece as montarias soltas há tempo (chamado de vez em quando). */
  tidy(now: number) {
    for (const [k, at] of this.freed) if (now - at > FREED_GRACE_MS * 4) this.freed.delete(k)
  }

  /** Pra guardar no navegador do mestre: só os hellos (as posições chegam de novo). */
  snapshotKnown(): Record<string, string> {
    return Object.fromEntries(this.hellos)
  }

  clear() {
    this.hellos.clear()
    this.states.clear()
    this.ghosts.clear()
    this.claims.clear()
    this.freed.clear()
  }
}
