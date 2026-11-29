import { useCallback, useEffect, useRef, useState } from 'react'
import type { DiceRoll } from '../../../../shared/types'
import { useAuth } from '../../../auth/AuthProvider'
import { useCurrentCampaign } from '../../../campaigns/CurrentCampaignContext'
import { useFeature } from '../../../control/siteFeatures'
import { subscribeToRolls } from '../../../dice/services/diceService'
import { PANEL_DELAY_MS, REVEAL_DELAY_MS } from '../../../dice3d/timing'
import { getCampaignMembers } from '../../../members/services/memberService'
import { useSettings } from '../../../settings/settingsStore'
import { DndWatchMini } from '../../dnd/rolls/DndWatchMini'
import { useRollBusy } from '../../dnd/rolls/rollActivity'
import { GATHER_MS } from '../../dnd/rolls/watchModel'
import { DH_FEATURE } from '../constants/daggerheart'
import { GROUP_MAX, isDualityRoll, takeNext } from '../model/watch'
import { DhWatchFreePanel } from './DhWatchFreePanel'
import { DhWatchGroup } from './DhWatchGroup'
import { DhWatchPanel } from './DhWatchPanel'

// ────────────────────────────────────────────────────────
// As rolagens dos outros jogadores, vistas por quem não rolou, nas campanhas de DaggerHeart. Dualidade abre o painel dos dois d12;
// dano, rolagem livre e outras abrem o cartão de rolagem. Um de cada vez, com a etiqueta de quem rolou; quando vários jogadores
// rolam Dualidade juntos (o mestre pediu um teste para a mesa), eles rolam numa mesa só. Rolagem privada só chega a quem pode ver (RLS).
// Mesma ordem do D&D: o painel abre quase junto com o dado de quem rolou (PANEL_DELAY_MS), já cortado no tempo real dele.
// ────────────────────────────────────────────────────────

const MAX_WAITING = 24

function WatchInner({ campaignId, userId }: { campaignId: string; userId: string }) {
  const [queue, setQueue] = useState<DiceRoll[]>([])
  const [active, setActive] = useState<DiceRoll[] | null>(null)
  // "Dados dos outros simplificados": as rolagens vão para a janelinha do canto em vez do painel grande
  const [minis, setMinis] = useState<DiceRoll[]>([])
  const simple = useSettings().diceOnScreen === 'simples'
  const simpleNow = useRef(simple)
  simpleNow.current = simple
  const names = useRef(new Map<string, string>())
  const busy = useRollBusy()

  useEffect(() => {
    let alive = true
    getCampaignMembers(campaignId)
      .then((ms) => { if (alive) names.current = new Map(ms.map((m) => [m.user_id, m.profile?.display_name ?? 'Alguém'])) })
      .catch(() => {})
    return () => { alive = false }
  }, [campaignId])

  useEffect(() => {
    const timers = new Set<number>()
    const off = subscribeToRolls(campaignId, (row) => {
      if (row.user_id === userId) return
      const add = (list: DiceRoll[]) => (list.some((r) => r.id === row.id) ? list : [...list, row].slice(-MAX_WAITING))
      if (simpleNow.current) {
        const t = window.setTimeout(() => { timers.delete(t); setMinis(add) }, REVEAL_DELAY_MS - PANEL_DELAY_MS)
        timers.add(t)
      } else setQueue(add)
    }, { when: 'panel' })
    return () => { off(); timers.forEach((t) => window.clearTimeout(t)) }
  }, [campaignId, userId])

  const playerOf = useCallback((r: DiceRoll) => names.current.get(r.user_id) ?? 'Alguém', [])
  const finishActive = useCallback(() => setActive(null), [])
  const dropMini = useCallback((id: string) => setMinis((l) => l.filter((r) => r.id !== id)), [])

  useEffect(() => { if (simple) { setQueue([]); setActive(null) } else setMinis([]) }, [simple])

  // a pessoa começou a rolar: o que estava na tela dos outros sai da frente e volta ao começo da fila
  useEffect(() => {
    if (!busy || !active) return
    setQueue((q) => [...active, ...q])
    setActive(null)
  }, [busy, active])

  // nada na tela e a pessoa não está rolando: puxa da fila (várias Dualidades esperando viram um grupo); espera um instante pelos que rolaram juntos
  useEffect(() => {
    if (simple || active || busy || queue.length === 0) return
    const open = () => {
      const next = takeNext(queue)
      setActive(next.shown)
      setQueue(next.rest)
    }
    if (queue.filter(isDualityRoll).length >= GROUP_MAX) { open(); return }
    const t = setTimeout(open, GATHER_MS)
    return () => clearTimeout(t)
  }, [simple, active, busy, queue])

  if (simple) return minis.length > 0 ? <DndWatchMini rolls={minis} playerOf={playerOf} onDone={dropMini} /> : null

  if (!active || active.length === 0) return null
  const hurry = queue.length > 0
  if (active.length > 1) return <DhWatchGroup key={active.map((r) => r.id).join(',')} rolls={active} playerOf={playerOf} hurry={hurry} onDone={finishActive} />
  const current = active[0]
  return isDualityRoll(current)
    ? <DhWatchPanel key={current.id} roll={current} player={playerOf(current)} hurry={hurry} onDone={finishActive} />
    : <DhWatchFreePanel key={current.id} roll={current} player={playerOf(current)} hurry={hurry} onDone={finishActive} />
}

/** Fica montado na área logada; só liga dentro de uma campanha de DaggerHeart com o recurso liberado. */
export function DhWatchRolls() {
  const { user } = useAuth()
  const { campaign } = useCurrentCampaign()
  const feature = useFeature(DH_FEATURE)
  if (!user || !campaign || campaign.system !== 'daggerheart' || !feature.visible || typeof document === 'undefined') return null
  return <WatchInner key={campaign.id} campaignId={campaign.id} userId={user.id} />
}
