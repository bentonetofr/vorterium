import type { BoardItem } from '../board/services/boardService'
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
