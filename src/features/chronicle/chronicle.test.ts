import { describe, expect, it } from 'vitest'
import {
  addDays, addMonths, calendarProblem, clampDate, compareDates, defaultCalendar, eventDateProblem, eventTense, eventsByDayInMonth,
  eventsOnDay, filterEvents, formatDate, formatShort, formatWithWeekday, fromAbsoluteDay, gregorianCalendar, groupByYear,
  monthGrid, normalizeCalendar, sortEvents, toAbsoluteDay, weekdayIndex, yearLength, type TimelineEvent,
} from './chroniclePure'

const cal = defaultCalendar() // 12 meses de 30 dias, 7 dias de semana (ano de 360)

function ev(id: string, year: number, month: number | null, day: number | null, over: Partial<TimelineEvent> = {}): TimelineEvent {
  return { id, campaign_id: 'c', title: id, summary: '', body: '', category: 'historia', year, month, day, end_year: null, end_month: null, end_day: null, wiki_entry_id: null, published: true, created_at: '', updated_at: '', ...over }
}

describe('contas de dias', () => {
  it('conta o tamanho do ano', () => {
    expect(yearLength(cal)).toBe(360)
    expect(yearLength(gregorianCalendar())).toBe(365)
  })

  it('vai e volta entre data e número do dia, inclusive antes do ano 0', () => {
    for (const d of [{ year: 0, month: 1, day: 1 }, { year: 1042, month: 7, day: 30 }, { year: -5, month: 12, day: 30 }, { year: -1, month: 1, day: 1 }]) {
      expect(fromAbsoluteDay(cal, toAbsoluteDay(cal, d))).toEqual(d)
    }
    expect(toAbsoluteDay(cal, { year: 0, month: 1, day: 1 })).toBe(0)
    expect(toAbsoluteDay(cal, { year: 1, month: 1, day: 1 })).toBe(360)
    expect(toAbsoluteDay(cal, { year: -1, month: 12, day: 30 })).toBe(-1)
  })

  it('soma dias atravessando mês e ano', () => {
    expect(addDays(cal, { year: 10, month: 1, day: 30 }, 1)).toEqual({ year: 10, month: 2, day: 1 })
    expect(addDays(cal, { year: 10, month: 12, day: 30 }, 1)).toEqual({ year: 11, month: 1, day: 1 })
    expect(addDays(cal, { year: 0, month: 1, day: 1 }, -1)).toEqual({ year: -1, month: 12, day: 30 })
    expect(addDays(cal, { year: 10, month: 3, day: 5 }, 0)).toEqual({ year: 10, month: 3, day: 5 })
  })

  it('soma meses e ajusta o dia que não cabe', () => {
    const g = gregorianCalendar()
    expect(addMonths(g, { year: 5, month: 1, day: 31 }, 1)).toEqual({ year: 5, month: 2, day: 28 })
    expect(addMonths(g, { year: 5, month: 12, day: 10 }, 1)).toEqual({ year: 6, month: 1, day: 10 })
    expect(addMonths(g, { year: 0, month: 1, day: 10 }, -1)).toEqual({ year: -1, month: 12, day: 10 })
  })

  it('dia da semana anda de um em um e respeita o ponto de partida', () => {
    const a = weekdayIndex(cal, { year: 3, month: 2, day: 9 })
    expect(weekdayIndex(cal, { year: 3, month: 2, day: 10 })).toBe((a + 1) % 7)
    expect(weekdayIndex({ ...cal, startWeekday: 2 }, { year: 0, month: 1, day: 1 })).toBe(2)
    expect(weekdayIndex(cal, { year: -1, month: 12, day: 30 })).toBe(6) // um dia antes do ano 0 = último da semana
  })

  it('compara datas e prende no calendário', () => {
    expect(compareDates({ year: 1, month: 2, day: 3 }, { year: 1, month: 2, day: 4 })).toBeLessThan(0)
    expect(clampDate(cal, { year: 2, month: 99, day: 99 })).toEqual({ year: 2, month: 12, day: 30 })
    expect(clampDate(cal, { year: 2, month: 0, day: 0 })).toEqual({ year: 2, month: 1, day: 1 })
  })
})

describe('texto da data', () => {
  it('escreve por extenso e curto, com mês e dia opcionais', () => {
    const c = { ...cal, yearSuffix: 'd.A.' }
    expect(formatDate(c, { year: 1042, month: 2, day: 12 })).toBe('12 de Geada de 1042 d.A.')
    expect(formatDate(c, { year: 1042, month: 2 })).toBe('Geada de 1042 d.A.')
    expect(formatDate(c, { year: 1042 })).toBe('Ano 1042 d.A.')
    expect(formatShort(c, { year: 1042, month: 2, day: 12 })).toBe('12 Geada 1042 d.A.')
    expect(formatShort(cal, { year: -40 })).toBe('-40')
    expect(formatDate(cal, { year: 1, month: 40 })).toContain('mês 40')
    expect(formatWithWeekday(cal, { year: 0, month: 1, day: 1 })).toBe('Solis, 1 de Primeira Lua de 0')
  })
})

describe('grade do mês', () => {
  it('alinha o dia 1 no dia certo da semana e completa a última linha', () => {
    const c = { ...cal, startWeekday: 3 } // ano 0, dia 1 cai no 4º dia
    const rows = monthGrid(c, 0, 1)
    expect(rows[0].slice(0, 3).every((x) => x.day === null)).toBe(true)
    expect(rows[0][3].day).toBe(1)
    expect(rows.every((r) => r.length === 7)).toBe(true)
    expect(rows.flat().filter((x) => x.day !== null)).toHaveLength(30)
  })

  it('funciona com semana de 5 dias e mês pequeno', () => {
    const c = { ...cal, weekdays: ['a', 'b', 'c', 'd', 'e'], months: [{ name: 'M', days: 7 }] }
    const rows = monthGrid(c, 4, 1)
    expect(rows.every((r) => r.length === 5)).toBe(true)
    expect(rows.flat().filter((x) => x.day !== null)).toHaveLength(7)
  })
})

