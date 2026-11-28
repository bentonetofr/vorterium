import { supabase } from '../../../../shared/lib/supabase'
import { normalizeSheet } from '../model/defaults'
import type { DhSheetData } from '../model/types'

// ────────────────────────────────────────────────────────
// Backups da ficha de DaggerHeart (dh_sheet_backups, migration 20240241): cópias guardadas na conta do jogador. A RLS deixa
// cada um ver, criar e apagar só os seus, então aqui não precisa filtrar por usuário (o dono entra pelo `default auth.uid()`).
// ────────────────────────────────────────────────────────

const TABLE = 'dh_sheet_backups'

export interface DhBackup {
  id: string
  campaign_id: string | null
  campaign_name: string | null
  character_name: string | null
  label: string
  data: DhSheetData
  created_at: string
}

interface Row extends Omit<DhBackup, 'data'> { data: unknown }

const fromRow = (r: Row): DhBackup => ({ ...r, data: normalizeSheet(r.data) })

export async function listBackups(): Promise<DhBackup[]> {
  const { data, error } = await supabase.from(TABLE).select('*').order('created_at', { ascending: false })
  if (error) throw new Error('Não foi possível carregar os backups. Confira se a migration 20240241 já rodou.')
  return ((data ?? []) as Row[]).map(fromRow)
}

export interface NewBackup {
  campaignId: string | null
  campaignName: string | null
  /** Anotação do jogador ("Antes de refazer", "Importado"...); vazio usa só o nome do personagem. */
  label?: string
  data: DhSheetData
}

export async function createBackup(input: NewBackup): Promise<DhBackup> {
  const { data, error } = await supabase
    .from(TABLE)
    .insert({
      campaign_id: input.campaignId,
      campaign_name: input.campaignName,
      character_name: input.data.name.trim() || null,
      label: input.label ?? '',
      data: input.data,
    })
    .select('*')
    .single()
  if (error) {
    if (error.message?.includes('LIMITE_BACKUPS')) throw new Error('Você já tem 30 backups. Apague algum para guardar outro.')
    throw new Error('Não foi possível guardar o backup. Confira se a migration 20240241 já rodou.')
  }
  return fromRow(data as Row)
}

export async function deleteBackup(id: string): Promise<void> {
  const { error } = await supabase.from(TABLE).delete().eq('id', id)
  if (error) throw new Error('Não foi possível apagar o backup.')
}
