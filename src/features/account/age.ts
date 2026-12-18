/** Idade mínima pra usar o Vorterium. */
export const MIN_AGE = 18

/** "2000-05-31" → { y, m, d } (null se a data não existir de verdade, ex.: 31/02). */
export function parseBirth(iso: string): { y: number; m: number; d: number } | null {
  const mt = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim())
  if (!mt) return null
  const y = Number(mt[1]), m = Number(mt[2]), d = Number(mt[3])
  const t = new Date(Date.UTC(y, m - 1, d))
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null
  return { y, m, d }
}

/** Idade completa em anos na data `now` (null se a data de nascimento for inválida, futura ou antes de 1900). */
export function ageOn(iso: string, now: Date = new Date()): number | null {
  const b = parseBirth(iso)
  if (!b || b.y < 1900) return null
  let age = now.getFullYear() - b.y
  const before = now.getMonth() + 1 < b.m || (now.getMonth() + 1 === b.m && now.getDate() < b.d)
  if (before) age -= 1
  return age < 0 ? null : age
}

export function isAdult(iso: string, now: Date = new Date()): boolean {
  const a = ageOn(iso, now)
  return a !== null && a >= MIN_AGE
}

/** Mensagem pro formulário (null = tudo certo). */
export function birthProblem(iso: string, now: Date = new Date()): string | null {
  if (!iso.trim()) return 'Informe sua data de nascimento.'
  const a = ageOn(iso, now)
  if (a === null) return 'Data de nascimento inválida.'
  if (a < MIN_AGE) return `O Vorterium é só para maiores de ${MIN_AGE} anos.`
  return null
}
