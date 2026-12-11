import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// ────────────────────────────────────────────────────────
// REVISÃO: achados do revisor (REV-001, 003, 004), corrigidos pelo arquiteto na segunda rodada; ficam como regressão.
// eles passam enquanto o defeito existe e ficam VERMELHOS no dia em que alguém o corrigir (aí é só trocar `it.fails` por `it`).
// Ver docs/vortable/revisao.md (REV-00x).
// ────────────────────────────────────────────────────────

const errors = vi.hoisted(() => ({ list: [] as { code: string; opts: Record<string, unknown> }[] }))
vi.mock('../errors/vtErrors', () => ({
  vtError: (code: string, opts: Record<string, unknown> = {}) => { errors.list.push({ code, opts }) },
  vtResolve: () => {},
  setVtContext: () => {},
}))
vi.mock('../../../shared/lib/supabase', () => import('./fakeSupabase'))

import { MesaSession, type MesaSnapshot } from '../../mesa/mesaSession'
import type { RoomPort, RoomRead, RoomRow, RoomWrite } from '../room/roomService'
import { hub } from './fakeSupabase'
import { VortableNet, type RelayFactory, type RelayPayload, type Signal, type Signaling } from '../net/VortableNet'

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms)

// ── Sala da Mesa (mesaSession) ─────────────────────────

class FakeRoom implements RoomPort {
  row: RoomRow | null = null
  async read(): Promise<RoomRead> { return { ok: true, room: this.row ? structuredClone(this.row) : null } }
  async write(w: RoomWrite): Promise<boolean> {
    this.row = { liveId: w.liveId, masterId: w.masterId, openedAt: w.openedAt, closedAt: w.closedAt, seenAt: Date.now(), stage: structuredClone(w.stage) }
    return true
  }
}

interface Who { tag: string; session: MesaSession; readonly snap: MesaSnapshot }
const sessions: Who[] = []
function make(db: FakeRoom, userId: string, isMaster: boolean, tag = userId): Who {
  hub.currentTag = tag
  const who = { tag, get snap(): MesaSnapshot { return (this as unknown as Who).session.snapshot } } as unknown as Who
  who.session = new MesaSession({ campaignId: 'c1', userId, name: userId, isMaster, announce: isMaster, room: db, onChange: () => {} })
  sessions.push(who)
  return who
}
async function start(who: Who) {
  hub.currentTag = who.tag
  await who.session.connect()
  await wait(50)
}

describe('REV-001: sessão que o mestre ENCERROU não pode ressuscitar', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    ;(globalThis as unknown as { window: unknown }).window = globalThis
    hub.reset()
    sessions.length = 0
  })
  afterEach(() => {
    for (const s of sessions) s.session.dispose()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  // Um jogador que perdeu o aviso de encerramento (canal dele caiu na hora) ainda guarda a sessão velha. Quando o mestre recarrega
  // depois de encerrar (sem sessão guardada, de propósito), ele pergunta "room?" e esse jogador responde: o mestre "adota" a sessão
  // fechada e ela volta ao ar sozinha. O banco já dizia "fechada" e o mestre nem precisaria ter perguntado.
  it('mestre encerra, um jogador atrasado ainda guarda a sessão velha, o mestre recarrega: continua encerrada', async () => {
    const db = new FakeRoom()
    const master = make(db, 'M', true)
    await start(master)
    await wait(3000)
    master.session.setLive(true)
    const p1 = make(db, 'P1', false)
    await start(p1)
    await wait(500)
    expect(p1.snap.live).toBe(true)

    hub.cut.add('P1') // o canal do jogador cai justo na hora do encerramento
    master.session.setLive(false)
    await wait(500)
    expect(db.row?.liveId).toBeNull() // o banco sabe que fechou
    master.session.dispose()
    hub.cut.delete('P1')

    const back = make(db, 'M', true, 'M2') // recarregou: sem sessão guardada (foi apagada ao encerrar)
    await start(back)
    await wait(5000)
    expect(back.snap.live).toBe(false)
  })
})

