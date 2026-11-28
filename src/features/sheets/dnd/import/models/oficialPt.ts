import type { AbilityKey, SkillKey } from '../../rules/types'
import type { PdfField } from '../pdfFields'
import type { ReadSlot, ReadSpell, SheetRead } from '../readTypes'
import { matchWeapon } from '../match'
import { LANGUAGES } from '../steps/proficiency'
import { fold, similarity } from '../text'

// ────────────────────────────────────────────────────────
// Modelo "ficha oficial em português": a ficha preenchível de 3 páginas (a oficial da Wizards, traduzida), com campos como
// "Nome do Personagem", "Classe e Nível", "RB-STR-R" (salvaguarda), "PV TOTAL" e a lista de magias "Magia0..Magia91" na terceira página.
// Os nomes dos campos são fixos (aprendidos pelo relatório de um PDF real), então a leitura é exata. Duas coisas pedem cuidado:
//  • a lista de magias não diz o nível no nome: o nível vem da POSIÇÃO da linha (13+13+13+13+9+9+9+7+7 linhas por nível) e a bolinha
//    de preparada de cada linha é o "Check Box" de número correspondente;
//  • "Idiomas e outras Proficiências" é um campo só, com tudo misturado: é separado aqui em idiomas, ferramentas, armas e armaduras.
// ────────────────────────────────────────────────────────

export const OFICIAL_PT_MODEL = 'oficial-pt'

/** Campos que só existem neste modelo (comparados sem acento nem maiúsculas). */
const SIGNATURE = ['Nome do Personagem', 'Classe e Nível', 'Antecedente', 'STRmod', 'Res-STR', 'RB-STR-R', 'RB-Acrobacia', 'PV TOTAL', 'Total de Espaços Nível 1', 'Turques']

export function oficialPtMatch(fields: readonly PdfField[]): { found: number; total: number } {
  const names = new Set(fields.map((f) => fold(f.name)))
  return { found: SIGNATURE.filter((n) => names.has(fold(n))).length, total: SIGNATURE.length }
}

/** É esta ficha? Quase todos os campos-chave (uma versão pode trocar um ou dois nomes) e o nome do personagem. */
export function isOficialPt(fields: readonly PdfField[]): boolean {
  const { found, total } = oficialPtMatch(fields)
  return found >= total - 2 && fields.some((f) => fold(f.name) === fold('Nome do Personagem'))
}

const ABILITY_CODES: [AbilityKey, string][] = [
  ['strength', 'STR'], ['dexterity', 'DEX'], ['constitution', 'CON'], ['intelligence', 'INT'], ['wisdom', 'WIS'], ['charisma', 'CHA'],
]

/** Perícia → [campo do valor, caixa de proficiência]. O campo da Acrobacia tem o nome em inglês no PDF ("Acrobatics"). */
const SKILL_FIELDS: Record<SkillKey, [string, string]> = {
  acrobatics: ['Acrobatics', 'RB-Acrobacia'], arcana: ['Arcanismo', 'RB-Arcanismo'], athletics: ['Atletismo', 'RB-Atletismo'],
  deception: ['Blefar', 'RB-Blefar'], stealth: ['Furtividade', 'RB-Furtividade'], history: ['História', 'RB-História'],
  insight: ['Intuição', 'RB-Intuição'], intimidation: ['Intimidação', 'RB-Intimidação'], investigation: ['Investigação', 'RB-Investigação'],
  animal_handling: ['Lidar-com-Animais', 'RB-Lidar-com-Animais'], medicine: ['Medicina', 'RB-Medicina'], nature: ['Natureza', 'RB-Natureza'],
  perception: ['Percepção', 'RB-Percepção'], performance: ['Atuação', 'RB-Atuação'], persuasion: ['Persuasão', 'RB-Persuasão'],
  sleight_of_hand: ['Prestidigitação', 'RB-Prestidigitação'], religion: ['Religião', 'RB-Religião'], survival: ['Sobrevivência', 'RB-Sobrevivência'],
}

