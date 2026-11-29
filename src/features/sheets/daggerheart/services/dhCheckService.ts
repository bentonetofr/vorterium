import { supabase, uniqueChannel } from '../../../../shared/lib/supabase'
import type { DiceRoll } from '../../../../shared/types'
import type { DhTrait } from '../model/types'

// ────────────────────────────────────────────────────────
// Pedido de teste do mestre no DaggerHeart (dh_check_requests, migration 20240246): o mestre pede "Agilidade, Dificuldade 12" a um ou
// mais jogadores, e o pedido aparece na tela deles com o teste já montado. Com a Dificuldade oculta, ela vai para dh_check_request_dc
// (só o mestre lê) e o jogador a recebe por dh_check_reveal depois de rolar. A resposta é a própria rolagem de Dualidade, com o id do
// pedido em roll_context.request_id.
// ────────────────────────────────────────────────────────

export type DhCheckTrait = DhTrait | 'conjuracao'
export type DhCheckAdvantage = 'vantagem' | 'desvantagem' | null

export interface DhCheckRequest {
  id:          string
  campaign_id: string
  master_id:   string
  targets:     string[]
  /** O atributo do teste (ou a Conjuração); null = só os Dados de Dualidade, sem atributo. */
  trait:       DhCheckTrait | null
  label:       string
  /** null quando a Dificuldade é oculta (ou não tem). */
  dc:          number | null
  dc_hidden:   boolean
  advantage:   DhCheckAdvantage
  /** Teste de reação: não gera Esperança nem Medo. */
  reaction:    boolean
  status:      'open' | 'closed'
  created_at:  string
  closed_at:   string | null
}

export interface NewDhCheckRequest {
  campaignId: string
  targets:    string[]
  trait:      DhCheckTrait | null
  label:      string
  dc?:        number | null
  dcHidden?:  boolean
  advantage?: DhCheckAdvantage
  reaction?:  boolean
}

const MIGRATION_HINT = 'Confira se a migration 20240246 (pedidos de teste do DaggerHeart) já rodou.'

export async function createDhCheckRequest(req: NewDhCheckRequest): Promise<DhCheckRequest> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Usuário não autenticado.')
  const hidden = !!req.dcHidden && req.dc != null
  const { data, error } = await supabase.from('dh_check_requests').insert({
    campaign_id: req.campaignId, master_id: user.id, targets: req.targets, trait: req.trait, label: req.label.trim().slice(0, 80),
    dc: hidden ? null : req.dc ?? null, dc_hidden: hidden, advantage: req.advantage ?? null, reaction: !!req.reaction,
  }).select('*').single()
  if (error) throw new Error(`Não foi possível pedir o teste. ${MIGRATION_HINT}`)
  const saved = data as DhCheckRequest
  if (hidden) {
    const { error: dcError } = await supabase.from('dh_check_request_dc').insert({ request_id: saved.id, dc: req.dc })
    if (dcError) {
      await supabase.from('dh_check_requests').delete().eq('id', saved.id)
      throw new Error('Não foi possível guardar a Dificuldade oculta.')
    }
  }
  return saved
}

/** Pedidos abertos da campanha (o mestre vê todos; o jogador, os dele). */
export async function listOpenDhCheckRequests(campaignId: string): Promise<DhCheckRequest[]> {
  const { data, error } = await supabase.from('dh_check_requests').select('*')
    .eq('campaign_id', campaignId).eq('status', 'open').order('created_at', { ascending: false }).limit(30)
  if (error) return []
  return data as DhCheckRequest[]
}

export async function closeDhCheckRequest(id: string): Promise<void> {
  const { error } = await supabase.from('dh_check_requests').update({ status: 'closed' }).eq('id', id)
  if (error) throw new Error('Não foi possível encerrar o pedido.')
}

/** A Dificuldade do pedido: aberta, ou oculta depois que esta pessoa rolou (ou se é o mestre). */
export async function revealDhCheckDc(id: string): Promise<number | null> {
  const { data, error } = await supabase.rpc('dh_check_reveal', { p_request: id })
  if (error) return null
  return typeof data === 'number' ? data : null
}

/** Novos pedidos e mudanças de situação, ao vivo (a RLS já filtra o que chega). */
export function subscribeToDhCheckRequests(campaignId: string, onChange: (row: DhCheckRequest) => void): () => void {
  const channel = supabase
    .channel(uniqueChannel(`dh_checks:${campaignId}`))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'dh_check_requests', filter: `campaign_id=eq.${campaignId}` },
      (payload) => { if (payload.new && 'id' in payload.new) onChange(payload.new as DhCheckRequest) })
    .subscribe()
  return () => { supabase.removeChannel(channel) }
}

/** As rolagens que responderam a estes pedidos (roll_context.request_id), da mais antiga para a mais nova. */
export async function listDhRequestAnswers(campaignId: string, ids: readonly string[]): Promise<DiceRoll[]> {
  if (ids.length === 0) return []
  const { data, error } = await supabase.from('dice_rolls').select('*')
    .eq('campaign_id', campaignId).in('roll_context->>request_id', [...ids]).order('created_at', { ascending: true })
  if (error) return []
  return data as DiceRoll[]
}
