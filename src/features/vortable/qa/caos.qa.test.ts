import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../errors/vtErrors', () => import('./vtErrorsMock'))

import { FakeRtc, Harness, rng, state, type Peer } from './harness'
import { clearErrors } from './vtErrorsMock'

// ────────────────────────────────────────────────────────
// QA: CAOS. Uma sessão de 8 minutos em que um sorteio (repetível: a semente aparece no nome do teste) derruba a rede de
// um, recarrega o mestre, recarrega a página de outro, expulsa, põe gente nova, muda o atraso... No fim a rede volta ao
// normal e, depois de um tempo, TUDO tem que estar em ordem:
//   1. todo jogador que não foi expulso nem saiu de vez está online, sem "motivo de parada";
//   2. o mestre vê exatamente esses jogadores, uma ligação cada;
//   3. cada um vê todos os outros (e o mestre), sem fantasma e sem faltar ninguém;
//   4. depois de todos saírem, não sobra timer nem canal aberto.
// ────────────────────────────────────────────────────────

let h: Harness

beforeEach(() => {
  vi.useFakeTimers()
  ;(globalThis as unknown as { window: unknown }).window = globalThis
  vi.stubGlobal('navigator', { onLine: true })
  h = new Harness()
  clearErrors()
})

afterEach(() => {
  h.disposeAll()
  vi.restoreAllMocks()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

interface Slot { id: string; peer: Peer; gone: boolean; kicked: boolean; cut: boolean }

const chaosLog: string[] = []
async function chaos(seed: number, opts: { rtc?: boolean } = {}) {
  h.seedRandom(seed)
  chaosLog.length = 0
  const t0 = Date.now()
  const note = (m: string) => chaosLog.push(`${((Date.now() - t0) / 1000).toFixed(1)}s ${m}`)
  const rand = rng(seed)
  const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)]
  const rtc = opts.rtc ? FakeRtc.install(h.world) : null
  if (rtc) rtc.policy = (uid) => (uid.endsWith('3') || uid.endsWith('5') ? 'fail' : 'ok')
  let master = h.master()
  let nextId = 1
  const slots: Slot[] = []
  const addPlayer = () => {
    const id = `P${nextId++}`
    slots.push({ id, peer: h.player(id), gone: false, kicked: false, cut: false })
  }
  for (let i = 0; i < 5; i++) addPlayer()
  await h.wait(5000)

  const alive = () => slots.filter((s) => !s.gone)
  for (let step = 0; step < 60; step++) {
    const r = rand()
    const s = alive().length ? pick(alive()) : null
    if (r < 0.22 && s) {
      s.cut = !s.cut
      if (s.cut) h.world.cut.add(s.peer.tag)
      else h.world.cut.delete(s.peer.tag)
      note(`${s.id} ${s.cut ? 'sem internet' : 'internet volta'}`)
    } else if (r < 0.32) {
      master = h.reloadMaster(master)
      note('mestre recarrega')
    } else if (r < 0.46 && s) {
      // a página do jogador recarrega (fecha limpo, abre uma nova com a mesma conta)
      s.peer.net.dispose()
      h.world.cut.delete(s.peer.tag)
      s.cut = false
      s.peer = h.player(s.id, { tag: `${s.id}-r${step}` })
      note(`${s.id} recarrega a página`)
    } else if (r < 0.52 && s && !s.cut) {
      note(`mestre expulsa ${s.id}: ${master.net.kick(s.id)}`)
      s.kicked = true
    } else if (r < 0.58 && s && s.kicked) {
      // o botão "tentar de novo" só aparece pra quem foi mesmo expulso (issue 'kicked')
      if (s.peer.net.issue === 'kicked') s.peer.net.retry()
      s.kicked = false
    } else if (r < 0.64 && s) {
      s.peer.net.dispose()
      h.world.cut.delete(s.peer.tag)
      s.gone = true
      note(`${s.id} sai de vez`)
    } else if (r < 0.70 && slots.length < 9) {
      addPlayer()
    } else if (r < 0.76) {
      h.world.latency = pick([0, 0, 50, 400, 1500])
      h.world.jitter = pick([0, 0, 300])
    } else if (r < 0.80) {
      h.world.dup = pick([0, 0, 0.3])
    } else if (s && !s.cut) {
      s.peer.net.send(state(s.id, Math.round(rand() * 1000)))
    }
    await h.wait(300 + Math.floor(rand() * 7000))
  }

  // volta ao normal
  h.world.latency = 0
  h.world.jitter = 0
  h.world.dup = 0
  h.world.drop = 0
  for (const s of slots) { h.world.cut.delete(s.peer.tag); s.cut = false }
  await h.wait(10_000) // o que ainda estava a caminho (um "expulso" atrasado, por exemplo) chega antes do "tentar de novo"
  for (const s of alive()) if (s.peer.net.issue === 'kicked') s.peer.net.retry()
  await h.wait(120_000)

  const live = alive()
  return { master, live, slots, rtc }
}

