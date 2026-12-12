import { useAuth } from '../../../auth/AuthProvider'
import { useCurrentCampaign } from '../../../campaigns/CurrentCampaignContext'
import { useWatchQueue } from '../../../dice/useWatchQueue'
import { DndWatchMini } from '../../dnd/rolls/DndWatchMini'
import { AltheriumWatchPanel } from './AltheriumWatchPanel'

// ────────────────────────────────────────────────────────
// As rolagens dos outros jogadores e do mestre, vistas por quem não rolou, nas
// campanhas de Altherium. Em Configurações > Aparência > Dados na tela:
//  - Normal: um painel com os dados 3D rolando (um de cada vez, com o nome de
//    quem rolou), que espera a própria pessoa terminar a rolagem dela;
//  - Dados dos outros simplificados: só uma janelinha no canto superior direito.
// Rolagem privada só chega a quem pode ver (RLS).
// ────────────────────────────────────────────────────────

function WatchInner({ campaignId, userId }: { campaignId: string; userId: string }) {
  // uma por vez; quando a própria pessoa começa a rolar, o painel sai da frente e volta para a fila (um dado por cima do outro atrapalha)
  const w = useWatchQueue({ campaignId, userId })

  if (w.simple) return w.minis.length > 0 ? <DndWatchMini rolls={w.minis} playerOf={w.playerOf} onDone={w.dropMini} /> : null

  const current = w.active?.[0]
  return current ? <AltheriumWatchPanel key={current.id} roll={current} player={w.playerOf(current)} hurry={w.hurry} onDone={w.finishActive} /> : null
}

/** Fica montado na área logada; só liga dentro de uma campanha de Altherium. */
export function AltheriumWatchRolls() {
  const { user } = useAuth()
  const { campaign } = useCurrentCampaign()
  if (!user || !campaign || campaign.system !== 'altherium' || typeof document === 'undefined') return null
  return <WatchInner key={campaign.id} campaignId={campaign.id} userId={user.id} />
}
