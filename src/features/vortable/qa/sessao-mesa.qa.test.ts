import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../errors/vtErrors', () => import('./vtErrorsMock'))
vi.mock('../../../shared/lib/supabase', () => import('./fakeSupabase'))

import { MesaSession, type MesaSnapshot } from '../../mesa/mesaSession'
import { hub } from './fakeSupabase'
import { clearErrors, count } from './vtErrorsMock'

// ────────────────────────────────────────────────────────
// QA: a SESSÃO da Mesa (quem está "ao vivo"): mesaSession.ts, que decide se os jogadores ficam dentro do Vortable.
// A regra do dono: a sala continua aberta se o mestre sair ou recarregar, e só fecha quando ele FECHAR A SESSÃO de propósito.
// ────────────────────────────────────────────────────────

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms)

interface Who { tag: string; session: MesaSession; readonly snap: MesaSnapshot; history: boolean[]; liveIds: (string | null)[] }
let sessions: Who[] = []
let store: Map<string, string>

function make(userId: string, isMaster: boolean, o: { announce?: boolean; tag?: string } = {}): Who {
  hub.currentTag = o.tag ?? userId
  const who = { tag: o.tag ?? userId, history: [] as boolean[], liveIds: [] as (string | null)[], get snap(): MesaSnapshot { return (this as unknown as Who).session.snapshot } } as unknown as Who
  who.session = new MesaSession({
    campaignId: 'c1', userId, name: userId, isMaster, announce: o.announce ?? isMaster,
    onChange: (s) => {
      if (who.history[who.history.length - 1] !== s.live) who.history.push(s.live)
      if (who.liveIds[who.liveIds.length - 1] !== s.stage.liveId) who.liveIds.push(s.stage.liveId)
    },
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
  store = new Map()
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v) },
    removeItem: (k: string) => { store.delete(k) },
  })
  hub.reset()
  sessions = []
  clearErrors()
})

