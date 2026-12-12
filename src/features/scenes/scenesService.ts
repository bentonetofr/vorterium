import { supabase } from '../../shared/lib/supabase'
import type { SceneStatus } from './scenesPure'
import { normalizeContent, type SceneContent } from './scenesModel'

// ────────────────────────────────────────────────────────
// Cenas da campanha (tabela campaign_scenes, migration 20240255). Só os mestres
// leem e gravam (a RLS garante). Os itens da cena moram no Quadro, em
// campaign_board_items com board = 'cena:<id>'.
// ────────────────────────────────────────────────────────

export interface Scene {
  id:          string
  campaign_id: string
  title:       string
  status:      SceneStatus
  position:    number
  seeded:      boolean
  content:     SceneContent
  created_at:  string
  updated_at:  string
}

const COLUMNS = 'id, campaign_id, title, status, position, seeded, content, created_at, updated_at'

/** A tabela ainda não existe (migration não rodada). */
export function isMissingScenesTable(error: { code?: string; message?: string } | null): boolean {
  return !!error && (error.code === '42P01' || error.code === 'PGRST205' || /campaign_scenes/.test(error.message ?? ''))
}

export class ScenesMigrationError extends Error {
  constructor() { super('Falta rodar a migration 20240255 (cenas) no Supabase.') }
}

export async function listScenes(campaignId: string): Promise<Scene[]> {
  const { data, error } = await supabase
    .from('campaign_scenes')
    .select(COLUMNS)
    .eq('campaign_id', campaignId)
    .order('position', { ascending: true })
    .order('created_at', { ascending: true })
  if (error) {
    if (isMissingScenesTable(error)) throw new ScenesMigrationError()
    if (error.code === '42703' || /content/.test(error.message ?? '')) throw new Error('Falta rodar a migration 20240257 (conteúdo das cenas) no Supabase.')
    throw new Error('Não foi possível carregar as cenas.')
  }
  return ((data ?? []) as unknown as (Omit<Scene, 'content'> & { content: unknown })[]).map((s) => ({ ...s, content: normalizeContent(s.content) }))
}

export async function createScene(campaignId: string, title: string, position: number): Promise<Scene> {
  const { data, error } = await supabase
    .from('campaign_scenes')
    .insert({ campaign_id: campaignId, title: title.trim() || 'Cena nova', position })
    .select(COLUMNS)
    .single()
  if (error || !data) throw new Error('Não foi possível criar a cena.')
  const row = data as unknown as Omit<Scene, 'content'> & { content: unknown }
  return { ...row, content: normalizeContent(row.content) }
}

export async function updateScene(id: string, patch: Partial<Pick<Scene, 'title' | 'status' | 'position' | 'seeded' | 'content'>>): Promise<void> {
  const { error } = await supabase.from('campaign_scenes').update(patch).eq('id', id)
  if (error) throw new Error('Não foi possível salvar a cena.')
}

export async function deleteScene(id: string): Promise<void> {
  const { error } = await supabase.from('campaign_scenes').delete().eq('id', id)
  if (error) throw new Error('Não foi possível apagar a cena.')
}
