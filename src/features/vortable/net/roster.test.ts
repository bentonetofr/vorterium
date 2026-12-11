import { describe, expect, it } from 'vitest'
import { MasterRoster } from './roster'

const hello = (id: string, mount?: { npc: string; seat?: string }) => JSON.stringify({ t: 'hello', id, ...(mount ? { mount } : {}) })
const st = (zone = 'z1', x = 10, y = 20) => ({ zone, x, y, dir: 'down' })
const stData = (id: string, zone = 'z1', x = 10, y = 20) => JSON.stringify({ t: 'state', id, zone, x, y, dir: 'down' })

function table(...ids: string[]) {
  const r = new MasterRoster()
  for (const id of ids) { r.setHello(id, hello(id)); r.setState(id, st(), stData(id)) }
  return r
}

describe('MasterRoster: quem está no mapa', () => {
  it('posição de quem não se anunciou é descartada', () => {
    const r = new MasterRoster()
    expect(r.setState('X', st(), stData('X'))).toBe(false)
    expect(r.stateOf('X')).toBeUndefined()
  })

  it('fantasma: continua no mapa, volta sem sumir, e some depois do prazo', () => {
    const r = table('P1', 'P2')
    r.markLost('P1', 1000)
    expect(r.isGhost('P1')).toBe(true)
    expect(r.ids()).toEqual(['P1', 'P2'])
    expect(r.expired(20_000, 25_000)).toEqual([])
    expect(r.expired(26_000, 25_000)).toEqual(['P1'])
    r.revive('P1')
    expect(r.isGhost('P1')).toBe(false)
    expect(r.expired(60_000, 25_000)).toEqual([])
  })

  it('markLost não reinicia o relógio de quem já é fantasma', () => {
    const r = table('P1')
    r.markLost('P1', 1000)
    r.markLost('P1', 9000)
    expect(r.expired(26_000, 25_000)).toEqual(['P1'])
  })

  it('guardada de antes do mestre recarregar: volta como fantasma, com posição, e dropGhosts descarta tudo', () => {
    const a = table('P1', 'P2')
    const b = new MasterRoster()
    b.restore(a.snapshotKnown(), 5000, a.snapshotStates())
    expect(b.ids().sort()).toEqual(['P1', 'P2'])
    expect(b.ghostIds().sort()).toEqual(['P1', 'P2'])
    expect(b.stateOf('P1')).toMatchObject({ zone: 'z1', x: 10 })
    b.dropGhosts()
    expect(b.ids()).toEqual([])
  })

  it('quem se anunciou de novo depois de restaurado deixa de ser fantasma', () => {
    const b = new MasterRoster()
    b.restore({ P1: hello('P1') }, 0)
    b.setHello('P1', hello('P1'))
    expect(b.isGhost('P1')).toBe(false)
  })
})

