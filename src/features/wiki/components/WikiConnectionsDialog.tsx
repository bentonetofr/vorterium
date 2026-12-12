import { useMemo, useState } from 'react'
import { ModalOverlay } from '../../../shared/components/ModalOverlay'
import {
  RELATION_GROUP_LABEL, WIKI_KINDS, WIKI_RELATIONS, kindInfo, normalize, otherEnd, relationInfo, relationLabelFor,
  type RelationGroup, type WikiEntry, type WikiLink,
} from '../wikiPure'
import { addWikiLink, removeWikiLink } from '../wikiService'
import { WikiAvatar } from './WikiAvatar'

// ────────────────────────────────────────────────────────
// Janela de conexões de uma entrada. À esquerda, o que já está ligado. À direita,
// montar conexões novas: escolhe como se ligam (pai/mãe de, aliado de…) e toca nas
// fotos de quem entra. Tudo vale na hora, sem esperar o Salvar da entrada.
// ────────────────────────────────────────────────────────

const GROUPS: RelationGroup[] = ['familia', 'alianca', 'conflito', 'geral']
const PAGE = 48

interface WikiConnectionsDialogProps {
  entry: WikiEntry
  entries: WikiEntry[]
  links: WikiLink[]
  onLinkAdded: (link: WikiLink) => void
  onLinkRemoved: (id: string) => void
  onClose: () => void
  /** Em que grupo de conexões abrir (ex.: a Genealogia abre em Família). */
  initialGroup?: RelationGroup
}

