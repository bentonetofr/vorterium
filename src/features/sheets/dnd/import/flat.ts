import type { PdfField } from './pdfFields'
import { fold } from './text'

// ────────────────────────────────────────────────────────
// Ficha oficial em português "achatada": a mesma ficha de 3 páginas, mas salva com Imprimir como PDF, então os campos do formulário
// viraram texto fixo e o PDF não diz mais o que é cada coisa. Como a folha é sempre a mesma (A4, caixas nos mesmos lugares), dá para
// descobrir pelo LUGAR: cada valor escrito cai dentro da caixa do campo. Aqui o texto do PDF (cada trecho com a posição) é conferido
// contra os rótulos impressos da folha (para ter certeza de que é essa ficha, e não outra) e vira uma lista de campos com os mesmos
// nomes do formulário, que o leitor da ficha oficial (models/oficialPt.ts) já entende.
// O que o texto não guarda são as caixinhas (marcadas ou não): a proficiência das salvaguardas e das perícias é deduzida dos números
// (valor − modificador ≥ bônus de proficiência) e as salvaguardas contra a morte ficam vazias.
// ────────────────────────────────────────────────────────

/** Um trecho de texto do PDF: onde começa (x, e y da linha de base, contados do canto de cima à esquerda, em pontos), a largura e o tamanho da letra. */
export interface FlatItem { s: string; x: number; y: number; w: number; fs: number }
export interface FlatPage { page: number; items: FlatItem[] }

type Rect = [number, number, number, number]

/** Rótulos impressos da folha, com a posição de cada um (para reconhecer a ficha). A posição é a do começo do trecho. */
export const FLAT_ANCHORS: { page: number; text: string; x: number; y: number }[] = [
  { page: 1, text: 'NOME DO PERSONAGEM', x: 67, y: 130 }, { page: 1, text: 'LASSE E NÍVEL', x: 267, y: 104 }, { page: 1, text: 'ANTECEDENTE', x: 373, y: 104 },
  { page: 1, text: 'NOME DO JOGADOR', x: 467, y: 104 }, { page: 1, text: 'BÔNUS DE PROFICIÊNCIA', x: 129, y: 210 }, { page: 1, text: 'PONTOS DE VIDA ATUAIS', x: 263, y: 279 },
  { page: 1, text: 'IDEAIS', x: 473, y: 279 }, { page: 1, text: 'LIGAÇÕES', x: 470, y: 333 }, { page: 1, text: 'DEFEITOS', x: 471, y: 386 },
  { page: 1, text: 'PERÍCIAS', x: 132, y: 596 }, { page: 1, text: 'ATAQUES E MAGIAS', x: 267, y: 596 }, { page: 1, text: 'EQUIPAMENTO', x: 276, y: 778 },
  { page: 1, text: 'CARACTERÍSTICAS E HABILIDADES', x: 435, y: 779 },
  { page: 2, text: 'IDADE', x: 259, y: 107 }, { page: 2, text: 'ALIADOS E ORGANIZAÇÕES', x: 352, y: 385 }, { page: 2, text: 'TESOURO', x: 379, y: 779 },
]
const ANCHOR_TOL = 8
const ANCHORS_NEEDED_P1 = 9
const ANCHORS_NEEDED_P2 = 2

/** É a ficha oficial em português (achatada)? Confere os rótulos impressos nos lugares certos da folha. */
export function isFlatOficialPt(pages: readonly FlatPage[] | undefined): boolean {
  if (!pages || pages.length < 2) return false
  const hits = (n: number) => FLAT_ANCHORS.filter((a) => a.page === n).filter((a) => {
    const page = pages.find((p) => p.page === n)
    return !!page?.items.some((i) => fold(i.s) === fold(a.text) && Math.abs(i.x - a.x) <= ANCHOR_TOL && Math.abs(i.y - a.y) <= ANCHOR_TOL)
  }).length
  return hits(1) >= ANCHORS_NEEDED_P1 && hits(2) >= ANCHORS_NEEDED_P2
}

// ── Onde fica cada campo (x0, y0, x1, y1 do ponto onde o texto começa) ──────────────────

