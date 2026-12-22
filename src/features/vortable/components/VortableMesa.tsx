import type { CampaignWithRole } from '../../../shared/types'
import { MesaArts } from '../../mesa/components/MesaArts'
import { useMesaStream } from '../../mesa/MesaStreamProvider'
import { useScreenShare } from '../../mesa/screen/ScreenShareProvider'
import { ScreenPanel } from '../../mesa/screen/ScreenPanel'
import { VortableEnterButton } from './VortableEnterButton'
import './VortableMesa.css'

/**
 * Aba Mesa da Sessão (proposta 5.3): primeiro a barra do Vortable (a porta de
 * entrada, que abre em tela cheia numa página própria), logo abaixo o palco da
 * transmissão de tela do mestre e, por último, as artes recentes.
 * O ScreenPanel continua filho direto desta seção: a transmissão mora no
 * ScreenShareProvider e não cai ao trocar de sub-aba.
 */
export function VortableMesa({ campaign }: { campaign: CampaignWithRole }) {
  const mesa = useMesaStream()
  const screen = useScreenShare()
  const master = campaign.role === 'master'
  // jogador só entra depois que o mestre inicia a sessão
  const locked = !master && !mesa.live

  return (
    <section className={`vortable-mesa${locked && !screen.live ? ' vortable-mesa--idle' : ''}`}>
      <div className="vortable-mesa__hero">
        <div className="vortable-mesa__id">
          <h3 className="vortable-mesa__title">
            Vortable
            {mesa.live && <span className="vortable-mesa__state vortable-mesa__state--live">Ao vivo</span>}
          </h3>
          <p className="vortable-mesa__text">
            {master
              ? 'Monte o mundo. Os jogadores entram quando você inicia a sessão.'
              : locked
                ? (screen.live ? 'Aguardando o mestre liberar o Vortable.' : 'O mestre ainda não abriu o Vortable nem está transmitindo.')
                : 'O mestre liberou! Entre no mundo com o seu boneco.'}
          </p>
        </div>
        <VortableEnterButton campaign={campaign} className="btn btn-primary btn-lg vortable-mesa__enter" />
      </div>
      <ScreenPanel />
      <MesaArts campaignId={campaign.id} />
    </section>
  )
}