/** Linhas da lista de magias por nível, do 1º ao 9º (o que a ficha oficial traz). */
const ROWS_PER_LEVEL = [13, 13, 13, 13, 9, 9, 9, 7, 7]

/** Texto de inspiração: qualquer coisa escrita que não seja "não" ou zero conta como tendo inspiração. */
const NO_INSPIRATION = /^(0|n|nao|não|-|—|x?\s*)$/i

/** Primeiro número inteiro do começo de um texto ("5d8" → 5, "3" → 3), ou null. */
const leadingInt = (s: string): number | null => { const m = /^\s*(\d+)/.exec(s); return m ? Number(m[1]) : null }

/** Separa o campo "Idiomas e outras Proficiências" (tudo junto) nas categorias que a importação conhece. */
export function splitProficiencyText(text: string): {
  languages: string[]; tools: string[]; weapons: string[]
  armor: { light: boolean; medium: boolean; heavy: boolean; shields: boolean }
  weaponFlags: { simple: boolean; martial: boolean }
} {
  const out = {
    languages: [] as string[], tools: [] as string[], weapons: [] as string[],
    armor: { light: false, medium: false, heavy: false, shields: false },
    weaponFlags: { simple: false, martial: false },
  }
  type Section = 'lang' | 'armor' | 'weapon' | 'tool' | null
  let section: Section = null
  const isLanguage = (tok: string) => LANGUAGES.some((l) => similarity(tok, l) >= 0.75)
  for (const raw of text.split(/\r?\n/)) {
    let line = raw.trim()
    if (!line) continue
    // o título da seção, com ou sem dois-pontos ("Idiomas: Comum" ou "Armas simples, bestas"): vale para o resto da linha e das seguintes
    const head = /^(idiomas?|l[ií]nguas?|languages?|armaduras?|armas?|ferramentas?|instrumentos?|tools?)\b\s*[:\-–—]?\s*(.*)$/i.exec(line)
    if (head) {
      const h = fold(head[1])
      section = /^(idioma|lingua|language)/.test(h) ? 'lang' : /^armadura/.test(h) ? 'armor' : /^arma/.test(h) ? 'weapon' : 'tool'
      line = head[2]
    }
    for (const part of line.split(/[,;]|\s+e\s+/i)) {
      const tok = part.replace(/[.]+$/, '').trim()
      if (!tok) continue
      const t = fold(tok)
      if (/(^|\s)escudos?(\s|$)/.test(t)) { out.armor.shields = true; continue }
      if (section === 'armor' || /armadura/.test(t) || /^(leves?|medias?|pesadas?)$/.test(t)) {
        if (/leve/.test(t)) out.armor.light = true
        if (/media/.test(t)) out.armor.medium = true
        if (/pesada/.test(t)) out.armor.heavy = true
        if (/leve|media|pesada/.test(t)) continue
      }
      if (/\bsimples\b/.test(t) && (section === 'weapon' || /arma/.test(t))) { out.weaponFlags.simple = true; continue }
      if (/marciai?s?\b/.test(t) && (section === 'weapon' || /arma/.test(t))) { out.weaponFlags.martial = true; continue }
      // idioma só vale se for um idioma conhecido (um título de idiomas seguido de outra coisa não a transforma em idioma)
      if ((section === 'lang' || section === null) && isLanguage(tok)) { out.languages.push(tok); continue }
      if (section === 'weapon' || matchWeapon(tok)) { out.weapons.push(tok); continue }
      out.tools.push(tok)
    }
  }
  return out
}

