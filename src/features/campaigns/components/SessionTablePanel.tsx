import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { useLocation } from 'react-router-dom'
import { CampaignSheetPanel } from '../../sheets/components/CampaignSheetPanel'
import { CampaignActivityPanel } from '../../activity/components/CampaignActivityPanel'
import { InitiativeTrackerPanel } from '../../initiative/components/InitiativeTrackerPanel'
import { RulebookPanel, hasRulebook } from '../../rulebook/components/RulebookPanel'
import { BestiaryPanel } from '../../bestiary/components/BestiaryPanel'
import { TdaBestiaryPanel } from '../../sheets/terraDevastadaAdaptada/components/TdaBestiaryPanel'
import { VortableMesa } from '../../vortable/components/VortableMesa'
import { LoresPanel } from '../../lore/LoresPanel'
import { useMesaStream } from '../../mesa/MesaStreamProvider'
import { useScreenShare } from '../../mesa/screen/ScreenShareProvider'
import type { CampaignWithRole } from '../../../shared/types'
import type { SessionSubTabId } from '../campaignSections'
import { TabIndicator, useStableTabPanels, useTabDirection } from '../../../shared/components/TabIndicator'
import { TabVisibleProvider, readScroll, writeScroll } from '../../../shared/components/TabVisible'
import { useSwipe } from '../../../shared/lib/useSwipe'
import { useMediaQuery } from '../../../shared/lib/useMediaQuery'
import './SessionTablePanel.css'

interface SessionTablePanelProps {
  campaign:       CampaignWithRole
  currentUserId:  string
}

interface SubTab {
  id:    SessionSubTabId
  label: string
}

const SUB_TAB_ORDER: SessionSubTabId[] = ['mesa', 'ficha', 'atividade', 'iniciativa', 'bestiario', 'lores', 'livro']

interface NavigationState {
  initialSessionSubTab?: SessionSubTabId
}

