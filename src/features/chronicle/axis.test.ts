import { describe, expect, it } from 'vitest'
import {
  buildTicks, clampPpd, dayToX, eventAbs, fitView, layoutLabels, niceYearStep, panBy, periodEndAbs, pickDate, xToDay, zoomAt,
} from './axisPure'
import { defaultCalendar, toAbsoluteDay, yearLength } from './chroniclePure'

const cfg = defaultCalendar() // 12 meses de 30 dias = 360 dias por ano
const W = 1000

describe('eixo: posição e zoom', () => {
  it('dayToX e xToDay são inversas', () => {
    const v = { center: 400, ppd: 3 }
    expect(xToDay(v, W, dayToX(v, W, 777))).toBeCloseTo(777)
    expect(dayToX(v, W, 400)).toBe(W / 2)
  })

  it('zoomAt mantém o dia debaixo do cursor no mesmo lugar', () => {
    const v = { center: 1000, ppd: 2 }
    const before = xToDay(v, W, 700)
    const z = zoomAt(cfg, v, W, 700, 2)
    expect(z.ppd).toBeCloseTo(4)
    expect(xToDay(z, W, 700)).toBeCloseTo(before)
  })

  it('o zoom tem limites', () => {
    expect(clampPpd(cfg, 99999)).toBe(160)
    expect(clampPpd(cfg, 0)).toBeGreaterThan(0)
    const z = zoomAt(cfg, { center: 0, ppd: 150 }, W, 500, 10)
    expect(z.ppd).toBe(160)
  })

  it('panBy arrasta pro lado certo', () => {
    const v = panBy(cfg, { center: 100, ppd: 2 }, 50) // arrastou 50px pra direita → mostra dias mais antigos
    expect(v.center).toBe(75)
  })
})

describe('eixo: onde o evento cai', () => {
  it('ano só começa no 1º dia do ano', () => {
    expect(eventAbs(cfg, { year: 30 })).toBe(30 * 360)
  })
  it('mês só começa no 1º dia do mês, e dia exato é o dia', () => {
    expect(eventAbs(cfg, { year: 1, month: 3 })).toBe(360 + 60)
    expect(eventAbs(cfg, { year: 1, month: 3, day: 5 })).toBe(360 + 64)
  })
  it('a borda do fim depende da precisão', () => {
    expect(periodEndAbs(cfg, { year: 2 })).toBe(3 * 360)
    expect(periodEndAbs(cfg, { year: 2, month: 1 })).toBe(2 * 360 + 30)
    expect(periodEndAbs(cfg, { year: 2, month: 1, day: 10 })).toBe(2 * 360 + 10)
  })
  it('anos negativos funcionam', () => {
    expect(eventAbs(cfg, { year: -1 })).toBe(-360)
  })
})

describe('eixo: pickDate', () => {
  it('perto: dia exato; médio: mês; longe: só o ano', () => {
    const abs = toAbsoluteDay(cfg, { year: 5, month: 4, day: 9 })
    expect(pickDate(cfg, abs + 0.4, 10)).toEqual({ year: 5, month: 4, day: 9 })
    expect(pickDate(cfg, abs, 2)).toEqual({ year: 5, month: 4 })
    expect(pickDate(cfg, abs, 0.2)).toEqual({ year: 5 })
  })
})

