// ────────────────────────────────────────────────────────
// Trapaça nos Dados de Dualidade do DaggerHeart (ferramenta privada do dono, ver ownerTools.ts e rollNudge.ts).
// Os modos genéricos (máximo, mínimo, número) não servem aqui: forçar os dois d12 pro mesmo número é sempre dados iguais, ou seja,
// sucesso crítico. Então o DaggerHeart tem modos próprios, que escolhem o RESULTADO do teste. Só contas puras, pra testar.
// ────────────────────────────────────────────────────────

export type DualityForce = 'esperanca' | 'medo' | 'critico' | 'falha'

export const DUALITY_FORCES: readonly DualityForce[] = ['esperanca', 'medo', 'critico', 'falha']

export function isDualityForce(v: unknown): v is DualityForce {
  return typeof v === 'string' && (DUALITY_FORCES as readonly string[]).includes(v)
}

export const DUALITY_INFO: Record<DualityForce, { label: string; hint: string }> = {
  esperanca: { label: 'Esperança', hint: 'Dado de Esperança no máximo e o de Medo baixo: a maior soma possível, com Esperança (o jogador ganha 1).' },
  medo:      { label: 'Medo',      hint: 'Dado de Medo no 12 e o de Esperança mais baixo: o resultado sai com Medo (o mestre ganha 1 de Medo).' },
  critico:   { label: 'Crítico',   hint: 'Os dois dados iguais: sucesso crítico, que vale como sucesso mesmo abaixo da Dificuldade.' },
  falha:     { label: 'Falha',     hint: 'Esperança 1 e Medo 2: a menor soma possível, com Medo (o mestre ganha 1 de Medo).' },
}

export interface ForcedDuality {
  hope: number
  fear: number
  /** O d6 de vantagem ou desvantagem (null = deixa sortear ou não tem). */
  advDie: number | null
}

const between = (rnd: () => number, a: number, b: number) => a + Math.floor(rnd() * (b - a + 1))

/**
 * Os dados que o modo manda sair. `hopeSides`: Dado de Esperança que não é d12 (o d20 de algumas habilidades).
 * O dado que não é o escolhido sai sorteado, pra não parecer fixo.
 */
export function forceDuality(
  mode: DualityForce,
  opts: { hopeSides?: number; advantage?: 'vantagem' | 'desvantagem' | null; rnd?: () => number } = {},
): ForcedDuality {
  const rnd = opts.rnd ?? Math.random
  const hopeMax = opts.hopeSides && opts.hopeSides > 0 ? opts.hopeSides : 12
  const adv = opts.advantage ?? null
  // vantagem soma o d6 e desvantagem subtrai: quem quer o melhor resultado põe 6 na vantagem e 1 na desvantagem; quem quer o pior, o contrário
  const good = adv === 'vantagem' ? 6 : adv === 'desvantagem' ? 1 : null
  const bad = adv === 'vantagem' ? 1 : adv === 'desvantagem' ? 6 : null
  switch (mode) {
    case 'esperanca': return { hope: hopeMax, fear: between(rnd, 1, 11), advDie: good }
    case 'medo':      return { hope: between(rnd, 1, Math.min(hopeMax, 11)), fear: 12, advDie: null }
    case 'critico': { const v = between(rnd, 6, Math.min(hopeMax, 12)); return { hope: v, fear: v, advDie: good } }
    case 'falha':     return { hope: 1, fear: 2, advDie: bad }
  }
}
