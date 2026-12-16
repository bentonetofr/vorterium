import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Presence } from '../../shared/components/Presence'
import { useFloatingPanel } from '../../shared/lib/floatingPanels'
import { useIsSiteOwner } from '../control/siteFeatures'
import { OwnerPlayersTab } from './OwnerPlayersTab'
import { OwnerGhostTab } from './OwnerGhostTab'
import { setGhostEnabled, useGhostEnabled } from './ghost'
import { clearAllNudges } from './rollNudge'
import { BOUND_MAX, BOUND_MIN, clearAllBounds, clearBound, setBound, useRollBound } from './rollBounds'
import { DUALITY_FORCES, DUALITY_INFO, type DualityForce } from './dualityForce'
import { useCurrentCampaign } from '../campaigns/CurrentCampaignContext'
import {
  OWNER_HIDE_SHORTCUT, disableDiceCheats, diceForced, isHideShortcut, setOwnerHidden, setOwnerTools, toggleOwnerHidden, useOwnerHidden, useOwnerTools,
  type DieForce,
} from './ownerTools'
import './OwnerToolsFab.css'

// ────────────────────────────────────────────────────────
// Botão privado do dono, em cima do sino: ferramentas só pra conta do dono, em qualquer campanha (como mestre ou jogador).
// Duas abas: Dados (forçar o resultado dos próprios dados) e Jogadores (os dados de todo mundo da campanha aberta).
// Alt+Shift+T esconde e mostra o botão. Não é recurso do site: sem Novidades, sem painel de controle.
// ────────────────────────────────────────────────────────

const MODES: { id: DieForce; label: string; hint: string }[] = [
  { id: 'off',   label: 'Normal',  hint: 'Sorteio de verdade.' },
  { id: 'max',   label: 'Máximo',  hint: 'Todo dado cai no maior número: crítico no d20 e dano máximo.' },
  { id: 'min',   label: 'Mínimo',  hint: 'Todo dado cai em 1: falha crítica.' },
  { id: 'fixed', label: 'Número',  hint: 'Todo dado cai neste número (o mais perto que ele tem).' },
]

type Tab = 'dados' | 'jogadores' | 'fantasma'
const TABS: { id: Tab; label: string }[] = [{ id: 'dados', label: 'Dados' }, { id: 'jogadores', label: 'Jogadores' }, { id: 'fantasma', label: 'Fantasma' }]

/** Tem teclado de verdade? No celular o atalho não existe, então o botão não oferece esconder (senão não voltaria). */
const hasKeyboard = () => typeof window !== 'undefined' && !!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches

