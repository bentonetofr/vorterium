import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import {
  clampPage, currentSection, pageAtScroll, pageHeight, pageUrl, pageWidthFor, pagesToLoad, readSpot, scrollForPage, stepZoom, writeSpot,
  type PageBook,
} from '../pageBook'
import './PageReader.css'

// ────────────────────────────────────────────────────────
// Leitor de livro por páginas em imagem. No lugar do leitor de PDF do navegador (pesado com páginas grandes, e sem como
// guardar onde a pessoa parou): aqui cada página é um <img> AVIF, só as páginas perto da tela carregam (as outras são caixas
// vazias do tamanho certo, então a rolagem é a nativa do navegador, sem código rodando enquanto rola) e a posição e o zoom
// ficam lembrados. Serve inline (na aba) e ampliado (janela grande no centro): os dois leem e gravam o mesmo lugar.
// ────────────────────────────────────────────────────────

interface Props {
  book: PageBook
  /** Onde guardar a posição e o zoom (localStorage). */
  storageKey: string
  title: string
  variant?: 'inline' | 'modal'
  /** false = não carrega imagens (ex.: a janela grande está aberta por cima). */
  active?: boolean
  /** Muda para reler onde a pessoa parou (ao fechar a janela grande). */
  syncSignal?: number
  onExpand?: () => void
  onClose?: () => void
}

const GAP = 14

const PageBox = memo(function PageBox({ n, url, w, h }: { n: number; url: string | null; w: number; h: number }) {
  return (
    <div className="pr__page" data-page={n} style={{ width: w, height: h }}>
      <span className="pr__page-n" aria-hidden="true">{n}</span>
      {url && (
        <img
          src={url} alt={`Página ${n}`} width={w} height={h} decoding="async" draggable={false}
          ref={(el) => { if (el?.complete && el.naturalWidth) el.classList.add('is-ready') }}
          onLoad={(e) => e.currentTarget.classList.add('is-ready')}
        />
      )}
    </div>
  )
})

