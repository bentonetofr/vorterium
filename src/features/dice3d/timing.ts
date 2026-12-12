// ────────────────────────────────────────────────────────
// O tempo de uma rolagem, num lugar só. Quem rola grava a rolagem no banco ANTES de a animação começar, e o banco avisa os outros na
// hora: eles viam o resultado (aviso no sino, painel de quem rolou, atividade) antes de o dado de quem rolou parar. Para isso não
// acontecer:
//  • a animação de quem rola dura no máximo MAX_ROLL_S (os arremessos mais longos tocam um pouco mais rápido, até MAX_SPEEDUP);
//  • tudo que os OUTROS veem dessa rolagem espera REVEAL_DELAY_MS depois que ela chega, tempo de sobra para o dado de quem rolou
//    parar e o resultado aparecer para ele primeiro.
// ────────────────────────────────────────────────────────

/** Duração máxima da animação de uma rolagem, em segundos (sem contar o pulinho final de {@link SETTLE_S}). */
export const MAX_ROLL_S = 5
/** O pulinho final do dado ao parar (DiceStage.stepSettle). */
export const SETTLE_S = 0.36
/** O quanto o arremesso pode tocar mais rápido que o normal para caber em MAX_ROLL_S. */
export const MAX_SPEEDUP = 2
/** E o mais devagar: um arremesso curtinho é esticado até a duração da rolagem, mas sem virar câmera lenta. */
export const MIN_SPEED = 0.75
/** O teto de velocidade de quando a duração é fixa (um arremesso muito longo é comprimido mais). */
export const MAX_FIXED_SPEEDUP = 2.4
/** Folga: a rolagem é gravada no banco um pouco antes de o dado começar (cálculo da física, carregar os materiais) e a página de quem rola pode estar ocupada. */
const MARGIN_S = 1.0

/** Quanto os outros esperam para ver o RESULTADO escrito de uma rolagem (sino, atividade, listas): só depois de o dado de quem rolou parar. */
export const REVEAL_DELAY_MS = Math.round((MAX_ROLL_S + SETTLE_S + MARGIN_S) * 1000)

/** Quanto do começo da rolagem de quem rolou a tela dos outros pula: a rolagem deles entra "cortada", já no meio, no mesmo tempo real. */
export const ROLL_LEAD_S = 0.25

/**
 * Os painéis de "fulano está rolando" dos outros NÃO esperam tudo isso: eles só mostram o dado rolando e o resultado aparece quando o
 * dado deles para, então basta uma pequena vantagem para quem rolou (a gravação no banco e o cálculo da física dele) e os dois dados
 * rolam juntos. Esperar o tempo inteiro aqui deixava os outros uns 7 segundos atrasados.
 */
export const PANEL_DELAY_MS = 300

/** A velocidade de uma gravação de física com `steps` quadros: normal, ou mais rápida se não coubesse em MAX_ROLL_S. */
export function rollSpeed(steps: number, stepHz: number): number {
  return Math.min(MAX_SPEEDUP, Math.max(1, steps / (stepHz * MAX_ROLL_S)))
}

/**
 * A duração de uma rolagem, a MESMA em todas as telas: depende só de quantos dados são (o jogador e os outros sabem isso), não do cálculo
 * da física de cada tela (que muda de aparelho para aparelho). Assim a rolagem dos outros pode ser a mesma linha do tempo da de quem rolou.
 */
export function rollTargetS(count: number): number {
  return Math.min(MAX_ROLL_S, 3.8 + 0.15 * Math.max(0, count - 1))
}

/** A velocidade que faz uma gravação de `steps` quadros durar `targetS` segundos. */
export function fixedSpeed(steps: number, stepHz: number, targetS: number): number {
  return Math.min(MAX_FIXED_SPEEDUP, Math.max(MIN_SPEED, steps / (stepHz * targetS)))
}

/**
 * O plano de um arremesso: a velocidade da gravação, quanto do começo é pulado (nunca tudo: sobra um pedaço visível) e em que
 * instante (ms depois do início da animação, na linha do tempo de quem rolou) ele pode terminar. Um arremesso curto espera parado até lá.
 */
export function planThrow(steps: number, stepHz: number, diceCount: number, opts: { duration?: number; startAt?: number; speed?: number } = {}): { speed: number; startAt: number; endAtMs: number } {
  const target = opts.duration ?? rollTargetS(diceCount)
  const speed = opts.speed ?? fixedSpeed(steps, stepHz, target)
  const maxCut = Math.max(0, (steps - 1) / (stepHz * speed) - 0.6)
  const startAt = Math.min(Math.max(0, opts.startAt ?? 0), maxCut)
  // com velocidade escolhida de fora (testes, medições) não há hora mínima
  return { speed, startAt, endAtMs: opts.speed ? 0 : (target - startAt) * 1000 - SETTLE_S * 1000 }
}

/** Quanto tempo a animação dura (s) com esta gravação e velocidade, contando o pulinho final. */
export function rollDurationS(steps: number, stepHz: number, speed = rollSpeed(steps, stepHz)): number {
  return steps / (stepHz * speed) + SETTLE_S
}
