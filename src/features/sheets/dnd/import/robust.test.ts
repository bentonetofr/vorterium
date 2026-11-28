import { describe, expect, it } from 'vitest'
import { SPELLS } from '../catalog/spells'
import { makeSheet } from '../components/fixtures'
import { classLine } from '../model/sheetModel'
import { formToPayload } from '../model/sheetForm'
import { deriveDraft } from './ctx'
import { checkDraft } from './importService'
import { dandrelisFields } from './import.fixtures'
import { runImport } from './plan'
import type { PdfField, PdfFieldsRead } from './pdfFields'
import { readSheetFromPdf } from './readPdf'
import type { Answers, ImportDraft, ImportInput, Question } from './types'

// ────────────────────────────────────────────────────────
// Robustez da importação: a mesma ficha do Dandrelis, mas "bagunçada" de todo jeito que uma pessoa real bagunça (campos vazios,
// números com texto, níveis fora do normal, textos enormes, símbolos) e conferida contra os limites do banco. A importação nunca pode
// quebrar nem gerar um rascunho que o banco recusaria na hora de gravar.
// ────────────────────────────────────────────────────────

/** Sorteio com semente (mulberry32), pra o teste dar sempre o mesmo resultado. */
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const JUNK = [
  '', ' ', '-', '+', '+3', '-2', '0', '1', '99', '100', '99999', '-99999', '1,5', '1.5', '10/20', '5º', '5th', '20+', 'abc', 'MUITA', '—', '?',
  '1d8+2', 'Nível 5', 'Level 12', 'Guerreiro 3 / Mago 2', 'Fighter 5 / Rogue 3', 'Bardo 5, Clérigo 20', 'Mago 25', 'Bardo -1', 'Bardo 0',
  'x'.repeat(300), 'x'.repeat(5000), 'linha 1\nlinha 2\r\nlinha 3', '😀 emoji', '<b>html</b>', "aspas ' e \" duplas", '\u0000nulo', 'Ünïcødé àáâã',
  '0/0', '15 ft', '9 m', '30 pés', '7,5m', '25 / 30', 'NaN', 'Infinity', '1e9',
]

function mutate(read: PdfFieldsRead, seed: number, rate: number): PdfFieldsRead {
  const r = rng(seed)
  const fields: PdfField[] = read.fields.map((f) => {
    if (r() > rate) return f
    if (f.kind === 'check') return { ...f, value: r() < 0.5 }
    return { ...f, value: JUNK[Math.floor(r() * JUNK.length)] }
  })
  return { pageCount: read.pageCount, fields }
}

/** Responde a cada pergunta de um jeito qualquer, mas válido (o que uma pessoa distraída clicaria). */
function pickRandom(r: () => number) {
  return (q: Question): string | number | string[] => {
    if (q.kind === 'choice') return q.options[Math.floor(r() * q.options.length)].value
    if (q.kind === 'multi') return q.options.filter(() => r() < 0.7).map((o) => o.value)
    if (q.kind === 'number') return Math.round(q.min + r() * (q.max - q.min))
    return r() < 0.5 ? (q.defaultValue ?? '') : JUNK[Math.floor(r() * JUNK.length)].slice(0, 150)
  }
}

function drive(input: ImportInput, pick: (q: Question) => string | number | string[]): { draft: ImportDraft } | { stuck: string } {
  const answers: Answers = {}
  for (let i = 0; i < 120; i++) {
    const res = runImport(input, answers)
    if (res.done) return { draft: res.draft }
    answers[res.question.id] = pick(res.question)
  }
  return { stuck: 'perguntas demais' }
}

const inRange = (n: unknown, lo: number, hi: number) => typeof n === 'number' && Number.isFinite(n) && n >= lo && n <= hi

