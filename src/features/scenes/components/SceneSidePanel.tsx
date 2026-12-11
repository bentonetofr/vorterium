import { useMemo, useState } from 'react'
import { kindInfo, WIKI_KINDS, type WikiEntry, type WikiKind, type WikiLink } from '../../wiki/wikiPure'
import { WikiAvatar } from '../../wiki/components/WikiAvatar'
import { CARD_MIME, type CardDrop } from '../../board/boardCards'
import { filterWikiForScene, kindsPresent, statusLabel } from '../scenesPure'
import type { Scene } from '../scenesService'

// ────────────────────────────────────────────────────────
// Painel ao lado da cena: as entradas da Wiki e as outras cenas. Clicar põe o
// cartão no centro da tela da cena; arrastar põe onde for solto.
// ────────────────────────────────────────────────────────

interface Props {
  entries:    WikiEntry[]
  links:      WikiLink[]
  scenes:     Scene[]
  currentId:  string
  /** Põe cartões na cena (um ou vários, ao puxar os ligados). */
  onAdd:      (cards: CardDrop[]) => void
}

type Tab = 'wiki' | 'cenas'

/** Entradas ligadas a esta por qualquer conexão da Wiki (sem repetir). */
export function linkedEntries(entryId: string, entries: WikiEntry[], links: WikiLink[], max = 8): WikiEntry[] {
  const byId = new Map(entries.map((e) => [e.id, e]))
  const out: WikiEntry[] = []
  const seen = new Set<string>([entryId])
  for (const l of links) {
    const other = l.from_id === entryId ? l.to_id : l.to_id === entryId ? l.from_id : null
    const e = other ? byId.get(other) : undefined
    if (e && !seen.has(e.id)) { seen.add(e.id); out.push(e) }
    if (out.length >= max) break
  }
  return out
}

export function SceneSidePanel({ entries, links, scenes, currentId, onAdd }: Props) {
  const [tab, setTab] = useState<Tab>('wiki')
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState<WikiKind | 'todos'>('todos')
  const shown = useMemo(() => filterWikiForScene(entries, query, kind), [entries, query, kind])
  const kinds = useMemo(() => kindsPresent(entries), [entries])
  const otherScenes = scenes.filter((s) => s.id !== currentId)

  const wikiCard = (e: WikiEntry): CardDrop => ({ kind: 'wiki', data: { wikiId: e.id } })
  const sceneCard = (s: Scene): CardDrop => ({ kind: 'cena', data: { sceneId: s.id } })

  const drag = (card: CardDrop) => (ev: React.DragEvent) => {
    ev.dataTransfer.setData(CARD_MIME, JSON.stringify(card))
    ev.dataTransfer.effectAllowed = 'copy'
  }

  return (
    <aside className="scene-side" aria-label="Wiki e cenas">
      <div className="scene-side__tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'wiki'} className={tab === 'wiki' ? 'is-on' : ''} onClick={() => setTab('wiki')}>Wiki</button>
        <button type="button" role="tab" aria-selected={tab === 'cenas'} className={tab === 'cenas' ? 'is-on' : ''} onClick={() => setTab('cenas')}>Cenas</button>
      </div>

      {tab === 'wiki' ? (
        <>
          <input
            className="scene-side__search"
            type="search"
            placeholder="Buscar na Wiki"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="scene-side__kinds">
            <button type="button" className={kind === 'todos' ? 'is-on' : ''} onClick={() => setKind('todos')}>Tudo</button>
            {kinds.map((k) => (
              <button key={k} type="button" className={kind === k ? 'is-on' : ''} onClick={() => setKind(k)}>{WIKI_KINDS.find((i) => i.id === k)?.plural}</button>
            ))}
          </div>
          <ul className="scene-side__list">
            {shown.map((e) => {
              const k = kindInfo(e.kind)
              const near = linkedEntries(e.id, entries, links)
              return (
                <li key={e.id} className="scene-side__row" style={{ '--kind': k.color } as React.CSSProperties}>
                  <button type="button" className="scene-side__item" draggable onDragStart={drag(wikiCard(e))} onClick={() => onAdd([wikiCard(e)])} title="Clique pra pôr na cena, ou arraste">
                    <WikiAvatar entry={e} size={36} />
                    <span className="scene-side__text">
                      <strong>{e.title}</strong>
                      <small>{k.label}</small>
                    </span>
                  </button>
                  {near.length > 0 && (
                    <button type="button" className="scene-side__more" onClick={() => onAdd([wikiCard(e), ...near.map(wikiCard)])} title={`Pôr junto: ${near.map((n) => n.title).join(', ')}`}>
                      + {near.length} ligados
                    </button>
                  )}
                </li>
              )
            })}
            {shown.length === 0 && <li className="scene-side__empty">{entries.length === 0 ? 'A Wiki desta campanha ainda está vazia.' : 'Nada encontrado.'}</li>}
          </ul>
        </>
      ) : (
        <ul className="scene-side__list">
          {otherScenes.map((s) => (
            <li key={s.id} className="scene-side__row">
              <button type="button" className="scene-side__item" draggable onDragStart={drag(sceneCard(s))} onClick={() => onAdd([sceneCard(s)])} title="Cartão que leva a esta cena">
                <span className="scene-side__scene" aria-hidden="true">▤</span>
                <span className="scene-side__text">
                  <strong>{s.title}</strong>
                  <small>{statusLabel(s.status)}</small>
                </span>
              </button>
            </li>
          ))}
          {otherScenes.length === 0 && <li className="scene-side__empty">Crie outras cenas pra ligar os caminhos entre elas.</li>}
        </ul>
      )}
    </aside>
  )
}
