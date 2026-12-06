import { useCallback, useEffect, useRef, useState } from 'react'
import { Presence, usePresenceState } from '../../shared/components/Presence'
import { supabase } from '../../shared/lib/supabase'
import { getSkin } from '../dice3d/skins'
import { whenRollIdle } from '../sheets/dnd/rolls/rollActivity'
import { didOf } from './achievements'
import { subscribeToUnlockAnnouncements, type UnlockAnnouncement } from './collectionService'
import { TIER_COLOR, TIER_LABEL } from './tiers'
import './UnlockAnnounce.css'

// ────────────────────────────────────────────────────────
// O aviso que a mesa toda vê quando alguém ganha um dado da coleção: um cartão pequeno embaixo da tela com o dado, quem
// ganhou, a raridade e o que a pessoa fez pra ganhar. Um de cada vez, e só depois que os dados da própria pessoa param.
// ────────────────────────────────────────────────────────

const STAY_MS = 8000
const BETWEEN_MS = 400

interface Item extends UnlockAnnouncement { campaign: string | null }

export function UnlockAnnounce({ userId }: { userId: string }) {
  const [current, setCurrent] = useState<Item | null>(null)
  const queue = useRef<Item[]>([])
  const showing = useRef(false)
  const timers = useRef<number[]>([])
  const cancels = useRef<(() => void)[]>([])

  const next = useCallback(() => {
    if (showing.current || queue.current.length === 0) return
    showing.current = true
    cancels.current.push(whenRollIdle(() => setCurrent(queue.current.shift() ?? null)))
  }, [])

  const close = useCallback(() => {
    setCurrent(null)
    showing.current = false
    timers.current.push(window.setTimeout(next, BETWEEN_MS))
  }, [next])

  useEffect(() => {
    let alive = true
    const off = subscribeToUnlockAnnouncements(userId, (a) => {
      void (async () => {
        // o nome da campanha é só enfeite: sem ele o aviso sai do mesmo jeito
        const { data } = await supabase.from('campaigns').select('name').eq('id', a.campaignId).maybeSingle()
        if (!alive) return
        queue.current.push({ ...a, campaign: (data as { name?: string } | null)?.name ?? null })
        next()
      })()
    })
    return () => { alive = false; off(); timers.current.forEach(window.clearTimeout); cancels.current.forEach((c) => c()); queue.current = []; showing.current = false }
  }, [userId, next])

  return (
    <div className="ua-wrap">
      <Presence show={!!current} exitMs={280}>
        {() => (current ? <AnnounceCard key={current.id} item={current} onClose={close} /> : null)}
      </Presence>
    </div>
  )
}

/** O cartãozinho em si (exportado só para a página de teste). */
export function AnnounceCard({ item, onClose }: { item: Item; onClose: () => void }) {
  const presence = usePresenceState()
  const skin = getSkin(item.skin)
  const tier = skin.tier ?? 'comum'
  const [c1, c2] = TIER_COLOR[tier]
  const did = didOf(item.achievement)

  useEffect(() => {
    const t = window.setTimeout(onClose, STAY_MS)
    return () => window.clearTimeout(t)
  }, [onClose])

  return (
    <div className={`ua ua--${tier}`} data-state={presence} role="status" aria-live="polite" onClick={onClose}
      style={{ ['--tc' as string]: c1, ['--tc2' as string]: c2 }}>
      <span className="ua__die" aria-hidden="true"
        style={{ background: `radial-gradient(circle at 35% 30%, ${skin.body}, ${skin.bodyEdge} 82%)`, color: skin.ink, ['--edge' as string]: skin.trim }}>20</span>
      <div className="ua__body">
        <p className="ua__line">
          <strong>{item.who}</strong> ganhou o dado <b className="ua__skin">{skin.name}</b>
        </p>
        {did && <p className="ua__did">{did}</p>}
        <p className="ua__meta"><span className="ua__tier">{TIER_LABEL[tier]}</span>{item.campaign && <span className="ua__camp">{item.campaign}</span>}</p>
      </div>
      <span className="ua__timer" aria-hidden="true" style={{ animationDuration: `${STAY_MS}ms` }} />
    </div>
  )
}