const ABILITIES = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'] as const
const ABILITY_STEP = 69.6
const abilityScore = (k: number): Rect => { const t = 208 + ABILITY_STEP * k; return [28, t - 12, 95, t + 10] }
const abilityMod = (k: number): Rect => { const t = 208 + ABILITY_STEP * k; return [28, t + 12, 95, t + 28] }
const saveRect = (k: number): Rect => { const y = 244 + 13 * k; return [98, y - 6, 126, y + 6.5] }

/** As 18 perícias na ordem da folha: campo do valor, caixa de proficiência e atributo. */
const SKILLS: { value: string; box: string; ability: (typeof ABILITIES)[number] }[] = [
  { value: 'Acrobatics', box: 'RB-Acrobacia', ability: 'DEX' }, { value: 'Arcanismo', box: 'RB-Arcanismo', ability: 'INT' }, { value: 'Atletismo', box: 'RB-Atletismo', ability: 'STR' },
  { value: 'Atuação', box: 'RB-Atuação', ability: 'CHA' }, { value: 'Blefar', box: 'RB-Blefar', ability: 'CHA' }, { value: 'Furtividade', box: 'RB-Furtividade', ability: 'DEX' },
  { value: 'História', box: 'RB-História', ability: 'INT' }, { value: 'Intimidação', box: 'RB-Intimidação', ability: 'CHA' }, { value: 'Intuição', box: 'RB-Intuição', ability: 'WIS' },
  { value: 'Investigação', box: 'RB-Investigação', ability: 'INT' }, { value: 'Lidar-com-Animais', box: 'RB-Lidar-com-Animais', ability: 'WIS' }, { value: 'Medicina', box: 'RB-Medicina', ability: 'WIS' },
  { value: 'Natureza', box: 'RB-Natureza', ability: 'INT' }, { value: 'Percepção', box: 'RB-Percepção', ability: 'WIS' }, { value: 'Persuasão', box: 'RB-Persuasão', ability: 'CHA' },
  { value: 'Prestidigitação', box: 'RB-Prestidigitação', ability: 'DEX' }, { value: 'Religião', box: 'RB-Religião', ability: 'INT' }, { value: 'Sobrevivência', box: 'RB-Sobrevivência', ability: 'WIS' },
]
const SKILL_FIRST = 356
const SKILL_STEP = 13.12
const skillRect = (k: number): Rect => { const y = SKILL_FIRST + SKILL_STEP * k; return [98, y - 6, 126, y + 6.5] }

/** Campos de uma linha só (juntam o que houver na caixa), por página. */
const LINE_FIELDS: { page: number; name: string; rect: Rect }[] = [
  { page: 1, name: 'Classe e Nível', rect: [255, 86, 365, 101] }, { page: 1, name: 'Antecedente', rect: [368, 86, 462, 101] }, { page: 1, name: 'Nome do Jogador', rect: [462, 86, 570, 101] },
  { page: 1, name: 'Nome do Personagem', rect: [30, 92, 250, 127] }, { page: 1, name: 'Raça', rect: [255, 108, 365, 126] }, { page: 1, name: 'Tendência', rect: [368, 108, 462, 126] },
  { page: 1, name: 'Pontos de Experiência', rect: [462, 108, 570, 126] }, { page: 1, name: 'Inspiration', rect: [118, 150, 190, 172] }, { page: 1, name: 'ProfBonus', rect: [90, 200, 125, 222] },
  { page: 1, name: 'AC', rect: [205, 178, 272, 200] }, { page: 1, name: 'Iniciativa', rect: [275, 180, 332, 205] }, { page: 1, name: 'Deslocamento', rect: [332, 180, 396, 205] },
  { page: 1, name: 'PV TOTAL', rect: [250, 226, 345, 243] }, { page: 1, name: 'PV', rect: [250, 248, 345, 272] }, { page: 1, name: 'PV Temporários', rect: [250, 298, 345, 326] },
  { page: 1, name: 'Dados de Vida0', rect: [245, 344, 300, 360] }, { page: 1, name: 'Dados de Vida', rect: [232, 362, 300, 382] }, { page: 1, name: 'Passive', rect: [28, 606, 75, 632] },
  { page: 2, name: 'Idade', rect: [250, 88, 360, 102] }, { page: 2, name: 'Altura', rect: [360, 88, 455, 102] }, { page: 2, name: 'Peso', rect: [455, 88, 570, 103] },
  { page: 2, name: 'Olhos', rect: [250, 112, 360, 128] }, { page: 2, name: 'Pele', rect: [360, 112, 455, 128] }, { page: 2, name: 'Cabelos', rect: [455, 112, 570, 128] },
  { page: 2, name: 'Nome da Facção', rect: [392, 160, 570, 180] },
  { page: 3, name: 'Classe de Conjurador', rect: [50, 95, 262, 122] }, { page: 3, name: 'SpellcastingAbility', rect: [270, 100, 380, 122] },
  { page: 3, name: 'SpellSaveDC', rect: [385, 100, 470, 122] }, { page: 3, name: 'SpellAtkBonus', rect: [470, 95, 570, 122] },
]

