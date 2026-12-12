import type { DiceRoll } from '../../../../shared/types'
import { useAuth } from '../../../auth/AuthProvider'
import { useCurrentCampaign } from '../../../campaigns/CurrentCampaignContext'
import { useFeature } from '../../../control/siteFeatures'
import { useWatchQueue } from '../../../dice/useWatchQueue'
import { DndWatchMini } from '../../dnd/rolls/DndWatchMini'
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

const full = (q: readonly DiceRoll[]) => q.filter(isDualityRoll).length >= GROUP_MAX

function WatchInner({ campaignId, userId }: { campaignId: string; userId: string }) {
  const w = useWatchQueue({ campaignId, userId, takeNext, gatherMs: GATHER_MS, full })

  if (w.simple) return w.minis.length > 0 ? <DndWatchMini rolls={w.minis} playerOf={w.playerOf} onDone={w.dropMini} /> : null

  const active = w.active
  if (!active || active.length === 0) return null
  if (active.length > 1) return <DhWatchGroup key={active.map((r) => r.id).join(',')} rolls={active} playerOf={w.playerOf} hurry={w.hurry} onDone={w.finishActive} />
  const current = active[0]
  return isDualityRoll(current)
    ? <DhWatchPanel key={current.id} roll={current} player={w.playerOf(current)} hurry={w.hurry} onDone={w.finishActive} />
    : <DhWatchFreePanel key={current.id} roll={current} player={w.playerOf(current)} hurry={w.hurry} onDone={w.finishActive} />
}

/** Fica montado na área logada; só liga dentro de uma campanha de DaggerHeart com o recurso liberado. */
export function DhWatchRolls() {
  const { user } = useAuth()
  const { campaign } = useCurrentCampaign()
  const feature = useFeature(DH_FEATURE)
  if (!user || !campaign || campaign.system !== 'daggerheart' || !feature.visible || typeof document === 'undefined') return null
  return <WatchInner key={campaign.id} campaignId={campaign.id} userId={user.id} />
}
