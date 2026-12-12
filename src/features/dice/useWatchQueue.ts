import { useCallback, useEffect, useRef, useState } from 'react'
import type { DiceRoll } from '../../shared/types'
import { getCampaignMembers } from '../members/services/memberService'
import { useSettings } from '../settings/settingsStore'
import { useRollBusy } from '../sheets/dnd/rolls/rollActivity'
import { PANEL_DELAY_MS, REVEAL_DELAY_MS } from '../dice3d/timing'
import { subscribeToRolls } from './services/diceService'

// ────────────────────────────────────────────────────────
// A fila das rolagens dos OUTROS jogadores, a mesma para todos os sistemas (D&D, Altherium, DaggerHeart). Cada sistema tinha a sua
// cópia, e elas foram se separando (o Altherium guardava só 8 rolagens, não juntava as que chegavam juntas e, quando a pessoa começava
// a rolar, sumia com o painel no meio). Aqui ficam, num lugar só:
//  • quem chega pelo banco em tempo real (menos as da própria pessoa; a privada só chega a quem pode ver, pela RLS);
//  • o modo "Dados dos outros simplificados" (Configurações): vai para a janelinha do canto, depois de o dado de quem rolou parar;
//  • uma rolagem por vez na tela, ou várias juntas numa mesa só (quando o sistema sabe agrupar);
//  • a própria pessoa começou a rolar: o que estava na tela sai da frente e volta ao começo da fila.
// ────────────────────────────────────────────────────────

/** Quantas rolagens esperam na fila (as mais antigas saem). */
export const MAX_WAITING = 24

export interface WatchQueueOptions {
  campaignId: string
  userId:     string
  /** O que abrir agora, tirando da fila. Sem isto, uma rolagem por vez. */
  takeNext?:  (queue: readonly DiceRoll[]) => { shown: DiceRoll[]; rest: DiceRoll[] }
  /** Quanto esperar pelos que rolaram junto antes de abrir (0: abre na hora). */
  gatherMs?:  number
  /** A mesa já está cheia: abre sem esperar. */
  full?:      (queue: readonly DiceRoll[]) => boolean
}

export interface WatchQueue {
  /** "Dados dos outros simplificados" ligado: mostra `minis` na janelinha do canto. */
  simple:       boolean
  minis:        DiceRoll[]
  dropMini:     (id: string) => void
  /** O que está na tela agora (uma rolagem, ou várias juntas). */
  active:       DiceRoll[] | null
  finishActive: () => void
  /** Tem mais rolagem esperando: o painel não demora no resultado. */
  hurry:        boolean
  playerOf:     (r: DiceRoll) => string
}

const oneByOne = (queue: readonly DiceRoll[]) => ({ shown: queue.slice(0, 1), rest: queue.slice(1) })

export function useWatchQueue({ campaignId, userId, takeNext = oneByOne, gatherMs = 0, full }: WatchQueueOptions): WatchQueue {
  const [queue, setQueue] = useState<DiceRoll[]>([])
  const [active, setActive] = useState<DiceRoll[] | null>(null)
  const [minis, setMinis] = useState<DiceRoll[]>([])
  const simple = useSettings().diceOnScreen === 'simples'
  const simpleNow = useRef(simple)
  simpleNow.current = simple
  const names = useRef(new Map<string, string>())
  const busy = useRollBusy()
  const pick = useRef({ takeNext, full })
  pick.current = { takeNext, full }

  useEffect(() => {
    let alive = true
    getCampaignMembers(campaignId)
      .then((ms) => { if (alive) names.current = new Map(ms.map((m) => [m.user_id, m.profile?.display_name ?? 'Alguém'])) })
      .catch(() => {})
    return () => { alive = false }
  }, [campaignId])

  // o painel da rolagem alheia abre quase junto (PANEL_DELAY_MS); a janelinha simplificada mostra o resultado escrito e espera o dado de quem rolou parar
  useEffect(() => {
    const timers = new Set<number>()
    const off = subscribeToRolls(campaignId, (row) => {
      if (row.user_id === userId) return
      const add = (list: DiceRoll[]) => (list.some((r) => r.id === row.id) ? list : [...list, row].slice(-MAX_WAITING))
      if (simpleNow.current) {
        const t = window.setTimeout(() => { timers.delete(t); setMinis(add) }, REVEAL_DELAY_MS - PANEL_DELAY_MS)
        timers.add(t)
      } else setQueue(add)
    }, { when: 'panel' })
    return () => { off(); timers.forEach((t) => window.clearTimeout(t)) }
  }, [campaignId, userId])

  const playerOf = useCallback((r: DiceRoll) => names.current.get(r.user_id) ?? 'Alguém', [])
  const finishActive = useCallback(() => setActive(null), [])
  const dropMini = useCallback((id: string) => setMinis((l) => l.filter((r) => r.id !== id)), [])

  // trocou de modo: o que esperava pelo outro jeito não abre mais
  useEffect(() => { if (simple) { setQueue([]); setActive(null) } else setMinis([]) }, [simple])

  // a pessoa começou a rolar: o que estava na tela dos outros sai da frente e volta ao começo da fila (não abre um painel em cima do outro)
  useEffect(() => {
    if (!busy || !active) return
    setQueue((q) => [...active, ...q])
    setActive(null)
  }, [busy, active])

  // nada na tela e a pessoa não está rolando: puxa da fila. Espera um instante pelos que rolaram juntos (chegam em fila, um logo atrás
  // do outro, e abrem numa mesa só); com a mesa cheia, abre já
  useEffect(() => {
    if (simple || active || busy || queue.length === 0) return
    const open = () => {
      const next = pick.current.takeNext(queue)
      setActive(next.shown)
      setQueue(next.rest)
    }
    if (gatherMs <= 0 || pick.current.full?.(queue)) { open(); return }
    const t = setTimeout(open, gatherMs)
    return () => clearTimeout(t)
  }, [simple, active, busy, queue, gatherMs])

  return { simple, minis, dropMini, active, finishActive, hurry: queue.length > 0, playerOf }
}
