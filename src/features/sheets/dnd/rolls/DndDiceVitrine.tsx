import { useRef } from 'react'
import { useSkinShowcase } from '../../../dice/useSkinShowcase'
import { skinsFor } from '../../../dice3d/skins'
import { playSkinPreview } from '../../../dice3d/sound'
import { useFeatureAccess } from '../../../control/siteFeatures'
import { useCollection } from '../../../collection/collectionService'
import { CollectionProgress, LockedSkins } from '../../../collection/LockedSkins'
import { SkinTip, useSkinTip } from '../../../collection/SkinTip'

// ────────────────────────────────────────────────────────
// Aba "Dados" da janela de dados: a vitrine. Um d20 de cada conjunto gira
// devagar sobre o seu pedestal, com o nome embaixo; clicar escolhe o
// conjunto (vale para todas as suas rolagens, em qualquer aparelho). Com o mouse em cima de um conjunto aparece como ele foi ganho. A
// amostra de cor de cada conjunto aparece na hora e dá lugar ao dado 3D quando ele fica pronto (dice/useSkinShowcase.ts); sem WebGL
// na placa de vídeo, fica a amostra.
// ────────────────────────────────────────────────────────

interface Props { skin: string; error: string | null; onPick: (id: string) => void }

export function DndDiceVitrine({ skin, error, onPick }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const pedestals = useRef(new Map<string, HTMLElement>())
  // os conjuntos de todos e os exclusivos liberados para esta conta (o dos betas chega quando o acesso carrega)
  const { unlocked, info, loaded } = useCollection()
  const { bind, anchor } = useSkinTip()
  const skins = skinsFor(useFeatureAccess(), unlocked)
  const { simple, setHover: hover } = useSkinShowcase(hostRef, pedestals, skins.map((s) => s.id), 'vitrine')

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
                  {/* o marcador: some quando o d20 3D deste conjunto entra (data-die no pedestal); sem WebGL, fica */}
                  <span className={`ddw-skin__swatch${simple ? '' : ' ddw-skin__swatch--wait'}`} style={{ background: `radial-gradient(circle at 35% 30%, ${s.body}, ${s.bodyEdge} 75%)`, borderColor: s.trim, color: s.ink }}>20</span>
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
