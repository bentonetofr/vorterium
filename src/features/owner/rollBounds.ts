import { useSyncExternalStore } from 'react'
import { supabase, uniqueChannel } from '../../shared/lib/supabase'

// ────────────────────────────────────────────────────────
// Teto dos dados de uma campanha (ferramenta privada do dono; tabela roll_bounds, migration 20240258).
// Dois lados:
//  • o dono define, troca e tira o teto da campanha aberta (setBound / clearBound / clearAllBounds);
//  • o cliente de QUALQUER jogador lê o teto da campanha aberta (startBoundSync, no layout) e o sorteio o aplica (boundedDie, chamado
//    por forcedDie): o dado sai sorteado entre o mínimo e (teto - 1), nunca igual ou acima do teto. O que o teto muda vira rolagem
//    forçada (não conta pras conquistas); dado que já não passaria do teto sai no sorteio normal.
// Nenhum erro aqui atrapalha uma rolagem: sem a migration ou sem rede, o dado sai normal.
// ────────────────────────────────────────────────────────

export interface Bound {
  campaign_id: string
  /** Nenhum dado sai neste número ou acima dele. */
  below: number
  /** Só mexe nos d20 (os outros dados saem no sorteio). */
  d20_only: boolean
  created_at?: string
}

const COLUMNS = 'campaign_id, below, d20_only, created_at'
export const BOUND_MIN = 2
export const BOUND_MAX = 1000
const clampBelow = (n: number) => Math.max(BOUND_MIN, Math.min(BOUND_MAX, Math.round(n) || BOUND_MIN))

// ── Lado do dono ────────────────────────────────────────

/** Define (ou troca) o teto da campanha. */
export async function setBound(campaignId: string, below: number, d20Only: boolean): Promise<void> {
  const row = { campaign_id: campaignId, below: clampBelow(below), d20_only: d20Only, created_at: new Date().toISOString() }
  const { error } = await supabase.from('roll_bounds').upsert(row, { onConflict: 'campaign_id' })
  if (error) throw new Error('Não deu pra gravar. A migration 20240258 já rodou?')
  await reload()
}

export async function clearBound(campaignId: string): Promise<void> {
  const { error } = await supabase.from('roll_bounds').delete().eq('campaign_id', campaignId)
  if (error) throw new Error('Não deu pra tirar o teto.')
  await reload()
}

/** Tira o teto de TODAS as campanhas (o dono enxerga e apaga todos). */
export async function clearAllBounds(): Promise<void> {
  const { error } = await supabase.from('roll_bounds').delete().not('campaign_id', 'is', null)
  if (error) throw new Error('Não deu pra tirar o teto das campanhas.')
  await reload()
}

// ── Lado do jogador (e do dono, só pra ver) ─────────────

let bound: Bound | null = null
const listeners = new Set<() => void>()
const setBoundState = (b: Bound | null) => { bound = b; listeners.forEach((l) => l()) }

/** O teto da campanha aberta (null = sem teto). */
export function useRollBound(): Bound | null {
  return useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l) } }, () => bound)
}

/** Leitura de segurança do teto: a cada minuto, e ao voltar pra aba só se a última leitura tiver mais de 20s. */
const POLL_MS = 60_000
const WAKE_GAP_MS = 20_000
let currentCampaign: string | null = null
let started = false

/** Qual campanha está aberta agora: o teto só vale pros dados rolados nela. */
export function setBoundCampaign(id: string | null): void {
  if (id === currentCampaign) return
  currentCampaign = id
  setBoundState(null)
  if (started) void reload().catch(() => undefined)
}

async function reload(): Promise<void> {
  const id = currentCampaign
  if (!id) { setBoundState(null); return }
  const { data, error } = await supabase.from('roll_bounds').select(COLUMNS).eq('campaign_id', id).maybeSingle()
  // erro de rede: fica com o que já tinha; e a campanha pode ter mudado enquanto a leitura voltava
  if (error || id !== currentCampaign) return
  setBoundState((data as Bound | null) ?? null)
}

/** Liga a leitura do teto: lê agora e a cada mudança (ao vivo). Devolve a função que desliga. */
export function startBoundSync(uid: string): () => void {
  started = true
  void reload().catch(() => undefined)
  const channel = supabase
    .channel(uniqueChannel(`roll_bounds:${uid}`))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'roll_bounds' }, () => { void reload().catch(() => undefined) })
    .subscribe()
  // o ao vivo pode falhar sem avisar (aba dormindo, rede que caiu e voltou): lê de novo de tempos em tempos e ao voltar para a aba
  let last = Date.now()
  const read = () => { last = Date.now(); void reload().catch(() => undefined) }
  const visible = () => typeof document === 'undefined' || document.visibilityState === 'visible'
  const again = () => { if (visible()) read() }
  const wake = () => { if (visible() && Date.now() - last >= WAKE_GAP_MS) read() }
  const timer = typeof window !== 'undefined' ? window.setInterval(again, POLL_MS) : 0
  if (typeof window !== 'undefined') { document.addEventListener('visibilitychange', wake); window.addEventListener('focus', wake) }
  return () => {
    started = false
    supabase.removeChannel(channel); setBoundState(null)
    if (typeof window !== 'undefined') { window.clearInterval(timer); document.removeEventListener('visibilitychange', wake); window.removeEventListener('focus', wake) }
  }
}

/**
 * O número que o dado deve mostrar por causa do teto (null = sorteio normal: sem teto, outra campanha, ou um dado que já não chegaria
 * ao teto). Sorteado de verdade, entre `min` e (teto - 1): nunca o teto nem acima. `bonus`: o dado extra do 6 (Terra Devastada).
 */
export function boundedDie(min: number, max: number, bonus = false): number | null {
  const b = bound
  if (!b || b.campaign_id !== currentCampaign) return null
  if (b.d20_only && max !== 20) return null
  const top = b.below - 1
  if (max <= top) return null
  const hi = Math.max(min, bonus ? Math.min(top, max - 1) : top)
  return min + Math.floor(Math.random() * (hi - min + 1))
}

/** Só pros testes. */
export function resetBound(next: Bound | null = null, campaign: string | null = null): void {
  bound = next
  currentCampaign = campaign
  started = false
}
