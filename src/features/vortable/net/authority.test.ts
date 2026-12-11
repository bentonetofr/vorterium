import { describe, expect, it } from 'vitest'
import { vetPlayerMessage } from './authority'
import { MasterRoster } from './roster'
import { MAX_MSG_BYTES } from './protocol'

function vet(uid: string, msg: Record<string, unknown>, roster = new MasterRoster(), persisting = false, now = 1000) {
  return vetPlayerMessage(uid, msg, JSON.stringify(msg), roster, now, persisting)
}
const withHello = (...ids: string[]) => {
  const r = new MasterRoster()
  for (const id of ids) r.setHello(id, JSON.stringify({ t: 'hello', id }))
  return r
}

describe('vetPlayerMessage: quem manda em quê', () => {
  it('cada um fala só pelo próprio boneco', () => {
    expect(vet('P1', { t: 'hello', id: 'P1' }).ok).toBe(true)
    expect(vet('P1', { t: 'hello', id: 'P2' }).ok).toBe(false)
    expect(vet('P1', { t: 'state', id: 'P2', zone: 'z', x: 1, y: 1 }).ok).toBe(false)
    expect(vet('P1', { t: 'bye', id: 'P2' }).ok).toBe(false)
    expect(vet('P1', { t: 'react', id: 'P2', emoji: 'x' }).ok).toBe(false)
  })

  it('o espectador e a telinha do próprio jogador podem reagir e sair', () => {
    expect(vet('P1', { t: 'react', id: 'spec:P1', emoji: 'x' }).ok).toBe(true)
    expect(vet('P1', { t: 'bye', id: 'pip:c1:abc' }).ok).toBe(true)
    expect(vet('P1', { t: 'react', id: 'spec:P2', emoji: 'x' }).ok).toBe(false)
  })

  it('o que é do mestre (ambiente, zona salva, teleporte) não passa', () => {
    for (const t of ['env', 'zone', 'teleport']) expect(vet('P1', { t, id: 'z1' }).ok).toBe(false)
    expect(vet('P1', { t: 'qualquer-coisa' }).ok).toBe(false)
  })

  it('mensagem enorme é descartada', () => {
    const big = { t: 'hello', id: 'P1', name: 'x'.repeat(MAX_MSG_BYTES) }
    expect(vet('P1', big).ok).toBe(false)
  })

  it('só mexe num NPC quem está montado nele (ou acabou de descer)', () => {
    const r = withHello('P1', 'P2')
    expect(vet('P2', { t: 'npcmove', zone: 'z1', id: 'anim-c', x: 1, y: 2, dir: 'down' }, r).ok).toBe(false)
    r.claim('P1', { npc: 'anim-c' }, 500)
    expect(vet('P1', { t: 'npcmove', zone: 'z1', id: 'anim-c', x: 1, y: 2, dir: 'down' }, r).ok).toBe(true)
    expect(vet('P2', { t: 'npcmove', zone: 'z1', id: 'anim-c', x: 1, y: 2, dir: 'down' }, r).ok).toBe(false)
  })

  it('npcmove do jogador perde steed/rides/saved (isso é só do mestre); com gravação no mestre, ganha saved', () => {
    const r = withHello('P1')
    r.claim('P1', { npc: 'anim-c' }, 500)
    const msg = { t: 'npcmove', zone: 'z1', id: 'anim-c', x: 1, y: 2, dir: 'down', steed: { id: 'x' }, rides: 'y', saved: true }
    const plain = vet('P1', msg, r)
    expect(plain.ok && plain.msg).toEqual({ t: 'npcmove', zone: 'z1', id: 'anim-c', x: 1, y: 2, dir: 'down' })
    const kept = vet('P1', msg, r, true)
    expect(kept.ok && kept.msg).toMatchObject({ saved: true })
    expect(kept.ok && 'steed' in kept.msg).toBe(false)
  })

  it('hello pedindo um cavalo ocupado: repassado sem a montaria e marcado como negado', () => {
    const r = withHello('P1', 'P2')
    expect(vet('P1', { t: 'hello', id: 'P1', mount: { npc: 'anim-c' } }, r).ok).toBe(true)
    const second = vet('P2', { t: 'hello', id: 'P2', mount: { npc: 'anim-c' } }, r)
    expect(second.ok).toBe(true)
    if (second.ok) {
      expect(second.denied).toEqual({ holder: 'P1', npc: 'anim-c' })
      expect('mount' in second.msg).toBe(false)
      expect(JSON.parse(second.data).mount).toBeUndefined()
    }
  })
})
