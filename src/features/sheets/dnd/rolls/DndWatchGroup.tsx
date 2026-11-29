import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { DiceRoll } from '../../../../shared/types'
import { DEFAULT_SKIN } from '../../../dice3d/skins'
import type { StageDie } from '../../../dice3d/DiceStage'
import { revealCheckDc } from '../services/dndCheckService'
import { stageDiceFor } from './diceKinds'
import { useDiceStage } from './useDiceStage'
import { startAtFor } from '../../../dice/utils/rollClock'
import { groupRows, groupSummary, spreadTags, watchedCheck, type GroupRow } from './watchModel'
import '../components/DndSheet.css'
import '../components/DndMotion.css'
import './DndRolls.css'
import './DndRollsBook.css'

// ────────────────────────────────────────────────────────
// Vários jogadores rolando o mesmo tipo de teste ao mesmo tempo (o mestre pediu um teste para a mesa): em vez de um painel 3D novo
// para cada um (dezenas de segundos de espera e a página travando), os d20 de todos rolam JUNTOS numa mesa só, cada dado com o nome
// de quem rolou, e quando param aparece a lista de resultados do maior total para o menor, com Sucesso ou Falha quando há CD e um
// resumo ("7 passaram, 3 falharam"). Mesma moldura azul do painel de teste visto por quem não rolou. Não bloqueia o site: some
// sozinho depois de uns segundos (menos se tem mais gente esperando) ou no ×. Sem WebGL, só a lista.
// ────────────────────────────────────────────────────────

interface Props {
  rolls:    DiceRoll[]
  /** Nome da pessoa que rolou. */
  playerOf: (r: DiceRoll) => string
  /** Tem mais rolagens esperando: não demora no resultado. */
  hurry:    boolean
  onDone:   () => void
}

const HOLD_MS = 9000
const HOLD_FAST_MS = 4500
const NO_WEBGL_MS = 700

interface Tag { id: string; text: string; x: number; y: number; outcome: GroupRow['outcome'] }

/** Os d20 de uma rolagem no palco (só o primeiro termo: os dados de reação, como a Bênção, só entram na soma). */
function tableDice(roll: DiceRoll): StageDie[] {
  const first = (roll.roll_breakdown ?? []).slice(0, 1)
  return stageDiceFor(first, roll.dice_skin ?? DEFAULT_SKIN)
}

