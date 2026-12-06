import { useEffect, useSyncExternalStore } from 'react'
import { supabase, uniqueChannel } from '../../shared/lib/supabase'
import { isForcedRoll } from '../owner/ownerTools'
import type { DiceRoll } from '../../shared/types'
import { ACHIEVEMENTS, satisfied, type Achievement, type History, type RollLite } from './achievements'
import { getSkin, isCollectionSkin } from '../dice3d/skins'
import { createRevealScope } from '../dice/utils/reveal'
import { didOf } from './achievements'

// ────────────────────────────────────────────────────────
// As conquistas valem só pra quem rola como JOGADOR: rolagem em campanha que a conta mestra não conta (nem pro histórico, nem pra
// contagem). Os conjuntos já ganhos servem em qualquer lugar, inclusive nas campanhas que a conta mestra.
//
// A coleção de dados da conta: quais conjuntos já foram ganhos (tabela dice_skin_unlocks, migration 20240229) e a conferência
// das conquistas a cada rolagem gravada. Lê as rolagens da própria conta uma vez (as últimas 1500, mais a contagem total),
// guarda em memória e soma cada rolagem nova. Sem a migration ou sem rede, não faz nada (um erro nunca atrapalha a rolagem).
// ────────────────────────────────────────────────────────

const HISTORY_LIMIT = 1500

/**
 * O prêmio vale daqui pra frente: só contam as rolagens feitas depois deste instante (08/11/2026, 17:20, horário de Brasília,
 * quando a coleção foi reiniciada do zero). O que a conta rolou antes não vira dado, pra ninguém ganhar de uma vez por causa do histórico.
 */
export const COLLECTION_START = '2026-11-08T17:20:00-03:00'
const START_MS = Date.parse(COLLECTION_START)

export interface UnlockEvent { skin: string; achievement: string; title: string; at: number }

/** Como e quando a conta ganhou um conjunto (vem da tabela dice_skin_unlocks). */
export interface UnlockInfo { achievement: string; at: string }

interface Store { userId: string | null; loaded: boolean; unlocked: ReadonlySet<string>; info: ReadonlyMap<string, UnlockInfo> }

const EMPTY: Store = { userId: null, loaded: false, unlocked: new Set(), info: new Map() }
let store: Store = EMPTY
const storeListeners = new Set<() => void>()
const unlockListeners = new Set<(e: UnlockEvent) => void>()

function setStore(next: Store) {
  store = next
  storeListeners.forEach((l) => l())
}

/** As conquistas novas chegam aqui (o aviso na tela escuta). */
export function onUnlock(fn: (e: UnlockEvent) => void): () => void {
  unlockListeners.add(fn)
  return () => { unlockListeners.delete(fn) }
}

/** Os conjuntos da coleção que a conta já tem, como cada um foi ganho (e se já carregou). */
export function useCollection(): { unlocked: ReadonlySet<string>; info: ReadonlyMap<string, UnlockInfo>; loaded: boolean } {
  // quem mostra a coleção garante que ela foi lida (o aviso de conquista, no layout, também lê)
  useEffect(() => { void loadCollection() }, [])
  return useSyncExternalStore(
    (l) => { storeListeners.add(l); return () => { storeListeners.delete(l) } },
    () => store,
  )
}

async function currentUserId(): Promise<string | null> {
  const { data: { session } } = await supabase.auth.getSession()
  return session?.user?.id ?? null
}

/** Lê a coleção da conta logada (de novo, se trocou de conta). Devolve false se não deu (sem a migration, sem rede). */
export async function loadCollection(force = false): Promise<boolean> {
  const userId = await currentUserId()
  if (!userId) { if (store.userId) setStore(EMPTY); return false }
  if (!force && store.userId === userId && store.loaded) return true
  if (store.userId !== userId) { history = null; masterOf = new Set(); known = new Set(); setStore({ ...EMPTY, userId }) }
  const { data, error } = await supabase.from('dice_skin_unlocks').select('skin_id, achievement_id, unlocked_at').eq('user_id', userId)
  if (error) return false
  // a conta pode ter trocado enquanto a leitura voltava: o que chegou é de outra pessoa, não vale
  if (store.userId !== userId) return false
  const rows = (data as { skin_id: string; achievement_id: string; unlocked_at: string }[]).filter((r) => isCollectionSkin(r.skin_id))
  setStore({
    userId, loaded: true,
    unlocked: new Set(rows.map((r) => r.skin_id)),
    info: new Map(rows.map((r) => [r.skin_id, { achievement: r.achievement_id, at: r.unlocked_at }])),
  })
  return true
}

