import { beforeEach, describe, expect, it } from 'vitest'
import { MAX_FIXED_SPEEDUP, MAX_ROLL_S, MIN_SPEED, PANEL_DELAY_MS, ROLL_LEAD_S, fixedSpeed, planThrow, rollTargetS } from '../../dice3d/timing'
import { noteArrival, resetArrivals, startAtFor } from './rollClock'

beforeEach(() => resetArrivals())

describe('a rolagem dos outros entra cortada, em tempo real com quem rolou', () => {
  it('quando o painel abre 0,5 s depois, pula o que já passou (menos a folga de quem rolou)', () => {
    noteArrival('r1', 1000)
    const at = startAtFor(['r1'], 1000 + PANEL_DELAY_MS)
    expect(at).toBeCloseTo(PANEL_DELAY_MS / 1000 - ROLL_LEAD_S, 5)
    expect(at).toBeGreaterThan(0)
  })

  it('o painel que demora mais para abrir (esperando o grupo) pula mais, e a rolagem termina junto com a de quem rolou', () => {
    noteArrival('r1', 0)
    expect(startAtFor(['r1'], 1500)).toBeGreaterThan(startAtFor(['r1'], 500))
  })

  it('rolagem que não chegou ao vivo (a própria, uma lista antiga): animação inteira', () => {
    expect(startAtFor(['nunca-vista'], 99999)).toBe(0)
    expect(startAtFor([], 99999)).toBe(0)
  })

  it('várias rolagens juntas: vale a que chegou por último, para ninguém ver o resultado antes do dado de quem rolou parar', () => {
    noteArrival('a', 0); noteArrival('b', 600)
    expect(startAtFor(['a', 'b'], 1100)).toBeCloseTo(0.5 - ROLL_LEAD_S, 5)
  })

  it('nunca é negativo (chegou agora há pouco)', () => {
    noteArrival('r1', 5000)
    expect(startAtFor(['r1'], 5000)).toBe(0)
  })
})

describe('a duração da rolagem é a mesma em todas as telas', () => {
  it('depende só de quantos dados são, e nunca passa do teto', () => {
    expect(rollTargetS(1)).toBeCloseTo(3.8)
    expect(rollTargetS(4)).toBeGreaterThan(rollTargetS(1))
    expect(rollTargetS(50)).toBe(MAX_ROLL_S)
  })

  it('gravações de tamanhos diferentes (aparelhos diferentes) acabam juntas: a velocidade ajusta', () => {
    const hz = 60
    const target = rollTargetS(1)
    for (const seconds of [3, 4, 5.5, 7.4]) {
      const steps = Math.round(seconds * hz)
      expect(steps / (hz * fixedSpeed(steps, hz, target))).toBeCloseTo(target, 1)
    }
  })

  it('o ajuste não vira câmera lenta nem um zumbido: tem piso e teto', () => {
    expect(fixedSpeed(60, 60, 3.8)).toBe(MIN_SPEED)
    expect(fixedSpeed(60 * 30, 60, 3.8)).toBe(MAX_FIXED_SPEEDUP)
  })
})

describe('o plano do arremesso: quem rolou e os outros terminam juntos', () => {
  const hz = 60
  // o fim visível = o instante em que o arremesso pode terminar (o que for maior: o fim da gravação ou a hora mínima), na hora de quem rolou
  const endMs = (steps: number, count: number, startAt: number, startedMs: number) => {
    const p = planThrow(steps, hz, count, { startAt })
    return startedMs + Math.max(((steps - 1) / (hz * p.speed) - p.startAt) * 1000, p.endAtMs)
  }

  it('a gravação de cada tela é diferente, mas a rolagem dos outros (cortada e começando depois) acaba na mesma hora da de quem rolou', () => {
    const roller = endMs(4.1 * hz, 1, 0, 0)                  // quem rolou começa em 0 com a gravação dele
    for (const steps of [3.3 * hz, 3.8 * hz, 5.4 * hz]) {
      // os outros abrem 0,6 s depois e pulam o que já passou (menos a folga)
      const others = endMs(steps, 1, 0.6 - ROLL_LEAD_S, 600)
      expect(Math.abs(others - roller)).toBeLessThanOrEqual(260)
    }
  })

  it('o corte nunca come a rolagem toda: sempre sobra um pedaço para ver', () => {
    const p = planThrow(3 * hz, hz, 1, { startAt: 99 })
    expect(p.startAt).toBeLessThanOrEqual((3 * hz - 1) / (hz * p.speed) - 0.6 + 1e-9)
  })

  it('com velocidade escolhida de fora não há hora mínima (medições e testes)', () => {
    expect(planThrow(300, hz, 1, { speed: 8 }).endAtMs).toBe(0)
  })
})
