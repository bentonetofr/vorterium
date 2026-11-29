// Galeria dos painéis de rolagem do D&D (só no `npm run dev`): /testes/paineis-rolagem.html (sem login, dados de mentira).
// Mostra, um de cada vez, o painel dos outros jogadores (teste com sucesso e com falha), a rolagem livre/dano da própria pessoa e o aviso de teste.
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import '../src/styles'
import { DndWatchPanel } from '../src/features/sheets/dnd/rolls/DndWatchPanel'
import { DndWatchFreePanel } from '../src/features/sheets/dnd/rolls/DndWatchFreePanel'
import type { DiceRoll, RollBreakdownItem } from '../src/shared/types'

const base = { campaign_id: 'c', die_type: 'd20', quantity: 1, individual_results: null, roll_mode: 'sum', kept_result: null, is_private: false, created_at: new Date().toISOString(), dice_skin: null, no_floor: true }

function check(id: string, natural: number, bonus: number, dc: number): DiceRoll {
  const first: RollBreakdownItem = { type: 'sum', notation: '1d20', quantity: 1, sides: 20, results: [natural], subtotal: natural }
  const total = natural + bonus
  return { ...base, id, user_id: 'u1', result: total, modifier: bonus, total_result: total, formula: `1d20+${bonus}`, roll_breakdown: [first, { type: 'modifier', value: bonus }], roll_label: 'Percepção',
    roll_context: { kind: 'skill', natural, character: 'Personagem de Beto', dc, outcome: total >= dc ? 'success' : 'failure', advantage: 'normal' } } as unknown as DiceRoll
}
function damage(id: string): DiceRoll {
  const first: RollBreakdownItem = { type: 'sum', notation: '2d6', quantity: 2, sides: 6, results: [4, 5], subtotal: 9 }
  return { ...base, id, user_id: 'u1', die_type: 'd6', quantity: 2, result: 12, modifier: 3, total_result: 12, formula: '2d6+3', roll_breakdown: [first, { type: 'modifier', value: 3 }], roll_label: 'Espada longa (dano)',
    roll_context: { kind: 'damage' } } as unknown as DiceRoll
}

const q = new URLSearchParams(location.search)
function Page() {
  const [p, setP] = useState(q.get('p') ?? 'sucesso')
  const [n, setN] = useState(0)
  const pick = (k: string) => { setP(k); setN((x) => x + 1) }
  const Btn = ({ k, t }: { k: string; t: string }) => <button id={k} onClick={() => pick(k)} style={{ padding: '6px 12px', fontWeight: p === k ? 700 : 400 }}>{t}</button>
  return (
    <div style={{ padding: 10 }}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', position: 'relative', zIndex: 2000 }}>
        <Btn k="sucesso" t="Outros: sucesso" /><Btn k="falha" t="Outros: falha" /><Btn k="dano" t="Minha rolagem (dano)" />
      </div>
      {p === 'sucesso' && <DndWatchPanel key={n} roll={check('a' + n, 17, 5, 15)} player="Beto" hurry={false} onDone={() => {}} />}
      {p === 'falha' && <DndWatchPanel key={n} roll={check('b' + n, 6, 2, 15)} player="Beto" hurry={false} onDone={() => {}} />}
      {p === 'dano' && <DndWatchFreePanel key={n} roll={damage('c' + n)} player="Você" mine hurry={false} onDone={() => {}} />}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<Page />)
