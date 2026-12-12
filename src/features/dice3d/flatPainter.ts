import * as THREE from 'three'
import { numberUp, polyhedron, type DieKind, type V3 } from './polyhedra'
import { DIE_RADIUS } from './simulate'
import type { DiceSkin } from './skins'

// ────────────────────────────────────────────────────────
// Os dados desenhados sem WebGL. Em alguns aparelhos o navegador não dá WebGL (aceleração de hardware desligada, placa de vídeo
// bloqueada, driver velho, máquina virtual) e a tela mostrava só o número no lugar do dado. Aqui o mesmo lançamento (a mesma
// física, a mesma câmera, o mesmo resultado) é desenhado num canvas 2D comum: cada dado é o sólido de verdade, com as faces
// sombreadas pela luz, o friso, os números deitados em cada face e a sombra no chão. Funciona em qualquer navegador.
// ────────────────────────────────────────────────────────

/** O que o pintor precisa saber de cada dado (guardado no userData do objeto do dado). */
export interface FlatDieData {
  kind:    DieKind
  skin:    DiceSkin
  /** Número de cada face (o bolão troca números de lugar; os outros usam os do sólido). */
  labels:  number[]
  /** 0 a 1: os descartados apagam no fim. */
  opacity: number
}

const LIGHT = new THREE.Vector3(6, 16, 9).normalize()
const FONT = '"EB Garamond", "Cormorant Garamond", Georgia, serif'

/** Uma cor qualquer do CSS em [r, g, b] (o canvas converte). */
const colorCache = new Map<string, [number, number, number]>()
function rgbOf(ctx: CanvasRenderingContext2D, css: string): [number, number, number] {
  const hit = colorCache.get(css)
  if (hit) return hit
  ctx.fillStyle = '#000'
  ctx.fillStyle = css
  const s = String(ctx.fillStyle)
  let out: [number, number, number] = [128, 128, 128]
  if (s.startsWith('#') && s.length === 7) out = [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)]
  else {
    const m = s.match(/[\d.]+/g)
    if (m && m.length >= 3) out = [Number(m[0]), Number(m[1]), Number(m[2])]
  }
  colorCache.set(css, out)
  return out
}

