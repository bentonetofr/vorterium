import { prepareDieAtlas } from './dieMesh'
import { webglAvailable } from './DiceStage'
import { warmSimulation } from './simulateAsync'
import { getSkin } from './skins'
import type { DieKind } from './polyhedra'
import type { RollBreakdownItem } from '../../shared/types'

// ────────────────────────────────────────────────────────
// Quando a rolagem de outro jogador chega, o painel dela só abre um instante depois (timing.ts). Esse instante é usado para deixar
// pronto o que travaria a página com o dado já rolando: as texturas do conjunto dele e o trabalhador da física.
// ────────────────────────────────────────────────────────

const KIND_BY_SIDES: Record<number, DieKind> = { 2: 'd2', 3: 'd3', 4: 'd4', 6: 'd6', 8: 'd8', 10: 'd10', 12: 'd12', 20: 'd20', 100: 'd100' }

export function warmRoll(row: { dice_skin?: string | null; roll_breakdown?: RollBreakdownItem[] | null }): void {
  warmSimulation()
  if (!webglAvailable()) return   // o palco 2D não usa texturas
  const skin = getSkin(row.dice_skin)
  const kinds = new Set<DieKind>()
  for (const b of row.roll_breakdown ?? []) {
    if (!('sides' in b)) continue
    const k = KIND_BY_SIDES[b.sides]
    if (k) kinds.add(k)
  }
  const run = () => { for (const k of kinds) { try { prepareDieAtlas(k, skin) } catch { /* pinta na hora de rolar */ } } }
  const idle = (window as Window & { requestIdleCallback?: (fn: () => void, o?: { timeout: number }) => number }).requestIdleCallback
  if (idle) idle(run, { timeout: 300 })
  else window.setTimeout(run, 0)
}
