import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatDate } from '../../chronicle/chroniclePure'
import { kindInfo } from '../../wiki/wikiPure'
import { WikiAvatar } from '../../wiki/components/WikiAvatar'
import { relationInfo } from '../../wiki/wikiPure'
import { newCast } from '../scenesModel'
import { EntryPicker } from './EntryPicker'
import type { SectionProps } from './sceneTypes'

// ────────────────────────────────────────────────────────
// Palco: onde e quando a cena acontece. O local vem da Wiki (com foto e
// resumo), a data é do calendário do mundo, e quem está ligado ao local
// aparece sugerido pro elenco.
// ────────────────────────────────────────────────────────

export function StageSection({ campaignId, content, change, world }: SectionProps) {
  const navigate = useNavigate()
  const [picking, setPicking] = useState(false)
  const { stage } = content
  const place = stage.placeId ? world.entries.find((e) => e.id === stage.placeId) : undefined
  const cal = world.calendar
  const months = cal.months

  const set = (patch: Partial<typeof stage>) => change((c) => ({ ...c, stage: { ...c.stage, ...patch } }))
  const date = stage.date

  // Quem a Wiki diz que mora ou está no local e ainda não está no elenco.
  const inCast = new Set(content.cast.map((m) => m.entryId))
  const nearby = place
    ? world.links
        .filter((l) => relationInfo(l.relation).id === 'localizado' && l.to_id === place.id && !inCast.has(l.from_id))
        .map((l) => world.entries.find((e) => e.id === l.from_id))
        .filter((e): e is NonNullable<typeof e> => !!e && e.kind !== 'local')
    : []

  return (
    <div className="scene-section">
      <h4 className="scene-section__title">Palco <small>onde e quando</small></h4>

      <div className="scene-field">
        <span className="scene-field__label">Local</span>
        {place ? (
          <div className="scene-place" style={{ '--kind': kindInfo(place.kind).color } as React.CSSProperties}>
            <WikiAvatar entry={place} size={64} />
            <div className="scene-place__text">
              <strong>{place.title}</strong>
              {place.summary && <p>{place.summary}</p>}
              <div className="scene-place__actions">
                <button type="button" className="scene-link" onClick={() => navigate(`/campanhas/${campaignId}/wiki?e=${place.id}`)}>Abrir na Wiki</button>
                <button type="button" className="scene-link" onClick={() => setPicking(true)}>Trocar</button>
                <button type="button" className="scene-link scene-link--danger" onClick={() => set({ placeId: null })}>Tirar</button>
              </div>
            </div>
          </div>
        ) : stage.placeId ? (
          <p className="scene-hint">O local foi removido da Wiki. <button type="button" className="scene-link" onClick={() => setPicking(true)}>Escolher outro</button></p>
        ) : (
          <button type="button" className="btn btn-ghost" onClick={() => setPicking(true)}>Escolher o local na Wiki</button>
        )}
        {picking && (
          <EntryPicker
            title="Local da cena"
            entries={world.entries}
            kinds={['local']}
            onPick={(e) => { set({ placeId: e.id }); setPicking(false) }}
            onClose={() => setPicking(false)}
          />
        )}
      </div>

      {nearby.length > 0 && (
        <div className="scene-field">
          <span className="scene-field__label">Ligados a este local (a Wiki diz que estão lá)</span>
          <div className="scene-chips">
            {nearby.map((e) => (
              <button key={e.id} type="button" className="scene-chip scene-chip--add" onClick={() => change((c) => ({ ...c, cast: [...c.cast, newCast(e.id)] }))}>
                + {e.title}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="scene-field">
        <span className="scene-field__label">Quando</span>
        <div className="scene-date">
          <input type="number" placeholder="Ano" aria-label="Ano" value={date?.year ?? ''} onChange={(e) => {
            const y = e.target.value === '' ? null : Math.round(Number(e.target.value))
            set({ date: y === null || !Number.isFinite(y) ? null : { year: y, month: date?.month ?? 1, day: date?.day ?? 1 } })
          }} />
          <select aria-label="Mês" value={date?.month ?? 1} disabled={!date} onChange={(e) => date && set({ date: { ...date, month: Number(e.target.value) } })}>
            {months.map((m, i) => <option key={i} value={i + 1}>{m.name || `Mês ${i + 1}`}</option>)}
          </select>
          <input type="number" min={1} max={months[(date?.month ?? 1) - 1]?.days ?? 31} aria-label="Dia" disabled={!date} value={date?.day ?? ''} onChange={(e) => date && set({ date: { ...date, day: Math.max(1, Math.round(Number(e.target.value)) || 1) } })} />
          <button type="button" className="scene-link" onClick={() => set({ date: { ...cal.today } })}>Hoje do mundo</button>
          {date && <button type="button" className="scene-link scene-link--danger" onClick={() => set({ date: null })}>Sem data</button>}
        </div>
        {date && <p className="scene-hint">{formatDate(cal, date)}</p>}
      </div>

      <label className="scene-field">
        <span className="scene-field__label">Clima da cena</span>
        <input type="text" maxLength={280} placeholder="Tenso, festivo, silêncio de velório…" value={stage.mood} onChange={(e) => set({ mood: e.target.value })} />
      </label>

      <label className="scene-field">
        <span className="scene-field__label">O que os jogadores veem ao chegar</span>
        <textarea rows={5} maxLength={2000} placeholder="A descrição de entrada: o que se vê, ouve e cheira." value={stage.intro} onChange={(e) => set({ intro: e.target.value })} />
      </label>
    </div>
  )
}
