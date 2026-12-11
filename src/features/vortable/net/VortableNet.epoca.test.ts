import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../errors/vtErrors', () => ({ vtError: () => {}, vtResolve: () => {}, setVtContext: () => {} }))

import { NET_PROTO } from './protocol'
import { VortableNet, type NpcMoveMsg, type RelayFactory, type RelayPayload, type Signal, type Signaling } from './VortableNet'

// ────────────────────────────────────────────────────────
// Época provisória (REV-003), sinais forjados (REV-004, a parte que dá para fechar sem servidor) e gravação do cavalo (REV-005).
// ────────────────────────────────────────────────────────

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms)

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

const nets: VortableNet[] = []
beforeEach(() => { vi.useFakeTimers(); ;(globalThis as unknown as { window: unknown }).window = globalThis; vi.stubGlobal('navigator', { onLine: true }) })
afterEach(() => { for (const n of nets.splice(0)) n.dispose(); vi.useRealTimers(); vi.unstubAllGlobals() })

function player(web: FakeNet, id: string) {
  const p = new VortableNet({ selfId: id, name: id, isMaster: false, signaling: web.signaling(id), relay: web.relay(id), currentZone: () => 'z1' })
  nets.push(p)
  const got: Record<string, unknown>[] = []
  p.sink = (m) => got.push(m as Record<string, unknown>)
  p.onOpen = () => p.send({ t: 'hello', id, name: id, appearance: {} })
  return { p, got }
}

describe('época provisória', () => {
  it('o mestre sem o id da sessão ainda não aceita entrada; quando o id aparece, o jogador entra e nunca recarrega a zona', async () => {
    const web = new FakeNet()
    let live: string | null = null
    const master = new VortableNet({ selfId: 'M', name: 'M', isMaster: true, signaling: web.signaling('M'), relay: web.relay('M'), epoch: () => live })
    nets.push(master)
    const { p, got } = player(web, 'P1')
    p.setLive(true)
    await wait(3000)
    expect(p.status).not.toBe('online') // esperando: o mestre ainda lê o banco
    live = 'L1'
    for (let t = 0; t < 20_000 && p.status !== 'online'; t += 250) await wait(250)
    expect(p.status).toBe('online')
    web.cut.add('P1')
    await wait(20_000)
    web.cut.delete('P1')
    for (let t = 0; t < 40_000 && p.status !== 'online'; t += 250) await wait(250)
    await wait(2000)
    expect(got.filter((m) => m.t === 'zone')).toEqual([])
  })

  it('sessão que nunca começa: depois do prazo o jogador entra mesmo assim (não fica esperando pra sempre)', async () => {
    const web = new FakeNet()
    const master = new VortableNet({ selfId: 'M', name: 'M', isMaster: true, signaling: web.signaling('M'), relay: web.relay('M'), epoch: () => null })
    nets.push(master)
    const { p } = player(web, 'P1')
    p.setLive(true)
    for (let t = 0; t < 40_000 && p.status !== 'online'; t += 250) await wait(250)
    expect(p.status).toBe('online')
  })
})

describe('sinais forjados (o que se fecha sem servidor)', () => {
  it('"join" com a vez no futuro (para tomar o lugar de outro) é ignorado e o jogador de verdade continua dentro', async () => {
    const web = new FakeNet()
    const master = new VortableNet({ selfId: 'M', name: 'M', isMaster: true, signaling: web.signaling('M'), relay: web.relay('M') })
    nets.push(master)
    const { p } = player(web, 'P1')
    p.setLive(true)
    for (let t = 0; t < 20_000 && p.status !== 'online'; t += 250) await wait(250)
    expect(p.status).toBe('online')
    const rogue = web.signaling('X')
    rogue.send({ kind: 'join', from: 'P1', sid: 'falso', nid: 'n', v: NET_PROTO, at: Date.now() + 3_600_000, name: 'X', via: 'relay' } as unknown as Signal)
    await wait(3000)
    expect(p.status).toBe('online')
    expect(p.issue).toBe(null)
    expect(master.connected.filter((c) => c.id === 'P1' && c.connected)).toHaveLength(1)
  })

  it('beacon de mestre com hora absurda no futuro (uma hora) não deixa o mestre de verdade dormente', async () => {
    const web = new FakeNet()
    const master = new VortableNet({ selfId: 'M', name: 'M', isMaster: true, signaling: web.signaling('M'), relay: web.relay('M') })
    nets.push(master)
    web.signaling('X').send({ kind: 'master', msid: 'z', at: Date.now() + 3_600_000 })
    await wait(1500)
    expect(master.issue).toBe(null)
  })
})

describe('o cavalo que o jogador largou é gravado pelo mestre', () => {
  it('com a gravação pronta, o mestre grava e marca saved; sem mundo ativo, não marca (o motor grava como antes)', async () => {
    const web = new FakeNet()
    const saved: NpcMoveMsg[] = []
    let ready = true
    const master = new VortableNet({ selfId: 'M', name: 'M', isMaster: true, signaling: web.signaling('M'), relay: web.relay('M'), persistNpcMove: (m) => saved.push(m), canPersistNpc: () => ready })
    nets.push(master)
    const masterGot: Record<string, unknown>[] = []
    master.sink = (m) => masterGot.push(m as Record<string, unknown>)
    const { p } = player(web, 'P1')
    p.setLive(true)
    for (let t = 0; t < 20_000 && p.status !== 'online'; t += 250) await wait(250)
    const horse = 'anim-cavalo-x'
    p.send({ t: 'state', id: 'P1', zone: 'z1', x: 300, y: 300, dir: 'down', q: 1 } as never)
    p.send({ t: 'hello', id: 'P1', name: 'P1', appearance: {}, mount: { npc: horse, role: 'drive' } } as never)
    await wait(500)
    p.send({ t: 'npcmove', zone: 'z1', id: horse, x: 320, y: 310, dir: 'left' } as never)
    await wait(500)
    expect(saved.some((m) => m.id === horse && m.x === 320)).toBe(true)
    expect(masterGot.find((m) => m.t === 'npcmove' && m.id === horse)).toMatchObject({ saved: true })

    ready = false
    saved.length = 0
    masterGot.length = 0
    p.send({ t: 'hello', id: 'P1', name: 'P1', appearance: {}, mount: { npc: horse, role: 'drive' } } as never)
    await wait(200)
    p.send({ t: 'npcmove', zone: 'z1', id: horse, x: 330, y: 310, dir: 'left' } as never)
    await wait(500)
    expect(saved).toEqual([])
    const m = masterGot.find((x) => x.t === 'npcmove' && x.id === horse) as { saved?: boolean } | undefined
    expect(m?.saved).toBeUndefined()
  })
})