afterEach(() => {
  for (const s of sessions) s.session.dispose()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

/** Mestre ao vivo + 3 jogadores dentro. */
async function liveRoom() {
  const master = make('M', true)
  await start(master)
  master.session.setLive(true)
  const players = ['P1', 'P2', 'P3'].map((id) => make(id, false))
  for (const p of players) await start(p)
  await wait(500)
  return { master, players }
}

describe('sessão ao vivo: entrada e encerramento de propósito', () => {
  it('o mestre libera: todos os jogadores veem "ao vivo" com o mesmo id de sessão', async () => {
    const { master, players } = await liveRoom()
    expect(master.snap.live).toBe(true)
    for (const p of players) {
      expect(p.snap.live).toBe(true)
      expect(p.snap.stage.liveId).toBe(master.snap.stage.liveId)
    }
  })

  it('o mestre ENCERRA de propósito: todos saem na hora', async () => {
    const { master, players } = await liveRoom()
    master.session.setLive(false)
    await wait(300)
    for (const p of players) expect(p.snap.live).toBe(false)
  })

  it('quem chega depois (viewer-join) recebe a sessão que já está no ar', async () => {
    const { master } = await liveRoom()
    const late = make('P9', false)
    await start(late)
    await wait(300)
    expect(late.snap.stage.liveId).toBe(master.snap.stage.liveId)
  })
})

describe('mestre recarrega a página', () => {
  it('volta em 5 s: os jogadores nunca saem (live nunca fica false) e a sessão continua a mesma', async () => {
    const { master, players } = await liveRoom()
    const liveId = master.snap.stage.liveId
    master.session.suspend() // pagehide
    await wait(300)
    for (const p of players) expect(p.snap.masterAway).toBe(true)
    await wait(5000)
    const back = make('M', true, { tag: 'M2' })
    await start(back)
    await wait(1000)
    expect(back.snap.stage.liveId).toBe(liveId)
    for (const p of players) {
      expect(p.history.includes(false)).toBe(false)
      expect(p.snap.masterAway).toBe(false)
      expect(p.snap.stage.liveId).toBe(liveId)
    }
  })

  it('volta em 60 s: continua tudo (dentro da tolerância atual de 90 s)', async () => {
    const { master, players } = await liveRoom()
    const liveId = master.snap.stage.liveId
    master.session.suspend()
    await wait(60_000)
    const back = make('M', true, { tag: 'M2' })
    await start(back)
    await wait(1000)
    expect(back.snap.stage.liveId).toBe(liveId)
    for (const p of players) expect(p.snap.live).toBe(true)
  })

  it('demora 3 minutos pra voltar (internet lenta, navegador reabrindo): a sala continua aberta pros jogadores', async () => {
    const { master, players } = await liveRoom()
    master.session.suspend()
    await wait(180_000)
    // regra do dono: só fecha quando o mestre fechar de propósito
    for (const p of players) expect(p.snap.live).toBe(true)
  })

  it('volta depois de 3 minutos: é a MESMA sessão (mesmo id), não uma nova', async () => {
    const { master, players } = await liveRoom()
    const liveId = master.snap.stage.liveId
    master.session.suspend()
    await wait(180_000)
    const back = make('M', true, { tag: 'M2' })
    await start(back)
    await wait(1000)
    expect(back.snap.stage.liveId).toBe(liveId)
    for (const p of players) expect(p.snap.stage.liveId).toBe(liveId)
  })

  it('o navegador não deixa usar sessionStorage (modo privado/bloqueado): o mestre recarrega e a sessão continua', async () => {
    const { master, players } = await liveRoom()
    const liveId = master.snap.stage.liveId
    store.clear()
    vi.stubGlobal('sessionStorage', {
      getItem: () => { throw new Error('SecurityError') },
      setItem: () => { throw new Error('SecurityError') },
      removeItem: () => { throw new Error('SecurityError') },
    })
    master.session.suspend()
    await wait(3000)
    const back = make('M', true, { tag: 'M2' })
    await start(back)
    await wait(1000)
    expect(back.snap.stage.liveId).toBe(liveId)
    for (const p of players) expect(p.snap.live).toBe(true)
  })

  it('o mestre cai SEM avisar (fechou o notebook): os jogadores veem "mestre sem conexão" mas a sessão não acaba', async () => {
    const { master, players } = await liveRoom()
    hub.cut.add('M')
    await wait(120_000)
    expect(master.snap.live).toBe(true)
    for (const p of players) {
      expect(p.snap.masterAway).toBe(true)
      expect(p.snap.live).toBe(true)
    }
    hub.cut.delete('M')
    await wait(20_000) // próximo batimento (15 s)
    for (const p of players) {
      expect(p.snap.masterAway).toBe(false)
      expect(p.snap.live).toBe(true)
    }
  })

  it('o mestre fica 10 minutos offline sem avisar e volta: nada acabou', async () => {
    const { master, players } = await liveRoom()
    hub.cut.add('M')
    await wait(10 * 60_000)
    hub.cut.delete('M')
    await wait(20_000)
    for (const p of players) expect(p.snap.live).toBe(true)
    expect(master.snap.live).toBe(true)
  })

  it('o canal do mestre cai (CLOSED pelo servidor) e reabre: avisa a sala de novo e ninguém sai', async () => {
    const { master, players } = await liveRoom()
    const ch = hub.channels.find((c) => c.tag === 'M' && c.topic === 'realtime:mesa:c1')!
    ch.kill('CLOSED')
    await wait(15_000)
    expect(master.snap.live).toBe(true)
    for (const p of players) expect(p.snap.live).toBe(true)
    expect(count('VT-SALA-005')).toBe(0)
  })

  it('o mestre usa o botão "← Sair" do Vortable (dispose): a sala continua aberta; só "Encerrar sessão" (setLive(false)) fecha', async () => {
    // decisão do dono: sair NÃO encerra a sessão de todos
    const { master, players } = await liveRoom()
    const liveId = master.snap.stage.liveId
    master.session.dispose()
    await wait(120_000)
    for (const p of players) { expect(p.snap.live).toBe(true); expect(p.snap.stage.liveId).toBe(liveId) }
    const back = make('M', true, { tag: 'M2' })
    await start(back)
    await wait(4000)
    expect(back.snap.stage.liveId).toBe(liveId)
    back.session.setLive(false)
    await wait(500)
    for (const p of players) expect(p.snap.live).toBe(false)
  })
})

describe('duas abas do mestre (Vortable + site)', () => {
  it('a aba do site (só espelha) fechar não encerra a sessão da aba do Vortable', async () => {
    const { master, players } = await liveRoom()
    const site = make('M', true, { announce: false, tag: 'M-site' })
    await start(site)
    await wait(2500)
    expect(site.snap.live).toBe(true) // espelha
    site.session.dispose()
    await wait(1000)
    expect(master.snap.live).toBe(true)
    for (const p of players) expect(p.snap.live).toBe(true)
  })

  it('a aba do site abre ENQUANTO o Vortable está ao vivo: não responde "nada ao vivo" pros jogadores', async () => {
    const { players } = await liveRoom()
    const site = make('M', true, { announce: false, tag: 'M-site' })
    await start(site)
    // um jogador novo pergunta o estado: a aba do site não pode derrubá-lo
    const late = make('P9', false)
    await start(late)
    await wait(3000)
    expect(late.snap.live).toBe(true)
    for (const p of players) expect(p.snap.live).toBe(true)
  })
})

describe('regras de autoria (quem pode dizer que a sessão acabou)', () => {
  // Qualquer membro da campanha consegue mandar um "state" no canal da Mesa (o Realtime não diz quem mandou). Um cliente com
  // defeito/mal-intencionado derruba a sessão de todos. Só se resolve com alguma prova de autoria (ex.: o "ended" precisar
  // do liveId, que só o mestre e quem já entrou conhecem) ou com um canal só-do-mestre no servidor. Fica registrado aqui.
  it('um jogador mandando um "state" sem sessão (cliente com defeito) NÃO encerra pra todos', async () => {
    const { master, players } = await liveRoom()
    const liveId = master.snap.stage.liveId
    const rogue = hub.channels.find((c) => c.tag === 'P1' && c.topic === 'realtime:mesa:c1')!
    const empty = { liveId: null, worldId: null, scene: { kind: 'game' }, document: null, spectate: { allow: true, free: true, focus: null } }
    rogue.send({ type: 'broadcast', event: 'state', payload: { stage: empty } })
    // "closed" sem dizer qual sessão encerra, ou de outra sessão: também não vale
    rogue.send({ type: 'broadcast', event: 'state', payload: { stage: { ...empty, closed: true } } })
    rogue.send({ type: 'broadcast', event: 'state', payload: { stage: { ...empty, closed: true, closes: 'outra-sessao' } } })
    await wait(1000)
    for (const p of players.slice(1)) { expect(p.snap.live).toBe(true); expect(p.snap.stage.liveId).toBe(liveId) }
    expect(master.snap.live).toBe(true)
  })

  // RISCO ACEITO: quem conhece o id da sessão (todo jogador conhece) ainda pode forjar { closed: true, closes: <id> }. O Realtime
  // não diz quem mandou; só um canal só-do-mestre no servidor resolveria. O estrago é tirar os jogadores do mapa até o mestre reabrir.
  it('risco aceito: encerramento forjado com o id certo da sessão fecha a sala (documentado em docs/vortable/arquitetura.md)', async () => {
    const { master, players } = await liveRoom()
    const liveId = master.snap.stage.liveId
    const rogue = hub.channels.find((c) => c.tag === 'P1' && c.topic === 'realtime:mesa:c1')!
    rogue.send({ type: 'broadcast', event: 'state', payload: { stage: { liveId: null, worldId: null, scene: { kind: 'game' }, document: null, spectate: { allow: true, free: true, focus: null }, closed: true, closes: liveId } } })
    await wait(500)
    expect(players[1].snap.live).toBe(false)
    void master
  })
})
