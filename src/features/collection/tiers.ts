import type { Tier } from '../dice3d/skins'

/** Nome de cada raridade da coleção de dados. */
export const TIER_LABEL: Record<Tier, string> = { comum: 'Comum', incomum: 'Incomum', rara: 'Rara', epica: 'Épica', lendaria: 'Lendária', mitica: 'Mítica' }

/** Cor principal e cor funda de cada raridade. */
export const TIER_COLOR: Record<Tier, [string, string]> = {
  comum: ['#d9c9a3', '#7a6a48'], incomum: ['#5fe0a8', '#1f7a56'], rara: ['#5ab4ff', '#1f5fa8'], epica: ['#c284ff', '#6a2ab0'], lendaria: ['#ffc23a', '#b8620c'], mitica: ['#ff5d8f', '#7a0c3a'],
}
