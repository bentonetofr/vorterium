import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatShort, categoryInfo, eventStart } from '../../chronicle/chroniclePure'
import { kindInfo, type WikiEntry, type RelationGroup } from '../../wiki/wikiPure'
import { WikiAvatar } from '../../wiki/components/WikiAvatar'
import { castTensions, entryProfile, isDeadAt, newCast, type CastMember } from '../scenesModel'
import { EntryPicker } from './EntryPicker'
import type { SceneWorld, SectionProps } from './sceneTypes'

// ────────────────────────────────────────────────────────
// Elenco: quem está na cena. Cada pessoa ganha uma ficha viva montada sozinha
// (foto, família, aliados, inimigos, onde está, se morreu, eventos na Cronos);
// o mestre só escreve o que ela quer, esconde e faz sob pressão. Ao lado, o
// mapa das tensões entre as pessoas da cena.
// ────────────────────────────────────────────────────────

// Cores por token (seguem o tema): vão em style, porque atributo de SVG não lê var().
const GROUP_COLOR: Record<RelationGroup, string> = { familia: 'var(--accent-bright)', alianca: 'var(--success)', conflito: 'var(--danger)', geral: 'var(--text-muted)' }
const GROUP_LABEL: Record<RelationGroup, string> = { familia: 'Família', alianca: 'Aliança', conflito: 'Conflito', geral: 'Geral' }

function Names({ ids, byId, label }: { ids: string[]; byId: Map<string, WikiEntry>; label: string }) {
  if (ids.length === 0) return null
  const shown = ids.slice(0, 5).map((i) => byId.get(i)?.title).filter(Boolean)
  return <p className="cast-card__line"><span>{label}</span> {shown.join(', ')}{ids.length > 5 ? ` e mais ${ids.length - 5}` : ''}</p>
}

function CastCard({ member, entry, world, sceneDate, onChange, onRemove, onOpen }: {
  member: CastMember
  entry: WikiEntry | undefined
  world: SceneWorld
  sceneDate: SectionProps['content']['stage']['date']
  onChange: (patch: Partial<CastMember>) => void
  onRemove: () => void
  onOpen: () => void
}) {
  const byId = useMemo(() => new Map(world.entries.map((e) => [e.id, e])), [world.entries])
  if (!entry) {
    return (
      <article className="cast-card cast-card--gone">
        <p>Esta pessoa foi removida da Wiki.</p>
        <button type="button" className="scene-link scene-link--danger" onClick={onRemove}>Tirar do elenco</button>
      </article>
    )
  }
  const k = kindInfo(entry.kind)
  const p = entryProfile(entry, world.entries, world.links, world.events)
  const dead = isDeadAt(entry, world.events, sceneDate, world.calendar.today)
  const place = p.place ? byId.get(p.place) : undefined
  return (
    <article className={`cast-card${dead ? ' cast-card--dead' : ''}`} style={{ '--kind': k.color } as React.CSSProperties}>
      <header className="cast-card__head">
        <WikiAvatar entry={entry} size={64} />
        <div className="cast-card__id">
          <strong>{entry.title}</strong>
          <span className="cast-card__kind">{k.label}{dead && p.deathYear !== null ? ` · morreu em ${p.deathYear}` : ''}</span>
          {place && <span className="cast-card__kind">Em {place.title}</span>}
        </div>
        <div className="cast-card__tools">
          <button type="button" className="scene-link" onClick={onOpen}>Abrir na Wiki</button>
          <button type="button" className="scene-link scene-link--danger" onClick={onRemove}>Tirar</button>
        </div>
      </header>
      {entry.summary && <p className="cast-card__summary">{entry.summary}</p>}
      <div className="cast-card__facts">
        <Names ids={p.family} byId={byId} label="Família:" />
        <Names ids={p.allies} byId={byId} label="Aliados:" />
        <Names ids={p.enemies} byId={byId} label="Inimigos:" />
        {p.events.slice(0, 3).map((ev) => (
          <p key={ev.id} className="cast-card__line" style={{ '--kind': categoryInfo(ev.category).color } as React.CSSProperties}>
            <span>{formatShort(world.calendar, eventStart(ev))}</span> {ev.title}
          </p>
        ))}
      </div>
      <div className="cast-card__notes">
        <label><span>Quer</span><textarea rows={2} maxLength={280} value={member.wants} placeholder="O que busca nesta cena" onChange={(e) => onChange({ wants: e.target.value })} /></label>
        <label><span>Esconde</span><textarea rows={2} maxLength={280} value={member.hides} placeholder="O que não quer que saibam" onChange={(e) => onChange({ hides: e.target.value })} /></label>
        <label><span>Sob pressão</span><textarea rows={2} maxLength={280} value={member.pressed} placeholder="O que faz se for pressionado" onChange={(e) => onChange({ pressed: e.target.value })} /></label>
      </div>
    </article>
  )
}