export function readOficialPt(fields: readonly PdfField[]): SheetRead {
  const byName = new Map<string, PdfField[]>()
  for (const f of fields) { const k = fold(f.name); const l = byName.get(k); if (l) l.push(f); else byName.set(k, [f]) }

  /** O texto do campo (o primeiro que não está vazio; o mesmo campo pode estar em mais de uma página). */
  const text = (name: string): string => {
    for (const f of byName.get(fold(name)) ?? []) {
      if (typeof f.value === 'string' && f.value.trim() !== '' && !(f.kind === 'choice' && /^type or select$/i.test(f.value.trim()))) return f.value.trim()
    }
    return ''
  }
  const checked = (name: string): boolean => (byName.get(fold(name)) ?? []).some((f) => f.value === true)

  const abilities = {} as SheetRead['abilities']
  const saves = {} as SheetRead['saves']
  for (const [key, code] of ABILITY_CODES) {
    abilities[key] = { score: text(code), mod: text(`${code}mod`) }
    saves[key] = { value: text(`Res-${code}`), proficient: checked(`RB-${code}-R`) }
  }
  const skills = {} as SheetRead['skills']
  for (const [key, [value, box]] of Object.entries(SKILL_FIELDS) as [SkillKey, [string, string]][]) {
    // essa ficha não tem caixa de especialização: o valor escrito é que diz (a importação confere e pergunta se não bater)
    skills[key] = { value: text(value), proficient: checked(box), expertise: false }
  }

  // PV: "PV TOTAL" é o máximo e "PV" os atuais; se estiverem trocados (atuais maiores que o máximo), desfaz a troca
  let hpMax = text('PV TOTAL')
  let hpCurrent = text('PV')
  const mx = leadingInt(hpMax)
  const cu = leadingInt(hpCurrent)
  if (mx != null && cu != null && cu > mx) [hpMax, hpCurrent] = [hpCurrent, hpMax]

  // dados de vida: o campo com "5d8" é o total; o outro, os que restam
  const hdA = text('Dados de Vida')
  const hdB = text('Dados de Vida0')
  const hdPattern = /^\s*(\d+)\s*d\s*(\d+)/i
  const mA = hdPattern.exec(hdA)
  const mB = hdPattern.exec(hdB)
  const hitDice: SheetRead['combat']['hitDice'] = []
  if (mA || mB) {
    const total = mA ?? mB!
    const other = mA ? hdB : hdA
    hitDice.push({ die: `d${total[2]}`, total: total[1], left: leadingInt(other) != null ? String(leadingInt(other)) : '' })
  }

  // salvaguardas contra a morte: as seis caixas "Check Box 1..6"; a fileira de cima são os sucessos e a de baixo as falhas
  const deathBoxes = [1, 2, 3, 4, 5, 6].map((n) => (byName.get(fold(`Check Box ${n}`)) ?? [])[0]).filter((f): f is PdfField => !!f)
  const rows = [...deathBoxes].sort((a, b) => a.rect[1] - b.rect[1] || a.rect[0] - b.rect[0])
  const rowsReliable = deathBoxes.length === 6 && rows.some((f) => Math.abs(f.rect[1] - rows[0].rect[1]) > 3)
  const successes = rowsReliable ? rows.slice(0, 3) : deathBoxes.slice(0, 3)
  const failures = rowsReliable ? rows.slice(3) : deathBoxes.slice(3)

  const six = [1, 2, 3]
  const attacks = six.map((i) => ({ name: text(`Arma ${i}`), bonus: text(`Bônus ${i}`), damage: text(`Dano / Tipo ${i}`) })).filter((a) => a.name || a.bonus || a.damage)

  const prof = splitProficiencyText(text('Idiomas e outras Proficiências'))

  const attackText = text('Ataques e Magias')
  const extraFeatures = [text('Outras Características e Habilidades'), attackText ? `Ataques e magias\n${attackText}` : ''].filter(Boolean).join('\n\n')

  return {
    model: OFICIAL_PT_MODEL,
    identity: {
      characterName: text('Nome do Personagem'), playerName: text('Nome do Jogador'), classText: text('Classe e Nível'), raceText: text('Raça'),
      backgroundText: text('Antecedente'), alignmentText: text('Tendência'), xpText: text('Pontos de Experiência'), nextLevelText: '',
    },
    abilities, profBonus: text('ProfBonus'), inspiration: (() => { const v = text('Inspiration'); return v !== '' && !NO_INSPIRATION.test(v) })(), saves, skills,
    passivePerception: text('Passive'),
    combat: {
      ac: text('AC'), acBonus: '', initiative: text('Iniciativa'), speed: text('Deslocamento'), vision: '', darkvision: false,
      hpMax, hpCurrent, hpTemp: text('PV Temporários'), exhaustion: '', hitDice,
      deathSuccesses: successes.filter((f) => f.value === true).length,
      deathFailures: failures.filter((f) => f.value === true).length,
    },
    armor: { type: '', ac: '', maxDex: '', strength: '', shield: '', stealthDisadvantage: false },
    attacks, ammo: [], consumables: [], attuned: [],
    coins: { cp: '', sp: '', ep: '', gp: '', pp: '' },
    proficiencies: {
      armor: prof.armor,
      weapons: { simple: prof.weaponFlags.simple, martial: prof.weaponFlags.martial, other: prof.weapons.length > 0, otherText: prof.weapons.join(', ') },
      tools: prof.tools.join(', '), languages: prof.languages.join(', '),
    },
    texts: {
      feats: '', racialTraits: '', classFeatures: text('Caracteristicas e Habilidades'), backgroundFeature: '', additionalFeatures: extraFeatures,
      appearance: '', backstory: text('História do Personagem'), equipment: text('Equipamento'), equipment2: text('Tesouro'), allies: [text('Aliados e Organizações')].filter(Boolean).join('\n'),
      personality: text('Traços de Personalidade'), ideals: text('Ideais'), bonds: text('Ligações'), flaws: text('Defeitos'), madness: '',
    },
    bio: { age: text('Idade'), height: text('Altura'), weight: text('Peso'), eyes: text('Olhos'), skin: text('Pele'), hair: text('Cabelos'), faction: text('Nome da Facção') },
    featureRows: [],
    spellcasting: readSpellcasting(text, checked),
  }
}