/** Os limites do banco (migrations 20240123, 20240127, 20240203 e 20240204), aplicados ao que a importação gravaria. */
function violations(draft: ImportDraft): string[] {
  const out: string[] = []
  const bad = (what: string, v: unknown) => out.push(`${what}: ${typeof v === 'string' ? JSON.stringify(v.slice(0, 40)) : String(v)}`)
  const sheet = makeSheet()
  const bundle = deriveDraft(sheet, draft)
  const classRows = draft.classes.map((c, i) => ({ id: `c${i}`, sheet_id: sheet.id, class_key: c.class_key, level: c.level, subclass_key: c.subclass_key, is_initial: c.is_initial, hp_rolls: c.hp_rolls, created_at: '', updated_at: '' }))
  const p = formToPayload(sheet, draft.form, bundle.derived, classLine(classRows, sheet.class_name, draft.form.class_names), classRows.length > 0) as Record<string, unknown>

  if (p.level !== undefined && !inRange(p.level, 1, 20)) bad('level', p.level)
  for (const [k, lo, hi] of [
    ['experience', 0, 1e9], ['armor_class', 0, 99], ['initiative_bonus', -99, 99], ['speed', 0, 999], ['proficiency_bonus', 0, 20],
    ['hp_current', 0, 1e9], ['hp_max', 1, 1e9], ['hp_temp', 0, 1e9],
    ['strength', 1, 30], ['dexterity', 1, 30], ['constitution', 1, 30], ['intelligence', 1, 30], ['wisdom', 1, 30], ['charisma', 1, 30],
    ['death_save_successes', 0, 3], ['death_save_failures', 0, 3], ['exhaustion', 0, 6],
    ['coin_cp', 0, 99999999], ['coin_sp', 0, 99999999], ['coin_ep', 0, 99999999], ['coin_gp', 0, 99999999], ['coin_pp', 0, 99999999],
  ] as [string, number, number][]) if (p[k] !== undefined && !inRange(p[k], lo, hi)) bad(k, p[k])
  if (typeof p.concentrating_on === 'string' && p.concentrating_on.length > 160) bad('concentrating_on', p.concentrating_on)
  if (p.hit_dice_used !== undefined && JSON.stringify(p.hit_dice_used).length > 900) bad('hit_dice_used', 'grande demais')

  for (const c of draft.classes) {
    if (!/^[a-z0-9_]{2,60}$/.test(c.class_key)) bad('class_key', c.class_key)
    if (!inRange(c.level, 1, 20) || !Number.isInteger(c.level)) bad('class level', c.level)
    if (c.subclass_key !== null && !/^[a-z0-9_]{2,60}$/.test(c.subclass_key)) bad('subclass_key', c.subclass_key)
    if (c.hp_rolls.length > c.level || c.hp_rolls.some((n) => !Number.isInteger(n) || n < 0 || n > 12)) bad('hp_rolls', c.hp_rolls.join(','))
  }
  const total = draft.classes.reduce((s, c) => s + c.level, 0)
  if (total > 20) bad('soma dos níveis', total)
  for (const a of draft.attacks) if (a.name.trim().length < 1 || a.name.trim().length > 120) bad('attack name', a.name)
  for (const i of draft.inventory) {
    if (i.name.trim().length < 1 || i.name.trim().length > 160) bad('inventory name', i.name)
    if (!Number.isInteger(i.quantity) || i.quantity < 1 || i.quantity > 9999) bad('inventory quantity', i.quantity)
    if (!inRange(i.weight, 0, 99999)) bad('inventory weight', i.weight)
  }
  for (const s of draft.spells) {
    if (s.name.trim().length < 1 || s.name.trim().length > 160) bad('spell name', s.name)
    if (!Number.isInteger(s.spell_level) || s.spell_level < 0 || s.spell_level > 9) bad('spell level', s.spell_level)
  }
  for (const f of draft.features) {
    if (f.name.trim().length < 1 || f.name.trim().length > 120) bad('feature name', f.name)
    if (f.notes.length > 2000) bad('feature notes', f.notes.length)
    if (f.level !== null && (!Number.isInteger(f.level) || f.level < 1 || f.level > 20)) bad('feature level', f.level)
    if (f.uses_max != null && (!Number.isInteger(f.uses_max) || f.uses_max < 0 || f.uses_max > 999)) bad('feature uses_max', f.uses_max)
    if (f.feature_key !== null && !/^[a-z0-9_]{2,80}$/.test(f.feature_key)) bad('feature_key', f.feature_key)
  }
  for (const s of draft.skills) if (s.expertise && !s.proficient) bad('perícia com especialização sem proficiência', s.skill_key)
  for (const pr of draft.proficiencies) if (pr.label.trim().length < 1) bad('proficiência sem nome', pr.entry_key)
  for (const [lvl, n] of Object.entries(draft.slotsUsed)) if (!Number.isInteger(n) || n < 0 || n > 99) bad(`espaços gastos do nível ${lvl}`, n)
  const problem = checkDraft(draft)
  if (problem && problem !== 'O personagem está sem nome.') bad('checkDraft', problem)
  return out
}

function oneRun(seed: number, rate: number): string[] {
  const read = readSheetFromPdf(mutate(dandrelisFields(), seed, rate))
  if (!read.ok) return []                       // o modelo deixou de ser reconhecido: o sistema recusa com clareza, e isso está certo
  const input: ImportInput = { read: read.sheet, existing: makeSheet(), spells: SPELLS }
  const r = rng(seed * 7919 + 1)
  try {
    const out = drive(input, pickRandom(r))
    if ('stuck' in out) return [`travou: ${out.stuck}`]
    return violations(out.draft)
  } catch (err) {
    return [`EXCEÇÃO: ${err instanceof Error ? err.message : String(err)}`]
  }
}

describe('importação com fichas bagunçadas (limites do banco)', () => {
  it('uma ficha toda em branco não quebra a importação', () => {
    const blank: PdfFieldsRead = { ...dandrelisFields(), fields: dandrelisFields().fields.map((f) => (f.kind === 'check' ? { ...f, value: false } : { ...f, value: '' })) }
    const read = readSheetFromPdf(blank)
    expect(read.ok).toBe(true)
    if (!read.ok) return
    const out = drive({ read: read.sheet, existing: makeSheet(), spells: SPELLS }, pickRandom(rng(3)))
    expect('draft' in out).toBe(true)
  })

  // Pesado (cada ficha refaz o plano a cada resposta e leva uns segundos): só roda com `VITE_FUZZ=1 npx vitest run robust`.
  it.skipIf(import.meta.env.VITE_FUZZ !== '1')('fichas bagunçadas: nenhuma quebra e nenhuma passa dos limites do banco', () => {
    const found = new Map<string, number>()
    for (let seed = 1; seed <= 40; seed++) for (const v of oneRun(seed, seed % 3 === 0 ? 0.5 : 0.08)) found.set(v, (found.get(v) ?? 0) + 1)
    const top = [...found.entries()].sort((x, y) => y[1] - x[1]).slice(0, 40).map(([k, n]) => `${n}× ${k}`)
    expect(top).toEqual([])
  }, 900_000)
})