// ── Rede (VortableNet): época das zonas ────────────────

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
      subscribe: (fn) => { const e = { id, fn }; this.room.add(e); return () => { this.room.delete(e) } },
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

describe('REV-003: a época das zonas tem que ser a mesma mesmo se o mestre ainda não sabe o id da sessão', () => {
  const nets: VortableNet[] = []
  beforeEach(() => { vi.useFakeTimers(); ;(globalThis as unknown as { window: unknown }).window = globalThis; vi.stubGlobal('navigator', { onLine: true }); errors.list = [] })
  afterEach(() => { for (const n of nets.splice(0)) n.dispose(); vi.useRealTimers(); vi.unstubAllGlobals() })

  // Mestre que chega a outro aparelho (sem sala guardada): os jogadores entram em 0,1 a 0,6 s, antes de o MesaSession ter lido o banco
  // (leitura até 3 s). `epochNow()` cai para o id da ABA (`msid`); quando o id da sessão aparece, a época muda e o próximo jogador que
  // reconectar recarrega a zona sem ninguém ter salvado nada.
  it('época que muda de "id da aba" para "id da sessão" não faz o jogador recarregar a zona numa reconexão', async () => {
    const web = new FakeNet()
    let live: string | null = null
    const master = new VortableNet({ selfId: 'M', name: 'M', isMaster: true, signaling: web.signaling('M'), relay: web.relay('M'), epoch: () => live })
    const p1 = new VortableNet({ selfId: 'P1', name: 'P1', isMaster: false, signaling: web.signaling('P1'), relay: web.relay('P1'), currentZone: () => 'z1' })
    nets.push(master, p1)
    const got: Record<string, unknown>[] = []
    p1.sink = (m) => got.push(m as Record<string, unknown>)
    p1.onOpen = () => p1.send({ t: 'hello', id: 'P1', name: 'P1', appearance: {} })
    p1.setLive(true)
    for (let t = 0; t < 20_000 && p1.status !== 'online'; t += 250) await wait(250)
    expect(p1.status).toBe('online')

    live = 'L1' // o MesaSession terminou de adotar a sessão
    await wait(2000)
    web.cut.add('P1') // o jogador cai por uns 20 s e volta
    await wait(20_000)
    web.cut.delete('P1')
    for (let t = 0; t < 40_000 && p1.status !== 'online'; t += 250) await wait(250)
    await wait(2000)
    expect(got.filter((m) => m.t === 'zone')).toEqual([])
  })
})

describe('REV-004: um sinal forjado de "outro mestre" não pode derrubar o mestre de verdade', () => {
  const nets: VortableNet[] = []
  beforeEach(() => { vi.useFakeTimers(); ;(globalThis as unknown as { window: unknown }).window = globalThis; vi.stubGlobal('navigator', { onLine: true }); errors.list = [] })
  afterEach(() => { for (const n of nets.splice(0)) n.dispose(); vi.useRealTimers(); vi.unstubAllGlobals() })

  // O canal da Mesa é de todos os membros e o Realtime não diz quem mandou. Um jogador (ou cliente com defeito) que mande
  // { kind: 'master', msid: 'x', at: <futuro> } faz o mestre achar que existe uma aba de mestre mais nova: ele fecha as ligações,
  // esquece a sala e vira "dormente" (VT-SALA-008). É um estrago maior que o do QA-015 (encerramento forjado) e não foi listado.
  it('um membro que manda um beacon de mestre com "at" no futuro não deixa o mestre dormente', async () => {
    const web = new FakeNet()
    const master = new VortableNet({ selfId: 'M', name: 'M', isMaster: true, signaling: web.signaling('M'), relay: web.relay('M') })
    nets.push(master)
    const rogue = web.signaling('P1')
    rogue.send({ kind: 'master', msid: 'forjado', at: Date.now() + 3_600_000 })
    await wait(1500)
    expect(master.issue).toBe(null)
  })
})
