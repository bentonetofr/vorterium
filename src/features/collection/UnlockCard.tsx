import { useEffect, useRef, useState } from 'react'
import { usePresenceState } from '../../shared/components/Presence'
import { getSkin, type Tier } from '../dice3d/skins'
import { setMyDiceSkin } from '../dice3d/diceSkinService'
import type { DiceShowcase } from '../dice3d/DiceShowcase'
import { playUnlockSound } from './unlockSound'
import { playDiceRattle } from '../dice3d/sound'
import { didOf } from './achievements'
import { TIER_COLOR, TIER_LABEL } from './tiers'
import type { UnlockEvent } from './collectionService'
import './UnlockCard.css'

// ────────────────────────────────────────────────────────
// O cartão suspenso da conquista: cai do alto da tela com o dado novo girando num pedestal de luz, raios, chuva de faíscas,
// a raridade, o nome do dado e o que a pessoa fez pra ganhar (a regra é secreta até ganhar). Só o essencial: dado, nome e dois botões.
// ────────────────────────────────────────────────────────

export { TIER_COLOR, TIER_LABEL }

const SPARKS = Array.from({ length: 30 }, (_, i) => i)
const STARS = Array.from({ length: 10 }, (_, i) => i)
/** Quando a fanfarra de cada raridade já acabou (ms): aí o dado novo faz o som dele. */
const RATTLE_AFTER_MS: Record<Tier, number> = { comum: 1500, incomum: 1600, rara: 1700, epica: 1900, lendaria: 2000, mitica: 2900 }
/** Quanto o cartão fica na tela se ninguém fechar (ms). */
const STAY_MS = 20000

export function UnlockCard({ event, onClose }: { event: UnlockEvent; onClose: () => void }) {
  const presence = usePresenceState()
  const skin = getSkin(event.skin)
  const tier: Tier = skin.tier ?? 'comum'
  const [c1, c2] = TIER_COLOR[tier]
  const hostRef = useRef<HTMLDivElement>(null)
  const pedestalRef = useRef<HTMLDivElement>(null)
  const showcase = useRef<DiceShowcase | null>(null)
  const [simple, setSimple] = useState(false)
  const did = didOf(event.achievement)
  const [equip, setEquip] = useState<'idle' | 'saving' | 'done' | 'error'>('idle')

  // o dado girando (o 3D baixa na hora, num pedaço separado) e o som de entrada
  useEffect(() => {
    playUnlockSound(tier)
    // depois da fanfarra, o dado novo "rola" uma vez: quem ganhou um dado com som próprio já ouve como ele bate
    const rattle = skin.sound ? window.setTimeout(() => playDiceRattle(skin.sound), RATTLE_AFTER_MS[tier]) : 0
    let alive = true
    let made: DiceShowcase | null = null
    void Promise.all([import('../dice3d/DiceStage'), import('../dice3d/DiceShowcase')]).then(([stageMod, showMod]) => {
      if (!alive || !hostRef.current || !pedestalRef.current) return
      if (!stageMod.diceStageSupported()) { setSimple(true); return }
      try {
        made = new showMod.DiceShowcase(hostRef.current)
        showcase.current = made
        void made.show([{ id: skin.id, el: pedestalRef.current }])
      } catch { setSimple(true) }
    }).catch(() => { if (alive) setSimple(true) })
    return () => { alive = false; window.clearTimeout(rattle); showcase.current = null; made?.dispose() }
  }, [skin.id, skin.sound, tier])

  // some sozinho depois de um tempo
  useEffect(() => {
    const t = window.setTimeout(onClose, STAY_MS)
    return () => window.clearTimeout(t)
  }, [onClose])

  async function equipNow() {
    setEquip('saving')
    try { await setMyDiceSkin(skin.id); setEquip('done') } catch { setEquip('error') }
  }

  return (
    <div className={`uc uc--${tier}`} data-state={presence} role="alertdialog" aria-live="polite" aria-label={`Você ganhou o dado ${skin.name}`}
      style={{ ['--tc' as string]: c1, ['--tc2' as string]: c2 }}>
      <button type="button" className="uc__close" onClick={onClose} aria-label="Fechar">×</button>
      <span className="uc__shine" aria-hidden="true" />

      <div className="uc__show" ref={hostRef}>
        <span className="uc__rays" aria-hidden="true" />
        <div className="uc__burst" aria-hidden="true">
          {SPARKS.map((i) => <i key={i} style={{ ['--a' as string]: `${i * 12 + (i % 3) * 4}deg`, ['--d' as string]: `${90 + (i % 5) * 26}px`, ['--s' as string]: `${5 + (i % 4) * 2}px`, ['--t' as string]: `${(i % 6) * 40}ms` }} />)}
        </div>
        <div className="uc__stars" aria-hidden="true">
          {STARS.map((i) => <b key={i} style={{ ['--i' as string]: i }}>✦</b>)}
        </div>
        <div className="uc__pedestal" ref={pedestalRef}
          onMouseEnter={() => showcase.current?.setHover(skin.id)} onMouseLeave={() => showcase.current?.setHover(null)}>
          {simple && <span className="uc__swatch" style={{ background: `radial-gradient(circle at 35% 30%, ${skin.body}, ${skin.bodyEdge} 80%)`, borderColor: skin.trim, color: skin.ink }}>20</span>}
        </div>
        <span className="uc__base" aria-hidden="true" />
      </div>

      <div className="uc__text">
        <p className="uc__top"><span className="uc__tier">{TIER_LABEL[tier]}</span><span className="uc__ach">{event.title}</span></p>
        <h2 className="uc__title">{skin.name}</h2>
        {did && <p className="uc__did"><span aria-hidden="true">✓</span> {did}</p>}
      </div>

      <footer className="uc__foot">
        <div className="uc__actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>{equip === 'done' ? 'Fechar' : 'Depois'}</button>
          <button type="button" className="btn btn-primary uc__use" onClick={() => void equipNow()} disabled={equip === 'saving' || equip === 'done'}>
            {equip === 'done' ? '✓ Em uso' : equip === 'saving' ? 'Trocando...' : 'Usar agora'}
          </button>
        </div>
        {equip === 'error' && <p className="uc__err" role="alert">Não deu para trocar agora. Escolha em "Meus dados".</p>}
      </footer>
      <span className="uc__timer" aria-hidden="true" style={{ animationDuration: `${STAY_MS}ms` }} />
    </div>
  )
}
