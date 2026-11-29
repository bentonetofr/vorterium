// Simulação de "quem rola vê o resultado primeiro" (só no `npm run dev`): /testes/rolagem-ordem.html (sem login, dados de mentira).
// Esquerda: a tela de quem rola (o dado 3D de verdade). Direita: a tela do mestre (os painéis de verdade, com a fila e a espera de
// junção do site). Embaixo, uma linha do tempo mostra a ordem: o dado de quem rola para e mostra o resultado ANTES de o aviso chegar
// aos outros. ?antes=1 liga o jeito antigo (o aviso chega na hora), só para comparar.
import { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import '../src/styles'
import { DndWatchGroup } from '../src/features/sheets/dnd/rolls/DndWatchGroup'
import { DndWatchPanel } from '../src/features/sheets/dnd/rolls/DndWatchPanel'
import { GATHER_MS, GROUP_MAX, GROUP_MIN, takeNext } from '../src/features/sheets/dnd/rolls/watchModel'
import { createRevealScope } from '../src/features/dice/utils/reveal'
import { noteArrival } from '../src/features/dice/utils/rollClock'
import { PANEL_DELAY_MS, REVEAL_DELAY_MS } from '../src/features/dice3d/timing'
import type { DiceRoll, RollBreakdownItem } from '../src/shared/types'

const q = new URLSearchParams(location.search)
const OLD = q.has('antes')
const NAMES = ['Ana', 'Beto', 'Caio', 'Duda', 'Edu', 'Fabi']
const CD = 15

function fakeRoll(i: number, natural: number): DiceRoll {
  const bonus = (i % 4) - 1
  const first: RollBreakdownItem = { type: 'sum', notation: '1d20', quantity: 1, sides: 20, results: [natural], subtotal: natural }
  const total = natural + bonus
  return {
    id: `sim-${i}-${Math.random().toString(36).slice(2, 7)}`, campaign_id: 'c', user_id: `u${i}`, die_type: 'd20', result: total, quantity: 1, modifier: bonus, individual_results: null, total_result: total,
    roll_mode: 'sum', kept_result: null, formula: `1d20${bonus >= 0 ? '+' : ''}${bonus}`, roll_breakdown: [first, { type: 'modifier', value: bonus }], is_private: false,
    created_at: new Date().toISOString(), roll_label: 'Percepção', dice_skin: null,
    roll_context: { kind: 'skill', natural, character: `Personagem de ${NAMES[i]}`, dc: CD, outcome: total >= CD ? 'success' : 'failure', advantage: 'normal' },
    no_floor: true,
  } as unknown as DiceRoll
}

type Line = { t: number; text: string; kind: 'roller' | 'bank' | 'others' }
const playerOf = (r: DiceRoll) => NAMES[Number(r.user_id.slice(1)) % NAMES.length]

function Page() {
  const host = useRef<HTMLDivElement>(null)
  const t0 = useRef(0)
  const [lines, setLines] = useState<Line[]>([])
  const [mine, setMine] = useState<string>('—')
  const [queue, setQueue] = useState<DiceRoll[]>([])
  const [active, setActive] = useState<DiceRoll[] | null>(null)
  const reveal = useMemo(() => createRevealScope(OLD ? 0 : PANEL_DELAY_MS), [])
  const lease = useRef<{ stage: import('../src/features/dice3d/DiceStage').DiceStage; release: () => void } | null>(null)
  const [busy, setBusy] = useState(false)

  const log = (kind: Line['kind'], text: string) => setLines((l) => [...l, { t: (performance.now() - t0.current) / 1000, text, kind }])

  useEffect(() => {
    let alive = true
    void Promise.all([import('../src/features/dice3d/stagePool'), import('../src/features/dice3d/skins')]).then(([pool]) => {
      if (alive && host.current) lease.current = pool.leaseStage(host.current, 'stage')
    })
    return () => { alive = false; lease.current?.release() }
  }, [])

  // a mesma fila do site: um instante de espera para os outros jogadores que rolaram junto, depois grupo ou painel único
  useEffect(() => {
    if (active || queue.length === 0) return
    const open = () => { const n = takeNext(queue); setActive(n.shown); setQueue(n.rest) }
    if (queue.length >= GROUP_MAX) { open(); return }
    const t = setTimeout(open, GATHER_MS)
    return () => clearTimeout(t)
  }, [active, queue])

  async function start(players: number) {
    if (busy || !lease.current) return
    setBusy(true); setLines([]); setMine('rolando…'); t0.current = performance.now()
    const { DEFAULT_SKIN } = await import('../src/features/dice3d/skins')
    const rolls = Array.from({ length: players }, (_, i) => fakeRoll(i, 1 + ((i * 7 + 8) % 20)))
    log('roller', `${NAMES[0]} lança o dado`)
    // o banco recebe cada rolagem na hora e avisa os outros: o site segura o aviso até o dado de quem rolou parar
    rolls.forEach((r, i) => window.setTimeout(() => {
      log('bank', `Banco recebe a rolagem de ${NAMES[i]} (${r.result})`)
      noteArrival(r.id)
      reveal.later(() => { log('others', `Aviso da rolagem de ${NAMES[i]} chega aos outros`); setQueue((l) => [...l, r]) })
    }, i * 120))
    const ana = rolls[0]
    const natural = (ana.roll_context as { natural: number }).natural
    await lease.current.stage.roll([{ kind: 'd20', value: natural, skin: DEFAULT_SKIN }], { skin: DEFAULT_SKIN, sound: false })
    log('roller', `O dado de ${NAMES[0]} parou: ela vê ${ana.result}`)
    setMine(String(ana.result))
    setBusy(false)
  }

  return (
    <div style={{ padding: 12, display: 'grid', gap: 12, gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.25fr)', alignItems: 'start' }}>
      <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <button id="um" disabled={busy} onClick={() => void start(1)} style={{ padding: '8px 14px' }}>Só a Ana rola</button>
        <button id="dois" disabled={busy} onClick={() => void start(2)} style={{ padding: '8px 14px' }}>Ana e Beto rolam juntos</button>
        <button id="cinco" disabled={busy} onClick={() => void start(5)} style={{ padding: '8px 14px' }}>5 jogadores rolam juntos</button>
        <span style={{ opacity: 0.7, fontSize: 13 }}>{OLD ? 'JEITO ANTIGO (aviso na hora)' : `painel dos outros abre ${(PANEL_DELAY_MS / 1000).toFixed(1)} s depois; o resultado escrito espera ${(REVEAL_DELAY_MS / 1000).toFixed(1)} s`} · grupo a partir de {GROUP_MIN}</span>
      </div>

      <section>
        <h3 style={{ margin: '0 0 6px', fontFamily: 'Cinzel,serif' }}>Tela de quem rola (Ana)</h3>
        <div style={{ position: 'relative', height: 300, border: '1px solid #4f4755', borderRadius: 12, overflow: 'hidden', background: 'radial-gradient(circle at 50% 55%, #2d2832, #141216 74%)' }}>
          <div ref={host} style={{ position: 'absolute', inset: 0 }} />
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 8, textAlign: 'center', fontFamily: 'Cinzel,serif', fontSize: 22, color: '#efe6d2' }}>Resultado: {mine}</div>
        </div>
        <ol id="linha" style={{ margin: '10px 0 0', padding: 0, listStyle: 'none', display: 'grid', gap: 3, fontSize: 13 }}>
          {[...lines].sort((a, b) => a.t - b.t).map((l, i) => (
            <li key={i} style={{ display: 'flex', gap: 8, color: l.kind === 'others' ? '#ff9aa0' : l.kind === 'roller' ? '#e6c97a' : '#b3a892' }}>
              <b style={{ width: 46, textAlign: 'right' }}>{l.t.toFixed(1)} s</b><span>{l.text}</span>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h3 style={{ margin: '0 0 6px', fontFamily: 'Cinzel,serif' }}>Tela do mestre / dos outros</h3>
        {/* o transform faz os painéis (position: fixed) ficarem presos dentro desta caixa em vez de cobrir a página toda */}
        <div id="mestre" style={{ position: 'relative', transform: 'translateZ(0)', height: 620, overflow: 'hidden', border: '1px dashed #4f4755', borderRadius: 12 }}>
          {active && active.length > 1 && <DndWatchGroup key={active.map((r) => r.id).join(',')} rolls={active} playerOf={playerOf} hurry={queue.length > 0} onDone={() => setActive(null)} />}
          {active && active.length === 1 && <DndWatchPanel key={active[0].id} roll={active[0]} player={playerOf(active[0])} hurry={queue.length > 0} onDone={() => setActive(null)} />}
          {!active && <p style={{ margin: 16, opacity: 0.6 }}>Nada chegou ainda.</p>}
        </div>
      </section>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<Page />)
