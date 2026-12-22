import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode, type RefObject } from 'react'
import { useScreenShare } from './ScreenShareProvider'
import { canShareScreen } from '../mesaRtc'
import type { ScreenArt, ScreenDiag, ScreenPing, ScreenViewer, ScreenZoom, ViewerStatus } from './ScreenSession'
import '../components/MesaPanel.css'
import './Transmissao.css'

// ────────────────────────────────────────────────────────
// Transmissão (topo da aba Mesa da Sessão): o mestre transmite a tela (com som); aponta
// com um clique e todos veem o brilho no mesmo lugar. Também põe na mesa uma
// arte das "Artes recentes" (fica por cima da tela, se houver; o som continua).
// A conexão mora no ScreenShareProvider — esta aba só desenha.
// ────────────────────────────────────────────────────────

// ── Palco: mídia + ponteiro ──────────────────────────────

interface Box { left: number; top: number; width: number; height: number }

/**
 * Área que a imagem/vídeo ocupa de fato dentro do palco (object-fit:
 * contain deixa faixas pretas) — é nela que o ponteiro vira 0–1, igual
 * pra todo mundo, qualquer que seja o tamanho da tela de cada um.
 */
function useContentBox(wrapRef: RefObject<HTMLElement | null>, size: { w: number; h: number } | null): Box | null {
  const [box, setBox] = useState<Box | null>(null)
  useLayoutEffect(() => {
    const wrap = wrapRef.current
    if (!wrap || !size || !size.w || !size.h) { setBox(null); return }
    const measure = () => {
      const W = wrap.clientWidth, H = wrap.clientHeight
      const scale = Math.min(W / size.w, H / size.h)
      const width = size.w * scale, height = size.h * scale
      setBox({ left: (W - width) / 2, top: (H - height) / 2, width, height })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(wrap)
    return () => observer.disconnect()
  }, [wrapRef, size])
  return box
}

function PingLayer({ pings, box }: { pings: ScreenPing[]; box: Box | null }) {
  if (!box) return null
  return (
    <div className="mesa-pings" style={box} aria-hidden="true">
      {pings.map((p) => (
        <span key={p.id} className="mesa-ping" style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}>
          <span className="mesa-ping__ring" />
          <span className="mesa-ping__ring mesa-ping__ring--late" />
          <span className="mesa-ping__core" />
        </span>
      ))}
    </div>
  )
}

interface StageProps {
  stream?:   MediaStream | null
  /** Arte na mesa: aparece no lugar do vídeo (que continua tocando por baixo, escondido). */
  art?:      ScreenArt | null
  pings:     ScreenPing[]
  /** Zoom que o mestre deu (a câmera desliza até lá, igual pra todos). */
  zoom?:     ScreenZoom | null
  onPoint?:  (x: number, y: number) => void
  frameRef:  RefObject<HTMLDivElement | null>
  children?: ReactNode
}

/**
 * Deslocamento (em % do palco) que leva o ponto do zoom ao centro, sem deixar
 * aparecer fora do palco. Sai da área da imagem (box), então vale igual pra
 * qualquer tamanho de tela.
 */
function zoomShift(zoom: ScreenZoom | null | undefined, box: Box | null): { tx: number; ty: number; s: number } {
  if (!zoom || !box) return { tx: 0, ty: 0, s: 1 }
  const W = box.width + box.left * 2, H = box.height + box.top * 2
  const s = zoom.level
  const fx = (box.left + zoom.x * box.width) / W
  const fy = (box.top + zoom.y * box.height) / H
  const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
  return {
    tx: clamp((0.5 - s * fx) * 100, (1 - s) * 100, 0),
    ty: clamp((0.5 - s * fy) * 100, (1 - s) * 100, 0),
    s,
  }
}

