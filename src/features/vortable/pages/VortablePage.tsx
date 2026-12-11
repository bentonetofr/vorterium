import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../auth/AuthProvider'
import { getCampaignWithRole } from '../../campaigns/services/campaignService'
import { CurrentCampaignProvider, useCurrentCampaign } from '../../campaigns/CurrentCampaignContext'
import { ActiveChatProvider } from '../../chat/ActiveChatContext'
import { DiceRollerProvider } from '../../dice/DiceRollerProvider'
import { MesaStreamProvider, useMesaStream } from '../../mesa/MesaStreamProvider'
import type { CampaignWithRole } from '../../../shared/types'
import { MasterStage } from '../components/MasterStage'
import { PlayerStage } from '../components/PlayerStage'
import { VortableTools } from '../components/VortableTools'
import { VortableNetProvider, useVortableNet } from '../net/VortableNetProvider'
import { VortableWorldProvider, useVortableWorlds } from '../worlds/VortableWorldProvider'
import { WorldsPanel } from '../worlds/WorldsPanel'
import { fullscreenSupported, enterFullscreen, leaveFullscreen, useIsFullscreen } from '../fullscreen'
import { closePip } from '../pip/pipStore'
import { RotateHint } from '../components/RotateHint'
import { NetBadge } from '../components/NetBadge'
import { StageNotice } from '../components/StageNotice'
import '../components/VortablePage.css'
import { VtErrorPopups } from '../errors/VtErrorPopups'
import { VtErrorsButton } from '../errors/VtErrorsButton'
import { Loader } from '../../../shared/components/Loader'
import { ask } from '../../../shared/components/dialogs'

/**
 * O Vortable ocupando o navegador todo (fora do layout do site), com os
 * botões de dados, chat, notificações e caderno no canto inferior esquerdo.
 */
export function VortablePage() {
  return (
    <ActiveChatProvider>
      <DiceRollerProvider>
        <CurrentCampaignProvider>
          {/* o mestre aqui avisa os jogadores e manda a cena (ver SceneBar) */}
          <MesaStreamProvider announce>
            <VortableWorldProvider>
              <VortableNetProvider>
                <VortablePageContent />
              </VortableNetProvider>
            </VortableWorldProvider>
          </MesaStreamProvider>
        </CurrentCampaignProvider>
      </DiceRollerProvider>
    </ActiveChatProvider>
  )
}

