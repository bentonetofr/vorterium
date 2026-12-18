import { describe, expect, it } from 'vitest'
import { ageOn, birthProblem, isAdult, parseBirth } from './age'

const hoje = new Date(2026, 11, 17) // 17/12/2026

describe('idade mínima de 18 anos', () => {
  it('conta anos completos: faz 18 no dia do aniversário', () => {
    expect(ageOn('2008-12-17', hoje)).toBe(18)
    expect(ageOn('2008-12-18', hoje)).toBe(17)
    expect(ageOn('2008-12-16', hoje)).toBe(18)
  })

  it('isAdult separa 18 de 17 anos e 364 dias', () => {
    expect(isAdult('2008-12-17', hoje)).toBe(true)
    expect(isAdult('2008-12-18', hoje)).toBe(false)
    expect(isAdult('1990-01-01', hoje)).toBe(true)
  })

  it('recusa data impossível, futura ou muito antiga', () => {
    expect(parseBirth('2001-02-31')).toBeNull()
    expect(parseBirth('abc')).toBeNull()
    expect(ageOn('2030-01-01', hoje)).toBeNull()
    expect(ageOn('1850-01-01', hoje)).toBeNull()
    expect(isAdult('2001-02-31', hoje)).toBe(false)
  })

  it('ano bissexto: nascido em 29/02 faz 18 em 01/03 nos anos comuns', () => {
    expect(ageOn('2008-02-29', new Date(2026, 1, 28))).toBe(17)
    expect(ageOn('2008-02-29', new Date(2026, 2, 1))).toBe(18)
  })

  it('mensagens do formulário', () => {
    expect(birthProblem('', hoje)).toMatch(/Informe/)
    expect(birthProblem('2015-01-01', hoje)).toMatch(/18 anos/)
    expect(birthProblem('2001-02-31', hoje)).toMatch(/inválida/)
    expect(birthProblem('1999-05-05', hoje)).toBeNull()
  })
})
