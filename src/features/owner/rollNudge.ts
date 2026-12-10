import { supabase, uniqueChannel } from '../../shared/lib/supabase'
import type { DieForce } from './ownerTools'
import { isDualityForce, type DualityForce } from './dualityForce'

// ────────────────────────────────────────────────────────
// Ajuste do PRÓXIMO dado de um jogador (ferramenta privada do dono; tabela roll_nudges, migration 20240230).
// Dois lados:
//  • o dono define, troca e cancela o ajuste de um jogador (setNudge / clearNudge / listNudges);
//  • o cliente de QUALQUER jogador lê o próprio ajuste (startNudgeSync, no layout) e o dado dele o usa uma vez (takeNudgedDie,
//    chamado pelo sorteio): vira rolagem forçada (não conta pras conquistas) e a linha é apagada.
// Nenhum erro aqui atrapalha uma rolagem: sem a migration ou sem rede, o dado sai normal.
// ────────────────────────────────────────────────────────

/** Os modos genéricos (máximo, mínimo, número) valem pro próximo dado; os de Dualidade só pro próximo teste de Dualidade do DaggerHeart. */
export type NudgeMode = Exclude<DieForce, 'off'> | DualityForce

export interface Nudge {
  campaign_id: string
  target_user_id: string
  mode: NudgeMode
  fixed: number
  d20_only: boolean
  /** Quando o dono definiu (cada "Ajustar" renova): o jogador sabe se a linha que leu é nova ou a que ele já gastou. */
  created_at?: string
}

const COLUMNS = 'campaign_id, target_user_id, mode, fixed, d20_only, created_at'

// ── Lado do dono ────────────────────────────────────────

/** Os ajustes pendentes de uma campanha (o dono enxerga todos). */
export async function listNudges(campaignId: string): Promise<Nudge[]> {
  const { data, error } = await supabase.from('roll_nudges').select(COLUMNS).eq('campaign_id', campaignId)
  if (error) throw new Error('Não deu pra ler os ajustes. A migration 20240230 já rodou?')
  return (data ?? []) as Nudge[]
}

/** Define (ou troca) o ajuste do próximo dado de um jogador. */
export async function setNudge(n: Nudge): Promise<void> {
  const row = { ...n, fixed: Math.max(1, Math.min(1000, Math.round(n.fixed) || 1)), created_at: new Date().toISOString() }
  const { error } = await supabase.from('roll_nudges').upsert(row, { onConflict: 'campaign_id,target_user_id' })
  if (error) throw new Error('Não deu pra gravar o ajuste. A migration 20240230 já rodou?')
}

export async function clearNudge(campaignId: string, userId: string): Promise<void> {
  const { error } = await supabase.from('roll_nudges').delete().eq('campaign_id', campaignId).eq('target_user_id', userId)
  if (error) throw new Error('Não deu pra cancelar o ajuste.')
}

/** Cancela TODOS os ajustes pendentes, de todos os jogadores e campanhas (o dono enxerga e apaga todos). */
export async function clearAllNudges(): Promise<void> {
  const { error } = await supabase.from('roll_nudges').delete().not('target_user_id', 'is', null)
  if (error) throw new Error('Não deu pra cancelar os ajustes dos jogadores.')
}

// ── Lado do jogador ─────────────────────────────────────

let mine: Nudge[] = []
/** Leitura de segurança do ajuste: a cada minuto, e ao voltar pra aba só se a última leitura tiver mais de 20s. */
const NUDGE_POLL_MS = 60_000
const NUDGE_WAKE_GAP_MS = 20_000
let currentCampaign: string | null = null
let userId: string | null = null

/** Qual campanha está aberta agora: o ajuste só vale pros dados rolados nela. */
export function setNudgeCampaign(id: string | null): void {
  currentCampaign = id
}

// Um ajuste gasto some da lista na hora, mas uma leitura que já estava a caminho (feita antes de ele ser gasto) pode chegar depois e
// trazê-lo de volta: aí o dado seguinte seria forçado de novo. Por isso cada gasto "vira a época" (a leitura que começou antes é
// descartada) e lembra qual linha foi gasta (a leitura só a aceita de novo se o dono tiver renovado o ajuste, com created_at novo).
let epoch = 0
const spentRows = new Map<string, string>()
const keyOf = (n: Pick<Nudge, 'campaign_id' | 'target_user_id'>) => `${n.campaign_id}:${n.target_user_id}`
const markSpent = (n: Nudge) => { epoch++; spentRows.set(keyOf(n), n.created_at ?? '') }

