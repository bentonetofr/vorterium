import { useEffect } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { useCurrentCampaign } from '../campaigns/CurrentCampaignContext'
import { setNudgeCampaign, startNudgeSync } from './rollNudge'
import { setBoundCampaign, startBoundSync } from './rollBounds'

// Sem desenho nenhum: liga a leitura do ajuste do próximo dado desta conta e do teto da campanha, e avisa qual campanha está aberta (ver rollNudge.ts e rollBounds.ts).
export function NudgeSync() {
  const { user } = useAuth()
  const { campaign } = useCurrentCampaign()
  const uid = user?.id ?? null
  useEffect(() => (uid ? startNudgeSync(uid) : undefined), [uid])
  useEffect(() => (uid ? startBoundSync(uid) : undefined), [uid])
  useEffect(() => { setNudgeCampaign(campaign?.id ?? null); setBoundCampaign(campaign?.id ?? null); return () => { setNudgeCampaign(null); setBoundCampaign(null) } }, [campaign?.id])
  return null
}
