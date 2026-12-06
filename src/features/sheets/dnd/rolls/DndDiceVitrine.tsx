import { useEffect, useRef, useState } from 'react'
import { skinsFor } from '../../../dice3d/skins'
import { playSkinPreview } from '../../../dice3d/sound'
import { useFeatureAccess } from '../../../control/siteFeatures'
import { useCollection } from '../../../collection/collectionService'
import { CollectionProgress, LockedSkins } from '../../../collection/LockedSkins'
import { SkinTip, useSkinTip } from '../../../collection/SkinTip'
import type { DiceShowcase } from '../../../dice3d/DiceShowcase'

// ────────────────────────────────────────────────────────
// Aba "Dados" da janela de dados: a vitrine. Um d20 de cada conjunto gira
// devagar sobre o seu pedestal, com o nome embaixo; clicar escolhe o
// conjunto (vale para todas as suas rolagens, em qualquer aparelho). Com o mouse em cima de um conjunto aparece como ele foi ganho. Sem
// WebGL (ou com "reduzir movimento"), cada conjunto aparece como uma amostra
// de cor.
// ────────────────────────────────────────────────────────

interface Props { skin: string; error: string | null; onPick: (id: string) => void }

export function DndDiceVitrine({ skin, error, onPick }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const pedestals = useRef(new Map<string, HTMLElement>())
  const showcase = useRef<DiceShowcase | null>(null)
  const [simple, setSimple] = useState(false)
  // os conjuntos de todos e os exclusivos liberados para esta conta (o dos betas chega quando o acesso carrega)
  const { unlocked, info, loaded } = useCollection()
  const { bind, anchor } = useSkinTip()
  const skins = skinsFor(useFeatureAccess(), unlocked)
  const skinKey = skins.map((s) => s.id).join(',')

  useEffect(() => {
    let alive = true
    let made: DiceShowcase | null = null
    void Promise.all([import('../../../dice3d/DiceStage'), import('../../../dice3d/DiceShowcase')]).then(([stageMod, showMod]) => {
      if (!alive || !hostRef.current) return
      if (!stageMod.diceStageSupported()) { setSimple(true); return }
      try {
        made = new showMod.DiceShowcase(hostRef.current)
        showcase.current = made
        const items = skinKey.split(',').flatMap((id) => { const el = pedestals.current.get(id); return el ? [{ id, el }] : [] })
        void made.show(items)
      } catch { setSimple(true) }
    }).catch(() => { if (alive) setSimple(true) })
    return () => { alive = false; showcase.current = null; made?.dispose() }
  }, [skinKey])

  const hover = (id: string | null) => showcase.current?.setHover(id)

  return (
    <div className="ddw-vitrine" ref={hostRef}>
      <p className="ddw-vitrine__intro">Escolha o conjunto de dados. É com ele que os seus dados rolam na mesa, e é assim que os outros jogadores os veem.</p>
      <CollectionProgress unlocked={unlocked} loaded={loaded} />
      <ul className="ddw-skins">
        {skins.map((s) => {
          const on = skin === s.id
          return (
            <li key={s.id}>
              <button type="button" className={`ddw-skin${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => { playSkinPreview(s.sound); onPick(s.id) }}
                {...bind(s.id, hover)}
                style={{ ['--skin-glow' as string]: s.glowPower > 0 ? s.glow : s.trim }}>
                <span className="ddw-skin__pedestal" ref={(el) => { if (el) pedestals.current.set(s.id, el); else pedestals.current.delete(s.id) }}>
                  {simple && (
                    <span className="ddw-skin__swatch" style={{ background: `radial-gradient(circle at 35% 30%, ${s.body}, ${s.bodyEdge} 75%)`, borderColor: s.trim, color: s.ink }}>20</span>
                  )}
                </span>
                {s.exclusive && <span className="ddw-skin__tag">Exclusivo</span>}
                <strong className="ddw-skin__name">{s.name}</strong>
                <span className="ddw-skin__state">{on ? 'Em uso' : 'Usar estes dados'}</span>
              </button>
            </li>
          )
        })}
        <LockedSkins unlocked={unlocked} loaded={loaded} />
      </ul>
      {error && <p className="ddw-error" role="alert">{error}</p>}
      <SkinTip anchor={anchor} info={info} />
    </div>
  )
}
