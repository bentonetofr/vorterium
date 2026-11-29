import { TRAIT_INFO } from '../catalog/rules'
import type { DhCheckRequest } from '../services/dhCheckService'
import { DH_TRAITS, type DhSheetData } from './types'
import { spellcastTrait, traitValue } from './derive'

// ────────────────────────────────────────────────────────
// Pedido de teste do mestre → o teste na ficha do jogador (atributo, modificador e a conta), e os textos do pedido.
// ────────────────────────────────────────────────────────

export interface RequestRoll {
  title:    string
  label:    string
  modifier: number
  parts:    { name: string; value: number }[]
}

/** O que o pedido descreve, com os números desta ficha. Sem atributo (ou Conjuração sem classe que conjure): só os dados, modificador 0. */
export function rollFromRequest(req: Pick<DhCheckRequest, 'trait' | 'label'>, data: DhSheetData): RequestRoll {
  const title = req.label || 'Teste do mestre'
  if (req.trait === 'conjuracao') {
    const spell = spellcastTrait(data)
    if (spell) return { title, label: req.label || 'Conjuração', modifier: traitValue(data, spell), parts: [{ name: `Conjuração (${TRAIT_INFO[spell].label})`, value: traitValue(data, spell) }] }
  } else if (req.trait && (DH_TRAITS as readonly string[]).includes(req.trait)) {
    const t = req.trait as (typeof DH_TRAITS)[number]
    return { title, label: req.label || TRAIT_INFO[t].label, modifier: traitValue(data, t), parts: [{ name: TRAIT_INFO[t].label, value: traitValue(data, t) }] }
  }
  return { title, label: req.label || 'Dualidade', modifier: 0, parts: [] }
}

/** "Agilidade · Dificuldade 12 · com vantagem · reação". */
export function requestSummary(r: Pick<DhCheckRequest, 'dc' | 'dc_hidden' | 'advantage' | 'reaction'>): string {
  return [
    r.dc_hidden ? 'Dificuldade oculta' : r.dc != null ? `Dificuldade ${r.dc}` : '',
    r.advantage === 'vantagem' ? 'com vantagem' : r.advantage === 'desvantagem' ? 'com desvantagem' : '',
    r.reaction ? 'teste de reação' : '',
  ].filter(Boolean).join(' · ')
}