export function WikiConnectionsDialog({ entry, entries, links, onLinkAdded, onLinkRemoved, onClose, initialGroup }: WikiConnectionsDialogProps) {
  const [relation, setRelation] = useState(() => WIKI_RELATIONS.find((r) => r.group === (initialGroup ?? 'geral'))?.id ?? 'relacionado')
  const [tab, setTab] = useState<RelationGroup | 'outra'>(initialGroup ?? 'geral')
  const [custom, setCustom] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [kindFilter, setKindFilter] = useState<string | null>(null)
  const [limit, setLimit] = useState(PAGE)
  const [busy, setBusy] = useState(false)
  const [removing, setRemoving] = useState<string | null>(null)
  const [message, setMessage] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null)

  const byId = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries])
  const mine = useMemo(() => links.filter((l) => l.from_id === entry.id || l.to_id === entry.id), [links, entry.id])

  // Conexões atuais, agrupadas (Família, Alianças…).
  const grouped = useMemo(() => {
    const map = new Map<RelationGroup, { link: WikiLink; other: WikiEntry; label: string }[]>()
    for (const link of mine) {
      const other = byId.get(otherEnd(link, entry.id))
      if (!other) continue
      const g = relationInfo(link.relation).group
      const arr = map.get(g) ?? []
      arr.push({ link, other, label: relationLabelFor(link, entry.id) })
      map.set(g, arr)
    }
    return GROUPS.filter((g) => map.has(g)).map((g) => ({ group: g, items: map.get(g)! }))
  }, [mine, byId, entry.id])

  const isCustom = relation === '__custom'
  // Grava o código da relação ("pai-mae"), não o texto: é o código que a Genealogia e o Grafo entendem.
  const relText = isCustom ? custom.trim() : relation
  const relLabel = isCustom ? custom.trim() : relationInfo(relation).label
  const inverse = isCustom ? '' : relationInfo(relation).inverse

  // Quem já está ligado a esta entrada desse mesmo jeito (não dá pra repetir).
  const taken = useMemo(() => {
    const rel = isCustom ? custom.trim().toLowerCase() : relation
    const set = new Set<string>()
    for (const l of mine) {
      const same = isCustom ? l.relation.toLowerCase() === rel : relationInfo(l.relation).id === rel
      if (same && rel) set.add(otherEnd(l, entry.id))
    }
    return set
  }, [mine, relation, custom, isCustom, entry.id])

  const connectedAny = useMemo(() => new Set(mine.map((l) => otherEnd(l, entry.id))), [mine, entry.id])

  const candidates = useMemo(() => {
    const q = normalize(query)
    return entries
      .filter((e) => e.id !== entry.id)
      .filter((e) => !kindFilter || e.kind === kindFilter)
      .filter((e) => !q || normalize(e.title).includes(q))
      .sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'))
  }, [entries, entry.id, query, kindFilter])

  const kindsPresent = useMemo(() => WIKI_KINDS.filter((k) => entries.some((e) => e.id !== entry.id && e.kind === k.id)), [entries, entry.id])
  const shown = candidates.slice(0, limit)
  const pickedEntries = picked.map((id) => byId.get(id)).filter((e): e is WikiEntry => !!e)

  function toggle(id: string) {
    if (taken.has(id)) return
    setMessage(null)
    setPicked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  function chooseRelation(id: string) {
    setRelation(id)
    setMessage(null)
    // quem já estava escolhido e já tem essa ligação sai da seleção
    setPicked((prev) => prev.filter((p) => !mine.some((l) => relationInfo(l.relation).id === id && otherEnd(l, entry.id) === p)))
  }

  async function connect() {
    if (busy || picked.length === 0) return
    if (!relLabel) { setMessage({ tone: 'err', text: 'Escreva como as duas se ligam.' }); return }
    setBusy(true); setMessage(null)
    const failed: string[] = []
    let ok = 0
    let lastError = ''
    for (const id of picked) {
      try {
        onLinkAdded(await addWikiLink(entry.campaign_id, entry.id, id, relText))
        ok++
      } catch (err) {
        failed.push(id)
        lastError = err instanceof Error ? err.message : 'Não foi possível conectar.'
      }
    }
    setPicked(failed)
    setBusy(false)
    if (failed.length === 0) setMessage({ tone: 'ok', text: ok === 1 ? 'Conectado.' : `${ok} conexões criadas.` })
    else setMessage({ tone: 'err', text: ok > 0 ? `${ok} conectada${ok === 1 ? '' : 's'}, mas ${failed.length} não ${failed.length === 1 ? 'deu' : 'deram'} certo. ${lastError}` : lastError })
  }

  async function disconnect(id: string) {
    setRemoving(id); setMessage(null)
    try {
      await removeWikiLink(id)
      onLinkRemoved(id)
    } catch (err) {
      setMessage({ tone: 'err', text: err instanceof Error ? err.message : 'Não foi possível remover.' })
    } finally { setRemoving(null) }
  }

  const kindStyle = { '--kind': kindInfo(entry.kind).color } as React.CSSProperties

  return (
    <ModalOverlay onClose={busy ? () => {} : onClose}>
      <div className="wiki-cx" role="dialog" aria-modal="true" aria-labelledby="wiki-cx-title" style={kindStyle}>
        <header className="wiki-cx__head">
          <WikiAvatar entry={entry} size={44} />
          <div className="wiki-cx__titles">
            <h4 id="wiki-cx-title">Conexões</h4>
            <p>{entry.title || 'Esta entrada'}</p>
          </div>
          <button type="button" className="modal-close" onClick={onClose} disabled={busy} aria-label="Fechar">×</button>
        </header>

        <div className="wiki-cx__body">
          {/* ── O que já está ligado ── */}
          <section className="wiki-cx__current" aria-label="Conexões atuais">
            <h5 className="wiki-cx__label">Ligadas agora <span>{mine.length}</span></h5>
            {grouped.length === 0 ? (
              <div className="wiki-cx__none">
                <span aria-hidden="true">⌁</span>
                <p>Nenhuma conexão ainda.</p>
                <small>Escolha ao lado como se ligam e toque nas fotos de quem entra.</small>
              </div>
            ) : (
              grouped.map(({ group, items }) => (
                <div key={group} className="wiki-cx__group">
                  <span className="wiki-cx__groupname">{RELATION_GROUP_LABEL[group]}</span>
                  <ul>
                    {items.map(({ link, other, label }) => (
                      <li key={link.id} style={{ '--kind': kindInfo(other.kind).color } as React.CSSProperties}>
                        <WikiAvatar entry={other} size={40} />
                        <span className="wiki-cx__who">
                          <small>{label}</small>
                          <strong>{other.title}</strong>
                        </span>
                        <button
                          type="button" className="wiki-cx__remove" disabled={removing === link.id}
                          aria-label={`Remover a conexão com ${other.title}`} title="Remover" onClick={() => void disconnect(link.id)}
                        >×</button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </section>

          {/* ── Montar uma conexão nova ── */}
          <section className="wiki-cx__add" aria-label="Nova conexão">
            <h5 className="wiki-cx__label">Nova conexão</h5>

            <div className="wiki-cx__tabs" role="tablist" aria-label="Tipo de conexão">
              {GROUPS.map((g) => (
                <button
                  key={g} type="button" role="tab" aria-selected={tab === g}
                  className={`wiki-cx__tab${tab === g ? ' is-on' : ''}`} onClick={() => setTab(g)}
                >{RELATION_GROUP_LABEL[g]}</button>
              ))}
              <button type="button" role="tab" aria-selected={tab === 'outra'} className={`wiki-cx__tab${tab === 'outra' ? ' is-on' : ''}`} onClick={() => { setTab('outra'); chooseRelation('__custom') }}>Outra</button>
            </div>
            <div className="wiki-cx__rels" role="radiogroup" aria-label="Como se ligam">
              {tab === 'outra' ? (
                <input
                  className="wiki-input wiki-cx__custom" value={custom} maxLength={60} autoFocus
                  placeholder="Escreva como se ligam. Ex.: Devedor de" aria-label="Nome da conexão" onChange={(e) => { setCustom(e.target.value); setMessage(null) }}
                />
              ) : (
                WIKI_RELATIONS.filter((r) => r.group === tab).map((r) => (
                  <button
                    key={r.id} type="button" role="radio" aria-checked={relation === r.id}
                    className={`wiki-cx__rel${relation === r.id ? ' is-on' : ''}`} onClick={() => chooseRelation(r.id)}
                  >{r.label}</button>
                ))
              )}
            </div>

            <div className="wiki-cx__sentence" aria-live="polite">
              <WikiAvatar entry={entry} size={30} />
              <strong>{entry.title || 'Esta entrada'}</strong>
              <em>{relLabel || '…'}</em>
              {pickedEntries.length === 0 ? (
                <span className="wiki-cx__ghost">escolha quem, abaixo</span>
              ) : (
                <span className="wiki-cx__chosen">
                  {pickedEntries.slice(0, 4).map((e) => <WikiAvatar key={e.id} entry={e} size={30} />)}
                  <b>{pickedEntries.length <= 2 ? pickedEntries.map((e) => e.title).join(' e ') : `${pickedEntries.length} entradas`}</b>
                </span>
              )}
            </div>
            {inverse && inverse !== relLabel && pickedEntries.length > 0 && (
              <p className="wiki-cx__inverse">Do outro lado se lê: <b>{inverse}</b> {entry.title}.</p>
            )}

            <div className="wiki-cx__tools">
              <input
                type="search" className="wiki-input" value={query} placeholder="Procurar pelo nome…" aria-label="Procurar entrada"
                onChange={(e) => { setQuery(e.target.value); setLimit(PAGE) }}
              />
              {kindsPresent.length > 1 && (
                <div className="wiki-cx__kinds" role="group" aria-label="Filtrar por tipo">
                  {kindsPresent.map((k) => (
                    <button
                      key={k.id} type="button" aria-pressed={kindFilter === k.id}
                      className={`wiki-cx__kind${kindFilter === k.id ? ' is-on' : ''}`} style={{ '--kind': k.color } as React.CSSProperties}
                      onClick={() => { setKindFilter(kindFilter === k.id ? null : k.id); setLimit(PAGE) }}
                    ><span className="wiki-glyph" aria-hidden="true" />{k.plural}</button>
                  ))}
                </div>
              )}
            </div>

            <div className="wiki-cx__scroll">
            {entries.length <= 1 ? (
              <p className="wiki-cx__empty">Crie mais uma entrada para poder ligar.</p>
            ) : candidates.length === 0 ? (
              <p className="wiki-cx__empty">Ninguém com esse nome.</p>
            ) : (
              <>
                <ul className="wiki-cx__grid">
                  {shown.map((e) => {
                    const on = picked.includes(e.id)
                    const dup = taken.has(e.id)
                    const k = kindInfo(e.kind)
                    return (
                      <li key={e.id}>
                        <button
                          type="button" aria-pressed={on} disabled={dup}
                          className={`wiki-cx__pick${on ? ' is-on' : ''}${dup ? ' is-taken' : ''}`} style={{ '--kind': k.color } as React.CSSProperties}
                          title={dup ? 'Já ligadas desse jeito' : e.title} onClick={() => toggle(e.id)}
                        >
                          <WikiAvatar entry={e} size={88} className="wiki-cx__photo" />
                          {on && <span className="wiki-cx__check" aria-hidden="true">✓</span>}
                          {dup && <span className="wiki-cx__badge">Já ligadas</span>}
                          {!dup && !on && connectedAny.has(e.id) && <span className="wiki-cx__badge wiki-cx__badge--soft">Ligada</span>}
                          <span className="wiki-cx__name">{e.title}</span>
                          <small>{k.label}</small>
                        </button>
                      </li>
                    )
                  })}
                </ul>
                {candidates.length > shown.length && (
                  <button type="button" className="btn btn-ghost btn-sm wiki-cx__more" onClick={() => setLimit((n) => n + PAGE)}>
                    Mostrar mais ({candidates.length - shown.length})
                  </button>
                )}
              </>
            )}
            </div>
          </section>
        </div>

        <footer className="wiki-cx__foot">
          {message && <span className={message.tone === 'ok' ? 'wiki-cx__ok' : 'wiki-error'} role={message.tone === 'ok' ? 'status' : 'alert'}>{message.text}</span>}
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Fechar</button>
          <button type="button" className="btn btn-primary" onClick={() => void connect()} disabled={busy || picked.length === 0 || !relLabel}>
            {busy ? 'Conectando…' : picked.length > 1 ? `Conectar ${picked.length}` : 'Conectar'}
          </button>
        </footer>
      </div>
    </ModalOverlay>
  )
}
