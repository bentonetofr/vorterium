import type { DiceRoll, DiceRollContext } from '../../../../shared/types'
import type { StageDie } from '../../../dice3d/DiceStage'
import { DH_FEAR_SKIN, DH_HOPE_SKIN, DEFAULT_SKIN } from '../../../dice3d/skins'
import { duality, dualityLabel, type DualityKind, type DualityResult } from './dice'

// ────────────────────────────────────────────────────────
// Rolagens de Dualidade vistas por quem não rolou (e os dados que o palco 3D mostra, iguais para quem rolou e para quem assiste).
// Tudo puro, sem tela: o que dá para ler da rolagem gravada (dice_rolls.roll_context.duality) e como várias rolagens juntas viram
// um grupo. Os dados: Esperança dourado e Medo roxo (ou, com a opção, o conjunto da própria pessoa) e o d6 de vantagem ou desvantagem.
// ────────────────────────────────────────────────────────

type Dual = NonNullable<DiceRollContext['duality']>

/** Os dados do palco para uma Dualidade: Esperança, Medo e, se houver, o d6 de vantagem ou desvantagem. */
export function dualityStageDice(d: Pick<Dual, 'hope' | 'fear' | 'hopeSides' | 'adv' | 'advDie' | 'ownSkin'>, skin: string | null | undefined): StageDie[] {
  const mine = d.ownSkin ? skin || DEFAULT_SKIN : null
  const dice: StageDie[] = [
    { kind: d.hopeSides === 20 ? 'd20' : 'd12', value: d.hope, skin: mine ?? DH_HOPE_SKIN },
    { kind: 'd12', value: d.fear, skin: mine ?? DH_FEAR_SKIN },
  ]
  if (d.adv && d.advDie) dice.push({ kind: 'd6', value: d.advDie, skin: skin || DEFAULT_SKIN })
  return dice
}

/** Uma Dualidade gravada pelo rolador do DaggerHeart. */
export function isDualityRoll(roll: DiceRoll): boolean {
  const c = roll.roll_context
  return c?.system === 'daggerheart' && !!c.duality && typeof c.duality.hope === 'number' && typeof c.duality.fear === 'number'
}

export interface WatchedDuality {
  /** O que o teste era ("Agilidade", "Dualidade"), sem a conta que vem depois dos dois-pontos. */
  label:      string
  character:  string
  hope:       number
  fear:       number
  hopeSides:  number
  advantage:  'vantagem' | 'desvantagem' | null
  advDie:     number
  modifier:   number
  total:      number
  kind:       DualityKind
  /** Dificuldade conhecida; `hidden` quando o mestre a escondeu. */
  difficulty: number | null
  hidden:     boolean
  /** null sem Dificuldade (ou com ela oculta e ainda não revelada). */
  success:    boolean | null
  reaction:   boolean
  requestId:  string | null
  result:     DualityResult
}

/** O texto do teste sem a conta: "Agilidade (Furtivo): 7+5 +2 = 14 · Sucesso com Medo" vira "Agilidade (Furtivo)". */
export function testLabel(label: string | null | undefined): string {
  const l = (label ?? '').trim()
  const i = l.indexOf(':')
  return (i > 0 ? l.slice(0, i) : l) || 'Dualidade'
}

/**
 * Lê a Dualidade de uma rolagem. `revealedDc` é a Dificuldade de um pedido com Dificuldade oculta, quando quem vê já tem direito a ela
 * (o mestre, ou quem já respondeu ao pedido): sem ela, o veredito não aparece.
 */
