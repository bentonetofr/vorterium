import { Suspense, useEffect, useRef, useState } from 'react'
import { Outlet, NavLink, Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../features/auth/AuthProvider'
import { SettingsButton } from '../../features/settings/SettingsButton'
import { ObserverGuard } from '../../features/dev/ObserverGuard'
import { useObserver } from '../../shared/lib/observer'
import { AppLogo }     from '../../shared/components/AppLogo'
import { AvatarImage } from '../../shared/components/AvatarImage'
import { NavIcon } from '../../shared/components/NavIcon'
import { PageFallback } from '../router/lazyPage'
import { SearchPalette, openSearch } from '../../features/search/SearchPalette'
import { DiceRollerProvider } from '../../features/dice/DiceRollerProvider'
import { DiceFab }            from '../../features/dice/components/DiceFab'
import { DndWatchRolls }      from '../../features/sheets/dnd/rolls/DndWatchRolls'
import { AltheriumWatchRolls } from '../../features/sheets/altherium/components/AltheriumWatchRolls'
import { DhWatchRolls } from '../../features/sheets/daggerheart/components/DhWatchRolls'
import { SettingsSync } from '../../features/settings/SettingsSync'
import { DhCheckNotice } from '../../features/sheets/daggerheart/components/DhCheckNotice'
import { DndCheckNotice }     from '../../features/sheets/dnd/rolls/DndCheckNotice'
import { PatchNotice }        from '../../features/patch/PatchNotice'
import { BetaGiftNotice }     from '../../features/patch/BetaGiftNotice'
import { UnlockHost }          from '../../features/collection/UnlockHost'
import { NotificationBell }   from '../../features/activity/components/NotificationBell'
import { ChatFab }            from '../../features/chat/components/ChatFab'
import { NotebookFab }        from '../../features/notebook/components/NotebookFab'
import { ControlFab }         from '../../features/control/ControlFab'
import { OwnerToolsFab }       from '../../features/owner/OwnerToolsFab'
import { NudgeSync }           from '../../features/owner/NudgeSync'
import { LivroHost }          from '../../features/livro/LivroHost'
import { GameDockSlot } from '../../features/livro/GameDock'
import { TorreHost }          from '../../features/torre/TorreHost'
import { ChatMessagePopup }   from '../../features/chat/components/ChatMessagePopup'
import { CritWolf }           from '../../features/dice/components/CritWolf'
import { NotificationPopup }  from '../../features/activity/components/NotificationPopup'
import { ActiveChatProvider }  from '../../features/chat/ActiveChatContext'
import { CurrentCampaignProvider, useCurrentCampaign } from '../../features/campaigns/CurrentCampaignContext'
import { CampaignSidebarSubmenu } from '../../features/campaigns/components/CampaignSidebarSubmenu'
import { RulebookHostProvider } from '../../features/rulebook/RulebookHost'
import { MesaStreamProvider } from '../../features/mesa/MesaStreamProvider'
import { MesaLiveNotice } from '../../features/mesa/components/MesaLiveNotice'
import { VortableFab } from '../../features/vortable/components/VortableFab'
import { DocumentOverlay } from '../../features/mesa/documents/DocumentOverlay'
import { DocumentsFab } from '../../features/mesa/documents/DocumentsFab'
import { AltheriumMasterFab } from '../../features/sheets/altherium/components/AltheriumMasterFab'
import { VortablePip } from '../../features/vortable/components/VortablePip'
import { ScreenShareProvider } from '../../features/mesa/screen/ScreenShareProvider'
import { QteProvider } from '../../features/qte/QteProvider'
import { QteNotice, QteOverlay } from '../../features/qte/QteOverlay'
import { usePip } from '../../features/vortable/pip/pipStore'
import { Presence } from '../../shared/components/Presence'
import { FabToasts } from '../../shared/components/FabToasts'
import { SessionOpenNotice } from '../../features/sessions/components/SessionOpenNotice'
import { Collapse } from '../../shared/components/Collapse'
import { COMPACT_QUERY, useMediaQuery } from '../../shared/lib/useMediaQuery'
import { useOpenFloatingPanel } from '../../shared/lib/floatingPanels'
import { useScrollingDown } from '../../shared/lib/useScrollingDown'
import { getSystemLabel, formatRole } from '../../shared/utils/campaign'
import { useFeature } from '../../features/control/siteFeatures'
import { WIKI_FEATURE } from '../../features/wiki/wikiPure'
import { useUnseenChangelog } from '../../shared/constants/changelog'
import { SITE_NAV, TOOL_NAV, pageLabel } from '../navigation'
import { SiteRail, CampaignNavHead } from './ShellParts'
import './PrivateLayout.css'

export function PrivateLayout() {
  // telinha do mestre aberta: é este layout que mantém a sessão ao vivo enquanto ele anda pelo site
  const pip = usePip()
  return (
    <ActiveChatProvider>
    <DiceRollerProvider>
    <CurrentCampaignProvider>
    <MesaStreamProvider announce={pip?.role === 'master'}>
    <ScreenShareProvider>
    <QteProvider>
    <RulebookHostProvider>
      <PrivateLayoutContent />
    </RulebookHostProvider>
    </QteProvider>
    </ScreenShareProvider>
    </MesaStreamProvider>
    </CurrentCampaignProvider>
    </DiceRollerProvider>
    </ActiveChatProvider>
  )
}

/** Doca do celular fora de uma campanha. Perfil mora no "Mais"; Ferramentas é o botão das ferramentas (dados, chat...). */
const BOTTOM_NAV_ITEMS = [
  { to: '/campanhas',     label: 'Campanhas' },
  { to: '/minhas-fichas', label: 'Fichas' },
  { to: '/atividade',     label: 'Atividade' },
] as const

/** Ícones da doca que não são páginas do site (Sessão, Wiki, Episódios, Ferramentas). */
function DockIcon({ name }: { name: 'sessao' | 'wiki' | 'episodios' | 'ferramentas' }) {
  const paths = {
    sessao: <><rect x="3" y="4.5" width="18" height="12" rx="1.5" /><path d="M8 20h8M12 16.5V20" /></>,
    wiki: <><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5z" /><path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z" /></>,
    episodios: <><rect x="4" y="5" width="16" height="15" rx="1.5" /><path d="M4 9.5h16M8.5 3v4M15.5 3v4" /></>,
    ferramentas: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
  }
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  )
}

