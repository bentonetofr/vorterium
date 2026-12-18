import { supabase } from '../../shared/lib/supabase'

export type DeleteMode = 'apagar' | 'anonimizar'

export interface AccountImpact {
  campaigns_mastered: number
  campaigns_with_players: number
  players_affected: number
}

/** A conta já confirmou ter 18 anos ou mais? `null` = não deu pra saber (rede, banco antigo): não trava o site. */
export async function getAdultStatus(userId: string): Promise<boolean | null> {
  const { data, error } = await supabase.from('profiles').select('adult_confirmed_at').eq('id', userId).maybeSingle()
  if (error || !data) return null
  return Boolean((data as { adult_confirmed_at: string | null }).adult_confirmed_at)
}

/** Grava a confirmação. Sem data, vale a declaração feita no cadastro por e-mail. A data NÃO é guardada. */
export async function confirmAdult(birthIso?: string): Promise<void> {
  const { error } = await supabase.rpc('confirm_adult', { p_birth_date: birthIso ?? null })
  if (error) throw new Error(error.message || 'Não foi possível confirmar sua idade.')
}

export async function getAccountImpact(): Promise<AccountImpact> {
  const { data, error } = await supabase.rpc('my_account_impact')
  if (error || !data) throw new Error('Não foi possível ver o que a exclusão afeta.')
  return data as AccountImpact
}

/** Apaga pela API de arquivos o que a pessoa enviou (tudo, ou só a foto de perfil ao anonimizar). Falha em silêncio: o que não sair fica órfão. */
export async function removeMyFiles(mode: DeleteMode): Promise<void> {
  const { data, error } = await supabase.rpc('my_storage_objects')
  if (error || !Array.isArray(data)) return
  const byBucket = new Map<string, string[]>()
  for (const row of data as { bucket_id: string; name: string }[]) {
    if (mode === 'anonimizar' && row.bucket_id !== 'avatars') continue
    byBucket.set(row.bucket_id, [...(byBucket.get(row.bucket_id) ?? []), row.name])
  }
  for (const [bucket, names] of byBucket) {
    for (let i = 0; i < names.length; i += 100) {
      await supabase.storage.from(bucket).remove(names.slice(i, i + 100)).catch(() => undefined)
    }
  }
}

export async function deleteMyAccount(mode: DeleteMode): Promise<void> {
  const { error } = await supabase.rpc('delete_my_account', { p_mode: mode })
  if (error) throw new Error(error.message || 'Não foi possível excluir a conta.')
}
