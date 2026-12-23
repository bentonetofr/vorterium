import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { useCurrentCampaign } from '../campaigns/CurrentCampaignContext'
import { EMPTY_SNAPSHOT, GAME_SCENE, MesaSession, type MesaScene, type MesaSnapshot, type SpectateRules } from './mesaSession'
import { getMesaImageShowUrl } from './services/mesaImagesService'
import { setDocumentVisible } from './documents/documentsService'
import { peekHandoff, usePip } from '../vortable/pip/pipStore'

// ────────────────────────────────────────────────────────
// Estado da Mesa no nível do layout: a conexão vive enquanto a pessoa está
// dentro da campanha, não só com a aba "Mesa" aberta.
// ────────────────────────────────────────────────────────

interface MesaStreamValue extends MesaSnapshot {
  enabled:      boolean
  isMaster:     boolean
  /** A pessoa está dentro do Vortable agora (o aviso de "ao vivo" não aparece por cima). */
  viewing:      boolean
  setViewing:   (v: boolean) => void
  /** Conversa de conexão do multiplayer (WebRTC) pelo canal da Mesa. */
  signaling:    { send: (payload: Record<string, unknown>) => void; subscribe: (handler: (payload: Record<string, unknown>) => void) => () => void }
  /** Mestre: avisa que abriu este mundo. */
  setWorldId:   (id: string | null) => void
  /** Mestre: libera (true) ou encerra (false) o Vortable pros jogadores. */
  setLive:      (on: boolean) => void
  /** Mestre: troca a cena que os jogadores veem (vale na hora pra todos). */
  setScene:     (scene: MesaScene) => void
  /** Mestre: regras dos espectadores (liga/desliga, câmera livre, foco da câmera do mestre). */
  setSpectate:  (patch: Partial<SpectateRules>) => void
  /** Mestre: põe uma imagem da galeria como cena (gera o link pros jogadores). */
  showImage:    (image: { id: string; path: string; name: string }) => Promise<void>
  hideImage:    () => void
  /** Põe um documento na mesa (e libera pros jogadores, se ainda estava escondido). */
  showDocument: (doc: { id: string; title: string; visible: boolean }) => Promise<void>
  hideDocument: () => void
  /** Livro na mesa: muda a página aberta pra todos. */
  setDocumentPage: (page: number) => void
}

const MesaStreamContext = createContext<MesaStreamValue | null>(null)

/**
 * `announce`: o mestre desta página avisa os jogadores que a Mesa está aberta
 * (só a página do Vortable liga isso; no resto do site o mestre só escuta).
 */
export function MesaStreamProvider({ children, announce = false }: { children: ReactNode; announce?: boolean }) {
  const { user } = useAuth()
  const { campaign } = useCurrentCampaign()
  // a telinha do Vortable mantém a conexão com a campanha dela mesmo fora da área da campanha
  const pip        = usePip()
  const campaignId = campaign?.id ?? pip?.id ?? null
  const isMaster   = (campaign ?? pip)?.role === 'master'
  const userId     = user?.id ?? null
  const name =
    (user?.user_metadata?.display_name as string | undefined) ??
    user?.email?.split('@')[0] ??
    'Jogador'

  const sessionRef = useRef<MesaSession | null>(null)
  const [snap, setSnap]       = useState<MesaSnapshot>(EMPTY_SNAPSHOT)
  const [viewing, setViewing] = useState(false)
  // sobe quando a página volta do cache do navegador (a sessão antiga foi desligada ao sair)
  const [generation, setGeneration] = useState(0)
  // quem escuta a conversa do multiplayer: fica no provedor, então sobrevive a trocar de sessão
  const signalHandlers = useRef(new Set<(payload: Record<string, unknown>) => void>())

  // dono fantasma: nem entra na sala da Mesa (a entrada avisa os outros e o "mestre" que ele finge ser poderia mexer na sessão)
  const hidden = Boolean(campaign?.ghost)

  useEffect(() => {
    if (!campaignId || !userId || hidden) return
    const session = new MesaSession({
      campaignId, userId, name, isMaster, announce: announce && isMaster, onChange: setSnap, report: announce,
      // o mestre que pega a sessão de quem a largou continua do mesmo estado (ao vivo, cena, regras)
      resume: announce && isMaster ? peekHandoff(campaignId) ?? undefined : undefined,
    })
    sessionRef.current = session
    const off = session.onSignal((payload) => { for (const handler of signalHandlers.current) handler(payload) })
    void session.connect()
    return () => {
      off()
      session.dispose()
      if (sessionRef.current === session) sessionRef.current = null
      setSnap(EMPTY_SNAPSHOT)
    }
    // O nome só vai no aviso de entrada — não reconecta se mudar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaignId, userId, isMaster, announce, generation, hidden])

  // Fechou a aba ou recarregou: os outros ficam sabendo na hora (o mestre ao vivo só "sai um instante":
  // se ele voltar em até 90 s, a sessão continua). Voltou do cache do navegador: conecta de novo.
  useEffect(() => {
    const onHide = () => sessionRef.current?.suspend()
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) setGeneration((n) => n + 1) }
    window.addEventListener('pagehide', onHide)
    window.addEventListener('pageshow', onShow)
    return () => { window.removeEventListener('pagehide', onHide); window.removeEventListener('pageshow', onShow) }
  }, [])

  const signaling = useMemo(() => ({
    send: (payload: Record<string, unknown>) => sessionRef.current?.signal(payload),
    subscribe: (handler: (payload: Record<string, unknown>) => void) => {
      signalHandlers.current.add(handler)
      return () => { signalHandlers.current.delete(handler) }
    },
  }), [])

  const setWorldId = useCallback((id: string | null) => sessionRef.current?.setWorldId(id), [])
  const setLive = useCallback((on: boolean) => sessionRef.current?.setLive(on), [])
  const setScene = useCallback((scene: MesaScene) => sessionRef.current?.setScene(scene), [])
  const setSpectate = useCallback((patch: Partial<SpectateRules>) => sessionRef.current?.setSpectate(patch), [])

  const showImage = useCallback(async (image: { id: string; path: string; name: string }) => {
    const session = sessionRef.current
    if (!session) return
    const url = await getMesaImageShowUrl(image.path)
    session.setScene({ kind: 'image', id: image.id, url, name: image.name })
  }, [])

  const showDocument = useCallback(async (doc: { id: string; title: string; visible: boolean }) => {
    const session = sessionRef.current
    if (!session) return
    // Na mesa, todos veem: o documento é liberado antes.
    if (!doc.visible) await setDocumentVisible(doc.id, true)
    session.showDocument({ id: doc.id, title: doc.title, page: 0 })
  }, [])
  const hideDocument    = useCallback(() => sessionRef.current?.hideDocument(), [])
  const setDocumentPage = useCallback((page: number) => sessionRef.current?.setDocumentPage(page), [])
  const hideImage       = useCallback(() => sessionRef.current?.setScene(GAME_SCENE), [])

  const value: MesaStreamValue = {
    ...snap,
    enabled: Boolean(campaignId && userId),
    isMaster,
    viewing,
    setViewing,
    signaling,
    setWorldId,
    setLive,
    setScene,
    setSpectate,
    showImage,
    hideImage,
    showDocument,
    hideDocument,
    setDocumentPage,
  }

  return <MesaStreamContext.Provider value={value}>{children}</MesaStreamContext.Provider>
}

export function useMesaStream(): MesaStreamValue {
  const context = useContext(MesaStreamContext)
  if (!context) throw new Error('useMesaStream deve ser usado dentro de um <MesaStreamProvider>')
  return context
}