// QA_SEEDS="1-80" npx vitest run src/features/vortable/qa/caos  (procura mais sementes; o padrão são 12)
const range = (spec: string | undefined, fallback: number[]) => {
  const m = /^(\d+)-(\d+)$/.exec(spec ?? '')
  return m ? Array.from({ length: Number(m[2]) - Number(m[1]) + 1 }, (_, i) => Number(m[1]) + i) : fallback
}
/** Se falhar, imprime a história: ajuda a reproduzir (a semente repete tudo). */
function explain(master: Peer, live: Slot[]) {
  const ids = live.map((s) => s.id)
  const out: string[] = ['--- história do caos ---', ...chaosLog, '--- no fim ---']
  for (const s of live) {
    const want = ['M', ...ids.filter((x) => x !== s.id)].sort()
    const got = [...s.peer.view].sort()
    out.push(`${s.id} (${s.peer.tag}) status=${s.peer.net.status} issue=${s.peer.net.issue} via=${s.peer.net.transport} vê=[${got}] devia=[${want}]`)
    for (const m of want.filter((x) => !got.includes(x))) {
      const hist = s.peer.got.filter((g) => g.id === m && (g.t === 'hello' || g.t === 'bye')).map((g) => g.t).join('>')
      out.push(`   falta ${m}: histórico aqui = ${hist || '(nada)'}; o mestre conhece ${m}? ${(master.net as unknown as { known: Map<string, string> }).known.has(m)}`)
      out.push(`   linha do tempo de ${s.id}: ${s.peer.timeline.slice(-14).map((e) => `${(e.at / 1000).toFixed(1)}s ${e.what}`).join(' | ')}`)
    }
    for (const m of got.filter((x) => !want.includes(x))) out.push(`   sobra ${m} (fantasma)`)
  }
  console.info(out.join('\n'))
}

const SEEDS = range((globalThis as unknown as { process?: { env: Record<string, string | undefined> } }).process?.env.QA_SEEDS, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])

function checkEnd(master: Peer, live: Slot[]) {
  for (const s of live) {
    expect(s.peer.net.issue, `${s.id} issue`).toBe(null)
    expect(s.peer.net.status, `${s.id} status`).toBe('online')
  }
  expect(h.open(master)).toEqual(live.map((x) => x.id).sort())
  expect(master.net.connected, 'ligações no mestre').toHaveLength(live.length)
  const ids = live.map((s) => s.id)
  for (const s of live) {
    expect([...s.peer.view].sort(), `visão de ${s.id}`).toEqual(['M', ...ids.filter((x) => x !== s.id)].sort())
  }
  expect([...master.view].sort(), 'visão do mestre').toEqual([...ids].sort())
}

describe.each(SEEDS)('caos (reserva) semente %i', (seed) => {
  it('termina em ordem: todos online, sem fantasma, sem ligação duplicada', async () => {
    const { master, live } = await chaos(seed)
    try { checkEnd(master, live) } catch (err) { explain(master, live); throw err }
  })
})

describe.each([21, 22, 23, 24])('caos (direta + reserva misturadas) semente %i', (seed) => {
  it('termina em ordem', async () => {
    const { master, live } = await chaos(seed, { rtc: true })
    try { checkEnd(master, live) } catch (err) { explain(master, live); throw err }
  })
})

describe('caos: depois de tudo, sair limpo', () => {
  it('quando todos saem, não sobra timer, canal de reserva nem ligação direta viva', async () => {
    const { master, slots, rtc } = await chaos(31, { rtc: true })
    for (const s of slots) s.peer.net.dispose()
    master.net.dispose()
    await h.wait(60_000)
    expect(vi.getTimerCount()).toBe(0)
    expect(h.world.openTopics()).toEqual([])
    expect(rtc!.pcs.filter((p) => p.connectionState !== 'closed' && p.connectionState !== 'failed')).toHaveLength(0)
  })
})
