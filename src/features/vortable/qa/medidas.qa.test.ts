import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../errors/vtErrors', () => import('./vtErrorsMock'))

import { FakeRtc, Harness, state } from './harness'
import { clearErrors } from './vtErrorsMock'

// ────────────────────────────────────────────────────────
// QA: MEDIDAS (tempos de recuperação e custo da reserva). Os números saem no console (QA-MEDIDA ...) e entram no
// relatório; os limites aqui são folgados: servem pra pegar piora, não pra ditar o valor ideal.
// ────────────────────────────────────────────────────────

let h: Harness
const medidas: string[] = []

beforeEach(() => {
  vi.useFakeTimers()
  ;(globalThis as unknown as { window: unknown }).window = globalThis
  vi.stubGlobal('navigator', { onLine: true })
  h = new Harness()
  clearErrors()
})

afterEach(() => {
  h.disposeAll()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  if (medidas.length) console.info(medidas.splice(0).map((m) => `QA-MEDIDA ${m}`).join('\n'))
})

const allOnline = (ps: { net: { status: string } }[]) => ps.every((p) => p.net.status === 'online')

describe('medidas de recuperação', () => {
  it('mestre recarrega — reserva: tempo até os 5 jogadores estarem de volta', async () => {
    const { master, players } = await h.table(5)
    const m2 = h.reloadMaster(master)
    const t = await h.until(() => allOnline(players) && h.open(m2).length === 5, 90_000, 100)
    medidas.push(`mestre recarrega (reserva, 5 jogadores): todos de volta em ${(t / 1000).toFixed(1)} s`)
    expect(t).toBeLessThan(40_000)
  })

  it('mestre recarrega — ligação direta: tempo até os 5 jogadores estarem de volta', async () => {
    FakeRtc.install(h.world)
    const { master, players } = await h.table(5)
    const m2 = h.reloadMaster(master)
    const t = await h.until(() => allOnline(players) && h.open(m2).length === 5, 90_000, 100)
    medidas.push(`mestre recarrega (direta, 5 jogadores): todos de volta em ${(t / 1000).toFixed(1)} s`)
    expect(t).toBeLessThan(40_000)
  })

  it('jogador some sem avisar: tempo até o mestre tirar o boneco, e até voltar', async () => {
    const { master, players } = await h.table(3)
    const [a, b] = players
    h.world.cut.add(a.tag)
    const tDrop = await h.until(() => !h.open(master).includes(a.id), 40_000, 100)
    const tBye = await h.until(() => !b.view.has(a.id), 40_000, 100)
    h.world.cut.delete(a.tag)
    const tBack = await h.until(() => a.net.status === 'online' && h.open(master).includes(a.id), 60_000, 100)
    medidas.push(`jogador cai sem avisar: mestre tira em ${(tDrop / 1000).toFixed(1)} s, os outros veem sumir +${(tBye / 1000).toFixed(1)} s, volta em ${(tBack / 1000).toFixed(1)} s depois da rede voltar`)
    expect(tDrop).toBeLessThan(15_000)
  })

  it('jogador fecha a aba (saída limpa): tempo até sumir do mapa dos outros', async () => {
    const { players } = await h.table(3)
    const [a, b] = players
    a.net.dispose()
    const t = await h.until(() => !b.view.has(a.id), 20_000, 50)
    medidas.push(`jogador fecha a aba: some do mapa dos outros em ${t} ms`)
    expect(t).toBeLessThan(3000)
  })

  it('direta falhando: tempo até todos estarem pela reserva', async () => {
    const rtc = FakeRtc.install(h.world)
    rtc.policy = () => 'fail'
    const master = h.master()
    const players = Array.from({ length: 5 }, (_, i) => h.player(`P${i + 1}`))
    const t = await h.until(() => allOnline(players) && h.open(master).length === 5, 120_000, 100)
    medidas.push(`WebRTC falha sempre: 5 jogadores pela reserva em ${(t / 1000).toFixed(1)} s`)
    expect(t).toBeLessThan(60_000)
  })

  it('custo da reserva: 5 jogadores andando (10 posições/s cada) por 1 minuto', async () => {
    const { players } = await h.table(5)
    const before = { ...h.world.stats }
    for (let s = 0; s < 600; s++) {
      for (const p of players) p.net.send(state(p.id, s))
      await h.wait(100)
    }
    const pk = h.world.stats.relayPackets - before.relayPackets
    const kb = (h.world.stats.relayBytes - before.relayBytes) / 1000
    medidas.push(`reserva, 5 andando, 60 s: ${pk} pacotes (${(pk / 60).toFixed(1)}/s), ${kb.toFixed(0)} KB`)
    expect(pk).toBeLessThan(10_000)
  })
})
