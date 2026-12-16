// Teste da rolagem em grupo vista pelo mestre (só no `npm run dev`): /testes/rajada-mestre.html (sem login, dados de mentira).
// Cria rolagens falsas de D&D (um teste de percepção para a mesa) e as mostra no painel de grupo. Parâmetros: ?n=10 (quantos
// jogadores, 1 a 14), ?cd=15 (CD; 0 = sem CD), ?vantagem=1 (os jogadores 2 e 5 rolam com vantagem), ?fila=1 (simula a rajada
// chegando aos poucos pela fila de verdade do site em vez de abrir o painel direto). Mede as travadas em window.__rajadaMestre.
import { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import '../src/shared/theme/cartografo.css' // variante Cartógrafo (data-palette), por cima dos tokens
import { DndWatchGroup } from '../src/features/sheets/dnd/rolls/DndWatchGroup'
import { takeNext } from '../src/features/sheets/dnd/rolls/watchModel'
import type { DiceRoll, RollBreakdownItem } from '../src/shared/types'

const q = new URLSearchParams(location.search)
const N = Math.max(1, Math.min(14, Number(q.get('n') ?? 10) || 10))
const CD = q.has('cd') ? Number(q.get('cd')) : 15
const ADV = q.has('vantagem')
const NAMES = ['Ana', 'Beto', 'Caio', 'Duda', 'Edu', 'Fabi', 'Gui', 'Helena', 'Igor', 'Júlia', 'Kléber', 'Lia', 'Marcos', 'Nina']
const SKINS = [null, null, null]

function fakeRoll(i: number): DiceRoll {
  const a = 1 + ((i * 7 + 3) % 20)
  const b = 1 + ((i * 11 + 5) % 20)
  const adv = ADV && (i === 1 || i === 4)
  const natural = adv ? Math.max(a, b) : a
  const bonus = (i % 5) - 1
  const first: RollBreakdownItem = adv
    ? { type: 'keep_highest', notation: '2d20kh1', quantity: 2, sides: 20, results: [a, b], kept: natural, subtotal: natural }
    : { type: 'sum', notation: '1d20', quantity: 1, sides: 20, results: [a], subtotal: a }
  const total = natural + bonus
  return {
    id: `fake-${i}`, campaign_id: 'c', user_id: `u${i}`, die_type: 'd20', result: total, quantity: 1, modifier: bonus, individual_results: null, total_result: total,
    roll_mode: 'sum', kept_result: null, formula: `1d20${bonus >= 0 ? '+' : ''}${bonus}`, roll_breakdown: [first, { type: 'modifier', value: bonus }], is_private: false,
    created_at: new Date().toISOString(), roll_label: 'Percepção', dice_skin: SKINS[i % SKINS.length],
    roll_context: { kind: 'skill', natural, character: `Personagem de ${NAMES[i % NAMES.length]}`, ...(CD > 0 ? { dc: CD, outcome: total >= CD ? 'success' : 'failure' } : {}), advantage: adv ? 'advantage' : 'normal' },
    no_floor: true,
  } as unknown as DiceRoll
}

function Page() {
  const all = useMemo(() => Array.from({ length: N }, (_, i) => fakeRoll(i)), [])
  const [shown, setShown] = useState<DiceRoll[] | null>(null)
  const [closed, setClosed] = useState(0)
  const [log, setLog] = useState('')
  const playerOf = useMemo(() => (r: DiceRoll) => NAMES[Number(r.user_id.slice(1)) % NAMES.length], [])

  function open() {
    const t0 = performance.now()
    const tasks: number[] = []
    try { new PerformanceObserver((l) => { for (const e of l.getEntries()) tasks.push(Math.round(e.duration)) }).observe({ entryTypes: ['longtask'] }) } catch { /* sem suporte */ }
    // a mesma conta do site: com vários testes esperando, eles viram um grupo
    const next = takeNext(all)
    setShown(next.shown)
    window.setTimeout(() => {
      const w = window as unknown as { __rajadaMestre: unknown }
      w.__rajadaMestre = { grupo: next.shown.length, resto: next.rest.length, tarefasLongas: tasks, ms: Math.round(performance.now() - t0) }
      setLog(JSON.stringify(w.__rajadaMestre))
    }, 6000)
  }
  useEffect(() => { if (q.has('auto')) open() }, [])

  return (
    <div style={{ padding: 16, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
      <button id="abrir" onClick={open} style={{ padding: '8px 16px' }}>Rolar {N} jogadores juntos</button>
      <span style={{ opacity: 0.7 }}>{closed > 0 ? `fechado ${closed}×` : ''} {log}</span>
      {shown && <DndWatchGroup key={shown.map((r) => r.id).join(',')} rolls={shown} playerOf={playerOf} hurry={false} onDone={() => { setShown(null); setClosed((c) => c + 1) }} />}
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<Page />)
