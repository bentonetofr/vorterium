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
/** Folga: a rolagem é gravada no banco um pouco antes de o dado começar (cálculo da física, carregar os materiais) e a página de quem rola pode estar ocupada. */
const MARGIN_S = 1.0

/** Quanto os outros esperam para ver o RESULTADO escrito de uma rolagem (sino, atividade, listas): só depois de o dado de quem rolou parar. */
export const REVEAL_DELAY_MS = Math.round((MAX_ROLL_S + SETTLE_S + MARGIN_S) * 1000)

/**
 * Os painéis de "fulano está rolando" dos outros NÃO esperam tudo isso: eles só mostram o dado rolando e o resultado aparece quando o
 * dado deles para, então basta uma pequena vantagem para quem rolou (a gravação no banco e o cálculo da física dele) e os dois dados
 * rolam juntos. Esperar o tempo inteiro aqui deixava os outros uns 7 segundos atrasados.
 */
export const PANEL_DELAY_MS = 800

/** A velocidade de uma gravação de física com `steps` quadros: normal, ou mais rápida se não coubesse em MAX_ROLL_S. */
export function rollSpeed(steps: number, stepHz: number): number {
  return Math.min(MAX_SPEEDUP, Math.max(1, steps / (stepHz * MAX_ROLL_S)))
}

/** Quanto tempo a animação dura (s) com esta gravação e velocidade, contando o pulinho final. */
export function rollDurationS(steps: number, stepHz: number, speed = rollSpeed(steps, stepHz)): number {
  return steps / (stepHz * speed) + SETTLE_S
}
