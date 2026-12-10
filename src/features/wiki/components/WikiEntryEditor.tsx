import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  RELATION_GROUP_LABEL, WIKI_BODY_MAX, WIKI_KINDS, WIKI_RELATIONS, WIKI_SUMMARY_MAX, WIKI_TITLE_MAX,
  autoSummary, cleanTag, kindInfo, normalize, otherEnd, relationLabelFor,
  type RelationGroup, type WikiEntry, type WikiFact, type WikiKind, type WikiLink,
} from '../wikiPure'
import { addWikiLink, getSecret, removeWikiCover, removeWikiLink, saveSecret, updateWikiEntry, uploadWikiCover } from '../wikiService'
import { WikiRichEditor } from './WikiRichEditor'

interface WikiEntryEditorProps {
  entry: WikiEntry
  entries: WikiEntry[]
  links: WikiLink[]
  tagSuggestions: string[]
  onSaved: (entry: WikiEntry, hasSecret: boolean) => void
  onCancel: () => void
  /** A entrada mudou fora do botão Salvar (ex.: capa enviada). */
  onEntryChanged: (entry: WikiEntry) => void
  onLinkAdded: (link: WikiLink) => void
  onLinkRemoved: (id: string) => void
}

export function WikiEntryEditor({ entry, entries, links, tagSuggestions, onSaved, onCancel, onEntryChanged, onLinkAdded, onLinkRemoved }: WikiEntryEditorProps) {
  const [kind, setKind] = useState<WikiKind>(entry.kind)
  const [title, setTitle] = useState(entry.title)
  const [summary, setSummary] = useState(entry.summary)
  const [body, setBody] = useState(entry.body)
  const [secret, setSecret] = useState('')
  const [secretLoaded, setSecretLoaded] = useState(false)
  const [facts, setFacts] = useState<WikiFact[]>(entry.facts)
  const [tags, setTags] = useState<string[]>(entry.tags)
  const [tagDraft, setTagDraft] = useState('')
  const [published, setPublished] = useState(entry.published)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const initialSecret = useRef('')

  useEffect(() => {
    let alive = true
    void getSecret(entry.id)
      .then((s) => { if (alive) { setSecret(s); initialSecret.current = s; setSecretLoaded(true) } })
      .catch(() => { if (alive) setSecretLoaded(true) })
    return () => { alive = false }
  }, [entry.id])

  const touch = <T,>(set: (v: T) => void) => (v: T) => { set(v); setDirty(true) }

  // O texto é do editor visual (WikiRichEditor); ele devolve HTML já limpo.
  const onBody = useCallback((html: string) => { setBody(html); setDirty(true) }, [])
  const onSecret = useCallback((html: string) => { setSecret(html); setDirty(true) }, [])

  // ── Fatos e tags ─────────────────────────────────────
  const suggestedFacts = kindInfo(kind).facts.filter((l) => !facts.some((f) => normalize(f.label) === normalize(l)))

  function addTag(raw: string) {
    const t = cleanTag(raw)
    if (!t || tags.some((x) => normalize(x) === normalize(t))) { setTagDraft(''); return }
    setTags((prev) => [...prev, t])
    setTagDraft('')
    setDirty(true)
  }

  const tagHints = tagSuggestions
    .filter((t) => !tags.some((x) => normalize(x) === normalize(t)) && (!tagDraft || normalize(t).includes(normalize(tagDraft))))
    .slice(0, 8)

  // ── Conexões (salvam na hora, sem esperar o botão Salvar) ──
  const [linkQuery, setLinkQuery] = useState('')
  const [linkTarget, setLinkTarget] = useState<WikiEntry | null>(null)
  const [relation, setRelation] = useState('relacionado')
  const [custom, setCustom] = useState('')
  const [linkError, setLinkError] = useState<string | null>(null)
  const [linking, setLinking] = useState(false)
  const byId = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries])
  const mine = links.filter((l) => l.from_id === entry.id || l.to_id === entry.id)

  const linkHits = useMemo(() => {
    const q = normalize(linkQuery)
    if (!q || linkTarget) return []
    return entries.filter((e) => e.id !== entry.id && normalize(e.title).includes(q)).slice(0, 6)
  }, [linkQuery, linkTarget, entries, entry.id])

  async function connect() {
    if (!linkTarget) return
    const rel = relation === '__custom' ? custom.trim() : relation
    if (!rel) { setLinkError('Escreva como as duas se ligam.'); return }
    setLinking(true)
    setLinkError(null)
    try {
      const link = await addWikiLink(entry.campaign_id, entry.id, linkTarget.id, rel)
      onLinkAdded(link)
      setLinkTarget(null); setLinkQuery(''); setCustom(''); setRelation('relacionado')
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : 'Não foi possível conectar.')
    } finally {
      setLinking(false)
    }
  }

  async function disconnect(id: string) {
    try {
      await removeWikiLink(id)
      onLinkRemoved(id)
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : 'Não foi possível remover.')
    }
  }

  // ── Capa (envia na hora, sem esperar o botão Salvar) ──
  const [coverBusy, setCoverBusy] = useState(false)
  const [coverError, setCoverError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  async function sendCover(file: File | undefined) {
    if (!file) return
    setCoverBusy(true); setCoverError(null)
    try { onEntryChanged(await uploadWikiCover(entry.campaign_id, entry.id, file)) } catch (err) {
      setCoverError(err instanceof Error ? err.message : 'Não foi possível enviar a imagem.')
    } finally { setCoverBusy(false) }
  }

  async function dropCover() {
    setCoverBusy(true); setCoverError(null)
    try { onEntryChanged(await removeWikiCover(entry.campaign_id, entry.id)) } catch (err) {
      setCoverError(err instanceof Error ? err.message : 'Não foi possível remover a imagem.')
    } finally { setCoverBusy(false) }
  }

  // ── Salvar ───────────────────────────────────────────
  async function save() {
    if (!title.trim()) { setError('A entrada precisa de um nome.'); return }
    if (body.length > WIKI_BODY_MAX || secret.length > WIKI_BODY_MAX) { setError('O texto ficou grande demais. Divida em mais de uma entrada.'); return }
    setSaving(true)
    setError(null)
    try {
      const updated = await updateWikiEntry(entry.id, {
        kind, title, summary: summary.trim() ? summary : '', body, tags, facts, published,
      })
      if (secretLoaded && secret !== initialSecret.current) await saveSecret(entry.campaign_id, entry.id, secret)
      onSaved(updated, secretLoaded ? !!secret.trim() : false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar.')
      setSaving(false)
    }
  }

  function cancel() {
    if (dirty && !window.confirm('Sair sem salvar? O que você mudou aqui vai ser perdido.')) return
    onCancel()
  }

  const relationGroups: RelationGroup[] = ['geral', 'alianca', 'conflito', 'familia']
  const style = { '--kind': kindInfo(kind).color } as React.CSSProperties

  return (
    <div className="wiki-editor" style={style}>
      <button type="button" className="wiki-back" onClick={cancel}><span aria-hidden="true">←</span> Voltar sem salvar</button>

      <div className="wiki-editor__grid">
        {/* ── Coluna do texto ── */}
        <div className="wiki-editor__main">
          <div className="wiki-editor__head">
            <input className="wiki-input wiki-input--title" aria-label="Nome da entrada" value={title} maxLength={WIKI_TITLE_MAX} placeholder="Nome" onChange={(e) => touch(setTitle)(e.target.value)} />
            <input
              className="wiki-input wiki-input--summary"
              aria-label="Resumo"
              value={summary}
              maxLength={WIKI_SUMMARY_MAX}
              placeholder={autoSummary(body, 60) || 'Um resumo de uma frase (aparece no cartão)'}
              onChange={(e) => touch(setSummary)(e.target.value)}
            />
          </div>

          <section className="wiki-editor__section wiki-editor__section--text">
            <h4 className="wiki-card__title">Texto</h4>
            <WikiRichEditor
              value={entry.body}
              entries={entries}
              excludeId={entry.id}
              onChange={onBody}
              ariaLabel="Texto da entrada"
              placeholder="Escreva à vontade. Digite @ para citar outra entrada e ela vira um atalho."
              minHeight={300}
            />
          </section>

          <section className="wiki-editor__section wiki-editor__section--secret">
            <h4 className="wiki-card__title"><span aria-hidden="true">⚿ </span>Segredos do mestre</h4>
            <p className="wiki-hint">O que só você sabe sobre isto (a verdade por trás, o plano do vilão). Os jogadores nunca recebem este campo, mesmo com a entrada visível.</p>
            {secretLoaded ? (
              <WikiRichEditor
                value={secret}
                entries={entries}
                excludeId={entry.id}
                onChange={onSecret}
                ariaLabel="Segredos do mestre"
                placeholder="Só você lê isto."
                minHeight={120}
                compact
              />
            ) : <p className="wiki-hint">Carregando…</p>}
          </section>

        </div>

        {/* ── Painel lateral ── */}
        <aside className="wiki-editor__panel">
          <section className="wiki-panelbox">
        <label className="wiki-switch">
          <input type="checkbox" checked={published} onChange={(e) => touch(setPublished)(e.target.checked)} />
          <span className="wiki-switch__track" aria-hidden="true"><span /></span>
          <span className="wiki-switch__text">
            <strong>{published ? 'Visível para os jogadores' : 'Escondida dos jogadores'}</strong>
            <small>{published ? 'Eles leem o texto, os fatos e as conexões (nunca os segredos).' : 'Só você vê. Bom para preparar com calma e liberar depois.'}</small>
          </span>
        </label>
          </section>

          <section className="wiki-panelbox">
            <h4 className="wiki-card__title">Imagem de capa</h4>
            <div
              className={`wiki-dropzone${dragging ? ' wiki-dropzone--over' : ''}${entry.cover_url ? ' wiki-dropzone--has' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); void sendCover(e.dataTransfer.files[0]) }}
            >
              {entry.cover_url ? (
                <>
                  <img src={entry.cover_url} alt="Capa atual" />
                  <div className="wiki-dropzone__bar">
                    <button type="button" className="btn btn-ghost btn-sm" disabled={coverBusy} onClick={() => fileInput.current?.click()}>Trocar</button>
                    <button type="button" className="btn btn-ghost btn-sm" disabled={coverBusy} onClick={() => void dropCover()}>Remover</button>
                  </div>
                </>
              ) : (
                <button type="button" className="wiki-dropzone__empty" disabled={coverBusy} onClick={() => fileInput.current?.click()}>
                  <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V5m0 0-4 4m4-4 4 4M5 19h14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  <span>{coverBusy ? 'Enviando…' : 'Clique ou arraste uma imagem'}</span>
                  <small>JPG, PNG, WebP ou GIF, até 8 MB</small>
                </button>
              )}
              {coverBusy && entry.cover_url && <div className="wiki-dropzone__busy">Enviando…</div>}
            </div>
            <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={(e) => { void sendCover(e.target.files?.[0]); e.target.value = '' }} />
            {coverError && <p className="wiki-error" role="alert">{coverError}</p>}
          </section>

          <section className="wiki-panelbox">
            <h4 className="wiki-card__title">Tipo</h4>
        <div className="wiki-kind-grid" role="radiogroup" aria-label="Tipo da entrada">
          {WIKI_KINDS.map((k) => (
            <button
              key={k.id}
              type="button"
              role="radio"
              aria-checked={kind === k.id}
              className={`wiki-kind-pick${kind === k.id ? ' wiki-kind-pick--on' : ''}`}
              style={{ '--kind': k.color } as React.CSSProperties}
              onClick={() => touch(setKind)(k.id)}
            >
              <span className="wiki-glyph" aria-hidden="true">{k.glyph}</span>
              {k.label}
            </button>
          ))}
        </div>
            <p className="wiki-hint">{kindInfo(kind).hint}</p>
          </section>

          <section className="wiki-panelbox">
        <h4 className="wiki-card__title">Tags</h4>
        <div className="wiki-tags wiki-tags--edit">
          {tags.map((t) => (
            <span key={t} className="wiki-tag">{t}<button type="button" aria-label={`Tirar a tag ${t}`} onClick={() => touch(setTags)(tags.filter((x) => x !== t))}>×</button></span>
          ))}
          <input
            className="wiki-tag-input"
            value={tagDraft}
            maxLength={30}
            placeholder={tags.length ? 'Outra tag…' : 'Escreva uma tag e aperte Enter'}
            onChange={(e) => setTagDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(tagDraft) } else if (e.key === 'Backspace' && !tagDraft && tags.length) touch(setTags)(tags.slice(0, -1)) }}
            onBlur={() => tagDraft && addTag(tagDraft)}
          />
        </div>
        {tagHints.length > 0 && (
          <div className="wiki-chips">
            {tagHints.map((t) => <button key={t} type="button" className="wiki-chip" onMouseDown={(e) => e.preventDefault()} onClick={() => addTag(t)}>+ {t}</button>)}
          </div>
        )}
          </section>

          <section className="wiki-panelbox">
        <h4 className="wiki-card__title">Fatos rápidos</h4>
        <p className="wiki-hint">Dados curtos que ficam ao lado do texto (clima, idade, líder…).</p>
        {facts.map((f, i) => (
          <div key={i} className="wiki-fact-row">
            <input className="wiki-input" aria-label="Nome do fato" value={f.label} maxLength={40} placeholder="Ex.: Clima"
              onChange={(e) => touch(setFacts)(facts.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
            <input className="wiki-input" aria-label="Valor do fato" value={f.value} maxLength={200} placeholder="Ex.: Frio e úmido"
              onChange={(e) => touch(setFacts)(facts.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} />
            <button type="button" className="wiki-x" aria-label="Remover este fato" onClick={() => touch(setFacts)(facts.filter((_, j) => j !== i))}>×</button>
          </div>
        ))}
        <div className="wiki-chips">
          {suggestedFacts.map((l) => (
            <button key={l} type="button" className="wiki-chip" onClick={() => touch(setFacts)([...facts, { label: l, value: '' }])}>+ {l}</button>
          ))}
          <button type="button" className="wiki-chip" onClick={() => touch(setFacts)([...facts, { label: '', value: '' }])}>+ Outro fato</button>
        </div>
          </section>

          <section className="wiki-panelbox">
        <h4 className="wiki-card__title">Conexões</h4>
        <p className="wiki-hint">Ligue esta entrada a outras (quem é aliado, onde fica, de quem é filho). Valem na hora, sem apertar Salvar.</p>
        {mine.length > 0 && (
          <ul className="wiki-conn-list">
            {mine.map((l) => {
              const other = byId.get(otherEnd(l, entry.id))
              if (!other) return null
              const k = kindInfo(other.kind)
              return (
                <li key={l.id} style={{ '--kind': k.color } as React.CSSProperties}>
                  <span className="wiki-glyph wiki-glyph--sm" aria-hidden="true">{k.glyph}</span>
                  <span className="wiki-conn-list__rel">{relationLabelFor(l, entry.id)}</span>
                  <strong>{other.title}</strong>
                  <button type="button" className="wiki-x" aria-label={`Remover a conexão com ${other.title}`} onClick={() => void disconnect(l.id)}>×</button>
                </li>
              )
            })}
          </ul>
        )}

        <div className="wiki-conn-add">
          <div className="wiki-conn-add__search">
            <input
              className="wiki-input"
              value={linkTarget ? linkTarget.title : linkQuery}
              placeholder={entries.length > 1 ? 'Procurar a outra entrada…' : 'Crie mais uma entrada para poder ligar'}
              disabled={entries.length <= 1}
              onChange={(e) => { setLinkTarget(null); setLinkQuery(e.target.value) }}
              aria-label="Outra entrada"
            />
            {linkHits.length > 0 && (
              <ul className="wiki-mention-list" role="listbox">
                {linkHits.map((e) => {
                  const k = kindInfo(e.kind)
                  return (
                    <li key={e.id} role="option">
                      <button type="button" style={{ '--kind': k.color } as React.CSSProperties} onClick={() => { setLinkTarget(e); setLinkQuery('') }}>
                        <span className="wiki-glyph wiki-glyph--sm" aria-hidden="true">{k.glyph}</span>{e.title}<small>{k.label}</small>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
          <select className="wiki-input" value={relation} onChange={(e) => setRelation(e.target.value)} aria-label="Tipo de conexão">
            {relationGroups.map((g) => (
              <optgroup key={g} label={RELATION_GROUP_LABEL[g]}>
                {WIKI_RELATIONS.filter((r) => r.group === g).map((r) => <option key={r.id} value={r.id}>{entry.title || 'Esta'} · {r.label}…</option>)}
              </optgroup>
            ))}
            <option value="__custom">Outra (escrever)…</option>
          </select>
          {relation === '__custom' && (
            <input className="wiki-input" value={custom} maxLength={60} placeholder="Ex.: Devedor de" onChange={(e) => setCustom(e.target.value)} aria-label="Nome da conexão" />
          )}
          <button type="button" className="btn btn-ghost btn-sm" disabled={!linkTarget || linking} onClick={() => void connect()}>
            {linking ? 'Conectando…' : 'Conectar'}
          </button>
        </div>
        {linkError && <p className="wiki-error" role="alert">{linkError}</p>}
          </section>
        </aside>
      </div>

      <div className="wiki-savebar">
        {error && <span className="wiki-error" role="alert">{error}</span>}
        {dirty && !error && <span className="wiki-savebar__dirty">Alterações não salvas</span>}
        <button type="button" className="btn btn-ghost" onClick={cancel} disabled={saving}>Cancelar</button>
        <button type="button" className="btn btn-primary" onClick={() => void save()} disabled={saving || !title.trim()}>
          {saving ? 'Salvando…' : 'Salvar'}
        </button>
      </div>
    </div>
  )
}
