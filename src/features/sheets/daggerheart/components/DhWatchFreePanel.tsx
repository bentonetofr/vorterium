import { useEffect, useMemo, useRef, useState } from 'react'
import type { DiceRoll } from '../../../../shared/types'
import { groupsNote } from '../../../dice/utils/rollNotes'
import { startAtFor } from '../../../dice/utils/rollClock'
import { DEFAULT_SKIN } from '../../../dice3d/skins'
import { stageDiceFor } from '../../dnd/rolls/diceKinds'
import { freeLabel, isFreeRoll, readFree, resultsText } from '../../dnd/rolls/freeRoll'
import { useDiceStage } from '../../dnd/rolls/useDiceStage'
import './DhWatch.css'

// ────────────────────────────────────────────────────────
// O cartão de uma rolagem de outro jogador que não é Dualidade (dano, rolagem livre, dados de descanso...): os dados rolando
// e o total, na mesma moldura do painel de Dualidade. Some sozinho depois do resultado.
// ────────────────────────────────────────────────────────

interface Props {
  roll:   DiceRoll
  player: string
  hurry:  boolean
  onDone: () => void
}

const HOLD_MS = 3600
const HOLD_FAST_MS = 1600
const signed = (n: number) => (n >= 0 ? `+${n}` : `${n}`)

export function DhWatchFreePanel({ roll, player, hurry, onDone }: Props) {
  const reading = useMemo(() => readFree(roll.roll_breakdown ?? [], roll.result), [roll])
  const skin = roll.dice_skin ?? DEFAULT_SKIN
  const stageRef = useRef<HTMLDivElement>(null)
  const { stage, simple } = useDiceStage(stageRef, 'wide')
  const [phase, setPhase] = useState<'rolling' | 'done'>('rolling')
  const [spin, setSpin] = useState<number | null>(null)
  const [leaving, setLeaving] = useState(false)
  const onDoneRef = useRef(onDone)
  onDoneRef.current = onDone
  const hurryRef = useRef(hurry)
  hurryRef.current = hurry
  const who = roll.roll_context?.character || player
  const formula = roll.formula ? freeLabel(roll.formula) : ''
  const title = isFreeRoll(roll) ? 'Rolagem livre' : (roll.roll_label?.split(':')[0] || 'Rolagem')

  useEffect(() => {
    if (!stage && !simple) return   // espera o motor 3D ligar
    let alive = true
    const timers: number[] = []
    const dice = stageDiceFor(roll.roll_breakdown ?? [], skin)
    const play = stage ? stage.roll(dice, { skin, startAt: startAtFor([roll.id]) }) : new Promise<void>((resolve) => {
      const end = performance.now() + 900
      const tick = () => { if (!alive) return resolve(); if (performance.now() < end) { setSpin(1 + Math.floor(Math.random() * 20)); requestAnimationFrame(tick) } else { setSpin(reading.total); resolve() } }
      tick()
    })
    void play.then(() => {
      if (!alive) return
      setPhase('done')
      const hold = hurryRef.current ? HOLD_FAST_MS : HOLD_MS
      timers.push(window.setTimeout(() => { if (alive) setLeaving(true) }, hold))
      timers.push(window.setTimeout(() => { if (alive) onDoneRef.current() }, hold + 360))
    })
    return () => { alive = false; timers.forEach((t) => window.clearTimeout(t)) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roll.id, stage, simple])

  const done = phase === 'done'
  return (
    <div className="dhw-hub">
      <div className={`dhw${leaving ? ' is-leaving' : ''}`} role="status" aria-live="polite" aria-label={`${player} está rolando: ${title}`}>
        <header className="dhw__head">
          <span className="dhw__who" title={roll.roll_context?.character ? `${player} rolando com ${roll.roll_context.character}` : undefined}>
            <span className="dhw__dots" aria-hidden="true"><i /><i /></span>
            {player} {done ? 'rolou' : 'está rolando'}{roll.is_private && <span title="Rolagem privada"> 🔒</span>}
          </span>
          <button type="button" className="dhw__close" onClick={() => onDoneRef.current()} aria-label="Fechar">×</button>
        </header>

        <div className="dhw__test">
          <h3 className="dhw__title">{title}<span>{[formula, who !== player ? who : ''].filter(Boolean).join(' · ')}</span></h3>
        </div>

        <div className="dhw__stage" aria-hidden="true">
          <div ref={stageRef} className="dhw__canvas" data-insets="68,64" />
          {simple && <span className="dhw__simple">{spin ?? formula.split(' ')[0]}</span>}
          {!done && <span className="dhw__hint">{who} está rolando…</span>}
        </div>

        {done && (
          <div className="dhw__result">
            <span className="dhw__total">{reading.total}</span>
            <span className="dhw__what"><b>Total</b>{groupsNote(reading.groups) && <small>{groupsNote(reading.groups)}</small>}</span>
          </div>
        )}

        <ul className="dhw__tiles" aria-label="Dados">
          {reading.groups.map((g, i) => (
            <li key={`${g.sides}${i}`} className="dhw__tile" title={done ? resultsText(g) : undefined}>
              <b>{done ? g.subtotal : `${g.results.length}d${g.sides}`}</b>
              <small>{done ? `${g.results.length}d${g.sides}: ${resultsText(g)}` : `${g.results.length} ${g.results.length === 1 ? 'dado' : 'dados'}`}</small>
            </li>
          ))}
          {reading.modifier !== 0 && <li className="dhw__tile"><b>{signed(reading.modifier)}</b><small>Bônus</small></li>}
        </ul>
      </div>
    </div>
  )
}
