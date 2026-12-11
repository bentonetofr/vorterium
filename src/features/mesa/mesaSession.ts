import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from '../../shared/lib/supabase'
import { peekHandoff } from '../vortable/pip/pipStore'
import { vtError, vtResolve } from '../vortable/errors/vtErrors'
import type { VtCode } from '../vortable/errors/catalog'
import { createRoomPort, ROOM_MAX_ABSENT_MS, type RoomPort, type RoomRow } from '../vortable/room/roomService'

// ────────────────────────────────────────────────────────
// Mesa: a "cena" que os jogadores veem no Vortable, estilo OBS. O mestre
// escolhe (jogo ao vivo, tela preta, pausa, uma imagem/mapa, um título) e
// todos veem na hora. O Supabase Realtime (canal privado "mesa:<campanha>",
// só membros) leva o estado do mestre pros jogadores:
//
//   jogador → viewer-join {viewerId, name}   "estou aqui"
//   mestre  → state {stage}                  a cena atual (e a resposta ao "estou aqui");
//                                            liveId só existe depois que o mestre LIBERA o Vortable;
//                                            ao vivo, repetido a cada 15 s (sinal de vida do mestre);
//                                            stage.away = o mestre saiu da página: a sala CONTINUA esperando ele
//                                            stage.closed = o mestre encerrou a sessão DE PROPÓSITO (a única coisa que fecha a sala)
//
// A SALA é do mestre, não da página dele: sair, recarregar, trocar de aparelho ou fechar o navegador não
// derruba os jogadores. Ela fica guardada (1) no navegador do mestre (localStorage), (2) no banco (tabela
// vortable_salas, migration 20240254; sem ela, só (1) e (3)) e (3) nos próprios jogadores, que respondem
// "room?" de um mestre que chegou sem lembrar de nada. O mestre só decide "não há nada ao vivo" depois de
// perguntar a esses três lugares; antes disso, fica calado (nunca derruba ninguém por não saber).
//
// Outras abas do mestre (o site aberto junto com o Vortable) só espelham a sessão
// ao vivo: não respondem aos jogadores nem encerram nada.
//
// E no canal "mesa-aviso:<campanha>" (que os jogadores escutam de todas
// as campanhas deles, em qualquer página), o mestre manda, enquanto o
// Vortable está liberado:
//   live {liveId, masterName} / ended {liveId} — e responde "status?".
//
// Sem o Vortable liberado pelo mestre, `liveId` é null (o botão de entrar dos
// jogadores fica travado) e a cena volta pro jogo.
// ────────────────────────────────────────────────────────

/** O que os jogadores veem agora. */
export type MesaScene =
  | { kind: 'game' }
  | { kind: 'black' }
  | { kind: 'pause' }
  | { kind: 'image'; id: string; url: string; name: string }
  | { kind: 'title'; title: string; subtitle: string }
  /** Câmera de conversa: os dois personagens (ids de jogador ou de NPC) lado a lado, de frente, e quem fala em destaque. Ninguém move o boneco. */
  | { kind: 'talk'; left: string; right: string | null; speaker: 'left' | 'right' }

export type SceneKind = MesaScene['kind']

/** Quem está em cena na câmera de conversa (esquerda e, se houver, direita). */
export function talkIds(scene: MesaScene): string[] | null {
  return scene.kind === 'talk' ? [scene.left, ...(scene.right ? [scene.right] : [])] : null
}

/** Documento (carta ou livro) na mesa — e a página aberta, num livro. (Guardado pra entrar no Vortable.) */
export interface MesaDocRef {
  id:    string
  title: string
  /** Página aberta do livro (0 = capa, n = página n — igual em qualquer tela); numa folha, sempre 0. */
  page:  number
}

/**
 * Espectadores (jogadores que não estão em jogo e só assistem): o mestre liga/desliga,
 * libera ou não a câmera livre e escolhe o "foco" que a câmera do mestre mostra.
 */
export interface SpectateRules {
  allow: boolean
  /** Câmera livre liberada (ligada por padrão). */
  free:  boolean
  /** Id do jogador que os espectadores em "câmera do mestre" acompanham (null = nenhum). */
  focus: string | null
}

export const DEFAULT_SPECTATE: SpectateRules = { allow: true, free: true, focus: null }

