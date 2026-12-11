import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../vortable/errors/vtErrors', () => ({ vtError: () => {}, vtResolve: () => {}, setVtContext: () => {} }))
vi.mock('../../shared/lib/supabase', () => import('../vortable/qa/fakeSupabase'))

import { MesaSession, type MesaSnapshot } from './mesaSession'
import type { RoomPort, RoomRead, RoomRow, RoomWrite } from '../vortable/room/roomService'
import { hub } from '../vortable/qa/fakeSupabase'

// ────────────────────────────────────────────────────────
// A SALA da Mesa: só o mestre a fecha, de propósito. Sair, recarregar, trocar de aparelho ou chegar sem lembrar de nada
// não derruba os jogadores; e o mestre que chega sem memória pergunta ao banco e aos jogadores antes de dizer "nada ao vivo".
// ────────────────────────────────────────────────────────

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms)

class FakeRoom implements RoomPort {
  row: RoomRow | null = null
  down = false
  writes: RoomWrite[] = []
  async read(): Promise<RoomRead> {
    if (this.down) return { ok: false, reason: 'sem tabela' }
    return { ok: true, room: this.row ? structuredClone(this.row) : null }
  }
  async write(w: RoomWrite): Promise<boolean> {
    if (this.down) return false
    this.writes.push(structuredClone(w))
    this.row = { liveId: w.liveId, masterId: w.masterId, openedAt: w.openedAt, closedAt: w.closedAt, seenAt: Date.now(), stage: structuredClone(w.stage) }
    return true
  }
}

interface Who { tag: string; session: MesaSession; history: boolean[]; readonly snap: MesaSnapshot }
let sessions: Who[] = []
let db: FakeRoom

function make(userId: string, isMaster: boolean, o: { tag?: string; announce?: boolean; room?: RoomPort } = {}): Who {
  hub.currentTag = o.tag ?? userId
  const who = { tag: o.tag ?? userId, history: [] as boolean[], get snap(): MesaSnapshot { return (this as unknown as Who).session.snapshot } } as unknown as Who
  who.session = new MesaSession({
    campaignId: 'c1', userId, name: userId, isMaster, announce: o.announce ?? isMaster, room: o.room ?? db,
    onChange: (s) => { if (who.history[who.history.length - 1] !== s.live) who.history.push(s.live) },
  })
  sessions.push(who)
  return who
}

async function start(who: Who) {
  hub.currentTag = who.tag
  await who.session.connect()
  await wait(50)
}

beforeEach(() => {
  vi.useFakeTimers()
  ;(globalThis as unknown as { window: unknown }).window = globalThis
  hub.reset()
  sessions = []
  db = new FakeRoom()
})