function TensionMap({ cast, world }: { cast: CastMember[]; world: SceneWorld }) {
  const tensions = useMemo(() => castTensions(cast, world.links), [cast, world.links])
  const byId = useMemo(() => new Map(world.entries.map((e) => [e.id, e])), [world.entries])
  const people = cast.map((c) => byId.get(c.entryId)).filter((e): e is WikiEntry => !!e)
  if (people.length < 2) return null
  const W = 360, H = 300, R = Math.min(W, H) / 2 - 56
  const pos = new Map(people.map((e, i) => {
    const a = (i / people.length) * Math.PI * 2 - Math.PI / 2
    return [e.id, { x: W / 2 + R * Math.cos(a), y: H / 2 + R * Math.sin(a) }]
  }))
  const used = [...new Set(tensions.map((t) => t.group))]
  return (
    <aside className="tension-map" aria-label="Tensões do elenco">
      <h5>Tensões do elenco</h5>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Mapa das ligações entre as pessoas da cena">
        {tensions.map((t) => {
          const a = pos.get(t.a), b = pos.get(t.b)
          if (!a || !b) return null
          return <line key={`${t.a}${t.b}${t.group}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} style={{ stroke: GROUP_COLOR[t.group] }} strokeWidth={2.4} strokeDasharray={t.group === 'conflito' ? '6 4' : undefined} opacity={0.85} />
        })}
        {people.map((e) => {
          const q = pos.get(e.id)!
          const name = e.title.length > 14 ? `${e.title.slice(0, 13)}…` : e.title
          return (
            <g key={e.id}>
              <circle cx={q.x} cy={q.y} r={16} style={{ fill: `rgb(${kindInfo(e.kind).color})` }} opacity={0.9} />
              <text x={q.x} y={q.y + 5} textAnchor="middle" fontSize="14" fontWeight="700" style={{ fill: 'var(--bg-base)' }}>{(e.title.trim()[0] ?? '?').toUpperCase()}</text>
              <text x={q.x} y={q.y + 34} textAnchor="middle" fontSize="12" fill="currentColor">{name}</text>
            </g>
          )
        })}
      </svg>
      {used.length === 0
        ? <p className="scene-hint">As pessoas da cena ainda não têm ligação de família, aliança ou conflito na Wiki.</p>
        : <ul className="tension-map__legend">{used.map((g) => <li key={g}><i style={{ background: GROUP_COLOR[g] }} />{GROUP_LABEL[g]}</li>)}</ul>}
    </aside>
  )
}

export function CastSection({ campaignId, content, change, world }: SectionProps) {
  const navigate = useNavigate()
  const [picking, setPicking] = useState(false)
  const byId = useMemo(() => new Map(world.entries.map((e) => [e.id, e])), [world.entries])
  const exclude = useMemo(() => new Set(content.cast.map((c) => c.entryId)), [content.cast])

  const patch = (id: string, p: Partial<CastMember>) => change((c) => ({ ...c, cast: c.cast.map((m) => m.id === id ? { ...m, ...p } : m) }))
  const remove = (id: string) => change((c) => ({
    ...c,
    cast: c.cast.filter((m) => m.id !== id),
    // quem saiu do elenco também sai de "quem sabe" dos segredos
    secrets: c.secrets.map((s) => ({ ...s, knownBy: s.knownBy.filter((k) => c.cast.find((m) => m.id === id)?.entryId !== k) })),
  }))

  return (
    <div className="scene-section">
      <h4 className="scene-section__title">Elenco <small>quem está na cena</small></h4>
      <div className="scene-toolbar">
        <button type="button" className="btn btn-ghost" onClick={() => setPicking(true)}>Adicionar pessoa da Wiki</button>
        {picking && (
          <EntryPicker
            title="Quem entra na cena"
            entries={world.entries}
            exclude={exclude}
            onPick={(e) => { change((c) => ({ ...c, cast: [...c.cast, newCast(e.id)] })); setPicking(false) }}
            onClose={() => setPicking(false)}
          />
        )}
      </div>
      {content.cast.length === 0 ? (
        <p className="scene-empty">Ninguém no elenco ainda. Adicione personagens, criaturas e organizações da Wiki: cada um traz a ficha pronta.</p>
      ) : (
        <div className="cast-layout">
          <div className="cast-list">
            {content.cast.map((m) => (
              <CastCard
                key={m.id} member={m} entry={byId.get(m.entryId)} world={world} sceneDate={content.stage.date}
                onChange={(p) => patch(m.id, p)} onRemove={() => remove(m.id)} onOpen={() => navigate(`/campanhas/${campaignId}/wiki?e=${m.entryId}`)}
              />
            ))}
          </div>
          <TensionMap cast={content.cast} world={world} />
        </div>
      )}
    </div>
  )
}
