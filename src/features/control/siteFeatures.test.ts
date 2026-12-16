import { describe, expect, it } from 'vitest'
import { PERMANENT_FEATURES, SITE_FEATURES } from './siteFeatures'
import { DND_FEATURE } from '../sheets/dnd/constants/dnd'

// O D&D 5e voltou a ser um recurso guardado na versão de lançamento público (migration 20240259):
// só o dono e as contas liberadas por e-mail usam, e o painel precisa conseguir ligá-lo.
describe('D&D 5e guardado', () => {
  it('não é mais um recurso permanente (sempre ligado)', () => {
    expect(PERMANENT_FEATURES.has(DND_FEATURE)).toBe(false)
  })
  it('aparece no Painel de controle, para o dono poder ligar e desligar', () => {
    expect(SITE_FEATURES.some((f) => f.key === DND_FEATURE)).toBe(true)
  })
  it('as chaves do painel não se repetem', () => {
    const keys = SITE_FEATURES.map((f) => f.key)
    expect(new Set(keys).size).toBe(keys.length)
  })
})