const mix = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] =>
  [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const css = (c: [number, number, number], k = 1) => `rgb(${Math.round(Math.min(255, c[0] * k))}, ${Math.round(Math.min(255, c[1] * k))}, ${Math.round(Math.min(255, c[2] * k))})`

export class FlatPainter {
  readonly canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private w = 1
  private h = 1
  private dpr = 1
  private v = new THREE.Vector3()

  constructor() {
    this.canvas = document.createElement('canvas')
    const ctx = this.canvas.getContext('2d')
    if (!ctx) throw new Error('Sem canvas 2D.')
    this.ctx = ctx
  }

  setSize(w: number, h: number): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2)
    this.w = w
    this.h = h
    this.canvas.width = Math.max(1, Math.round(w * this.dpr))
    this.canvas.height = Math.max(1, Math.round(h * this.dpr))
  }

  /** Ponto do mundo na tela (px do elemento) e a distância até a câmera. */
  private project(p: THREE.Vector3, camera: THREE.PerspectiveCamera): [number, number] {
    this.v.copy(p).project(camera)
    return [(this.v.x + 1) / 2 * this.w, (1 - this.v.y) / 2 * this.h]
  }

  render(dice: readonly THREE.Object3D[], camera: THREE.PerspectiveCamera): void {
    const ctx = this.ctx
    camera.updateMatrixWorld()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    const cam = camera.position
    const visible = dice.filter((d) => d.visible && d.userData.flat)
    // sombras primeiro (todas no chão), depois os dados do mais longe para o mais perto
    for (const d of visible) this.shadow(d, camera)
    const order = [...visible].sort((a, b) => b.position.distanceToSquared(cam) - a.position.distanceToSquared(cam))
    for (const d of order) this.die(d, camera)
  }

  private shadow(d: THREE.Object3D, camera: THREE.PerspectiveCamera): void {
    const data = d.userData.flat as FlatDieData
    const r = DIE_RADIUS[data.kind] * d.scale.x
    const lift = Math.max(0, d.position.y)
    const [cx, cy] = this.project(new THREE.Vector3(d.position.x + lift * 0.18, 0, d.position.z + lift * 0.12), camera)
    const [ex] = this.project(new THREE.Vector3(d.position.x + lift * 0.18 + r, 0, d.position.z + lift * 0.12), camera)
    const rx = Math.abs(ex - cx) * (1 + lift * 0.05)
    if (!(rx > 0.5)) return
    const alpha = 0.34 * Math.max(0.15, 1 - lift / 9) * data.opacity
    const g = this.ctx.createRadialGradient(cx, cy, 0, cx, cy, rx)
    g.addColorStop(0, `rgba(0, 0, 0, ${alpha})`)
    g.addColorStop(1, 'rgba(0, 0, 0, 0)')
    this.ctx.fillStyle = g
    this.ctx.beginPath()
    this.ctx.ellipse(cx, cy, rx, rx * 0.62, 0, 0, Math.PI * 2)
    this.ctx.fill()
  }

  private die(d: THREE.Object3D, camera: THREE.PerspectiveCamera): void {
    const ctx = this.ctx
    const data = d.userData.flat as FlatDieData
    const p = polyhedron(data.kind)
    const r = DIE_RADIUS[data.kind] * d.scale.x
    const q = d.quaternion
    const world = p.vertices.map((v) => new THREE.Vector3(v[0] * r, v[1] * r, v[2] * r).applyQuaternion(q).add(d.position))
    const screen = world.map((w) => this.project(w, camera))
    const body = rgbOf(ctx, data.skin.body)
    const edge = rgbOf(ctx, data.skin.bodyEdge)
    const trim = data.skin.trim
    const ink = data.skin.ink
    ctx.save()
    ctx.globalAlpha = data.opacity
    ctx.lineJoin = 'round'

    p.faces.forEach((f, i) => {
      const n = new THREE.Vector3(...p.normals[i]).applyQuaternion(q)
      const c = new THREE.Vector3()
      for (const k of f) c.add(world[k])
      c.multiplyScalar(1 / f.length)
      const view = camera.position.clone().sub(c).normalize()
      const facing = n.dot(view)
      if (facing <= 0) return   // face de trás (o sólido é convexo: as da frente nunca se cobrem)
      const light = Math.max(0, n.dot(LIGHT))
      const shade = 0.5 + 0.62 * light + 0.12 * facing
      // a face: cor do corpo, mais escura para a borda e acesa pela luz
      ctx.beginPath()
      f.forEach((k, j) => { const [x, y] = screen[k]; if (j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y) })
      ctx.closePath()
      ctx.fillStyle = css(mix(edge, body, 0.55 + 0.45 * light), shade)
      ctx.fill()
      ctx.strokeStyle = trim
      ctx.globalAlpha = data.opacity * 0.75
      ctx.lineWidth = Math.max(0.8, Math.min(2, (this.w + this.h) / 900))
      ctx.stroke()
      ctx.globalAlpha = data.opacity
      if (facing < 0.22) return   // número quase de lado: não se lê
      this.faceNumbers(p, i, f, world, c, n, q, data, camera, ink, facing)
    })
    ctx.restore()
  }

  /** Os números da face (no d4, um em cada canto), deitados no plano da face. */
  private faceNumbers(p: ReturnType<typeof polyhedron>, i: number, f: number[], world: THREE.Vector3[], c: THREE.Vector3, n: THREE.Vector3,
    q: THREE.Quaternion, data: FlatDieData, camera: THREE.PerspectiveCamera, ink: string, facing: number): void {
    const inner = Math.min(...f.map((k) => world[k].distanceTo(c)))
    const draws: { text: string; at: THREE.Vector3; up: THREE.Vector3; size: number }[] = []
    if (p.readsVertex) {
      for (const k of f) {
        const toV = world[k].clone().sub(c)
        draws.push({ text: String(data.labels[k] ?? p.labels[k]), at: c.clone().addScaledVector(toV, 0.56), up: toV.normalize(), size: inner * 0.42 })
      }
    } else {
      if (p.restFaces && !p.restFaces.includes(i)) return   // friso da moeda: sem número
      const label = data.labels[i]
      const upLocal = numberUp(p, i) as V3
      const up = new THREE.Vector3(...upLocal).applyQuaternion(q)
      const size = data.kind === 'd6' || data.kind === 'd3' || data.kind === 'd2' ? inner * 0.95
        : data.kind === 'd100' ? inner * 0.95 : data.kind === 'd10' ? inner * 0.6 : inner * 0.72
      const at = data.kind === 'd10' ? c.clone().addScaledVector(up, -inner * 0.16) : c
      draws.push({ text: String(label), at, up, size })
    }
    const ctx = this.ctx
    for (const t of draws) {
      const right = t.up.clone().cross(n).normalize()
      const [x0, y0] = this.project(t.at, camera)
      const [xr, yr] = this.project(t.at.clone().addScaledVector(right, t.size), camera)
      const [xu, yu] = this.project(t.at.clone().addScaledVector(t.up, t.size), camera)
      const PX = 100
      // texto de 100 px levado ao plano da face: (1, 0) vai para a direita da face e (0, −1) para o alto do número
      ctx.save()
      ctx.setTransform(this.dpr * (xr - x0) / PX, this.dpr * (yr - y0) / PX, this.dpr * (x0 - xu) / PX, this.dpr * (y0 - yu) / PX, this.dpr * x0, this.dpr * y0)
      ctx.globalAlpha = data.opacity * Math.min(1, (facing - 0.22) / 0.25)
      ctx.font = `700 ${PX}px ${FONT}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.lineWidth = 9
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)'
      ctx.strokeText(t.text, 0, 4)
      ctx.fillStyle = ink
      ctx.fillText(t.text, 0, 0)
      if (p.labels.length >= 9 && (t.text === '6' || t.text === '9')) ctx.fillRect(-28, 42, 56, 7)
      ctx.restore()
    }
  }
}
