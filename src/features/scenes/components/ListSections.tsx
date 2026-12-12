import { newId } from '../../board/boardGeometry'
import { STAKE_KINDS, type Secret, type Stake, type StakeKind } from '../scenesModel'
import type { SectionProps } from './sceneTypes'

// ────────────────────────────────────────────────────────
// Em jogo, Segredos e pistas e Anotações: listas simples de campos.
// ────────────────────────────────────────────────────────

export function StakesSection({ content, change }: SectionProps) {
  const patch = (id: string, p: Partial<Stake>) => change((c) => ({ ...c, stakes: c.stakes.map((s) => s.id === id ? { ...s, ...p } : s) }))
  return (
    <div className="scene-section">
      <h4 className="scene-section__title">Em jogo <small>o que se ganha, perde ou arrisca</small></h4>
      <ul className="scene-rows">
        {content.stakes.map((s) => (
          <li key={s.id} className={`scene-row scene-row--${s.kind}`}>
            <select aria-label="Tipo" value={s.kind} onChange={(e) => patch(s.id, { kind: e.target.value as StakeKind })}>
              {STAKE_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
            </select>
            <input type="text" maxLength={280} placeholder="Descreva" value={s.text} onChange={(e) => patch(s.id, { text: e.target.value })} />
            <button type="button" className="scene-link scene-link--danger" onClick={() => change((c) => ({ ...c, stakes: c.stakes.filter((x) => x.id !== s.id) }))}>Tirar</button>
          </li>
        ))}
      </ul>
      {content.stakes.length === 0 && <p className="scene-empty">Nada em jogo ainda. O que os jogadores podem ganhar, perder ou pôr em risco nesta cena?</p>}
      <button type="button" className="btn btn-ghost" onClick={() => change((c) => ({ ...c, stakes: [...c.stakes, { id: newId(), kind: 'ganha', text: '' }] }))}>Adicionar</button>
    </div>
  )
}

export function SecretsSection({ content, change, world }: SectionProps) {
  const byId = new Map(world.entries.map((e) => [e.id, e]))
  const patch = (id: string, p: Partial<Secret>) => change((c) => ({ ...c, secrets: c.secrets.map((s) => s.id === id ? { ...s, ...p } : s) }))
  return (
    <div className="scene-section">
      <h4 className="scene-section__title">Segredos e pistas <small>o que pode ser descoberto, por quem e como</small></h4>
      <ul className="scene-cards">
        {content.secrets.map((s) => (
          <li key={s.id} className="scene-card2">
            <textarea rows={2} maxLength={280} placeholder="O segredo ou a pista" value={s.text} onChange={(e) => patch(s.id, { text: e.target.value })} />
            <div className="scene-field">
              <span className="scene-field__label">Quem sabe (do elenco)</span>
              {content.cast.length === 0 ? <p className="scene-hint">Ponha gente no elenco pra marcar quem sabe.</p> : (
                <div className="scene-chips">
                  {content.cast.map((m) => {
                    const on = s.knownBy.includes(m.entryId)
                    return (
                      <button key={m.id} type="button" className={`scene-chip${on ? ' is-on' : ''}`} aria-pressed={on}
                        onClick={() => patch(s.id, { knownBy: on ? s.knownBy.filter((k) => k !== m.entryId) : [...s.knownBy, m.entryId] })}>
                        {byId.get(m.entryId)?.title ?? 'Entrada removida'}
                      </button>
                    )
                  })}
                  {s.knownBy.filter((k) => !content.cast.some((m) => m.entryId === k)).map((k) => (
                    <button key={k} type="button" className="scene-chip is-on scene-chip--out" onClick={() => patch(s.id, { knownBy: s.knownBy.filter((x) => x !== k) })} title="Fora do elenco: clique pra tirar">
                      {byId.get(k)?.title ?? 'Entrada removida'} ×
                    </button>
                  ))}
                </div>
              )}
            </div>
            <input type="text" maxLength={280} placeholder="Como os jogadores podem descobrir" value={s.how} onChange={(e) => patch(s.id, { how: e.target.value })} />
            <button type="button" className="scene-link scene-link--danger" onClick={() => change((c) => ({ ...c, secrets: c.secrets.filter((x) => x.id !== s.id) }))}>Tirar este segredo</button>
          </li>
        ))}
      </ul>
      {content.secrets.length === 0 && <p className="scene-empty">Nenhum segredo ainda.</p>}
      <button type="button" className="btn btn-ghost" onClick={() => change((c) => ({ ...c, secrets: [...c.secrets, { id: newId(), text: '', knownBy: [], how: '' }] }))}>Adicionar segredo</button>
    </div>
  )
}

export function NotesSection({ content, change }: SectionProps) {
  return (
    <div className="scene-section">
      <h4 className="scene-section__title">Anotações <small>o que não coube nos outros espaços</small></h4>
      <textarea className="scene-notes" rows={16} maxLength={20000} placeholder="Falas, ideias, lembretes… A Tela livre ao lado serve pra rascunhar com setas e post-its." value={content.notes} onChange={(e) => change((c) => ({ ...c, notes: e.target.value }))} />
    </div>
  )
}
