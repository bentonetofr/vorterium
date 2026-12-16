import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { CAMPAIGN_SECTIONS, CAMPAIGN_SECTION_GROUPS, type CampaignSectionGroup } from '../campaignSections'
import { useAuth } from '../../auth/AuthProvider'
import { useMesaStream } from '../../mesa/MesaStreamProvider'
import { useScreenShare } from '../../mesa/screen/ScreenShareProvider'
import { useCurrentCampaign } from '../CurrentCampaignContext'
import { useCampaignNotebookAuthors } from '../../notebook/services/notebookService'
import { useFeature } from '../../control/siteFeatures'
import { WIKI_FEATURE } from '../../wiki/wikiPure'
import { GRAPH_FEATURE } from '../../wiki/graphPure'
import { GENEALOGY_FEATURE } from '../../genealogy/genealogyPure'
import { SCENES_FEATURE } from '../../scenes/scenesPure'
import { CALENDAR_FEATURE, CRONOS_FEATURE } from '../../chronicle/chroniclePure'

interface CampaignSidebarSubmenuProps {
  campaignId: string
  chatUnread: number
  privateUnread: number
  /** Chamado ao clicar num item — o dropdown mobile usa isso pra se fechar sozinho. */
  onNavigate?: () => void
}

/** Lista de seções da campanha — reaproveitada no acordeão da barra lateral (desktop) e no menu suspenso da barra de topo (mobile). */
export function CampaignSidebarSubmenu({ campaignId, chatUnread, privateUnread, onNavigate }: CampaignSidebarSubmenuProps) {
  const { live: vortableLive } = useMesaStream()
  const screenLive = useScreenShare().live
  const live = vortableLive || screenLive
  const { campaign } = useCurrentCampaign()
  // Cadernos dos jogadores (ex.: "Anotações da Bruna") — só o mestre vê.
  const notebooks = useCampaignNotebookAuthors(campaignId, campaign?.id === campaignId && campaign.role === 'master')
  const wikiVisible = useFeature(WIKI_FEATURE).visible
  // O grafo lê a Wiki: só aparece onde a Wiki também aparece.
  const graphVisible = useFeature(GRAPH_FEATURE).visible && wikiVisible
  const calendarVisible = useFeature(CALENDAR_FEATURE).visible
  const cronosVisible = useFeature(CRONOS_FEATURE).visible
  // A árvore lê as conexões da Wiki: só aparece onde a Wiki também aparece.
  const genealogyVisible = useFeature(GENEALOGY_FEATURE).visible && wikiVisible
  // As cenas puxam cartões da Wiki e são só do mestre.
  const scenesVisible = useFeature(SCENES_FEATURE).visible && wikiVisible && campaign?.id === campaignId && campaign.role === 'master'
  const notebookLabel = notebooks.length === 1 ? notebooks[0].title : 'Anotações dos jogadores'
  // Grupos começam abertos; o que a pessoa fecha fica lembrado neste navegador (por conta).
  const { user } = useAuth()
  const groupsKey = `vorterium:menu-campanha:${user?.id ?? 'anon'}`
  const [closed, setClosed] = useState<CampaignSectionGroup[]>(() => readClosedGroups(groupsKey))
  function toggleGroup(id: CampaignSectionGroup) {
    setClosed((cur) => {
      const next = cur.includes(id) ? cur.filter((g) => g !== id) : [...cur, id]
      try { localStorage.setItem(groupsKey, JSON.stringify(next)) } catch { /* sem armazenamento: vale até recarregar */ }
      return next
    })
  }
  const renderSection = (section: (typeof CAMPAIGN_SECTIONS)[number]) => (
        <NavLink
          key={section.id}
          to={`/campanhas/${campaignId}/${section.id}`}
          className={({ isActive }) =>
            `campaign-submenu__item${isActive ? ' campaign-submenu__item--active' : ''}`
          }
          onClick={onNavigate}
        >
          <span className="campaign-submenu__label">{section.label}</span>
          {section.id === 'mesa-sessao' && live && (
            <span className="campaign-submenu__live" title="Ao vivo na Mesa">ao vivo</span>
          )}
          {section.id === 'mesa-sessao' && chatUnread > 0 && (
            <span className="campaign-submenu__badge">{chatUnread > 99 ? '99+' : chatUnread}</span>
          )}
          {section.id === 'mesa-sessao' && privateUnread > 0 && (
            <span className="campaign-submenu__badge campaign-submenu__badge--private" title="Mensagem privada não lida">
              {privateUnread > 99 ? '99+' : privateUnread}
            </span>
          )}
        </NavLink>
  )
  const visible = CAMPAIGN_SECTIONS.filter((s) => (s.id !== 'wiki' || wikiVisible) && (s.id !== 'grafo' || graphVisible) && (s.id !== 'calendario' || calendarVisible) && (s.id !== 'cronos' || cronosVisible) && (s.id !== 'genealogia' || genealogyVisible) && (s.id !== 'cenas' || scenesVisible))
  return (
    <div className="campaign-submenu">
      {CAMPAIGN_SECTION_GROUPS.map((group) => {
        const items = visible.filter((s) => s.group === group.id)
        // Anotações dos jogadores (só o mestre) entram no fim do Registro.
        const notebookLink = group.id === 'registro' && notebooks.length > 0 && (
          <NavLink
            key="anotacoes"
            to={`/campanhas/${campaignId}/anotacoes`}
            className={({ isActive }) => `campaign-submenu__item${isActive ? ' campaign-submenu__item--active' : ''}`}
            onClick={onNavigate}
          >
            <span className="campaign-submenu__label">{notebookLabel}</span>
          </NavLink>
        )
        if (items.length === 0 && !notebookLink) return null
        // Configurações vem por último, sozinha, sem título de grupo.
        if (group.id === 'config') return <div key={group.id} className="campaign-submenu__tail">{items.map(renderSection)}</div>
        const open = !closed.includes(group.id)
        const listId = `campaign-submenu-${group.id}${onNavigate ? '-m' : ''}`
        return (
          <div key={group.id} className="campaign-submenu__group">
            <button
              type="button"
              className="campaign-submenu__group-head"
              aria-expanded={open}
              aria-controls={listId}
              onClick={() => toggleGroup(group.id)}
            >
              <span>{group.label}</span>
              <svg className="campaign-submenu__chev" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
            </button>
            <div id={listId} className="campaign-submenu__items" hidden={!open}>
              {items.map(renderSection)}
              {notebookLink}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function readClosedGroups(key: string): CampaignSectionGroup[] {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? '[]') as unknown
    return Array.isArray(raw) ? raw.filter((g): g is CampaignSectionGroup => typeof g === 'string') : []
  } catch { return [] }
}
