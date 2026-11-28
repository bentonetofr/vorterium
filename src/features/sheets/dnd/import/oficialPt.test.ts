import { describe, expect, it } from 'vitest'
import { SPELLS } from '../catalog/spells'
import { makeSheet } from '../components/fixtures'
import { dandrelisFields } from './import.fixtures'
import { drive, realistic } from './import.testkit'
import { isJohnBard } from './models/johnbard'
import { isOficialPt, oficialPtMatch, readOficialPt, splitProficiencyText } from './models/oficialPt'
import { TOBIAS, oficialPtFields } from './oficialPt.fixture'
import { readSheetFromPdf } from './readPdf'
import type { SheetRead } from './readTypes'

const read = (values = TOBIAS, opts?: { flatDeathRects?: boolean }): SheetRead => readOficialPt(oficialPtFields(values, opts).fields)

describe('ficha oficial em português (3 páginas, 329 campos)', () => {
  it('tem os 329 campos do relatório e é reconhecida (e não confundida com a JohnBard)', () => {
    const f = oficialPtFields()
    expect(f.fields).toHaveLength(329)
    expect(f.fields.filter((x) => x.page === 1)).toHaveLength(101)
    expect(f.fields.filter((x) => x.page === 2)).toHaveLength(12)
    expect(f.fields.filter((x) => x.page === 3)).toHaveLength(216)
    expect(isOficialPt(f.fields)).toBe(true)
    expect(oficialPtMatch(f.fields)).toEqual({ found: 10, total: 10 })
    expect(isJohnBard(f.fields)).toBe(false)
    expect(isOficialPt(dandrelisFields().fields)).toBe(false)
    const out = readSheetFromPdf(f)
    expect(out.ok && out.sheet.model).toBe('oficial-pt')
  })

  it('uma versão que troca um ou dois nomes continua reconhecida; outra ficha não', () => {
    const fewer = oficialPtFields().fields.filter((x) => !['Turques', 'Antecedente'].includes(x.name))
    expect(isOficialPt(fewer)).toBe(true)
    expect(isOficialPt(oficialPtFields().fields.filter((x) => !['Turques', 'Antecedente', 'PV TOTAL'].includes(x.name)))).toBe(false)
  })

  it('identidade, atributos, salvaguardas e perícias', () => {
    const r = read()
    expect(r.identity).toMatchObject({ characterName: 'Tobias Ventoforte', playerName: 'Fulano', classText: 'Bardo 5', raceText: 'Meio-Elfo', backgroundText: 'Artista', alignmentText: 'Caótico e Bom', xpText: '6500' })
    expect(r.abilities.charisma).toEqual({ score: '18', mod: '+4' })
    expect(r.abilities.strength).toEqual({ score: '13', mod: '+1' })
    expect(r.profBonus).toBe('+3')
    expect(r.saves.dexterity).toEqual({ value: '+5', proficient: true })
    expect(r.saves.charisma.proficient).toBe(true)
    expect(r.saves.strength.proficient).toBe(false)
    // o campo da Acrobacia se chama "Acrobatics" no PDF
    expect(r.skills.acrobatics).toEqual({ value: '+5', proficient: true, expertise: false })
    expect(r.skills.performance).toMatchObject({ value: '+7', proficient: true })
    expect(r.skills.insight.proficient).toBe(true)
    expect(r.skills.stealth).toEqual({ value: '+3', proficient: false, expertise: false })
    expect(r.passivePerception).toBe('13')
  })

  it('combate: PV máximo e atuais, dados de vida, morte e inspiração', () => {
    const r = read()
    expect(r.combat).toMatchObject({ ac: '13', initiative: '+3', speed: '9 m', hpMax: '33', hpCurrent: '28', hpTemp: '3', deathSuccesses: 1, deathFailures: 1 })
    expect(r.combat.hitDice).toEqual([{ die: 'd8', total: '5', left: '4' }])
    expect(r.inspiration).toBe(true)
    expect(read({ ...TOBIAS, Inspiration: '' }).inspiration).toBe(false)
    expect(read({ ...TOBIAS, Inspiration: 'não' }).inspiration).toBe(false)
  })

  it('PV com os dois campos trocados (atual maior que o máximo) são destrocados', () => {
    const r = read({ ...TOBIAS, PV: '33', 'PV TOTAL': '28' })
    expect(r.combat.hpMax).toBe('33')
    expect(r.combat.hpCurrent).toBe('28')
  })

  it('dados de vida: o campo com "5d8" é o total, em qualquer ordem; sem nenhum, não inventa', () => {
    expect(read({ ...TOBIAS, 'Dados de Vida': '4', 'Dados de Vida0': '5d8' }).combat.hitDice).toEqual([{ die: 'd8', total: '5', left: '4' }])
    expect(read({ ...TOBIAS, 'Dados de Vida': '', 'Dados de Vida0': '' }).combat.hitDice).toEqual([])
    expect(read({ ...TOBIAS, 'Dados de Vida': '5', 'Dados de Vida0': '4' }).combat.hitDice).toEqual([])
  })

  it('salvaguardas contra a morte: a fileira de cima são os sucessos; sem posições confiáveis, vale a ordem 1-3 e 4-6', () => {
    const only = (v: Record<string, boolean>) => read({ ...TOBIAS, 'Check Box 1': false, 'Check Box 5': false, ...v })
    expect(only({ 'Check Box 2': true, 'Check Box 3': true }).combat).toMatchObject({ deathSuccesses: 2, deathFailures: 0 })
    expect(only({ 'Check Box 4': true, 'Check Box 6': true }).combat).toMatchObject({ deathSuccesses: 0, deathFailures: 2 })
    expect(read({ ...TOBIAS }, { flatDeathRects: true }).combat).toMatchObject({ deathSuccesses: 1, deathFailures: 1 })
  })

  it('ataques, textos livres e dados físicos', () => {
    const r = read()
    expect(r.attacks).toEqual([
      { name: 'Rapieira', bonus: '+5', damage: '1d8+2 perfurante' },
      { name: 'Adaga', bonus: '+5', damage: '1d4+2 perfurante' },
    ])
    expect(r.texts.equipment).toContain('Alaúde')
    expect(r.texts.equipment2).toBe('Uma flauta antiga.')
    expect(r.texts.personality).toBe('Curioso e falante.')
    expect(r.texts.backstory).toContain('contadores de histórias')
    expect(r.texts.classFeatures).toContain('Inspiração de Bardo')
    expect(r.texts.additionalFeatures).toContain('Ataques e magias\nRapieira: acuidade.')
    expect(r.texts.allies).toBe('A Companhia do Vento')
    expect(r.bio).toEqual({ age: '32', height: '1,60', weight: '64 kg', eyes: 'verdes', skin: 'branca', hair: 'ondulados', faction: 'Zhentarim' })
  })

  it('magias: o nível vem da posição da linha e a bolinha é o "Check Box" certo', () => {
    const s = read().spellcasting
    expect(s).toMatchObject({ className: 'Bardo', ability: 'Carisma', dc: '15', attack: '+7' })
    const by = (n: string) => s.spells.find((x) => x.name === n)!
    expect(by('Zombaria Cruel')).toMatchObject({ level: 0, prepared: false })
    expect(by('Mãos Mágicas').level).toBe(0)
    expect(by('Curar Ferimentos')).toMatchObject({ level: 1, prepared: true })
    expect(by('Palavra Curativa')).toMatchObject({ level: 1, prepared: true })
    expect(by('Sono')).toMatchObject({ level: 1, prepared: false })
    expect(by('Invisibilidade')).toMatchObject({ level: 2, prepared: true })
    expect(by('Dissipar Magia')).toMatchObject({ level: 3, prepared: false })
    expect(s.spells).toHaveLength(7)
  })

  it('a primeira e a última linha de cada nível caem no nível certo (13, 13, 13, 13, 9, 9, 9, 7, 7 linhas), com a bolinha certa', () => {
    // campo da magia → [nível, bolinha de preparada]; a linha 0 é "Magia" + "Check Box 0", e a linha i é "Magia{i-1}" + "Check Box {i+6}"
    const table: [string, number, string][] = [
      ['Magia', 1, 'Check Box 0'], ['Magia0', 1, 'Check Box 7'], ['Magia11', 1, 'Check Box 18'],
      ['Magia12', 2, 'Check Box 19'], ['Magia24', 2, 'Check Box 31'],
      ['Magia25', 3, 'Check Box 32'], ['Magia37', 3, 'Check Box 44'],
      ['Magia38', 4, 'Check Box 45'], ['Magia50', 4, 'Check Box 57'],
      ['Magia51', 5, 'Check Box 58'], ['Magia59', 5, 'Check Box 66'],
      ['Magia60', 6, 'Check Box 67'], ['Magia68', 6, 'Check Box 75'],
      ['Magia69', 7, 'Check Box 76'], ['Magia77', 7, 'Check Box 84'],
      ['Magia78', 8, 'Check Box 85'], ['Magia84', 8, 'Check Box 91'],
      ['Magia85', 9, 'Check Box 92'], ['Magia91', 9, 'Check Box 98'],
    ]
    for (const [field, level, box] of table) {
      const marked = read({ [field]: 'Teste', [box]: true } as Record<string, string | boolean>).spellcasting.spells[0]
      expect(marked, field).toMatchObject({ name: 'Teste', level, prepared: true })
      const plain = read({ [field]: 'Teste' } as Record<string, string>).spellcasting.spells[0]
      expect(plain.prepared, field).toBe(false)
    }
  })

  it('espaços de magia: a ficha diz quantos foram usados, a leitura guarda quantos restam', () => {
    const slots = read().spellcasting.slots
    expect(slots[0]).toMatchObject({ level: 1, total: '4', remaining: '3' })
    expect(slots[1]).toMatchObject({ level: 2, total: '3', remaining: '1' })
    expect(slots[2]).toMatchObject({ level: 3, total: '2', remaining: '2' })
    expect(slots[3]).toMatchObject({ level: 4, total: '', remaining: '' })
  })

  it('"Idiomas e outras Proficiências" (um campo só) é separado em idiomas, armaduras, armas e ferramentas', () => {
    const r = read().proficiencies
    expect(r.languages).toBe('Comum, Élfico, Anão')
    expect(r.armor).toEqual({ light: true, medium: false, heavy: false, shields: false })
    expect(r.weapons).toMatchObject({ simple: true, martial: false, other: true, otherText: 'bestas de mão, rapieiras' })
    expect(r.tools).toBe('Alaúde, Flauta')
  })

  it('sem títulos nas linhas, idioma conhecido vai para idiomas e o resto para ferramentas', () => {
    const p = splitProficiencyText('Comum, Élfico, Alaúde, Escudos, Armaduras médias e pesadas, armas marciais')
    expect(p.languages).toEqual(['Comum', 'Élfico'])
    expect(p.tools).toEqual(['Alaúde'])
    expect(p.armor).toEqual({ light: false, medium: true, heavy: true, shields: true })
    expect(p.weaponFlags).toEqual({ simple: false, martial: true })
    expect(splitProficiencyText('')).toEqual({ languages: [], tools: [], weapons: [], armor: { light: false, medium: false, heavy: false, shields: false }, weaponFlags: { simple: false, martial: false } })
  })

  it('uma ficha em branco é lida sem erro', () => {
    const r = readOficialPt(oficialPtFields().fields)
    expect(r.identity.characterName).toBe('')
    expect(r.spellcasting.spells).toEqual([])
    expect(r.combat.hitDice).toEqual([])
    expect(r.attacks).toEqual([])
  })
})

