import { newId } from '../board/boardGeometry'
import { sceneBoardId, type BoardItem } from '../board/services/boardService'
import { WIKI_KINDS, type WikiEntry, type WikiKind } from '../wiki/wikiPure'

// ────────────────────────────────────────────────────────
// Cenas: tudo que é conta, sem tela e sem banco. Os sete espaços que toda cena
// nasce com, a lista de cenas filtrada e a busca no painel da Wiki.
// ────────────────────────────────────────────────────────

export const SCENES_FEATURE = 'cenas'

export type SceneStatus = 'rascunho' | 'pronta' | 'jogada'

export const SCENE_STATUSES: { id: SceneStatus; label: string }[] = [
  { id: 'rascunho', label: 'Rascunho' },
  { id: 'pronta',   label: 'Pronta' },
  { id: 'jogada',   label: 'Jogada' },
]

export function statusLabel(status: string): string {
  return SCENE_STATUSES.find((s) => s.id === status)?.label ?? status
}

export interface SceneSlot {
  key:   string
  title: string
  color: string
  x: number; y: number; w: number; h: number
}

/** Os sete espaços de uma cena, em três fileiras (unidades do quadro). */
export const SCENE_SLOTS: SceneSlot[] = [
  { key: 'palco',         title: 'Palco · onde e quando',            color: '#60a5fa', x: 0,    y: 0,   w: 520,  h: 380 },
  { key: 'elenco',        title: 'Elenco · quem está na cena',       color: '#ffc174', x: 560,  y: 0,   w: 880,  h: 380 },
  { key: 'em-jogo',       title: 'Em jogo · o que se ganha ou perde', color: '#f87171', x: 1480, y: 0,   w: 520,  h: 380 },
  { key: 'segredos',      title: 'Segredos e pistas',                color: '#c084fc', x: 0,    y: 420, w: 520,  h: 380 },
  { key: 'caminhos',      title: 'Caminhos · se… então…',            color: '#4ade80', x: 560,  y: 420, w: 880,  h: 380 },
  { key: 'consequencias', title: 'Consequências · o que muda depois', color: '#fb923c', x: 1480, y: 420, w: 520,  h: 380 },
  { key: 'anotacoes',     title: 'Anotações livres',                 color: '#94a3b8', x: 0,    y: 840, w: 2000, h: 300 },
]

/** As sete molduras de uma cena nova (já com id, prontas pra salvar no quadro dela). */
export function buildSceneFrames(campaignId: string, sceneId: string, userId: string): BoardItem[] {
  const now = new Date().toISOString()
  return SCENE_SLOTS.map((s) => ({
    id: newId(), campaign_id: campaignId, board: sceneBoardId(sceneId), kind: 'frame' as const,
    x: s.x, y: s.y, w: s.w, h: s.h, z: -1,
    data: { title: s.title, color: s.color, slot: s.key },
    locked: false, created_by: userId, updated_by: userId, updated_at: now,
  }))
}

/** Busca no painel da Wiki: por tipo e por texto (nome, resumo e etiquetas, sem acento). */
export function filterWikiForScene(entries: WikiEntry[], query: string, kind: WikiKind | 'todos'): WikiEntry[] {
  const norm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  const q = norm(query.trim())
  return entries
    .filter((e) => kind === 'todos' || e.kind === kind)
    .filter((e) => !q || norm(`${e.title} ${e.summary} ${e.tags.join(' ')}`).includes(q))
    .sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'))
}

/** Tipos da Wiki que existem nas entradas, na ordem do catálogo (pros filtros). */
export function kindsPresent(entries: WikiEntry[]): WikiKind[] {
  const have = new Set(entries.map((e) => e.kind))
  return WIKI_KINDS.map((k) => k.id).filter((id) => have.has(id))
}

/** Cena que já aponta pra outras: ids de cena citados por cartões 'cena' dos itens. */
export function linkedSceneIds(items: Pick<BoardItem, 'kind' | 'data'>[]): string[] {
  const out = new Set<string>()
  for (const it of items) if (it.kind === 'cena' && it.data.sceneId) out.add(it.data.sceneId)
  return [...out]
}
