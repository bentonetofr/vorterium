import { useCallback, useEffect, useMemo, useState } from 'react'
import { ModalOverlay } from '../../../../shared/components/ModalOverlay'
import { Presence } from '../../../../shared/components/Presence'
import type { DiceRoll } from '../../../../shared/types'
import { subscribeToRolls } from '../../../dice/services/diceService'
import { TRAIT_INFO } from '../catalog/rules'
import { requestSummary } from '../model/request'
import { DH_TRAITS } from '../model/types'
import { isDualityRoll, verdictText, watchedDuality } from '../model/watch'
import {
  closeDhCheckRequest, createDhCheckRequest, listDhRequestAnswers, listOpenDhCheckRequests, revealDhCheckDc, subscribeToDhCheckRequests,
  type DhCheckAdvantage, type DhCheckRequest, type DhCheckTrait,
} from '../services/dhCheckService'
import './DhCheck.css'

// ────────────────────────────────────────────────────────
// Mestre: um botão "Pedir teste" no alto da lista de fichas. Abre uma janelinha para pedir um teste a um ou mais jogadores (um atributo, a
// Conjuração ou só os Dados de Dualidade), com Dificuldade aberta ou oculta, vantagem ou desvantagem e teste de reação. Na mesma janela
// ficam os pedidos abertos com a resposta de cada jogador ao vivo (o total, com Esperança ou Medo, e se passou) e o botão de encerrar.
// ────────────────────────────────────────────────────────

export interface DhRequestPlayer { userId: string; name: string }

interface TraitChoice { value: string; trait: DhCheckTrait | null; label: string }
const CHOICES: readonly TraitChoice[] = [
  ...DH_TRAITS.map((t): TraitChoice => ({ value: t, trait: t, label: TRAIT_INFO[t].label })),
  { value: 'conjuracao', trait: 'conjuracao', label: 'Conjuração' },
  { value: 'dados', trait: null, label: 'Só os dados' },
]
const ADV: { value: DhCheckAdvantage; label: string }[] = [{ value: null, label: 'Normal' }, { value: 'vantagem', label: 'Vantagem' }, { value: 'desvantagem', label: 'Desvantagem' }]

interface DialogProps {
  campaignId: string
  players:    DhRequestPlayer[]
  open:       DhCheckRequest[]
  answers:    DiceRoll[]
  hiddenDc:   Record<string, number | null>
  refresh:    () => Promise<void>
  onClose:    () => void
}