function readSpellcasting(text: (n: string) => string, checked: (n: string) => boolean): SheetRead['spellcasting'] {
  const slots: ReadSlot[] = []
  for (let level = 1; level <= 9; level++) {
    const total = text(`Total de Espaços Nível ${level}`)
    const used = text(level === 1 ? 'Espaços Usados' : `Espaços Usados${level - 2}`)
    const t = leadingInt(total)
    const u = leadingInt(used)
    // a ficha diz quantos foram USADOS; a leitura guarda quantos RESTAM (total − usados)
    slots.push({ level, total, remaining: t != null && u != null ? String(Math.max(0, t - u)) : '', marked: 0 })
  }

  const spells: ReadSpell[] = []
  // truques: "Turques", "Turques0".."Turques6"
  for (const name of ['Turques', ...[0, 1, 2, 3, 4, 5, 6].map((n) => `Turques${n}`)]) {
    const v = text(name)
    if (v) spells.push({ name: v, level: 0, prepared: false, from: 'list', card: null })
  }
  // as linhas por nível: a linha i tem o campo "Magia" (i = 0) ou "Magia{i-1}" e a bolinha "Check Box 0" (i = 0) ou "Check Box {i+6}"
  let row = 0
  ROWS_PER_LEVEL.forEach((count, idx) => {
    for (let k = 0; k < count; k++, row++) {
      const v = text(row === 0 ? 'Magia' : `Magia${row - 1}`)
      if (!v) continue
      spells.push({ name: v, level: idx + 1, prepared: checked(row === 0 ? 'Check Box 0' : `Check Box ${row + 6}`), from: 'list', card: null })
    }
  })

  return { className: text('Classe de Conjurador'), ability: text('SpellcastingAbility'), dc: text('SpellSaveDC'), attack: text('SpellAtkBonus'), slots, spells }
}
