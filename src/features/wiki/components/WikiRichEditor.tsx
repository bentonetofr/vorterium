import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { bodyToHtml, escapeHtml, sanitizeWikiHtml } from '../wikiHtml'
import { kindInfo, normalize, type WikiEntry } from '../wikiPure'

// ────────────────────────────────────────────────────────
// Editor de texto visual da Wiki: o texto aparece já formatado enquanto se
// escreve (negrito, títulos, listas, citação). Digitar @ abre a lista de
// entradas pra citar. O que vai pro banco é HTML limpo por sanitizeWikiHtml.
// É uma área editável do navegador (contentEditable) com a barra comandando
// pelo execCommand, o mesmo jeito do caderno de anotações do site.
// ────────────────────────────────────────────────────────

interface WikiRichEditorProps {
  /** Texto guardado (HTML do editor, ou texto simples das primeiras versões). */
  value: string
  entries: WikiEntry[]
  /** A própria entrada não aparece na lista de citação. */
  excludeId: string
  onChange: (html: string) => void
  placeholder: string
  ariaLabel: string
  /** Altura mínima da área, em px. */
  minHeight?: number
  /** Barra reduzida (usada nos segredos). */
  compact?: boolean
}

type Block = 'p' | 'h3' | 'h4' | 'blockquote'

interface ToolState { bold: boolean; italic: boolean; ul: boolean; ol: boolean; block: Block }

const NO_STATE: ToolState = { bold: false, italic: false, ul: false, ol: false, block: 'p' }

/** Existe texto (ou lista, ou divisor) de verdade? */
function hasContent(el: HTMLElement): boolean {
  return !!(el.textContent ?? '').trim() || !!el.querySelector('li, hr, .wiki-mention')
}

