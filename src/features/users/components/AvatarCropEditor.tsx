import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { ModalOverlay } from '../../../shared/components/ModalOverlay'
import './AvatarCropEditor.css'
import { Loader } from '../../../shared/components/Loader'
import {
  FRAME, INITIAL_CROP, MAX_ZOOM, MIN_ZOOM, STAGE,
  clampCrop, imageRect, sourceRect, zoomAt, type Crop,
} from './cropMath'

const OUTPUT_SIZE = 512
const FRAME_ORIGIN = (STAGE - FRAME) / 2
/** O canto arredondado do quadro quando o retrato é quadrado (igual ao da ficha). */
const SQUARE_RADIUS = 30

// ────────────────────────────────────────────────────────
// A janela de recorte do retrato e do avatar. Arraste a imagem para posicionar, use a roda do mouse (ou o pinça no celular) e o
// controle de zoom, e as setas do teclado para o ajuste fino. A imagem inteira aparece escurecida em volta do quadro, para ver o
// que fica de fora; ela nunca deixa borda vazia. O visual acompanha a ficha de onde a janela abriu (`theme`).
// ────────────────────────────────────────────────────────

interface AvatarCropEditorProps {
  file: File
  saving: boolean
  onCancel: () => void
  onSave: (file: File) => Promise<void>
  title?: string
  description?: string
  confirmLabel?: string
  /** Visual da janela: o do site (padrão), o da ficha de DaggerHeart ou o da ficha de D&D. */
  theme?: 'default' | 'dh' | 'dnd'
  /** O formato em que o retrato aparece: redondo (avatar do perfil) ou quadrado de cantos arredondados (retrato da ficha). */
  shape?: 'circle' | 'square'
}

function framePath(ctx: CanvasRenderingContext2D, shape: 'circle' | 'square') {
  ctx.beginPath()
  if (shape === 'circle') {
    ctx.arc(STAGE / 2, STAGE / 2, FRAME / 2, 0, Math.PI * 2)
    return
  }
  const x = FRAME_ORIGIN, y = FRAME_ORIGIN, r = SQUARE_RADIUS
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + FRAME, y, x + FRAME, y + FRAME, r)
  ctx.arcTo(x + FRAME, y + FRAME, x, y + FRAME, r)
  ctx.arcTo(x, y + FRAME, x, y, r)
  ctx.arcTo(x, y, x + FRAME, y, r)
  ctx.closePath()
}

