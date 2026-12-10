import { kindInfo, type WikiEntry } from '../wikiPure'

// ────────────────────────────────────────────────────────
// A "foto" de uma entrada: a capa, ou (sem capa) um quadrado na cor do tipo
// com a inicial do nome. Usada nas conexões.
// ────────────────────────────────────────────────────────

interface WikiAvatarProps {
  entry: Pick<WikiEntry, 'title' | 'kind' | 'cover_url'>
  /** Lado em pixels. */
  size?: number
  className?: string
}

export function WikiAvatar({ entry, size = 40, className = '' }: WikiAvatarProps) {
  const k = kindInfo(entry.kind)
  const initial = (entry.title.trim()[0] ?? '?').toUpperCase()
  return (
    <span
      className={`wiki-avatar${entry.cover_url ? ' wiki-avatar--img' : ''} ${className}`.trim()}
      style={{ '--kind': k.color, width: size, height: size, fontSize: Math.round(size * 0.42) } as React.CSSProperties}
      aria-hidden="true"
    >
      {entry.cover_url ? <img src={entry.cover_url} alt="" loading="lazy" draggable={false} /> : initial}
    </span>
  )
}
