import { Fragment, type ReactNode } from 'react'
import { parseBody, resolveMention, type Block, type Inline, type WikiEntry } from '../wikiPure'

// ────────────────────────────────────────────────────────
// Desenha o texto de uma entrada. Monta elementos do React a partir dos
// blocos lidos em wikiPure (nunca innerHTML), então não há como entrar HTML.
// @[Nome] vira um atalho pra entrada citada.
// ────────────────────────────────────────────────────────

interface WikiBodyProps {
  text: string
  entries: WikiEntry[]
  onOpen: (id: string) => void
}

export function WikiBody({ text, entries, onOpen }: WikiBodyProps) {
  const blocks = parseBody(text)

  function inlines(list: Inline[]): ReactNode {
    return list.map((n, i) => {
      if (n.t === 'text') {
        // Quebra de linha simples dentro do parágrafo.
        return n.text.split('\n').map((part, j) => <Fragment key={`${i}-${j}`}>{j > 0 && <br />}{part}</Fragment>)
      }
      if (n.t === 'b') return <strong key={i}>{n.text}</strong>
      if (n.t === 'i') return <em key={i}>{n.text}</em>
      const target = resolveMention(n.name, entries)
      if (!target) {
        return <span key={i} className="wiki-mention wiki-mention--missing" title="Essa entrada não existe (ou está escondida)">{n.name}</span>
      }
      return (
        <button key={i} type="button" className="wiki-mention" onClick={() => onOpen(target.id)}>
          {target.title}
        </button>
      )
    })
  }

  function block(b: Block, i: number): ReactNode {
    switch (b.t) {
      case 'h':    return b.level === 1 ? <h3 key={i}>{inlines(b.inlines)}</h3> : <h4 key={i}>{inlines(b.inlines)}</h4>
      case 'p':    return <p key={i}>{inlines(b.inlines)}</p>
      case 'quote': return <blockquote key={i}>{inlines(b.inlines)}</blockquote>
      case 'ul':   return <ul key={i}>{b.items.map((it, j) => <li key={j}>{inlines(it)}</li>)}</ul>
      case 'ol':   return <ol key={i}>{b.items.map((it, j) => <li key={j}>{inlines(it)}</li>)}</ol>
    }
  }

  return <div className="wiki-prose">{blocks.map(block)}</div>
}
