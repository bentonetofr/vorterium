import { describe, expect, it } from 'vitest'
import { ARROW_SLOT } from '../components/TabIndicator'

// ────────────────────────────────────────────────────────
// Guarda das barras de abas (docs/redesign/proposta.md 4.3).
// - Pintura de .campaign-tab* (letra, cor, fundo) mora SÓ no shared/theme/refine.css.
// - O motion.css só cuida da mecânica (posição, camadas, margens das setas, cursor, arrasto, transições).
// - Nenhum CSS mexe em transform/width/height do .tab-indicator (o TabIndicator.tsx escreve inline);
//   o motion.css só põe a opacidade inicial (0) e as transições.
// - --tabs-arrow-slot (motion.css) é igual ao ARROW_SLOT do TabIndicator.tsx.
// ────────────────────────────────────────────────────────

// O vitest devolve os .css vazios (mesmo com ?raw), então os arquivos são lidos do disco. O projeto não tem @types/node:
// a forma do que é usado vai declarada aqui.
interface Fs {
  readFileSync(path: URL, enc: 'utf8'): string
  readdirSync(path: URL, opts: { recursive: true }): string[]
}
// @ts-expect-error -- 'node:fs' sem tipos no projeto; o vitest roda em Node (environment: 'node')
const fs: Fs = await import('node:fs')
const SRC = new URL('../../', import.meta.url)
const files: Record<string, string> = Object.fromEntries(
  fs.readdirSync(SRC, { recursive: true })
    .map((p) => p.replace(/\\/g, '/'))
    .filter((p) => p.endsWith('.css') && !p.startsWith('vendor/'))
    .map((p) => [p, fs.readFileSync(new URL(p, SRC), 'utf8')]),
)

const name = (path: string) => path

interface Rule { file: string; selector: string; decls: [string, string][] }

/** Regras mais internas (as que têm declarações), com o seletor de cada uma. Basta para CSS sem aninhamento nativo. */
function rules(file: string, css: string): Rule[] {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const out: Rule[] = []
  for (const m of clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = m[1].trim()
    if (selector.startsWith('@')) continue
    const decls = m[2].split(';').map((d) => d.trim()).filter(Boolean).map((d) => {
      const i = d.indexOf(':')
      return [d.slice(0, i).trim().toLowerCase(), d.slice(i + 1).trim()] as [string, string]
    })
    out.push({ file, selector, decls })
  }
  return out
}

const ALL = Object.entries(files).flatMap(([p, css]) => rules(name(p), css))

const PAINT = /^(font|font-size|letter-spacing|text-transform|color|background|background-color|background-image)$/
/** Seletor que fala de aba (.campaign-tabs, .campaign-tab, --active, __label). O selo .campaign-tab__live (ponto "ao vivo") é peça própria. */
const isTabSelector = (sel: string) => /\.campaign-tab(?!__live)/.test(sel)
const MECHANICS = /^(position|z-index|margin|margin-left|margin-right|max-width|cursor|pointer-events|user-select|-webkit-user-select|transition|transition-[a-z-]+|transform|scroll-behavior|overscroll-behavior|overscroll-behavior-x|box-shadow)$/

describe('abas: pintura só no refine.css (proposta 4.3)', () => {
  it('lê os CSS do site', () => {
    expect(Object.keys(files).length).toBeGreaterThan(50)
    expect(ALL.some((r) => r.file.endsWith('shared/theme/refine.css') && isTabSelector(r.selector))).toBe(true)
  })

  it('nenhum arquivo fora do refine.css e do motion.css pinta .campaign-tab*', () => {
    const bad = ALL
      .filter((r) => !r.file.endsWith('shared/theme/refine.css') && !r.file.endsWith('shared/theme/motion.css'))
      .filter((r) => isTabSelector(r.selector))
      .flatMap((r) => r.decls.filter(([p]) => PAINT.test(p)).map(([p, v]) => `${r.file}: ${r.selector} { ${p}: ${v} }`))
    expect(bad, 'mova a pintura destas abas para o refine.css (seção "Abas")').toEqual([])
  })

  it('o motion.css só tem mecânica nas abas (e o background: transparent da aba ativa com destaque)', () => {
    const bad = ALL
      .filter((r) => r.file.endsWith('shared/theme/motion.css') && isTabSelector(r.selector))
      .flatMap((r) => r.decls
        .filter(([p, v]) => !MECHANICS.test(p) && !(p === 'background' && v === 'transparent'))
        .map(([p, v]) => `${r.selector} { ${p}: ${v} }`))
    expect(bad).toEqual([])
  })

  it('nenhum CSS mexe em transform/width/height do .tab-indicator; opacidade só a inicial, no motion.css', () => {
    const bad = ALL
      .filter((r) => /\.tab-indicator(?![\w-])(?!::)/.test(r.selector.split(',').map((s) => s.trim()).filter((s) => /\.tab-indicator(?![\w-])/.test(s) && !s.includes('::')).join(',')))
      .flatMap((r) => r.decls
        .filter(([p]) => p === 'transform' || p === 'width' || p === 'height' || (p === 'opacity' && !r.file.endsWith('shared/theme/motion.css')))
        .map(([p, v]) => `${r.file}: ${r.selector} { ${p}: ${v} }`))
    expect(bad).toEqual([])
  })
})

describe('setas das abas: CSS e TS amarrados', () => {
  it('--tabs-arrow-slot do motion.css = ARROW_SLOT do TabIndicator.tsx', () => {
    const motion = Object.entries(files).find(([p]) => p.endsWith('shared/theme/motion.css'))?.[1] ?? ''
    const m = motion.match(/--tabs-arrow-slot:\s*(\d+)px/)
    expect(m, 'motion.css precisa declarar --tabs-arrow-slot').not.toBeNull()
    expect(Number(m![1])).toBe(ARROW_SLOT)
  })
})