export function DndWatchGroup({ rolls, playerOf, hurry, onDone }: Props) {
  const stageRef = useRef<HTMLDivElement>(null)
  const { stage, simple } = useDiceStage(stageRef, 'wide')
  const [phase, setPhase] = useState<'rolling' | 'done'>('rolling')
  const [leaving, setLeaving] = useState(false)
  const [dcs, setDcs] = useState<Record<string, number | null>>({})
  const [tags, setTags] = useState<Tag[]>([])
  const onDoneRef = useRef(onDone)
  onDoneRef.current = onDone
  const hurryRef = useRef(hurry)
  hurryRef.current = hurry

  const dcFor = useCallback((r: DiceRoll) => dcs[r.roll_context?.request_id ?? ''] ?? null, [dcs])
  const rows = useMemo(() => groupRows(rolls, playerOf, dcFor), [rolls, playerOf, dcFor])
  const summary = useMemo(() => groupSummary(rows), [rows])
  const labels = useMemo(() => [...new Set(rolls.map((r) => watchedCheck(r).label))], [rolls])
  const sameLabel = labels.length === 1
  const done = phase === 'done'

  // onde cada jogador está na mesa: o nome vai em cima do dado dele (os d20 de uma rolagem ficam juntos; vale o que ficou à vista)
  const placeTags = useCallback(() => {
    if (!stage) return
    const pos = stage.screenPositions()
    const host = stageRef.current
    const w = host?.clientWidth ?? 0
    let at = 0
    const out: Tag[] = []
    for (const r of rolls) {
      const dice = tableDice(r)
      const kept = Math.max(0, dice.findIndex((d) => !d.dim))
      const p = pos[at + kept]
      at += dice.length
      if (!p) continue
      const row = rows.find((x) => x.id === r.id)
      // o nome não sai da mesa: encosta nas bordas quando o dado está perto delas
      const x = Math.min(Math.max(p.x, 36), Math.max(36, w - 36))
      out.push({ id: r.id, text: playerOf(r), x, y: Math.max(2, p.y - p.r - 18), outcome: row?.outcome ?? null })
    }
    setTags(spreadTags(out, host?.clientHeight ?? 260))
  }, [stage, rolls, rows, playerOf])

  // a CD oculta: uma consulta por pedido (o banco só diz a CD a quem tem direito a ela)
  useEffect(() => {
    let alive = true
    const asked = new Set<string>()
    for (const r of rolls) {
      const id = r.roll_context?.request_id
      if (!id || !watchedCheck(r).dcHidden || asked.has(id)) continue
      asked.add(id)
      void revealCheckDc(id).then((dc) => { if (alive) setDcs((m) => ({ ...m, [id]: dc })) }).catch(() => {})
    }
    return () => { alive = false }
  }, [rolls])

  // rola tudo junto, numa mesa só
  useEffect(() => {
    if (!stage && !simple) return   // espera o motor 3D ligar
    let alive = true
    const timers: number[] = []
    const dice = rolls.flatMap(tableDice)
    const play = stage && dice.length > 0
      // com muitos dados juntos o som seria uma barulheira: só toca quando são poucos
      ? stage.roll(dice, { skin: DEFAULT_SKIN, sound: dice.length <= 4, startAt: startAtFor(rolls.map((r) => r.id)) })
      : new Promise<void>((resolve) => { timers.push(window.setTimeout(resolve, NO_WEBGL_MS)) })
    void play.then(() => {
      if (!alive) return
      setPhase('done')
      const hold = hurryRef.current ? HOLD_FAST_MS : HOLD_MS
      timers.push(window.setTimeout(() => { if (alive) setLeaving(true) }, hold))
      timers.push(window.setTimeout(() => { if (alive) onDoneRef.current() }, hold + 360))
    })
    return () => { alive = false; timers.forEach((t) => window.clearTimeout(t)) }
    // só um grupo novo (ou o motor ficar pronto) reinicia
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rolls.map((r) => r.id).join(','), stage, simple])

  // parados, os nomes entram em cima dos dados (e acompanham a mesa se ela mudar de tamanho)
  useEffect(() => {
    if (!done || !stage) return
    placeTags()
    const host = stageRef.current
    if (!host) return
    const obs = new ResizeObserver(() => placeTags())
    obs.observe(host)
    return () => obs.disconnect()
  }, [done, stage, placeTags])

  const title = sameLabel ? labels[0] : 'Testes'
  const n = rolls.length
  const outcomeText = (r: GroupRow) => (r.hidden ? 'CD oculta' : r.outcome === 'success' ? 'Sucesso' : r.outcome === 'failure' ? 'Falha' : '')

  return (
    <div className="dwatch">
      <div className={`dsh-sheet dcp dcp--watch dcp--group${leaving ? ' is-leaving' : ''}`} role="status" aria-live="polite"
        aria-label={`${n} jogadores ${done ? 'rolaram' : 'estão rolando'}: ${title}`}>
        <button type="button" className="modal-close dcp__close" onClick={() => onDoneRef.current()} aria-label="Fechar">×</button>
        <div className="dcp__watchtag">
          <span aria-hidden="true">◉</span> <span className="dgrp__long">Rolagem em grupo · </span>{n} jogadores
        </div>

        <div className="dcp__frame">
          <h3 className="dcp__title">{title}<span>{done ? 'resultados' : 'rolando juntos…'}</span></h3>

          {!simple && (
            <div className="dgrp__table">
              <div ref={stageRef} className="dcp__canvas" aria-hidden="true" />
              {done && tags.map((t) => (
                <span key={t.id} className={`dgrp__tag${t.outcome ? ` is-${t.outcome}` : ''}`} style={{ left: t.x, top: t.y }} aria-hidden="true">{t.text}</span>
              ))}
              {!done && <span className="dcp__hint">{n} jogadores rolando…</span>}
            </div>
          )}

          {done && (
            <>
              {(summary.passed > 0 || summary.failed > 0) && (
                <p className="dgrp__summary">
                  <strong className="is-success">{summary.passed} {summary.passed === 1 ? 'passou' : 'passaram'}</strong>
                  <strong className="is-failure">{summary.failed} {summary.failed === 1 ? 'falhou' : 'falharam'}</strong>
                  {summary.open > 0 && <span>{summary.open} sem CD</span>}
                </p>
              )}
              <ol className="dgrp__list" aria-label="Resultados, do maior total para o menor">
                {rows.map((r) => (
                  <li key={r.id} className={`dgrp__row${r.outcome ? ` is-${r.outcome}` : ''}${r.crit ? ` is-${r.crit}` : ''}`}>
                    <span className="dgrp__who">
                      <b>{r.player}</b>{r.private && <span title="Rolagem privada"> 🔒</span>}
                      {(r.character && r.character !== r.player) || !sameLabel
                        ? <small>{[r.character && r.character !== r.player ? r.character : '', sameLabel ? '' : r.label].filter(Boolean).join(' · ')}</small>
                        : null}
                    </span>
                    <span className="dgrp__d20" title="Dado de 20 (o que valeu)">
                      {r.d20s.length > 1 ? `${r.d20s.join(' e ')} → ` : ''}<b>{r.natural}</b>
                      {r.crit === 'crit' && <i className="dgrp__crit" title="20 natural">★</i>}
                      {r.crit === 'fumble' && <i className="dgrp__crit dgrp__crit--bad" title="1 natural">✕</i>}
                    </span>
                    <span className="dgrp__total" title="Total">{r.total}</span>
                    <span className={`dgrp__out${r.outcome ? ` is-${r.outcome}` : ''}`}>{outcomeText(r)}</span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
