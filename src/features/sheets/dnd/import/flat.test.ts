import { describe, expect, it } from 'vitest'
import { FLAT_ANCHORS, flatOficialPtFields, isFlatOficialPt, type FlatItem, type FlatPage } from './flat'
import { SPELLS } from '../catalog/spells'
import { makeSheet } from '../components/fixtures'
import { drive, realistic } from './import.testkit'
import { readSheetFromPdf } from './readPdf'

// Uma ficha INVENTADA no desenho da ficha oficial em português, achatada: os rótulos impressos nos lugares da folha e os valores
// escritos dentro das caixas (as posições vêm do desenho da folha, medidas num PDF real; os textos são inventados).
const at = (s: string, x: number, y: number, fs = 7.8): FlatItem => ({ s, x, y, w: s.length * 4, fs })
const labels = (page: number): FlatItem[] => FLAT_ANCHORS.filter((a) => a.page === page).map((a) => at(a.text, a.x, a.y, 6.3))

function sheet(over: { p1?: FlatItem[]; p2?: FlatItem[]; p3?: FlatItem[] } = {}): FlatPage[] {
  const p1: FlatItem[] = [
    ...labels(1),
    at('Mariel Voss', 99, 111, 18), at('Guerreiro Nível 5', 263, 96, 8.8), at('Soldado', 371, 95, 8.8), at('Bia', 467, 95, 8.8),
    at('Humana', 262, 121, 8.8), at('Leal e Bom', 373, 121, 8.8), at('6500', 468, 121, 8.8),
    at('16', 44, 208, 21.4), at('3', 53, 227, 9.7), at('14', 44, 278, 21.4), at('2', 53, 297, 9.7), at('15', 44, 347, 21.4), at('2', 53, 367, 9.7),
    at('10', 44, 417, 21.4), at('0', 53, 437, 9.7), at('12', 44, 487, 21.4), at('1', 53, 506, 9.7), at('8', 50, 556, 21.4), at('-1', 51, 576, 9.7),
    at('3', 102, 213, 13.6),
    at('6', 113, 244, 6.8), at('2', 115, 257, 6.8), at('5', 115, 270, 6.8), at('0', 115, 283, 6.8), at('1', 115, 296, 6.8), at('-1', 114, 309, 6.8),
    // Atletismo (3ª perícia): 3 + 3 = 6, proficiente; Furtividade (6ª): só o modificador
    at('6', 113, 356 + 13.12 * 2, 6.8), at('2', 114, 356 + 13.12 * 5, 6.8),
    at('18', 229, 193, 21.4), at('2', 291, 195, 16.9), at('9', 343, 196, 16.9),
    at('44', 280, 266, 21.4), at('5d10', 238, 376, 17.5), at('3d10', 252, 353, 9.7),
    at('Espada longa', 218, 429, 9.7), at('7', 292, 431, 12.5), at('1d8 + 3', 320, 429, 8.3),
    at('Adaga', 219, 450, 12.5), at('5', 291, 451, 12.5), at('1d4 + 2', 320, 450, 8.3),
    at('Corda de seda', 262, 621), at('Tocha (3)', 262, 630), at('IDIOMA:', 33, 655), at('Comum', 66, 655), at('e', 99, 655), at('Élfico', 110, 655),
    at('Gosta de ajudar', 407, 184, 7.3), at('Honra acima de tudo', 407, 247, 7.3), at('Sua família', 407, 301, 7.3), at('Teimosia', 407, 354, 7.3),
    at('Ataque Extra: ataca duas vezes', 399, 470), at('Retomar Fôlego', 399, 489),
    at('Surto de ação (1 uso)', 216, 497), at('13', 34, 624, 13.6),
  ]
  const p2: FlatItem[] = [
    ...labels(2), at('30', 258, 97, 9.7), at('1,80', 368, 97, 9.7), at('80kg', 463, 98, 9.7), at('Verdes', 259, 123, 9.7), at('Clara', 368, 123, 9.7), at('Loiro', 462, 123, 9.7),
    at('Guilda dos Escudeiros', 410, 174), at('Mestre Aldo', 218, 183), at('Cresceu em uma vila', 34, 422), at('à beira do rio.', 34, 432),
    at('Talento: Sortudo', 218, 411), at('Mapa do tesouro', 218, 633),
  ]
  return [{ page: 1, items: [...p1, ...(over.p1 ?? [])] }, { page: 2, items: [...p2, ...(over.p2 ?? [])] }, { page: 3, items: [at('Habilidade', 279, 126, 6.8), ...(over.p3 ?? [])] }]
}