afterEach(() => {
  for (const s of sessions) s.session.dispose()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function liveRoom() {
  const master = make('M', true)
  await start(master)
  await wait(3000) // o mestre descobre que não havia sala
  master.session.setLive(true)
  const players = ['P1', 'P2', 'P3'].map((id) => make(id, false))
  for (const p of players) await start(p)
  await wait(500)
  return { master, players }
}

describe('a sala só fecha por decisão do mestre', () => {
  it('o mestre sai da página (dispose, sem pagehide): ninguém sai e a sala continua guardada', async () => {
    const { master, players } = await liveRoom()
    const liveId = master.snap.stage.liveId
    master.session.dispose()
    await wait(10 * 60_000)
    for (const p of players) {
      expect(p.snap.live).toBe(true)
      expect(p.snap.stage.liveId).toBe(liveId)
      expect(p.history.includes(false)).toBe(false)
    }
    expect(db.row?.liveId).toBe(liveId)
  })

  it('o mestre encerra de propósito: todos saem na hora e o banco registra o fechamento', async () => {
    const { master, players } = await liveRoom()
    master.session.setLive(false)
    await wait(500)
    for (const p of players) expect(p.snap.live).toBe(false)
    expect(db.row?.liveId).toBeNull()
    expect(db.row?.closedAt).not.toBeNull()
  })

  it('um "nada ao vivo" que não é encerramento não fecha a sala de quem está dentro', async () => {
    const { master, players } = await liveRoom()
    const liveId = master.snap.stage.liveId
    // um mestre sem memória (aba nova) manda o estado vazio: sem "closed", não derruba ninguém
    const fresh = make('M', true, { tag: 'M-fresh', room: new FakeRoom() })
    await start(fresh)
    ;(fresh.session as unknown as { sendState(): void }).sendState()
    await wait(500)
    for (const p of players) { expect(p.snap.stage.liveId).toBe(liveId); expect(p.snap.live).toBe(true) }
    void master
  })
})

describe('mestre que chega sem lembrar de nada (outro aparelho, armazenamento limpo)', () => {
  it('lê a sala do banco e continua a MESMA sessão, sem os jogadores perceberem', async () => {
    const { master, players } = await liveRoom()
    const liveId = master.snap.stage.liveId
    master.session.dispose()
    await wait(5000)
    const back = make('M', true, { tag: 'M2' })
    await start(back)
    await wait(500)
    expect(back.snap.stage.liveId).toBe(liveId)
    for (const p of players) { expect(p.history.includes(false)).toBe(false); expect(p.snap.stage.liveId).toBe(liveId) }
  })

  it('sem banco: os jogadores lembram a sala e o mestre a retoma ("room?" / "room")', async () => {
    db.down = true
    const { master, players } = await liveRoom()
    const liveId = master.snap.stage.liveId
    master.session.dispose()
    await wait(60_000)
    const back = make('M', true, { tag: 'M2' })
    await start(back)
    await wait(4000)
    expect(back.snap.stage.liveId).toBe(liveId)
    for (const p of players) expect(p.snap.live).toBe(true)
  })

  it('enquanto não sabe, fica calado: quem pergunta o estado não recebe um "nada ao vivo"', async () => {
    db.down = true // o banco não responde: o mestre só descobre pelos jogadores (2 s)
    const { master, players } = await liveRoom()
    master.session.dispose()
    const back = make('M', true, { tag: 'M2' })
    await start(back) // ainda descobrindo
    const late = make('P9', false)
    await start(late)
    await wait(200)
    expect(players.every((p) => p.snap.live && !p.history.includes(false))).toBe(true) // ninguém foi derrubado pela pergunta
    await wait(4000)
    expect(late.snap.live).toBe(true) // o mestre lembrou e respondeu
  })

  it('sala do banco muito velha (abandonada) não ressuscita', async () => {
    db.row = { liveId: 'velha', masterId: 'M', openedAt: 1, closedAt: null, seenAt: Date.now() - 13 * 3_600_000, stage: {} }
    const m = make('M', true)
    await start(m)
    await wait(5000)
    expect(m.snap.live).toBe(false)
  })

  it('"Iniciar sessão" logo ao chegar vale mais que a procura', async () => {
    const m = make('M', true)
    await start(m)
    m.session.setLive(true)
    const id = m.snap.stage.liveId
    await wait(6000)
    expect(m.snap.stage.liveId).toBe(id)
  })
})

describe('jogador que chega com o mestre fora', () => {
  it('o banco diz que a sala existe: entra e espera o mestre (sem a tela de "aguardando")', async () => {
    db.row = { liveId: 'abc', masterId: 'M', openedAt: 1, closedAt: null, seenAt: Date.now() - 60_000, stage: { worldId: 'w1' } }
    const p = make('P1', false)
    await start(p)
    await wait(9000)
    expect(p.snap.live).toBe(true)
    expect(p.snap.masterAway).toBe(true)
    expect(p.snap.stage.liveId).toBe('abc')
  })

  it('o mestre encerrou enquanto o jogador estava fora do ar: ao reconferir, a sala fecha pra ele', async () => {
    const { master, players } = await liveRoom()
    const p = players[0]
    // P1 fica sem receber nada do mestre (cortado), o mestre encerra, e P1 volta
    hub.cut.add('P1')
    master.session.setLive(false)
    await wait(1000)
    hub.cut.delete('P1')
    expect(p.snap.live).toBe(true)
    await wait(90_000)
    expect(p.snap.live).toBe(false)
  })
})

describe('mestre que saiu pelo "← Sair" e volta pelo site (aba que só espelha)', () => {
  it('a aba do site vê que a sessão continua aberta, sem o mestre, e pode encerrá-la', async () => {
    const { master, players } = await liveRoom()
    const id = master.snap.stage.liveId
    master.session.dispose() // "← Sair": a sala continua aberta
    await wait(500)
    expect(players[0].snap.live).toBe(true)

    // o layout do site cria uma sessão de mestre que só espelha (announce = false)
    const mirror = make('M', true, { tag: 'M-site', announce: false })
    await start(mirror)
    await wait(1000)
    expect(mirror.snap.live).toBe(true)
    expect(mirror.snap.stage.liveId).toBe(id)
    expect(mirror.snap.masterAway).toBe(true)

    // encerrar por ali fecha a sala de verdade (e os jogadores obedecem, porque o id é o da sessão deles)
    mirror.session.setLive(false)
    await wait(1000)
    expect(mirror.snap.live).toBe(false)
    expect(players[0].snap.live).toBe(false)
    expect(db.row?.liveId).toBeNull()
  })

  it('a aba que só espelha nunca ABRE uma sessão', async () => {
    const mirror = make('M', true, { tag: 'M-site', announce: false })
    await start(mirror)
    mirror.session.setLive(true)
    await wait(500)
    expect(mirror.snap.live).toBe(false)
  })
})

describe('sala abandonada há mais de 12 h vale como fechada também para quem está dentro', () => {
  it('jogador dentro, mestre sem dar sinal por 12 h: a sala fecha pra ele', async () => {
    const { master, players } = await liveRoom()
    master.session.dispose()
    await wait(60_000)
    expect(players[0].snap.live).toBe(true)
    await wait(12 * 3600_000 + 120_000)
    expect(players[0].snap.live).toBe(false)
  })
})
