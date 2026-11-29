import type { DiceRoll } from '../../../../shared/types'
import { REACTIONS, judge, readCheck, type Advantage, type CheckKind, type CheckReading, type Crit, type Outcome } from './checkModel'

// ────────────────────────────────────────────────────────
// Rolagens dos outros jogadores, vistas por quem não rolou: o que dá para
// ler da rolagem gravada (dice_rolls) para mostrar o mesmo painel de teste
// (d20 com CD, bônus, sucesso ou falha) ou, nas demais (dano, dado de
// vida...), os dados rolando na bandeja. Sem tela.
// ────────────────────────────────────────────────────────

const CHECK_KINDS = ['skill', 'save', 'ability', 'attack', 'initiative', 'death']

interface Term { sides?: number; results?: number[]; type?: string; value?: number }

/** Teste (perícia, salvaguarda, ataque...) com o d20 em primeiro lugar, como o painel de teste grava. */
export function isCheckRoll(roll: DiceRoll): boolean {
  const c = roll.roll_context
  if (!c?.kind || !CHECK_KINDS.includes(c.kind) || typeof c.natural !== 'number') return false
  const first = roll.roll_breakdown?.[0] as Term | undefined
  return !!first && first.sides === 20 && Array.isArray(first.results) && first.results.length > 0
}

export interface WatchedCheck {
  label:     string
  character: string
  /** CD conhecida; `dcHidden` quando o mestre a escondeu (quem vê não sabe nem o resultado). */
  dc:        number | null
  dcHidden:  boolean
  advantage: Advantage
  reading:   CheckReading
  /** Soma dos bônus fixos (o que a ficha deu mais o bônus de situação). */
  bonus:     number
  /** A parte do bônus que a pessoa digitou na hora (situação da mesa). */
  situational: number
  reactions: { label: string; die: number; value: number }[]
  outcome:   Outcome
  crit:      Crit
}

export function watchedCheck(roll: DiceRoll): WatchedCheck {
  const c = roll.roll_context ?? {}
  const breakdown = roll.roll_breakdown ?? []
  const reading = readCheck(breakdown, roll.result)
  const bonus = breakdown.reduce((s, b) => s + (b.type === 'modifier' ? b.value : 0), 0)
  const dice = breakdown.slice(1).filter((b) => b.type === 'sum') as Term[]
  const reactions = (c.reactions ?? []).map((key, i) => {
    const def = REACTIONS.find((r) => r.key === key)
    return { label: def?.label ?? key, die: dice[i]?.sides ?? def?.die ?? 4, value: reading.reactionValues[i] ?? 0 }
  })
  return {
    label: roll.roll_label ?? 'Teste',
    character: c.character ?? '',
    dc: c.dc_hidden ? null : c.dc ?? null,
    dcHidden: !!c.dc_hidden,
    advantage: c.advantage ?? 'normal',
    reading, bonus, reactions, situational: c.situational ?? 0,
    outcome: c.dc_hidden ? null : c.outcome ?? null,
    crit: c.crit ?? (reading.natural === 20 ? 'crit' : reading.natural === 1 ? 'fumble' : null),
  }
}

// ── Vários jogadores rolando juntos ─────────────────────────────────────────
// Quando o mestre pede um teste para todo mundo, as rolagens chegam em rajada. Mostrar uma de cada vez (um painel 3D novo para cada
// uma) demorava dezenas de segundos e travava a página; a partir de GROUP_MIN testes esperando, eles passam a rolar JUNTOS, numa mesa
// só, com a lista de resultados (DndWatchGroup).

/** A partir de quantos testes esperando eles viram uma rolagem em grupo. */
export const GROUP_MIN = 2
/** Quanto espera (ms) uma rolagem sozinha na fila, para ver se outro jogador rolou junto e abrir os dois num grupo. */
export const GATHER_MS = 1200
/** Quantos entram numa mesa só (os dados ficam pequenos demais acima disso; o resto vem na rodada seguinte). */
export const GROUP_MAX = 12

