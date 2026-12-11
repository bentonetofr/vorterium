import { MAX_MSG_BYTES } from './protocol'
import type { MasterRoster, MountClaim } from './roster'

// ────────────────────────────────────────────────────────
// Quem manda em quê. Toda mensagem do jogo que um jogador manda passa por aqui no MESTRE, antes de ser
// repassada: o que o jogador não pode mandar é descartado (e vira o código VT-SYNC-007 pro mestre).
//
//   hello / state / bye / react   só do próprio boneco (o id tem que ser o do jogador da ligação)
//   npcmove                       só do animal em que ele está montado (ou acabou de descer): largar o animal onde desceu
//   env / zone / teleport         só do mestre
//   o resto                       descartado
//
// Pura: recebe a lista (MasterRoster) e o relógio, e devolve o veredito.
// ────────────────────────────────────────────────────────

export type Vet =
  | {
    ok: true
    /** O que repassar aos outros (pode ser diferente do que chegou: sem a montaria negada, sem campos que o jogador não manda). */
    data: string
    msg: Record<string, unknown>
    /** Pediu uma montaria que já tem dono: o hello foi repassado sem ela e o jogador precisa descer. */
    denied?: { holder: string; npc: string }
    /** Desceu de uma montaria (o hello veio sem ela). */
    released?: MountClaim
    /** Fantasmas que estavam na montaria e a cederam: o mestre refaz o "hello" deles sem ela. */
    yielded?: string[]
  }
  | { ok: false; why: string }

/** O id é do próprio jogador da ligação? (o boneco dele, ou a câmera de espectador/telinha dele) */
const ownId = (uid: string, id: unknown): boolean =>
  typeof id === 'string' && (id === uid || id === `spec:${uid}` || id.startsWith('pip:'))

export function vetPlayerMessage(
  uid: string,
  msg: Record<string, unknown>,
  data: string,
  roster: MasterRoster,
  now: number,
  /** O mestre grava os pontos dos animais mexidos pelos jogadores (o motor dele não precisa gravar de novo). */
  persisting: boolean,
): Vet {
  if (data.length > MAX_MSG_BYTES) return { ok: false, why: `mensagem grande demais (${Math.round(data.length / 1000)} KB)` }
  const t = msg.t
  switch (t) {
    case 'hello': {
      if (msg.id !== uid) return { ok: false, why: `hello com o id de outro (${String(msg.id).slice(0, 40)})` }
      const mt = msg.mount as { npc?: unknown; seat?: unknown } | undefined
      const mount = mt && typeof mt.npc === 'string' && mt.npc ? { npc: mt.npc, seat: typeof mt.seat === 'string' ? mt.seat : undefined } : undefined
      const res = roster.claim(uid, mount, now)
      if (res.kind === 'denied') {
        const { mount: _drop, ...rest } = msg
        void _drop
        return { ok: true, data: JSON.stringify(rest), msg: rest, denied: { holder: res.holder, npc: res.npc } }
      }
      return {
        ok: true, data, msg,
        ...(res.kind === 'none' && res.released ? { released: res.released } : {}),
        ...(res.kind === 'ok' && res.yielded ? { yielded: res.yielded } : {}),
      }
    }
    case 'state':
      return msg.id === uid ? { ok: true, data, msg } : { ok: false, why: `posição com o id de outro (${String(msg.id).slice(0, 40)})` }
    case 'bye':
      return ownId(uid, msg.id) ? { ok: true, data, msg } : { ok: false, why: `bye com o id de outro (${String(msg.id).slice(0, 40)})` }
    case 'react':
      return ownId(uid, msg.id) ? { ok: true, data, msg } : { ok: false, why: 'reação com o id de outro' }
    case 'npcmove': {
      const id = typeof msg.id === 'string' ? msg.id : ''
      if (!id || !roster.mayMove(uid, id, now)) return { ok: false, why: `moveu o NPC ${id.slice(0, 40)} sem estar montado nele` }
      // o jogador só larga o animal: quem monta um NPC nele é o mestre
      const { steed: _s, rides: _r, saved: _v, ...rest } = msg
      void _s; void _r; void _v
      const out = persisting ? { ...rest, saved: true } : rest
      return { ok: true, data: JSON.stringify(out), msg: out }
    }
    case 'env':
    case 'zone':
    case 'teleport':
      return { ok: false, why: `"${String(t)}" só o mestre pode mandar` }
    default:
      return { ok: false, why: `mensagem desconhecida (${String(t).slice(0, 20)})` }
  }
}