describe('ficha oficial em português achatada (Imprimir como PDF)', () => {
  it('reconhece a ficha pelos rótulos impressos nos lugares da folha', () => {
    expect(isFlatOficialPt(sheet())).toBe(true)
    expect(isFlatOficialPt(undefined)).toBe(false)
    expect(isFlatOficialPt([{ page: 1, items: [at('texto qualquer', 100, 100)] }, { page: 2, items: [] }])).toBe(false)
    // a mesma folha deslocada (outro tamanho de papel ou escala): não confia
    const moved = sheet().map((p) => ({ ...p, items: p.items.map((i) => ({ ...i, x: i.x + 40, y: i.y + 40 })) }))
    expect(isFlatOficialPt(moved)).toBe(false)
  })

  it('o importador lê a ficha achatada como a oficial: identidade, atributos, combate e textos', () => {
    const out = readSheetFromPdf({ pageCount: 3, fields: [], textItems: 100, flat: sheet() })
    expect(out.ok).toBe(true)
    if (!out.ok) return
    const s = out.sheet
    expect(s.model).toBe('oficial-pt')
    expect(s.identity).toMatchObject({ characterName: 'Mariel Voss', classText: 'Guerreiro Nível 5', backgroundText: 'Soldado', playerName: 'Bia', raceText: 'Humana', alignmentText: 'Leal e Bom', xpText: '6500' })
    expect(s.abilities.strength).toEqual({ score: '16', mod: '3' })
    expect(s.abilities.charisma).toEqual({ score: '8', mod: '-1' })
    expect(s.profBonus).toBe('3')
    expect(s.passivePerception).toBe('13')
    expect(s.combat).toMatchObject({ ac: '18', initiative: '2', speed: '9', hpCurrent: '44', hpMax: '' })
    expect(s.combat.hitDice).toEqual([{ die: 'd10', total: '5', left: '3' }])
    expect(s.attacks).toEqual([{ name: 'Espada longa', bonus: '7', damage: '1d8 + 3' }, { name: 'Adaga', bonus: '5', damage: '1d4 + 2' }])
    expect(s.texts.personality).toBe('Gosta de ajudar')
    expect(s.texts.ideals).toBe('Honra acima de tudo')
    expect(s.texts.bonds).toBe('Sua família')
    expect(s.texts.flaws).toBe('Teimosia')
    expect(s.texts.classFeatures).toBe('Ataque Extra: ataca duas vezes\nRetomar Fôlego')
    expect(s.texts.equipment).toBe('Corda de seda\nTocha (3)')
    expect(s.texts.backstory).toBe('Cresceu em uma vila\nà beira do rio.')
    expect(s.texts.allies).toBe('Mestre Aldo')
    expect(s.texts.equipment2).toBe('Mapa do tesouro')
    expect(s.bio).toMatchObject({ age: '30', height: '1,80', weight: '80kg', eyes: 'Verdes', skin: 'Clara', hair: 'Loiro', faction: 'Guilda dos Escudeiros' })
    expect(s.proficiencies.languages).toBe('Comum, Élfico')
    expect(s.flatNotes?.[0]).toContain('achatada')
  })

  it('as caixinhas que o texto não guarda são deduzidas dos números (valor − modificador ≥ proficiência)', () => {
    const out = readSheetFromPdf({ pageCount: 3, fields: [], textItems: 100, flat: sheet() })
    if (!out.ok) throw new Error('não leu')
    expect(out.sheet.saves.strength.proficient).toBe(true)      // 6 = 3 (modificador) + 3 (proficiência)
    expect(out.sheet.saves.dexterity.proficient).toBe(false)    // 2 = só o modificador
    expect(out.sheet.skills.athletics).toMatchObject({ value: '6', proficient: true })
    expect(out.sheet.skills.stealth).toMatchObject({ value: '2', proficient: false })
    expect(out.sheet.combat.deathSuccesses).toBe(0)
  })

  it('texto na página das magias não se perde: vira texto nas características, com um aviso', () => {
    const read = flatOficialPtFields(sheet({ p3: [at('Mísseis Mágicos', 60, 380), at('Escudo Arcano', 60, 395), at('6', 36, 355, 11.7)] }))
    const other = read.fields.find((f) => f.name === 'Outras Características e Habilidades')!.value as string
    expect(other).toContain('Mísseis Mágicos')
    expect(other).toContain('Escudo Arcano')
    expect(other).not.toMatch(/^6$/m)
    expect(read.notes.some((n) => n.includes('Livro de magias'))).toBe(true)
  })

  it('os rótulos impressos nunca viram valor', () => {
    const out = readSheetFromPdf({ pageCount: 3, fields: [], textItems: 100, flat: sheet() })
    if (!out.ok) throw new Error('não leu')
    expect(JSON.stringify(out.sheet.texts)).not.toMatch(/ATAQUES E MAGIAS|EQUIPAMENTO|IDEAIS|DEFEITOS|LIGAÇÕES/)
    expect(out.sheet.identity.characterName).toBe('Mariel Voss')
  })

  it('a importação termina com a ficha achatada e o resumo traz o aviso das caixinhas', () => {
    const out = readSheetFromPdf({ pageCount: 3, fields: [], textItems: 100, flat: sheet() })
    if (!out.ok) throw new Error('não leu')
    const read = out.sheet
    const { result } = drive(realistic, {}, () => ({ read, existing: makeSheet(), spells: SPELLS }))
    expect(result.done).toBe(true)
    if (result.done) {
      expect(result.draft.form.character_name).toBe('Mariel Voss')
      expect(result.draft.report.some((l) => l.includes('Ficha achatada'))).toBe(true)
    }
  })
})