/** Caixas de texto com várias linhas (as linhas ficam separadas por quebra de linha). Algumas ocupam mais de um retângulo. */
const BLOCK_FIELDS: { page: number; name: string; rects: Rect[] }[] = [
  { page: 1, name: 'Traços de Personalidade', rects: [[400, 150, 570, 220]] }, { page: 1, name: 'Ideais', rects: [[400, 232, 570, 273]] },
  { page: 1, name: 'Ligações', rects: [[400, 285, 570, 327]] }, { page: 1, name: 'Defeitos', rects: [[400, 340, 570, 380]] },
  { page: 1, name: 'Caracteristicas e Habilidades', rects: [[396, 395, 570, 860]] },
  { page: 1, name: 'Ataques e Magias', rects: [[210, 483, 396, 606], [210, 606, 258, 628]] }, { page: 1, name: 'Equipamento', rects: [[258, 604, 396, 776]] },
  { page: 1, name: 'Idiomas e outras Proficiências', rects: [[28, 632, 200, 772]] },
  { page: 2, name: 'Aliados e Organizações', rects: [[215, 150, 386, 383]] }, { page: 2, name: 'Outras Características e Habilidades', rects: [[215, 392, 570, 611]] },
  { page: 2, name: 'História do Personagem', rects: [[28, 395, 210, 860]] }, { page: 2, name: 'Tesouro', rects: [[215, 613, 570, 860]] },
]

/** A tabela de ataques: três linhas, cada uma com nome, bônus e dano/tipo. */
const ATTACK_ROWS: [number, number][] = [[418, 440], [440, 460], [460, 481]]
const ATTACK_COLS: { name: string; x0: number; x1: number }[] = [{ name: 'Arma', x0: 210, x1: 286 }, { name: 'Bônus', x0: 286, x1: 318 }, { name: 'Dano / Tipo', x0: 318, x1: 396 }]

// ── Leitura ──────────────────────────────────────────────────────────────

/** Os rótulos impressos (letras pequenas, só maiúsculas) e o rodapé não são o que a pessoa escreveu. */
function isPrinted(i: FlatItem): boolean {
  if (i.fs <= 5.4) return true
  return i.fs <= 6.9 && /^[A-ZÀ-ÝÇ&/().,\s-]+$/.test(i.s.trim()) && !/^\d+$/.test(i.s.trim())
}

const inRect = (i: FlatItem, r: Rect) => i.x >= r[0] && i.x < r[2] && i.y >= r[1] && i.y < r[3]

function pick(page: FlatPage | undefined, rects: Rect[]): FlatItem[] {
  if (!page) return []
  return page.items.filter((i) => i.s.trim() !== '' && !isPrinted(i) && rects.some((r) => inRect(i, r)))
}

/** Junta os trechos em linhas (mesma linha de base, da esquerda para a direita). */
function toLines(items: FlatItem[]): string[] {
  const sorted = [...items].sort((a, b) => a.y - b.y || a.x - b.x)
  const lines: { y: number; parts: FlatItem[] }[] = []
  for (const i of sorted) {
    const line = lines.find((l) => Math.abs(l.y - i.y) <= 3)
    if (line) line.parts.push(i); else lines.push({ y: i.y, parts: [i] })
  }
  return lines.map((l) => l.parts.sort((a, b) => a.x - b.x).map((p) => p.s.trim()).join(' ').replace(/\s+/g, ' ').trim()).filter(Boolean)
}