describe('eixo: régua', () => {
  it('niceYearStep escolhe passos redondos', () => {
    expect([0.3, 1, 1.5, 3, 6, 11, 40, 120].map(niceYearStep)).toEqual([1, 1, 2, 5, 10, 20, 50, 200])
  })

  it('com 200px por ano há uma marca por ano e meses entre elas', () => {
    const v = { center: 30 * 360, ppd: 200 / 360 }
    const ticks = buildTicks(cfg, v, W)
    const years = ticks.filter((t) => t.kind === 'year').map((t) => t.label)
    expect(years).toEqual(expect.arrayContaining(['29', '30', '31', '32']))
    expect(ticks.some((t) => t.kind === 'minor' && t.label === undefined)).toBe(true)
    // nunca duas marcas de ano no mesmo lugar
    const abs = ticks.filter((t) => t.kind === 'year').map((t) => t.abs)
    expect(new Set(abs).size).toBe(abs.length)
  })

  it('bem de perto mostra os nomes dos meses e os dias', () => {
    const v = { center: 30 * 360 + 60, ppd: 40 }
    const ticks = buildTicks(cfg, v, W)
    expect(ticks.some((t) => t.kind === 'month' && t.label === 'Degelo')).toBe(true)
    expect(ticks.filter((t) => t.kind === 'day' && t.label).length).toBeGreaterThan(10)
  })

  it('de longe só mostra décadas e séculos, sem lotar a tela', () => {
    const v = { center: 0, ppd: 3 / 360 / 1 * 0.05 }
    const ticks = buildTicks(cfg, v, W)
    expect(ticks.length).toBeLessThan(400)
    const labeled = ticks.filter((t) => t.label).map((t) => Number(t.label))
    expect(labeled.every((n) => n % 10 === 0)).toBe(true)
  })

  it('as marcas ficam dentro da tela mais a folga', () => {
    const v = { center: 5000, ppd: 1 }
    const ticks = buildTicks(cfg, v, W)
    for (const t of ticks) {
      const x = dayToX(v, W, t.abs)
      expect(x).toBeGreaterThan(-200)
      expect(x).toBeLessThan(W + 200)
    }
  })
})

describe('eixo: rótulos', () => {
  it('rótulos que se encostam vão pra outras faixas e nenhum se sobrepõe numa faixa', () => {
    const boxes = Array.from({ length: 12 }, (_, i) => ({ id: `e${i}`, x: i * 40, w: 120 }))
    const lanes = layoutLabels(boxes)
    const perLane = new Map<number, { l: number; r: number }[]>()
    for (const b of boxes) {
      const lane = lanes.get(b.id)!
      if (lane < 0) continue
      const arr = perLane.get(lane) ?? []
      arr.push({ l: b.x - b.w / 2, r: b.x + b.w / 2 })
      perLane.set(lane, arr)
    }
    for (const arr of perLane.values()) {
      arr.sort((a, b) => a.l - b.l)
      for (let i = 1; i < arr.length; i++) expect(arr[i].l).toBeGreaterThanOrEqual(arr[i - 1].r)
    }
  })

  it('rótulos longe um do outro ficam todos na faixa 0', () => {
    const lanes = layoutLabels([{ id: 'a', x: 0, w: 100 }, { id: 'b', x: 400, w: 100 }])
    expect(lanes.get('a')).toBe(0)
    expect(lanes.get('b')).toBe(0)
  })

  it('quando não cabe, devolve -1', () => {
    const boxes = Array.from({ length: 20 }, (_, i) => ({ id: `e${i}`, x: i, w: 120 }))
    const lanes = layoutLabels(boxes, 4)
    expect([...lanes.values()].filter((l) => l === -1).length).toBe(16)
  })

  it('o resultado não muda se a lista vier embaralhada', () => {
    const boxes = Array.from({ length: 8 }, (_, i) => ({ id: `e${i}`, x: i * 30, w: 100 }))
    const a = layoutLabels(boxes)
    const b = layoutLabels([...boxes].reverse())
    for (const x of boxes) expect(b.get(x.id)).toBe(a.get(x.id))
  })
})

describe('eixo: enquadrar', () => {
  it('sem eventos, fica no "hoje" com 200px por ano', () => {
    const v = fitView(cfg, [], W, 777)
    expect(v.center).toBe(777)
    expect(v.ppd * yearLength(cfg)).toBeCloseTo(200)
  })
  it('com vários eventos, todos cabem na tela', () => {
    const days = [100, 5000, 9000]
    const v = fitView(cfg, days, W, 0)
    for (const d of days) {
      const x = dayToX(v, W, d)
      expect(x).toBeGreaterThan(0)
      expect(x).toBeLessThan(W)
    }
  })
  it('um evento só, ou vários no mesmo dia, centra nele', () => {
    expect(fitView(cfg, [42, 42], W, 0).center).toBe(42)
  })
})
