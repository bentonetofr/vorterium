import { parseDiceFormula, recordRoll, rollParsedFormula } from '../../../dice/services/diceService'
import { getMyDiceSkin } from '../../../dice3d/diceSkinService'
import { DEFAULT_SKIN } from '../../../dice3d/skins'
import { duality, dualityLabel, rollDie, type DualityResult } from '../model/dice'
import { dualityStageDice } from '../model/watch'
import { dualityOwnSkin } from '../model/skinMode'
import type { DiceRoll } from '../../../../shared/types'
import type { StageDie } from '../../../dice3d/DiceStage'
import { stageDiceFor } from '../../dnd/rolls/diceKinds'
import { gainFear } from './dhFearService'
import { takeDualityForce, forcedDie } from '../../../owner/ownerTools'
import { forceDuality } from '../../../owner/dualityForce'

/** Um dado solto do DaggerHeart (descanso, Movimento de Morte): o sorteio de sempre, ou o que a ferramenta do dono mandar. */
export function rollDieOwner(sides: number): number {
  return forcedDie(1, sides) ?? rollDie(sides)
}

// ────────────────────────────────────────────────────────
// Rolagens do DaggerHeart na mesa: os Dados de Dualidade (2d12: o primeiro é o Dado de Esperança, o segundo o de Medo)
// e rolagens de dano. Cada uma vai para o histórico da campanha, como as dos outros sistemas.
// ────────────────────────────────────────────────────────

export interface DhRollTarget {
  campaignId: string
  /** Sem ficha (rolador de dados do site), vai vazio. */
  sheetId: string | null
  character: string
}

export interface DualityArgs extends DhRollTarget {
  label: string
  modifier: number
  difficulty?: number | null
  advantage?: 'vantagem' | 'desvantagem' | null
  /** Teste de reação: não gera Esperança nem Medo. */
  reaction?: boolean
  /** Dado de Esperança diferente de d12 (ex.: d20 em algumas habilidades). */
  hopeSides?: number
  /** Resposta a um pedido de teste do mestre. */
  requestId?: string
  /** A Dificuldade do pedido é oculta: não vai gravada com a rolagem. */
  dcHidden?: boolean
}

export interface DualityRolled {
  roll: DiceRoll
  result: DualityResult
  /** Os dados para o palco 3D: Esperança (dourado), Medo (roxo) e, se houver, o d6 de vantagem ou desvantagem. */
  dice: StageDie[]
  skin: string
}

export async function rollDualityDice(a: DualityArgs): Promise<DualityResult> {
  return (await rollDualityStaged(a)).result
}

