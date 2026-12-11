import { useCallback, useEffect, useRef, useState } from 'react'
import type { CampaignWithRole } from '../../../shared/types'
import {
  createWorldStorage, getMyCharacter, VORTABLE_ASSETS, watchCharacters,
  type CampaignCharacter,
} from '../services/vortableService'
import { useMesaStream } from '../../mesa/MesaStreamProvider'
import { talkIds } from '../../mesa/mesaSession'
import { useVortableNet } from '../net/VortableNetProvider'
import { useVortableWorlds } from '../worlds/VortableWorldProvider'
import { EngineStage } from './EngineStage'
import { SceneOverlay } from './SceneOverlay'
import { SpectatorStage } from './SpectatorStage'
import { getResume, patchResume } from '../resume/resumeStore'
import { loadPlayPosition, savePlayPosition } from '../resume/playPosition'
import { setLocalZone } from '../enemies/localZone'
import { CreatureSfxToggle } from '../enemies/CreatureSfxToggle'
import './SceneBar.css'
import './SpectatorStage.css'
import './DoorPrompt.css'
import { StageNotice, splitErrorText } from './StageNotice'
import { CharacterStudio } from './CharacterStudio'
import { TouchLayer } from './TouchControls'
import { primePlayZoom } from '../touch/playZoom'
import { vtError } from '../errors/vtErrors'
import { errorText } from '../errors/vtCodes'

/**
 * Jogador: só a tela do jogo, com o personagem que ele criou na ficha (fixo nesta campanha).
 * Sem personagem ainda, oferece o atalho pro criador; salvou, entra.
 */
