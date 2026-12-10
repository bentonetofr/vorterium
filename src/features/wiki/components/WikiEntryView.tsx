import { useEffect, useMemo, useState } from 'react'
import {
  RELATION_GROUP_LABEL, backlinks, kindInfo, otherEnd, relationInfo, relationLabelFor, timeAgo,
  type RelationGroup, type WikiEntry, type WikiLink,
} from '../wikiPure'
import { getSecret } from '../wikiService'
import { WikiBody } from './WikiBody'

interface WikiEntryViewProps {
  entry: WikiEntry
  entries: WikiEntry[]
  links: WikiLink[]
  canEdit: boolean
  hasSecret: boolean
  onBack: () => void
  onOpen: (id: string) => void
  onEdit: () => void
  onTogglePublished: () => void
  onDelete: () => void
}

/** A página de uma entrada: texto no meio, fatos e conexões ao lado. */
export function WikiEntryView({ entry, entries, links, canEdit, hasSecret, onBack, onOpen, onEdit, onTogglePublished, onDelete }: WikiEntryViewProps) {
  const kind = kindInfo(entry.kind)
  const [secret, setSecret] = useState('')
  const [secretOpen, setSecretOpen] = useState(true)

  useEffect(() => {
    setSecret('')
    if (!canEdit || !hasSecret) return
    let alive = true
    void getSecret(entry.id).then((s) => { if (alive) setSecret(s) }).catch(() => {})
    return () => { alive = false }
  }, [entry.id, entry.updated_at, canEdit, hasSecret])

  const byId = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries])

  // Conexões desta entrada, agrupadas (Família, Alianças…), só com pontas que existem.
  const grouped = useMemo(() => {
    const mine = links.filter((l) => l.from_id === entry.id || l.to_id === entry.id)
    const groups = new Map<RelationGroup, { link: WikiLink; other: WikiEntry; label: string }[]>()
    for (const link of mine) {
      const other = byId.get(otherEnd(link, entry.id))
      if (!other) continue
      const g = relationInfo(link.relation).group
      const arr = groups.get(g) ?? []
      arr.push({ link, other, label: relationLabelFor(link, entry.id) })
      groups.set(g, arr)
    }
    return (['familia', 'alianca', 'conflito', 'geral'] as RelationGroup[])
      .filter((g) => groups.has(g))
      .map((g) => ({ group: g, items: groups.get(g)! }))
  }, [links, byId, entry.id])

  const citedBy = useMemo(() => backlinks(entry, entries), [entry, entries])
  const hasBody = entry.body.trim().length > 0
  const style = { '--kind': kind.color } as React.CSSProperties

  return (
    <article className="wiki-entry" style={style}>
      <button type="button" className="wiki-back" onClick={onBack}>
        <span aria-hidden="true">←</span> Todas as entradas
      </button>

      <header className="wiki-entry__head">
        <div className="wiki-entry__titles">
          <span className="wiki-entry__kind"><span className="wiki-glyph" aria-hidden="true">{kind.glyph}</span>{kind.label}</span>
          <h3 className="wiki-entry__title">{entry.title}</h3>
          {entry.summary && <p className="wiki-entry__summary">{entry.summary}</p>}
        </div>
        {canEdit && (
          <div className="wiki-entry__actions">
            <button type="button" className="btn btn-primary btn-sm" onClick={onEdit}>Editar</button>
            <button
              type="button"
              className={`btn btn-ghost btn-sm wiki-vis${entry.published ? ' wiki-vis--on' : ''}`}
              onClick={onTogglePublished}
              aria-pressed={entry.published}
              title={entry.published ? 'Os jogadores veem esta entrada. Clique para esconder.' : 'Só você vê esta entrada. Clique para mostrar aos jogadores.'}
            >
              {entry.published ? 'Visível aos jogadores' : 'Escondida dos jogadores'}
            </button>
            <button type="button" className="btn btn-ghost btn-sm wiki-delete" onClick={onDelete}>Apagar</button>
          </div>
        )}
      </header>

      <div className="wiki-entry__layout">
        <div className="wiki-entry__main">
          {hasBody ? (
            <WikiBody text={entry.body} entries={entries} onOpen={onOpen} />
          ) : (
            <div className="wiki-empty-body">
              <p>Esta entrada ainda não tem texto.</p>
              {canEdit && <button type="button" className="btn btn-ghost btn-sm" onClick={onEdit}>Escrever agora</button>}
            </div>
          )}

          {canEdit && (hasSecret || secret) && (
            <section className="wiki-secret" aria-label="Segredos do mestre">
              <button type="button" className="wiki-secret__head" onClick={() => setSecretOpen((v) => !v)} aria-expanded={secretOpen}>
                <span className="wiki-secret__lock" aria-hidden="true">⚿</span>
                <span>Segredos do mestre</span>
                <small>só você vê</small>
                <span className="wiki-secret__chev" aria-hidden="true">{secretOpen ? '▾' : '▸'}</span>
              </button>
              {secretOpen && <WikiBody text={secret || '…'} entries={entries} onOpen={onOpen} />}
            </section>
          )}
        </div>

        <aside className="wiki-entry__side">
          {entry.cover_url && (
            <figure className="wiki-cover">
              <img src={entry.cover_url} alt={`Imagem de ${entry.title}`} />
            </figure>
          )}

          {entry.facts.length > 0 && (
            <section className="wiki-card">
              <h4 className="wiki-card__title">Fatos rápidos</h4>
              <dl className="wiki-facts">
                {entry.facts.map((f, i) => (
                  <div key={i} className="wiki-facts__row">
                    <dt>{f.label}</dt>
                    <dd>{f.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {grouped.length > 0 && (
            <section className="wiki-card">
              <h4 className="wiki-card__title">Conexões</h4>
              {grouped.map(({ group, items }) => (
                <div key={group} className="wiki-rel-group">
                  <span className="wiki-rel-group__name">{RELATION_GROUP_LABEL[group]}</span>
                  <ul className="wiki-rel-list">
                    {items.map(({ link, other, label }) => {
                      const k = kindInfo(other.kind)
                      return (
                        <li key={link.id}>
                          <button type="button" className="wiki-rel" style={{ '--kind': k.color } as React.CSSProperties} onClick={() => onOpen(other.id)}>
                            <span className="wiki-glyph wiki-glyph--sm" aria-hidden="true">{k.glyph}</span>
                            <span className="wiki-rel__text">
                              <span className="wiki-rel__label">{label}</span>
                              <span className="wiki-rel__name">{other.title}</span>
                            </span>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ))}
            </section>
          )}

          {citedBy.length > 0 && (
            <section className="wiki-card">
              <h4 className="wiki-card__title">Citada em</h4>
              <ul className="wiki-rel-list">
                {citedBy.map((e) => {
                  const k = kindInfo(e.kind)
                  return (
                    <li key={e.id}>
                      <button type="button" className="wiki-rel" style={{ '--kind': k.color } as React.CSSProperties} onClick={() => onOpen(e.id)}>
                        <span className="wiki-glyph wiki-glyph--sm" aria-hidden="true">{k.glyph}</span>
                        <span className="wiki-rel__text"><span className="wiki-rel__name">{e.title}</span></span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          {entry.tags.length > 0 && (
            <section className="wiki-card">
              <h4 className="wiki-card__title">Tags</h4>
              <div className="wiki-tags">
                {entry.tags.map((t) => <span key={t} className="wiki-tag">{t}</span>)}
              </div>
            </section>
          )}

          <p className="wiki-entry__stamp">Atualizada {timeAgo(entry.updated_at)}</p>
        </aside>
      </div>
    </article>
  )
}
