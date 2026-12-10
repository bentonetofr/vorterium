import { isWikiHtml, parseBody, resolveMention, type Inline, type WikiEntry } from './wikiPure'

// ────────────────────────────────────────────────────────
// Texto formatado da Wiki (editor visual). Fica guardado como HTML, mas
// SEMPRE passa por sanitizeWikiHtml antes de ir pra tela ou pro banco: só
// sobram as tags da lista abaixo, sem nenhum atributo (a não ser nas menções
// a outras entradas) — nada de script, link, imagem, evento ou estilo solto.
// Feito na mão, sem DOM, pra rodar igual no navegador e nos testes.
// ────────────────────────────────────────────────────────

/** Tags aceitas na saída (as outras somem; o texto de dentro fica). */
const KEEP = new Set(['p', 'strong', 'em', 'u', 's', 'h3', 'h4', 'ul', 'ol', 'li', 'blockquote', 'span'])
const VOID = new Set(['br', 'hr'])
/** Nomes que o navegador usa pra mesma coisa. */
const ALIAS: Record<string, string> = {
  b: 'strong', i: 'em', strike: 's', del: 's', div: 'p', h1: 'h3', h2: 'h3', h3: 'h3', h4: 'h4', h5: 'h4', h6: 'h4',
}
/** Somem junto com o que tem dentro. */
const DROP = new Set(['script', 'style', 'iframe', 'object', 'embed', 'template', 'noscript', 'svg', 'math', 'head', 'title', 'meta', 'link', 'textarea', 'select', 'button', 'form'])

const MAX_DEPTH = 40
const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TAG_RE = /<!--[\s\S]*?-->|<![^>]*>|<\/?([a-zA-Z][a-zA-Z0-9]*)((?:"[^"]*"|'[^']*'|[^'">])*)>|<|[^<]+/g

export type WikiHtmlMode = 'store' | 'view' | 'edit'

export interface WikiHtmlOptions {
  /** store: vai pro banco. view: vai pra leitura (menção clicável). edit: vai pro editor. */
  mode?: WikiHtmlMode
  /** Pra atualizar o nome das menções e marcar as que não existem mais. */
  entries?: WikiEntry[]
}

export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** Trecho de HTML sem as tags (o nome escrito dentro de uma menção; continua com as entidades, tipo &amp;). */
function innerText(raw: string): string {
  return raw.replace(/<[^>]*>/g, '')
}

function attrOf(attrs: string, name: string): string | null {
  const m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i').exec(attrs)
  return m ? (m[1] ?? m[2] ?? m[3] ?? '') : null
}

/** HTML só com a formatação permitida (seguro pra innerHTML). */
export function sanitizeWikiHtml(html: string, opts: WikiHtmlOptions = {}): string {
  if (!html) return ''
  const mode = opts.mode ?? 'store'
  const byId = new Map((opts.entries ?? []).map((e) => [e.id.toLowerCase(), e]))
  const out: string[] = []
  const stack: string[] = []
  let skipUntil: string | null = null

  TAG_RE.lastIndex = 0
  let m: RegExpExecArray | null
  while ((m = TAG_RE.exec(html))) {
    const token = m[0]
    const rawTag = m[1]?.toLowerCase()

    if (skipUntil) {
      if (rawTag === skipUntil && token.startsWith('</')) skipUntil = null
      continue
    }

    if (!rawTag) {
      if (token.startsWith('<!')) continue            // comentário, doctype
      if (token === '<') { out.push('&lt;'); continue } // "<" solto no texto
      out.push(token)                                   // texto (já vem com & < > escritos como entidade)
      continue
    }

    const closing = token.startsWith('</')
    if (DROP.has(rawTag)) { if (!closing && !token.endsWith('/>')) skipUntil = rawTag; continue }

    if (VOID.has(rawTag)) { if (!closing) out.push(`<${rawTag}>`); continue }

    const tag = ALIAS[rawTag] ?? rawTag
    if (!KEEP.has(tag)) continue                        // tag desconhecida: fica só o conteúdo

    if (closing) {
      const at = stack.lastIndexOf(tag)
      if (at < 0) continue
      while (stack.length > at) out.push(`</${stack.pop()}>`)
      continue
    }

    if (stack.length >= MAX_DEPTH) continue

    if (tag === 'span') {
      // Só vale <span> de menção: data-ref com o id da outra entrada.
      const ref = (attrOf(m[2] ?? '', 'data-ref') ?? '').toLowerCase()
      if (!ID_RE.test(ref)) continue
      // O nome escrito dentro da menção (some junto com o resto até o </span>).
      const rest = html.slice(TAG_RE.lastIndex)
      const close = /<\/span\s*>/i.exec(rest)
      const written = close ? innerText(rest.slice(0, close.index)) : ''
      TAG_RE.lastIndex += close ? close.index + close[0].length : rest.length
      const target = byId.get(ref)
      // O nome do banco é texto cru (escapa); o que veio escrito já é HTML (só garante que não sobrou "<").
      const label = target ? escapeHtml(target.title) : written.replace(/</g, '&lt;')
      const missing = mode !== 'store' && opts.entries && !target
      const cls = `wiki-mention${missing ? ' wiki-mention--missing' : ''}`
      const extra = mode === 'view' ? ' role="link" tabindex="0"' : mode === 'edit' ? ' contenteditable="false"' : ''
      out.push(`<span class="${cls}" data-ref="${ref}"${extra}>${label}</span>`)
      continue
    }

    out.push(`<${tag}>`)
    stack.push(tag)
  }
  while (stack.length) out.push(`</${stack.pop()}>`)
  return out.join('')
}

// ── Texto simples das primeiras versões → HTML ──────────

function inlinesToHtml(list: Inline[], entries: WikiEntry[]): string {
  return list.map((n) => {
    if (n.t === 'text') return escapeHtml(n.text).replace(/\n/g, '<br>')
    if (n.t === 'b') return `<strong>${escapeHtml(n.text)}</strong>`
    if (n.t === 'i') return `<em>${escapeHtml(n.text)}</em>`
    const hit = resolveMention(n.name, entries)
    return hit ? `<span class="wiki-mention" data-ref="${hit.id}">${escapeHtml(hit.title)}</span>` : escapeHtml(n.name)
  }).join('')
}

/** O texto com marcas (# título, **negrito**, @[Nome]) vira HTML do editor visual. */
export function legacyToHtml(markup: string, entries: WikiEntry[]): string {
  return parseBody(markup).map((b) => {
    switch (b.t) {
      case 'h': return `<h${b.level === 1 ? 3 : 4}>${inlinesToHtml(b.inlines, entries)}</h${b.level === 1 ? 3 : 4}>`
      case 'p': return `<p>${inlinesToHtml(b.inlines, entries)}</p>`
      case 'quote': return `<blockquote>${inlinesToHtml(b.inlines, entries)}</blockquote>`
      case 'ul': return `<ul>${b.items.map((it) => `<li>${inlinesToHtml(it, entries)}</li>`).join('')}</ul>`
      case 'ol': return `<ol>${b.items.map((it) => `<li>${inlinesToHtml(it, entries)}</li>`).join('')}</ol>`
    }
  }).join('')
}

/** O que o texto guardado vira na tela (leitura) ou no editor. */
export function bodyToHtml(body: string, entries: WikiEntry[], mode: Exclude<WikiHtmlMode, 'store'>): string {
  if (!body.trim()) return ''
  const html = isWikiHtml(body) ? body : legacyToHtml(body, entries)
  return sanitizeWikiHtml(html, { mode, entries })
}
