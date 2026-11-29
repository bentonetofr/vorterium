import { beforeEach, describe, expect, it, vi } from 'vitest'

// O palco de verdade precisa de WebGL: aqui ele é de mentira, só para provar o que o reaproveitamento faz quando falta contexto.
const h = vi.hoisted(() => {
  const state = { created: [] as { usable: boolean; disposed: boolean }[], failNext: 0 }
  class FakeStage {
    usable = true
    disposed = false
    parkedNow = false
    constructor(public host: unknown, public style: string) {
      if (state.failNext > 0) { state.failNext--; throw new Error('Error creating WebGL context.') }
      state.created.push(this)
    }
    attach(host: unknown) { this.host = host; this.parkedNow = false }
    park() { this.parkedNow = true }
    dispose() { this.disposed = true; this.usable = false }
  }
  return { state, FakeStage }
})
vi.mock('./DiceStage', () => ({ DiceStage: h.FakeStage }))
const created = h.state.created

import { disposeParkedStages, leaseStage, parkedCount } from './stagePool'

const host = () => ({}) as HTMLElement

beforeEach(() => { disposeParkedStages(); created.length = 0; h.state.failNext = 0; vi.stubGlobal('window', globalThis) })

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

  it('se continuar sem contexto mesmo depois de soltar tudo, avisa (quem chama tenta de novo depois)', () => {
    h.state.failNext = 2
    expect(() => leaseStage(host(), 'wide')).toThrow()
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