/**
 * O que mostrar agora, tirando da fila: com GROUP_MIN testes ou mais esperando, os testes juntos (até GROUP_MAX, na ordem em que
 * chegaram); senão a primeira rolagem sozinha, como sempre foi. As rolagens que não são teste (dano, dado de vida...) nunca entram
 * no grupo: esperam a vez delas.
 */
export function takeNext(queue: readonly DiceRoll[]): { shown: DiceRoll[]; rest: DiceRoll[] } {
  if (queue.length === 0) return { shown: [], rest: [] }
  const checks = queue.filter(isCheckRoll)
  if (checks.length >= GROUP_MIN) {
    const shown = checks.slice(0, GROUP_MAX)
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
  /** Os d20 jogados (dois na vantagem ou desvantagem) e o que valeu. */
  d20s:      number[]
  natural:   number
  total:     number
  outcome:   Outcome
  crit:      Crit
  /** CD oculta que ainda não foi revelada: o resultado não aparece. */
  hidden:    boolean
  private:   boolean
}

/**
 * A lista de resultados de uma rolagem em grupo: do maior total para o menor (empate: pelo nome). `dcFor` devolve a CD revelada
 * de um pedido de CD oculta (ou null); com a CD à vista, o resultado vem gravado na própria rolagem.
 */
export function groupRows(rolls: readonly DiceRoll[], playerOf: (r: DiceRoll) => string, dcFor: (r: DiceRoll) => number | null = () => null): GroupRow[] {
  return rolls.map((r) => {
    const w = watchedCheck(r)
    const kind = r.roll_context?.kind as CheckKind | undefined
    const dc = w.dcHidden ? dcFor(r) : w.dc
    const outcome: Outcome = w.dcHidden ? (dc != null && kind ? judge(kind, w.reading.natural, w.reading.total, dc).outcome : null) : w.outcome
    return {
      id: r.id, player: playerOf(r), character: w.character, label: w.label, d20s: w.reading.d20s, natural: w.reading.natural,
      total: w.reading.total, outcome, crit: w.crit, hidden: w.dcHidden && dc == null, private: r.is_private,
    }
  }).sort((a, b) => b.total - a.total || a.player.localeCompare(b.player, 'pt-BR'))
}

/**
 * Os nomes em cima dos dados: quando dois dados caem perto, as etiquetas se sobrepõem. Empurra para baixo, uma linha por vez, a que
 * bate numa já colocada (sem sair da mesa: `maxY` é a altura dela). `x` é o centro da etiqueta e `y` o topo.
 */
export function spreadTags<T extends { x: number; y: number; text: string }>(tags: readonly T[], maxY: number, lineH = 19): T[] {
  const width = (t: { text: string }) => Math.min(92, 18 + t.text.length * 7)
  const placed: T[] = []
  for (const t of [...tags].sort((a, b) => a.y - b.y || a.x - b.x)) {
    let y = t.y
    const hits = (yy: number) => placed.some((p) => Math.abs(p.x - t.x) < (width(p) + width(t)) / 2 + 2 && Math.abs(p.y - yy) < lineH - 1)
    for (let i = 0; i < 6 && hits(y) && y + lineH <= maxY - lineH; i++) y += lineH
    placed.push({ ...t, y })
  }
  // na ordem de entrada, para a tela não embaralhar
  return tags.map((t) => placed.find((p) => p.text === t.text && p.x === t.x) ?? t)
}

/** Quantos passaram, quantos falharam e quantos ficaram sem veredito (sem CD, ou CD ainda oculta). */
export function groupSummary(rows: readonly GroupRow[]): { passed: number; failed: number; open: number } {
  return {
    passed: rows.filter((r) => r.outcome === 'success').length,
    failed: rows.filter((r) => r.outcome === 'failure').length,
    open: rows.filter((r) => r.outcome == null).length,
  }
}
