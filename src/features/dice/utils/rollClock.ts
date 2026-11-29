import { ROLL_LEAD_S } from '../../dice3d/timing'

// ────────────────────────────────────────────────────────
// Quando cada rolagem dos outros chegou a esta tela. Quem rolou grava a rolagem e começa a animação quase no mesmo instante; os outros
// recebem a rolagem e abrem o painel um pouco depois (timing.ts). Para as duas telas rolarem em TEMPO REAL, a animação dos outros entra
// "cortada": começa já no ponto da linha do tempo em que a de quem rolou está, em vez de começar do zero e terminar atrasada.
// ────────────────────────────────────────────────────────

const MAX_KEPT = 300
const arrivals = new Map<string, number>()

export function noteArrival(id: string, at: number = typeof performance !== 'undefined' ? performance.now() : Date.now()): void {
  arrivals.set(id, at)
  if (arrivals.size > MAX_KEPT) { const first = arrivals.keys().next().value; if (first !== undefined) arrivals.delete(first) }
}

/**
 * Quantos segundos da rolagem de quem rolou já passaram agora (para a animação dos outros pular). Com várias rolagens juntas vale a
 * que chegou por último (ninguém vê o resultado antes de o dado de quem rolou parar). Rolagem que não chegou ao vivo (a própria,
 * uma lista antiga): 0, a animação inteira.
 */
export function startAtFor(ids: readonly string[], now: number = typeof performance !== 'undefined' ? performance.now() : Date.now()): number {
  const cuts = ids.map((id) => arrivals.get(id)).filter((a): a is number => a !== undefined).map((a) => (now - a) / 1000 - ROLL_LEAD_S)
  return cuts.length === 0 ? 0 : Math.max(0, Math.min(...cuts))
}

/** Só pros testes. */
export function resetArrivals(): void { arrivals.clear() }
