import { useEffect, useMemo, useRef, useState } from 'react'
import type { DiceRoll } from '../../../../shared/types'
import { startAtFor } from '../../../dice/utils/rollClock'
import { useDiceStage } from '../../dnd/rolls/useDiceStage'
import { dualityStageDice, verdictText, watchedDuality } from '../model/watch'
import { revealDhCheckDc } from '../services/dhCheckService'
import './DhWatch.css'

// ────────────────────────────────────────────────────────
// A rolagem de Dualidade de outro jogador, vista por quem não rolou: os dois d12 (Esperança dourado e Medo roxo, e o d6 de vantagem
// ou desvantagem) rolando sozinhos, e depois o total, o veredito ("Sucesso com Medo") e a conta. Com a Dificuldade oculta, quem tem
// direito a ela (o mestre, ou quem já respondeu ao pedido) a vê no fim, junto com o veredito; os outros só veem os dados e o total.
// Não bloqueia o site: some sozinho depois do resultado (mais rápido com outra rolagem esperando) ou no ×.
// ────────────────────────────────────────────────────────

interface Props {
  roll:   DiceRoll
  /** Nome da pessoa que rolou. */
  player: string
  /** Tem outra rolagem esperando: não demora no resultado. */
  hurry:  boolean
  onDone: () => void
}

const HOLD_MS = 4200
const HOLD_FAST_MS = 1800
const signed = (n: number) => (n >= 0 ? `+${n}` : `${n}`)

export function DhWatchPanel({ roll, player, hurry, onDone }: Props) {
  const [revealed, setRevealed] = useState<number | null>(null)
  const w = useMemo(() => watchedDuality(roll, revealed), [roll, revealed])
  const stageRef = useRef<HTMLDivElement>(null)
  const { stage, simple } = useDiceStage(stageRef, 'wide')
  const [phase, setPhase] = useState<'rolling' | 'done'>('rolling')
  const [spin, setSpin] = useState<number | null>(null)
  const [leaving, setLeaving] = useState(false)
  const onDoneRef = useRef(onDone)
  onDoneRef.current = onDone
  const hurryRef = useRef(hurry)
  hurryRef.current = hurry

  useEffect(() => {
    if (!stage && !simple) return   // espera o motor 3D ligar
    let alive = true
    const timers: number[] = []
    const dice = dualityStageDice(roll.roll_context!.duality!, roll.dice_skin)
    const play = stage ? stage.roll(dice, { skin: roll.dice_skin ?? undefined, startAt: startAtFor([roll.id]) }) : new Promise<void>((resolve) => {
      const end = performance.now() + 900
      const tick = () => { if (!alive) return resolve(); if (performance.now() < end) { setSpin(1 + Math.floor(Math.random() * 12)); requestAnimationFrame(tick) } else { setSpin(w.hope); resolve() } }
      tick()
    })
    void play.then(() => {
      if (!alive) return
      setPhase('done')
      if (w.hidden && w.requestId) void revealDhCheckDc(w.requestId).then((dc) => { if (alive && dc != null) setRevealed(dc) })
      const hold = hurryRef.current ? HOLD_FAST_MS : HOLD_MS
      timers.push(window.setTimeout(() => { if (alive) setLeaving(true) }, hold))
      timers.push(window.setTimeout(() => { if (alive) onDoneRef.current() }, hold + 360))
    })
    return () => { alive = false; timers.forEach((t) => window.clearTimeout(t)) }
    // só uma rolagem nova (ou o motor ficar pronto) reinicia
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roll.id, stage, simple])

  const done = phase === 'done'
  const who = w.character || player
  const difText = w.hidden ? (w.difficulty != null ? String(w.difficulty) : '?') : w.difficulty != null ? String(w.difficulty) : null
  const verdict = w.success === null ? '' : w.success ? ' is-win' : ' is-lose'

  return (
    <div className="dhw-hub">
      <div className={`dhw${done ? ` is-${w.kind}` : ''}${leaving ? ' is-leaving' : ''}`} role="status" aria-live="polite" aria-label={`${player} está rolando ${w.label}`}>
        <header className="dhw__head">
          <span className="dhw__who" title={w.character ? `${player} rolando com ${w.character}` : undefined}>
            <span className="dhw__dots" aria-hidden="true"><i /><i /></span>
            {player} {done ? 'rolou' : 'está rolando'}{roll.is_private && <span title="Rolagem privada"> 🔒</span>}
          </span>
          <button type="button" className="dhw__close" onClick={() => onDoneRef.current()} aria-label="Fechar">×</button>
        </header>

        <div className="dhw__test">
          <h3 className="dhw__title">{w.label}{who !== player && <span>{who}</span>}{w.reaction && <span>Teste de reação</span>}</h3>
          {difText && (
            <div className={`dhw__dif${done ? verdict : ''}`}>
              <small>Dificuldade</small>
              <strong className={w.hidden && w.difficulty == null ? 'is-hidden' : ''}>{difText}</strong>
            </div>
          )}
        </div>

        <div className="dhw__stage" aria-hidden="true">
          <div ref={stageRef} className="dhw__canvas" data-insets="22,50" data-margin="2" data-xbox="0.99" data-fit="0.4" />
          {simple && <span className="dhw__simple">{spin ?? '2d12'}</span>}
          <span className="dhw__legend"><i className="is-hope" />Esperança<i className="is-fear" />Medo</span>
          {!done && <span className="dhw__hint">{who} está rolando…</span>}
        </div>

        {done && (
          <div className={`dhw__result is-${w.kind}`}>
            <span className="dhw__total">{w.total}</span>
            <span className="dhw__what">
              <b>{verdictText(w)}</b>
              <small>
                <i className="is-hope">{w.hope}</i> + <i className="is-fear">{w.fear}</i>
                {w.advDie > 0 ? ` ${w.advantage === 'vantagem' ? '+' : '−'} ${w.advDie}` : ''}{w.modifier ? ` ${signed(w.modifier)}` : ''}
              </small>
            </span>
          </div>
        )}
        {done && w.hidden && w.difficulty == null && <p className="dhw__note">A Dificuldade não foi revelada.</p>}

        <ul className="dhw__tiles" aria-label="A conta">
          <li className="dhw__tile is-hope"><b>{done ? w.hope : `d${w.hopeSides}`}</b><small>Esperança</small></li>
          <li className="dhw__tile is-fear"><b>{done ? w.fear : 'd12'}</b><small>Medo</small></li>
          {w.advantage && <li className="dhw__tile"><b>{done ? `${w.advantage === 'vantagem' ? '+' : '−'}${w.advDie}` : 'd6'}</b><small>{w.advantage === 'vantagem' ? 'Vantagem' : 'Desvantagem'}</small></li>}
          {w.modifier !== 0 && <li className="dhw__tile"><b>{signed(w.modifier)}</b><small>Bônus</small></li>}
        </ul>
      </div>
    </div>
  )
}
