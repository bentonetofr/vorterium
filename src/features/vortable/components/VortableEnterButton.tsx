import { useNavigate } from 'react-router-dom'
import type { CampaignWithRole } from '../../../shared/types'
import { useMesaStream } from '../../mesa/MesaStreamProvider'
import { enterFullscreen } from '../fullscreen'

/**
 * "Entrar no Vortable": o mesmo botão da aba Mesa, reaproveitado no topo da Visão geral.
 * Abre em tela cheia, numa página própria. Jogador só entra depois que o mestre inicia a sessão.
 */
export function VortableEnterButton({ campaign, className = 'btn btn-primary' }: { campaign: CampaignWithRole; className?: string }) {
  const navigate = useNavigate()
  const mesa = useMesaStream()
  const locked = campaign.role !== 'master' && !mesa.live

  function enter() {
    enterFullscreen() // precisa vir do clique
    navigate(`/campanhas/${campaign.id}/vortable`)
  }

  return (
    <button type="button" className={className} onClick={enter} disabled={locked} title={locked ? 'Aguardando o mestre liberar o Vortable' : undefined}>
      {locked ? 'Vortable bloqueado' : 'Entrar no Vortable'}
    </button>
  )
}
