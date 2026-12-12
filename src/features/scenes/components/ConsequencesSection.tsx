import { useState } from 'react'
import { confirmDialog, alertDialog } from '../../../shared/components/dialogs'
import { WIKI_RELATIONS } from '../../wiki/wikiPure'
import { describeEffect, effectReady, flattenPaths, mapPath, newEffect, type Effect, type PathNode } from '../scenesModel'
import { applyEffects, undoRecords } from '../scenesApply'
import { EntryField } from './EntryPicker'
import type { SceneWorld, SectionProps } from './sceneTypes'

// ────────────────────────────────────────────────────────
// Consequências: o que cada caminho muda no mundo. Quando o caminho acontece na
// mesa, "Aconteceu" mostra a lista do que vai mudar, pede confirmação e aplica
// tudo (Cronos, Wiki, calendário). "Desfazer" volta o que foi feito.
// ────────────────────────────────────────────────────────

const TYPES: { id: Effect['type']; label: string }[] = [
  { id: 'morte', label: 'Alguém morre' },
  { id: 'relacao', label: 'Mudar uma relação' },
  { id: 'evento', label: 'Criar evento na Cronos' },
  { id: 'revelar', label: 'Revelar aos jogadores' },
  { id: 'avancar', label: 'Avançar o calendário' },
]