export interface MesaStage {
  /** Id da sessão do mestre (Vortable aberto); null = ninguém ao vivo. */
  liveId:   string | null
  /** Mundo que o mestre abriu por último (muda: os jogadores relêem os mundos na hora). */
  worldId:  string | null
  scene:    MesaScene
  document: MesaDocRef | null
  spectate: SpectateRules
  /** O mestre saiu da página sem encerrar (recarregando): a sessão espera ele voltar. */
  away?:    boolean
  /** O mestre encerrou a sessão de propósito: só isso tira os jogadores da sala. */
  closed?:  boolean
  /** Junto de `closed`: o id da sessão que está sendo encerrada (quem está em outra sessão ignora). */
  closes?:  string
}

export interface MesaSnapshot {
  channelError: string | null
  stage:        MesaStage
  /** O mestre está com o Vortable aberto. */
  live:         boolean
  /** Jogador: o mestre sumiu (recarregando a página, ou sem notícias dele há um tempo). */
  masterAway:   boolean
}

export const GAME_SCENE: MesaScene = { kind: 'game' }
export const EMPTY_STAGE: MesaStage = { liveId: null, worldId: null, scene: GAME_SCENE, document: null, spectate: DEFAULT_SPECTATE }

export const EMPTY_SNAPSHOT: MesaSnapshot = { channelError: null, stage: EMPTY_STAGE, live: false, masterAway: false }

/** Mestre: o estado é reenviado a cada tanto (os jogadores sabem que ele continua lá). */
const HEARTBEAT_MS = 15_000
/** Jogador: sem notícia do mestre por isso = ele sumiu (aviso; a sessão continua). */
const SILENT_MS = 40_000
/** Mestre: sinal de vida da sala no banco (a data "visto por último" que o jogador confere). */
const DB_BEAT_MS = 30_000
/** Mestre recém-chegado: quanto espera a resposta dos jogadores ("room?") antes de dizer que não há nada ao vivo. */
const ADOPT_WAIT_MS = 2_000
/** Mestre recém-chegado: quanto espera o banco antes de seguir sem ele. */
const DB_READ_TIMEOUT_MS = 3_000
/** Jogador: sem nenhuma notícia do mestre depois de entrar no canal, olha a sala no banco. */
const PLAYER_DB_CHECK_MS = 4_000
/** Jogador: com o mestre fora, de tempos em tempos confere no banco se a sala ainda existe. */
const PLAYER_RECHECK_MS = 30_000
/** Jogador: só responde "room?" se ouviu o mestre nesse tempo (evita ressuscitar uma sala que o jogador perdeu o fim). */
const REPLY_FRESH_MS = 30 * 60_000

const resumeKey = (campaignId: string) => `vt:mesa-live:${campaignId}`

/** Mestre: a sessão ao vivo guardada neste navegador (pra continuar depois de recarregar, voltar ou fechar o navegador). */
function loadResume(campaignId: string): MesaStage | null {
  for (const read of [() => localStorage, () => sessionStorage]) {
    try {
      const raw = read().getItem(resumeKey(campaignId))
      if (!raw) continue
      const saved = JSON.parse(raw) as { stage?: unknown; at?: number }
      if (typeof saved.at !== 'number' || Date.now() - saved.at > ROOM_MAX_ABSENT_MS) continue
      const stage = parseStage(saved.stage)
      if (stage?.liveId && !stage.closed) return { ...stage, away: false }
    } catch { /* este storage não existe ou está bloqueado: tenta o outro */ }
  }
  return null
}

function saveResume(campaignId: string, stage: MesaStage | null) {
  for (const get of [() => localStorage, () => sessionStorage]) {
    try {
      const st = get()
      if (stage?.liveId) st.setItem(resumeKey(campaignId), JSON.stringify({ stage: { ...stage, away: false }, at: Date.now() }))
      else st.removeItem(resumeKey(campaignId))
    } catch { /* sem este storage: os outros lugares (banco, jogadores) lembram da sala */ }
  }
}

interface SessionOptions {
  campaignId: string
  userId:     string
  name:       string
  isMaster:   boolean
  /** Mestre: avisa os jogadores que a Mesa está aberta (só a página do Vortable faz isso). */
  announce:   boolean
  /** Mestre: continua de uma sessão que já estava no ar (a telinha e a página do Vortable se passam a sessão). */
  resume?:    MesaStage
  /** A sala no banco (nos testes, uma de mentira). Padrão: a tabela vortable_salas; sem ela, a sala fica só no navegador e nos jogadores. */
  room?:      RoomPort
  /** Falhas do canal vão pra central de erros do Vortable (página do Vortable e telinha do mestre). */
  report?:    boolean
  onChange:   (snapshot: MesaSnapshot) => void
}

