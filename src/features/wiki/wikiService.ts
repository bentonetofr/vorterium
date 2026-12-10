import { supabase } from '../../shared/lib/supabase'
import {
  cleanFacts, cleanTag, WIKI_BODY_MAX, WIKI_COVER_MAX_BYTES, WIKI_COVER_TYPES, WIKI_SUMMARY_MAX, WIKI_TAGS_MAX, WIKI_TITLE_MAX,
  type WikiEntry, type WikiFact, type WikiKind, type WikiLink,
} from './wikiPure'

// ────────────────────────────────────────────────────────
// Wiki do mundo — conversa com o banco. O mestre escreve; o jogador só
// recebe o que estiver "visível" (a regra é do banco, não da tela).
// ────────────────────────────────────────────────────────

const MIGRATION_HINT = 'Não foi possível acessar a Wiki. Confira se a migration 20240251 já rodou.'

interface RawEntry extends Omit<WikiEntry, 'facts'> { facts: unknown }

function mapEntry(raw: RawEntry): WikiEntry {
  const facts: WikiFact[] = Array.isArray(raw.facts)
    ? (raw.facts as unknown[]).flatMap((f) => {
        const o = f as { label?: unknown; value?: unknown } | null
        return o && typeof o === 'object' ? [{ label: String(o.label ?? ''), value: String(o.value ?? '') }] : []
      })
    : []
  return { ...raw, cover_url: raw.cover_url ?? null, tags: raw.tags ?? [], facts }
}

/** Todas as entradas que o usuário pode ver (o mestre, todas; o jogador, as visíveis). */
export async function listWikiEntries(campaignId: string): Promise<WikiEntry[]> {
  const { data, error } = await supabase
    .from('campaign_wiki_entries')
    .select('*')
    .eq('campaign_id', campaignId)
    .order('updated_at', { ascending: false })
    .limit(2100)
  if (error) throw new Error(MIGRATION_HINT)
  return ((data ?? []) as unknown as RawEntry[]).map(mapEntry)
}

export async function listWikiLinks(campaignId: string): Promise<WikiLink[]> {
  const { data, error } = await supabase
    .from('campaign_wiki_links')
    .select('*')
    .eq('campaign_id', campaignId)
    .limit(10000)
  if (error) throw new Error(MIGRATION_HINT)
  return (data ?? []) as WikiLink[]
}

/** Quais entradas têm segredo (só o mestre consegue ler; o jogador recebe lista vazia). */
export async function listSecretEntryIds(campaignId: string): Promise<Set<string>> {
  const { data, error } = await supabase
    .from('campaign_wiki_secrets')
    .select('entry_id, body')
    .eq('campaign_id', campaignId)
  if (error) return new Set()
  return new Set((data ?? []).filter((r) => (r.body as string).trim()).map((r) => r.entry_id as string))
}

export async function getSecret(entryId: string): Promise<string> {
  const { data, error } = await supabase
    .from('campaign_wiki_secrets')
    .select('body')
    .eq('entry_id', entryId)
    .maybeSingle()
  if (error) throw new Error('Não foi possível carregar o segredo.')
  return (data?.body as string | undefined) ?? ''
}

export async function createWikiEntry(campaignId: string, kind: WikiKind, title: string): Promise<WikiEntry> {
  const clean = title.trim().slice(0, WIKI_TITLE_MAX)
  if (!clean) throw new Error('Dê um nome para a entrada.')
  const { data, error } = await supabase
    .from('campaign_wiki_entries')
    .insert({ campaign_id: campaignId, kind, title: clean })
    .select('*')
    .single()
  if (error || !data) throw new Error(error?.code === '54000' ? 'A Wiki chegou ao limite de 2000 entradas.' : 'Não foi possível criar a entrada.')
  return mapEntry(data as unknown as RawEntry)
}

export interface WikiEntryPatch {
  kind?: WikiKind
  title?: string
  summary?: string
  body?: string
  tags?: string[]
  facts?: WikiFact[]
  published?: boolean
}

export async function updateWikiEntry(id: string, patch: WikiEntryPatch): Promise<WikiEntry> {
  const row: Record<string, unknown> = {}
  if (patch.kind !== undefined) row.kind = patch.kind
  if (patch.title !== undefined) {
    const t = patch.title.trim().slice(0, WIKI_TITLE_MAX)
    if (!t) throw new Error('A entrada precisa de um nome.')
    row.title = t
  }
  if (patch.summary !== undefined) row.summary = patch.summary.trim().slice(0, WIKI_SUMMARY_MAX)
  if (patch.body !== undefined) row.body = patch.body.slice(0, WIKI_BODY_MAX)
  if (patch.tags !== undefined) {
    const seen = new Set<string>()
    row.tags = patch.tags.map(cleanTag).filter((t) => {
      const k = t.toLowerCase()
      if (!t || seen.has(k)) return false
      seen.add(k)
      return true
    }).slice(0, WIKI_TAGS_MAX)
  }
  if (patch.facts !== undefined) row.facts = cleanFacts(patch.facts)
  if (patch.published !== undefined) row.published = patch.published
  const { data, error } = await supabase.from('campaign_wiki_entries').update(row).eq('id', id).select('*').single()
  if (error || !data) throw new Error('Não foi possível salvar a entrada.')
  return mapEntry(data as unknown as RawEntry)
}

