import { describe, expect, it } from 'vitest'
import { emptySheet } from './defaults'
import { requestSummary, rollFromRequest } from './request'
import { traitValue } from './derive'
import type { DhSheetData } from './types'

const sheet = (over: Partial<DhSheetData> = {}): DhSheetData => ({
  ...emptySheet('guardiao'), started: true,
  traits: { agility: 1, strength: 2, finesse: -1, instinct: 0, presence: 1, knowledge: 0 }, ...over,
})

describe('o pedido do mestre vira o teste da ficha do jogador', () => {
  it('um atributo traz o valor dele nesta ficha', () => {
    const d = sheet()
    const r = rollFromRequest({ trait: 'strength', label: 'Segurar a porta' }, d)
    expect(r.modifier).toBe(traitValue(d, 'strength'))
    expect(r.title).toBe('Segurar a porta')
    expect(r.parts).toHaveLength(1)
  })
  it('o nome vem do pedido; sem nome, do atributo', () => {
    expect(rollFromRequest({ trait: 'agility', label: '' }, sheet()).label).toBe('Agilidade')
  })
  it('sem atributo, só os dados (modificador 0)', () => {
    const r = rollFromRequest({ trait: null, label: 'Sorte' }, sheet())
    expect(r.modifier).toBe(0)
    expect(r.parts).toEqual([])
  })
  it('Conjuração de quem não conjura cai nos dados puros', () => {
    const r = rollFromRequest({ trait: 'conjuracao', label: 'Conjuração' }, sheet())
    expect(r.modifier).toBe(0)
  })
})

describe('o resumo do pedido', () => {
  const base = { dc: null, dc_hidden: false, advantage: null, reaction: false } as const
  it('Dificuldade, vantagem e reação, na ordem', () => {
    expect(requestSummary({ ...base, dc: 12, advantage: 'vantagem', reaction: true })).toBe('Dificuldade 12 · com vantagem · teste de reação')
    expect(requestSummary({ ...base, advantage: 'desvantagem' })).toBe('com desvantagem')
  })
  it('Dificuldade oculta nunca mostra o número', () => {
    expect(requestSummary({ ...base, dc_hidden: true, dc: 18 })).toBe('Dificuldade oculta')
  })
  it('sem nada, vazio', () => {
    expect(requestSummary(base)).toBe('')
  })
})
