// ────────────────────────────────────────────────────────
// Seções de navegação dentro de uma campanha — fonte única usada pelo
// submenu na barra lateral (PrivateLayout), pelo dropdown mobile, e
// pelas rotas-filhas em CampaignAreaLayout.
// ────────────────────────────────────────────────────────

export type TabId = 'visao-geral' | 'membros' | 'sessoes' | 'notas' | 'quadro' | 'wiki' | 'grafo' | 'calendario' | 'cronos' | 'genealogia' | 'cenas' | 'anotacoes' | 'mesa-sessao' | 'configuracoes'

/** Sub-abas dentro de "Sessão" (id mesa-sessao) — estado local (fora da URL), ver spec. */
export type SessionSubTabId = 'mesa' | 'ficha' | 'atividade' | 'iniciativa' | 'bestiario' | 'lores' | 'livro'

export interface CampaignSection {
  id: TabId
  label: string
}

export const CAMPAIGN_SECTIONS: CampaignSection[] = [
  { id: 'visao-geral',   label: 'Visão geral' },
  { id: 'mesa-sessao',   label: 'Sessão' },
  { id: 'membros',       label: 'Membros' },
  { id: 'sessoes',       label: 'Episódios' },
  { id: 'notas',         label: 'Notas' },
  { id: 'quadro',        label: 'Quadro' },
  { id: 'wiki',          label: 'Wiki' },
  { id: 'grafo',         label: 'Grafo' },
  { id: 'calendario',    label: 'Calendário' },
  { id: 'cronos',        label: 'Cronos' },
  { id: 'genealogia',    label: 'Genealogia' },
  { id: 'cenas',         label: 'Cenas' },
  { id: 'configuracoes', label: 'Configurações' },
]
