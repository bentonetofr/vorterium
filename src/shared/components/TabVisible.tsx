import { createContext, useContext } from 'react'

// ────────────────────────────────────────────────────────
// Abas que ficam montadas (escondidas) ao trocar de aba, para voltarem exatamente onde a pessoa parou: o painel da aba diz aqui se
// ela está à vista. Quem tem efeito fora da própria árvore (janelas flutuantes no body, o que "escuta" a mesa) consulta
// `useTabVisible()` para se calar enquanto a aba está escondida. Fora de uma aba, vale sempre true.
// ────────────────────────────────────────────────────────

const TabVisibleContext = createContext(true)

export const TabVisibleProvider = TabVisibleContext.Provider

export function useTabVisible(): boolean {
  return useContext(TabVisibleContext)
}

/** O elemento que realmente rola a página a partir de `el`: o ancestral com rolagem própria, ou null (a janela inteira rola). */
export function scrollParentOf(el: HTMLElement | null): HTMLElement | null {
  for (let p = el?.parentElement ?? null; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY
    if ((o === 'auto' || o === 'scroll' || o === 'overlay') && p.scrollHeight > p.clientHeight + 1) return p
  }
  return null
}

/** A rolagem vertical atual da página (do ancestral com rolagem ou da janela). */
export function readScroll(el: HTMLElement | null): number {
  const sp = scrollParentOf(el)
  return sp ? sp.scrollTop : window.scrollY
}

export function writeScroll(el: HTMLElement | null, y: number): void {
  const sp = scrollParentOf(el)
  if (sp) sp.scrollTop = y
  else window.scrollTo(0, y)
}