export function WikiRichEditor({ value, entries, excludeId, onChange, placeholder, ariaLabel, minHeight = 260, compact }: WikiRichEditorProps) {
  const ref = useRef<HTMLDivElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const [empty, setEmpty] = useState(!value.trim())
  const [tools, setTools] = useState<ToolState>(NO_STATE)
  const [mention, setMention] = useState<{ node: Text; at: number; query: string; x: number; y: number } | null>(null)
  const [idx, setIdx] = useState(0)
  const entriesRef = useRef(entries)
  entriesRef.current = entries

  // Conteúdo inicial (a área é "não controlada": o React não reescreve o HTML).
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.innerHTML = bodyToHtml(value, entriesRef.current, 'edit')
    try { document.execCommand('defaultParagraphSeparator', false, 'p') } catch { /* alguns navegadores não têm */ }
  // Só ao montar; trocar de entrada recria o editor (key).
  }, [])  // eslint-disable-line react-hooks/exhaustive-deps

  const emit = useCallback(() => {
    const el = ref.current
    if (!el) return
    const filled = hasContent(el)
    setEmpty(!filled)
    onChange(filled ? sanitizeWikiHtml(el.innerHTML) : '')
  }, [onChange])

  // ── Barra: o que está ativo onde está o cursor ──
  const refreshTools = useCallback(() => {
    const el = ref.current
    const sel = window.getSelection()
    if (!el || !sel || !sel.anchorNode || !el.contains(sel.anchorNode)) return
    let block: Block = 'p'
    for (let n: Node | null = sel.anchorNode; n && n !== el; n = n.parentNode) {
      const tag = (n as HTMLElement).tagName?.toLowerCase()
      if (tag === 'h3' || tag === 'h4' || tag === 'blockquote') { block = tag; break }
    }
    setTools({
      bold: document.queryCommandState('bold'),
      italic: document.queryCommandState('italic'),
      ul: document.queryCommandState('insertUnorderedList'),
      ol: document.queryCommandState('insertOrderedList'),
      block,
    })
  }, [])

  useEffect(() => {
    document.addEventListener('selectionchange', refreshTools)
    return () => document.removeEventListener('selectionchange', refreshTools)
  }, [refreshTools])

  const run = (command: string, arg?: string) => {
    ref.current?.focus()
    document.execCommand(command, false, arg)
    emit()
    refreshTools()
  }

  const setBlock = (tag: Block) => run('formatBlock', tools.block === tag ? 'p' : tag)

  // ── Citar outra entrada com @ ──
  const detectMention = useCallback(() => {
    const sel = window.getSelection()
    const el = ref.current
    if (!sel || !sel.isCollapsed || !sel.anchorNode || !el?.contains(sel.anchorNode) || sel.anchorNode.nodeType !== Node.TEXT_NODE) { setMention(null); return }
    const node = sel.anchorNode as Text
    // Dentro de uma menção já feita não abre outra.
    if ((node.parentElement as HTMLElement | null)?.closest('.wiki-mention')) { setMention(null); return }
    const before = (node.textContent ?? '').slice(0, sel.anchorOffset)
    const m = /(^|\s)@([^\s@]{0,30})$/.exec(before)
    if (!m) { setMention(null); return }
    const at = before.length - m[2].length - 1
    const r = sel.getRangeAt(0).cloneRange()
    r.collapse(true)
    const rect = r.getBoundingClientRect()
    const box = wrap.current!.getBoundingClientRect()
    setMention({ node, at, query: m[2], x: Math.max(0, Math.min(rect.left - box.left, box.width - 280)), y: rect.bottom - box.top + 6 })
    setIdx(0)
  }, [])

  const hits = useMemo(() => {
    if (!mention) return []
    const q = normalize(mention.query)
    return entries
      .filter((e) => e.id !== excludeId && (!q || normalize(e.title).includes(q)))
      .sort((a, b) => Number(normalize(b.title).startsWith(q)) - Number(normalize(a.title).startsWith(q)) || a.title.localeCompare(b.title, 'pt-BR'))
      .slice(0, 6)
  }, [mention, entries, excludeId])

  function pick(target: WikiEntry) {
    if (!mention) return
    const { node, at, query } = mention
    const sel = window.getSelection()
    const range = document.createRange()
    range.setStart(node, at)
    range.setEnd(node, at + 1 + query.length)
    range.deleteContents()
    const span = document.createElement('span')
    span.className = 'wiki-mention'
    span.setAttribute('data-ref', target.id.toLowerCase())
    span.setAttribute('contenteditable', 'false')
    span.textContent = target.title
    // Espaço "duro": o navegador não o engole quando o texto continua depois da menção.
    const space = document.createTextNode(String.fromCharCode(160)) // espaço duro: o navegador não o engole
    range.insertNode(space)
    range.insertNode(span)
    const after = document.createRange()
    after.setStart(space, 1)
    after.collapse(true)
    sel?.removeAllRanges()
    sel?.addRange(after)
    setMention(null)
    emit()
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (mention && hits.length > 0) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => (i + 1) % hits.length); return }
      if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => (i - 1 + hits.length) % hits.length); return }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); pick(hits[idx]); return }
    }
    if (mention && e.key === 'Escape') { e.preventDefault(); setMention(null); return }
    // Atalhos de sempre.
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
      const k = e.key.toLowerCase()
      if (k === 'b') { e.preventDefault(); run('bold') }
      else if (k === 'i') { e.preventDefault(); run('italic') }
    }
  }

  // Colar: sempre limpo (só a formatação permitida), nunca o estilo de outro site.
  function onPaste(e: React.ClipboardEvent<HTMLDivElement>) {
    e.preventDefault()
    const html = e.clipboardData.getData('text/html')
    const text = e.clipboardData.getData('text/plain')
    if (html) document.execCommand('insertHTML', false, sanitizeWikiHtml(html, { mode: 'edit' }))
    else document.execCommand('insertHTML', false, escapeHtml(text).replace(/\r?\n/g, '<br>'))
    emit()
  }

  const startMention = () => {
    const el = ref.current
    if (!el) return
    el.focus()
    document.execCommand('insertText', false, '@')
    emit()
    detectMention()
  }

  const Btn = ({ on, label, title, onClick, children }: { on?: boolean; label: string; title: string; onClick: () => void; children: React.ReactNode }) => (
    <button type="button" className={`wiki-tool${on ? ' is-on' : ''}`} aria-label={label} title={title} aria-pressed={on} onMouseDown={(e) => e.preventDefault()} onClick={onClick}>{children}</button>
  )

  return (
    <div className="wiki-rich" ref={wrap}>
      <div className="wiki-tools" role="toolbar" aria-label="Formatação do texto">
        <Btn on={tools.bold} label="Negrito" title="Negrito (Ctrl+B)" onClick={() => run('bold')}><b>N</b></Btn>
        <Btn on={tools.italic} label="Itálico" title="Itálico (Ctrl+I)" onClick={() => run('italic')}><i>I</i></Btn>
        {!compact && (
          <>
            <span className="wiki-tools__sep" aria-hidden="true" />
            <Btn on={tools.block === 'h3'} label="Título" title="Título grande" onClick={() => setBlock('h3')}>T1</Btn>
            <Btn on={tools.block === 'h4'} label="Subtítulo" title="Título menor" onClick={() => setBlock('h4')}>T2</Btn>
            <span className="wiki-tools__sep" aria-hidden="true" />
            <Btn on={tools.ul} label="Lista" title="Lista com marcadores" onClick={() => run('insertUnorderedList')}>• Lista</Btn>
            <Btn on={tools.ol} label="Lista numerada" title="Lista numerada" onClick={() => run('insertOrderedList')}>1. Lista</Btn>
            <Btn on={tools.block === 'blockquote'} label="Citação" title="Citação" onClick={() => setBlock('blockquote')}>“ Citação</Btn>
            <Btn label="Divisor" title="Linha divisória" onClick={() => run('insertHorizontalRule')}>—</Btn>
          </>
        )}
        <span className="wiki-tools__sep" aria-hidden="true" />
        <Btn label="Citar outra entrada" title="Citar outra entrada (digite @)" onClick={startMention}>@ Citar</Btn>
        <span className="wiki-tools__grow" />
        <Btn label="Desfazer" title="Desfazer (Ctrl+Z)" onClick={() => run('undo')}>↶</Btn>
        <Btn label="Refazer" title="Refazer (Ctrl+Y)" onClick={() => run('redo')}>↷</Btn>
      </div>

      <div className="wiki-textwrap">
        <div
          ref={ref}
          className="wiki-prose wiki-rich__area"
          style={{ minHeight }}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label={ariaLabel}
          data-empty={empty}
          data-placeholder={placeholder}
          spellCheck
          onInput={() => { emit(); detectMention() }}
          onKeyUp={(e) => { if (!['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape'].includes(e.key)) detectMention() }}
          onClick={detectMention}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          onBlur={() => setTimeout(() => setMention(null), 150)}
        />
        {mention && (
          <ul className="wiki-mention-list wiki-mention-list--pop" style={{ left: mention.x, top: mention.y }} role="listbox" aria-label="Citar uma entrada">
            {hits.length === 0 && <li className="wiki-mention-list__empty">Nenhuma entrada com esse nome.</li>}
            {hits.map((e, i) => {
              const k = kindInfo(e.kind)
              return (
                <li key={e.id} role="option" aria-selected={i === idx}>
                  <button type="button" className={i === idx ? 'is-on' : ''} style={{ '--kind': k.color } as React.CSSProperties} onMouseDown={(ev) => ev.preventDefault()} onClick={() => pick(e)}>
                    <span className="wiki-glyph wiki-glyph--sm" aria-hidden="true">{k.glyph}</span>{e.title}<small>{k.label}</small>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
