// ────────────────────────────────────────────────────────
// Conta do recorte de imagem (retrato e avatar). Tudo em pixels da "mesa" de recorte: a mesa é um quadrado de STAGE px, o quadro do
// recorte (a parte que fica) é um quadrado de FRAME px no centro. A imagem começa cobrindo o quadro (zoom 1) e nunca deixa uma
// borda vazia: o deslocamento é sempre limitado ao que a imagem tem de sobra.
// ────────────────────────────────────────────────────────

export const STAGE = 360
export const FRAME = 264
export const MIN_ZOOM = 1
export const MAX_ZOOM = 4

export interface Crop { zoom: number; x: number; y: number }

export const INITIAL_CROP: Crop = { zoom: 1, x: 0, y: 0 }

/** O tamanho da imagem na mesa: ela cobre o quadro no zoom 1, e cresce com o zoom. */
export function imageScale(imgW: number, imgH: number, zoom: number): number {
  return Math.max(FRAME / imgW, FRAME / imgH) * zoom
}

export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom))
}

/** Limita o deslocamento para a imagem sempre cobrir o quadro todo. */
export function clampCrop(imgW: number, imgH: number, crop: Crop): Crop {
  const zoom = clampZoom(crop.zoom)
  const s = imageScale(imgW, imgH, zoom)
  const maxX = Math.max(0, (imgW * s - FRAME) / 2)
  const maxY = Math.max(0, (imgH * s - FRAME) / 2)
  return { zoom, x: Math.min(maxX, Math.max(-maxX, crop.x)), y: Math.min(maxY, Math.max(-maxY, crop.y)) }
}

/**
 * Muda o zoom mantendo parado o ponto da imagem que está sob (px, py), em pixels da mesa: com a roda do mouse ou o pinça, a imagem
 * cresce a partir do dedo, não do centro.
 */
export function zoomAt(imgW: number, imgH: number, crop: Crop, nextZoom: number, px = STAGE / 2, py = STAGE / 2): Crop {
  const z = clampZoom(nextZoom)
  const s0 = imageScale(imgW, imgH, crop.zoom)
  const s1 = imageScale(imgW, imgH, z)
  // o ponto da imagem (relativo ao centro dela) sob o cursor
  const qx = (px - STAGE / 2 - crop.x) / s0
  const qy = (py - STAGE / 2 - crop.y) / s0
  return clampCrop(imgW, imgH, { zoom: z, x: px - STAGE / 2 - qx * s1, y: py - STAGE / 2 - qy * s1 })
}

/** Onde a imagem é desenhada na mesa (canto e tamanho). */
export function imageRect(imgW: number, imgH: number, crop: Crop, size = STAGE): { x: number; y: number; w: number; h: number } {
  const s = imageScale(imgW, imgH, crop.zoom) * (size / STAGE)
  const w = imgW * s
  const h = imgH * s
  return { x: (size - w) / 2 + crop.x * (size / STAGE), y: (size - h) / 2 + crop.y * (size / STAGE), w, h }
}

/**
 * O retângulo da imagem original que o quadro mostra (em pixels da imagem), para o recorte final sair do arquivo de origem na
 * melhor resolução possível.
 */
export function sourceRect(imgW: number, imgH: number, crop: Crop): { sx: number; sy: number; sw: number; sh: number } {
  const s = imageScale(imgW, imgH, crop.zoom)
  const sw = FRAME / s
  const sh = FRAME / s
  return { sx: imgW / 2 - crop.x / s - sw / 2, sy: imgH / 2 - crop.y / s - sh / 2, sw, sh }
}
