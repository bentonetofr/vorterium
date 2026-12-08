import { describe, expect, it } from 'vitest'
import file from '../../../docs/componentes/altherium-linha-do-tempo.quadro.json'

// O arquivo .quadro.json que se solta no quadro (gerado por docs/componentes/gerar-linha-do-tempo-quadro.mjs).
describe('Linha do tempo do Altherium (arquivo de quadro)', () => {
  const itens = file.itens as { id: string; kind: string; x: number; y: number; w: number; h: number; data: { from?: { id?: string }; to?: { id?: string }; text?: string } }[]

  it('só usa tipos de item que o quadro importa', () => {
    expect(file.vorterium).toBe('quadro')
    const ok = new Set(['note', 'text', 'shape', 'frame', 'connector', 'timeline'])
    expect(itens.every((i) => ok.has(i.kind))).toBe(true)
    expect(itens.every((i) => [i.x, i.y, i.w, i.h].every(Number.isFinite))).toBe(true)
  })

  it('tem um post-it por episódio e uma seta entre episódios seguidos', () => {
    const notes = itens.filter((i) => i.kind === 'note')
    expect(notes).toHaveLength(22)
    expect(itens.filter((i) => i.kind === 'connector')).toHaveLength(21)
  })

  it('as setas ligam itens que existem e os ids não se repetem', () => {
    const ids = new Set(itens.map((i) => i.id))
    expect(ids.size).toBe(itens.length)
    for (const c of itens.filter((i) => i.kind === 'connector')) {
      expect(ids.has(c.data.from!.id!)).toBe(true)
      expect(ids.has(c.data.to!.id!)).toBe(true)
    }
  })
})
