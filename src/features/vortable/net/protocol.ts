// ────────────────────────────────────────────────────────
// Vocabulário da rede do Vortable: tipos, constantes e pequenas ferramentas. Fica separado
// de VortableNet.ts (que tem a lógica) pra o arquivo da rede não virar um bloco só; quem
// importa de './VortableNet' continua funcionando (ele reexporta tudo isto).
// ────────────────────────────────────────────────────────

/** Versão da conversa da rede: jogador e mestre precisam estar na mesma. */
export const NET_PROTO = 2

export interface Signal {
  kind: 'join' | 'offer' | 'answer' | 'ice' | 'version' | 'replaced' | 'master' | 'leave' | 'full'
  from?: string
  to?: string
  /** Aba do jogador (cada aba/aparelho tem a sua). */
  sid?: string
  /** Tentativa de conexão (oferta/resposta/ICE de outra tentativa são ignorados). */
  nid?: string
  /** Aba do mestre. */
  msid?: string
  /** Quando a aba entrou (a mais nova vale). */
  at?: number
  v?: number
  via?: 'rtc' | 'relay'
  name?: string
  sdp?: string
  candidate?: RTCIceCandidateInit
}

export interface Signaling {
  send(payload: Signal): void
  subscribe(handler: (payload: Signal) => void): () => void
}

/** Pacote da reserva: de quem ('M' = mestre, senão a aba do jogador), pra quem e as mensagens. */
export interface RelayPayload { from: string; to: string; b: string[] }
export interface RelayHandle {
  /** false = o canal ainda não está pronto (nada foi mandado). */
  send(payload: RelayPayload): boolean
  close(): void
}
/** Abre o canal reserva `mesa:<campanha>:<sufixo>`. */
export type RelayFactory = (suffix: string, on: { message(p: RelayPayload): void; status(ok: boolean, detail?: string): void }) => RelayHandle

/** Quem está conectado: jogando (com boneco no mundo) ou só assistindo. */
export type NetRole = 'player' | 'spectator'
export type NetCommand = 'spectate' | 'play'
export type NetTransport = 'direto' | 'reserva'

export interface NetPeerInfo {
  id: string
  name: string
  connected: boolean
  role: NetRole
  via: NetTransport
  /** Ida e volta das mensagens (ms); null = ainda sem medida. */
  rtt: number | null
  /** Sem ligação desde quando (ms, relógio do navegador); só quando `connected` é false. */
  since?: number
}

export type NetStatus = 'off' | 'connecting' | 'online'
/** Por que o jogador parou de tentar entrar. */
export type NetIssue = 'kicked' | 'replaced' | 'version' | 'dormant' | null
export type DoorAnswer = 'ok' | 'no' | 'timeout' | 'lost'

/** Um jogador quer atravessar uma saída: o mestre decide. */
export interface DoorInfo {
  from: string
  fromName: string
  to: string
  toName: string
  /** Nome da saída (o que está escrito no portal). */
  via: string
}

/** O pedido como o mestre recebe: de quem é e o id da pergunta. */
export interface DoorRequest extends DoorInfo {
  peerId: string
  id: string
  name: string
}

/**
 * O que o mestre guarda no navegador pra a sala sobreviver a ele recarregar a página: a "época" da sala,
 * quem estava no mapa (o último hello de cada boneco), as zonas mudadas, o ambiente ao vivo.
 */
export interface NetSnapshot {
  /** Identifica a sala (o liveId da sessão): igual enquanto a sala existe, mesmo com o mestre indo e voltando. */
  epoch: string
  envs: unknown[]
  /** id do boneco → JSON do último hello. */
  known: Record<string, string>
  /** id do boneco → JSON da última posição. */
  states?: Record<string, string>
  /** zona → número da última mudança. */
  zoneSeq: [string, number][]
  seq: number
  at: number
}

export interface NetStore {
  load(): NetSnapshot | null
  save(snapshot: NetSnapshot): void
  /** A sala acabou (o mestre encerrou a sessão): esquece o que guardou. */
  clear?(): void
}

// ── Tempos (ms) ────────────────────────────────────────

