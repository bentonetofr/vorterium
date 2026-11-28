import { afterEach, describe, expect, it } from 'vitest'
import { isGhostEnabled, resetGhost, setGhostEnabled } from './ghost'

describe('interruptor do modo fantasma do dono', () => {
  afterEach(() => resetGhost())

  it('começa desligado e liga e desliga', () => {
    expect(isGhostEnabled()).toBe(false)
    setGhostEnabled(true)
    expect(isGhostEnabled()).toBe(true)
    setGhostEnabled(false)
    expect(isGhostEnabled()).toBe(false)
  })

  it('ligar duas vezes não muda nada', () => {
    setGhostEnabled(true)
    setGhostEnabled(true)
    expect(isGhostEnabled()).toBe(true)
  })
})