/** Menu da campanha aberto ou recolhido (computador), lembrado neste navegador. */
const CAMPNAV_KEY = 'vorterium:menu-campanha-recolhido'
function readCampnavCollapsed(): boolean {
  try { return localStorage.getItem(CAMPNAV_KEY) === '1' } catch { return false }
}

/** Páginas que moram dentro do "Mais" no celular (acendem o botão dele). */
const MORE_PATHS = ['/mais', ...TOOL_NAV.map((i) => i.to), ...SITE_NAV.map((i) => i.to)]

// Precisa ser um componente separado de PrivateLayout: a barra lateral e
// a barra de topo mobile leem a campanha atual do contexto, e um
// componente não consegue consumir o Provider que ele mesmo cria no
// próprio retorno — só os descendentes dele conseguem.
function PrivateLayoutContent() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const { campaign, chatUnread, privateUnread } = useCurrentCampaign()
  // conta dev vendo a campanha: só leitura, sem avisos, dados, notas nem jogos (ver shared/lib/observer.ts)
  const observer = useObserver()
  const [mobileCampaignMenuOpen, setMobileCampaignMenuOpen] = useState(false)
  // menu da campanha (computador): a pessoa pode recolher pra sobrar tela (Sessão, Quadro)
  const [campnavCollapsed, setCampnavCollapsed] = useState(readCampnavCollapsed)
  function toggleCampnav() {
    setCampnavCollapsed((v) => {
      try { localStorage.setItem(CAMPNAV_KEY, v ? '0' : '1') } catch { /* sem armazenamento: vale até recarregar */ }
      return !v
    })
  }
  // a doca do celular aparece até 900 px; nela o botão das ferramentas vira um item da doca
  const docked = useMediaQuery('(max-width: 900px)')
  const wikiOn = useFeature(WIKI_FEATURE).visible
  // os botões "do canto" que pouca gente usa (joguinhos, controle, dono) ficam atrás de um "⋯" no computador
  const [moreFabsOpen, setMoreFabsOpen] = useState(false)
  // celular e tablet: os botões do canto (sino, dado, chat...) ficam recolhidos num só, pra não taparem formulários e botões
  const compact = useMediaQuery(COMPACT_QUERY)
  const [toolsOpen, setToolsOpen] = useState(false)
  const panelOpen = useOpenFloatingPanel()
  const toolsFolded = compact && !toolsOpen && !panelOpen
  // lendo (descendo a página) com as ferramentas fechadas: o botão encolhe pro canto e para de tapar o conteúdo
  const toolsTucked = useScrollingDown(toolsFolded) && toolsFolded
  // celular deitado (8.2): a barra de cima sai ao descer a página e volta ao subir; topo + doca fixos comiam 1/4 da altura
  const lyingPhone = useMediaQuery('(max-width: 900px) and (max-height: 500px) and (orientation: landscape)')
  const topbarHidden = useScrollingDown(lyingPhone) && lyingPhone
  const unreadTotal = chatUnread + privateUnread
  const location = useLocation()
  const unseenNews = useUnseenChangelog()
  const inMore = MORE_PATHS.some((p) => location.pathname.startsWith(p))

  // Chave da animação de troca de página: só as duas primeiras partes do
  // caminho — dentro de uma campanha (/campanhas/:id/...) quem anima a
  // troca de seção é o próprio CampaignAreaLayout.
  const pageKey = location.pathname.split('/').slice(0, 3).join('/')

  // Conta criada pelo Google: copia a foto pro armazenamento do site, uma vez (ver adoptAvatar.ts).
  const userId = user?.id
  useEffect(() => {
    if (!userId || observer) return
    void import('../../features/users/services/adoptAvatar').then((m) => m.adoptExternalAvatar()).catch(() => {})
  }, [userId, observer])

  // Menu da campanha (mobile) fecha sozinho ao sair da campanha.
  useEffect(() => { if (!campaign) setMobileCampaignMenuOpen(false) }, [campaign])

  // Folha do "Mais": Esc fecha e o foco volta para o botão que abriu (o mesmo jeito dos outros diálogos do site).
  const moreBtnRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!mobileCampaignMenuOpen) return
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      e.preventDefault()
      setMobileCampaignMenuOpen(false)
      moreBtnRef.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mobileCampaignMenuOpen])

  // "Pular para o conteúdo" (WCAG 2.4.1): leva o foco ao <main>, sem mexer no endereço.
  const mainRef = useRef<HTMLElement>(null)
  function skipToContent(e: React.MouseEvent<HTMLAnchorElement>) {
    e.preventDefault()
    mainRef.current?.focus()
  }

  const displayName =
    (user?.user_metadata?.display_name as string | undefined) ??
    user?.email ??
    '-'
  const avatarUrl = user?.user_metadata?.avatar_url as string | undefined

  const initial = displayName.trim().charAt(0).toUpperCase()

  async function handleSignOut() {
    try { await signOut() } finally { navigate('/login', { replace: true }) }
  }

  const campaignId = campaign?.id
  const feedbackFrom = pageLabel(location.pathname, campaign?.name)
  const campnavOpen = !!campaign && !campnavCollapsed
  const toolsBadge = !toolsOpen && unreadTotal > 0 ? (unreadTotal > 99 ? '99+' : String(unreadTotal)) : null
  const avatar = user && (
    <Link to="/perfil" className="rail__btn rail__avatar" aria-label={`Perfil de ${displayName}`}>
      <span className="sidebar__avatar" aria-hidden="true">
        <AvatarImage src={avatarUrl} fallback={initial} className="anim-img-swap" />
      </span>
      <span className="rail__tip" aria-hidden="true">{displayName}</span>
    </Link>
  )

  return (
    <>
    <div className={`private-layout${campaign ? ' private-layout--campaign' : ''}${campnavOpen ? ' private-layout--campnav' : ''}`}>
      <a href="#conteudo" className="skip-link" onClick={skipToContent}>Pular para o conteúdo</a>
      {/* ── Computador: trilho de ícones + (dentro de uma campanha) o menu da campanha ── */}
      <aside className="sidebar" aria-label="Navegação do site">
        <SiteRail
          unseenNews={unseenNews}
          feedbackFrom={feedbackFrom}
          campaign={campaign}
          campnavOpen={campnavOpen}
          onToggleCampnav={toggleCampnav}
          onSearch={openSearch}
          bell={!compact && !observer ? <NotificationBell /> : null}
          settings={<SettingsButton className="rail__btn rail__settings" />}
          avatar={avatar}
          onSignOut={() => { void handleSignOut() }}
        />
        {campaign && (
          <Collapse open={campnavOpen}>
            {() => (
              <nav id="campnav" className="campnav" aria-label={`Menu da campanha ${campaign.name}`}>
                <CampaignNavHead
                  name={campaign.name}
                  cover_url={campaign.cover_url}
                  system={getSystemLabel(campaign.system)}
                  role={campaign.observer ? 'só leitura' : formatRole(campaign.role).toLowerCase()}
                  onCollapse={toggleCampnav}
                />
                <div className="campnav__body">
                  <CampaignSidebarSubmenu campaignId={campaign.id} chatUnread={chatUnread} privateUnread={privateUnread} />
                </div>
              </nav>
            )}
          </Collapse>
        )}
      </aside>

      {/* ── Celular: barra de cima (marca, busca, configurações). "Sair" mora no Mais. ── */}
      <header className={`topbar${topbarHidden ? ' topbar--hidden' : ''}`}>
        <div className="topbar__row">
          <AppLogo size="sm" showText />
          <div className="topbar__actions">
            <button type="button" className="topbar__search" onClick={openSearch} aria-label="Buscar no Vorterium">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
            </button>
            <SettingsButton />
          </div>
        </div>
      </header>

      <main id="conteudo" ref={mainRef} tabIndex={-1} className="private-layout__main">
        {observer && <ObserverGuard ghost={!!campaign?.ghost} />}
        <div key={pageKey} className="private-layout__page anim-page">
          {/* a página chega sob demanda; enquanto isso a barra lateral fica no lugar */}
          <Suspense fallback={<PageFallback />}>
            <Outlet />
          </Suspense>
        </div>
      </main>

      {/* ── Celular: a doca. Dentro de uma campanha: Campanhas · Sessão · Wiki · Ferramentas · Mais (o menu da campanha);
          fora: Campanhas · Fichas · Atividade · Ferramentas · Mais. Os dados continuam na bolinha. ── */}
      <nav className="bottom-nav" aria-label="Navegação principal">
        {campaignId ? (
          <>
            <NavLink to="/campanhas" end className={({ isActive }) => `bottom-nav__link${isActive ? ' bottom-nav__link--active' : ''}`}>
              <span className="bottom-nav__icon" aria-hidden="true"><NavIcon to="/campanhas" size={22} /></span>
              <span className="bottom-nav__label">Campanhas</span>
            </NavLink>
            <NavLink to={`/campanhas/${campaignId}/mesa-sessao`} className={({ isActive }) => `bottom-nav__link${isActive ? ' bottom-nav__link--active' : ''}`}>
              <span className="bottom-nav__icon" aria-hidden="true"><DockIcon name="sessao" /></span>
              <span className="bottom-nav__label">Sessão</span>
            </NavLink>
            <NavLink to={`/campanhas/${campaignId}/${wikiOn ? 'wiki' : 'sessoes'}`} className={({ isActive }) => `bottom-nav__link${isActive ? ' bottom-nav__link--active' : ''}`}>
              <span className="bottom-nav__icon" aria-hidden="true"><DockIcon name={wikiOn ? 'wiki' : 'episodios'} /></span>
              <span className="bottom-nav__label">{wikiOn ? 'Wiki' : 'Episódios'}</span>
            </NavLink>
          </>
        ) : BOTTOM_NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `bottom-nav__link${isActive ? ' bottom-nav__link--active' : ''}`}
          >
            <span className="bottom-nav__icon" aria-hidden="true"><NavIcon to={item.to} size={22} /></span>
            <span className="bottom-nav__label">{item.label}</span>
          </NavLink>
        ))}
        {!observer && (
          <button
            type="button"
            className={`bottom-nav__link${toolsOpen ? ' bottom-nav__link--active' : ''}`}
            onClick={() => setToolsOpen((v) => !v)}
            aria-expanded={toolsOpen}
            aria-label={toolsOpen ? 'Fechar as ferramentas' : 'Ferramentas: chat, notificações, Vortable e mais'}
          >
            <span className="bottom-nav__icon" aria-hidden="true">
              <DockIcon name="ferramentas" />
              {toolsBadge && <span className="bottom-nav__badge">{toolsBadge}</span>}
            </span>
            <span className="bottom-nav__label">Ferramentas</span>
          </button>
        )}
        {campaign ? (
          <button
            type="button"
            className={`bottom-nav__link${mobileCampaignMenuOpen ? ' bottom-nav__link--active' : ''}`}
            ref={moreBtnRef}
            onClick={() => setMobileCampaignMenuOpen((v) => !v)}
            aria-expanded={mobileCampaignMenuOpen}
            aria-controls="dock-sheet"
          >
            <span className="bottom-nav__icon" aria-hidden="true">
              <NavIcon to="/mais" size={22} />
              {unseenNews && <span className="bottom-nav__dot" aria-label="novidade" />}
            </span>
            <span className="bottom-nav__label">Mais</span>
          </button>
        ) : (
          <NavLink
            to="/mais"
            state={{ from: feedbackFrom }}
            className={({ isActive }) => `bottom-nav__link${isActive || inMore ? ' bottom-nav__link--active' : ''}`}
          >
            <span className="bottom-nav__icon" aria-hidden="true">
              <NavIcon to="/mais" size={22} />
              {unseenNews && <span className="bottom-nav__dot" aria-label="novidade" />}
            </span>
            <span className="bottom-nav__label">Mais</span>
          </NavLink>
        )}
      </nav>

      {/* Folha de baixo do "Mais" dentro de uma campanha: o menu da campanha em grupos + o resto do site */}
      {campaign && (
        <Presence show={mobileCampaignMenuOpen} exitMs={180}>
          {(state) => (
            <>
              <div className="dock-sheet__scrim anim-fade" data-state={state} onClick={() => setMobileCampaignMenuOpen(false)} aria-hidden="true" />
              <div id="dock-sheet" className="dock-sheet anim-drop" data-state={state} role="dialog" aria-label={`Menu de ${campaign.name}`}>
                <CampaignNavHead
                  name={campaign.name}
                  cover_url={campaign.cover_url}
                  system={getSystemLabel(campaign.system)}
                  role={campaign.observer ? 'só leitura' : formatRole(campaign.role).toLowerCase()}
                />
                <CampaignSidebarSubmenu
                  campaignId={campaign.id}
                  chatUnread={chatUnread}
                  privateUnread={privateUnread}
                  onNavigate={() => setMobileCampaignMenuOpen(false)}
                />
                <Link to="/mais" state={{ from: feedbackFrom }} className="dock-sheet__more" onClick={() => setMobileCampaignMenuOpen(false)}>
                  Fichas, atividade, perfil e o resto do site
                  <span aria-hidden="true">›</span>
                </Link>
              </div>
            </>
          )}
        </Presence>
      )}
    </div>
    {!observer && <SettingsSync />}
    {!observer && <SearchPalette />}
    {!observer && <CritWolf />}
    <DndWatchRolls />
    <DhWatchRolls />
    <AltheriumWatchRolls />
    {!observer && <DndCheckNotice />}
    {!observer && <DhCheckNotice />}
    {!observer && <PatchNotice />}
    {!observer && <BetaGiftNotice />}
    {!observer && <UnlockHost />}
    {!observer && <VortablePip />}
    <DocumentOverlay />
    {!observer && <LivroHost />}
    {!observer && <TorreHost />}
    {!observer && <QteOverlay />}
    <div className={`dice-fab-wrapper${compact ? ` site-tools${toolsFolded ? ' site-tools--folded' : ''}${toolsTucked ? ' site-tools--tucked' : ''}` : ''}${docked ? ' site-tools--docked' : ''}`}>
      {!observer && (
        <FabToasts>
          <MesaLiveNotice />
          <SessionOpenNotice />
          <QteNotice />
          <NotificationPopup />
        </FabToasts>
      )}
      {/* celular: quem abre as ferramentas é o item da doca; tablet com toque (sem doca): o botão redondo de sempre */}
      {compact && !docked && !panelOpen && (
        <button
          type="button"
          className={`site-tools__toggle${toolsOpen ? ' site-tools__toggle--open' : ''}`}
          onClick={() => setToolsOpen((v) => !v)}
          aria-expanded={toolsOpen}
          aria-label={toolsOpen ? 'Fechar as ferramentas' : 'Abrir as ferramentas (dados, chat, notificações)'}
        >
          {toolsOpen ? '✕' : (
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          )}
          {toolsBadge && <span className="site-tools__badge">{toolsBadge}</span>}
        </button>
      )}
      {/* computador: joguinhos, controle e ferramentas do dono atrás de um "⋯" (some se não houver nenhum) */}
      {!compact && (
        <button
          type="button"
          className={`fab-more__toggle${moreFabsOpen ? ' fab-more__toggle--open' : ''}`}
          onClick={() => setMoreFabsOpen((v) => !v)}
          aria-expanded={moreFabsOpen}
          aria-label={moreFabsOpen ? 'Esconder os outros botões' : 'Mais botões: joguinhos e ferramentas'}
          title={moreFabsOpen ? 'Esconder' : 'Mais'}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.9" /><circle cx="12" cy="12" r="1.9" /><circle cx="19" cy="12" r="1.9" /></svg>
        </button>
      )}
      <div className={`fab-more${!compact && !moreFabsOpen && !panelOpen ? ' fab-more--closed' : ''}`}>
        {!observer && <GameDockSlot />}
        {!observer && <ControlFab />}
        {/* o botão do dono fica também no modo observador (dono fantasma); pra qualquer outra conta ele nem existe (OwnerToolsFab confere no banco) */}
        <OwnerToolsFab />
      </div>
      {!observer && <NudgeSync />}
      {/* computador: o sino mora no trilho; celular e tablet: aqui, junto das ferramentas */}
      {!observer && compact && <NotificationBell />}
      {!observer && <VortableFab mode="enter" />}
      {!observer && <DiceFab />}
      <ChatFab />
      {!observer && <NotebookFab />}
      <DocumentsFab />
      <AltheriumMasterFab />
      {!observer && <ChatMessagePopup />}
    </div>
    </>
  )
}
