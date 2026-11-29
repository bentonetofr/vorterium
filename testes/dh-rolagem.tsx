// Galeria das rolagens do DaggerHeart vistas pelos outros (só no `npm run dev`): /testes/dh-rolagem.html (sem login, dados de mentira).
// Os painéis são os de verdade do site (DhWatchPanel, DhWatchGroup, DhWatchFreePanel). Botões escolhem a cena.
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import '../src/styles'
import { AuthProvider } from '../src/features/auth/AuthProvider'
import { DhCheckBoard } from '../src/features/sheets/daggerheart/components/DhCheckBoard'
import { DhCheckRequestCard } from '../src/features/sheets/daggerheart/components/DhCheckRequestCard'
import { DhDiceCard } from '../src/features/sheets/daggerheart/components/DhDiceCard'
import { DhWatchFreePanel } from '../src/features/sheets/daggerheart/components/DhWatchFreePanel'
import { DhWatchGroup } from '../src/features/sheets/daggerheart/components/DhWatchGroup'
import { DhWatchPanel } from '../src/features/sheets/daggerheart/components/DhWatchPanel'
import type { DiceRoll } from '../src/shared/types'

const NAMES = ['Ana', 'Beto', 'Caio', 'Duda', 'Edu', 'Fabi']
type Dual = NonNullable<NonNullable<DiceRoll['roll_context']>['duality']>

function dual(i: number, d: Dual, ctx: Record<string, unknown> = {}, label = 'Agilidade (Furtivo)'): DiceRoll {
  const total = d.hope + d.fear + d.modifier + (d.adv && d.advDie ? (d.adv === 'vantagem' ? d.advDie : -d.advDie) : 0)
  return {
    id: `d-${i}-${Math.random().toString(36).slice(2, 7)}`, campaign_id: 'c', user_id: `u${i}`, die_type: 'd12', result: d.hope + d.fear, quantity: 2, modifier: null, individual_results: null,
    total_result: d.hope + d.fear, roll_mode: 'sum', kept_result: null, formula: '2d12', roll_breakdown: [{ type: 'sum', notation: '2d12', quantity: 2, sides: 12, results: [Math.min(d.hope, 12), d.fear], subtotal: Math.min(d.hope, 12) + d.fear }],
    is_private: false, created_at: new Date().toISOString(), roll_label: `${label}: ${d.hope}+${d.fear} = ${total}`, dice_skin: null,
    roll_context: { system: 'daggerheart', kind: 'custom', character: `Personagem de ${NAMES[i]}`, duality: d, ...ctx },
  } as unknown as DiceRoll
}

const damage = {
  id: 'dano', campaign_id: 'c', user_id: 'u3', die_type: 'd8', result: 17, quantity: 2, modifier: 3, individual_results: null, total_result: 17, roll_mode: 'sum', kept_result: null, formula: '2d8+3',
  roll_breakdown: [{ type: 'sum', notation: '2d8', quantity: 2, sides: 8, results: [6, 8], subtotal: 14 }, { type: 'modifier', value: 3 }],
  is_private: false, created_at: new Date().toISOString(), roll_label: 'Maça (crítico): 2d8+3 = 17', dice_skin: null,
  roll_context: { system: 'daggerheart', kind: 'damage', character: 'Personagem de Duda' },
} as unknown as DiceRoll

const SCENES: Record<string, () => JSX.Element> = {
  rolador: () => <AuthProvider><DhDiceCard campaignId="c" currentUserId="u0" onClose={() => {}} /></AuthProvider>,
  pedido: () => (
    <div style={{ display: 'grid', gap: 16, maxWidth: 640, padding: 16 }}>
      <DhCheckBoard onRoll={() => {}} pending={[
        { id: 'p1', campaign_id: 'c', master_id: 'm', targets: ['u0'], trait: 'agility', label: 'Agilidade (Furtivo)', dc: 12, dc_hidden: false, advantage: 'vantagem', reaction: false, status: 'open', created_at: '', closed_at: null },
        { id: 'p2', campaign_id: 'c', master_id: 'm', targets: ['u0'], trait: null, label: 'Segurar a porta', dc: null, dc_hidden: true, advantage: null, reaction: true, status: 'open', created_at: '', closed_at: null },
      ]} />
      <DhCheckRequestCard campaignId="c" players={[{ userId: 'u0', name: 'Kael' }, { userId: 'u1', name: 'Mira' }, { userId: 'u2', name: 'Thorn' }]} />
    </div>
  ),
  esperanca: () => <DhWatchPanel roll={dual(0, { hope: 9, fear: 4, modifier: 2, difficulty: 12 })} player="Ana" hurry={false} onDone={() => {}} />,
  medo: () => <DhWatchPanel roll={dual(1, { hope: 3, fear: 10, modifier: 1, adv: 'vantagem', advDie: 5, difficulty: 15 })} player="Beto" hurry={false} onDone={() => {}} />,
  critico: () => <DhWatchPanel roll={dual(2, { hope: 7, fear: 7, modifier: 0, difficulty: 20 })} player="Caio" hurry={false} onDone={() => {}} />,
  oculta: () => <DhWatchPanel roll={dual(3, { hope: 8, fear: 5, modifier: 2 }, { dc_hidden: true })} player="Duda" hurry={false} onDone={() => {}} />,
  grupo: () => <DhWatchGroup rolls={[
    dual(0, { hope: 9, fear: 4, modifier: 2, difficulty: 12 }), dual(1, { hope: 3, fear: 10, modifier: 1, difficulty: 12 }), dual(2, { hope: 7, fear: 7, modifier: 0, difficulty: 12 }),
    dual(3, { hope: 11, fear: 2, modifier: 3, adv: 'vantagem', advDie: 3, difficulty: 12 }), dual(4, { hope: 1, fear: 6, modifier: -1, difficulty: 12 }),
  ]} playerOf={(r) => NAMES[Number(r.user_id.slice(1))]} hurry={false} onDone={() => {}} />,
  dano: () => <DhWatchFreePanel roll={damage} player="Duda" hurry={false} onDone={() => {}} />,
}

const q = new URLSearchParams(location.search).get('c') ?? 'esperanca'
function Page() {
  const [c, setC] = useState(q)
  const [n, setN] = useState(0)
  const Scene = SCENES[c]
  return (
    <div style={{ padding: 10 }}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', position: 'relative', zIndex: 5 }}>
        {Object.keys(SCENES).map((k) => <button key={k} id={k} onClick={() => { setC(k); setN((x) => x + 1) }} style={{ padding: '6px 12px', fontWeight: c === k ? 700 : 400 }}>{k}</button>)}
      </div>
      <Scene key={`${c}${n}`} />
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<Page />)
