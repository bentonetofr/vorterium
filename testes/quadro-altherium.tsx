// Mostra a linha do tempo do Altherium (docs/componentes/altherium-linha-do-tempo.quadro.json) com o desenho do quadro,
// sem login (só no `npm run dev`): /testes/quadro-altherium.html?x=0&y=0&zoom=0.5  (?tema=claro)
import { Fragment, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import '../src/shared/theme/cartografo.css' // variante Cartógrafo (data-palette), por cima dos tokens
import '../src/features/board/components/Board.css'
import { BoardItemView, ConnectorView, ConnectorLabel } from '../src/features/board/components/BoardItemView'
import type { BoardItem } from '../src/features/board/services/boardService'
import file from '../docs/componentes/altherium-linha-do-tempo.quadro.json'

const params = new URLSearchParams(location.search)
if (params.get('tema') === 'claro') document.documentElement.setAttribute('data-theme', 'light')

const all = file.itens as unknown as BoardItem[]
const items: Record<string, BoardItem> = Object.fromEntries(all.map((i) => [i.id, i]))
const frames = all.filter((i) => i.kind === 'frame')
const others = all.filter((i) => i.kind !== 'frame').sort((a, b) => a.z - b.z)
const noop = () => {}
const props = { editing: false, onText: noop, onDone: noop, onMeasure: noop }

function App() {
  const [v, setV] = useState(() => { const zoom = Number(params.get('zoom') ?? 0.5); return { tx: -Number(params.get('x') ?? 0) * zoom, ty: -Number(params.get('y') ?? 0) * zoom, zoom } })
  const drag = useRef<{ x: number; y: number } | null>(null)
  return (
    <div
      className="board-viewport"
      style={{ height: '100vh', borderRadius: 0 }}
      onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY } }}
      onPointerMove={(e) => { if (!drag.current) return; const dx = e.clientX - drag.current.x, dy = e.clientY - drag.current.y; drag.current = { x: e.clientX, y: e.clientY }; setV((p) => ({ ...p, tx: p.tx + dx, ty: p.ty + dy })) }}
      onPointerUp={() => { drag.current = null }}
      onWheel={(e) => setV((p) => ({ ...p, zoom: Math.min(2, Math.max(0.05, p.zoom * (e.deltaY < 0 ? 1.1 : 0.9))) }))}
    >
      <div className="board-world" style={{ transform: `translate(${v.tx}px, ${v.ty}px) scale(${v.zoom})`, ['--inv-zoom' as string]: 1 / v.zoom }}>
        {frames.map((f) => <BoardItemView key={f.id} item={f} {...props} />)}
        {others.map((it) => it.kind === 'connector' ? (
          <Fragment key={it.id}>
            <ConnectorView item={it} items={items} selected={false} />
            <ConnectorLabel item={it} items={items} {...props} />
          </Fragment>
        ) : <BoardItemView key={it.id} item={it} {...props} />)}
      </div>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
