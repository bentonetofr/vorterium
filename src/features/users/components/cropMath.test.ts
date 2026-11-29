import { describe, expect, it } from 'vitest'
import { FRAME, INITIAL_CROP, MAX_ZOOM, STAGE, clampCrop, imageRect, sourceRect, zoomAt } from './cropMath'

describe('recorte da imagem', () => {
  it('no zoom 1 a imagem cobre o quadro e não dá para arrastar na direção que já encaixa', () => {
    // imagem larga: encaixa na altura, sobra nas laterais
    const c = clampCrop(2000, 1000, { zoom: 1, x: 500, y: 500 })
    expect(c.y).toBe(0)
    expect(c.x).toBe(FRAME / 2) // (2000*0.264 - 264)/2
  })

  it('nunca deixa uma borda vazia', () => {
    const w = 800, h = 600
    for (const zoom of [1, 1.5, 3, 4]) {
      const c = clampCrop(w, h, { zoom, x: 99999, y: -99999 })
      const r = imageRect(w, h, c)
      const left = (STAGE - FRAME) / 2
      expect(r.x).toBeLessThanOrEqual(left + 1e-6)
      expect(r.x + r.w).toBeGreaterThanOrEqual(left + FRAME - 1e-6)
      expect(r.y).toBeLessThanOrEqual(left + 1e-6)
      expect(r.y + r.h).toBeGreaterThanOrEqual(left + FRAME - 1e-6)
    }
  })

  it('o zoom fica entre 1 e o teto', () => {
    expect(zoomAt(800, 600, INITIAL_CROP, 99).zoom).toBe(MAX_ZOOM)
    expect(zoomAt(800, 600, INITIAL_CROP, 0.2).zoom).toBe(1)
  })

  it('o zoom cresce a partir do ponto sob o cursor: o ponto da imagem não anda', () => {
    const w = 1000, h = 1000
    const start = clampCrop(w, h, { zoom: 2, x: 20, y: -30 })
    const px = 220, py = 150
    const before = imageRect(w, h, start)
    // o ponto da imagem (0..1) sob o cursor
    const u = (px - before.x) / before.w, v = (py - before.y) / before.h
    const next = zoomAt(w, h, start, 3, px, py)
    const after = imageRect(w, h, next)
    expect(after.x + u * after.w).toBeCloseTo(px, 4)
    expect(after.y + v * after.h).toBeCloseTo(py, 4)
  })

  it('o recorte final sai do arquivo original: no zoom 1 de imagem quadrada, é a imagem toda', () => {
    const r = sourceRect(500, 500, INITIAL_CROP)
    expect(r.sx).toBeCloseTo(0); expect(r.sy).toBeCloseTo(0); expect(r.sw).toBeCloseTo(500); expect(r.sh).toBeCloseTo(500)
  })

  it('arrastar a imagem para a direita mostra mais da esquerda dela', () => {
    const base = sourceRect(1000, 500, clampCrop(1000, 500, { zoom: 1, x: 0, y: 0 }))
    const moved = sourceRect(1000, 500, clampCrop(1000, 500, { zoom: 1, x: 100, y: 0 }))
    expect(moved.sx).toBeLessThan(base.sx)
    expect(moved.sw).toBeCloseTo(base.sw)
  })

  it('a área recortada sempre cabe dentro da imagem de origem', () => {
    const w = 640, h = 480
    for (const zoom of [1, 2.2, 4]) for (const x of [-999, 0, 999]) for (const y of [-999, 0, 999]) {
      const r = sourceRect(w, h, clampCrop(w, h, { zoom, x, y }))
      expect(r.sx).toBeGreaterThanOrEqual(-1e-6)
      expect(r.sy).toBeGreaterThanOrEqual(-1e-6)
      expect(r.sx + r.sw).toBeLessThanOrEqual(w + 1e-6)
      expect(r.sy + r.sh).toBeLessThanOrEqual(h + 1e-6)
    }
  })
})
