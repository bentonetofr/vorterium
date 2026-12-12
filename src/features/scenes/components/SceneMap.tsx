import { useMemo } from 'react'
import { flattenPaths, isDeadEnd, layoutSceneMap, sceneEdges, unreachableScenes, type SceneRef } from '../scenesModel'
import { statusLabel } from '../scenesPure'
import type { Scene } from '../scenesService'

// ────────────────────────────────────────────────────────
// O mapa das cenas da campanha: cada cena é um cartão, cada caminho que leva a
// outra cena é uma seta com a condição. Destaca cena que nenhum caminho
// alcança e caminhos sem saída.
// ────────────────────────────────────────────────────────

const NODE_W = 210, NODE_H = 86, GAP_X = 90, GAP_Y = 28, PAD = 16

export function SceneMap({ scenes, onOpen }: { scenes: Scene[]; onOpen: (id: string) => void }) {
  const refs = useMemo<SceneRef[]>(() => scenes.map((s) => ({ id: s.id, title: s.title, content: s.content })), [scenes])
  const layout = useMemo(() => layoutSceneMap(refs), [refs])
  const edges = useMemo(() => sceneEdges(refs).filter((e) => e.from !== e.to), [refs])
  const lost = useMemo(() => new Set(unreachableScenes(refs)), [refs])
  const pos = new Map(layout.nodes.map((n) => [n.id, { x: PAD + n.layer * (NODE_W + GAP_X), y: PAD + n.row * (NODE_H + GAP_Y) }]))
  const width = PAD * 2 + layout.layers * (NODE_W + GAP_X) - GAP_X
  const height = PAD * 2 + Math.max(1, ...layout.nodes.map((n) => n.row + 1)) * (NODE_H + GAP_Y) - GAP_Y

  if (scenes.length === 0) return <p className="scene-empty">Crie cenas e ligue os caminhos entre elas para ver o mapa.</p>

  return (
    <div className="scene-map" role="region" aria-label="Mapa das cenas">
      <div className="scene-map__canvas" style={{ width, height }}>
        <svg width={width} height={height} aria-hidden="true">
          <defs>
            <marker id="scene-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="currentColor" /></marker>
          </defs>
          {edges.map((e) => {
            const a = pos.get(e.from), b = pos.get(e.to)
            if (!a || !b) return null
            const x1 = a.x + NODE_W, y1 = a.y + NODE_H / 2, x2 = b.x, y2 = b.y + NODE_H / 2
            const back = x2 <= x1
            const mx = back ? Math.max(x1, x2 + NODE_W) + 40 : (x1 + x2) / 2
            const d = back
              ? `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2 + 30}, ${x2 + NODE_W / 2} ${y2 + NODE_H}`
              : `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`
            return <path key={e.pathId} d={d} fill="none" stroke="currentColor" strokeWidth={1.8} opacity={0.6} markerEnd="url(#scene-arrow)"><title>{e.condition || 'Caminho sem nome'}</title></path>
          })}
        </svg>
        {scenes.map((s) => {
          const p = pos.get(s.id)!
          const paths = flattenPaths(s.content.paths)
          const dead = paths.filter(({ path }) => isDeadEnd(path)).length
          return (
            <button key={s.id} type="button" className={`scene-map__node scene-map__node--${s.status}${lost.has(s.id) ? ' is-lost' : ''}`} style={{ left: p.x, top: p.y, width: NODE_W, height: NODE_H }} onClick={() => onOpen(s.id)}>
              <span className="scene-map__status">{statusLabel(s.status)}</span>
              <strong>{s.title}</strong>
              <span className="scene-map__meta">
                {paths.length} caminho{paths.length === 1 ? '' : 's'}
                {dead > 0 && <em className="scene-map__dead"> · {dead} sem saída</em>}
                {lost.has(s.id) && <em className="scene-map__dead"> · nenhum caminho chega aqui</em>}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
