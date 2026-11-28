// ────────────────────────────────────────────────────────
// Livros lidos como páginas em imagem (o leitor próprio da aba Livro, PageReader.tsx): cada página é um arquivo AVIF
// (public/livros/<pasta>/pNNN.avif). Tudo aqui é conta pura, para poder ser testada.
// ────────────────────────────────────────────────────────

export interface BookTocEntry {
  level: 1 | 2 | 3
  title: string
  /** Página do arquivo (1 = capa), e não o número impresso no livro. */
  page: number
}

export interface PageBook {
  /** Pasta pública das páginas, ex.: "/livros/daggerheart". */
  dir: string
  ext: string
  count: number
  /** Tamanho das imagens, em pixels: só a proporção importa. */
  width: number
  height: number
  /** Sobe quando as imagens mudam, para o navegador baixar de novo. */
  version: number
  toc: BookTocEntry[]
}

export function pageUrl(book: PageBook, page: number): string {
  return `${book.dir}/p${String(page).padStart(3, '0')}.${book.ext}?v=${book.version}`
}

export function clampPage(page: number, count: number): number {
  return Number.isFinite(page) ? Math.min(count, Math.max(1, Math.round(page))) : 1
}

/** Altura de uma página para a largura dada (a proporção da imagem). */
export function pageHeight(book: PageBook, pageWidth: number): number {
  return pageWidth * (book.height / book.width)
}

/** Largura da página: o encaixe na largura da área (com a margem de cada lado), no máximo `fitMax`, vezes o zoom (1 = encaixe). */
export function pageWidthFor(viewWidth: number, zoom: number, opts: { pad: number; fitMax: number }): number {
  const fit = Math.max(120, Math.min(viewWidth - opts.pad * 2, opts.fitMax))
  return Math.round(fit * Math.min(4, Math.max(0.25, zoom)))
}

/** Qual página está na frente: a que ocupa o ponto de leitura (um pouco abaixo do topo) da área visível. */
export function pageAtScroll(scrollTop: number, viewHeight: number, stride: number, count: number): number {
  if (stride <= 0) return 1
  return clampPage(Math.floor((scrollTop + viewHeight * 0.3) / stride) + 1, count)
}

/** Posição de rolagem para a página (o topo dela). `frac` é o quanto dentro da página (0 a 1). */
export function scrollForPage(page: number, stride: number, frac = 0): number {
  return Math.max(0, Math.round((page - 1 + frac) * stride))
}

/** As páginas que carregam a imagem: a atual, algumas antes e mais depois (as de baixo, que a pessoa vai ler em seguida). */
export function pagesToLoad(current: number, count: number, before = 2, after = 5): number[] {
  const out: number[] = []
  for (let p = Math.max(1, current - before); p <= Math.min(count, current + after); p++) out.push(p)
  return out
}

/** A seção do sumário em que a página está (a última que começa nela ou antes). */
export function currentSection(toc: BookTocEntry[], page: number): BookTocEntry | null {
  let found: BookTocEntry | null = null
  for (const e of toc) if (e.page <= page) found = e
  return found
}

export const ZOOM_STEPS = [0.5, 0.65, 0.8, 1, 1.25, 1.5, 2, 2.5] as const

/** O próximo zoom da lista (para + e −); fora da lista, o mais próximo na direção pedida. */
export function stepZoom(zoom: number, dir: 1 | -1): number {
  if (dir === 1) return ZOOM_STEPS.find((z) => z > zoom + 0.001) ?? ZOOM_STEPS[ZOOM_STEPS.length - 1]
  return [...ZOOM_STEPS].reverse().find((z) => z < zoom - 0.001) ?? ZOOM_STEPS[0]
}

// ── onde a pessoa parou (localStorage) ──

export interface ReaderSpot {
  /** Posição como número de páginas desde o topo (12.4 = 40% dentro da página 13). */
  pos: number
  zoom: number
}

export function parseSpot(raw: unknown, count: number): ReaderSpot | null {
  const x = (raw && typeof raw === 'object' ? raw : null) as Record<string, unknown> | null
  if (!x || typeof x.pos !== 'number' || !Number.isFinite(x.pos)) return null
  const zoom = typeof x.zoom === 'number' && Number.isFinite(x.zoom) ? Math.min(4, Math.max(0.25, x.zoom)) : 1
  return { pos: Math.min(count - 0.001, Math.max(0, x.pos)), zoom }
}

export function readSpot(key: string, count: number): ReaderSpot | null {
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? parseSpot(JSON.parse(raw), count) : null
  } catch { return null }
}

export function writeSpot(key: string, spot: ReaderSpot): void {
  try { window.localStorage.setItem(key, JSON.stringify({ pos: Math.round(spot.pos * 1000) / 1000, zoom: spot.zoom })) } catch { /* sem armazenamento: não lembra */ }
}