// ── Histórico de rolagens ───────────────────────────────

let history: { userId: string; rolls: RollLite[]; total: number } | null = null

/** As campanhas que a conta mestra (as rolagens delas não contam) e as campanhas que já foram conferidas. */
let masterOf = new Set<string>()
let known = new Set<string>()

async function refreshMasters(userId: string): Promise<boolean> {
  const { data, error } = await supabase.from('campaigns').select('id').eq('master_id', userId)
  if (error) return false
  masterOf = new Set((data as { id: string }[]).map((c) => c.id))
  for (const id of masterOf) known.add(id)
  return true
}

const COLUMNS = 'id, campaign_id, die_type, result, individual_results, roll_breakdown, roll_context, roll_label, created_at'

async function loadHistory(userId: string): Promise<boolean> {
  if (!(await refreshMasters(userId))) return false
  // sem as rolagens das campanhas que a conta mestra
  const asPlayer = <T extends { not: (col: string, op: string, val: string) => T }>(q: T): T =>
    masterOf.size ? q.not('campaign_id', 'in', `(${[...masterOf].join(',')})`) : q
  const [rows, count] = await Promise.all([
    // só rolagens feitas com a sessão aberta (session_open, que o banco carimba): fora da sessão nada conta, nunca
    asPlayer(supabase.from('dice_rolls').select(COLUMNS).eq('user_id', userId).eq('session_open', true).gte('created_at', COLLECTION_START)).order('created_at', { ascending: false }).limit(HISTORY_LIMIT),
    asPlayer(supabase.from('dice_rolls').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('session_open', true).gte('created_at', COLLECTION_START)),
  ])
  if (rows.error || count.error) return false
  const rolls = (rows.data as unknown as RollLite[]).reverse()
  for (const r of rolls) known.add(r.campaign_id)
  history = { userId, rolls, total: Math.max(count.count ?? 0, rolls.length) }
  return true
}

const lite = (r: DiceRoll): RollLite => ({
  id: r.id, campaign_id: r.campaign_id, die_type: r.die_type, result: r.result, individual_results: r.individual_results,
  roll_breakdown: r.roll_breakdown, roll_context: r.roll_context ?? null, roll_label: r.roll_label ?? null, created_at: r.created_at,
})

function view(): History {
  const h = history!
  // só rolagens a partir do corte (a consulta já filtra; aqui é uma segunda trava) e sem as forçadas pelo dono
  const since = h.rolls.filter((r) => Date.parse(r.created_at) >= START_MS)
  const rolls = since.filter((r) => !isForcedRoll(r.id))
  return {
    rolls, total: Math.min(h.total, Math.max(since.length, h.total - (h.rolls.length - since.length))), campaigns: new Set(since.map((r) => r.campaign_id)).size,
    owned: store.unlocked.size,
  }
}

// ── A cada rolagem ──────────────────────────────────────

let chain: Promise<void> = Promise.resolve()

/** Chamado depois de cada rolagem gravada da própria conta: confere as conquistas e concede os conjuntos novos. */
export function noteRoll(roll: DiceRoll): Promise<void> {
  chain = chain.then(() => check(roll)).catch((err) => console.warn('[coleção] não deu pra conferir as conquistas', err))
  return chain
}