function EffectEditor({ effect, world, onChange, onRemove, locked }: { effect: Effect; world: SceneWorld; onChange: (e: Effect) => void; onRemove: () => void; locked: boolean }) {
  const label = TYPES.find((t) => t.id === effect.type)?.label
  return (
    <li className={`effect${effectReady(effect) ? '' : ' effect--draft'}`}>
      <span className="effect__type">{label}</span>
      <div className="effect__fields">
        {effect.type === 'morte' && <EntryField entries={world.entries} value={effect.entryId} onChange={(entryId) => onChange({ ...effect, entryId })} placeholder="Quem morre?" />}
        {effect.type === 'relacao' && (
          <>
            <select value={effect.op} disabled={locked} onChange={(e) => onChange({ ...effect, op: e.target.value as 'criar' | 'remover' })}>
              <option value="criar">Criar</option><option value="remover">Remover</option>
            </select>
            <EntryField entries={world.entries} value={effect.fromId} onChange={(fromId) => onChange({ ...effect, fromId })} placeholder="Quem…" />
            <select value={effect.relation} disabled={locked} onChange={(e) => onChange({ ...effect, relation: e.target.value })}>
              {WIKI_RELATIONS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
            </select>
            <EntryField entries={world.entries} value={effect.toId} onChange={(toId) => onChange({ ...effect, toId })} placeholder="…de quem?" />
          </>
        )}
        {effect.type === 'evento' && (
          <>
            <input type="text" maxLength={120} placeholder="Nome do evento" value={effect.title} disabled={locked} onChange={(e) => onChange({ ...effect, title: e.target.value })} />
            <input type="text" maxLength={280} placeholder="Resumo (opcional)" value={effect.summary} disabled={locked} onChange={(e) => onChange({ ...effect, summary: e.target.value })} />
          </>
        )}
        {effect.type === 'revelar' && (
          <>
            <select value={effect.target} disabled={locked} onChange={(e) => onChange({ ...effect, target: e.target.value as 'wiki' | 'evento', refId: '' })}>
              <option value="wiki">Entrada da Wiki</option><option value="evento">Evento da Cronos</option>
            </select>
            {effect.target === 'wiki'
              ? <EntryField entries={world.entries.filter((e) => !e.published)} value={effect.refId} onChange={(refId) => onChange({ ...effect, refId })} placeholder="Qual entrada escondida?" />
              : (
                <select value={effect.refId} disabled={locked} onChange={(e) => onChange({ ...effect, refId: e.target.value })}>
                  <option value="">Qual evento escondido?</option>
                  {world.events.filter((ev) => !ev.published).map((ev) => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
                </select>
              )}
          </>
        )}
        {effect.type === 'avancar' && (
          <label className="effect__days"><input type="number" min={1} max={36500} value={effect.days} disabled={locked} onChange={(e) => onChange({ ...effect, days: Math.max(1, Math.round(Number(e.target.value)) || 1) })} /> dia(s)</label>
        )}
      </div>
      {!locked && <button type="button" className="scene-link scene-link--danger" onClick={onRemove}>Tirar</button>}
    </li>
  )
}

function PathEffects({ node, depth, world, onUpdate, campaignId, reloadWorld }: {
  node: PathNode; depth: number; world: SceneWorld; onUpdate: (fn: (p: PathNode) => PathNode) => void; campaignId: string; reloadWorld: () => Promise<void>
}) {
  const [busy, setBusy] = useState(false)
  const done = node.status === 'aconteceu'
  const ready = node.effects.length > 0 && node.effects.every(effectReady)

  async function apply() {
    const lines = node.effects.map((e) => `• ${describeEffect(e, world.entries)}`).join('\n')
    const ok = await confirmDialog({
      title: 'Aplicar no mundo?',
      message: `${lines}\n\nIsso muda a Wiki, a Cronos ou o calendário de verdade. Dá para desfazer depois. O que nasce fica escondido dos jogadores (menos o que você mandou revelar).`,
      confirmLabel: 'Aplicar',
    })
    if (!ok) return
    setBusy(true)
    const { records, error } = await applyEffects(campaignId, node.effects, world)
    if (!error) {
      onUpdate((p) => ({ ...p, applied: [...p.applied, ...records], status: 'aconteceu' }))
      await reloadWorld()
      setBusy(false)
      return
    }
    // Parou no meio: desfaz o que já tinha sido feito, pra "Aconteceu" poder ser tentado de novo sem repetir nada.
    const leftover = records.length > 0 ? await undoRecords(campaignId, records) : []
    await reloadWorld()
    setBusy(false)
    if (leftover.length > 0) {
      onUpdate((p) => ({ ...p, applied: [...p.applied, ...records] }))
      await alertDialog({ title: 'Parou no meio', message: `${error}\n\nParte do que já tinha sido feito não pôde ser desfeita sozinha. Use "Desfazer" neste caminho para limpar.` })
    } else {
      await alertDialog({ title: 'Não foi aplicado', message: `${error}\n\nNada mudou no mundo.` })
    }
  }

  async function undo() {
    const ok = await confirmDialog({ title: 'Desfazer?', message: 'Apaga o que este caminho criou e restaura o que ele mudou no mundo.', confirmLabel: 'Desfazer', tone: 'danger' })
    if (!ok) return
    setBusy(true)
    const failed = await undoRecords(campaignId, node.applied)
    onUpdate((p) => ({ ...p, applied: [], status: 'pendente' }))
    await reloadWorld()
    setBusy(false)
    if (failed.length) await alertDialog({ title: 'Nem tudo foi desfeito', message: failed.join('\n') })
  }

  return (
    <li className={`conseq${done ? ' conseq--done' : ''}`} style={{ marginLeft: (depth - 1) * 16 }}>
      <div className="conseq__head">
        <strong>{node.condition.trim() || 'Caminho sem nome'}</strong>
        {done && <span className="path-node__badge">Aconteceu</span>}
      </div>
      {node.outcome.trim() && <p className="conseq__outcome">{node.outcome}</p>}
      <ul className="effects">
        {node.effects.map((e) => (
          <EffectEditor key={e.id} effect={e} world={world} locked={done}
            onChange={(n) => onUpdate((p) => ({ ...p, effects: p.effects.map((x) => x.id === e.id ? n : x) }))}
            onRemove={() => onUpdate((p) => ({ ...p, effects: p.effects.filter((x) => x.id !== e.id) }))} />
        ))}
      </ul>
      <div className="conseq__foot">
        {!done && (
          <select className="conseq__add" value="" aria-label="Adicionar efeito" onChange={(e) => { if (e.target.value) onUpdate((p) => ({ ...p, effects: [...p.effects, newEffect(e.target.value as Effect['type'])] })) }}>
            <option value="">+ Efeito…</option>
            {TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        )}
        <span className="path-node__spacer" />
        {!done && <button type="button" className="btn btn-primary" disabled={busy || !ready} onClick={() => void apply()} title={ready ? '' : 'Preencha todos os efeitos'}>{busy ? 'Aplicando…' : 'Aconteceu'}</button>}
        {(done || node.applied.length > 0) && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void undo()}>{busy ? 'Desfazendo…' : 'Desfazer'}</button>}
      </div>
    </li>
  )
}

export function ConsequencesSection({ campaignId, content, change, world, reloadWorld }: SectionProps) {
  const rows = flattenPaths(content.paths)
  return (
    <div className="scene-section">
      <h4 className="scene-section__title">Consequências <small>o que cada caminho muda no mundo</small></h4>
      {rows.length === 0 ? <p className="scene-empty">Crie caminhos primeiro. Cada um pode ter efeitos prontos pra aplicar quando acontecer.</p> : (
        <ul className="conseq-list">
          {rows.map(({ path, depth }) => (
            <PathEffects key={path.id} node={path} depth={depth} world={world} campaignId={campaignId} reloadWorld={reloadWorld}
              onUpdate={(fn) => change((c) => ({ ...c, paths: mapPath(c.paths, path.id, (p) => fn(p)) }))} />
          ))}
        </ul>
      )}
    </div>
  )
}
