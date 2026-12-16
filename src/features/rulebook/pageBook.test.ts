import { describe, expect, it } from 'vitest'
import { DAGGERHEART_BOOK, DAGGERHEART_BOOK_AVAILABLE } from './daggerheartBook'
import {
  ZOOM_STEPS, clampPage, currentSection, pageAtScroll, pageHeight, pageUrl, pageWidthFor, pagesToLoad, parseSpot, scrollForPage, stepZoom, type PageBook,
} from './pageBook'

const book: PageBook = { dir: '/livros/x', ext: 'avif', count: 372, width: 1600, height: 2070, version: 3, toc: [] }

describe('páginas do livro', () => {
  it('o endereço da página tem o número com três dígitos e a versão', () => {
    expect(pageUrl(book, 1)).toBe('/livros/x/p001.avif?v=3')
    expect(pageUrl(book, 372)).toBe('/livros/x/p372.avif?v=3')
  })

  it('clampPage: sempre entre 1 e o total, e lixo vira a primeira', () => {
    expect(clampPage(0, 372)).toBe(1)
    expect(clampPage(999, 372)).toBe(372)
    expect(clampPage(12.6, 372)).toBe(13)
    expect(clampPage(Number.NaN, 372)).toBe(1)
  })

  it('a altura segue a proporção da imagem', () => {
    expect(pageHeight(book, 800)).toBeCloseTo(1035, 0)
    expect(pageHeight(book, 1600)).toBe(2070)
  })

  it('largura da página: encaixa na área (com margem), respeita o teto e o zoom', () => {
    const opts = { pad: 14, fitMax: 1100 }
    expect(pageWidthFor(600, 1, opts)).toBe(572)
    expect(pageWidthFor(2000, 1, opts)).toBe(1100)           // o teto
    expect(pageWidthFor(600, 1.5, opts)).toBe(858)
    expect(pageWidthFor(600, 99, opts)).toBe(572 * 4)         // o zoom também tem limite
    expect(pageWidthFor(10, 1, opts)).toBe(120)               // área minúscula: nunca zero
  })
})

describe('rolagem e carregamento', () => {
  const stride = 1000
  it('a página da frente é a do ponto de leitura (um pouco abaixo do topo)', () => {
    expect(pageAtScroll(0, 800, stride, 372)).toBe(1)
    expect(pageAtScroll(700, 800, stride, 372)).toBe(1)      // 700 + 240 = 940: ainda a 1
    expect(pageAtScroll(800, 800, stride, 372)).toBe(2)      // 800 + 240 = 1040: já a 2
    expect(pageAtScroll(9_999_999, 800, stride, 372)).toBe(372)
    expect(pageAtScroll(100, 800, 0, 372)).toBe(1)
  })

  it('scrollForPage e pageAtScroll se desfazem (a página volta à mesma)', () => {
    for (const p of [1, 2, 50, 142, 372]) expect(pageAtScroll(scrollForPage(p, stride), 800, stride, 372)).toBe(p)
    expect(scrollForPage(3, stride, 0.5)).toBe(2500)
    expect(scrollForPage(1, stride)).toBe(0)
  })

  it('só as páginas perto da atual carregam imagem, sem sair do livro', () => {
    expect(pagesToLoad(100, 372, 2, 6)).toEqual([98, 99, 100, 101, 102, 103, 104, 105, 106])
    expect(pagesToLoad(1, 372, 2, 6)).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(pagesToLoad(372, 372, 2, 6)).toEqual([370, 371, 372])
    expect(pagesToLoad(5, 3, 2, 6)).toEqual([3])
  })
})

describe('zoom', () => {
  it('+ e − andam pela lista, param nas pontas e acham o vizinho de um valor fora da lista', () => {
    expect(stepZoom(1, 1)).toBe(1.25)
    expect(stepZoom(1, -1)).toBe(0.8)
    expect(stepZoom(ZOOM_STEPS[ZOOM_STEPS.length - 1], 1)).toBe(ZOOM_STEPS[ZOOM_STEPS.length - 1])
    expect(stepZoom(ZOOM_STEPS[0], -1)).toBe(ZOOM_STEPS[0])
    expect(stepZoom(1.1, 1)).toBe(1.25)
    expect(stepZoom(1.1, -1)).toBe(1)
  })
})

describe('onde a pessoa parou', () => {
  it('lê o que foi guardado e descarta lixo', () => {
    expect(parseSpot({ pos: 12.4, zoom: 1.5 }, 372)).toEqual({ pos: 12.4, zoom: 1.5 })
    expect(parseSpot({ pos: 5000, zoom: 1 }, 372)!.pos).toBeLessThan(372)
    expect(parseSpot({ pos: -3, zoom: 9 }, 372)).toEqual({ pos: 0, zoom: 4 })
    expect(parseSpot({ pos: 2 }, 372)!.zoom).toBe(1)
    for (const bad of [null, 'x', 5, {}, { pos: 'a' }, { pos: Number.NaN }]) expect(parseSpot(bad, 372)).toBeNull()
  })
})

describe('o livro de DaggerHeart', () => {
  const b = DAGGERHEART_BOOK
  it('o sumário está em ordem, dentro do livro e com os níveis certos', () => {
    expect(b.toc.length).toBeGreaterThan(80)
    for (let i = 0; i < b.toc.length; i++) {
      const e = b.toc[i]
      expect(e.page, e.title).toBeGreaterThanOrEqual(1)
      expect(e.page, e.title).toBeLessThanOrEqual(b.count)
      if (i > 0) expect(e.page, `${b.toc[i - 1].title} -> ${e.title}`).toBeGreaterThanOrEqual(b.toc[i - 1].page)
      if (i > 0) expect(e.level - b.toc[i - 1].level, e.title).toBeLessThanOrEqual(1)   // nunca pula de capítulo para subseção
    }
    expect(b.toc[0].level).toBe(1)
  })

  it('a página impressa vira a do arquivo (mais 2): Capítulo 1 na 13, Cartas de domínio na 330', () => {
    expect(b.toc.find((e) => e.title.startsWith('Capítulo 1'))!.page).toBe(13)
    expect(b.toc.find((e) => e.title === 'Cartas de domínio' && e.level === 2 && e.page > 300)!.page).toBe(330)
    expect(currentSection(b.toc, 13)!.title).toBe('Sobre o mundo')
  })

  it('currentSection acha a seção em que a página está', () => {
    expect(currentSection(b.toc, 1)!.title).toBe('Capa')
    expect(currentSection(b.toc, 100)!.title).toBe('Rolagem de dano')   // arquivo 100 = impressa 98
    expect(currentSection(b.toc, 372)!.title).toBe('Índice remissivo')
    expect(currentSection([], 5)).toBeNull()
  })

  // O livro é da Jambô/Darrington Press: sem autorização por escrito, as páginas ficam fora de public/ (ver
  // guardado/daggerheart-conteudo-licenciado). O teste vigia as duas pontas: não distribuir sem querer, e não ligar
  // o livro na Biblioteca sem os arquivos.
  it('livro ligado só se as 372 páginas estiverem em public/; desligado, elas não podem estar', () => {
    const files = Object.keys(import.meta.glob('/public/livros/daggerheart/*.avif'))
    if (DAGGERHEART_BOOK_AVAILABLE) {
      expect(files).toHaveLength(b.count)
      expect(files).toContain('/public/livros/daggerheart/p001.avif')
      expect(files).toContain(`/public/livros/daggerheart/p${b.count}.avif`)
    } else {
      expect(files).toHaveLength(0)
    }
  })
})
