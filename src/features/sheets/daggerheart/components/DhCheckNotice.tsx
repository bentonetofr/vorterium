import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../../auth/AuthProvider'
import { useCurrentCampaign } from '../../../campaigns/CurrentCampaignContext'
import { useFeature } from '../../../control/siteFeatures'
import { dismiss, isDismissed, isSheetListening, requestOpen } from '../../dnd/rolls/checkRequests'
import { DH_FEATURE } from '../constants/daggerheart'
import { requestSummary } from '../model/request'
import { useMyDhRequests } from '../services/useMyDhRequests'
import './DhCheck.css'

// ────────────────────────────────────────────────────────
// Aviso de pedido de teste para o jogador que não está com a ficha aberta: "O mestre pede: Agilidade · Dificuldade 12" com "Rolar", que
// leva até a ficha e abre o teste. Com a ficha aberta, quem cuida é o quadro de pedidos dela (DhCheckBoard).
// ────────────────────────────────────────────────────────

function NoticeInner({ campaignId, userId }: { campaignId: string; userId: string }) {
  const navigate = useNavigate()
  const { pending } = useMyDhRequests(campaignId, userId)
  const [skipped, setSkipped] = useState<string[]>([])
  // a ficha pode abrir ou fechar a qualquer momento: confere de tempos em tempos quem está ouvindo
  const [, tick] = useState(0)
  useEffect(() => { const t = window.setInterval(() => tick((n) => n + 1), 1000); return () => window.clearInterval(t) }, [])
  const current = pending.find((r) => !isDismissed(r.id) && !skipped.includes(r.id)) ?? null
  if (!current || isSheetListening()) return null

  const skip = () => { dismiss(current.id); setSkipped((s) => [...s, current.id]) }
  const go = () => {
    requestOpen(current.id)
    setSkipped((s) => [...s, current.id])
    navigate(`/campanhas/${campaignId}/mesa-sessao`, { state: { initialSessionSubTab: 'ficha' } })
  }

  return createPortal(
    <div className="dhq-notice" role="alert">
      <span className="dhq-board__kicker">O mestre pede um teste</span>
      <strong className="dhq-board__label">{current.label}<span>{requestSummary(current) ? ` · ${requestSummary(current)}` : ''}</span></strong>
      <div className="dhq-notice__actions">
        <button type="button" className="dhq-btn dhq-btn--primary" onClick={go}>Rolar</button>
        <button type="button" className="dhq-btn" onClick={skip}>Depois</button>
      </div>
    </div>,
    document.body,
  )
}

export function DhCheckNotice() {
  const { user } = useAuth()
  const { campaign } = useCurrentCampaign()
  const feature = useFeature(DH_FEATURE)
  if (!user || !campaign || campaign.system !== 'daggerheart' || campaign.role === 'master' || !feature.visible || typeof document === 'undefined') return null
  return <NoticeInner key={campaign.id} campaignId={campaign.id} userId={user.id} />
}