describe('calendário: leitura e validação', () => {
  it('lê JSON estragado sem quebrar', () => {
    for (const bad of [null, undefined, 5, 'x', [], {}, { months: 'x', weekdays: 3, today: 7 }]) {
      const c = normalizeCalendar(bad)
      expect(calendarProblem(c)).toBeNull()
      expect(c.months.length).toBeGreaterThan(0)
    }
  })

  it('limpa nomes, limita tamanhos e prende a data de hoje', () => {
    const c = normalizeCalendar({
      name: '  Meu   mundo ', months: [{ name: ' Um ', days: 500 }, { name: '', days: 0 }, 'x'],
      weekdays: ['Seg', '', 'Ter'], yearSuffix: '  d.C.  ', startWeekday: 9, today: { year: 5, month: 9, day: 99 },
    })
    expect(c.name).toBe('Meu mundo')
    expect(c.months).toEqual([{ name: 'Um', days: 100 }, { name: 'Mês 2', days: 1 }])
    expect(c.weekdays).toEqual(['Seg', 'Dia 2', 'Ter'])
    expect(c.yearSuffix).toBe('d.C.')
    expect(c.startWeekday).toBe(2)
    expect(c.today).toEqual({ year: 5, month: 2, day: 1 })
  })

  it('avisa de calendário inválido', () => {
    expect(calendarProblem({ ...cal, months: [] })).toMatch(/1 mês/)
    expect(calendarProblem({ ...cal, weekdays: [] })).toMatch(/dia da semana/)
    expect(calendarProblem({ ...cal, months: [{ name: ' ', days: 3 }] })).toMatch(/nome/)
    expect(calendarProblem({ ...cal, months: [{ name: 'a', days: 0 }] })).toMatch(/dias/)
  })
})

describe('eventos', () => {
  const list = [ev('c', 10, 5, 1), ev('a', 10, null, null), ev('b', 9, 12, 30), ev('d', 10, 5, null), ev('e', 10, 5, 1, { title: 'A' })]

  it('ordena por ano, mês, dia (sem mês/dia vem antes) e inverte', () => {
    expect(sortEvents(list).map((e) => e.id)).toEqual(['b', 'a', 'd', 'e', 'c'])
    expect(sortEvents(list, 'desc').map((e) => e.id)).toEqual(['e', 'c', 'd', 'a', 'b'])
  })

  it('acha os do dia e os do mês', () => {
    expect(eventsOnDay(list, { year: 10, month: 5, day: 1 }).map((e) => e.id)).toEqual(['e', 'c'])
    const m = eventsByDayInMonth(list, 10, 5)
    expect([...m.keys()].sort()).toEqual([0, 1])
    expect(m.get(0)!.map((e) => e.id)).toEqual(['d'])
  })

  it('filtra por categoria e texto, ignorando acento', () => {
    const l = [ev('x', 1, 1, 1, { title: 'Coroação do Rei', category: 'politica' }), ev('y', 1, 1, 2, { title: 'Batalha', summary: 'Sangue na neve' })]
    expect(filterEvents(l, { query: 'coroacao', category: null }).map((e) => e.id)).toEqual(['x'])
    expect(filterEvents(l, { query: '', category: 'politica' }).map((e) => e.id)).toEqual(['x'])
    expect(filterEvents(l, { query: 'NEVE', category: null }).map((e) => e.id)).toEqual(['y'])
  })

  it('agrupa por ano', () => {
    expect(groupByYear(sortEvents(list)).map((g) => [g.year, g.events.length])).toEqual([[9, 1], [10, 4]])
  })

  it('passado, hoje e futuro, inclusive para datas incompletas', () => {
    const today = { year: 10, month: 5, day: 7 }
    expect(eventTense({ year: 10, month: 5, day: 6 }, today)).toBe('passado')
    expect(eventTense({ year: 10, month: 5, day: 7 }, today)).toBe('hoje')
    expect(eventTense({ year: 10, month: 5, day: 8 }, today)).toBe('futuro')
    expect(eventTense({ year: 10 }, today)).toBe('hoje')
    expect(eventTense({ year: 10, month: 5 }, today)).toBe('hoje')
    expect(eventTense({ year: 10, month: 4 }, today)).toBe('passado')
    expect(eventTense({ year: 9 }, today)).toBe('passado')
    expect(eventTense({ year: 11 }, today)).toBe('futuro')
  })

  it('valida a data do evento contra o calendário', () => {
    expect(eventDateProblem(cal, { year: 5, month: 3, day: 10 }, null)).toBeNull()
    expect(eventDateProblem(cal, { year: 5, month: 13 }, null)).toMatch(/12 meses/)
    expect(eventDateProblem(cal, { year: 5, month: 2, day: 31 }, null)).toMatch(/30 dias/)
    expect(eventDateProblem(cal, { year: 5, day: 3 }, null)).toMatch(/mês/)
    expect(eventDateProblem(cal, { year: 5, month: 2, day: 3 }, { year: 5, month: 2, day: 2 })).toMatch(/antes/)
    expect(eventDateProblem(cal, { year: 5, month: 2 }, { year: 6 })).toBeNull()
    expect(eventDateProblem(cal, { year: 1.5 }, null)).toMatch(/número/)
  })
})
