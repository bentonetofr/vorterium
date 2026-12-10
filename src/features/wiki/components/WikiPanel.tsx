import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { CampaignWithRole } from '../../../shared/types'
import { Loader } from '../../../shared/components/Loader'
import {
  WIKI_KINDS, WIKI_SORT_LABEL, WIKI_TITLE_MAX, autoSummary, countByKind, filterEntries, kindInfo, tagCloud,
  type WikiEntry, type WikiFilter, type WikiKind, type WikiLink, type WikiSort,
} from '../wikiPure'
import {
  createWikiEntry, deleteWikiEntry, listSecretEntryIds, listWikiEntries, listWikiLinks, setWikiPublished, updateWikiEntry,
} from '../wikiService'
import { WikiMenu } from './WikiMenu'
import { WikiEntryView } from './WikiEntryView'
import { WikiEntryEditor } from './WikiEntryEditor'
import './Wiki.css'

// ────────────────────────────────────────────────────────
// Aba Wiki da campanha: a enciclopédia do mundo. O mestre escreve e decide
// o que os jogadores veem; o jogador lê só o que foi liberado.
// ────────────────────────────────────────────────────────

export function WikiPanel({ campaign }: { campaign: CampaignWithRole }) {
  const canEdit = campaign.role === 'master' && !campaign.observer && !campaign.ghost
  const [params, setParams] = useSearchParams()
  const openId = params.get('e')
  const editing = params.get('editar') === '1' && canEdit

  const [entries, setEntries] = useState<WikiEntry[]>([])
  const [links, setLinks] = useState<WikiLink[]>([])
  const [secretIds, setSecretIds] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [filter, setFilter] = useState<WikiFilter>({ kind: 'todos', query: '', tag: null, sort: 'recent' })
  const [creating, setCreating] = useState(false)
  const [view, setView] = useState<'grid' | 'list'>(() => (localStorage.getItem('wiki-view') === 'list' ? 'list' : 'grid'))
  useEffect(() => { localStorage.setItem('wiki-view', view) }, [view])

  const load = useCallback(async () => {
    try {
      const [e, l, s] = await Promise.all([
        listWikiEntries(campaign.id),
        listWikiLinks(campaign.id),
        canEdit ? listSecretEntryIds(campaign.id) : Promise.resolve(new Set<string>()),
      ])
      setEntries(e); setLinks(l); setSecretIds(s); setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar a Wiki.')
    } finally {
      setLoading(false)
    }
  }, [campaign.id, canEdit])

  useEffect(() => { setLoading(true); void load() }, [load])

  // Voltou pra aba: puxa de novo (o mestre pode ter liberado algo).
  useEffect(() => {
    const onVis = () => { if (document.visibilityState === 'visible') void load() }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [load])

  const noticeTimer = useRef<number | undefined>(undefined)
  const say = useCallback((text: string) => {
    setNotice(text)
    window.clearTimeout(noticeTimer.current)
    noticeTimer.current = window.setTimeout(() => setNotice(null), 3500)
  }, [])
  useEffect(() => () => window.clearTimeout(noticeTimer.current), [])

  // ── navegação (a URL guarda a entrada aberta, então o botão Voltar funciona) ──
  const openEntry = (id: string, edit = false) => setParams(edit ? { e: id, editar: '1' } : { e: id })
  const backToList = () => setParams({})

  const current = openId ? entries.find((e) => e.id === openId) ?? null : null
  useEffect(() => { window.scrollTo({ top: 0 }) }, [openId, editing])

  const counts = useMemo(() => countByKind(entries), [entries])
  const tags = useMemo(() => tagCloud(entries), [entries])
  const shown = useMemo(() => filterEntries(entries, filter), [entries, filter])

  async function togglePublished(entry: WikiEntry) {
    try {
      const updated = await updateWikiEntry(entry.id, { published: !entry.published })
      setEntries((prev) => prev.map((e) => (e.id === updated.id ? updated : e)))
      say(updated.published ? 'Os jogadores já podem ver esta entrada.' : 'Entrada escondida dos jogadores.')
    } catch (err) {
      say(err instanceof Error ? err.message : 'Não foi possível mudar a visibilidade.')
    }
  }

  async function publishAll() {
    const hidden = entries.filter((e) => !e.published)
    if (hidden.length === 0) return
    if (!window.confirm(`Mostrar ${hidden.length} ${hidden.length === 1 ? 'entrada escondida' : 'entradas escondidas'} aos jogadores? Os segredos continuam só seus.`)) return
    try {
      await setWikiPublished(hidden.map((e) => e.id), true)
      setEntries((prev) => prev.map((e) => ({ ...e, published: true })))
      say('Todas as entradas estão visíveis aos jogadores.')
    } catch (err) {
      say(err instanceof Error ? err.message : 'Não foi possível publicar.')
    }
  }

  async function remove(entry: WikiEntry) {
    if (!window.confirm(`Apagar “${entry.title}”? As conexões dela também somem. Isso não dá para desfazer.`)) return
    try {
      await deleteWikiEntry(entry.id)
      setEntries((prev) => prev.filter((e) => e.id !== entry.id))
      setLinks((prev) => prev.filter((l) => l.from_id !== entry.id && l.to_id !== entry.id))
      backToList()
      say('Entrada apagada.')
    } catch (err) {
      say(err instanceof Error ? err.message : 'Não foi possível apagar.')
    }
  }

  async function create(kind: WikiKind, title: string) {
    const entry = await createWikiEntry(campaign.id, kind, title)
    setEntries((prev) => [entry, ...prev])
    setCreating(false)
    openEntry(entry.id, true)
  }

  if (loading) return <div className="wiki-panel"><div className="wiki-state"><Loader /></div></div>
  if (error) return <div className="wiki-panel"><div className="wiki-state wiki-state--error" role="alert">{error}</div></div>

  // ── Página da entrada ────────────────────────────────
  if (openId) {
    if (!current) {
      return (
        <div className="wiki-panel">
          <div className="wiki-state">
            <p>Essa entrada não existe mais{canEdit ? '' : ' (ou o mestre ainda não a liberou)'}.</p>
            <button type="button" className="btn btn-ghost btn-sm" onClick={backToList}>Voltar para a Wiki</button>
          </div>
        </div>
      )
    }
    return (
      <div className="wiki-panel">
        {notice && <div className="wiki-notice" role="status">{notice}</div>}
        {editing ? (
          <WikiEntryEditor
            key={current.id}
            entry={current}
            entries={entries}
            links={links}
            tagSuggestions={tags.map((t) => t.tag)}
            onSaved={(updated, hasSecret) => {
              setEntries((prev) => prev.map((e) => (e.id === updated.id ? updated : e)))
              setSecretIds((prev) => { const n = new Set(prev); if (hasSecret) n.add(updated.id); else n.delete(updated.id); return n })
              say('Salvo.')
              openEntry(updated.id)
            }}
            onCancel={() => openEntry(current.id)}
            onEntryChanged={(updated) => setEntries((prev) => prev.map((e) => (e.id === updated.id ? updated : e)))}
            onLinkAdded={(l) => setLinks((prev) => [...prev, l])}
            onLinkRemoved={(id) => setLinks((prev) => prev.filter((l) => l.id !== id))}
          />
        ) : (
          <WikiEntryView
            entry={current}
            entries={entries}
            links={links}
            canEdit={canEdit}
            hasSecret={secretIds.has(current.id)}
            onBack={backToList}
            onOpen={(id) => openEntry(id)}
            onEdit={() => openEntry(current.id, true)}
            onTogglePublished={() => void togglePublished(current)}
            onDelete={() => void remove(current)}
          />
        )}
      </div>
    )
  }

  // ── Lista ────────────────────────────────────────────
  const hiddenCount = entries.filter((e) => !e.published).length
  const hasAny = entries.length > 0
  const filtering = filter.kind !== 'todos' || !!filter.query.trim() || !!filter.tag

  return (
    <div className="wiki-panel">
      {notice && <div className="wiki-notice" role="status">{notice}</div>}

      <header className="wiki-head">
        <div>
          <h3 className="wiki-head__title">Wiki</h3>
          <p className="wiki-head__sub">
            {canEdit ? 'Enciclopédia' : 'O que o mestre revelou'} de {campaign.name}
            {hasAny ? ` · ${entries.length} ${entries.length === 1 ? 'entrada' : 'entradas'}` : ''}
          </p>
        </div>
        {canEdit && (
          <div className="wiki-head__actions">
            {hiddenCount > 0 && (
              <button type="button" className="btn btn-ghost" onClick={() => void publishAll()} title="Mostrar aos jogadores todas as entradas que ainda estão escondidas">
                Publicar todas <span className="wiki-head__n">{hiddenCount}</span>
              </button>
            )}
            {hasAny && !creating && <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>+ Nova entrada</button>}
          </div>
        )}
      </header>

      {canEdit && creating && <NewEntryCard onCreate={create} onCancel={() => setCreating(false)} />}

      {!hasAny && !creating && (
        canEdit ? (
          <section className="wiki-welcome">
            <h4>Comece o seu mundo</h4>
            <p>Cada coisa do mundo vira uma entrada: uma cidade, um vilão, uma guilda, um deus. Dá para pôr uma imagem em cada uma, ligar umas às outras e decidir o que os jogadores veem.</p>
            <NewEntryCard onCreate={create} embedded />
          </section>
        ) : (
          <div className="wiki-state">
            <p>O mestre ainda não liberou nenhuma entrada.</p>
            <small>Quando ele liberar, as descobertas do mundo aparecem aqui.</small>
          </div>
        )
      )}

      {hasAny && (
        <>
          <div className="wiki-toolbar">
            <div className="wiki-search">
              <svg className="wiki-search__icon" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.75" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="m10.5 10.5 3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
              <input
                type="search"
                className="wiki-input"
                value={filter.query}
                placeholder="Buscar entradas…"
                aria-label="Buscar na Wiki"
                onChange={(e) => setFilter((f) => ({ ...f, query: e.target.value }))}
              />
            </div>
            <WikiMenu
              ariaLabel="Filtrar por tag"
              label={filter.tag ? `#${filter.tag}` : 'Tags'}
              active={!!filter.tag}
              value={filter.tag}
              clearLabel="Todas as tags"
              options={tags.map((t) => ({ value: t.tag, label: `#${t.tag}`, count: t.count }))}
              onChange={(tag) => setFilter((f) => ({ ...f, tag }))}
            />
            <WikiMenu
              ariaLabel="Ordem"
              label={WIKI_SORT_LABEL[filter.sort]}
              value={filter.sort}
              options={(Object.keys(WIKI_SORT_LABEL) as WikiSort[]).map((k) => ({ value: k, label: WIKI_SORT_LABEL[k] }))}
              onChange={(v) => v && setFilter((f) => ({ ...f, sort: v }))}
              align="right"
            />
            <div className="wiki-viewtoggle" role="group" aria-label="Modo de exibição">
              <button type="button" className={view === 'grid' ? 'is-on' : ''} aria-pressed={view === 'grid'} aria-label="Cartões" title="Cartões" onClick={() => setView('grid')}>
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="2" width="5" height="5" rx="1" fill="currentColor" /><rect x="9" y="2" width="5" height="5" rx="1" fill="currentColor" /><rect x="2" y="9" width="5" height="5" rx="1" fill="currentColor" /><rect x="9" y="9" width="5" height="5" rx="1" fill="currentColor" /></svg>
              </button>
              <button type="button" className={view === 'list' ? 'is-on' : ''} aria-pressed={view === 'list'} aria-label="Lista" title="Lista" onClick={() => setView('list')}>
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
              </button>
            </div>
          </div>

          <div className="wiki-filters" role="tablist" aria-label="Filtrar por tipo">
            <button type="button" role="tab" aria-selected={filter.kind === 'todos'} className={`wiki-filter${filter.kind === 'todos' ? ' wiki-filter--on' : ''}`} onClick={() => setFilter((f) => ({ ...f, kind: 'todos' }))}>
              Todos <b>{entries.length}</b>
            </button>
            {WIKI_KINDS.filter((k) => counts[k.id] > 0).map((k) => (
              <button
                key={k.id}
                type="button"
                role="tab"
                aria-selected={filter.kind === k.id}
                className={`wiki-filter${filter.kind === k.id ? ' wiki-filter--on' : ''}`}
                style={{ '--kind': k.color } as React.CSSProperties}
                onClick={() => setFilter((f) => ({ ...f, kind: f.kind === k.id ? 'todos' : k.id }))}
              >
                <span className="wiki-glyph" aria-hidden="true">{k.glyph}</span>{k.plural} <b>{counts[k.id]}</b>
              </button>
            ))}
            {filtering && (
              <button type="button" className="wiki-clear" onClick={() => setFilter((f) => ({ ...f, kind: 'todos', query: '', tag: null }))}>Limpar filtros</button>
            )}
          </div>

          {shown.length === 0 ? (
            <div className="wiki-state"><p>Nada encontrado com esses filtros.</p></div>
          ) : (
            <ul className={view === 'grid' ? 'wiki-grid' : 'wiki-rows'}>
              {shown.map((e) => (
                <li key={e.id}>
                  {view === 'grid'
                    ? <EntryCard entry={e} canEdit={canEdit} hasSecret={secretIds.has(e.id)} onOpen={() => openEntry(e.id)} />
                    : <EntryRow entry={e} canEdit={canEdit} hasSecret={secretIds.has(e.id)} onOpen={() => openEntry(e.id)} />}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

// ── Cartão de uma entrada ───────────────────────────────

interface EntryItemProps { entry: WikiEntry; canEdit: boolean; hasSecret: boolean; onOpen: () => void }

/** Cartão em pé: a capa preenche tudo e o nome fica por cima, embaixo. */
function EntryCard({ entry, canEdit, hasSecret, onOpen }: EntryItemProps) {
  const k = kindInfo(entry.kind)
  const sub = entry.summary || autoSummary(entry.body, 90)
  return (
    <button type="button" className={`wiki-cardlink${entry.cover_url ? ' wiki-cardlink--cover' : ''}`} style={{ '--kind': k.color } as React.CSSProperties} onClick={onOpen}>
      {entry.cover_url
        ? <img className="wiki-cardlink__img" src={entry.cover_url} alt="" loading="lazy" draggable={false} />
        : <span className="wiki-cardlink__initial" aria-hidden="true">{entry.title.trim().charAt(0).toUpperCase()}</span>}
      {canEdit && (!entry.published || hasSecret) && (
        <span className="wiki-cardlink__flags">
          {!entry.published && <span className="wiki-flag" title="Só você vê esta entrada">Escondida</span>}
          {hasSecret && <span className="wiki-flag wiki-flag--secret" title="Tem segredos do mestre">⚿</span>}
        </span>
      )}
      <span className="wiki-cardlink__info">
        <span className="wiki-cardlink__kind"><span className="wiki-glyph" aria-hidden="true">{k.glyph}</span>{k.label}</span>
        <span className="wiki-cardlink__title">{entry.title}</span>
        {sub && <span className="wiki-cardlink__text">{sub}</span>}
      </span>
    </button>
  )
}

/** Uma linha por entrada (modo lista). */
function EntryRow({ entry, canEdit, hasSecret, onOpen }: EntryItemProps) {
  const k = kindInfo(entry.kind)
  const sub = entry.summary || autoSummary(entry.body, 120)
  return (
    <button type="button" className="wiki-row" style={{ '--kind': k.color } as React.CSSProperties} onClick={onOpen}>
      {entry.cover_url
        ? <img className="wiki-row__thumb" src={entry.cover_url} alt="" loading="lazy" draggable={false} />
        : <span className="wiki-row__thumb wiki-row__thumb--empty" aria-hidden="true">{entry.title.trim().charAt(0).toUpperCase()}</span>}
      <span className="wiki-row__main">
        <span className="wiki-row__title">{entry.title}</span>
        {sub && <span className="wiki-row__text">{sub}</span>}
      </span>
      <span className="wiki-row__kind"><span className="wiki-glyph" aria-hidden="true">{k.glyph}</span>{k.label}</span>
      <span className="wiki-row__tags">{entry.tags.slice(0, 2).map((t) => <span key={t} className="wiki-tag">{t}</span>)}</span>
      {canEdit && (
        <span className="wiki-row__flags">
          {!entry.published && <span className="wiki-badge">Escondida</span>}
          {hasSecret && <span className="wiki-badge wiki-badge--secret" title="Tem segredos do mestre">⚿</span>}
        </span>
      )}
    </button>
  )
}

// ── Criar uma entrada ───────────────────────────────────

function NewEntryCard({ onCreate, onCancel, embedded }: {
  onCreate: (kind: WikiKind, title: string) => Promise<void>
  onCancel?: () => void
  embedded?: boolean
}) {
  const [kind, setKind] = useState<WikiKind>('personagem')
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { if (!embedded) input.current?.focus() }, [embedded])

  async function submit(ev: React.FormEvent) {
    ev.preventDefault()
    if (!title.trim() || busy) return
    setBusy(true); setError(null)
    try { await onCreate(kind, title) } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível criar.')
      setBusy(false)
    }
  }

  const info = kindInfo(kind)
  return (
    <form className={`wiki-new${embedded ? ' wiki-new--embedded' : ''}`} style={{ '--kind': info.color } as React.CSSProperties} onSubmit={(e) => void submit(e)}>
      <span className="wiki-field__label">O que você quer criar?</span>
      <div className="wiki-kind-grid" role="radiogroup" aria-label="Tipo da entrada">
        {WIKI_KINDS.map((k) => (
          <button key={k.id} type="button" role="radio" aria-checked={kind === k.id}
            className={`wiki-kind-pick${kind === k.id ? ' wiki-kind-pick--on' : ''}`}
            style={{ '--kind': k.color } as React.CSSProperties} onClick={() => setKind(k.id)}>
            <span className="wiki-glyph" aria-hidden="true">{k.glyph}</span>{k.label}
          </button>
        ))}
      </div>
      <p className="wiki-hint">{info.hint}</p>
      <div className="wiki-new__row">
        <input
          ref={input}
          className="wiki-input wiki-input--title"
          value={title}
          maxLength={WIKI_TITLE_MAX}
          placeholder={`Nome. Ex.: ${info.example}`}
          aria-label="Nome da entrada"
          onChange={(e) => setTitle(e.target.value)}
        />
        <button type="submit" className="btn btn-primary" disabled={!title.trim() || busy}>{busy ? 'Criando…' : 'Criar e escrever'}</button>
        {onCancel && <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>Cancelar</button>}
      </div>
      {error && <p className="wiki-error" role="alert">{error}</p>}
    </form>
  )
}