describe('MasterRoster: montaria (um cavalo, um condutor)', () => {
  it('o primeiro a pedir fica com o cavalo; o segundo é negado', () => {
    const r = table('P1', 'P2')
    expect(r.claim('P1', { npc: 'anim-cavalo' }, 100).kind).toBe('ok')
    expect(r.claim('P2', { npc: 'anim-cavalo' }, 200)).toMatchObject({ kind: 'denied', holder: 'P1' })
    expect(r.riderOf('anim-cavalo')).toBe('P1')
    expect(r.claimOf('P2')).toBeUndefined()
  })

  it('o mesmo pedido repetido não conta como disputa (hello reenviado)', () => {
    const r = table('P1')
    r.claim('P1', { npc: 'anim-cavalo' }, 100)
    expect(r.claim('P1', { npc: 'anim-cavalo' }, 300).kind).toBe('ok')
  })

  it('garupa e condutor são vagas diferentes do mesmo animal', () => {
    const r = table('P1', 'P2', 'P3')
    expect(r.claim('P1', { npc: 'anim-cavalo' }, 100).kind).toBe('ok')
    expect(r.claim('P2', { npc: 'anim-cavalo', seat: 'back' }, 110).kind).toBe('ok')
    expect(r.claim('P3', { npc: 'anim-cavalo', seat: 'back' }, 120)).toMatchObject({ kind: 'denied', holder: 'P2' })
  })

  it('o mesmo id de animal em zonas diferentes é outro animal', () => {
    const r = new MasterRoster()
    for (const [id, zone] of [['P1', 'z1'], ['P2', 'z2']] as const) { r.setHello(id, hello(id)); r.setState(id, st(zone), stData(id, zone)) }
    expect(r.claim('P1', { npc: 'anim-cavalo' }, 100).kind).toBe('ok')
    expect(r.claim('P2', { npc: 'anim-cavalo' }, 110).kind).toBe('ok')
  })

  it('descer libera a vaga, e quem desceu ainda pode largar o animal por uns segundos', () => {
    const r = table('P1', 'P2')
    r.claim('P1', { npc: 'anim-cavalo' }, 100)
    expect(r.mayMove('P2', 'anim-cavalo', 150)).toBe(false)
    expect(r.claim('P1', undefined, 1000)).toMatchObject({ kind: 'none', released: { npc: 'anim-cavalo' } })
    expect(r.mayMove('P1', 'anim-cavalo', 1500)).toBe(true) // a mensagem de "larguei o cavalo" chega logo depois do hello
    expect(r.mayMove('P1', 'anim-cavalo', 1000 + 60_000)).toBe(false)
    expect(r.claim('P2', { npc: 'anim-cavalo' }, 2000).kind).toBe('ok')
  })

  it('o cavaleiro sai do mapa sem descer: o cavalo fica onde ele estava', () => {
    const r = table('P1')
    r.setState('P1', st('z1', 300, 400), stData('P1', 'z1', 300, 400))
    r.claim('P1', { npc: 'anim-cavalo' }, 100)
    expect(r.remove('P1', 500)).toEqual({ npc: 'anim-cavalo', zone: 'z1', x: 300, y: 400, dir: 'down', by: 'P1' })
    expect(r.riderOf('anim-cavalo')).toBeNull()
  })

  it('quem estava na garupa não deixa o animal no chão ao sair', () => {
    const r = table('P1', 'P2')
    r.claim('P1', { npc: 'anim-cavalo' }, 100)
    r.claim('P2', { npc: 'anim-cavalo', seat: 'back' }, 110)
    expect(r.remove('P2', 500)).toBeNull()
    expect(r.riderOf('anim-cavalo')).toBe('P1')
  })

  it('quem caiu da rede cede a vaga a quem está aqui; ao voltar encontra o cavalo ocupado', () => {
    const r = table('P1', 'P2')
    r.claim('P1', { npc: 'anim-cavalo' }, 100)
    r.markLost('P1', 200)
    expect(r.claim('P2', { npc: 'anim-cavalo' }, 300)).toEqual({ kind: 'ok', yielded: ['P1'] })
    expect(r.claim('P1', { npc: 'anim-cavalo' }, 400)).toMatchObject({ kind: 'denied', holder: 'P2' })
  })

  it('NPC do mestre tem prioridade: quem estava no cavalo desce (e sem direito a largar o animal)', () => {
    const r = table('P1', 'npc:x')
    r.claim('P1', { npc: 'anim-cavalo' }, 100)
    const res = r.claim('npc:x', { npc: 'anim-cavalo' }, 200)
    expect(res).toMatchObject({ kind: 'revoked', victims: ['P1'] })
    expect(r.mayMove('P1', 'anim-cavalo', 210)).toBe(false)
    expect(r.riderOf('anim-cavalo')).toBe('npc:x')
  })

  it('restaurado com a montaria no hello: a vaga continua dele até voltar ou sumir', () => {
    const a = new MasterRoster()
    a.setHello('P1', hello('P1', { npc: 'anim-cavalo' }))
    const b = new MasterRoster()
    b.restore(a.snapshotKnown(), 0)
    b.setHello('P2', hello('P2'))
    b.setState('P1', st(), stData('P1'))
    b.setState('P2', st(), stData('P2'))
    // P1 é fantasma: cede a P2
    expect(b.claim('P2', { npc: 'anim-cavalo' }, 10)).toEqual({ kind: 'ok', yielded: ['P1'] })
  })
})