export function PageReader({ book, storageKey, title, variant = 'inline', active = true, syncSignal = 0, onExpand, onClose }: Props) {
  const modal = variant === 'modal'
  const scrollRef = useRef<HTMLDivElement>(null)
  const tocRef = useRef<HTMLElement>(null)
  const initial = useMemo(() => readSpot(storageKey, book.count), [storageKey, book.count])
  const posRef = useRef(initial?.pos ?? 0)
  // a janela ampliada começa em "ajustar à largura" e não mexe no zoom da aba (100% nela já é bem maior)
  const zoomRef = useRef(modal ? 1 : initial?.zoom ?? 1)
  const [zoom, setZoom] = useState(zoomRef.current)
  const [viewW, setViewW] = useState(0)
  const [cur, setCur] = useState(() => clampPage(Math.floor(posRef.current) + 1, book.count))
  const [draft, setDraft] = useState<string | null>(null)
  const [tocOpen, setTocOpen] = useState(() => modal && typeof window !== 'undefined' && window.innerWidth > 900)

  const pad = modal ? 18 : 14
  const pageW = viewW > 0 ? pageWidthFor(viewW, zoom, { pad, fitMax: modal ? 1500 : 1100 }) : 0
  const pageH = pageHeight(book, pageW)
  const stride = pageH + GAP
  const strideRef = useRef(stride)
  strideRef.current = stride

  // ── onde parou ──
  const saveTimer = useRef(0)
  const saveNow = useCallback(() => {
    window.clearTimeout(saveTimer.current)
    writeSpot(storageKey, { pos: posRef.current, zoom: modal ? readSpot(storageKey, book.count)?.zoom ?? 1 : zoomRef.current })
  }, [storageKey, modal, book.count])
  const scheduleSave = useCallback(() => {
    window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(saveNow, 300)
  }, [saveNow])
  useEffect(() => () => saveNow(), [saveNow])

  /** Põe a rolagem na posição guardada (em páginas) para o tamanho atual. */
  const applyPos = useCallback(() => {
    const el = scrollRef.current
    if (!el || strideRef.current <= 0 || pageW === 0) return
    const whole = Math.floor(posRef.current)
    el.scrollTop = scrollForPage(whole + 1, strideRef.current, posRef.current - whole)
  }, [pageW])

  // mede a área e acompanha o tamanho. Com a aba escondida a largura vira 0 e o navegador zera a rolagem: ignora, e quando a
  // aba volta a aparecer, recoloca o livro no ponto em que a pessoa estava.
  const applyRef = useRef(applyPos)
  applyRef.current = applyPos
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const measure = () => {
      const w = el.clientWidth
      if (w <= 0) return
      setViewW(w)
      requestAnimationFrame(() => applyRef.current())
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // o tamanho da página mudou (zoom, janela, primeira medida): mantém o mesmo ponto do livro na tela
  useLayoutEffect(() => { applyPos() }, [applyPos, stride])

  // a janela grande fechou (ou abriu): relê onde a pessoa parou
  useEffect(() => {
    if (syncSignal === 0) return
    const spot = readSpot(storageKey, book.count)
    if (!spot) return
    posRef.current = spot.pos
    if (!modal) { zoomRef.current = spot.zoom; setZoom(spot.zoom) }
    setCur(clampPage(Math.floor(spot.pos) + 1, book.count))
    requestAnimationFrame(applyPos)
  }, [syncSignal]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── rolagem: só atualiza a página da frente (e as imagens vizinhas) a cada quadro ──
  const raf = useRef(0)
  const onScroll = useCallback(() => {
    if (raf.current) return
    raf.current = requestAnimationFrame(() => {
      raf.current = 0
      const el = scrollRef.current
      if (!el || strideRef.current <= 0 || el.clientWidth === 0) return
      posRef.current = Math.max(0, el.scrollTop / strideRef.current)
      setCur(pageAtScroll(el.scrollTop, el.clientHeight, strideRef.current, book.count))
      scheduleSave()
    })
  }, [book.count, scheduleSave])
  useEffect(() => () => { if (raf.current) cancelAnimationFrame(raf.current) }, [])

  const goTo = useCallback((page: number) => {
    const p = clampPage(page, book.count)
    posRef.current = p - 1
    const el = scrollRef.current
    if (el) el.scrollTop = scrollForPage(p, strideRef.current)
    setCur(p)
    setDraft(null)
    saveNow()
  }, [book.count, saveNow])

  const changeZoom = useCallback((z: number) => {
    zoomRef.current = z
    setZoom(z)
    scheduleSave()
  }, [scheduleSave])

  // Ctrl + roda do mouse muda o zoom (em vez do zoom da página do site)
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    let last = 0
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return
      e.preventDefault()
      const now = performance.now()
      if (now - last < 110) return
      last = now
      changeZoom(stepZoom(zoomRef.current, e.deltaY < 0 ? 1 : -1))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [changeZoom])

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === 'ArrowRight') { e.preventDefault(); goTo(cur + 1) }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(cur - 1) }
    else if (e.key === '+' || e.key === '=') { e.preventDefault(); changeZoom(stepZoom(zoom, 1)) }
    else if (e.key === '-') { e.preventDefault(); changeZoom(stepZoom(zoom, -1)) }
  }

  const load = useMemo(() => new Set(active ? pagesToLoad(cur, book.count, 2, 6) : []), [cur, book.count, active])
  const numbers = useMemo(() => Array.from({ length: book.count }, (_, i) => i + 1), [book.count])
  const section = currentSection(book.toc, cur)

  // o item do sumário da seção atual fica à vista
  useEffect(() => {
    if (!tocOpen) return
    tocRef.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [tocOpen, section])

  function commitDraft() {
    if (draft == null) return
    const n = Number.parseInt(draft, 10)
    setDraft(null)
    if (Number.isFinite(n)) goTo(n)
  }

  function expand() { saveNow(); onExpand?.() }

  return (
    <div className={`pr pr--${variant}`} aria-label={title}>
      <div className="pr__bar" role="toolbar" aria-label="Controles do livro">
        <button type="button" className={`pr__btn${tocOpen ? ' is-on' : ''}`} aria-pressed={tocOpen} onClick={() => setTocOpen((v) => !v)} title="Sumário">
          <span aria-hidden="true">☰</span><span className="pr__btn-label">Sumário</span>
        </button>
        <div className="pr__nav">
          <button type="button" className="pr__btn pr__btn--icon" onClick={() => goTo(cur - 1)} disabled={cur <= 1} aria-label="Página anterior" title="Página anterior (←)">‹</button>
          <label className="pr__page-input">
            <span className="sr-only">Ir para a página</span>
            <input
              type="text" inputMode="numeric" value={draft ?? String(cur)} aria-label="Número da página"
              onFocus={(e) => e.currentTarget.select()}
              onChange={(e) => setDraft(e.target.value.replace(/\D/g, '').slice(0, 3))}
              onBlur={commitDraft}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.currentTarget.blur() } else if (e.key === 'Escape') { setDraft(null); e.stopPropagation() } }}
            />
            <span>/ {book.count}</span>
          </label>
          <button type="button" className="pr__btn pr__btn--icon" onClick={() => goTo(cur + 1)} disabled={cur >= book.count} aria-label="Próxima página" title="Próxima página (→)">›</button>
        </div>
        <div className="pr__zoom">
          <button type="button" className="pr__btn pr__btn--icon" onClick={() => changeZoom(stepZoom(zoom, -1))} aria-label="Diminuir" title="Diminuir (−)">−</button>
          <button type="button" className="pr__zoom-val" onClick={() => changeZoom(1)} title="Ajustar à largura" aria-label={`Zoom ${Math.round(zoom * 100)}%, clique para ajustar à largura`}>{Math.round(zoom * 100)}%</button>
          <button type="button" className="pr__btn pr__btn--icon" onClick={() => changeZoom(stepZoom(zoom, 1))} aria-label="Aumentar" title="Aumentar (+)">+</button>
        </div>
        <span className="pr__section" title={section?.title}>{section?.title}</span>
        {!modal && onExpand && (
          <button type="button" className="pr__btn pr__btn--accent" onClick={expand} title="Abrir o livro numa janela grande no centro da tela">
            <span aria-hidden="true">⤢</span><span className="pr__btn-label">Ampliar</span>
          </button>
        )}
        {modal && onClose && (
          <button type="button" className="pr__btn pr__btn--accent" onClick={onClose} title="Fechar (Esc)">
            <span aria-hidden="true">✕</span><span className="pr__btn-label">Fechar</span>
          </button>
        )}
      </div>

      <div className="pr__body">
        {tocOpen && (
          <nav ref={tocRef} className="pr__toc" aria-label="Sumário do livro">
            <ul>
              {book.toc.map((e, i) => (
                <li key={`${e.page}-${i}`} className={`pr__toc-l${e.level}`}>
                  <button type="button" aria-current={section === e ? 'true' : undefined} onClick={() => { goTo(e.page); if (window.innerWidth <= 700) setTocOpen(false) }}>
                    <span>{e.title}</span><small>{e.page}</small>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        )}
        <div className="pr__scrollwrap">
          <div ref={scrollRef} className="pr__scroll" tabIndex={0} onScroll={onScroll} onKeyDown={onKeyDown} role="document" aria-label={`${title}: páginas`}>
            <div className="pr__pages" style={{ padding: `${pad}px`, gap: GAP }}>
              {pageW > 0 && numbers.map((n) => <PageBox key={n} n={n} url={load.has(n) ? pageUrl(book, n) : null} w={pageW} h={pageH} />)}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
