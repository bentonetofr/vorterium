import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { DiceRoll } from '../../../../shared/types'
import { startAtFor } from '../../../dice/utils/rollClock'
import { DEFAULT_SKIN } from '../../../dice3d/skins'
import type { StageDie } from '../../../dice3d/DiceStage'
import { spreadTags } from '../../dnd/rolls/watchModel'
import { useDiceStage } from '../../dnd/rolls/useDiceStage'
import { dualityStageDice, groupRows, groupSummary, testLabel, verdictText } from '../model/watch'
import { revealDhCheckDc } from '../services/dhCheckService'
import './DhWatch.css'

// ────────────────────────────────────────────────────────
// Vários jogadores rolando Dualidade ao mesmo tempo (o mestre pediu um teste para a mesa): os dados de todos rolam JUNTOS numa mesa
// só, e quando param cada dado Esperança leva o nome de quem rolou. Depois vem a lista de resultados do maior total para o menor,
// com o veredito quando há Dificuldade e um resumo ("4 passaram, 1 falhou"). Não bloqueia o site: some sozinho (menos se tem mais
// gente esperando) ou no ×. Sem WebGL, só a lista.
// ────────────────────────────────────────────────────────

interface Props {
  rolls:    DiceRoll[]
  playerOf: (r: DiceRoll) => string
  hurry:    boolean
  onDone:   () => void
}

const HOLD_MS = 9000
const HOLD_FAST_MS = 4500
const NO_WEBGL_MS = 700

interface Tag { id: string; text: string; x: number; y: number; kind: 'esperanca' | 'medo' | 'critico' }

const diceOf = (r: DiceRoll): StageDie[] => dualityStageDice(r.roll_context!.duality!, r.dice_skin)

export function DhWatchGroup({ rolls, playerOf, hurry, onDone }: Props) {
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
  const labels = useMemo(() => [...new Set(rolls.map((r) => testLabel(r.roll_label)))], [rolls])
  const sameLabel = labels.length === 1
  const done = phase === 'done'

  // onde cada jogador está na mesa: o nome vai em cima do Dado de Esperança dele
  const placeTags = useCallback(() => {
    if (!stage) return
    const pos = stage.screenPositions()
    const host = stageRef.current
    const w = host?.clientWidth ?? 0
    let at = 0
    const out: Tag[] = []
    for (const r of rolls) {
      const n = diceOf(r).length
      const p = pos[at]
      at += n
      if (!p) continue
      const row = rows.find((x) => x.id === r.id)
      const x = Math.min(Math.max(p.x, 36), Math.max(36, w - 36))
      out.push({ id: r.id, text: playerOf(r), x, y: Math.max(2, p.y - p.r - 18), kind: row?.kind ?? 'esperanca' })
    }
    setTags(spreadTags(out, host?.clientHeight ?? 300))
  }, [stage, rolls, rows, playerOf])

  // a Dificuldade oculta: uma consulta por pedido (o banco só diz a quem tem direito a ela)
  useEffect(() => {
    let alive = true
    const asked = new Set<string>()
    for (const r of rolls) {
      const id = r.roll_context?.request_id
      if (!id || !r.roll_context?.dc_hidden || asked.has(id)) continue
      asked.add(id)
      void revealDhCheckDc(id).then((dc) => { if (alive) setDcs((m) => ({ ...m, [id]: dc })) }).catch(() => {})
    }
    return () => { alive = false }
  }, [rolls])

  // rola tudo junto, numa mesa só
  useEffect(() => {
    if (!stage && !simple) return   // espera o motor 3D ligar
    let alive = true
    const timers: number[] = []
    const dice = rolls.flatMap(diceOf)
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

  const n = rolls.length
  const title = sameLabel ? labels[0] : 'Testes'
  const outText = (r: (typeof rows)[number]) => (r.hidden ? 'Dif. oculta' : verdictText({ kind: r.kind, success: r.success, hidden: false }))

  return (
    <div className="dhw-hub">
      <div className={`dhw dhw--group${leaving ? ' is-leaving' : ''}`} role="status" aria-live="polite" aria-label={`${n} jogadores ${done ? 'rolaram' : 'estão rolando'}: ${title}`}>
        <header className="dhw__head">
          <span className="dhw__who"><span className="dhw__dots" aria-hidden="true"><i /><i /></span>Rolagem em grupo · {n} jogadores</span>
          <button type="button" className="dhw__close" onClick={() => onDoneRef.current()} aria-label="Fechar">×</button>
        </header>

        <div className="dhw__test">
          <h3 className="dhw__title">{title}<span>{done ? 'resultados' : 'rolando juntos…'}</span></h3>
        </div>

        {!simple && (
          <div className="dhw__stage dhw__table" aria-hidden="true">
            <div ref={stageRef} className="dhw__canvas" />
            {done && tags.map((t) => <span key={t.id} className={`dhw__tag is-${t.kind}`} style={{ left: t.x, top: t.y }}>{t.text}</span>)}
            <span className="dhw__legend"><i className="is-hope" />Esperança<i className="is-fear" />Medo</span>
            {!done && <span className="dhw__hint">{n} jogadores rolando…</span>}
          </div>
        )}

        {done && (
          <>
            <p className="dhw__summary">
              {(summary.passed > 0 || summary.failed > 0) && (
                <>
                  <strong className="is-ok">{summary.passed} {summary.passed === 1 ? 'passou' : 'passaram'}</strong>
                  <strong className="is-bad">{summary.failed} {summary.failed === 1 ? 'falhou' : 'falharam'}</strong>
                </>
              )}
              {summary.open > 0 && <span>{summary.open} sem Dificuldade</span>}
              <span>{summary.hope} com Esperança · {summary.fear} com Medo{summary.crit > 0 ? ` · ${summary.crit} crítico${summary.crit > 1 ? 's' : ''}` : ''}</span>
            </p>
            <ol className="dhw__list" aria-label="Resultados, do maior total para o menor">
              {rows.map((r) => (
                <li key={r.id} className={`dhw__row is-${r.kind}`}>
                  <span className="who">
                    <b>{r.player}{r.private && <span title="Rolagem privada"> 🔒</span>}</b>
                    {(r.character && r.character !== r.player) || !sameLabel
                      ? <small>{[r.character && r.character !== r.player ? r.character : '', sameLabel ? '' : r.label].filter(Boolean).join(' · ')}</small>
                      : null}
                  </span>
                  <span className="pair" title="Esperança e Medo"><i className="is-hope">{r.hope}</i><i className="is-fear">{r.fear}</i></span>
                  <span className="tot" title="Total">{r.total}</span>
                  <span className={`out${r.success === true ? ' is-win' : r.success === false ? ' is-lose' : ''}`}>{outText(r)}</span>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </div>
  )
}
