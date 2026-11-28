import { describe, expect, it } from 'vitest'
import { ARMORS, armorEntry } from '../catalog/armor'
import { weaponEntry } from '../catalog/weapons'
import { emptySheet } from './defaults'
import { armorScore, bareBonesActive, evasion, thresholds } from './derive'
import { armorToSlot, weaponToSlot } from './gear'
import type { DhSheetData } from './types'

/** O tanque de nível 1 que montamos: Guardião Baluarte, Galapa, Pele Dura (sem armadura), Maça e Escudo-torre, Força +2. */
function tanque(extra: Partial<DhSheetData> = {}): DhSheetData {
  return {
    ...emptySheet('guardiao'),
    started: true, subclassKey: 'baluarte', ancestryKey: 'galapa',
    traits: { agility: 1, strength: 2, finesse: -1, instinct: 0, presence: 1, knowledge: 0 },
    loadout: ['bare-bones', 'i-am-your-shield'],
    primary: weaponToSlot(weaponEntry('mace')!), secondary: weaponToSlot(weaponEntry('tower-shield')!),
    ...extra,
  }
}

describe('Pele Dura (sem armadura) e o escudo', () => {
  it('o tanque de nível 1: 7 Pontos de Armadura, limiares 12/22 e Evasão 8', () => {
    const s = tanque()
    expect(bareBonesActive(s)).toBe(true)
    expect(armorScore(s)).toBe(7)                       // 3 + Força 2 + escudo-torre 2
    expect(thresholds(s)).toEqual({ major: 12, severe: 22 })   // 9/19 + nível 1 + Resoluto 1 + Carapaça 1
    expect(evasion(s)).toBe(8)                          // 9 - 1 do escudo
  })

  it('só vale com a carta na mão e sem armadura equipada', () => {
    expect(bareBonesActive(tanque({ loadout: [] }))).toBe(false)
    expect(bareBonesActive(tanque({ loadout: ['i-am-your-shield'], vault: ['bare-bones'] }))).toBe(false)   // na reserva não vale
    const comArmadura = tanque({ armor: armorToSlot(armorEntry('chainmail-armor')!) })
    expect(bareBonesActive(comArmadura)).toBe(false)
    expect(armorScore(comArmadura)).toBe(6)             // 4 da cota de malha + 2 do escudo
    expect(thresholds(comArmadura)).toEqual({ major: 7 + 1 + 1 + 1, severe: 15 + 1 + 1 + 1 })   // 7/15 + nível + Resoluto + Carapaça
  })

  it('sem a carta, o escudo ainda soma na Armadura (que parte de zero) e os limiares são os de quem não usa armadura', () => {
    const s = tanque({ loadout: [] })
    expect(armorScore(s)).toBe(2)
    expect(thresholds(s)).toEqual({ major: 1 + 1 + 1, severe: 2 + 1 + 1 })
    const semEscudo = tanque({ loadout: [], secondary: null })
    expect(armorScore(semEscudo)).toBe(0)
  })

  it('os limiares base sobem com o patamar (9/19, 11/24, 13/31, 15/38) e o nível soma por cima', () => {
    const base = { subclassKey: null, ancestryKey: null, secondary: null } as const
    const em = (level: number) => thresholds(tanque({ ...base, level }))
    expect(em(1)).toEqual({ major: 9 + 1, severe: 19 + 1 })
    expect(em(2)).toEqual({ major: 11 + 2, severe: 24 + 2 })
    expect(em(4)).toEqual({ major: 11 + 4, severe: 24 + 4 })
    expect(em(5)).toEqual({ major: 13 + 5, severe: 31 + 5 })
    expect(em(8)).toEqual({ major: 15 + 8, severe: 38 + 8 })
    expect(em(10)).toEqual({ major: 15 + 10, severe: 38 + 10 })
  })

  it('Força baixa ou negativa nunca dá Armadura negativa, e o teto de 12 vale', () => {
    expect(armorScore(tanque({ secondary: null, traits: { ...tanque().traits, strength: -1 } }))).toBe(2)
    expect(armorScore(tanque({ secondary: null, traits: { ...tanque().traits, strength: -9 } }))).toBe(0)
    expect(armorScore(tanque({ traits: { ...tanque().traits, strength: 8 }, armorBonus: 5 }))).toBe(12)
  })

  it('o bônus anotado à mão (armorBonus) e os valores manuais continuam funcionando', () => {
    expect(armorScore(tanque({ armorBonus: 1 }))).toBe(8)
    expect(armorScore(tanque({ manual: { armor: 5 } }))).toBe(5)
    expect(thresholds(tanque({ manual: { major: 20, severe: 40 } }))).toEqual({ major: 20, severe: 40 })
  })
})