export function PlayerStage({ campaign, userId }: { campaign: CampaignWithRole; userId: string }) {
  // undefined = carregando · null = ainda não tem boneco
  const [mine, setMine] = useState<CampaignCharacter | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  // o boneco está parado numa saída esperando o mestre dizer sim ou não (destino mostrado na tela)
  const [waitingDoor, setWaitingDoor] = useState<string | null>(null)
  // cena do mestre por cima do jogo (preto, pausa, imagem, título)
  const { stage, masterAway } = useMesaStream()
  const vnet = useVortableNet()
  // o mundo que o mestre abriu: se ele abrir outro, o jogo recomeça nele
  const { active, ready } = useVortableWorlds()
  const allowSpectate = stage.spectate.allow
  const covered = stage.scene.kind !== 'game' || !!stage.document
  const coveredRef = useRef(covered)
  const gameRef = useRef<{ setInputLocked(locked: boolean): void; rename(): void; setZoom(zoom: number): void; cinema(ids: string[] | null): void; portrait(id: string): HTMLCanvasElement | null } | null>(null)
  // câmera de conversa: os personagens em cena (null = câmera normal)
  const talkKey = talkIds(stage.scene)?.join('|') ?? ''
  const talkRef = useRef<string[] | null>(talkKey ? talkKey.split('|') : null)
  useEffect(() => {
    talkRef.current = talkKey ? talkKey.split('|') : null
    gameRef.current?.cinema(talkRef.current)
  }, [talkKey])
  const portrait = useCallback((id: string) => gameRef.current?.portrait(id) ?? null, [])
  useEffect(() => {
    coveredRef.current = covered
    gameRef.current?.setInputLocked(covered)
  }, [covered])
  // o mestre desligou os espectadores: quem assistia volta pro jogo
  useEffect(() => { if (!allowSpectate && vnet.watching) vnet.setWatching(false) }, [allowSpectate, vnet.watching])
  // o personagem da ficha mudou de nome: os outros veem o nome novo
  useEffect(() => { gameRef.current?.rename() }, [vnet.name])

  const refresh = useCallback(async () => {
    try {
      setMine(await getMyCharacter(campaign.id, userId))
      setError(null)
    } catch (err) {
      setError(errorText(err, 'Não foi possível abrir o seu boneco.'))
    }
  }, [campaign.id, userId])

  // o mestre trocou ou apagou o boneco: a tela acompanha
  useEffect(() => {
    void refresh()
    const off = watchCharacters(campaign.id, () => { void refresh() })
    // rede de segurança (tempo real que caiu e voltou)
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void refresh() }, 60_000)
    const onVisible = () => { if (document.visibilityState === 'visible') void refresh() }
    document.addEventListener('visibilitychange', onVisible)
    return () => { off(); window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisible) }
  }, [campaign.id, refresh])

  if (vnet.kicked) {
    return (
      <StageNotice
        tone="warn" title="O mestre tirou você da sessão" code="VT-SALA-006"
        actions={<button className="btn btn-primary" onClick={vnet.retry}>Entrar de novo</button>}
      >
        Você saiu do jogo por decisão do mestre. Se foi engano, converse com ele e entre de novo.
      </StageNotice>
    )
  }
  if (vnet.issue === 'replaced') {
    return (
      <StageNotice
        tone="info" title="Vortable aberto em outro lugar" code="VT-SALA-007"
        actions={<button className="btn btn-primary" onClick={vnet.retry}>Jogar por aqui</button>}
      >
        A sua conta abriu o Vortable em outra aba ou aparelho. Só um lugar por vez pode jogar: escolha qual fica.
      </StageNotice>
    )
  }
  if (vnet.issue === 'version') {
    return (
      <StageNotice
        tone="warn" title="Versão diferente da do mestre" code="VT-SYNC-004"
        actions={<button className="btn btn-primary" onClick={() => window.location.reload()}>Recarregar a página</button>}
        hint="Se continuar assim depois de recarregar, peça pro mestre recarregar a página dele também."
      >
        Você e o mestre estão com versões diferentes do Vortable, e o jogo não consegue se entender.
      </StageNotice>
    )
  }
  if (error) {
    const { code, message } = splitErrorText(error)
    return (
      <StageNotice
        tone="error" title="Não foi possível abrir o seu personagem" code={code}
        actions={<button className="btn btn-ghost" onClick={() => void refresh()}>Tentar de novo</button>}
      >
        {message}
      </StageNotice>
    )
  }
  if (mine === undefined) {
    return <StageNotice tone="wait" title="Abrindo o seu personagem…" />
  }

  // só assistindo (escolha do jogador ou ordem do mestre)
  if (vnet.watching && allowSpectate) {
    return <SpectatorStage campaign={campaign} userId={userId} canPlay={mine !== null} onPlay={() => vnet.setWatching(false)} />
  }

  if (mine === null) {
    // cada jogador cria o personagem dele na ficha; aqui é o atalho pra quem ainda não criou
    return (
      <div className="vortable-player-wrap">
        <StageNotice
          tone="info" title="Você ainda não tem um personagem"
          actions={<button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>Criar personagem</button>}
          hint="Também dá pra criar na sua ficha, no botão embaixo do retrato."
        >
          Para entrar no mundo você precisa de um boneco: escolha o visual e volte pro jogo.
        </StageNotice>
        {creating && <CharacterStudio campaignId={campaign.id} userId={userId} onClose={() => setCreating(false)} onSaved={() => { void refresh() }} />}
        {allowSpectate && <button type="button" className="spectator-skip" onClick={() => vnet.setWatching(true)}>Só assistir</button>}
      </div>
    )
  }

  if (!ready || !active) {
    return (
      ready
        ? <StageNotice tone="wait" title="O mestre ainda não abriu um mundo">Assim que ele abrir, você entra sozinho.</StageNotice>
        : <StageNotice tone="wait" title="Carregando o mundo…" />
    )
  }

  return (
    <div className={`vortable-player-wrap${talkKey ? ' vt-talking' : ''}`}>
      <EngineStage
        key={`${mine.id}:${active.id}`}
        deps={[campaign.id, userId, mine.id, JSON.stringify(mine.appearance), vnet.net, active.id]}
        mount={async (engine, host, isDead) => {
          // o jogador só lê: quem grava a zona (animal levado por uma saída, etc.) é o navegador do mestre
          const worlds = await createWorldStorage(campaign.id, active.id, active.name, undefined, { readOnly: true })
          const data = await engine.loadCharacterData(VORTABLE_ASSETS)
          if (isDead()) return () => {}
          const net = vnet.net
          // voltando ao Vortable (ou recarregando a página, ou depois de cair): o boneco reaparece onde parou (mesma zona e mesmo ponto)
          const back = getResume(campaign.id)?.play ?? loadPlayPosition(campaign.id, userId)
          primePlayZoom()
          const game = engine.mountVortable(host, {
            mode: 'play',
            resume: back && back.worldId === active.id ? back.snap : undefined,
            appearance: engine.normalizeAppearance(data, mine.appearance),
            assetBase: VORTABLE_ASSETS,
            storage: worlds,
            onZone: (z) => setLocalZone(z.id),
            // sair de uma zona precisa do sim do mestre (sem resposta ou sem ligação: não passa, e o pop-up diz por quê)
            gate: net ? async (info) => {
              const zona = info.toName || info.to
              setWaitingDoor(zona)
              try {
                const answer = await net.askDoor(info)
                if (answer === 'timeout') vtError('VT-SALA-009', { vars: { zona } })
                else if (answer === 'lost') vtError('VT-SALA-010', { vars: { zona } })
                return answer === 'ok'
              } finally { setWaitingDoor(null) }
            } : undefined,
            // o nome é lido a cada anúncio: acompanha a ficha
            net: vnet.net ? { selfId: userId, get name() { return net?.name ?? vnet.name }, send: (m) => net?.send(m) } : undefined,
          })
          game.setInputLocked(coveredRef.current)
          game.cinema(talkRef.current)
          gameRef.current = game
          if (net) {
            net.sink = (m) => game.receive(m)
            // abriu (ou voltou depois de cair): reanuncia o boneco; quem saiu e as zonas mudadas a rede já corrige
            net.onOpen = () => game.resync()
          }
          // a posição fica guardada no navegador a cada segundo e ao esconder/fechar a página, pra sobreviver a recarregar ou cair
          const savePos = () => {
            const snap = game.snapshot()
            if (snap) savePlayPosition(campaign.id, userId, { worldId: active.id, snap })
          }
          const posTimer = window.setInterval(savePos, 1000)
          const onHide = () => { if (document.visibilityState !== 'visible') savePos() }
          window.addEventListener('pagehide', savePos)
          document.addEventListener('visibilitychange', onHide)
          return () => {
            window.clearInterval(posTimer)
            window.removeEventListener('pagehide', savePos)
            document.removeEventListener('visibilitychange', onHide)
            savePos()
            if (gameRef.current === game) gameRef.current = null
            if (net && net.sink) { net.sink = null; net.onOpen = null }
            const snap = game.snapshot()
            if (snap) patchResume(campaign.id, { play: { worldId: active.id, snap } })
            game.destroy()
          }
        }}
      />
      {allowSpectate && <button type="button" className="spectator-skip" onClick={() => vnet.setWatching(true)}>Assistir</button>}
      {waitingDoor && (
        <div className="doorwait" role="status" aria-live="polite">
          <span className="doorwait__dot" aria-hidden="true" />
          Esperando o mestre deixar você ir para <strong>{waitingDoor}</strong>…
        </div>
      )}
      {masterAway && (
        <div className="vt-away" role="status" aria-live="polite">
          <span className="vt-away__dot" aria-hidden="true" />
          <span><strong>O mestre saiu por um instante.</strong> A sala continua aberta e você volta ao jogo sozinho quando ele voltar.</span>
        </div>
      )}
      <CreatureSfxToggle />
      <TouchLayer hidden={covered} onZoom={(z) => gameRef.current?.setZoom(z)} />
      <SceneOverlay scene={stage.scene} portrait={portrait} />
    </div>
  )
}