async function reload(): Promise<void> {
  if (!userId) { mine = []; return }
  const started = epoch
  const { data, error } = await supabase.from('roll_nudges').select(COLUMNS).eq('target_user_id', userId)
  // erro de rede: fica com o que já tinha (apagar a lista tiraria o ajuste justo na hora em que o jogador vai rolar)
  if (error || started !== epoch) return
  mine = (data as Nudge[]).filter((r) => { const s = spentRows.get(keyOf(r)); return s === undefined || (r.created_at ?? '') > s })
}

/**
 * Liga a leitura do próprio ajuste: lê agora e a cada mudança (ao vivo). Devolve a função que desliga.
 * (O ajuste que o dono define aparece pro jogador na hora, sem recarregar.)
 */
export function startNudgeSync(uid: string): () => void {
  userId = uid
  void reload().catch(() => undefined)
  const channel = supabase
    .channel(uniqueChannel(`roll_nudges:${uid}`))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'roll_nudges' }, () => { void reload().catch(() => undefined) })
    .subscribe()
  // o ao vivo pode falhar sem avisar (aba dormindo, rede que caiu e voltou): lê de novo de tempos em tempos e ao voltar para a aba.
  // É só a rede de segurança (o ao vivo avisa na hora), então não precisa ser frequente: cada leitura vira uma linha no log do banco.
  let last = Date.now()
  const read = () => { last = Date.now(); void reload().catch(() => undefined) }
  const visible = () => typeof document === 'undefined' || document.visibilityState === 'visible'
  const again = () => { if (visible()) read() }
  const wake = () => { if (visible() && Date.now() - last >= NUDGE_WAKE_GAP_MS) read() } // trocar de aba/janela várias vezes seguidas não lê todas as vezes
  const timer = typeof window !== 'undefined' ? window.setInterval(again, NUDGE_POLL_MS) : 0
  if (typeof window !== 'undefined') { document.addEventListener('visibilitychange', wake); window.addEventListener('focus', wake) }
  return () => {
    supabase.removeChannel(channel); userId = null; mine = []
    if (typeof window !== 'undefined') { window.clearInterval(timer); document.removeEventListener('visibilitychange', wake); window.removeEventListener('focus', wake) }
  }
}

// Todos os dados de UMA rolagem saem no mesmo instante (sincronamente): a janela abaixo vale até o fim desse instante e
// depois o ajuste é gasto, então só o próximo dado (a próxima rolagem) é mexido, não a seguinte.
let active: Nudge | null = null

function spend(n: Nudge): void {
  active = n
  markSpent(n)
  mine = mine.filter((m) => m !== n)
  queueMicrotask(() => {
    active = null
    void supabase.from('roll_nudges').delete().eq('campaign_id', n.campaign_id).eq('target_user_id', n.target_user_id)
      .then(() => undefined, () => undefined)
  })
}

/**
 * O número que o dado deve mostrar por causa de um ajuste do dono (null = sorteio normal).
 * `bonus`: o dado extra do 6 (Terra Devastada) nunca vira 6, senão o sorteio extra não acabaria.
 */
export function takeNudgedDie(min: number, max: number, bonus = false): number | null {
  // (os ajustes de Dualidade não são de dado solto: esses só o teste de Dualidade do DaggerHeart gasta)
  const n = active ?? mine.find((m) => m.campaign_id === currentCampaign && !isDualityForce(m.mode))
  if (!n || isDualityForce(n.mode)) return null
  // "só nos d20": o ajuste espera um d20 (não é gasto por dado de dano ou outro)
  if (n.d20_only && max !== 20) return null
  if (n !== active) spend(n)
  if (bonus) return Math.min(max, Math.max(min, 4))
  if (n.mode === 'max') return max
  if (n.mode === 'min') return min
  return Math.min(max, Math.max(min, n.fixed))
}

/**
 * DaggerHeart: o ajuste do próximo TESTE DE DUALIDADE desta conta (null = sorteio normal). Gasta o ajuste: a linha some da lista
 * e é apagada do banco. Só vale na campanha aberta.
 */
export function takeNudgedDuality(): DualityForce | null {
  const n = mine.find((m) => m.campaign_id === currentCampaign && isDualityForce(m.mode))
  if (!n || !isDualityForce(n.mode)) return null
  markSpent(n)
  mine = mine.filter((m) => m !== n)
  void Promise.resolve(supabase.from('roll_nudges').delete().eq('campaign_id', n.campaign_id).eq('target_user_id', n.target_user_id))
    .then(() => undefined, () => undefined)
  return n.mode
}

/** Só pros testes. */
export function resetNudges(nudges: Nudge[] = [], campaign: string | null = null): void {
  mine = nudges
  currentCampaign = campaign
  active = null
  epoch = 0
  spentRows.clear()
}

/** Só pros testes: lê de novo agora. */
export const reloadNudgesNow = (): Promise<void> => reload()
/** Só pros testes: quais ajustes esta conta tem pendentes. */
export const pendingNudges = (): readonly Nudge[] => mine