export function AvatarCropEditor({
  file, saving, onCancel, onSave,
  title = 'Ajustar avatar',
  description = 'Escolha o enquadramento que será exibido no seu perfil.',
  confirmLabel = 'Usar este avatar',
  theme = 'default',
  shape = 'circle',
}: AvatarCropEditorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [image, setImage] = useState<HTMLImageElement | null>(null)
  const [crop, setCrop] = useState<Crop>(INITIAL_CROP)
  const [grabbing, setGrabbing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [imageError, setImageError] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const imageRef = useRef<HTMLImageElement | null>(null)
  imageRef.current = image
  const pointers = useRef(new Map<number, { x: number; y: number }>())

  useEffect(() => {
    const url = URL.createObjectURL(file)
    const next = new Image()
    setImage(null)
    setImageError(false)
    setLoading(true)
    setCrop(INITIAL_CROP)
    next.onload = () => { setImage(next); setLoading(false) }
    next.onerror = () => { setImageError(true); setLoading(false) }
    next.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])

  // desenha: a imagem inteira escurecida e, dentro do quadro, a parte que fica (com a grade dos terços enquanto se arrasta)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !image) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = STAGE * dpr
    canvas.height = STAGE * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    const accent = getComputedStyle(canvas).getPropertyValue('--ace-accent').trim() || '#ffbf70'
    const r = imageRect(image.naturalWidth, image.naturalHeight, crop)

    ctx.clearRect(0, 0, STAGE, STAGE)
    ctx.drawImage(image, r.x, r.y, r.w, r.h)
    ctx.fillStyle = 'rgba(6, 8, 14, 0.68)'
    ctx.fillRect(0, 0, STAGE, STAGE)

    ctx.save()
    framePath(ctx, shape)
    ctx.clip()
    ctx.clearRect(0, 0, STAGE, STAGE)
    ctx.drawImage(image, r.x, r.y, r.w, r.h)
    if (grabbing) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)'
      ctx.lineWidth = 1
      ctx.beginPath()
      for (let i = 1; i < 3; i++) {
        const p = FRAME_ORIGIN + (FRAME * i) / 3
        ctx.moveTo(p, FRAME_ORIGIN); ctx.lineTo(p, FRAME_ORIGIN + FRAME)
        ctx.moveTo(FRAME_ORIGIN, p); ctx.lineTo(FRAME_ORIGIN + FRAME, p)
      }
      ctx.stroke()
    }
    ctx.restore()

    framePath(ctx, shape)
    ctx.strokeStyle = accent
    ctx.lineWidth = 2
    ctx.stroke()
  }, [image, crop, grabbing, shape, theme])

  const apply = useCallback((fn: (c: Crop, w: number, h: number) => Crop) => {
    const img = imageRef.current
    if (!img) return
    setCrop((c) => clampCrop(img.naturalWidth, img.naturalHeight, fn(c, img.naturalWidth, img.naturalHeight)))
  }, [])

  // a roda do mouse dá zoom a partir do cursor (precisa de um ouvinte "não passivo" para segurar a rolagem da página)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = canvas.getBoundingClientRect()
      const px = ((e.clientX - rect.left) / rect.width) * STAGE
      const py = ((e.clientY - rect.top) / rect.height) * STAGE
      const k = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016))
      apply((c, w, h) => zoomAt(w, h, c, c.zoom * k, px, py))
    }
    canvas.addEventListener('wheel', onWheel, { passive: false })
    return () => canvas.removeEventListener('wheel', onWheel)
  }, [apply])

  function stagePoint(e: PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect()
    return { x: ((e.clientX - rect.left) / rect.width) * STAGE, y: ((e.clientY - rect.top) / rect.height) * STAGE }
  }

  function onPointerDown(e: PointerEvent<HTMLCanvasElement>) {
    if (!image || saving) return
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, stagePoint(e))
    setGrabbing(true)
  }

  function onPointerMove(e: PointerEvent<HTMLCanvasElement>) {
    const prev = pointers.current.get(e.pointerId)
    if (!prev) return
    const now = stagePoint(e)
    const others = [...pointers.current.entries()].filter(([id]) => id !== e.pointerId).map(([, p]) => p)
    if (others.length === 0) {
      apply((c) => ({ ...c, x: c.x + (now.x - prev.x), y: c.y + (now.y - prev.y) }))
    } else {
      // pinça: a distância entre os dois dedos muda o zoom, o ponto do meio arrasta
      const o = others[0]
      const d0 = Math.hypot(prev.x - o.x, prev.y - o.y) || 1
      const d1 = Math.hypot(now.x - o.x, now.y - o.y) || 1
      const mx = (now.x + o.x) / 2, my = (now.y + o.y) / 2
      const dx = (now.x - prev.x) / 2, dy = (now.y - prev.y) / 2
      apply((c, w, h) => {
        const z = zoomAt(w, h, c, c.zoom * (d1 / d0), mx, my)
        return { ...z, x: z.x + dx, y: z.y + dy }
      })
    }
    pointers.current.set(e.pointerId, now)
  }

  function onPointerUp(e: PointerEvent<HTMLCanvasElement>) {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size === 0) setGrabbing(false)
  }

  function onKeyDown(e: KeyboardEvent<HTMLCanvasElement>) {
    const step = e.shiftKey ? 12 : 2
    const move = (dx: number, dy: number) => { e.preventDefault(); apply((c) => ({ ...c, x: c.x + dx, y: c.y + dy })) }
    if (e.key === 'ArrowLeft') move(-step, 0)
    else if (e.key === 'ArrowRight') move(step, 0)
    else if (e.key === 'ArrowUp') move(0, -step)
    else if (e.key === 'ArrowDown') move(0, step)
    else if (e.key === '+' || e.key === '=') { e.preventDefault(); apply((c, w, h) => zoomAt(w, h, c, c.zoom + 0.1)) }
    else if (e.key === '-') { e.preventDefault(); apply((c, w, h) => zoomAt(w, h, c, c.zoom - 0.1)) }
    else if (e.key === '0') { e.preventDefault(); setCrop(INITIAL_CROP) }
  }

  function exportCrop(): Promise<File> {
    return new Promise((resolve, reject) => {
      if (!image) { reject(new Error('A imagem ainda está carregando.')); return }
      const canvas = document.createElement('canvas')
      canvas.width = OUTPUT_SIZE
      canvas.height = OUTPUT_SIZE
      const ctx = canvas.getContext('2d')
      if (!ctx) { reject(new Error('Não foi possível preparar o recorte.')); return }
      // o recorte sai direto do arquivo original, na melhor resolução (não da prévia)
      const s = sourceRect(image.naturalWidth, image.naturalHeight, crop)
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(image, s.sx, s.sy, s.sw, s.sh, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE)
      canvas.toBlob((blob) => {
        if (!blob) { reject(new Error('Não foi possível gerar a imagem.')); return }
        resolve(new File([blob], 'avatar.jpg', { type: 'image/jpeg' }))
      }, 'image/jpeg', 0.92)
    })
  }

  async function handleSave() {
    setSaveError(null)
    try { await onSave(await exportCrop()) } catch (e) { setSaveError(e instanceof Error ? e.message : 'Não foi possível salvar.') }
  }

  const off = loading || saving || !image
  const src = image ? sourceRect(image.naturalWidth, image.naturalHeight, crop) : null
  const px = src ? Math.round(src.sw) : 0
  const low = px > 0 && px < 256
  const pct = Math.round(crop.zoom * 100)

  return (
    <ModalOverlay onClose={onCancel} closeDisabled={saving}>
      <div className={`avatar-crop-editor avatar-crop-editor--${theme}`} role="dialog" aria-modal="true" aria-labelledby="avatar-crop-title">
        <div className="avatar-crop-editor__header">
          <div>
            <h3 id="avatar-crop-title">{title}</h3>
            <p>{description}</p>
          </div>
          <button type="button" className="ace-close" onClick={onCancel} disabled={saving} aria-label="Fechar">×</button>
        </div>

        <div className="ace-stage" data-grabbing={grabbing || undefined} data-off={off || undefined}>
          <canvas
            ref={canvasRef}
            width={STAGE}
            height={STAGE}
            className="ace-stage__canvas"
            tabIndex={0}
            aria-label="Área de recorte. Arraste para mover, use a roda do mouse para o zoom e as setas do teclado para o ajuste fino."
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onKeyDown={onKeyDown}
          />
          {loading && <div className="ace-stage__over"><Loader /></div>}
          {imageError && <div className="ace-stage__over ace-stage__over--error">Não foi possível ler esta imagem.</div>}
        </div>

        <p className="ace-hint">Arraste a imagem para posicionar · roda do mouse ou pinça para o zoom · setas do teclado para o ajuste fino</p>

        <div className="ace-zoom">
          <button type="button" className="ace-step" onClick={() => apply((c, w, h) => zoomAt(w, h, c, c.zoom - 0.1))} disabled={off || crop.zoom <= MIN_ZOOM} aria-label="Diminuir o zoom">−</button>
          <input
            type="range" className="ace-range" min={MIN_ZOOM} max={MAX_ZOOM} step="0.01" value={crop.zoom}
            style={{ '--ace-fill': `${((crop.zoom - MIN_ZOOM) / (MAX_ZOOM - MIN_ZOOM)) * 100}%` } as CSSProperties}
            onChange={(e) => apply((c, w, h) => zoomAt(w, h, c, Number(e.target.value)))}
            disabled={off} aria-label="Zoom"
          />
          <button type="button" className="ace-step" onClick={() => apply((c, w, h) => zoomAt(w, h, c, c.zoom + 0.1))} disabled={off || crop.zoom >= MAX_ZOOM} aria-label="Aumentar o zoom">+</button>
          <output className="ace-zoom__pct" aria-live="off">{pct}%</output>
        </div>

        <div className="ace-meta">
          <span className={`ace-chip${low ? ' ace-chip--warn' : ''}`} title="O tamanho da parte da imagem original que fica no recorte">
            {px > 0 ? `${px} × ${px} px${low ? ' · resolução baixa' : ''}` : '—'}
          </span>
          <button type="button" className="ace-link" onClick={() => apply((c) => ({ ...c, x: 0, y: 0 }))} disabled={off}>Centralizar</button>
          <button type="button" className="ace-link" onClick={() => setCrop(INITIAL_CROP)} disabled={off}>Resetar</button>
        </div>

        {saveError && <p className="ace-error" role="alert">{saveError}</p>}

        <div className="avatar-crop-editor__actions">
          <button type="button" className="ace-btn" onClick={onCancel} disabled={saving}>Cancelar</button>
          <button type="button" className="ace-btn ace-btn--primary" onClick={() => void handleSave()} disabled={off}>
            {saving ? <><span className="spinner spinner--sm" /> Salvando...</> : confirmLabel}
          </button>
        </div>
      </div>
    </ModalOverlay>
  )
}