function VortablePageContent() {
  const { setCampaign: shareCampaign } = useCurrentCampaign()
  const { campaignId } = useParams<{ campaignId: string }>()
  const { user } = useAuth()
  const navigate = useNavigate()
  const fullscreen = useIsFullscreen()
  const vnet = useVortableNet()
  const mesa = useMesaStream()
  const { active, editing, error: worldsError } = useVortableWorlds()
  const [showWorlds, setShowWorlds] = useState(false)
  // celular e tablet: os botões do canto ficam recolhidos num só, pra não cobrir o jogo nem os controles de toque
  const [toolsOpen, setToolsOpen] = useState(false)
  // o mestre escolheu "Editar" num mundo: o MasterStage vai pra aba do editor
  const [editSignal, setEditSignal] = useState(0)
  const [campaign, setCampaign] = useState<CampaignWithRole | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!campaignId || !user) return
    let dead = false
    getCampaignWithRole(campaignId, user.id, { allowGhost: false })
      .then((c) => {
        if (dead) return
        if (c) { setCampaign(c); shareCampaign(c) }
        else setError('Campanha não encontrada ou sem acesso.')
      })
      .catch((err) => { if (!dead) setError(err instanceof Error ? err.message : 'Não foi possível abrir a campanha.') })
    return () => { dead = true }
  }, [campaignId, user, shareCampaign])

  // dentro do Vortable a telinha não faz sentido
  useEffect(() => { closePip() }, [])

  useEffect(() => {
    document.title = campaign ? `Vortable · ${campaign.name}` : 'Vortable'
  }, [campaign])

  // saiu da página (voltar do navegador, link): a tela cheia não fica presa
  useEffect(() => leaveFullscreen, [])

  function exit() {
    leaveFullscreen()
    navigate(`/campanhas/${campaignId}/mesa-sessao`, { state: { initialSessionSubTab: 'mesa' } })
  }

  return (
    <div className={`vortable-page${toolsOpen ? ' vortable-page--tools-open' : ''}`}>
      <header className="vortable-page__bar">
        <button
          type="button"
          className="btn btn-ghost vortable-page__exit"
          onClick={exit}
          title={campaign?.role === 'master' ? 'Sai desta tela. A sessão continua aberta para os jogadores' : 'Volta à Mesa'}
        >← Sair</button>
        <span className="vortable-page__title">{campaign?.name ?? 'Vortable'}</span>
        {campaign?.role === 'master' && (
          <button type="button" className={`btn btn-ghost vortable-page__worlds${showWorlds ? ' vortable-page__worlds--on' : ''}`} onClick={() => setShowWorlds((v) => !v)}>
            Mundos{(editing ?? active) && <small> · {(editing ?? active)!.name}</small>}
          </button>
        )}
        {campaign?.role === 'master' && <span className="vortable-page__sep" aria-hidden="true" />}
        {campaign?.role === 'master' && (
          <button
            type="button"
            className={`btn ${mesa.live ? 'btn-danger' : 'btn-primary'} vortable-page__live`}
            onClick={() => {
              if (!mesa.live) { mesa.setLive(true); return }
              // a sala só fecha por decisão do mestre: confirma antes de tirar todo mundo do mapa
              ask({ title: 'Encerrar a sessão?', message: 'Isso fecha a sala para todos: os jogadores saem do mapa na hora. Se for só um intervalo, use "← Sair": a sessão continua aberta e você volta quando quiser.', tone: 'danger', confirmLabel: 'Encerrar' }, () => mesa.setLive(false))
            }}
            title={mesa.live ? 'Fecha a sala para todos: os jogadores saem do mapa. Para só sair da tela, use "← Sair"' : 'Libera o botão de entrar dos jogadores e avisa todos'}
          >
            {mesa.live ? 'Encerrar' : 'Iniciar'}<span className="vortable-page__live-more"> sessão</span>
          </button>
        )}
        {campaign && (
          <NetBadge
            role={campaign.role === 'master' ? 'master' : 'player'}
            status={vnet.status}
            transport={vnet.transport}
            rtt={vnet.rtt}
            masterAway={mesa.masterAway}
            attempt={vnet.net?.attempt}
            peers={vnet.peers.map((p) => ({ id: p.id, name: p.name, online: p.connected, via: p.via, rtt: p.rtt, spectator: p.role === 'spectator', since: p.since }))}
          />
        )}
        {campaign?.role === 'master' && user && <VtErrorsButton campaignId={campaign.id} userId={user.id} />}
        {fullscreenSupported() && (
          <button
            type="button"
            className="btn btn-ghost vortable-page__full"
            aria-label={fullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
            onClick={() => (fullscreen ? leaveFullscreen() : enterFullscreen())}
          >
            <span className="vortable-page__full-ico" aria-hidden="true">{fullscreen ? '⤓' : '⛶'}</span>
            <span className="vortable-page__full-label">{fullscreen ? 'Sair da tela cheia' : 'Tela cheia'}</span>
          </button>
        )}
      </header>

      <main className="vortable-page__body">
        {error && <p className="vortable-msg vortable-msg--error" role="alert">{error}</p>}
        {worldsError && !error && <p className="vortable-msg vortable-msg--error" role="alert">{worldsError} (a migration 20240194 já foi aplicada no Supabase?)</p>}
        {!error && !campaign && <div className="vortable-page__loading"><Loader /></div>}
        {campaign && user && campaign.role === 'master' && <MasterStage campaign={campaign} userId={user.id} editSignal={editSignal} />}
        {campaign?.role === 'master' && showWorlds && (
          <WorldsPanel
            campaignId={campaign.id}
            onClose={() => setShowWorlds(false)}
            onEdit={() => { setShowWorlds(false); setEditSignal((n) => n + 1) }}
          />
        )}
        {campaign && user && campaign.role === 'player' && (mesa.live
          ? <PlayerStage campaign={campaign} userId={user.id} />
          : mesa.stage.closed
            ? (
              <StageNotice
                tone="info" title="O mestre encerrou a sessão" code="VT-SALA-013"
                actions={<button type="button" className="btn btn-primary" onClick={exit}>Voltar à Mesa</button>}
              >
                Obrigado por jogar. Quando ele iniciar a próxima sessão, o botão de entrar volta a aparecer e você pode voltar ao mapa.
              </StageNotice>
            )
            : (
              <StageNotice
                tone="wait" title="Aguardando o mestre liberar o Vortable"
                actions={<button type="button" className="btn btn-ghost" onClick={exit}>Voltar à Mesa</button>}
                hint="Você entra sozinho assim que a sessão começar."
              >
                A sessão ainda não foi iniciada.
              </StageNotice>
            ))}
      </main>
      {campaign && <RotateHint />}
      <VtErrorPopups />
      {campaign && <VortableTools open={toolsOpen} onToggle={() => setToolsOpen((v) => !v)} />}
    </div>
  )
}