function DhCheckRequestDialog({ campaignId, players, open, answers, hiddenDc, refresh, onClose }: DialogProps) {
  const [targets, setTargets] = useState<Set<string>>(() => new Set(players.map((p) => p.userId)))
  const [choice, setChoice] = useState('agility')
  const [custom, setCustom] = useState('')
  const [dc, setDc] = useState('12')
  const [hidden, setHidden] = useState(false)
  const [advantage, setAdvantage] = useState<DhCheckAdvantage>(null)
  const [reaction, setReaction] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const picked = CHOICES.find((c) => c.value === choice)!
  const label = custom.trim() || (picked.trait ? picked.label : 'Dualidade')
  const dcNum = dc.trim() === '' ? null : Math.max(1, Math.min(40, Number.parseInt(dc, 10) || 0)) || null
  const canSend = !busy && targets.size > 0

  async function send() {
    if (!canSend) return
    setBusy(true)
    setError(null)
    try {
      await createDhCheckRequest({ campaignId, targets: [...targets], trait: picked.trait, label, dc: dcNum, dcHidden: hidden && dcNum != null, advantage, reaction })
      setCustom('')
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível pedir o teste.')
    } finally { setBusy(false) }
  }

  async function close(id: string) {
    try { await closeDhCheckRequest(id); await refresh() } catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível encerrar.') }
  }

  const byId = useMemo(() => new Map(players.map((p) => [p.userId, p.name])), [players])

  return (
    <ModalOverlay onClose={onClose}>
      <section className="dhq-dialog" role="dialog" aria-modal="true" aria-labelledby="dhq-title">
        <header className="dhq-dialog__head">
          <h3 id="dhq-title">Pedir teste</h3>
          <button type="button" className="dhq-x" onClick={onClose} aria-label="Fechar">×</button>
        </header>
        <p className="dhq-hint">O teste abre na tela dos jogadores escolhidos, já com o atributo da ficha deles.</p>

        <div className="dhq-group">
          <span className="dhq-label">Jogadores</span>
          <div className="dhq-chips" role="group" aria-label="Jogadores">
            {players.length === 0 && <span className="dhq-hint">Nenhum jogador com ficha ainda.</span>}
            {players.map((p) => {
              const on = targets.has(p.userId)
              return <button key={p.userId} type="button" className={`dhq-chip${on ? ' is-on' : ''}`} aria-pressed={on}
                onClick={() => setTargets((t) => { const n = new Set(t); if (on) n.delete(p.userId); else n.add(p.userId); return n })}>{p.name}</button>
            })}
            {players.length > 1 && <button type="button" className="dhq-link" onClick={() => setTargets(new Set(players.map((p) => p.userId)))}>todos</button>}
          </div>
        </div>

        <div className="dhq-group">
          <span className="dhq-label">Teste</span>
          <div className="dhq-chips" role="group" aria-label="Atributo do teste">
            {CHOICES.map((c) => <button key={c.value} type="button" className={`dhq-chip${choice === c.value ? ' is-on' : ''}`} aria-pressed={choice === c.value} onClick={() => setChoice(c.value)}>{c.label}</button>)}
          </div>
          <input className="dhq-input" value={custom} maxLength={80} placeholder={`Nome do teste (opcional) — ${picked.trait ? picked.label : 'Dualidade'}`} onChange={(e) => setCustom(e.target.value)} aria-label="Nome do teste" />
        </div>

        <div className="dhq-row">
          <label className="dhq-num">Dificuldade
            <input className="dhq-input dhq-input--num" inputMode="numeric" value={dc} placeholder="sem" onChange={(e) => setDc(e.target.value.replace(/\D/g, '').slice(0, 2))} />
          </label>
          <button type="button" className={`dhq-chip${hidden ? ' is-on' : ''}`} aria-pressed={hidden} disabled={dcNum == null} onClick={() => setHidden((h) => !h)}
            title="O jogador vê “Dificuldade ?” antes de rolar e descobre depois">Dificuldade oculta</button>
          <label className="dhq-check"><input type="checkbox" checked={reaction} onChange={(e) => setReaction(e.target.checked)} /> Teste de reação</label>
        </div>

        <div className="dhq-seg" role="group" aria-label="Vantagem ou desvantagem">
          {ADV.map((a) => <button key={a.label} type="button" className={advantage === a.value ? 'is-on' : ''} aria-pressed={advantage === a.value} onClick={() => setAdvantage(a.value)}>{a.label}</button>)}
        </div>

        <button type="button" className="dhq-btn dhq-btn--primary dhq-go" disabled={!canSend} onClick={() => void send()}>{busy ? 'Enviando…' : `Pedir ${label}`}</button>
        {error && <p className="dhq-warn" role="alert">{error}</p>}

        {open.length > 0 && (
          <ul className="dhq-list" aria-label="Pedidos abertos">
            {open.map((r) => {
              const dcShown = r.dc_hidden ? hiddenDc[r.id] ?? null : r.dc
              return (
                <li key={r.id} className="dhq-req">
                  <div className="dhq-req__head">
                    <strong>{r.label}</strong>
                    <span className="dhq-tag">{requestSummary(r) || 'sem Dificuldade'}{r.dc_hidden && dcShown != null ? ` (${dcShown})` : ''}</span>
                    <button type="button" className="dhq-link" onClick={() => void close(r.id)}>Encerrar</button>
                  </div>
                  <ul className="dhq-answers">
                    {r.targets.map((t) => {
                      const a = [...answers].reverse().find((x) => x.user_id === t && x.roll_context?.request_id === r.id && isDualityRoll(x))
                      const w = a ? watchedDuality(a, dcShown) : null
                      return (
                        <li key={t} className={`dhq-answer${w ? ` is-${w.kind}` : ''}${w?.success === true ? ' is-win' : w?.success === false ? ' is-lose' : ''}`}>
                          <span>{a?.roll_context?.character || byId.get(t) || 'Jogador'}</span>
                          {w ? (
                            <span className="dhq-answer__total">
                              <small><i className="is-hope">{w.hope}</i><i className="is-fear">{w.fear}</i></small>
                              <strong>{w.total}</strong>
                              <em>{verdictText(w)}</em>
                            </span>
                          ) : <span className="dhq-hint">aguardando…</span>}
                        </li>
                      )
                    })}
                  </ul>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </ModalOverlay>
  )
}

/** O botão "Pedir teste" do mestre (e a janelinha que ele abre). */
export function DhCheckRequestCard({ campaignId, players }: { campaignId: string; players: DhRequestPlayer[] }) {
  const [shown, setShown] = useState(false)
  const [open, setOpen] = useState<DhCheckRequest[]>([])
  const [answers, setAnswers] = useState<DiceRoll[]>([])
  const [hiddenDc, setHiddenDc] = useState<Record<string, number | null>>({})

  const refresh = useCallback(async () => {
    const list = await listOpenDhCheckRequests(campaignId)
    setOpen(list)
    setAnswers(await listDhRequestAnswers(campaignId, list.map((r) => r.id)))
    for (const r of list.filter((x) => x.dc_hidden)) void revealDhCheckDc(r.id).then((v) => setHiddenDc((m) => ({ ...m, [r.id]: v })))
  }, [campaignId])

  useEffect(() => { void refresh() }, [refresh])
  useEffect(() => subscribeToDhCheckRequests(campaignId, () => { void refresh() }), [campaignId, refresh])
  useEffect(() => subscribeToRolls(campaignId, (row) => {
    if (!row.roll_context?.request_id) return
    setAnswers((a) => (a.some((x) => x.id === row.id) ? a : [...a, row]))
  }), [campaignId])

  return (
    <div className="dhq-bar">
      <button type="button" className="dhq-btn dhq-btn--primary" onClick={() => setShown(true)} aria-haspopup="dialog">Pedir teste</button>
      {open.length > 0 && <button type="button" className="dhq-link" onClick={() => setShown(true)}>{open.length === 1 ? '1 pedido aberto' : `${open.length} pedidos abertos`}</button>}
      <Presence show={shown}>
        {() => <DhCheckRequestDialog campaignId={campaignId} players={players} open={open} answers={answers} hiddenDc={hiddenDc} refresh={refresh} onClose={() => setShown(false)} />}
      </Presence>
    </div>
  )
}
