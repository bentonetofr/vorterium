// Teste visual da Transmissão da Mesa (só no `npm run dev`): /testes/transmissao.html
// Sem login nem rede: o contexto da transmissão é de mentira, com vídeo desenhado num canvas.
// Parâmetros: ?papel=mestre|jogador  &estado=vazio|ao-vivo|pausada|arte|reconectando|perdida|conectando  &tema=claro
import { useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '../src/index.css'
import '../src/styles'
import { ScreenPanel } from '../src/features/mesa/screen/ScreenPanel'
import { ScreenShareContext, type ScreenShareValue } from '../src/features/mesa/screen/ScreenShareProvider'
import { EMPTY_DIAG, EMPTY_SNAPSHOT, type ScreenStage, type ViewerStatus } from '../src/features/mesa/screen/ScreenSession'

const q = new URLSearchParams(location.search)
const papel = q.get('papel') === 'jogador' ? 'jogador' : 'mestre'
const estado = q.get('estado') ?? 'ao-vivo'
if (q.get('tema') === 'claro') document.documentElement.setAttribute('data-theme', 'light')

function fakeStream(): MediaStream {
  const cv = document.createElement('canvas')
  cv.width = 1280; cv.height = 720
  const ctx = cv.getContext('2d')!
  let n = 0
  setInterval(() => {
    const g = ctx.createLinearGradient(0, 0, 1280, 720)
    g.addColorStop(0, '#24324a'); g.addColorStop(1, '#5b3a2a')
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 720)
    ctx.fillStyle = '#ffffff22'
    for (let i = 0; i < 8; i++) ctx.fillRect(80 + i * 140, 120 + Math.sin((n + i * 9) / 18) * 40, 100, 300)
    ctx.fillStyle = '#fff'; ctx.font = '48px sans-serif'; ctx.fillText('Mapa de teste', 80, 600)
    n++
  }, 66)
  return cv.captureStream(15)
}

const stage = (over: Partial<ScreenStage>): ScreenStage => ({ liveId: 'l1', screenId: 's1', paused: false, audio: true, art: null, zoom: null, ...over })

function App() {
  const stream = useMemo(fakeStream, [])
  const [zoomed, setZoomed] = useState<ScreenStage['zoom']>(null)
  const art = { showId: 'a1', id: 'a', name: 'A taverna', url: 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="700"><rect width="1200" height="700" fill="#3b2a1c"/><circle cx="600" cy="350" r="200" fill="#c98a3c"/></svg>') }
  const base: Partial<ScreenStage> =
    estado === 'vazio' || estado === 'perdida' || estado === 'conectando' ? { screenId: estado === 'vazio' ? null : 's1', liveId: null }
    : estado === 'pausada' ? { paused: true }
    : estado === 'arte' ? { art }
    : {}
  const st = stage({ ...base, zoom: zoomed })
  const status: ViewerStatus = estado === 'perdida' ? 'lost' : estado === 'conectando' ? 'connecting' : estado === 'reconectando' ? 'reconnecting' : estado === 'vazio' ? 'waiting' : 'live'
  const sharing = papel === 'mestre' && estado !== 'vazio'
  const value: ScreenShareValue = {
    ...EMPTY_SNAPSHOT, diag: EMPTY_DIAG,
    stage: st, live: Boolean(st.screenId || st.art),
    localStream: sharing ? stream : null,
    remoteStream: papel === 'jogador' && st.screenId && ['ao-vivo', 'pausada', 'arte', 'reconectando'].includes(estado) ? stream : null,
    status,
    viewers: papel === 'mestre' ? [
      { id: 'u1:a', name: 'Duda', state: 'connected', stats: { fps: 30, height: 1080, rttMs: 42, loss: 0, quality: 'good' } },
      { id: 'u2:b', name: 'Rafa', state: 'connected', stats: { fps: 24, height: 720, rttMs: 310, loss: 0.03, quality: 'fair' } },
      { id: 'u3:c', name: 'Beto', state: 'connecting', stats: null },
    ] : [],
    enabled: true, isMaster: papel === 'mestre', viewing: true, setViewing: () => {},
    starting: false, shareError: null,
    startShare: async () => {}, switchScreen: async () => {}, stopShare: () => {}, setPaused: () => {},
    ping: () => {}, setZoom: (z) => setZoomed(z), showArt: async () => {}, hideArt: () => {},
    volume: 1, setVolume: () => {}, muted: false, setMuted: () => {}, audioBlocked: false, unlockAudio: () => {}, retry: () => {},
  }
  return (
    <ScreenShareContext.Provider value={value}>
      <div style={{ width: 'min(960px, 100vw)', boxSizing: 'border-box', margin: '0 auto', padding: 24 }}><ScreenPanel /></div>
    </ScreenShareContext.Provider>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