export function SessionTablePanel({ campaign, currentUserId }: SessionTablePanelProps) {
  // Sub-aba não vive na URL (ver spec) — só estado local. O atalho "Ver
  // fichas" da Visão Geral manda a sub-aba inicial desejada via state da
  // navegação (CampaignAreaLayout.handleNavigate), lido só na primeira
  // renderização.
  const location = useLocation()
  const mesa = useMesaStream()
  const screen = useScreenShare()
  const showBestiary = campaign.role === 'master'
    && (campaign.system === 'altherium' || campaign.system === 'terra_devastada_adaptada')
  // Lores dos personagens: o mestre as lê todas num lugar só (Altherium e D&D).
  const showLores = campaign.role === 'master' && (campaign.system === 'altherium' || campaign.system === 'dnd5e')
  // Abas que essa pessoa tem nessa campanha — pedido de outra (ex.:
  // Bestiário pra jogador) cai na Ficha em vez de abrir um painel vazio.
  const available = (tab: SessionSubTabId | undefined): tab is SessionSubTabId =>
    tab != null &&
    (tab !== 'bestiario' || showBestiary) &&
    (tab !== 'lores' || showLores) &&
    (tab !== 'livro' || hasRulebook(campaign.system))
  // Com sessão ou transmissão rolando, a Sessão já abre na Mesa.
  const [activeSubTab, setActiveSubTab] = useState<SessionSubTabId>(() => {
    const wanted = (location.state as NavigationState | null)?.initialSessionSubTab
    return available(wanted) ? wanted : mesa.live || screen.live ? 'mesa' : 'ficha'
  })
  const tabDir = useTabDirection(SUB_TAB_ORDER, activeSubTab)
  const { tabsRef, selectTab: selectTabRaw, panelsStyle } = useStableTabPanels(setActiveSubTab)
  const panelsRef = useRef<HTMLDivElement>(null)

  // As abas (menos a Mesa) ficam montadas, escondidas, depois da primeira visita: ao voltar, estão exatamente onde a pessoa parou
  // (aba interna aberta, janelas, o que digitou, a página do livro). A rolagem da página também é guardada por aba.
  const visited = useRef(new Set<SessionSubTabId>())
  visited.current.add(activeSubTab)
  // Computador largo (≥ 1280 px) na Mesa: a Iniciativa e a Atividade (o registro) aparecem em colunas ao lado do palco,
  // os mesmos painéis das sub-abas, sem cópia (13.2, item 3). Abaixo disso, só as sub-abas.
  const wide = useMediaQuery('(min-width: 1280px)')
  const wideMesa = wide && activeSubTab === 'mesa'
  if (wideMesa) { visited.current.add('iniciativa'); visited.current.add('atividade') }
  const kept = (tab: SessionSubTabId) => activeSubTab === tab || visited.current.has(tab)
  const scrolls = useRef<Partial<Record<SessionSubTabId, number>>>({})
  const selectTab = (tab: SessionSubTabId) => {
    if (tab !== activeSubTab) scrolls.current[activeSubTab] = readScroll(panelsRef.current)
    selectTabRaw(tab)
  }
  const selectTabRef = useRef(selectTab)
  selectTabRef.current = selectTab
  useLayoutEffect(() => {
    const y = scrolls.current[activeSubTab]
    if (y != null) writeScroll(panelsRef.current, y)
  }, [activeSubTab])

  // Já na Sessão e chegou um novo pedido de sub-aba (ex.: "Assistir" do
  // aviso de transmissão): troca sem remontar a página.
  const handledLocationKey = useRef(location.key)
  useEffect(() => {
    if (location.key === handledLocationKey.current) return
    handledLocationKey.current = location.key
    const wanted = (location.state as NavigationState | null)?.initialSessionSubTab
    if (available(wanted)) selectTabRef.current(wanted)
  }, [location.key, location.state]) // eslint-disable-line react-hooks/exhaustive-deps

  // Mestre vê a ficha de vários jogadores nessa aba — plural só faz
  // sentido na visão dele; jogador só tem a própria ficha.
  const subTabs: SubTab[] = [
    { id: 'mesa',       label: 'Mesa' },
    { id: 'ficha',      label: campaign.role === 'master' ? 'Fichas' : 'Ficha' },
    { id: 'atividade',  label: 'Atividade' },
    { id: 'iniciativa', label: 'Iniciativa' },
    // Bestiário — só o mestre, em Altherium (as contas usam as fichas) e em Terra Devastada Adaptada.
    ...(showBestiary ? [{ id: 'bestiario' as const, label: 'Bestiário' }] : []),
    ...(showLores ? [{ id: 'lores' as const, label: 'Lores' }] : []),
    // Livro de regras — só nos sistemas que têm um (hoje, Altherium e DaggerHeart).
    ...(hasRulebook(campaign.system) ? [{ id: 'livro' as const, label: 'Livro' }] : []),
  ]

  // Celular: deslizar o dedo pro lado vai pra sub-aba vizinha (menos em cima
  // da Mesa e de qualquer coisa que já arrasta — ver useSwipe).
  useSwipe(panelsRef, (direction) => {
    const index = subTabs.findIndex((t) => t.id === activeSubTab)
    const next = subTabs[index + direction]
    if (next) selectTab(next.id)
  })

  return (
    <div className={`session-table${wideMesa ? ' session-table--wide' : ''}`} style={{ '--tab-dir': tabDir } as CSSProperties}>
      <nav ref={tabsRef} className="session-table__subtabs campaign-tabs" role="tablist" aria-label="Sessão">
        {subTabs.map((tab) => (
          <button
            key={tab.id}
            role="tab"
            aria-selected={activeSubTab === tab.id}
            aria-controls={`session-subtabpanel-${tab.id}`}
            className={`campaign-tab ${activeSubTab === tab.id ? 'campaign-tab--active' : ''}`}
            onClick={() => selectTab(tab.id)}
          >
            <span className="campaign-tab__label">
              {tab.label}
              {tab.id === 'mesa' && (mesa.live || screen.live) && <span className="campaign-tab__live" aria-label="ao vivo" />}
            </span>
          </button>
        ))}
        <TabIndicator activeKey={activeSubTab} />
      </nav>

      <div ref={panelsRef} className="session-table__panels" style={panelsStyle}>
      <div
        id="session-subtabpanel-mesa"
        role="tabpanel"
        hidden={activeSubTab !== 'mesa'}
        className="anim-tab-panel session-table__mesa"
      >
        {activeSubTab === 'mesa' && <VortableMesa campaign={campaign} />}
      </div>

      <div
        id="session-subtabpanel-ficha"
        role="tabpanel"
        hidden={activeSubTab !== 'ficha'}
        className="anim-tab-panel"
      >
        <TabVisibleProvider value={activeSubTab === 'ficha'}>
          {kept('ficha') && (
            <CampaignSheetPanel
              campaign={campaign}
              currentUserId={currentUserId}
            />
          )}
        </TabVisibleProvider>
      </div>

      <div
        id="session-subtabpanel-atividade"
        role="tabpanel"
        hidden={activeSubTab !== 'atividade' && !wideMesa}
        className={`anim-tab-panel${wideMesa ? ' session-table__side session-table__side--log' : ''}`}
      >
        <TabVisibleProvider value={activeSubTab === 'atividade' || wideMesa}>
          {kept('atividade') && (
            <CampaignActivityPanel
              campaignId={campaign.id}
              userRole={campaign.role}
            />
          )}
        </TabVisibleProvider>
      </div>

      <div
        id="session-subtabpanel-iniciativa"
        role="tabpanel"
        hidden={activeSubTab !== 'iniciativa' && !wideMesa}
        className={`anim-tab-panel${wideMesa ? ' session-table__side session-table__side--init' : ''}`}
      >
        <TabVisibleProvider value={activeSubTab === 'iniciativa' || wideMesa}>
          {kept('iniciativa') && (
            <InitiativeTrackerPanel
              campaignId={campaign.id}
              currentUserId={currentUserId}
              userRole={campaign.role}
              campaignSystem={campaign.system}
            />
          )}
        </TabVisibleProvider>
      </div>

      {showBestiary && (
        <div
          id="session-subtabpanel-bestiario"
          role="tabpanel"
          hidden={activeSubTab !== 'bestiario'}
          className="anim-tab-panel"
        >
          <TabVisibleProvider value={activeSubTab === 'bestiario'}>
            {kept('bestiario') && (campaign.system === 'terra_devastada_adaptada'
              ? <TdaBestiaryPanel campaignId={campaign.id} />
              : <BestiaryPanel campaign={campaign} />)}
          </TabVisibleProvider>
        </div>
      )}

      {showLores && (
        <div
          id="session-subtabpanel-lores"
          role="tabpanel"
          hidden={activeSubTab !== 'lores'}
          className="anim-tab-panel"
        >
          <TabVisibleProvider value={activeSubTab === 'lores'}>
            {kept('lores') && <LoresPanel campaign={campaign} />}
          </TabVisibleProvider>
        </div>
      )}

      <div
        id="session-subtabpanel-livro"
        role="tabpanel"
        hidden={activeSubTab !== 'livro'}
        className="anim-tab-panel"
      >
        <TabVisibleProvider value={activeSubTab === 'livro'}>
          {kept('livro') && <RulebookPanel system={campaign.system} />}
        </TabVisibleProvider>
      </div>
      </div>
    </div>
  )
}