async function check(roll: DiceRoll): Promise<void> {
  const userId = await currentUserId()
  if (!userId || roll.user_id !== userId) return
  if (!(await loadCollection())) return
  if (!history || history.userId !== userId) { if (!(await loadHistory(userId))) return }
  const h = history
  if (!h) return
  // campanha que ainda não conhecemos (acabou de ser criada, ou virou de mestre): confere de novo quem é o mestre
  if (!known.has(roll.campaign_id)) { if (!(await refreshMasters(userId))) return; known.add(roll.campaign_id) }
  // como mestre não se ganha dado: a rolagem não entra na conta das conquistas
  if (masterOf.has(roll.campaign_id)) return
  // fora da sessão aberta a rolagem não conta pra nada (o banco carimbou session_open na hora de gravar; sem carimbo, não conta)
  if (roll.session_open !== true) return
  // a rolagem que acabou de chegar pode já estar no que foi lido do banco (ou não ter chegado): garante que esteja uma vez só
  if (!h.rolls.some((r) => r.id === roll.id)) {
    h.rolls.push(lite(roll))
    h.total += 1
    if (h.rolls.length > HISTORY_LIMIT) h.rolls.splice(0, h.rolls.length - HISTORY_LIMIT)
  }
  const fresh = satisfied(view()).filter((a) => !store.unlocked.has(a.skin))
  for (const a of fresh) await grant(a, roll.campaign_id)
  // um dado ganho agora pode ter completado a conquista que premia a coleção: confere mais uma vez, já com os novos na conta
  if (fresh.length > 0) for (const a of satisfied(view()).filter((x) => !store.unlocked.has(x.skin))) await grant(a, roll.campaign_id)
}

async function grant(a: Achievement, campaignId: string): Promise<void> {
  const userId = store.userId
  const { data, error } = await supabase.rpc('unlock_dice_skin', { p_skin: a.skin, p_achievement: a.id })
  if (error) return
  // a conta trocou durante a chamada: o conjunto é da outra, esta lista não é mais a dela
  if (store.userId !== userId) return
  setStore({
    ...store,
    unlocked: new Set([...store.unlocked, a.skin]),
    info: new Map([...store.info, [a.skin, { achievement: a.id, at: new Date().toISOString() }]]),
  })
  // false = já era da conta (outro aparelho ganhou primeiro): só atualiza a lista, sem aviso
  if (data !== true) return
  unlockListeners.forEach((fn) => fn({ skin: a.skin, achievement: a.id, title: a.title, at: Date.now() }))
  announce(a, campaignId)
}

/**
 * Conta pra mesa toda (atividade da campanha, sino e aviso na tela). Espera o dado de quem rolou parar: o que a pessoa fez pra
 * ganhar ("tirou uma falha crítica") entregaria o resultado da rolagem antes da hora. Sem a migration 20240248 não faz nada.
 */
function announce(a: Achievement, campaignId: string): void {
  createRevealScope().later(() => {
    void Promise.resolve(supabase.rpc('announce_dice_unlock', {
      p_campaign: campaignId, p_skin: a.skin, p_skin_name: getSkin(a.skin).name, p_did: didOf(a.id) ?? '',
    })).catch(() => { /* o aviso é extra: nunca atrapalha */ })
  })
}

/** Um dado ganho por outra pessoa da mesa (o aviso que todos veem). */
export interface UnlockAnnouncement { id: string; campaignId: string; who: string; skin: string; achievement: string }

/**
 * Avisa quando alguém de uma das campanhas da conta ganha um dado (atividade "dice_unlocked", migration 20240248). O Realtime
 * respeita a RLS: só chega o que a pessoa já poderia ver. O próprio ganhador não entra aqui (ele tem o cartão grande).
 */
export function subscribeToUnlockAnnouncements(userId: string, onAnnounce: (a: UnlockAnnouncement) => void): () => void {
  const channel = supabase
    .channel(uniqueChannel('dice-unlock-announce'))
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'campaign_activity' }, (payload) => {
      const row = payload.new as { id: string; campaign_id: string; actor_id: string | null; type: string; metadata: Record<string, unknown> | null }
      if (row.type !== 'dice_unlocked' || row.actor_id === userId) return
      const skin = String(row.metadata?.skin ?? '')
      if (!isCollectionSkin(skin)) return
      onAnnounce({ id: row.id, campaignId: row.campaign_id, who: String(row.metadata?.who ?? 'Alguém'), skin, achievement: String(row.metadata?.achievement ?? '') })
    })
    .subscribe()
  return () => { void supabase.removeChannel(channel) }
}

/** Só pra testes. */
export function resetCollection(): void {
  history = null
  masterOf = new Set(); known = new Set()
  chain = Promise.resolve()
  store = EMPTY
}

export const TOTAL_SKINS = ACHIEVEMENTS.length