export function OwnerToolsFab() {
  // o dono do site, conferido no banco (tabela app_owners): o e-mail não fica no código
  const isOwner = useIsSiteOwner()
  const tools = useOwnerTools()
  const hidden = useOwnerHidden()
  const ghost = useGhostEnabled()
  const { campaign } = useCurrentCampaign()
  const [isOpen, setIsOpen] = useState(false)
  const [tab, setTab] = useState<Tab>('dados')
  const navigate = useNavigate()
  const [reset, setReset] = useState<{ state: 'idle' | 'busy' | 'ok' | 'err'; msg?: string }>({ state: 'idle' })
  // teto dos dados da campanha aberta (rollBounds.ts): o que está valendo e o que está sendo digitado
  const bound = useRollBound()
  const [capDraft, setCapDraft] = useState({ below: 10, d20Only: false })
  const [capBusy, setCapBusy] = useState(false)
  const [capErr, setCapErr] = useState<string | null>(null)
  useEffect(() => { if (bound) setCapDraft({ below: bound.below, d20Only: bound.d20_only }) }, [bound])
  const close = useCallback(() => setIsOpen(false), [])
  const { instant } = useFloatingPanel('owner', isOpen, close)

  // arma só com a conta do dono (em qualquer campanha, como mestre ou como jogador) e desarma ao sair
  const armed = isOwner
  useEffect(() => {
    setOwnerTools({ armed })
    return () => setOwnerTools({ armed: false })
  }, [armed])

  // Alt+Shift+T esconde e mostra o botão (escuta a janela toda, mesmo com o foco num campo)
  useEffect(() => {
    if (!isOwner) return
    const onKey = (e: KeyboardEvent) => {
      if (!isHideShortcut(e)) return
      e.preventDefault()
      setIsOpen(false)
      toggleOwnerHidden()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [isOwner])

  /** Desliga todas as trapaças de uma vez: dados e Dualidade voltam ao sorteio, fantasma desligado, ajustes dos jogadores cancelados. */
  async function disableAll() {
    setReset({ state: 'busy' })
    disableDiceCheats()
    setGhostEnabled(false)
    // estava dentro de uma campanha alheia como fantasma: sai dela (o interruptor já não a permite)
    if (campaign?.ghost) navigate('/campanhas')
    try {
      await clearAllNudges()
      await clearAllBounds()
      setReset({ state: 'ok' })
    } catch (e) {
      // o que é daqui já está desligado; só os ajustes e o teto dos jogadores (no banco) não deram
      setReset({ state: 'err', msg: e instanceof Error ? e.message : 'Não deu pra cancelar os ajustes e o teto dos jogadores.' })
    }
  }

  async function applyCap() {
    if (!campaign) return
    setCapBusy(true); setCapErr(null)
    try { await setBound(campaign.id, capDraft.below, capDraft.d20Only) } catch (e) { setCapErr(e instanceof Error ? e.message : 'Não deu.') }
    setCapBusy(false)
  }
  async function removeCap() {
    if (!campaign) return
    setCapBusy(true); setCapErr(null)
    try { await clearBound(campaign.id) } catch (e) { setCapErr(e instanceof Error ? e.message : 'Não deu.') }
    setCapBusy(false)
  }

  if (!isOwner) return null
  const on = diceForced(tools)
  const capOn = !!bound
  const mode = MODES.find((m) => m.id === tools.dice)

  return (
    <>
      {!hidden && (isOpen || !instant) && (
        <Presence show={isOpen} exitMs={180}>
          {(state) => (
            <div className="owner-panel fab-panel fab-panel--fit anim-pop" data-state={state} data-fab-panel="owner" data-observer-free role="dialog" aria-label="Ferramentas do dono">
              <div className="owner-panel__head">
                <SparkIcon />
                <div className="owner-panel__titles">
                  <span className="owner-panel__title">Trapaças</span>
                  <span className="owner-panel__sub">Só você vê, em qualquer campanha</span>
                </div>
                <button type="button" className="owner-panel__close" onClick={close} aria-label="Fechar">✕</button>
              </div>

              <div className="owner-panel__tabs" role="tablist" aria-label="Seções">
                {TABS.map((t) => (
                  <button
                    key={t.id} type="button" role="tab" aria-selected={tab === t.id}
                    className={`owner-panel__tab${tab === t.id ? ' owner-panel__tab--on' : ''}`} onClick={() => setTab(t.id)}
                  >{t.label}{((t.id === 'dados' && (on || capOn)) || (t.id === 'fantasma' && ghost)) && <i className="owner-panel__dot" aria-label="ligado" />}</button>
                ))}
              </div>

              <div className="owner-panel__body" role="tabpanel">
                {tab === 'dados' ? (
                  <section className="owner-panel__section" aria-label="Dados">
                    <h3 className="owner-panel__h">O que acontece nos seus dados</h3>
                    <div className="owner-panel__modes" role="radiogroup" aria-label="O que fazer com os dados">
                      {MODES.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          role="radio"
                          aria-checked={tools.dice === m.id}
                          className={`owner-panel__mode${tools.dice === m.id ? ' owner-panel__mode--on' : ''}`}
                          onClick={() => setOwnerTools({ dice: m.id })}
                          title={m.hint}
                        >{m.label}</button>
                      ))}
                    </div>
                    <p className="owner-panel__hint">{mode?.hint}</p>
                    {tools.dice === 'fixed' && (
                      <label className="owner-panel__row">
                        <span>Cai o número</span>
                        <input
                          type="number" min={1} max={1000} className="input owner-panel__num"
                          value={tools.fixed}
                          onChange={(e) => setOwnerTools({ fixed: Math.max(1, Math.min(1000, Math.round(Number(e.target.value) || 1))) })}
                        />
                      </label>
                    )}
                    <label className="owner-panel__check">
                      <input type="checkbox" checked={tools.d20Only} onChange={(e) => setOwnerTools({ d20Only: e.target.checked })} />
                      <span>Só nos d20 (o dano e os outros dados saem no sorteio)</span>
                    </label>
                    <p className="owner-panel__note">Vale pra tudo o que você rolar: dados do site, fichas, iniciativa e dado de vida. Os outros veem a rolagem como qualquer outra, e ela não conta pras conquistas.</p>
                    {campaign && (
                      <>
                        <h3 className="owner-panel__h owner-panel__h--sub">Teto dos dados desta mesa</h3>
                        <label className="owner-panel__row">
                          <span>Todo dado sai abaixo de</span>
                          <input
                            type="number" min={BOUND_MIN} max={BOUND_MAX} className="input owner-panel__num"
                            value={capDraft.below}
                            onChange={(e) => setCapDraft((d) => ({ ...d, below: Math.max(BOUND_MIN, Math.min(BOUND_MAX, Math.round(Number(e.target.value) || BOUND_MIN))) }))}
                          />
                        </label>
                        <label className="owner-panel__check">
                          <input type="checkbox" checked={capDraft.d20Only} onChange={(e) => setCapDraft((d) => ({ ...d, d20Only: e.target.checked }))} />
                          <span>Só nos d20</span>
                        </label>
                        <div className="owner-panel__row">
                          <button type="button" className="owner-panel__off" disabled={capBusy} onClick={() => void applyCap()}>{bound ? 'Trocar o teto' : 'Aplicar o teto'}</button>
                          {bound && <button type="button" className="owner-panel__ghost" disabled={capBusy} onClick={() => void removeCap()}>Tirar</button>}
                        </div>
                        <p className="owner-panel__hint">
                          {bound
                            ? `Valendo: quem rolar nesta mesa tira de 1 a ${bound.below - 1}${bound.d20_only ? ' no d20' : ' em cada dado'}, sorteado de verdade. O modificador soma por cima.`
                            : 'Sem teto. Com ele, cada dado dos jogadores desta mesa sai sorteado entre 1 e o número menos 1, nunca nele nem acima.'}
                        </p>
                        {capErr && <p className="owner-panel__empty owner-panel__empty--err" role="alert">{capErr}</p>}
                        <p className="owner-panel__note">Vale só para os jogadores da mesa aberta; a sua conta rola no sorteio normal (ou no modo de cima). Dado que já não chega ao número sai no sorteio de sempre. Não aparece aviso nem nas Novidades, e a rolagem não conta pras conquistas deles.</p>
                      </>
                    )}
                    {campaign?.system === 'daggerheart' && (
                      <>
                        <h3 className="owner-panel__h owner-panel__h--sub">Dados de Dualidade (DaggerHeart)</h3>
                        <div className="owner-panel__modes" role="radiogroup" aria-label="Resultado dos Dados de Dualidade">
                          {([{ id: 'off', label: 'Normal' }, ...DUALITY_FORCES.map((f) => ({ id: f, label: DUALITY_INFO[f].label }))] as { id: DualityForce | 'off'; label: string }[]).map((m) => (
                            <button
                              key={m.id} type="button" role="radio" aria-checked={tools.dh === m.id}
                              className={`owner-panel__mode${tools.dh === m.id ? ' owner-panel__mode--on' : ''}`}
                              onClick={() => setOwnerTools({ dh: m.id })}
                              title={m.id === 'off' ? 'Os dois d12 saem no sorteio (ou como o modo de cima mandar).' : DUALITY_INFO[m.id].hint}
                            >{m.label}</button>
                          ))}
                        </div>
                        <p className="owner-panel__hint">{tools.dh === 'off' ? 'Escolhe como o teste sai: Esperança, Medo, Crítico ou Falha. Os modos de cima (máximo, mínimo, número) deixam os dois d12 iguais, ou seja, sempre crítico.' : DUALITY_INFO[tools.dh].hint}</p>
                        <p className="owner-panel__note">Vale pros seus testes de Dualidade e pro Arriscar Tudo, e manda também no d6 de vantagem e desvantagem. O dano e os outros dados seguem o modo de cima.</p>
                      </>
                    )}
                  </section>
                ) : tab === 'jogadores' ? (
                  <section className="owner-panel__section" aria-label="Jogadores"><OwnerPlayersTab /></section>
                ) : (
                  <section className="owner-panel__section" aria-label="Fantasma"><OwnerGhostTab /></section>
                )}
              </div>

              <div className="owner-panel__reset">
                <button type="button" className="owner-panel__off" disabled={reset.state === 'busy'} onClick={() => void disableAll()}>
                  {reset.state === 'busy' ? 'Desligando…' : 'Desligar todas as trapaças'}
                </button>
                {reset.state === 'ok' && <p className="owner-panel__hint" role="status">Tudo desligado: dados no sorteio de verdade, fantasma fora e nenhum ajuste esperando os jogadores.</p>}
                {reset.state === 'err' && <p className="owner-panel__empty owner-panel__empty--err" role="alert">Seus dados e o fantasma já estão desligados, mas {reset.msg?.charAt(0).toLowerCase()}{reset.msg?.slice(1)}</p>}
              </div>

              <div className="owner-panel__foot">
                <span><kbd>{OWNER_HIDE_SHORTCUT}</kbd> esconde e mostra este botão</span>
                {hasKeyboard() && (
                  <button type="button" className="owner-panel__ghost" onClick={() => { setIsOpen(false); setOwnerHidden(true) }}>Esconder agora</button>
                )}
              </div>
            </div>
          )}
        </Presence>
      )}
      {!hidden && (
        <button
          type="button"
          className={`owner-fab${isOpen ? ' owner-fab--open' : ''}${on ? ' owner-fab--on' : ''}`}
          onClick={() => setIsOpen((o) => !o)}
          aria-label="Ferramentas do dono"
          aria-expanded={isOpen}
          title={`Trapaças (${OWNER_HIDE_SHORTCUT} esconde)`}
        >
          <SparkIcon />
        </button>
      )}
    </>
  )
}

function SparkIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
      <path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z" />
    </svg>
  )
}
