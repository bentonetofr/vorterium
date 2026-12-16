import { useEffect, useState } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../auth/AuthProvider'
import { getCampaignWithRole } from '../services/campaignService'
import { touchCampaignPresence } from '../../activity/services/activityService'
import { refreshLiveSession } from '../../sessions/services/liveSession'
import { SessionLiveBadge } from '../../sessions/components/SessionLiveBadge'
import { FearCounter } from '../../sheets/daggerheart/components/FearCounter'
import { SessionEndPrompt } from '../../sessions/components/SessionEndPrompt'
import { formatRole, getCampaignStatusLabel, getCampaignStatusClass } from '../../../shared/utils/campaign'
import { getSystemLabel, getSystemStatus, STATUS_LABELS } from '../../../shared/constants/systems'
import { getChatUnreadCount, getPrivateUnreadCounts } from '../../chat/services/chatService'
import { useCurrentCampaign } from '../CurrentCampaignContext'
import { useActiveChat } from '../../chat/ActiveChatContext'
import { CHAT_MESSAGE_EVENT } from '../../chat/components/ChatMessagePopup'
import { CAMPAIGN_SECTIONS, type TabId, type SessionSubTabId } from '../campaignSections'
import { VortableEnterButton } from '../../vortable/components/VortableEnterButton'
import { useMesaStream } from '../../mesa/MesaStreamProvider'
import { useScreenShare } from '../../mesa/screen/ScreenShareProvider'
import { CampaignOverviewPanel }  from '../components/CampaignOverviewPanel'
import { CampaignMembersPanel }   from '../../members/components/CampaignMembersPanel'
import { CampaignSessionsPanel }  from '../../sessions/components/CampaignSessionsPanel'
import { CampaignSettingsPanel }  from '../components/CampaignSettingsPanel'
import { CampaignNotesPanel }     from '../../notes/components/CampaignNotesPanel'
import { SessionTablePanel }      from '../components/SessionTablePanel'
import { PlayerNotesPanel }       from '../../notebook/components/PlayerNotesPanel'
import { BoardPanel }             from '../../board/components/BoardPanel'
import { WikiPanel }              from '../../wiki/components/WikiPanel'
import { useFeature }             from '../../control/siteFeatures'
import { WIKI_FEATURE }           from '../../wiki/wikiPure'
import { GRAPH_FEATURE }          from '../../wiki/graphPure'
import { GENEALOGY_FEATURE }      from '../../genealogy/genealogyPure'
import { SCENES_FEATURE }         from '../../scenes/scenesPure'
import { ScenesPanel }            from '../../scenes/components/ScenesPanel'
import { GenealogyPanel }         from '../../genealogy/components/GenealogyPanel'
import { GraphPanel }             from '../../wiki/components/GraphPanel'
import { CALENDAR_FEATURE, CRONOS_FEATURE } from '../../chronicle/chroniclePure'
import { CalendarPanel }          from '../../chronicle/components/CalendarPanel'
import { CronosPanel }            from '../../chronicle/components/CronosPanel'
import './CampaignPages.css'
import './CampaignHub.css'
import { Loader } from '../../../shared/components/Loader'
import { rememberCampaign } from '../../../shared/lib/lastCampaign'
import { setGhostLock } from '../../../shared/lib/observer'
import { visibleInterval } from '../../../shared/lib/visibleInterval'

// ────────────────────────────────────────────────────────
// Componente
// ────────────────────────────────────────────────────────