function StageMedia({ stream, art, pings, zoom, onPoint, frameRef, children }: StageProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [videoSize, setSize] = useState<{ w: number; h: number } | null>(null)
  const [artSize, setArtSize] = useState<{ url: string; w: number; h: number } | null>(null)
  // o ponteiro mede pela arte quando ela está na mesa (todos apontam no mesmo lugar dela)
  const size = art ? (artSize?.url === art.url ? artSize : null) : videoSize
  const box = useContentBox(frameRef, size)
  const { tx, ty, s } = zoomShift(zoom, box)

  useEffect(() => {
    const video = videoRef.current
    if (!video || !stream) return
    video.srcObject = stream
    video.play().catch(() => { /* mudo: autoplay liberado */ })
    const onSize = () => { if (video.videoWidth) setSize({ w: video.videoWidth, h: video.videoHeight }) }
    video.addEventListener('loadedmetadata', onSize)
    video.addEventListener('resize', onSize)
    onSize()
    return () => {
      video.removeEventListener('loadedmetadata', onSize)
      video.removeEventListener('resize', onSize)
    }
  }, [stream])

  function handleClick(e: MouseEvent<HTMLDivElement>) {
    if (!onPoint || !box || !frameRef.current) return
    const rect = frameRef.current.getBoundingClientRect()
    // o clique cai no palco já com zoom: desfaz o deslocamento e a escala pra achar o ponto da imagem
    const px = (e.clientX - rect.left - (tx / 100) * rect.width) / s
    const py = (e.clientY - rect.top - (ty / 100) * rect.height) / s
    const x = (px - box.left) / box.width
    const y = (py - box.top) / box.height
    if (x < 0 || x > 1 || y < 0 || y > 1) return
    onPoint(x, y)
  }

  return (
    <div className={`mesa-stage__media${onPoint ? ' mesa-stage__media--pointer' : ''}`} onClick={handleClick}>
      <div
        className="mesa-stage__zoom"
        style={{ transform: s === 1 ? 'none' : `translate(${tx}%, ${ty}%) scale(${s})` }}
      >
        {stream ? (
          // Sempre mudo: o som vem do <audio> do provider (continua fora da aba).
          <video ref={videoRef} className="mesa-stage__video" autoPlay playsInline muted style={art ? { display: 'none' } : undefined} />
        ) : null}
        {art && (
          <img
            key={art.showId}
            className="mesa-stage__image"
            src={art.url}
            alt={art.name}
            draggable={false}
            onLoad={(e) => setArtSize({ url: art.url, w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          />
        )}
        <PingLayer pings={pings} box={box} />
      </div>
      <div className={`mesa-stage__vignette${zoom ? ' mesa-stage__vignette--on' : ''}`} aria-hidden="true" />
      {children}
    </div>
  )
}

function useFullscreen(target: RefObject<HTMLElement | null>) {
  const [active, setActive] = useState(false)
  useEffect(() => {
    const onChange = () => setActive(document.fullscreenElement != null && document.fullscreenElement === target.current)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [target])
  const toggle = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void target.current?.requestFullscreen?.()
  }
  return { active, toggle, supported: typeof document !== 'undefined' && document.fullscreenEnabled }
}

// ── Ícones ───────────────────────────────────────────────

function IconSpeaker({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18">
      <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
      {muted ? (
        <path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      ) : (
        <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      )}
    </svg>
  )
}

function IconFullscreen({ exit }: { exit: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      {exit
        ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
        : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}
    </svg>
  )
}

// ── Ícones (traço fino, como no telaê) ───────────────────

function Ico({ children, sw = 1.7 }: { children: ReactNode; sw?: number }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}
const IconScreen = () => <Ico><rect x="3" y="4" width="18" height="12" rx="2.5" /><path d="M8 20h8M12 16v4" /></Ico>
const IconPause  = () => <Ico><path d="M9 6v12M15 6v12" strokeWidth="2.4" /></Ico>
const IconPlay   = () => <Ico><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></Ico>
const IconSwitch = () => <Ico><path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.7 5.6L4 15.5M4 20v-4.5h4.5" /></Ico>
const IconZoom   = () => <Ico><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.4-4.4M11 8.5v5M8.5 11h5" /></Ico>
const IconStop   = () => <Ico><rect x="6" y="6" width="12" height="12" rx="2.5" /></Ico>
const IconImage  = () => <Ico><rect x="3" y="5" width="18" height="14" rx="2.5" /><circle cx="9" cy="10" r="1.6" /><path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5" /></Ico>

// ── Estado vazio (ícone fino e uma frase) ────────────────

function TlEmpty({ title, text, busy, action }: { title: string; text?: string; busy?: boolean; action?: ReactNode }) {
  return (
    <div className="tl-empty">
      {busy ? <span className="tl-spin" aria-hidden="true" /> : <span className="tl-empty__ico"><IconScreen /></span>}
      <p className="tl-empty__title">{title}</p>
      {text && <p className="tl-empty__text">{text}</p>}
      {action}
    </div>
  )
}

/** Botão da barra de controles: ícone em cima, rótulo embaixo. */
function DockBtn({ icon, label, onClick, variant, pressed, disabled }: {
  icon: ReactNode; label: string; onClick: () => void
  variant?: 'live' | 'danger'; pressed?: boolean; disabled?: boolean
}) {
  const cls = `tl-dock__btn${pressed ? ' tl-dock__btn--on' : ''}${variant ? ` tl-dock__btn--${variant}` : ''}`
  return (
    <button type="button" className={cls} onClick={onClick} disabled={disabled} aria-pressed={pressed}>
      <span className="tl-dock__ico">{icon}</span>
      <span className="tl-dock__lbl">{label}</span>
    </button>
  )
}

const SCENE_BY_STATUS: Record<ViewerStatus, { title: string; text?: string; busy?: boolean }> = {
  offline:      { title: 'O mestre prepara a cena…', text: 'A transmissão aparece aqui assim que começar.' },
  waiting:      { title: 'O mestre prepara a cena…', text: 'A transmissão aparece aqui assim que começar.' },
  connecting:   { title: 'Abrindo a cena…', busy: true },
  live:         { title: 'Abrindo a cena…', busy: true },
  reconnecting: { title: 'Reconectando à mesa…', text: 'A conexão oscilou. Voltando sozinho.', busy: true },
  lost:         { title: 'A conexão com a mesa caiu', text: 'Pode ter sido a internet de alguém.' },
}

// ── Mestre ───────────────────────────────────────────────

/** Intensidades do zoom: o "leve" é o padrão — a câmera só se aproxima. */
const ZOOM_PRESETS = [
  { label: 'Leve',  level: 1.5 },
  { label: 'Médio', level: 2.2 },
  { label: 'Forte', level: 3.2 },
] as const

const QUALITY_LABEL ={ good: 'boa', fair: 'instável', poor: 'ruim' } as const

function ViewerChip({ viewer }: { viewer: ScreenViewer }) {
  const connecting = viewer.state === 'new' || viewer.state === 'connecting'
  const quality = viewer.state === 'disconnected' ? 'poor' : viewer.stats?.quality
  const s = viewer.stats
  const parts: string[] = []
  if (s?.fps != null) parts.push(`${s.fps} fps`)
  if (s?.height) parts.push(`${s.height}p`)
  if (s?.rttMs != null) parts.push(`${s.rttMs} ms`)
  if (s?.loss != null && s.loss > 0.005) parts.push(`${Math.round(s.loss * 100)}% perda`)
  return (
    <li
      className={`mesa-viewer${quality ? ` mesa-viewer--${quality}` : ''}${connecting ? ' mesa-viewer--connecting' : ''}`}
      title={quality ? `Conexão ${QUALITY_LABEL[quality]}` : undefined}
    >
      <span className="mesa-viewer__dot" aria-hidden="true" />
      <span className="mesa-viewer__name">{viewer.name}</span>
      <span className="mesa-viewer__state">
        {connecting ? 'conectando' : viewer.state === 'disconnected' ? 'instável' : parts.join(' · ') || 'assistindo'}
      </span>
    </li>
  )
}

function MasterView() {
  const mesa = useScreenShare()
  const frameRef = useRef<HTMLDivElement>(null)
  const fullscreen = useFullscreen(frameRef)
  const stream = mesa.localStream
  const { stage } = mesa
  const sharing = Boolean(stream)
  const art = stage.art
  const showing = sharing || Boolean(art)
  const canShare = canShareScreen()
  const watching = new Set(mesa.viewers.filter((v) => v.state === 'connected').map((v) => v.id.split(':')[0])).size

  // Zoom cinematográfico: com o modo ligado, o clique leva a câmera ao ponto (em vez de apontar).
  const [zoomMode, setZoomMode] = useState(false)
  const [zoomLevel, setZoomLevel] = useState<number>(ZOOM_PRESETS[0].level)
  const zoom = stage.zoom
  const level = zoom?.level ?? zoomLevel
  const onPoint = zoomMode ? (x: number, y: number) => mesa.setZoom({ x, y, level }) : mesa.ping
  function pickLevel(next: number) {
    setZoomLevel(next)
    if (zoom) mesa.setZoom({ x: zoom.x, y: zoom.y, level: next })
  }

  return (
    <>
      <div ref={frameRef} className={`mesa-stage${showing ? ' mesa-stage--live' : ''}`}>
        {showing ? (
          <StageMedia stream={stream} art={art} pings={mesa.pings} zoom={zoom} onPoint={onPoint} frameRef={frameRef}>
            <div className="tl-caps">
              <span className="tl-cap tl-cap--live"><i aria-hidden="true" />{art ? 'Na mesa' : 'Ao vivo'}</span>
              {sharing && (
                <span className="tl-cap">
                  {watching === 0 ? 'Ninguém assistindo ainda' : `${watching} ${watching === 1 ? 'jogador assistindo' : 'jogadores assistindo'}`}
                </span>
              )}
              {sharing && <span className={`tl-cap${stage.audio ? '' : ' tl-cap--off'}`}><IconSpeaker muted={!stage.audio} />{stage.audio ? 'Com som' : 'Sem som'}</span>}
              {stage.paused && !art && <span className="tl-cap tl-cap--warn">Pausada para os jogadores</span>}
            </div>
            {fullscreen.supported && (
              <div className="mesa-controls mesa-controls--corner">
                <button type="button" className="mesa-ctrl" onClick={(e) => { e.stopPropagation(); fullscreen.toggle() }} aria-label={fullscreen.active ? 'Sair da tela cheia' : 'Tela cheia'}>
                  <IconFullscreen exit={fullscreen.active} />
                </button>
              </div>
            )}
          </StageMedia>
        ) : (
          <TlEmpty
            title="Transmita sua tela para os jogadores"
            text={canShare
              ? 'Mapas, vídeos e música: o que estiver na tela escolhida aparece aqui para todos, com som.'
              : 'Neste aparelho não dá para transmitir a tela (use o Chrome ou o Edge no computador).'}
          />
        )}
      </div>

      {(canShare || showing) && (
        <nav className="tl-dock" aria-label="Controles da transmissão">
          {!sharing && canShare && (
            <DockBtn variant="live" icon={<IconScreen />} label={mesa.starting ? 'Escolhendo…' : 'Transmitir tela'} onClick={() => void mesa.startShare()} disabled={mesa.starting} />
          )}
          {sharing && (
            <>
              <DockBtn icon={stage.paused ? <IconPlay /> : <IconPause />} label={stage.paused ? 'Retomar' : 'Pausar'} pressed={stage.paused} onClick={() => mesa.setPaused(!stage.paused)} />
              <DockBtn icon={<IconSwitch />} label={mesa.starting ? 'Escolhendo…' : 'Trocar tela'} onClick={() => void mesa.switchScreen()} disabled={mesa.starting} />
            </>
          )}
          {showing && (
            <>
              <DockBtn icon={<IconZoom />} label="Zoom" pressed={zoomMode} onClick={() => setZoomMode((on) => !on)} />
              {(zoomMode || zoom) && (
                <div className="tl-seg" role="group" aria-label="Intensidade do zoom">
                  {ZOOM_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      className={`tl-seg__btn${Math.abs(level - p.level) < 0.01 ? ' tl-seg__btn--on' : ''}`}
                      onClick={() => pickLevel(p.level)}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              )}
              {zoom && <DockBtn icon={<IconZoom />} label="Tirar zoom" onClick={() => mesa.setZoom(null)} />}
            </>
          )}
          {art && <DockBtn icon={<IconImage />} label="Tirar da mesa" onClick={mesa.hideArt} />}
          {sharing && (
            <>
              <span className="tl-dock__sep" aria-hidden="true" />
              <DockBtn variant="danger" icon={<IconStop />} label="Parar transmissão" onClick={mesa.stopShare} />
            </>
          )}
        </nav>
      )}

      {showing && (
        <p className="mesa-hint mesa-hint--center">
          {zoomMode
            ? 'Clique no ponto para onde a câmera deve ir: o zoom desliza para todos ao mesmo tempo.'
            : 'Clique na imagem para apontar um lugar para todos.'}
          {art && <> Arte na mesa: <strong>{art.name}</strong>{sharing ? ' (por cima da tela; o som continua).' : '.'}</>}
        </p>
      )}

      {mesa.shareError && <p className="mesa-msg mesa-msg--error" role="alert">{mesa.shareError}</p>}

      {sharing && !stage.audio && (
        <p className="mesa-hint">
          Sem som. Use <strong>Trocar tela</strong> e marque <strong>Compartilhar áudio</strong> na janela do navegador.
        </p>
      )}
      {!sharing && canShare && (
        <details className="mesa-howto">
          <summary>Como mandar o som junto</summary>
          <p className="mesa-hint">
            Marque <strong>Compartilhar áudio</strong> na janela do navegador. Uma
            <strong> aba</strong> transmite o som dela; a <strong>tela inteira</strong> transmite o som do
            computador (Windows). Chrome e Edge mandam som; Firefox e Safari, só a imagem.
          </p>
        </details>
      )}

      {sharing && mesa.viewers.length > 0 && (
        <ul className="mesa-viewers" aria-label="Conexão de cada jogador">
          {mesa.viewers.map((v) => <ViewerChip key={v.id} viewer={v} />)}
        </ul>
      )}

    </>
  )
}

// ── Jogador ──────────────────────────────────────────────

function PlayerView() {
  const mesa = useScreenShare()
  const frameRef = useRef<HTMLDivElement>(null)
  const fullscreen = useFullscreen(frameRef)
  const { stage } = mesa
  const stream = mesa.remoteStream
  const art = stage.art
  const showVideo = Boolean(stream) && Boolean(stage.screenId)
  const showing = showVideo || Boolean(art)
  const hasAudio = Boolean(stage.screenId) && stage.audio && Boolean(stream)
  const scene = SCENE_BY_STATUS[mesa.status]

  return (
    <>
      <div ref={frameRef} className={`mesa-stage${showing ? ' mesa-stage--live' : ''}`}>
        {showing ? (
          <StageMedia stream={showVideo ? stream : null} art={art} pings={mesa.pings} zoom={stage.zoom} frameRef={frameRef}>
            {(art || (showVideo && mesa.status === 'live' && !stage.paused)) && (
              <div className="tl-caps">
                <span className="tl-cap tl-cap--live"><i aria-hidden="true" />{art ? 'Na mesa' : 'Ao vivo'}</span>
              </div>
            )}

            {!art && showVideo && stage.paused && (
              <div className="mesa-paused">
                <span className="tl-paused__ico" aria-hidden="true"><IconPause /></span>
                <p className="mesa-paused__title">Mestre ajustando a cena…</p>
              </div>
            )}
            {!art && showVideo && mesa.status === 'reconnecting' && (
              <div className="mesa-paused"><span className="tl-spin" aria-hidden="true" /><p className="mesa-paused__title">Reconectando…</p></div>
            )}

            {hasAudio && mesa.audioBlocked && (
              <button type="button" className="mesa-unlock" onClick={mesa.unlockAudio}>
                <IconSpeaker muted={false} />
                Ativar som
              </button>
            )}

            <div className="mesa-controls" onClick={(e) => e.stopPropagation()}>
              {hasAudio ? (
                <>
                  <button
                    type="button"
                    className="mesa-ctrl"
                    onClick={() => mesa.setMuted(!mesa.muted)}
                    aria-label={mesa.muted ? 'Ativar som' : 'Silenciar'}
                    aria-pressed={mesa.muted}
                  >
                    <IconSpeaker muted={mesa.muted || mesa.volume === 0} />
                  </button>
                  <input
                    type="range"
                    className="mesa-volume"
                    min={0}
                    max={1}
                    step={0.05}
                    value={mesa.muted ? 0 : mesa.volume}
                    onChange={(e) => { mesa.setVolume(Number(e.target.value)); if (mesa.muted) mesa.setMuted(false) }}
                    aria-label="Volume"
                  />
                </>
              ) : showVideo ? (
                <span className="mesa-controls__note">Sem som</span>
              ) : art ? (
                <span className="mesa-controls__note">{art.name}</span>
              ) : null}
              <span className="mesa-controls__spacer" />
              {fullscreen.supported && (
                <button type="button" className="mesa-ctrl" onClick={fullscreen.toggle} aria-label={fullscreen.active ? 'Sair da tela cheia' : 'Tela cheia'}>
                  <IconFullscreen exit={fullscreen.active} />
                </button>
              )}
            </div>
          </StageMedia>
        ) : (
          <TlEmpty
            title={scene.title}
            text={scene.text}
            busy={scene.busy}
            action={mesa.status === 'lost'
              ? <button type="button" className="tl-dock__btn tl-dock__btn--live tl-empty__cta" onClick={mesa.retry}><span className="tl-dock__lbl">Tentar de novo</span></button>
              : undefined}
          />
        )}
      </div>
    </>
  )
}

// ── Detalhes da conexão (jogador) ────────────────────────
// Aparece enquanto a transmissão não abre: mostra em que etapa parou,
// pra dar pra saber se é a mensagem que não chega ou a rede que não liga.

const ICE_LABEL: Record<string, string> = {
  new: 'começando', checking: 'testando rotas', connected: 'ligada', completed: 'ligada',
  failed: 'falhou', disconnected: 'caiu', closed: 'fechada',
}

function browserName(): string {
  const ua = navigator.userAgent
  const m = /(Firefox|Edg|OPR|Chrome|Safari)\/(\d+)/.exec(ua)
  if (!m) return 'navegador desconhecido'
  const name = { Edg: 'Edge', OPR: 'Opera' }[m[1]] ?? m[1]
  return `${name} ${m[2]}`
}

function counts(c: ScreenDiag['local']): string {
  return `direta ${c.host} · STUN ${c.srflx + c.prflx} · TURN ${c.relay}`
}

function ConnectionDetails({ diag, status }: { diag: ScreenDiag; status: ViewerStatus }) {
  const iceFailed = diag.iceState === 'failed' || diag.connState === 'failed'
  const noRelay = diag.local.relay === 0 && diag.remote.relay === 0
  let hint: string | null = null
  if (diag.offers === 0 && status !== 'connecting') hint = 'A oferta do mestre não está chegando: confira se o mestre está com a aba do Vorterium aberta.'
  else if (iceFailed && noRelay) {
    hint = diag.turn
      ? 'As redes não se ligaram nem pelo servidor TURN configurado. Confira as credenciais do TURN e a cota do plano.'
      : 'As duas redes não conseguiram se ligar direto (firewall ou operadora). Isso se resolve com um servidor TURN.'
  }
  return (
    <details className="mesa-diag">
      <summary>Detalhes da conexão</summary>
      <dl className="mesa-diag__list">
        <div><dt>Navegador</dt><dd>{browserName()}</dd></div>
        <div><dt>Oferta do mestre</dt><dd>{diag.offers > 0 ? `recebida (${diag.offers}×)` : 'não chegou'}</dd></div>
        <div><dt>Ligação de rede</dt><dd>{diag.iceState ? ICE_LABEL[diag.iceState] ?? diag.iceState : '-'}</dd></div>
        <div><dt>Suas rotas</dt><dd>{counts(diag.local)}</dd></div>
        <div><dt>Rotas do mestre</dt><dd>{counts(diag.remote)}</dd></div>
        <div><dt>Servidor TURN</dt><dd>{diag.turn ? (diag.turnError ? `configurado, mas recusou (${diag.turnError})` : 'configurado') : 'não configurado'}</dd></div>
        {diag.route && <div><dt>Rota em uso</dt><dd>{diag.route}</dd></div>}
        {diag.lastError && <div><dt>Último erro</dt><dd>{diag.lastError}</dd></div>}
      </dl>
      {hint && <p className="mesa-diag__hint">{hint}</p>}
    </details>
  )
}

// ── Painel ───────────────────────────────────────────────

export function ScreenPanel() {
  const mesa = useScreenShare()
  const { setViewing } = mesa

  // Avisa o provider que a aba está aberta (esconde o aviso "ao vivo").
  useEffect(() => {
    setViewing(true)
    return () => setViewing(false)
  }, [setViewing])

  return (
    <section className="mesa tl">
      {mesa.channelError && <p className="mesa-msg mesa-msg--error" role="alert">{mesa.channelError}</p>}
      {mesa.isMaster ? <MasterView /> : <PlayerView />}
      {!mesa.isMaster && mesa.stage.screenId && mesa.stage.audio && mesa.remoteStream && (
        <p className="mesa-hint">O som continua tocando enquanto você olha as outras abas.</p>
      )}
      {!mesa.isMaster && mesa.stage.screenId && mesa.status !== 'live' && (
        <ConnectionDetails diag={mesa.diag} status={mesa.status} />
      )}
    </section>
  )
}
