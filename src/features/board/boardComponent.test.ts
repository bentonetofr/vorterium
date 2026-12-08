import { describe, expect, it } from 'vitest'
import { DEFAULT_SIZE, defaultData } from './boardGeometry'
import { COMPONENT_MAX_BYTES, htmlBytes } from './services/boardService'

describe('Componente do quadro', () => {
  it('nasce vazio, com título e tamanho próprios', () => {
    expect(defaultData('component')).toEqual({ title: 'Componente', html: '' })
    expect(DEFAULT_SIZE.component).toEqual({ w: 1100, h: 700 })
  })

  it('conta o tamanho em bytes, não em letras', () => {
    expect(htmlBytes('abc')).toBe(3)
    expect(htmlBytes('ção')).toBe(5)
  })

  it('o limite cabe dentro do que o banco aceita (256 KB)', () => {
    expect(COMPONENT_MAX_BYTES).toBeLessThan(256 * 1024)
  })
})