describe('catálogo de armaduras: conferido com as tabelas do Livro (p. 126–127)', () => {
  it('a Armadura de placas do 1º patamar é Muito Pesada: −2 na Evasão e −1 em Agilidade', () => {
    const plate = armorEntry('full-plate-armor')!
    expect(plate.featureName).toBe('Muito Pesada')
    expect(plate.mods).toEqual({ evasion: -2, traits: { agility: -1 } })
    const s = { ...emptySheet('guardiao'), started: true, armor: armorToSlot(plate) }
    expect(evasion(s)).toBe(9 - 2)
  })

  it('todas as armaduras "Muito Pesada" (placas de todos os patamares) têm a mesma penalidade', () => {
    const pesadas = ARMORS.filter((a) => a.featureName === 'Muito Pesada')
    expect(pesadas.map((a) => a.id)).toEqual(['full-plate-armor', 'improved-full-plate-armor', 'advanced-full-plate-armor', 'legendary-full-plate-armor'])
    for (const a of pesadas) expect(a.mods).toEqual({ evasion: -2, traits: { agility: -1 } })
  })

  it('Runas da Fortificação tem a desvantagem que o livro traz: cada Ponto de Armadura marcado custa 1 de Fadiga', () => {
    const r = armorEntry('runes-of-fortification')!
    expect(r.featureName).toBe('Excruciante')
    expect(r.feature).toMatch(/Fadiga/)
    expect([r.major, r.severe, r.score]).toEqual([17, 43, 6])
  })

  it('Armadura de Rosamata tem a habilidade de gastar Esperança marcando Armadura', () => {
    const r = armorEntry('rosewild-armor')!
    expect(r.featureName).toBe('Esperança')
    expect(r.feature).toMatch(/Esperança/)
    expect([r.major, r.severe, r.score]).toEqual([11, 23, 5])
  })

  it('toda armadura com habilidade tem nome e texto, e os limiares sobem de patamar em patamar', () => {
    for (const a of ARMORS) {
      expect(Boolean(a.featureName) === Boolean(a.feature), a.id).toBe(true)
      expect(a.score, a.id).toBeGreaterThanOrEqual(3)
      expect(a.severe, a.id).toBeGreaterThan(a.major)
    }
  })

  it('as habilidades usam os nomes do livro', () => {
    const nome = (id: string) => armorEntry(id)!.featureName
    expect(nome('elundrian-chain-armor')).toBe('Égide')
    expect(nome('irontree-breastplate-armor')).toBe('Reforços')
    expect(nome('runetan-floating-armor')).toBe('Inconstante')
    expect(nome('tyris-soft-armor')).toBe('Furtividade')
    expect(nome('bellamoi-fine-armor')).toBe('Revestimento Dourado')
    expect(nome('spiked-plate-armor')).toBe('Cortante')
    expect(nome('channeling-armor')).toBe('Canalização')
    expect(nome('full-fortified-armor')).toBe('Fortificação')
    expect(nome('veritas-opal-armor')).toBe('Veraz')
    expect(nome('savior-chainmail')).toBe('Fatigante')
  })
})
