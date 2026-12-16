import { Suspense, useEffect, useState } from 'react'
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
import { Menu } from '../../shared/components/Menu'
import { getSystemLabel, formatRole } from '../../shared/utils/campaign'
import { useFeature } from '../../features/control/siteFeatures'
import { WIKI_FEATURE } from '../../features/wiki/wikiPure'
import { useUnseenChangelog } from '../../shared/constants/changelog'
import { SITE_NAV, TOOL_NAV, pageLabel, type NavItem } from '../navigation'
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

/** Trilho de ícones (computador): as páginas gerais do site. */
const RAIL_MAIN = [
  { to: '/campanhas',     label: 'Campanhas' },
  { to: '/minhas-fichas', label: 'Minhas fichas' },
  { to: '/atividade',     label: 'Atividade' },
] as const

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
  const unreadTotal = chatUnread + privateUnread
  const location = useLocation()
  const unseenNews = useUnseenChangelog()
  const inMore = MORE_PATHS.some((p) => location.pathname.startsWith(p))

  // Links extras da barra lateral. O de feedback leva junto a página de
  // onde a pessoa veio, pra dizer onde o problema aconteceu.
  function renderNavItem(item: NavItem) {
    return (
      <NavLink
        key={item.to}
        to={item.to}
        state={item.to === '/feedback' ? { from: pageLabel(location.pathname, campaign?.name) } : undefined}
        className={({ isActive }) => `sidebar__link ${isActive ? 'sidebar__link--active' : ''}`}
      >
        <span className="sidebar__link-icon"><NavIcon to={item.to} /></span>
        {item.label}
        {item.to === '/novidades' && unseenNews && <span className="sidebar__dot" aria-label="novidade" />}
      </NavLink>
    )
  }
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

  const displayName =
    (user?.user_metadata?.display_name as string | undefined) ??
    user?.email ??
    '-'
  const avatarUrl = user?.user_metadata?.avatar_url as string | undefined

  const initial = displayName.trim().charAt(0).toUpperCase()

  async function handleSignOut() {
    try { await signOut() } finally { navigate('/login', { replace: true }) }
  }

  return (
    <>
    <div className="private-layout">
      {/* ── Sidebar (desktop) ── */}
      <aside className="sidebar">
        <div className="sidebar__brand">
          <AppLogo size="sm" showText />
        </div>

        {user && (
          <Link to="/perfil" className="sidebar__user sidebar__user--link">
            <div className="sidebar__avatar" aria-hidden={avatarUrl ? undefined : true}>
              <AvatarImage src={avatarUrl} fallback={initial} className="anim-img-swap" />
            </div>
            <div className="sidebar__user-info">
              <span className="sidebar__user-name">{displayName}</span>
              {user.user_metadata?.display_name && (
                <span className="sidebar__user-email">{user.email}</span>
              )}
            </div>
          </Link>
        )}

        <button type="button" className="sidebar__search" onClick={openSearch} aria-label="Buscar no Vorterium (Ctrl+K)">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
          <span>Buscar</span>
          <kbd className="cmdk__kbd">Ctrl K</kbd>
        </button>

        <nav className="sidebar__nav">
          <NavLink
            to="/campanhas"
            className={({ isActive }) =>
              `sidebar__link ${isActive ? 'sidebar__link--active' : ''}`
            }
          >
            <span className="sidebar__link-icon"><NavIcon to="/campanhas" /></span>
            Campanhas
          </NavLink>
          <Collapse open={!!campaign}>
            {() => campaign && (
              <div className="sidebar__campaign-submenu">
                <CampaignSidebarSubmenu
                  campaignId={campaign.id}
                  chatUnread={chatUnread}
                  privateUnread={privateUnread}
                />
              </div>
            )}
          </Collapse>
          <NavLink
            to="/minhas-fichas"
            className={({ isActive }) =>
              `sidebar__link ${isActive ? 'sidebar__link--active' : ''}`
            }
          >
            <span className="sidebar__link-icon"><NavIcon to="/minhas-fichas" /></span>
            Minhas fichas
          </NavLink>
          <NavLink
            to="/atividade"
            className={({ isActive }) =>
              `sidebar__link ${isActive ? 'sidebar__link--active' : ''}`
            }
          >
            <span className="sidebar__link-icon"><NavIcon to="/atividade" /></span>
            Atividade
          </NavLink>
          <NavLink
            to="/perfil"
            className={({ isActive }) =>
              `sidebar__link ${isActive ? 'sidebar__link--active' : ''}`
            }
          >
            <span className="sidebar__link-icon"><NavIcon to="/perfil" /></span>
            Perfil
          </NavLink>

          <span className="sidebar__group">Ferramentas</span>
          {TOOL_NAV.map(renderNavItem)}

          <span className="sidebar__group">Vorterium</span>
          {SITE_NAV.map(renderNavItem)}
        </nav>

        <div className="sidebar__footer">
          <div className="sidebar__footer-actions">
            <SettingsButton />
            <button className="btn btn-ghost sidebar__signout" onClick={handleSignOut}>
              Sair
            </button>
          </div>

          {/* Links institucionais discretos */}
          <nav className="sidebar__legal" aria-label="Links institucionais">
            <Link to="/sobre"       className="sidebar__legal-link">Sobre</Link>
            <Link to="/termos"      className="sidebar__legal-link">Termos</Link>
            <Link to="/privacidade" className="sidebar__legal-link">Privacidade</Link>
          </nav>
        </div>
      </aside>

      {/* ── Topbar (mobile) ── */}
      <header className="topbar">
        <div className="topbar__row">
          <AppLogo size="sm" showText />
          <div className="topbar__actions">
            <button type="button" className="topbar__search" onClick={openSearch} aria-label="Buscar no Vorterium">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
            </button>
            <SettingsButton />
            <button
              className="topbar__btn"
              onClick={handleSignOut}
              aria-label="Sair da conta"
              title="Sair da conta"
            >
              <span aria-hidden="true">↩</span> Sair
            </button>
          </div>
        </div>

        {campaign && (
          <div className="topbar__campaign-row">
            <button
              type="button"
              className="topbar__campaign-toggle"
              onClick={() => setMobileCampaignMenuOpen((v) => !v)}
              aria-expanded={mobileCampaignMenuOpen}
            >
              <span className="topbar__campaign-name">{campaign.name}</span>
              <span className="topbar__campaign-chevron" aria-hidden="true">▼</span>
            </button>
            <Presence show={mobileCampaignMenuOpen} exitMs={180}>
              {(state) => (
                <div className="topbar__campaign-menu anim-drop" data-state={state}>
                  <CampaignSidebarSubmenu
                    campaignId={campaign.id}
                    chatUnread={chatUnread}
                    privateUnread={privateUnread}
                    onNavigate={() => setMobileCampaignMenuOpen(false)}
                  />
                </div>
              )}
            </Presence>
          </div>
        )}
      </header>

      <main className="private-layout__main">
        {observer && <ObserverGuard ghost={!!campaign?.ghost} />}
        <div key={pageKey} className="private-layout__page anim-page">
          {/* a página chega sob demanda; enquanto isso a barra lateral fica no lugar */}
          <Suspense fallback={<PageFallback />}>
            <Outlet />
          </Suspense>
        </div>
      </main>

      {/* ── Barra de navegação inferior (mobile) — mesmas seções da barra
          lateral, fixas no rodapé ao alcance do polegar. ── */}
      <nav className="bottom-nav" aria-label="Navegação principal">
        {BOTTOM_NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            state={item.to === '/mais' ? { from: pageLabel(location.pathname, campaign?.name) } : undefined}
            className={({ isActive }) =>
              `bottom-nav__link${isActive || (item.to === '/mais' && inMore) ? ' bottom-nav__link--active' : ''}`}
          >
            <span className="bottom-nav__icon" aria-hidden="true">
              <NavIcon to={item.to} size={22} />
              {item.to === '/mais' && unseenNews && <span className="bottom-nav__dot" aria-label="novidade" />}
            </span>
            <span className="bottom-nav__label">{item.label}</span>
          </NavLink>
        ))}
      </nav>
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
    <div className={`dice-fab-wrapper${compact ? ` site-tools${toolsFolded ? ' site-tools--folded' : ''}${toolsTucked ? ' site-tools--tucked' : ''}` : ''}`}>
      {!observer && (
        <FabToasts>
          <MesaLiveNotice />
          <SessionOpenNotice />
          <QteNotice />
          <NotificationPopup />
        </FabToasts>
      )}
      {compact && !panelOpen && (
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
          {!toolsOpen && unreadTotal > 0 && <span className="site-tools__badge">{unreadTotal > 99 ? '99+' : unreadTotal}</span>}
        </button>
      )}
      {!observer && <GameDockSlot />}
      {!observer && <ControlFab />}
      {/* o botão do dono fica também no modo observador (dono fantasma); pra qualquer outra conta ele nem existe (OwnerToolsFab confere no banco) */}
      <OwnerToolsFab />
      {!observer && <NudgeSync />}
      {!observer && <NotificationBell />}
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
