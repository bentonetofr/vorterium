import { describe, expect, it } from 'vitest'
import { visibleToViewer } from './gm'

const rows = [{ id: 'a', visible: true }, { id: 'b', visible: false }, { id: 'c', visible: true }]

describe('o que cada pessoa vê dos adversários e ambientes', () => {
  it('o mestre vê todos, os escondidos também', () => {
    expect(visibleToViewer(rows, true).map((r) => r.id)).toEqual(['a', 'b', 'c'])
  })
  it('quem não é o mestre só vê os que ele mostrou (mesmo que o banco entregue todos, como na conta do dono)', () => {
    expect(visibleToViewer(rows, false).map((r) => r.id)).toEqual(['a', 'c'])
  })
})
