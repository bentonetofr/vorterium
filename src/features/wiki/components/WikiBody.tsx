import { useMemo } from 'react'
import { bodyToHtml } from '../wikiHtml'
import type { WikiEntry } from '../wikiPure'

// ────────────────────────────────────────────────────────
// Desenha o texto de uma entrada. O HTML SEMPRE passa por sanitizeWikiHtml
// (lista fechada de tags, sem atributos) antes de ir pra tela. Cada menção
// a outra entrada vira um atalho clicável.
// ────────────────────────────────────────────────────────

interface WikiBodyProps {
  text: string
  entries: WikiEntry[]
  onOpen: (id: string) => void
}

export function WikiBody({ text, entries, onOpen }: WikiBodyProps) {
  const html = useMemo(() => bodyToHtml(text, entries, 'view'), [text, entries])

  const open = (el: EventTarget | null) => {
    const ref = (el as HTMLElement | null)?.closest?.('[data-ref]')?.getAttribute('data-ref')
    if (ref && entries.some((e) => e.id.toLowerCase() === ref)) onOpen(entries.find((e) => e.id.toLowerCase() === ref)!.id)
  }

  return (
    <div
      className="wiki-prose"
      onClick={(e) => open(e.target)}
      onKeyDown={(e) => { if (e.key === 'Enter') open(e.target) }}
      // eslint-disable-next-line react/no-danger -- html já limpo por sanitizeWikiHtml
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
