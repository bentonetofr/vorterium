import { describe, expect, it } from 'vitest'
import { decideSync, parseRemote, toRemote } from './settingsAccount'
import { defaultSettings } from './settingsStore'

describe('configurações na conta', () => {
  it('lê o que a conta guardou e ignora lixo', () => {
    const ok = parseRemote(toRemote({ ...defaultSettings(), master: 40, textScale: 115 }, 1000))
    expect(ok?.at).toBe(1000)
    expect(ok?.settings.master).toBe(40)
    expect(ok?.settings.textScale).toBe(115)
    expect(parseRemote(null)).toBeNull()
    expect(parseRemote('x')).toBeNull()
    expect(parseRemote({ v: 2, at: 5, settings: {} })).toBeNull()
    expect(parseRemote({ v: 1, at: 'ontem', settings: {} })).toBeNull()
    expect(parseRemote({ v: 1, at: 0, settings: {} })).toBeNull()
    // valores quebrados dentro voltam ao padrão em vez de derrubar
    expect(parseRemote({ v: 1, at: 5, settings: { master: 'alto', textScale: 77 } })?.settings.master).toBe(100)
  })

  it('o aparelho que perdeu tudo (celular que apagou o armazenamento) recebe o que a conta guardou', () => {
    const remote = toRemote({ ...defaultSettings(), master: 20 }, 5000)
    expect(decideSync({ at: 0, hasLocal: false }, remote)).toBe('use-remote')
  })

  it('a mudança mais nova vence, de qualquer lado', () => {
    const remote = toRemote(defaultSettings(), 5000)
    expect(decideSync({ at: 9000, hasLocal: true }, remote)).toBe('push-local')
    expect(decideSync({ at: 1000, hasLocal: true }, remote)).toBe('use-remote')
    expect(decideSync({ at: 5000, hasLocal: true }, remote)).toBe('none')
  })

  it('sem nada na conta, sobe o que há neste aparelho; sem nada em lugar nenhum, não faz nada', () => {
    expect(decideSync({ at: 0, hasLocal: true }, null)).toBe('push-local')
    expect(decideSync({ at: 3000, hasLocal: true }, null)).toBe('push-local')
    expect(decideSync({ at: 0, hasLocal: false }, null)).toBe('none')
  })
})