export const TICK_MS = 1000
export const PING_MS = 2000
/** Jogador: nada do mestre por isso = a ligação caiu. */
export const MASTER_SILENCE_MS = 12_000
/** Mestre: nada do jogador por isso = ele caiu (o boneco vira "fantasma"). */
export const PEER_SILENCE_MS = 10_000
/** Jogador: oferta recebida e a ligação não abriu nisso = desiste e pede de novo. */
export const NEGOTIATE_MS = 15_000
export const MASTER_NEGOTIATE_MS = 25_000
/** Mestre: um join da mesma aba logo depois da oferta = a oferta ainda está chegando. */
export const OFFER_FRESH_MS = 4000
/** Conexão "instável" por mais que isso = a outra ponta foi embora. */
export const DROP_GRACE_MS = 6000
/** Jogador: sem resposta do mestre depois disso, a saída é negada. */
export const DOOR_TIMEOUT_MS = 90_000
/** Jogador: espera entre os pedidos de entrada (cresce a cada tentativa seguida, com sorteio pra ninguém pedir junto). */
export const JOIN_WAITS_MS = [350, 1200, 2200, 3500, 5500, 8000, 12_000, 15_000]
/** Ligações diretas que falharam seguidas até passar pra reserva. */
export const RELAY_AFTER_FAILS = 2
export const ROSTER_MS = 6000
export const BEACON_MS = 20_000
/** Mestre recém-chegado: avisa que voltou com mais frequência (os jogadores caídos entram na hora). */
export const BEACON_FAST_MS = 3000
/** Mestre dormente: sem sinal da aba mais nova por tanto tempo, acorda e reassume. */
export const DORMANT_WAKE_MS = 50_000
/** Relógios de aparelhos diferentes nunca batem; `at` além disso no futuro é lixo ou forjado (ver REV-004 em arquitetura.md). */
export const CLOCK_SKEW_MS = 120_000
/** Mestre sem a época da sessão (ainda lendo o banco): não aceita entradas por até isso. */
export const EPOCH_WAIT_MS = 5_000
export const BEACON_FAST_FOR_MS = 30_000
export const SLOW_RTT_MS = 800
export const SLOW_WARN_EVERY_MS = 5 * 60_000
export const RELIABLE_MAX_BUFFER = 4_000_000
export const FAST_MAX_BUFFER = 64_000
export const RELAY_FAST_MS = 150
export const RELAY_MAX_QUEUE = 500
export const REPLAY_MIN_MS = 1500
export const WHO_FORWARD_MS = 5000
/**
 * Quem cai some do mapa só depois disso (se voltar antes, continua no mesmo lugar, sem piscar nem duplicar).
 * Sair de propósito (botão Sair, fechar a aba), ser tirado pelo mestre ou ser substituído por outra aba some na hora.
 */
export const GHOST_MS = 25_000
/** Pessoas ao mesmo tempo na sala (além disso, quem chega espera uma vaga). */
export const MAX_PEERS = 32
/** Uma mensagem maior que isso (bytes) vinda de um jogador é descartada. */
export const MAX_MSG_BYTES = 160_000
/** Quanto tempo depois de soltar uma montaria o jogador ainda pode mexer nela (a mensagem de descer chega depois do aviso). */
export const FREED_GRACE_MS = 15_000

let idCounter = 0
export const newId = (n = 12): string => {
  const raw = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID().replace(/-/g, '')
    : `${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}${(idCounter++).toString(36)}`
  return raw.slice(0, n)
}
export const errText = (err: unknown) => (err instanceof Error ? err.message : String(err)).slice(0, 200)
export const rtcAvailable = () => typeof RTCPeerConnection !== 'undefined'

/**
 * Relógio da rede. Numa aba em segundo plano o navegador atrasa os timers da página (até 1 por minuto),
 * e sem o ping o outro lado achava que a pessoa tinha caído; o relógio de um Web Worker não é atrasado.
 */
export function startTicker(fn: () => void, ms: number): () => void {
  if (typeof Worker !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    try {
      const url = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms})`], { type: 'text/javascript' }))
      const worker = new Worker(url)
      worker.onmessage = () => fn()
      return () => { worker.terminate(); URL.revokeObjectURL(url) }
    } catch { /* sem Worker: timer comum */ }
  }
  const timer = window.setInterval(fn, ms)
  return () => window.clearInterval(timer)
}

/**
 * Número de ordem das mensagens de posição: sobe sempre (relógio do remetente, nunca repete), então o
 * canal rápido (sem ordem garantida) não faz o boneco voltar pra trás com um pacote atrasado.
 */
export function makeSeq(): () => number {
  let last = 0
  return () => (last = Math.max(last + 1, Date.now()))
}

/** A mensagem de posição `q` é mais velha (ou repetida) que a última já vista `last`? Relógio que voltou muito = recomeçou, vale. */
export function isStaleSeq(q: unknown, last: number | undefined): boolean {
  if (typeof q !== 'number' || last === undefined) return false
  return q <= last && last - q < 10_000
}