describe('importação completa da ficha oficial em português', () => {
  it('o planejador chega a um rascunho: classe, magias, proficiências e a história (com a pergunta de onde colocar)', () => {
    const out = readSheetFromPdf(oficialPtFields(TOBIAS))
    expect(out.ok).toBe(true)
    if (!out.ok) return
    const { result, asked } = drive(realistic, {}, () => ({ read: out.sheet, existing: makeSheet(), spells: SPELLS }))
    expect(result.done).toBe(true)
    if (!result.done) return
    const d = result.draft
    expect(d.form.character_name).toBe('Tobias Ventoforte')
    expect(d.classes).toHaveLength(1)
    expect(d.classes[0]).toMatchObject({ class_key: 'bard', level: 5 })
    expect(d.form.charisma).toBe(18)
    expect(d.form.dexterity_save_proficient).toBe(true)
    expect(d.skills.map((s) => s.skill_key)).toEqual(expect.arrayContaining(['acrobatics', 'performance', 'persuasion', 'insight']))
    expect(d.spells.length).toBeGreaterThan(0)
    expect(d.proficiencies.map((p) => p.label)).toEqual(expect.arrayContaining(['Alaúde']))
    expect(asked.some((q) => q.id === 'dest:backstory')).toBe(true)
    expect(d.form.backstory).toContain('contadores de histórias')
    expect(d.attacks.length).toBeGreaterThan(0)
  })
})
