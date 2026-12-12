import type { DiceRoll } from '../../../../shared/types'
import { useAuth } from '../../../auth/AuthProvider'
import { useCurrentCampaign } from '../../../campaigns/CurrentCampaignContext'
import { useFeature } from '../../../control/siteFeatures'
import { useWatchQueue } from '../../../dice/useWatchQueue'
import { DND_FEATURE } from '../constants/dnd'
import { DndWatchFreePanel } from './DndWatchFreePanel'
import { DndWatchGroup } from './DndWatchGroup'
import { DndWatchMini } from './DndWatchMini'
import { DndWatchPanel } from './DndWatchPanel'
import { GATHER_MS, GROUP_MAX, isCheckRoll, takeNext } from './watchModel'

// ────────────────────────────────────────────────────────
// As rolagens dos outros jogadores, vistas por quem não rolou, nas campanhas
// de D&D. Testes (perícia, salvaguarda, ataque...) abrem o painel de teste; a
// rolagem livre, o dano, o dado de vida e os outros abrem o cartão de rolagem.
// Um de cada vez, com a etiqueta de quem rolou; nada cai solto pela tela. Quando vários testes esperam ao mesmo tempo (o mestre pediu
// um teste para a mesa), eles rolam JUNTOS numa mesa só (DndWatchGroup), em vez de uma fila de painéis.
// Rolagem privada só chega a quem pode ver (RLS).
// ────────────────────────────────────────────────────────

const full = (q: readonly DiceRoll[]) => q.length >= GROUP_MAX

function WatchInner({ campaignId, userId }: { campaignId: string; userId: string }) {
  const w = useWatchQueue({ campaignId, userId, takeNext, gatherMs: GATHER_MS, full })

  if (w.simple) return w.minis.length > 0 ? <DndWatchMini rolls={w.minis} playerOf={w.playerOf} onDone={w.dropMini} /> : null

  const active = w.active
  if (!active || active.length === 0) return null
  if (active.length > 1) return <DndWatchGroup key={active.map((r) => r.id).join(',')} rolls={active} playerOf={w.playerOf} hurry={w.hurry} onDone={w.finishActive} />
  const current = active[0]
  return isCheckRoll(current)
    ? <DndWatchPanel key={current.id} roll={current} player={w.playerOf(current)} hurry={w.hurry} onDone={w.finishActive} />
    : <DndWatchFreePanel key={current.id} roll={current} player={w.playerOf(current)} hurry={w.hurry} onDone={w.finishActive} />
}

/** Fica montado na área logada; só liga dentro de uma campanha de D&D com o recurso liberado. */
export function DndWatchRolls() {
  const { user } = useAuth()
  const { campaign } = useCurrentCampaign()
  const feature = useFeature(DND_FEATURE)
  if (!user || !campaign || campaign.system !== 'dnd5e' || !feature.visible || typeof document === 'undefined') return null
  return <WatchInner key={campaign.id} campaignId={campaign.id} userId={user.id} />
}