export async function saveSecret(campaignId: string, entryId: string, body: string): Promise<void> {
  const text = body.slice(0, WIKI_BODY_MAX)
  if (!text.trim()) {
    const { error } = await supabase.from('campaign_wiki_secrets').delete().eq('entry_id', entryId)
    if (error) throw new Error('Não foi possível salvar o segredo.')
    return
  }
  // O banco confere (trigger) que a campanha é mesmo a da entrada.
  const { error } = await supabase
    .from('campaign_wiki_secrets')
    .upsert({ entry_id: entryId, body: text, campaign_id: campaignId }, { onConflict: 'entry_id' })
  if (error) throw new Error('Não foi possível salvar o segredo.')
}

export async function deleteWikiEntry(id: string): Promise<void> {
  const { error } = await supabase.from('campaign_wiki_entries').delete().eq('id', id)
  if (error) throw new Error('Não foi possível apagar a entrada.')
}

export async function setWikiPublished(ids: string[], published: boolean): Promise<void> {
  if (ids.length === 0) return
  const { error } = await supabase.from('campaign_wiki_entries').update({ published }).in('id', ids)
  if (error) throw new Error('Não foi possível mudar a visibilidade.')
}

export async function addWikiLink(campaignId: string, fromId: string, toId: string, relation: string): Promise<WikiLink> {
  const { data, error } = await supabase
    .from('campaign_wiki_links')
    .insert({ campaign_id: campaignId, from_id: fromId, to_id: toId, relation: relation.trim().slice(0, 60) })
    .select('*')
    .single()
  if (error || !data) {
    throw new Error(error?.code === '23505' ? 'Essas duas entradas já estão ligadas assim.' : 'Não foi possível criar a conexão.')
  }
  return data as WikiLink
}

export async function removeWikiLink(id: string): Promise<void> {
  const { error } = await supabase.from('campaign_wiki_links').delete().eq('id', id)
  if (error) throw new Error('Não foi possível remover a conexão.')
}

// ── Capa ────────────────────────────────────────────────
// Uma imagem por entrada no bucket wiki-covers, caminho "<campanha>/<entrada>".
// A imagem é reduzida aqui mesmo (no máximo 1000 px no lado maior, WebP) pra
// o cartão carregar rápido, e a URL é guardada na entrada.

const COVER_BUCKET = 'wiki-covers'
const COVER_MAX_SIDE = 1000

async function shrinkCover(file: File): Promise<Blob> {
  // GIF animado perde a animação ao reduzir: vai como está.
  if (file.type === 'image/gif') return file
  try {
    const bmp = await createImageBitmap(file)
    const scale = Math.min(1, COVER_MAX_SIDE / Math.max(bmp.width, bmp.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bmp.width * scale))
    canvas.height = Math.max(1, Math.round(bmp.height * scale))
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
    bmp.close?.()
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/webp', 0.86))
    return blob && blob.size < file.size ? blob : file
  } catch {
    return file
  }
}

/** Envia (ou troca) a capa e grava a URL na entrada. */
export async function uploadWikiCover(campaignId: string, entryId: string, file: File): Promise<WikiEntry> {
  if (!WIKI_COVER_TYPES.includes(file.type)) throw new Error('Escolha uma imagem JPG, PNG, WebP ou GIF.')
  if (file.size > WIKI_COVER_MAX_BYTES) throw new Error('A imagem deve ter no máximo 8 MB.')
  const blob = await shrinkCover(file)
  const path = `${campaignId}/${entryId}`
  const { error } = await supabase.storage.from(COVER_BUCKET).upload(path, blob, { upsert: true, cacheControl: '3600', contentType: blob.type || file.type })
  if (error) throw new Error('Não foi possível enviar a imagem. Confira se a migration 20240251 já rodou.')
  const { data } = supabase.storage.from(COVER_BUCKET).getPublicUrl(path)
  return setCover(entryId, `${data.publicUrl}?v=${Date.now()}`)
}

export async function removeWikiCover(campaignId: string, entryId: string): Promise<WikiEntry> {
  await supabase.storage.from(COVER_BUCKET).remove([`${campaignId}/${entryId}`])
  return setCover(entryId, null)
}

async function setCover(entryId: string, url: string | null): Promise<WikiEntry> {
  const { data, error } = await supabase.from('campaign_wiki_entries').update({ cover_url: url }).eq('id', entryId).select('*').single()
  if (error || !data) throw new Error('Não foi possível salvar a capa.')
  return mapEntry(data as unknown as RawEntry)
}