export async function rollDualityStaged(a: DualityArgs): Promise<DualityRolled> {
  const skin = await getMyDiceSkin().catch(() => DEFAULT_SKIN)
  const rolled = rollParsedFormula(parseDiceFormula('2d12'))
  const first = rolled.breakdown[0]
  const results = first && 'results' in first && Array.isArray(first.results) ? (first.results as number[]) : [rollDie(12), rollDie(12)]
  let hope = results[0] ?? rollDie(12)
  let fear = results[1] ?? rollDie(12)
  if (a.hopeSides && a.hopeSides !== 12) hope = rollDie(a.hopeSides)
  let advDie = a.advantage ? rollDie(6) : 0
  // ferramenta privada do dono: escolhe como o teste sai (ownerTools.ts / rollNudge.ts); vira rolagem forçada, que não conta pras conquistas
  const force = takeDualityForce()
  if (force) {
    const f = forceDuality(force, { hopeSides: a.hopeSides, advantage: a.advantage ?? null })
    hope = f.hope
    fear = f.fear
    if (a.advantage && f.advDie !== null) advDie = f.advDie
    // o histórico guarda os mesmos dados que o teste mostra (o Dado de Esperança d20 guarda o d12 que o sorteio gravou, como sempre)
    const stored = [Math.min(hope, 12), fear]
    if (first && 'results' in first && Array.isArray(first.results)) {
      first.results = stored
      if ('subtotal' in first) first.subtotal = stored[0] + stored[1]
    }
    rolled.total = stored[0] + stored[1]
    rolled.legacyIndividualResults = stored
    rolled.forced = true
  }
  const res = duality({ hope, fear, modifier: a.modifier, advantage: a.advantage ?? null, advantageDie: advDie, difficulty: a.difficulty ?? null })

  const sign = a.modifier >= 0 ? `+${a.modifier}` : `${a.modifier}`
  const adv = a.advantage ? ` ${a.advantage === 'vantagem' ? '+' : '−'}d6(${advDie})` : ''
  const label = `${a.label}: ${hope}+${fear} ${sign}${adv} = ${res.total} · ${dualityLabel(res)}`
  // o que os outros jogadores precisam para ver os mesmos dados (a Dificuldade oculta fica de fora: o veredito só sai para quem tem direito a ela)
  const ownSkin = dualityOwnSkin()
  const shown = {
    hope, fear, modifier: a.modifier, ...(a.hopeSides === 20 ? { hopeSides: 20 } : {}),
    ...(a.advantage ? { adv: a.advantage, advDie } : {}),
    ...(!a.dcHidden && a.difficulty != null ? { difficulty: a.difficulty } : {}),
    ...(a.reaction ? { reaction: true } : {}), ...(ownSkin ? { ownSkin: true } : {}),
  }
  const roll = await recordRoll(a.campaignId, rolled, false, {
    label,
    skin,
    context: {
      system: 'daggerheart', kind: 'custom', ...(a.sheetId ? { sheet_id: a.sheetId } : {}), character: a.character,
      dc: a.dcHidden ? null : a.difficulty ?? null, ...(a.dcHidden ? { dc_hidden: true } : {}), ...(a.requestId ? { request_id: a.requestId } : {}),
      duality: shown,
    },
  })
  // rolou com Medo: o mestre ganha 1 Medo, à vista de todos (teste de reação não conta)
  if (!a.reaction && res.kind === 'medo') void gainFear(a.campaignId).catch(() => {})
  return { roll, result: res, dice: dualityStageDice(shown, skin), skin }
}

export interface DamageArgs extends DhRollTarget {
  label: string
  /** Dado do dano, ex.: "d8+3". */
  dice: string
  proficiency: number
  /** Bônus fixos somados (Treinamento de Combate etc.). */
  extra: number
  critical: boolean
}

export interface DamageResult {
  total: number
  formula: string
  dice: number[]
  /** Dados para o palco 3D. */
  stage: StageDie[]
  skin: string
}

export async function rollDamage(a: DamageArgs): Promise<DamageResult> {
  const skin = await getMyDiceSkin().catch(() => DEFAULT_SKIN)
  const m = a.dice.trim().match(/^d(\d+)(?:\s*([+-])\s*(\d+))?$/i)
  if (!m) throw new Error('Dado de dano inválido.')
  const sides = Number(m[1])
  const fixed = m[3] ? (m[2] === '-' ? -Number(m[3]) : Number(m[3])) : 0
  // no crítico começa do valor máximo dos dados e soma a rolagem normal
  const critBase = a.critical ? sides * a.proficiency : 0
  const bonus = fixed + a.extra + critBase
  const formula = `${a.proficiency}d${sides}${bonus ? (bonus > 0 ? `+${bonus}` : `${bonus}`) : ''}`
  const rolled = rollParsedFormula(parseDiceFormula(formula))
  const first = rolled.breakdown[0]
  const dice = first && 'results' in first && Array.isArray(first.results) ? (first.results as number[]) : []
  await recordRoll(a.campaignId, rolled, false, {
    label: `${a.label}${a.critical ? ' (crítico)' : ''}: ${formula} = ${rolled.total}`,
    skin,
    context: { system: 'daggerheart', kind: 'damage', sheet_id: a.sheetId ?? undefined, character: a.character },
  })
  return { total: rolled.total, formula, dice, stage: stageDiceFor(rolled.breakdown, skin), skin }
}

/** Rolagem livre de uma fórmula (Dado de Inspiração, Dados de Oração, efeitos de cartas…). */
export async function rollFree(a: DhRollTarget & { label: string; formula: string }): Promise<number> {
  const skin = await getMyDiceSkin().catch(() => DEFAULT_SKIN)
  const rolled = rollParsedFormula(parseDiceFormula(a.formula))
  await recordRoll(a.campaignId, rolled, false, {
    label: `${a.label}: ${a.formula} = ${rolled.total}`,
    skin,
    context: { system: 'daggerheart', kind: 'custom', sheet_id: a.sheetId ?? undefined, character: a.character },
  })
  return rolled.total
}