type Payload = Record<string, unknown>

const MAX_TITLE = 120
const MAX_SUBTITLE = 240

function newId(): string {
  return crypto.randomUUID().slice(0, 8)
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')

/** Confere uma cena vinda da rede (o canal é só de membros, mas a forma não é garantida). */
function parseScene(raw: unknown): MesaScene {
  const s = (raw ?? {}) as Payload
  switch (s.kind) {
    case 'black': return { kind: 'black' }
    case 'pause': return { kind: 'pause' }
    case 'image':
      return typeof s.url === 'string' && s.url
        ? { kind: 'image', id: text(s.id, 80), url: s.url, name: text(s.name, 200) }
        : GAME_SCENE
    case 'title': return { kind: 'title', title: text(s.title, MAX_TITLE), subtitle: text(s.subtitle, MAX_SUBTITLE) }
    case 'talk': {
      if (typeof s.left !== 'string' || !s.left) return GAME_SCENE
      const right = typeof s.right === 'string' && s.right ? s.right.slice(0, 80) : null
      return { kind: 'talk', left: s.left.slice(0, 80), right, speaker: s.speaker === 'right' && right ? 'right' : 'left' }
    }
    default: return GAME_SCENE
  }
}

function parseStage(raw: unknown): MesaStage | null {
  if (typeof raw !== 'object' || raw === null || !('liveId' in raw)) return null
  const s = raw as Payload
  return {
    liveId:   typeof s.liveId === 'string' ? s.liveId : null,
    worldId:  typeof s.worldId === 'string' ? s.worldId : null,
    scene:    parseScene(s.scene),
    document: (s.document as MesaDocRef | null | undefined) ?? null,
    spectate: parseSpectate(s.spectate),
    ...(s.away === true ? { away: true } : {}),
    ...(s.closed === true ? { closed: true } : {}),
    ...(typeof s.closes === 'string' ? { closes: s.closes.slice(0, 40) } : {}),
  }
}

function parseSpectate(raw: unknown): SpectateRules {
  const s = (raw ?? {}) as Payload
  return {
    allow: s.allow !== false,
    free:  s.free !== false,
    focus: typeof s.focus === 'string' && s.focus ? s.focus.slice(0, 80) : null,
  }
}

export class MesaSession {
  private readonly opts: SessionOptions
  private readonly myId: string
  private channel: RealtimeChannel | null = null
  private aviso:   RealtimeChannel | null = null
  private disposed = false
  /** O canal da Mesa está assinado agora (a conversa do multiplayer só sai com ele). */
  private joined = false
  private everJoined = false
  private attempt = 0
  private retryTimer = 0
  private readonly timer: number
  private snap: MesaSnapshot = { ...EMPTY_SNAPSHOT }
  private readonly signalHandlers = new Set<(payload: Payload) => void>()
  /** Jogador: última notícia do mestre, e desde quando ele saiu da página. */
  private lastStateAt = Date.now()
  private awaySince = 0
  /** Mestre: saiu da página sem encerrar (recarregando): não avisa que acabou. */
  private suspended = false
  /** Mestre sem o Vortable nesta aba: última vez que a aba com o Vortable ao vivo mandou o estado. */
  private otherLiveAt = 0
  private lastHeartbeat = 0
  private readonly room: RoomPort
  /** Mestre (aba do Vortable): já sabe se há sessão ao vivo (lembrou de uma, ou perguntou e ninguém tem). Antes disso, fica calado. */
  private ready = false
  private pendingJoin = false
  private adopting = false
  /** Mestre: id da última sessão que o banco diz ter sido encerrada (resposta de jogador com esse id é recusada). */
  private closedId: string | null = null
  private adoptTimer = 0
  private lastDbBeat = 0
  private openedAt = 0
  private dbWarned = false
  /** Jogador: quando entrou no canal e quando conferiu o banco pela última vez. */
  private joinedAt = 0
  /** Jogador: o mestre deu notícia desde que entrei no canal (a sala está sendo confirmada por ele). */
  private heard = false
  private lastDbCheck = 0
  private dbChecking = false

  constructor(opts: SessionOptions) {
    this.opts = opts
    this.myId = `${opts.userId}:${newId()}`
    this.room = opts.room ?? createRoomPort(opts.campaignId)
    if (opts.isMaster) {
      // a telinha passou a sessão pra cá, ou esta aba recarregou (ou o navegador fechou) no meio de uma sessão ao vivo
      const resume = opts.resume ?? (opts.announce ? loadResume(opts.campaignId) : null)
      if (resume) {
        this.snap = { ...EMPTY_SNAPSHOT, stage: { ...resume, away: false }, live: Boolean(resume.liveId) }
        this.openedAt = Date.now()
      }
      this.ready = !opts.announce || Boolean(resume?.liveId)
    }
    this.timer = window.setInterval(() => this.onTick(), 5_000)
  }

  get snapshot(): MesaSnapshot {
    return this.snap
  }

  private update(patch: Partial<MesaSnapshot>) {
    if (this.disposed) return
    const next = { ...this.snap, ...patch }
    next.live = Boolean(next.stage.liveId)
    // o mestre reenvia o estado a cada jogador que entra: se nada mudou, ninguém precisa redesenhar
    if (
      !this.opts.isMaster && next.channelError === this.snap.channelError && next.masterAway === this.snap.masterAway
      && JSON.stringify(next.stage) === JSON.stringify(this.snap.stage)
    ) return
    this.snap = next
    if (this.opts.isMaster && this.opts.announce) saveResume(this.opts.campaignId, next.stage)
    this.opts.onChange(next)
  }

  private send(event: string, payload: Payload = {}) {
    if (!this.channel || !this.joined) return
    void this.channel.send({ type: 'broadcast', event, payload })
  }

  private report(code: VtCode, opts: Parameters<typeof vtError>[1] = {}) {
    if (this.opts.report) vtError(code, { campaignId: this.opts.campaignId, ...opts })
  }

  // ── Ciclo de vida ──────────────────────────────────────

  async connect(): Promise<void> {
    if (this.disposed) return
    try {
      // Canais privados: o Realtime confere a policy com o token do usuário.
      await supabase.realtime.setAuth()
    } catch (err) {
      this.failed('VT-SALA-001', err instanceof Error ? err.message : String(err))
      return
    }
    if (this.disposed) return

    const topic = `mesa:${this.opts.campaignId}`
    // o supabase-js devolve o MESMO canal pra um nome igual: o da página anterior (ainda fechando) sai antes,
    // senão o subscribe nele não faz nada e a sala nunca abre
    const stale = supabase.getChannels().find((c) => c.topic === `realtime:${topic}`)
    if (stale) await supabase.removeChannel(stale).catch(() => 'error')
    if (this.disposed) return

    const channel = supabase.channel(topic, {
      config: { private: true, broadcast: { self: false } },
    })
    this.channel = channel

    // conversa de conexão do multiplayer do Vortable (ver VortableNet)
    channel.on('broadcast', { event: 'rtc' }, ({ payload }) => {
      for (const handler of this.signalHandlers) handler((payload ?? {}) as Payload)
    })

    if (this.opts.isMaster) {
      channel.on('broadcast', { event: 'viewer-join' }, () => {
        if (this.opts.announce) {
          // ainda não sei se há sessão ao vivo: calado (dizer "nada ao vivo" sem saber derrubaria os jogadores)
          if (!this.ready) { this.pendingJoin = true; return }
          this.sendState()
          return
        }
        // outra aba do mestre está com o Vortable ao vivo: ela responde (esta responderia "nada ao vivo" e derrubaria os jogadores).
        // Aba que só espelha nunca afirma que a sala acabou: só responde se sabe de uma sala.
        window.setTimeout(() => {
          if (!this.disposed && this.snap.stage.liveId && Date.now() - this.otherLiveAt > SILENT_MS) this.sendState()
        }, 1500)
      })
      if (this.opts.announce) {
        // jogadores respondem com a sala que conhecem (ver adopt)
        channel.on('broadcast', { event: 'room' }, ({ payload }) => this.onRoomReply(payload as Payload | null))
        void this.connectAviso()
      }
    } else {
      // um mestre que chegou sem lembrar de nada pergunta se alguém conhece a sala
      channel.on('broadcast', { event: 'room?' }, () => this.replyRoom())
    }
    channel.on('broadcast', { event: 'state' }, ({ payload }) => {
      const stage = parseStage((payload as Payload | null)?.stage)
      if (!stage) return
      if (!this.opts.isMaster) {
        this.lastStateAt = Date.now()
        this.heard = true
        // "nada ao vivo" sem o aviso de encerramento NÃO fecha a sala de quem está dentro: só o mestre fecha, de propósito
        // (e só vale o encerramento DESTA sessão: o do id certo)
        if (!stage.liveId && this.snap.stage.liveId && (!stage.closed || stage.closes !== this.snap.stage.liveId)) {
          this.update({ masterAway: true })
          return
        }
        this.awaySince = stage.away ? (this.awaySince || Date.now()) : 0
        this.update({ stage, masterAway: !!stage.away && Boolean(stage.liveId) })
        return
      }
      // estado mandado por OUTRA aba do mestre
      if (this.opts.announce) {
        // a outra aba (o site) pôs ou tirou um documento da mesa desta sessão
        if (stage.liveId && stage.liveId === this.snap.stage.liveId && JSON.stringify(stage.document) !== JSON.stringify(this.snap.stage.document)) {
          this.update({ stage: { ...this.snap.stage, document: stage.document } })
        }
        return
      }
      // esta aba só espelha a sessão ao vivo da outra
      if (stage.liveId) { this.otherLiveAt = Date.now(); this.update({ stage: { ...stage, away: false } }) }
      else if (this.otherLiveAt || (stage.closed && stage.closes === this.snap.stage.liveId)) { this.otherLiveAt = 0; this.update({ stage }) }
    })

    channel.subscribe((status, err) => {
      if (this.disposed || this.channel !== channel) return
      if (status === 'SUBSCRIBED') {
        this.joined = true
        this.everJoined = true
        this.attempt = 0
        vtResolve('sala')
        this.update({ channelError: null })
        if (this.opts.isMaster && this.opts.announce) {
          // reconectou (ou recarregou) no meio de uma sessão liberada: manda o estado de novo
          if (this.snap.stage.liveId) { this.sendState(); this.beatRoom(true) }
          else if (!this.ready && !this.adopting) void this.adopt()
        } else if (this.opts.isMaster) {
          // aba do site (só espelha): se a sala está aberta sem o mestre (ele saiu do Vortable), mostra isso, em vez de "nada ao vivo"
          void this.mirrorRoom()
          this.send('viewer-join', { viewerId: this.myId, name: this.opts.name })
        } else {
          // jogador (ou outra aba do mestre): pede o estado atual
          this.joinedAt = Date.now()
          this.heard = false
          this.send('viewer-join', { viewerId: this.myId, name: this.opts.name })
        }
        return
      }
      this.joined = false
      const detail = `${status}${err ? `: ${err.message}` : ''}`
      if (status === 'CHANNEL_ERROR') {
        // o próprio supabase-js tenta de novo; aqui só avisa
        const denied = /unauthori[sz]ed|permission|not allowed|denied|rls/i.test(err?.message ?? '')
        this.report(denied ? 'VT-PERM-001' : this.everJoined ? 'VT-SALA-002' : 'VT-SALA-001', { key: 'sala', detail })
        this.update({ channelError: 'Sem conexão com a sessão. Tentando de novo…' })
      } else if (status === 'TIMED_OUT') {
        this.report('VT-SALA-003', { key: 'sala', detail })
        this.update({ channelError: 'A sessão demorou a responder. Tentando de novo…' })
      } else if (status === 'CLOSED') {
        // fechou sem a gente pedir (o servidor encerrou o canal): abre outro
        this.failed('VT-SALA-002', detail)
      }
    })
  }

  /** O canal não abriu ou fechou: avisa e tenta de novo, cada vez esperando mais (até 30 s). */
  private failed(code: VtCode, detail: string) {
    if (this.disposed) return
    this.joined = false
    this.report(code, { key: 'sala', detail })
    this.update({ channelError: 'Sem conexão com a sessão. Tentando de novo…' })
    const old = this.channel
    this.channel = null
    if (old) void supabase.removeChannel(old).catch(() => 'error')
    window.clearTimeout(this.retryTimer)
    const wait = Math.min(30_000, 1000 * 2 ** this.attempt) + Math.random() * 1000
    this.attempt++
    this.retryTimer = window.setTimeout(() => { void this.connect() }, wait)
  }

  private onTick() {
    if (this.disposed) return
    const now = Date.now()
    if (this.opts.isMaster) {
      // sinal de vida pros jogadores (e a sessão guardada fica fresca, pra continuar se a aba recarregar)
      if (this.opts.announce && this.snap.stage.liveId && !this.suspended && now - this.lastHeartbeat >= HEARTBEAT_MS) {
        this.lastHeartbeat = now
        this.sendState()
        saveResume(this.opts.campaignId, this.snap.stage)
        this.beatRoom(false)
      }
      return
    }
    // jogador sem notícia nenhuma do mestre desde que entrou no canal: a sala pode estar de pé com o mestre fora, e o banco sabe
    if (!this.snap.live && this.joined && this.joinedAt && !this.heard && now - this.joinedAt > PLAYER_DB_CHECK_MS && !this.lastDbCheck) {
      void this.checkRoom()
      return
    }
    if (!this.snap.live) return
    // sala sem sinal do mestre há mais de 12 h (abandonada, ninguém a fechou): vale como fechada também para quem está dentro
    if (now - this.lastStateAt > ROOM_MAX_ABSENT_MS) { this.closeForPlayer(); return }
    // o mestre saiu da página (ou ficou sem rede): a sala CONTINUA até ele fechar. Sem notícia dele há um tempo: avisa, e de vez em
    // quando confere no banco se ele não a encerrou enquanto este jogador estava fora do ar
    const silent = now - this.lastStateAt > SILENT_MS
    if ((silent || this.awaySince) && now - this.lastDbCheck >= PLAYER_RECHECK_MS) void this.checkRoom()
    if (silent !== this.snap.masterAway && !this.awaySince) this.update({ masterAway: silent })
  }

  // ── A sala além da página do mestre ────────────────────

  /** Linha da sala pro banco. */
  private roomRow() {
    const st = this.snap.stage
    const { away: _a, ...stage } = st
    void _a
    return {
      liveId: st.liveId, masterId: this.opts.userId, openedAt: st.liveId ? (this.openedAt || Date.now()) : null,
      closedAt: st.liveId ? null : Date.now(), stage: stage as unknown as Record<string, unknown>,
    }
  }

  /** Mestre: guarda a sala no banco (a abertura, o encerramento, uma mudança de cena e o sinal de vida). */
  private beatRoom(force: boolean) {
    if (!this.opts.isMaster || !this.opts.announce || this.suspended) return
    const now = Date.now()
    if (!force && now - this.lastDbBeat < DB_BEAT_MS) return
    this.lastDbBeat = now
    void this.room.write(this.roomRow()).then((ok) => {
      if (ok || this.dbWarned || this.disposed) return
      this.dbWarned = true
      this.report('VT-SALA-014', { detail: 'sem a tabela vortable_salas (migration 20240254) ou sem permissão', popup: false })
    })
  }

  private roomToStage(row: RoomRow): MesaStage | null {
    if (!row.liveId || Date.now() - row.seenAt > ROOM_MAX_ABSENT_MS) return null
    const stage = parseStage({ ...row.stage, liveId: row.liveId })
    return stage && !stage.closed ? { ...stage, away: true } : null
  }

  /** Mestre que chegou sem lembrar de nada: pergunta ao banco e aos jogadores se havia uma sala, antes de dizer que não há. */
  private async adopt() {
    if (this.adopting || this.ready || this.disposed) return
    this.adopting = true
    try {
      const read = await Promise.race([
        this.room.read(),
        new Promise<{ ok: false; reason: string }>((r) => window.setTimeout(() => r({ ok: false, reason: 'tempo esgotado' }), DB_READ_TIMEOUT_MS)),
      ])
      if (this.disposed || this.ready) return
      if (read.ok && read.room) {
        const stage = this.roomToStage(read.room)
        if (stage) { this.adoptStage(stage); return }
        if (!read.room.liveId) {
          // o banco SABE que a sessão foi encerrada de propósito: não pergunta aos jogadores (um que perdeu o aviso ainda guarda a
          // sessão velha e a ressuscitaria) e não aceita resposta com o id dela
          const closes = read.room.stage.closes
          this.closedId = typeof closes === 'string' ? closes : null
          this.finishAdopt(null)
          return
        }
      }
      // o banco não sabe (ou não existe): pergunta aos jogadores, que guardam a sala que viram
      this.send('room?', {})
      this.adoptTimer = window.setTimeout(() => this.finishAdopt(null), ADOPT_WAIT_MS)
    } catch {
      this.finishAdopt(null)
    }
  }

  private onRoomReply(payload: Payload | null) {
    if (this.ready || this.disposed || !this.opts.announce) return
    const stage = parseStage(payload?.stage)
    if (stage?.liveId && !stage.closed && stage.liveId !== this.closedId) this.adoptStage({ ...stage, away: false })
  }

  private adoptStage(stage: MesaStage) {
    window.clearTimeout(this.adoptTimer)
    this.ready = true
    this.openedAt = Date.now()
    this.update({ stage: { ...stage, away: false } })
    this.afterReady()
    this.sendAviso('live', { liveId: stage.liveId, masterName: this.opts.name })
    this.beatRoom(true)
  }

  private finishAdopt(stage: MesaStage | null) {
    if (this.ready || this.disposed) return
    if (stage) { this.adoptStage(stage); return }
    this.ready = true
    this.afterReady()
  }

  private afterReady() {
    if (this.pendingJoin) { this.pendingJoin = false; this.sendState() }
  }

  /** Aba do mestre que só espelha: acha a sala que ele deixou aberta (guardada no navegador ou no banco) e a mostra como "sem o mestre". */
  private async mirrorRoom() {
    if (this.snap.stage.liveId || this.disposed) return
    let stage: MesaStage | null = loadResume(this.opts.campaignId)
    if (!stage) {
      const read = await this.room.read().catch(() => null)
      if (read?.ok && read.room) stage = this.roomToStage(read.room)
    }
    if (!stage || this.disposed || this.snap.stage.liveId) return
    this.update({ stage: { ...stage, away: true }, masterAway: true })
  }

  /** Jogador com a sala velha ou vazia: olha o banco (a sala pode estar de pé com o mestre fora, ou ter sido encerrada sem ele ouvir). */
  private async checkRoom() {
    if (this.dbChecking || this.disposed || this.opts.isMaster) return
    this.dbChecking = true
    this.lastDbCheck = Date.now()
    try {
      const read = await this.room.read()
      if (this.disposed || !read.ok) return
      const row = read.room
      if (!this.snap.stage.liveId) {
        // sem notícia do mestre: se o banco diz que a sala está de pé, o jogador entra e espera ele
        const stage = row ? this.roomToStage(row) : null
        if (stage && !this.heard) this.update({ stage, masterAway: true })
      } else if (!row || !row.liveId || row.liveId !== this.snap.stage.liveId) {
        // o mestre encerrou (ou abriu outra) enquanto este jogador estava fora do ar
        if (row && row.liveId) {
          const stage = this.roomToStage(row)
          if (stage) { this.update({ stage, masterAway: true }); return }
        }
        if (row) this.closeForPlayer()
      }
    } finally {
      this.dbChecking = false
    }
  }

  private closeForPlayer() {
    this.report('VT-SALA-013', { popup: false })
    this.awaySince = 0
    this.update({ stage: { ...this.snap.stage, liveId: null, away: false, closed: true, scene: GAME_SCENE }, masterAway: false })
  }

  /** Jogador: um mestre recém-chegado pergunta se alguém conhece a sala. */
  private replyRoom() {
    const st = this.snap.stage
    if (!st.liveId || st.closed || Date.now() - this.lastStateAt > REPLY_FRESH_MS) return
    window.setTimeout(() => {
      if (!this.disposed && this.snap.stage.liveId === st.liveId) this.send('room', { stage: this.snap.stage })
    }, Math.random() * 400)
  }

  /** Mestre saindo da página sem encerrar (recarregar, fechar a aba): os jogadores esperam ele voltar. */
  suspend(): void {
    if (this.disposed) return
    if (this.opts.isMaster && this.opts.announce && this.snap.stage.liveId) {
      this.suspended = true
      saveResume(this.opts.campaignId, this.snap.stage)
      this.send('state', { stage: { ...this.snap.stage, away: true } })
      // o banco guarda que o mestre saiu agora (jogadores que entrarem depois leem a sala de lá)
      void this.room.write(this.roomRow())
    }
    this.dispose()
  }

  dispose(): void {
    if (this.disposed) return
    // Sair da página (trocar de tela, fechar a telinha, recarregar) NUNCA encerra a sala: os jogadores esperam o mestre voltar.
    // Quem encerra é só o botão "Encerrar sessão" (setLive(false)).
    if (this.opts.isMaster && !this.suspended && !peekHandoff(this.opts.campaignId)) {
      if (this.snap.stage.liveId && this.opts.announce) {
        saveResume(this.opts.campaignId, this.snap.stage)
        this.send('state', { stage: { ...this.snap.stage, away: true } })
        void this.room.write(this.roomRow())
      } else if (!this.snap.stage.liveId && this.snap.stage.document) {
        // o mestre saiu com um documento na mesa: ele some da tela de todos (senão ficaria preso lá)
        this.snap = { ...this.snap, stage: { ...this.snap.stage, document: null } }
        this.sendState()
      }
    }
    this.disposed = true
    window.clearInterval(this.timer)
    window.clearTimeout(this.retryTimer)
    window.clearTimeout(this.adoptTimer)
    if (this.channel) void supabase.removeChannel(this.channel).catch(() => 'error')
    if (this.aviso) void supabase.removeChannel(this.aviso).catch(() => 'error')
    this.channel = null
    this.aviso = null
    this.joined = false
    if (this.opts.report) vtResolve('sala')
  }

  // ── Sinalização do multiplayer (WebRTC) ────────────────

  signal(payload: Payload) {
    this.send('rtc', payload)
  }

  onSignal(handler: (payload: Payload) => void): () => void {
    this.signalHandlers.add(handler)
    return () => { this.signalHandlers.delete(handler) }
  }

  // ── Mestre: sessão e cena ──────────────────────────────

  /**
   * Mestre: libera (ou encerra) o Vortable pros jogadores. Liberado, o botão
   * de entrar deles destrava e eles recebem o aviso "Ao vivo".
   */
  setLive(on: boolean): void {
    if (!this.opts.isMaster) return
    // a aba do site (que só espelha) pode ENCERRAR uma sala que o mestre deixou aberta, mas não abrir sessão
    if (!this.opts.announce && on) return
    const liveId = this.snap.stage.liveId
    if (on === Boolean(liveId)) return
    if (on) {
      // abrir a sessão é uma decisão do mestre: vale mais que qualquer "será que havia uma sala?"
      window.clearTimeout(this.adoptTimer)
      this.ready = true
      this.pendingJoin = false
      this.openedAt = Date.now()
      const stage = { ...this.snap.stage, liveId: newId(), closed: false, away: false }
      this.update({ stage })
      this.sendState()
      this.sendAviso('live', { liveId: stage.liveId, masterName: this.opts.name })
      this.beatRoom(true)
    } else {
      // o único jeito de a sala acabar: o mestre encerra de propósito
      this.update({ stage: { ...this.snap.stage, liveId: null, scene: GAME_SCENE, closed: true, closes: liveId ?? undefined, away: false } })
      this.sendState()
      this.sendAviso('ended', { liveId })
      saveResume(this.opts.campaignId, null)
      this.lastDbBeat = 0
      void this.room.write(this.roomRow())
    }
  }

  private setStage(patch: Partial<MesaStage>) {
    if (!this.opts.isMaster) return
    this.update({ stage: { ...this.snap.stage, ...patch } })
    this.sendState()
  }

  /** Troca o que os jogadores veem (vale na hora pra todos). */
  setScene(scene: MesaScene): void {
    this.setStage({ scene })
  }

  /** Mestre: abriu este mundo (avisa os jogadores além do banco). */
  setWorldId(worldId: string | null): void {
    this.setStage({ worldId })
  }

  /** Mestre: regras dos espectadores (liga/desliga, câmera livre, foco). */
  setSpectate(patch: Partial<SpectateRules>): void {
    this.setStage({ spectate: { ...this.snap.stage.spectate, ...patch } })
  }

  showDocument(doc: MesaDocRef): void {
    this.setStage({ document: doc })
  }

  hideDocument(): void {
    this.setStage({ document: null })
  }

  /** Virou a página do livro na mesa: vira pra todos. */
  setDocumentPage(page: number): void {
    const doc = this.snap.stage.document
    if (!doc || doc.page === page) return
    this.setStage({ document: { ...doc, page } })
  }

  private sendState() {
    this.send('state', { stage: this.snap.stage })
  }

  private async connectAviso() {
    const topic = `mesa-aviso:${this.opts.campaignId}`
    const stale = supabase.getChannels().find((c) => c.topic === `realtime:${topic}`)
    if (stale) await supabase.removeChannel(stale).catch(() => 'error')
    if (this.disposed) return
    const aviso = supabase.channel(topic, {
      config: { private: true, broadcast: { self: false } },
    })
    this.aviso = aviso
    // Jogador que abriu o site agora pergunta se tem algo rolando.
    aviso.on('broadcast', { event: 'status?' }, () => {
      if (this.snap.stage.liveId) this.sendAviso('live', { liveId: this.snap.stage.liveId, masterName: this.opts.name })
    })
    aviso.subscribe((status) => {
      // voltou depois de cair no meio de uma sessão: avisa de novo quem está pelo site
      if (status === 'SUBSCRIBED' && this.snap.stage.liveId && !this.disposed) this.sendAviso('live', { liveId: this.snap.stage.liveId, masterName: this.opts.name })
    })
  }

  private sendAviso(event: 'live' | 'ended', payload: Payload) {
    if (!this.aviso) return
    void this.aviso.send({ type: 'broadcast', event, payload: { ...payload, campaignId: this.opts.campaignId } })
  }
}