export function watchedDuality(roll: DiceRoll, revealedDc: number | null = null): WatchedDuality {
  const c = roll.roll_context ?? {}
  const d = c.duality!
  const hidden = !!c.dc_hidden
  const difficulty = hidden ? revealedDc : d.difficulty ?? c.dc ?? null
  const result = duality({ hope: d.hope, fear: d.fear, modifier: d.modifier, advantage: d.adv ?? null, advantageDie: d.advDie ?? 0, difficulty })
  return {
    label: testLabel(roll.roll_label), character: c.character ?? '', hope: d.hope, fear: d.fear, hopeSides: d.hopeSides ?? 12,
    advantage: d.adv ?? null, advDie: d.advDie ?? 0, modifier: d.modifier, total: result.total, kind: result.kind, difficulty,
    hidden, success: result.success, reaction: !!d.reaction, requestId: c.request_id ?? null, result,
  }
}

/** "Sucesso com Esperança", "Falha com Medo", "Sucesso crítico" (ou só "com Medo" sem Dificuldade). */
export function verdictText(w: Pick<WatchedDuality, 'kind' | 'success' | 'hidden'>): string {
  if (w.hidden && w.success === null) return w.kind === 'critico' ? 'Sucesso crítico' : `com ${w.kind === 'esperanca' ? 'Esperança' : 'Medo'}`
  return dualityLabel({ kind: w.kind, success: w.success })
}

// ── Vários jogadores rolando juntos ─────────────────────────────────────────

/** A partir de quantas Dualidades esperando elas rolam juntas numa mesa só. */
export const GROUP_MIN = 2
/** Quantas entram numa mesa só (cada uma tem 2 ou 3 dados; acima disso os dados ficam pequenos demais). */
export const GROUP_MAX = 6

/** O que mostrar agora, tirando da fila: Dualidades juntas (até GROUP_MAX) ou a primeira rolagem sozinha; as que não são Dualidade esperam a vez. */
export function takeNext(queue: readonly DiceRoll[]): { shown: DiceRoll[]; rest: DiceRoll[] } {
  if (queue.length === 0) return { shown: [], rest: [] }
  const duals = queue.filter(isDualityRoll)
  if (duals.length >= GROUP_MIN) {
    const shown = duals.slice(0, GROUP_MAX)
    const taken = new Set(shown.map((r) => r.id))
    return { shown, rest: queue.filter((r) => !taken.has(r.id)) }
  }
  return { shown: [queue[0]], rest: queue.slice(1) }
}

export interface GroupRow {
  id:        string
  player:    string
  character: string
  label:     string
  hope:      number
  fear:      number
  total:     number
  kind:      DualityKind
  success:   boolean | null
  /** Dificuldade oculta e ainda não revelada: o veredito não aparece. */
  hidden:    boolean
  private:   boolean
}

/** A lista de resultados de um grupo, do maior total para o menor (empate: pelo nome). `dcFor` devolve a Dificuldade revelada de um pedido oculto. */
export function groupRows(rolls: readonly DiceRoll[], playerOf: (r: DiceRoll) => string, dcFor: (r: DiceRoll) => number | null = () => null): GroupRow[] {
  return rolls.filter(isDualityRoll).map((r) => {
    const w = watchedDuality(r, dcFor(r))
    return {
      id: r.id, player: playerOf(r), character: w.character, label: w.label, hope: w.hope, fear: w.fear, total: w.total, kind: w.kind,
      success: w.success, hidden: w.hidden && w.difficulty == null, private: r.is_private,
    }
  }).sort((a, b) => b.total - a.total || a.player.localeCompare(b.player, 'pt-BR'))
}

/** Quantos passaram, quantos falharam e quantos ficaram sem veredito; e quantos tiraram Esperança, Medo e críticos. */
export function groupSummary(rows: readonly GroupRow[]): { passed: number; failed: number; open: number; hope: number; fear: number; crit: number } {
  return {
    passed: rows.filter((r) => r.success === true).length,
    failed: rows.filter((r) => r.success === false).length,
    open: rows.filter((r) => r.success === null).length,
    hope: rows.filter((r) => r.kind === 'esperanca').length,
    fear: rows.filter((r) => r.kind === 'medo').length,
    crit: rows.filter((r) => r.kind === 'critico').length,
  }
}
