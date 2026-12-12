import { addPathTo, countPaths, isDeadEnd, mapPath, MAX_PATH_DEPTH, type PathNode } from '../scenesModel'
import type { Scene } from '../scenesService'
import type { SectionProps } from './sceneTypes'

// ────────────────────────────────────────────────────────
// Caminhos: a árvore de decisão da cena. "Se os jogadores [fizerem isso] →
// [acontece isso]", podendo levar a outra cena e ter caminhos dentro.
// ────────────────────────────────────────────────────────

interface NodeProps {
  node: PathNode
  depth: number
  scenes: Scene[]
  onChange: (id: string, fn: (p: PathNode) => PathNode | null) => void
  onAdd: (parent: string) => void
}

function PathCard({ node, depth, scenes, onChange, onAdd }: NodeProps) {
  const dead = isDeadEnd(node)
  const dest = node.nextSceneId ? scenes.find((s) => s.id === node.nextSceneId) : undefined
  return (
    <li className={`path-node${dead ? ' path-node--dead' : ''}${node.status === 'aconteceu' ? ' path-node--done' : ''}`}>
      <div className="path-node__card">
        <label className="path-node__row">
          <span>Se</span>
          <input type="text" maxLength={280} placeholder="os jogadores fizerem…" value={node.condition} onChange={(e) => onChange(node.id, (p) => ({ ...p, condition: e.target.value }))} />
        </label>
        <label className="path-node__row path-node__row--top">
          <span>Então</span>
          <textarea rows={2} maxLength={2000} placeholder="acontece…" value={node.outcome} onChange={(e) => onChange(node.id, (p) => ({ ...p, outcome: e.target.value }))} />
        </label>
        <div className="path-node__foot">
          <label className="path-node__dest">
            <span>Leva à cena</span>
            <select value={node.nextSceneId ?? ''} onChange={(e) => onChange(node.id, (p) => ({ ...p, nextSceneId: e.target.value || null }))}>
              <option value="">Nenhuma</option>
              {node.nextSceneId && !dest && <option value={node.nextSceneId}>Cena removida</option>}
              {scenes.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
          </label>
          {node.status === 'aconteceu' && <span className="path-node__badge">Aconteceu</span>}
          {node.effects.length > 0 && <span className="path-node__meta">{node.effects.length} efeito{node.effects.length === 1 ? '' : 's'}</span>}
          {dead && <span className="path-node__warn">Sem saída: ligue a uma cena ou dê um efeito</span>}
          <span className="path-node__spacer" />
          {depth < MAX_PATH_DEPTH && <button type="button" className="scene-link" onClick={() => onAdd(node.id)}>+ Caminho dentro</button>}
          <button type="button" className="scene-link scene-link--danger" onClick={() => onChange(node.id, () => null)}>Tirar</button>
        </div>
      </div>
      {node.children.length > 0 && (
        <ul className="path-tree">
          {node.children.map((c) => <PathCard key={c.id} node={c} depth={depth + 1} scenes={scenes} onChange={onChange} onAdd={onAdd} />)}
        </ul>
      )}
    </li>
  )
}

export function PathsSection({ content, change, scenes, sceneId }: SectionProps) {
  const others = scenes.filter((s) => s.id !== sceneId)
  const onChange = (id: string, fn: (p: PathNode) => PathNode | null) => change((c) => ({ ...c, paths: mapPath(c.paths, id, fn) }))
  const onAdd = (parent: string | null) => change((c) => ({ ...c, paths: addPathTo(c.paths, parent) }))
  return (
    <div className="scene-section">
      <h4 className="scene-section__title">Caminhos <small>se… então…</small></h4>
      {content.paths.length === 0
        ? <p className="scene-empty">Nenhum caminho ainda. O que pode acontecer conforme o que os jogadores fizerem?</p>
        : <ul className="path-tree path-tree--root">{content.paths.map((p) => <PathCard key={p.id} node={p} depth={1} scenes={others} onChange={onChange} onAdd={onAdd} />)}</ul>}
      <button type="button" className="btn btn-ghost" onClick={() => onAdd(null)}>Adicionar caminho</button>
      <p className="scene-hint">{countPaths(content.paths)} caminho{countPaths(content.paths) === 1 ? '' : 's'} nesta cena. Os efeitos de cada um (morte, relações, eventos…) ficam em Consequências.</p>
    </div>
  )
}
