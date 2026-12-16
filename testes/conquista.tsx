// Teste do cartão de conquista, do aviso pra mesa e do cardzinho de "como ganhou" (só no `npm run dev`):
// /testes/conquista.html?skin=magma   (?tema=claro, ?aviso=1 mostra só o aviso da mesa)
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import '../src/shared/theme/cartografo.css' // variante Cartógrafo (data-palette), por cima dos tokens
import { Presence } from '../src/shared/components/Presence'
import { UnlockCard } from '../src/features/collection/UnlockCard'
import { AnnounceCard } from '../src/features/collection/UnlockAnnounce'
import { SkinTip, useSkinTip } from '../src/features/collection/SkinTip'
import { achievementForSkin } from '../src/features/collection/achievements'
import { skinsFor, COLLECTION_SKINS } from '../src/features/dice3d/skins'
import { CollectionProgress, LockedSkins } from '../src/features/collection/LockedSkins'
import '../src/features/collection/UnlockCard.css'
import '../src/features/collection/LockedSkins.css'
import '../src/features/collection/SkinTip.css'
import '../src/features/collection/UnlockAnnounce.css'
import '../src/features/sheets/dnd/rolls/DndDiceWindow.css'

const params = new URLSearchParams(location.search)
if (params.get('tema') === 'claro') document.documentElement.setAttribute('data-theme', 'light')
const OWNED = new Set(['osso', 'magma', 'ferro', 'vortice', 'prisma'])
const INFO = new Map(['osso', 'magma', 'ferro', 'vortice', 'prisma'].map((id, i) => [id, { achievement: achievementForSkin(id)!.id, at: new Date(Date.UTC(2026, 10, 12 + i, 15)).toISOString() }]))

function List() {
  const { bind, anchor } = useSkinTip()
  const skins = skinsFor(new Set(['dado-betinha']), OWNED)
  return (
    <div className="ddw" style={{ maxWidth: 760 }}>
      <CollectionProgress unlocked={OWNED} loaded />
      <ul className="ddw-skins">
        {skins.map((s) => (
          <li key={s.id}><button type="button" className="ddw-skin" {...bind(s.id)}>
            <span className="ddw-skin__pedestal"><span className="ddw-skin__swatch" style={{ background: `radial-gradient(circle at 35% 30%, ${s.body}, ${s.bodyEdge} 75%)`, borderColor: s.trim, color: s.ink }}>20</span></span>
            <strong className="ddw-skin__name">{s.name}</strong><span className="ddw-skin__state">Usar estes dados</span>
          </button></li>
        ))}
        <LockedSkins unlocked={OWNED} loaded />
      </ul>
      <SkinTip anchor={anchor} info={INFO} />
    </div>
  )
}

function App() {
  const first = params.get('skin') ?? 'vortice'
  const [skin, setSkin] = useState(first)
  const [open, setOpen] = useState(!params.get('aviso'))
  const [aviso, setAviso] = useState(true)
  const a = achievementForSkin(skin)!
  return (
    <div style={{ minHeight: '100vh', padding: 12, color: 'var(--text-primary)' }}>
      <select value={skin} onChange={(e) => { setSkin(e.target.value); setOpen(false); setTimeout(() => setOpen(true), 400) }}>
        {COLLECTION_SKINS.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.tier}</option>)}
      </select>
      <button onClick={() => { setOpen(false); setTimeout(() => setOpen(true), 400) }}>de novo</button>
      <button onClick={() => { setAviso(false); setTimeout(() => setAviso(true), 400) }}>aviso de novo</button>
      <div style={{ marginTop: params.get('aviso') ? 20 : 330 }}><List /></div>
      <div className="uc-wrap">
        <Presence show={open} exitMs={260}>{() => <UnlockCard key={skin} event={{ skin, achievement: a.id, title: a.title, at: 0 }} onClose={() => setOpen(false)} />}</Presence>
      </div>
      <div className="ua-wrap">
        <Presence show={aviso} exitMs={280}>{() => <AnnounceCard key={skin} item={{ id: 'x', campaignId: 'c', who: 'Maria Eduarda', skin, achievement: a.id, campaign: 'A Queda de Vorterium' }} onClose={() => setAviso(false)} />}</Presence>
      </div>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
