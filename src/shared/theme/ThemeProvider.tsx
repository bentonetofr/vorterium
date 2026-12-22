import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react'
import { supabase } from '../lib/supabase'

// ────────────────────────────────────────────────────────
// Tipos
// ────────────────────────────────────────────────────────

export type Theme = 'dark' | 'light'

/**
 * Estilo do site (docs/redesign/proposta.md 13.1): "noite" é o Noite e Ouro (padrão); "cartografo" é a variante
 * Cartógrafo (azul-petróleo, latão e brasa, Alegreya). Independe do escuro/claro. Fica só neste navegador
 * (localStorage), nunca no banco; vai para o <html> como data-palette, que o shared/theme/cartografo.css lê.
 */
export type Palette = 'noite' | 'cartografo'

const STORAGE_KEY = 'campaign-lab-theme'
/** Mesmo nome lido pelo script anti-flash do index.html. */
export const PALETTE_STORAGE_KEY = 'vorterium:palette'

interface ThemeContextValue {
  theme: Theme
  toggleTheme: () => void
  setTheme: (theme: Theme) => void
  palette: Palette
  setPalette: (palette: Palette) => void
}

// ────────────────────────────────────────────────────────
// Contexto
// ────────────────────────────────────────────────────────

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'dark',
  toggleTheme: () => {},
  setTheme: () => {},
  palette: 'noite',
  setPalette: () => {},
})

// ────────────────────────────────────────────────────────
// Provider
// ────────────────────────────────────────────────────────

interface ThemeProviderProps {
  children: ReactNode
}

// Navegador com armazenamento bloqueado (cookies desligados, alguns modos
// privados) lança erro ao acessar o localStorage — e este provider fica na
// raiz do app: sem a proteção, a tela inteira ficaria em branco.
function readSavedTheme(): string | null {
  try { return localStorage.getItem(STORAGE_KEY) } catch { return null }
}

function saveTheme(theme: Theme) {
  try { localStorage.setItem(STORAGE_KEY, theme) } catch { /* sem armazenamento */ }
}

function readSavedPalette(): Palette {
  try { return localStorage.getItem(PALETTE_STORAGE_KEY) === 'cartografo' ? 'cartografo' : 'noite' } catch { return 'noite' }
}

function savePalette(palette: Palette) {
  try {
    if (palette === 'noite') localStorage.removeItem(PALETTE_STORAGE_KEY)
    else localStorage.setItem(PALETTE_STORAGE_KEY, palette)
  } catch { /* sem armazenamento: vale só até recarregar */ }
}

/** Marca o <html>: sem atributo = Noite e Ouro. */
function writePalette(palette: Palette) {
  const root = document.documentElement
  if (palette === 'cartografo') root.setAttribute('data-palette', 'cartografo')
  else root.removeAttribute('data-palette')
}

// ── Troca animada: o tema novo abre num círculo a partir do último clique ──
// (View Transitions; onde o navegador não tem, ou com "reduzir animações",
// a troca é direta como sempre foi.)

let lastPointer: { x: number; y: number } | null = null
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', (e) => { lastPointer = { x: e.clientX, y: e.clientY } }, { capture: true, passive: true })
}

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => { finished: Promise<void> }
}

function motionReduced(): boolean {
  return document.documentElement.getAttribute('data-reduce-motion') === 'on'
    || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

// Enquanto a troca animada espera o navegador fotografar o "antes", ninguém
// mais mexe no data-theme (senão a foto já sairia com o tema novo).
let switchPending = false

/** Aplica o tema no <html> com a animação de círculo, quando dá. */
function applyThemeAnimated(theme: Theme): void {
  applyAnimated(() => document.documentElement.setAttribute('data-theme', theme))
}

/** Troca algo no <html> (tema ou estilo) com a animação de círculo, quando dá. */
function applyAnimated(write: () => void): void {
  const root = document.documentElement
  const doc = document as ViewTransitionDocument
  if (!doc.startViewTransition || motionReduced() || document.visibilityState !== 'visible') {
    write()
    return
  }
  const x = lastPointer?.x ?? window.innerWidth / 2
  const y = lastPointer?.y ?? window.innerHeight / 2
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
  root.style.setProperty('--vt-x', `${x}px`)
  root.style.setProperty('--vt-y', `${y}px`)
  root.style.setProperty('--vt-r', `${Math.ceil(radius)}px`)
  root.classList.add('theme-switching')
  const done = () => root.classList.remove('theme-switching')
  switchPending = true
  try {
    doc.startViewTransition(() => {
      switchPending = false
      write()
    }).finished.then(done, done)
  } catch {
    switchPending = false
    write()
    done()
  }
}

export function ThemeProvider({ children }: ThemeProviderProps) {
  const [theme, setThemeState] = useState<Theme>(() => (readSavedTheme() === 'light' ? 'light' : 'dark'))
  const themeRef = useRef(theme)
  themeRef.current = theme

  // Troca pedida pela pessoa: anima. (A do carregamento, lá embaixo, não.)
  const setTheme = useCallback((next: Theme | ((current: Theme) => Theme)) => {
    const value = typeof next === 'function' ? next(themeRef.current) : next
    if (value === themeRef.current) return
    themeRef.current = value
    applyThemeAnimated(value)
    setThemeState(value)
  }, [])

  // Estilo do site: só neste navegador (nada no banco).
  const [palette, setPaletteState] = useState<Palette>(readSavedPalette)
  const paletteRef = useRef(palette)
  paletteRef.current = palette
  const setPalette = useCallback((next: Palette) => {
    if (next === paletteRef.current) return
    paletteRef.current = next
    savePalette(next)
    applyAnimated(() => writePalette(next))
    setPaletteState(next)
  }, [])
  useEffect(() => { if (!switchPending) writePalette(palette) }, [palette])

  const [accountReady, setAccountReady] = useState(false)

  // Quando não há preferência local, recupera a preferência sincronizada
  // no perfil. O localStorage continua sendo usado para evitar flash visual.
  useEffect(() => {
    let active = true
    const hasLocalPreference = Boolean(readSavedTheme())

    void (async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (session?.user && !hasLocalPreference) {
        const { data } = await supabase
          .from('profiles')
          .select('theme_preference')
          .eq('id', session.user.id)
          .maybeSingle()
        if (active && (data?.theme_preference === 'light' || data?.theme_preference === 'dark')) {
          setThemeState(data.theme_preference)
        }
      }
      if (active) setAccountReady(true)
    })()

    return () => { active = false }
  }, [])

  // Aplica o atributo no <html> e persiste
  useEffect(() => {
    if (!switchPending) document.documentElement.setAttribute('data-theme', theme)
    if (!accountReady) return
    saveTheme(theme)

    void (async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      await supabase
        .from('profiles')
        .update({ theme_preference: theme })
        .eq('id', user.id)
    })()
  }, [theme, accountReady])

  function toggleTheme() {
    setTheme((t) => (t === 'dark' ? 'light' : 'dark'))
  }

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme, palette, setPalette }}>
      {children}
    </ThemeContext.Provider>
  )
}

// ────────────────────────────────────────────────────────
// Hook
// ────────────────────────────────────────────────────────

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext)
}
