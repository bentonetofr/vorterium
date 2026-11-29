import { useCallback, useEffect, useRef, useState } from 'react'
import type { DiceRoll } from '../../../../shared/types'
import { useAuth } from '../../../auth/AuthProvider'
import { useCurrentCampaign } from '../../../campaigns/CurrentCampaignContext'
import { useFeature } from '../../../control/siteFeatures'
import { subscribeToRolls } from '../../../dice/services/diceService'
import { PANEL_DELAY_MS, REVEAL_DELAY_MS } from '../../../dice3d/timing'
import { getCampaignMembers } from '../../../members/services/memberService'
import { DND_FEATURE } from '../constants/dnd'
import { useSettings } from '../../../settings/settingsStore'
import { DndWatchFreePanel } from './DndWatchFreePanel'
import { DndWatchGroup } from './DndWatchGroup'
import { DndWatchMini } from './DndWatchMini'
import { DndWatchPanel } from './DndWatchPanel'
import { useRollBusy } from './rollActivity'
import { GATHER_MS, GROUP_MAX, isCheckRoll, takeNext } from './watchModel'

// ────────────────────────────────────────────────────────
// As rolagens dos outros jogadores, vistas por quem não rolou, nas campanhas
// de D&D. Testes (perícia, salvaguarda, ataque...) abrem o painel de teste; a
// rolagem livre, o dano, o dado de vida e os outros abrem o cartão de rolagem.
// Um de cada vez, com a etiqueta de quem rolou; nada cai solto pela tela. Quando vários testes esperam ao mesmo tempo (o mestre pediu
// um teste para a mesa), eles rolam JUNTOS numa mesa só (DndWatchGroup), em vez de uma fila de painéis.
// Rolagem privada só chega a quem pode ver (RLS).
// ────────────────────────────────────────────────────────

const MAX_WAITING = 24

function WatchInner({ campaignId, userId }: { campaignId: string; userId: string }) {
  // a fila de rolagens esperando e o que está na tela agora (uma rolagem = painel de sempre; várias = rolagem em grupo)
  const [queue, setQueue] = useState<DiceRoll[]>([])
  const [active, setActive] = useState<DiceRoll[] | null>(null)
  // "Dados dos outros simplificados": as rolagens vão para a janelinha do canto em vez do painel grande.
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

  // o painel da rolagem alheia abre quase junto (PANEL_DELAY_MS); a janelinha simplificada mostra o resultado escrito e espera o dado de quem rolou parar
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

  // Trocou de modo: o que esperava pelo outro jeito não abre mais.
  useEffect(() => { if (simple) { setQueue([]); setActive(null) } else setMinis([]) }, [simple])

  // a pessoa começou a rolar: o que estava na tela dos outros sai da frente e volta ao começo da fila (não abre um painel em cima do outro)
  useEffect(() => {
    if (!busy || !active) return
    setQueue((q) => [...active, ...q])
    setActive(null)
  }, [busy, active])

  // nada na tela e a pessoa não está rolando: puxa da fila (vários testes esperando viram um grupo)
  // Espera um instante depois da última rolagem que chegou: os jogadores que rolaram juntos chegam em fila, uma logo atrás da outra, e abrem num grupo só (com a mesa cheia, abre já).
  useEffect(() => {
    if (simple || active || busy || queue.length === 0) return
    const open = () => {
      const next = takeNext(queue)
      setActive(next.shown)
      setQueue(next.rest)
    }
    if (queue.length >= GROUP_MAX) { open(); return }
    const t = setTimeout(open, GATHER_MS)
    return () => clearTimeout(t)
  }, [simple, active, busy, queue])

  if (simple) return minis.length > 0 ? <DndWatchMini rolls={minis} playerOf={playerOf} onDone={dropMini} /> : null

  if (!active || active.length === 0) return null
  const hurry = queue.length > 0
  if (active.length > 1) return <DndWatchGroup key={active.map((r) => r.id).join(',')} rolls={active} playerOf={playerOf} hurry={hurry} onDone={finishActive} />
  const current = active[0]
  return isCheckRoll(current)
    ? <DndWatchPanel key={current.id} roll={current} player={playerOf(current)} hurry={hurry} onDone={finishActive} />
    : <DndWatchFreePanel key={current.id} roll={current} player={playerOf(current)} hurry={hurry} onDone={finishActive} />
}

/** Fica montado na área logada; só liga dentro de uma campanha de D&D com o recurso liberado. */
export function DndWatchRolls() {
  const { user } = useAuth()
  const { campaign } = useCurrentCampaign()
  const feature = useFeature(DND_FEATURE)
  if (!user || !campaign || campaign.system !== 'dnd5e' || !feature.visible || typeof document === 'undefined') return null
  return <WatchInner key={campaign.id} campaignId={campaign.id} userId={user.id} />
}
