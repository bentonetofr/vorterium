import { beforeEach, describe, expect, it, vi } from 'vitest'

// O palco de verdade precisa de WebGL: aqui ele é de mentira, só para provar o que o reaproveitamento faz quando falta contexto.
const h = vi.hoisted(() => {
  const state = { created: [] as { usable: boolean; disposed: boolean; flat: boolean }[], failNext: 0, webgl: true, broken: 0 }
  class FakeStage {
    usable = true
    disposed = false
    parkedNow = false
    flat: boolean
    constructor(public host: unknown, public style: string, opts: { flat?: boolean } = {}) {
      this.flat = !!opts.flat
      if (!this.flat && state.failNext > 0) { state.failNext--; throw new Error('Error creating WebGL context.') }
      state.created.push(this)
    }
    attach(host: unknown) { this.host = host; this.parkedNow = false }
    park() { this.parkedNow = true }
    dispose() { this.disposed = true; this.usable = false }
  }
  return { state, FakeStage }
})
vi.mock('./DiceStage', () => ({ DiceStage: h.FakeStage, webglAvailable: () => h.state.webgl, markWebglBroken: () => { h.state.broken++; h.state.webgl = false } }))
const created = h.state.created

import { disposeParkedStages, leaseStage, parkedCount } from './stagePool'

const host = () => ({}) as HTMLElement

beforeEach(() => { disposeParkedStages(); created.length = 0; h.state.failNext = 0; h.state.webgl = true; h.state.broken = 0; vi.stubGlobal('window', globalThis) })

describe('palco de dados: nunca fica sem dado por falta de contexto WebGL', () => {
  it('sem contexto livre, solta os palcos guardados e tenta de novo', () => {
    const a = leaseStage(host(), 'wide')
    a.release()
    expect(parkedCount()).toBe(1)
    const guardado = created[0]
    h.state.failNext = 1                       // o navegador recusa o próximo contexto
    const b = leaseStage(host(), 'stage')
    expect(guardado.disposed).toBe(true)   // o palco que só esperava foi destruído para liberar o contexto
    expect(b.stage).toBeTruthy()
    expect(parkedCount()).toBe(0)
  })

  it('se continuar sem WebGL mesmo depois de soltar tudo, desenha os dados em 2D (nunca só o número)', () => {
    h.state.failNext = 2
    const a = leaseStage(host(), 'wide')
    expect((a.stage as unknown as { flat: boolean }).flat).toBe(true)
    expect(h.state.broken).toBe(1)
    // daí em diante os palcos já nascem em 2D, sem tentar o WebGL de novo
    a.release(); disposeParkedStages()
    h.state.failNext = 5
    expect((leaseStage(host(), 'stage').stage as unknown as { flat: boolean }).flat).toBe(true)
  })

  it('sem WebGL no aparelho, o palco já nasce em 2D', () => {
    h.state.webgl = false
    expect((leaseStage(host(), 'wide').stage as unknown as { flat: boolean }).flat).toBe(true)
  })

  it('o palco guardado que perdeu o contexto não é reaproveitado', () => {
    const a = leaseStage(host(), 'wide')
    a.release()
    ;created[0].usable = false   // o navegador derrubou o contexto enquanto ele esperava
    const b = leaseStage(host(), 'wide')
    expect(b.stage).not.toBe(created[0])
    expect(created[0].disposed).toBe(true)
  })
})