const oneLine = (items: FlatItem[]) => toLines(items).join(' ')
const intOf = (s: string): number | null => { const m = /-?\d+/.exec(s.replace(/[−–]/g, '-')); return m ? Number(m[0]) : null }
const modOf = (score: number) => Math.floor((score - 10) / 2)

export interface FlatRead { fields: PdfField[]; notes: string[] }

/** Faz da ficha achatada a lista de campos do formulário (com os nomes do PDF preenchível). */
export function flatOficialPtFields(pages: readonly FlatPage[]): FlatRead {
  const byPage = (n: number) => pages.find((p) => p.page === n)
  const fields: PdfField[] = []
  const add = (name: string, value: string | boolean, page = 1, kind: PdfField['kind'] = typeof value === 'boolean' ? 'check' : 'text') =>
    fields.push({ name, kind, value, page, rect: [0, 0, 0, 0] })

  for (const f of LINE_FIELDS) add(f.name, oneLine(pick(byPage(f.page), [f.rect])), f.page)
  const attackPage = byPage(1)
  ATTACK_ROWS.forEach(([y0, y1], k) => {
    for (const c of ATTACK_COLS) add(`${c.name} ${k + 1}`, oneLine(pick(attackPage, [[c.x0, y0, c.x1, y1]])))
  })
  const pageText = (n: number, rects: Rect[]) => toLines(pick(byPage(n), rects)).join('\n')
  for (const b of BLOCK_FIELDS) add(b.name, pageText(b.page, b.rects), b.page)

  // atributos, modificadores, salvaguardas e perícias (a proficiência vem dos números)
  const prof = intOf(fields.find((f) => f.name === 'ProfBonus')?.value as string ?? '')
  const mods: Record<string, number> = {}
  ABILITIES.forEach((code, k) => {
    const score = oneLine(pick(byPage(1), [abilityScore(k)]))
    const mod = oneLine(pick(byPage(1), [abilityMod(k)]))
    add(code, score); add(`${code}mod`, mod)
    const n = intOf(score)
    mods[code] = intOf(mod) ?? (n != null ? modOf(n) : 0)
  })
  const proficient = (value: string, base: number) => { const v = intOf(value); return v != null && prof != null && prof > 0 && v - base >= prof }
  ABILITIES.forEach((code, k) => {
    const value = oneLine(pick(byPage(1), [saveRect(k)]))
    add(`Res-${code}`, value); add(`RB-${code}-R`, proficient(value, mods[code]))
  })
  SKILLS.forEach((sk, k) => {
    const value = oneLine(pick(byPage(1), [skillRect(k)]))
    add(sk.value, value); add(sk.box, proficient(value, mods[sk.ability]))
  })

  // páginas de magias: só o cabeçalho é lido pela posição; o resto da página vira texto, para nada se perder
  const notes = ['Ficha achatada (sem campos de formulário): li o texto pela posição na folha. As caixinhas (salvaguardas contra a morte, magias preparadas) não aparecem no texto e ficaram vazias; a proficiência das salvaguardas e das perícias foi deduzida dos números.']
  const spellLines = toLines((byPage(3)?.items ?? []).filter((i) => i.y > 135 && i.s.trim() !== '' && !isPrinted(i) && !(i.fs >= 11 && /^\d$/.test(i.s.trim()))))
  if (spellLines.length > 0) {
    const other = fields.find((f) => f.name === 'Outras Características e Habilidades')!
    other.value = [other.value, `Magias (copiadas da ficha)\n${spellLines.join('\n')}`].filter(Boolean).join('\n\n')
    notes.push('As magias da ficha achatada foram copiadas como texto para as características; adicione-as pelo Livro de magias.')
  }

  // campos que só existem para o leitor reconhecer o modelo (a lista de magias e os espaços ficam vazios)
  add('Total de Espaços Nível 1', '', 3); add('Turques', '', 3)
  return { fields, notes }
}
