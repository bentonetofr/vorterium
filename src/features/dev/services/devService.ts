import { useEffect, useState } from 'react'
import { supabase } from '../../../shared/lib/supabase'
import { setObserver } from '../../../shared/lib/observer'

// ────────────────────────────────────────────────────────
// Painel do desenvolvedor. A conta dev (tabela app_developers, só pelo
// SQL Editor) LÊ tudo pelas policies "dev: le tudo"; a única escrita é o
// status do feedback. Tudo aqui é leitura, fora setFeedbackStatus.
// ────────────────────────────────────────────────────────

// ── Quem é dev ──────────────────────────────────────────

const devCache = new Map<string, Promise<boolean>>()

/** A conta logada é de desenvolvedor? (Sem a migration, sempre false.) */
export function checkIsDeveloper(userId: string): Promise<boolean> {
  let cached = devCache.get(userId)
  if (!cached) {
    cached = Promise.resolve(supabase.rpc('is_developer'))
      .then(({ data, error }) => !error && data === true)
      .catch(() => false)
      // conta dev = observadora: no site dos jogadores ela só lê (ver observer.ts)
      .then((dev) => { if (dev) setObserver(true); return dev })
    devCache.set(userId, cached)
  }
  return cached
}

/** undefined enquanto confere; depois true/false. */
export function useIsDeveloper(userId: string | null | undefined): boolean | undefined {
  const [state, setState] = useState<{ id: string; dev: boolean } | null>(null)
  useEffect(() => {
    if (!userId) return
    let alive = true
    void checkIsDeveloper(userId).then((dev) => { if (alive) setState({ id: userId, dev }) })
    return () => { alive = false }
  }, [userId])
  if (!userId) return false
  return state?.id === userId ? state.dev : undefined
}

export function forgetDeveloperCheck() {
  devCache.clear()
  setObserver(false)
}

// ── Visão geral ─────────────────────────────────────────

export interface DevOverview {
  users: number
  users_7d: number
  active_24h: number
  online_now: number
  campaigns: number
  campaigns_by_system: Record<string, number>
  sheets: number
  messages: number
  messages_24h: number
  rolls: number
  rolls_24h: number
  documents: number
  feedback_new: number
}

export async function getOverview(): Promise<DevOverview> {
  const { data, error } = await supabase.rpc('dev_overview')
  if (error || !data) throw new Error('Não foi possível carregar os números.')
  return data as DevOverview
}

// ── Usuários ────────────────────────────────────────────

export interface DevUser {
  id: string
  display_name: string
  email: string
  avatar_url: string | null
  provider: string | null
  created_at: string
  last_sign_in_at: string | null
  campaigns: number
}

export async function listUsers(): Promise<DevUser[]> {
  const { data, error } = await supabase.rpc('dev_list_users')
  if (error) throw new Error('Não foi possível carregar os usuários.')
  return (data ?? []) as DevUser[]
}

export type DevRecord = Record<string, unknown>

const LIST_LIMIT = 300

// ── Feedback ────────────────────────────────────────────

export type FeedbackStatus = 'novo' | 'lido' | 'resolvido'

export interface DevFeedback {
  id: string
  kind: 'problema' | 'sugestao' | 'outro'
  message: string
  page: string | null
  app_version: string | null
  user_agent: string | null
  image_path: string | null
  status: FeedbackStatus
  created_at: string
  author: { id: string; display_name: string; email: string } | null
  imageUrl: string | null
}

export async function listFeedback(): Promise<DevFeedback[]> {
  const { data, error } = await supabase
    .from('site_feedback')
    .select('id, kind, message, page, app_version, user_agent, image_path, status, created_at, author:profiles(id, display_name, email)')
    .order('created_at', { ascending: false })
    .limit(LIST_LIMIT)
  if (error) throw new Error('Não foi possível carregar o feedback.')
  const rows = (data ?? []) as unknown as Omit<DevFeedback, 'imageUrl'>[]

  const paths = rows.map((r) => r.image_path).filter((p): p is string => !!p)
  const urls = new Map<string, string>()
  if (paths.length > 0) {
    const { data: signed } = await supabase.storage.from('feedback-images').createSignedUrls(paths, 60 * 60)
    for (const s of signed ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl)
  }
  return rows.map((r) => ({ ...r, imageUrl: r.image_path ? urls.get(r.image_path) ?? null : null }))
}

/** A única alteração que o desenvolvedor pode fazer. */
export async function setFeedbackStatus(id: string, status: FeedbackStatus): Promise<void> {
  const { error } = await supabase.from('site_feedback').update({ status }).eq('id', id)
  if (error) throw new Error('Não foi possível mudar o status.')
}

// ── Formatação ──────────────────────────────────────────

export function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return '-'
  return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export function fmtAgo(iso: string | null | undefined): string {
  if (!iso) return 'nunca'
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
  if (min < 1) return 'agora'
  if (min < 60) return `${min} min atrás`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h} h atrás`
  const d = Math.floor(h / 24)
  if (d < 30) return `${d} ${d === 1 ? 'dia' : 'dias'} atrás`
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
}