export function CampaignAreaLayout() {
  const { campaignId } = useParams<{ campaignId: string }>()
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const { campaign, setCampaign, setChatUnread, setPrivateUnread } = useCurrentCampaign()
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState<string | null>(null)

  // Chat desta campanha aberto agora (janela do botão flutuante).
  const { activeChatCampaignId } = useActiveChat()
  const wikiVisible = useFeature(WIKI_FEATURE).visible
  const graphVisible = useFeature(GRAPH_FEATURE).visible && wikiVisible
  const calendarVisible = useFeature(CALENDAR_FEATURE).visible
  const cronosVisible = useFeature(CRONOS_FEATURE).visible
  const genealogyVisible = useFeature(GENEALOGY_FEATURE).visible && wikiVisible
  const scenesFeature = useFeature(SCENES_FEATURE).visible && wikiVisible
  const chatOpen = campaign != null && activeChatCampaignId === campaign.id
  // Mesa ou transmissão no ar: o atalho do topo da Visão geral vira "Continuar sessão"
  const mesaLive = useMesaStream().live
  const screenLive = useScreenShare().live
  const liveNow = mesaLive || screenLive
  // Seção atual (visao-geral, membros...) — a troca de seção anima.
  const section = location.pathname.split('/')[3] ?? ''

  useEffect(() => {
    if (!campaignId || !user) return
    let cancelled = false
    async function load() {
      try {
        const data = await getCampaignWithRole(campaignId!, user!.id)
        if (cancelled) return
        if (!data) setError('Campanha não encontrada ou você não tem acesso a ela.')
        else setCampaign(data)
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Não foi possível carregar a campanha.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [campaignId, user, setCampaign])

  // Lembra a campanha e a seção: a página Campanhas oferece "Continuar de onde parou".
  useEffect(() => {
    if (campaign && user && !campaign.observer) rememberCampaign(user.id, campaign.id, section)
  }, [campaign, user, section])

  // Fecha o submenu da barra lateral ao sair da campanha.
  // (sair da campanha também solta a trava do dono fantasma)
  useEffect(() => () => { setCampaign(null); setGhostLock(false) }, [setCampaign])

  // ── Heartbeat de presença — atualiza a cada 60 segundos ──
  useEffect(() => {
    if (!campaign?.id) return
    const watching = !!campaign.observer
    // quem só observa (conta dev ou dono fantasma) não bate presença: não pode aparecer online pra ninguém, só olha se a sessão está aberta
    // depois de cada batida, pergunta ao banco se a sessão está aberta (mestre e jogador online juntos, ou horário marcado)
    const beat = () => { void (watching ? Promise.resolve() : touchCampaignPresence(campaign.id).catch(() => {})).then(() => refreshLiveSession(campaign.id)) }
    beat()
    // Só com a aba à vista (aba escondida não gasta chamada); ao voltar, avisa na hora.
    return visibleInterval(beat, 60_000)
  }, [campaign?.id, campaign?.observer])

  // ── Selo de chat não lido — some só com o chat aberto de fato. O
  // CampaignChatPanel marca como lida ao abrir e ao sair; aqui é só o
  // selo visual do submenu lateral. ──
  useEffect(() => {
    if (!campaign?.id || chatOpen) { setChatUnread(0); return }
    let cancelled = false
    async function refresh() {
      try {
        const count = await getChatUnreadCount(campaign!.id)
        if (!cancelled) setChatUnread(count)
      } catch { /* selo só deixa de atualizar, não quebra a tela */ }
    }
    // Pequena espera: ao fechar o chat, a marcação de "lida" ainda está a caminho.
    const first = setTimeout(refresh, 1500)
    const stopInterval = visibleInterval(() => { void refresh() }, 120_000)
    // Mensagem nova nesta campanha: o selo do botão do chat sobe na hora.
    const onMessage = (e: Event) => { if ((e as CustomEvent<string>).detail === campaign!.id) void refresh() }
    window.addEventListener(CHAT_MESSAGE_EVENT, onMessage)
    return () => {
      cancelled = true
      clearTimeout(first)
      stopInterval()
      window.removeEventListener(CHAT_MESSAGE_EVENT, onMessage)
    }
  }, [campaign?.id, chatOpen, setChatUnread])

  // ── Selo de mensagem privada não lida — selo separado do selo da mesa
  // acima; não zera ao simplesmente abrir a Sessão, só quando o
  // usuário entra em cada conversa privada específica dentro do chat ──
  useEffect(() => {
    if (!campaign?.id) { setPrivateUnread(0); return }
    let cancelled = false
    async function refresh() {
      try {
        const counts = await getPrivateUnreadCounts(campaign!.id)
        if (!cancelled) setPrivateUnread(Array.from(counts.values()).reduce((sum, n) => sum + n, 0))
      } catch { /* selo só deixa de atualizar, não quebra a tela */ }
    }
    refresh()
    const stopInterval = visibleInterval(() => { void refresh() }, 120_000)
    const onMessage = (e: Event) => { if ((e as CustomEvent<string>).detail === campaign!.id) void refresh() }
    window.addEventListener(CHAT_MESSAGE_EVENT, onMessage)
    return () => {
      cancelled = true
      stopInterval()
      window.removeEventListener(CHAT_MESSAGE_EVENT, onMessage)
    }
  }, [campaign?.id, setPrivateUnread])

  // Passado pro CampaignOverviewPanel — os atalhos de lá que hoje pedem
  // "ficha" precisam também escolher a sub-aba dentro da Sessão,
  // que não vive na URL — vai como state da navegação.
  function handleNavigate(tab: TabId, sessionSubTab?: SessionSubTabId) {
    navigate(
      `/campanhas/${campaignId}/${tab}`,
      sessionSubTab ? { state: { initialSessionSubTab: sessionSubTab } } : undefined,
    )
  }

  if (loading) {
    return (
      <div className="page">
        <div className="page__loading animate-fade-in">
          <Loader />
        </div>
      </div>
    )
  }

  if (error || !campaign) {
    return (
      <div className="page">
        <div className="page__feedback page__feedback--error animate-fade-up" role="alert">
          {error ?? 'Campanha não encontrada.'}
        </div>
        <Link to="/campanhas" className="btn btn-ghost" style={{ alignSelf: 'flex-start' }}>
          ← Voltar para campanhas
        </Link>
      </div>
    )
  }

  const sectionTitle = section === 'anotacoes'
    ? 'Anotações dos jogadores'
    : CAMPAIGN_SECTIONS.find((s) => s.id === section)?.label ?? 'Visão geral'
  const headerMeta = (
    <div className="campaign-area__header-meta">
      <span className="badge">{getSystemLabel(campaign.system)}</span>
      {STATUS_LABELS[getSystemStatus(campaign.system)] && (
        <span className={`system-status-badge system-status-badge--${getSystemStatus(campaign.system)}`}>
          {STATUS_LABELS[getSystemStatus(campaign.system)]}
        </span>
      )}
      <span className={`campaign-card-role campaign-card-role--${campaign.role} campaign-area__role`}>
        {campaign.observer ? 'Observador · só leitura' : formatRole(campaign.role)}
      </span>
      <span className={`campaign-status ${getCampaignStatusClass(campaign.status)}`}>
        {getCampaignStatusLabel(campaign.status)}
      </span>
      {!campaign.observer && <SessionLiveBadge campaignId={campaign.id} isMaster={campaign.role === 'master'} />}
      <FearCounter campaignId={campaign.id} isMaster={campaign.role === 'master' && !campaign.observer} />
    </div>
  )

  return (
    <div className={`page campaign-area-page campaign-area-page--${section || 'visao-geral'}${section === 'quadro' ? ' campaign-area-page--wide' : ''}`}>
      {/* A pergunta "a sessão acabou?" antes de fechar: só o mestre */}
      {campaign.role === 'master' && !campaign.observer && <SessionEndPrompt campaignId={campaign.id} />}
      {/* ── Cabeçalho ──
          Visão geral: a capa grande da campanha, com véu escuro e texto claro, título grande, selos e as duas
          entradas (Continuar sessão e Entrar no Vortable). Nas outras seções: uma faixa compacta (a capa e o
          nome já estão no menu da campanha). Os selos de sessão ao vivo e do Medo ficam nos dois. */}
      {section === 'visao-geral' ? (
        <header className="page__header campaign-area__page-header campaign-hero animate-fade-up">
          <div
            key={campaign.cover_url ?? 'sem-capa'}
            className={`campaign-hero__art anim-img-swap${campaign.cover_url ? '' : ' campaign-hero__art--empty'}`}
            style={campaign.cover_url ? { backgroundImage: `url(${campaign.cover_url})` } : undefined}
            aria-hidden="true"
          />
          <div className="campaign-hero__body">
            <Link to="/campanhas" className="page__back campaign-hero__back"><span className="page__back-arrow" aria-hidden="true">←</span> Campanhas</Link>
            {headerMeta}
            <h2 className="page__title campaign-hero__title">{campaign.name}</h2>
            {campaign.description && <p className="campaign-hero__pitch">{campaign.description}</p>}
            <div className="campaign-hero__actions">
              <Link to={`/campanhas/${campaign.id}/mesa-sessao`} className="btn btn-primary btn-lg">
                {liveNow ? 'Continuar sessão' : 'Abrir a Sessão'}
              </Link>
              {!campaign.observer && <VortableEnterButton campaign={campaign} className="btn btn-ghost btn-lg campaign-hero__vortable" />}
            </div>
          </div>
        </header>
      ) : (
        <header className="page__header campaign-area__page-header campaign-area__page-header--compact animate-fade-up">
          <div
            key={campaign.cover_url ?? 'sem-capa'}
            className={`campaign-area__cover anim-img-swap${campaign.cover_url ? '' : ' campaign-area__cover--empty'}`}
            style={campaign.cover_url ? { backgroundImage: `url(${campaign.cover_url})` } : undefined}
            aria-hidden="true"
          >
            {!campaign.cover_url && '◈'}
          </div>
          <div className="campaign-area__titles">
            <Link to={`/campanhas/${campaign.id}/visao-geral`} className="campaign-area__kicker">{campaign.name}</Link>
            <h2 className="page__title campaign-area__section-title">{sectionTitle}</h2>
          </div>
          {headerMeta}
        </header>
      )}

      <div key={section} className="anim-page">
        <Routes>
          <Route index element={<Navigate to={`/campanhas/${campaignId}/visao-geral`} replace />} />
          <Route
            path="visao-geral"
            element={<CampaignOverviewPanel campaign={campaign} onNavigate={handleNavigate} />}
          />
          <Route
            path="membros"
            element={<CampaignMembersPanel campaignId={campaign.id} userRole={campaign.role} currentUserId={user!.id} />}
          />
          <Route
            path="sessoes"
            element={<CampaignSessionsPanel campaignId={campaign.id} userRole={campaign.role} />}
          />
          <Route
            path="notas"
            element={<CampaignNotesPanel campaignId={campaign.id} currentUserId={user!.id} userRole={campaign.role} />}
          />
          <Route
            path="quadro"
            element={<BoardPanel campaign={campaign} />}
          />
          <Route
            path="wiki"
            element={wikiVisible ? <WikiPanel campaign={campaign} /> : <Navigate to={`/campanhas/${campaignId}/visao-geral`} replace />}
          />
          <Route
            path="grafo"
            element={graphVisible ? <GraphPanel campaign={campaign} /> : <Navigate to={`/campanhas/${campaignId}/visao-geral`} replace />}
          />
          <Route
            path="calendario"
            element={calendarVisible ? <CalendarPanel campaign={campaign} /> : <Navigate to={`/campanhas/${campaignId}/visao-geral`} replace />}
          />
          <Route
            path="cronos"
            element={cronosVisible ? <CronosPanel campaign={campaign} /> : <Navigate to={`/campanhas/${campaignId}/visao-geral`} replace />}
          />
          <Route
            path="genealogia"
            element={genealogyVisible ? <GenealogyPanel campaign={campaign} /> : <Navigate to={`/campanhas/${campaignId}/visao-geral`} replace />}
          />
          <Route
            path="cenas"
            element={scenesFeature && campaign.role === 'master' ? <ScenesPanel campaign={campaign} /> : <Navigate to={`/campanhas/${campaignId}/visao-geral`} replace />}
          />
          <Route
            path="anotacoes"
            element={campaign.role === 'master'
              ? <PlayerNotesPanel campaign={campaign} />
              : <Navigate to={`/campanhas/${campaignId}/visao-geral`} replace />}
          />
          <Route
            path="mesa-sessao"
            element={<SessionTablePanel campaign={campaign} currentUserId={user!.id} />}
          />
          <Route
            path="configuracoes"
            element={
              <CampaignSettingsPanel
                campaign={campaign}
                onCampaignUpdate={(updated) =>
                  setCampaign((prev) => prev ? { ...prev, ...updated } : prev)
                }
              />
            }
          />
          <Route path="*" element={<Navigate to={`/campanhas/${campaignId}/visao-geral`} replace />} />
        </Routes>
      </div>
    </div>
  )
}
