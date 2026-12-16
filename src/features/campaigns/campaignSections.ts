// ────────────────────────────────────────────────────────
// Seções de navegação dentro de uma campanha — fonte única usada pelo
// submenu na barra lateral (PrivateLayout), pelo dropdown mobile, e
// pelas rotas-filhas em CampaignAreaLayout.
// ────────────────────────────────────────────────────────

export type TabId = 'visao-geral' | 'membros' | 'sessoes' | 'notas' | 'quadro' | 'wiki' | 'grafo' | 'calendario' | 'cronos' | 'genealogia' | 'cenas' | 'anotacoes' | 'mesa-sessao' | 'configuracoes'

/** Sub-abas dentro de "Sessão" (id mesa-sessao) — estado local (fora da URL), ver spec. */
export type SessionSubTabId = 'mesa' | 'ficha' | 'atividade' | 'iniciativa' | 'bestiario' | 'lores' | 'livro'

/** Grupo do menu da campanha (barra lateral e folha "Mais" do celular). */
export type CampaignSectionGroup = 'jogar' | 'mundo' | 'registro' | 'config'

export interface CampaignSection {
  id: TabId
  label: string
  group: CampaignSectionGroup
}

/** Títulos dos grupos, na ordem em que aparecem. Configurações vem por último, sem título. */
export const CAMPAIGN_SECTION_GROUPS: { id: CampaignSectionGroup; label: string }[] = [
  { id: 'jogar',    label: 'Jogar' },
  { id: 'mundo',    label: 'Mundo' },
  { id: 'registro', label: 'Registro' },
  { id: 'config',   label: 'Campanha' },
]

// Ordem = ordem do menu (agrupado). A busca e o "Continuar de onde parou" leem daqui também.
export const CAMPAIGN_SECTIONS: CampaignSection[] = [
  { id: 'visao-geral',   label: 'Visão geral',   group: 'jogar' },
  { id: 'mesa-sessao',   label: 'Sessão',        group: 'jogar' },
  { id: 'membros',       label: 'Membros',       group: 'jogar' },
  { id: 'wiki',          label: 'Wiki',          group: 'mundo' },
  { id: 'cenas',         label: 'Cenas',         group: 'mundo' },
  { id: 'grafo',         label: 'Grafo',         group: 'mundo' },
  { id: 'genealogia',    label: 'Genealogia',    group: 'mundo' },
  { id: 'calendario',    label: 'Calendário',    group: 'mundo' },
  { id: 'cronos',        label: 'Cronos',        group: 'mundo' },
  { id: 'sessoes',       label: 'Episódios',     group: 'registro' },
  { id: 'notas',         label: 'Notas',         group: 'registro' },
  { id: 'quadro',        label: 'Quadro',        group: 'registro' },
  { id: 'configuracoes', label: 'Configurações', group: 'config' },
]
