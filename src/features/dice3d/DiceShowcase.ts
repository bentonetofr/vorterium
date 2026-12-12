import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { animateDieGlow, disposeDieMesh, ensureDiceFont, makeDieMesh } from './dieMesh'
import { DIE_RADIUS } from './simulate'
import { getSkin } from './skins'
import { LITE_DICE } from './lite'

// ────────────────────────────────────────────────────────
// A vitrine dos conjuntos de dados: UM só canvas por cima de uma grade de
// cartões, com um d20 de cada conjunto girando devagar no lugar do cartão.
// Um canvas só (e não um por conjunto) porque o navegador limita quantos
// contextos WebGL ficam vivos. A câmera mapeia 1 unidade da cena para 1 px da
// tela, então o dado cai exatamente no centro do elemento que o marca.
//
// Abrir a lista não pode travar (eram dezenas de conjuntos pintados, enviados à
// placa e compilados de uma vez: mais de 10 s de página parada). Por isso:
//  • os dados entram aos poucos, poucos milissegundos por quadro, primeiro os que
//    estão à vista; o sombreador de cada um compila em paralelo (compileAsync) e só
//    então o dado entra, crescendo no lugar (o elemento ganha `data-die`, e a
//    tela esconde o marcador que estava ali);
//  • as listas usam textura pequena (`atlas`, dieMesh.SHOWCASE_ATLAS);
//  • ao fechar, a vitrine fica guardada um tempo (leaseShowcase): reabrir a aba
//    mostra os dados já prontos, na hora. E dá para prepará-la antes de a lista
//    abrir (warmShowcase: o cartão de dados faz isso logo que abre);
//  • só o pedaço da lista que está à vista é desenhado (o canvas cobre a lista
//    inteira, que é comprida).
// ────────────────────────────────────────────────────────

export interface ShowcaseItem {
  /** Id do conjunto (skins.ts). */
  id: string
  /** Elemento da página em que o dado fica (o centro dele é o do dado). */
  el: HTMLElement
}

export interface ShowcaseOptions {
  /** Lado da textura dos dados (padrão: a da mesa). As listas usam dieMesh.SHOWCASE_ATLAS. */
  atlas?: number
}

interface Slot {
  id: string
  el: HTMLElement
  /** null enquanto o dado deste conjunto ainda está sendo montado. */
  mesh: THREE.Mesh | null
  /** Ângulo de giro (rad), acumulado para o giro acelerar e frear sem pular. */
  spin: number
  phase: number
  grow: number
}

const CAMERA_DISTANCE = 1100
/** Distância mínima da câmera por px do maior lado do canvas (1,9 deixa uns 15 graus até a borda). */
const MIN_DISTANCE_PER_PX = 1.9
const SPIN_SPEED = 0.42
const HOVER_SPEED = 1.5
/** Quanto tempo de cada quadro vai para montar dados novos (sempre ao menos um por quadro). */
const BUILD_BUDGET_MS = 6
/** Quantos dados compilam ao mesmo tempo. */
const MAX_COMPILING = 4
/** Sem resposta do compileAsync, o dado entra assim mesmo. */
const COMPILE_WAIT_MS = 1500

/** O elemento que rola a lista (o que sai dele não aparece). */
function scrollerOf(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY
    if (o === 'auto' || o === 'scroll') return p
  }
  return null
}

export class DiceShowcase {
  /** null enquanto guardada (fora da página): aí só termina de montar os dados. */
  private host: HTMLElement | null = null
  private scroller: HTMLElement | null = null
  private renderer: THREE.WebGLRenderer
  private canvas: HTMLCanvasElement
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(30, 1, 10, 4000)
  private slots: Slot[] = []
  /** Os dados prontos (compilados), por conjunto: sobrevivem a show() e a guardar a vitrine. */
  private ready = new Map<string, THREE.Mesh>()
  private compiling = new Set<string>()
  private queue: string[] = []
  private hover: string | null = null
  private raf = 0
  private last = 0
  private resizeObs: ResizeObserver | null = null
  private disposed = false
  private lost = false
  private readonly atlas?: number

  constructor(host: HTMLElement | null, opts: ShowcaseOptions = {}) {
    this.atlas = opts.atlas
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, LITE_DICE ? 1.5 : 2))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.renderer.setClearColor(0x000000, 0)
    const el = this.canvas = this.renderer.domElement
    el.style.position = 'absolute'
    el.style.inset = '0'
    el.style.width = '100%'
    el.style.height = '100%'
    el.style.pointerEvents = 'none'
    el.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; el.style.visibility = 'hidden' })
    el.addEventListener('webglcontextrestored', () => { this.lost = false; el.style.visibility = '' })

    const pmrem = new THREE.PMREMGenerator(this.renderer)
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    this.scene.environmentIntensity = 0.4
    pmrem.dispose()

    this.scene.add(new THREE.HemisphereLight(0xfff1dc, 0x1c1424, 0.6))
    const key = new THREE.DirectionalLight(0xfff4e6, 2.6)
    key.position.set(-300, 700, 900)
    this.scene.add(key)
    const rim = new THREE.DirectionalLight(0xff5a64, 1.3)
    rim.position.set(500, -200, -300)
    this.scene.add(rim)

    if (host) this.attach(host)
  }

  /** Dá para continuar usando (não foi solta nem perdeu o contexto da placa). */
  get usable(): boolean { return !this.disposed && !this.lost }

  /** Põe a vitrine (nova ou guardada) num elemento da página. */
  attach(host: HTMLElement): void {
    this.host = host
    this.scroller = scrollerOf(host)
    host.appendChild(this.canvas)
    this.resizeObs?.disconnect()
    this.resizeObs = new ResizeObserver(() => this.layout())
    this.resizeObs.observe(host)
  }

  /** Tira da página e para de desenhar, mas guarda os dados prontos e termina de montar os que faltam (para reabrir na hora). */
  park(): void {
    this.resizeObs?.disconnect()
    this.resizeObs = null
    this.canvas.remove()
    this.host = null
    this.scroller = null
    for (const m of this.ready.values()) this.scene.remove(m)
    this.slots = []
    this.hover = null
  }

  /** Monta antes os dados destes conjuntos, sem mostrar (a vitrine guardada, esperando a lista abrir). */
  async prepare(ids: readonly string[]): Promise<void> {
    await ensureDiceFont()
    if (this.disposed) return
    for (const id of ids) if (!this.ready.has(id) && !this.compiling.has(id) && !this.queue.includes(id)) this.queue.push(id)
    this.run()
  }

  /** Monta os dados (um d20 por conjunto) nos elementos marcados e começa a girar. */
  async show(items: readonly ShowcaseItem[]): Promise<void> {
    await ensureDiceFont()
    if (this.disposed) return
    const before = new Map(this.slots.map((s) => [s.id, s]))
    for (const m of this.ready.values()) this.scene.remove(m)
    this.slots = items.map((it, i) => {
      const mesh = this.ready.get(it.id) ?? null
      if (mesh) { this.scene.add(mesh); it.el.dataset.die = '' }
      const old = before.get(it.id)
      return { id: it.id, el: it.el, mesh, spin: old?.spin ?? i * 0.9, phase: old?.phase ?? i * 1.7, grow: mesh ? 1 : 0 }
    })
    // os que faltam: primeiro os que estão à vista, de cima para baixo
    const vh = window.innerHeight
    this.queue = this.slots.filter((s) => !s.mesh).map((s) => {
      const r = s.el.getBoundingClientRect()
      const seen = r.bottom > 0 && r.top < vh && r.width > 0
      return { id: s.id, rank: (seen ? 0 : 1e6) + r.top * 10 + r.left / 100 }
    }).sort((a, b) => a.rank - b.rank).map((q) => q.id)
    this.layout()
    this.run()
  }

  /** O conjunto sob o ponteiro gira mais rápido e cresce um pouco. */
  setHover(id: string | null): void { this.hover = id }

  private run(): void {
    if (this.raf || this.disposed) return
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.tick)
  }

  /** Monta dados da fila até gastar o tempo do quadro; cada um compila em paralelo e só entra na cena pronto. */
  private build(): void {
    const t0 = performance.now()
    let made = 0
    while (this.queue.length > 0 && this.compiling.size < MAX_COMPILING && (made === 0 || performance.now() - t0 < BUILD_BUDGET_MS)) {
      const id = this.queue.shift()!
      if (this.ready.has(id) || this.compiling.has(id)) continue
      made++
      const mesh = makeDieMesh('d20', getSkin(id), undefined, this.atlas)
      this.compiling.add(id)
      void this.compile(mesh).then(() => {
        this.compiling.delete(id)
        if (this.disposed) { disposeDieMesh(mesh); return }
        this.ready.set(id, mesh)
        const slot = this.slots.find((s) => s.id === id)
        if (!slot) return
        slot.mesh = mesh
        slot.grow = 0
        this.scene.add(mesh)
        slot.el.dataset.die = ''
      })
    }
  }

  private async compile(mesh: THREE.Mesh): Promise<void> {
    try {
      const mat = mesh.material as THREE.MeshPhysicalMaterial
      for (const t of [mat.map, mat.emissiveMap, mat.roughnessMap, mat.bumpMap, mat.alphaMap]) if (t) this.renderer.initTexture(t)
      await Promise.race([this.renderer.compileAsync(mesh, this.camera, this.scene), new Promise((ok) => setTimeout(ok, COMPILE_WAIT_MS))])
    } catch { /* entra assim mesmo: compila no primeiro desenho */ }
  }

  private size(): { w: number; h: number } {
    return { w: Math.max(1, this.host?.clientWidth ?? 1), h: Math.max(1, this.host?.clientHeight ?? 1) }
  }

  private layout(): void {
    if (this.disposed || !this.host) return
    const { w, h } = this.size()
    this.renderer.setSize(w, h, false)
    // Quanto maior a tela do canvas, mais longe a câmera fica: com a distância fixa, uma lista comprida (centenas de px
    // para cima e para baixo do eixo) abria o ângulo de visão e esticava os dados que ficam longe do meio. Afastando a
    // câmera na proporção, o ângulo até a borda fica pequeno (uns 15 graus) e o dado sai com a forma certa em qualquer
    // ponto da lista. O fov acompanha a distância, então 1 unidade da cena segue sendo 1 px da tela.
    const dist = Math.max(CAMERA_DISTANCE, MIN_DISTANCE_PER_PX * Math.max(w, h))
    this.camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(h / 2 / dist))
    this.camera.aspect = w / h
    this.camera.near = 10
    this.camera.far = dist + 3000
    this.camera.position.set(0, 0, dist)
    this.camera.updateProjectionMatrix()
    this.draw()
  }

  /**
   * Põe cada dado no centro do elemento dele e devolve o pedaço do canvas que aparece (null: nada à vista). Roda a cada quadro
   * (e não só ao redimensionar) porque a janela se mexe sozinha: a animação de abrir, a rolagem da lista e a grade reorganizando
   * mudam a posição sem avisar.
   */
  private place(): { x: number; y: number; w: number; h: number } | null {
    if (!this.host) return null
    const { w, h } = this.size()
    const box = this.host.getBoundingClientRect()
    // com a janela crescendo na animação de abrir, os retângulos vêm em px já escalados: volta para os da página
    const k = box.width > 0 ? box.width / w : 1
    // o que aparece: dentro da janela do navegador e do elemento que rola a lista
    let top = Math.max(box.top, 0), bottom = Math.min(box.bottom, window.innerHeight)
    let left = Math.max(box.left, 0), right = Math.min(box.right, window.innerWidth)
    if (this.scroller) {
      const sr = this.scroller.getBoundingClientRect()
      top = Math.max(top, sr.top); bottom = Math.min(bottom, sr.bottom)
      left = Math.max(left, sr.left); right = Math.min(right, sr.right)
    }
    for (const s of this.slots) {
      if (!s.mesh) continue
      const r = s.el.getBoundingClientRect()
      // fora de vista (com folga para o dado que cresce no hover): nem entra no desenho
      const pad = Math.max(r.width, r.height) * 0.3
      s.mesh.visible = r.bottom + pad > top && r.top - pad < bottom && r.right + pad > left && r.left - pad < right
      s.mesh.userData.base = (Math.min(r.width, r.height) / k * 0.46) / DIE_RADIUS.d20
      s.mesh.position.set((r.left - box.left + r.width / 2) / k - w / 2, h / 2 - (r.top - box.top + r.height / 2) / k, 0)
    }
    if (bottom <= top || right <= left) return null
    // em px do canvas, com y contado de baixo (como o WebGL); 2 px de folga contra o arredondamento
    const x = Math.floor((left - box.left) / k) - 2
    const yTop = Math.floor((top - box.top) / k) - 2
    const cw = Math.ceil((right - left) / k) + 4, ch = Math.ceil((bottom - top) / k) + 4
    return { x, y: h - yTop - ch, w: cw, h: ch }
  }

  /** Desenha só o pedaço à vista (tesoura): a lista inteira, a cada quadro, pesava. */
  private draw(): void {
    const view = this.place()
    if (!view || this.lost) return
    this.renderer.setScissorTest(true)
    this.renderer.setScissor(view.x, view.y, view.w, view.h)
    this.renderer.render(this.scene, this.camera)
    this.renderer.setScissorTest(false)
  }

  private tick = (now: number): void => {
    if (this.disposed) return
    const dt = Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    this.build()
    if (!this.host) {
      // guardada: só termina de montar
      this.raf = this.queue.length > 0 || this.compiling.size > 0 ? requestAnimationFrame(this.tick) : 0
      return
    }
    for (const s of this.slots) {
      if (!s.mesh) continue
      const hot = this.hover === s.id
      s.spin += dt * (hot ? HOVER_SPEED : SPIN_SPEED)
      s.phase += dt * 0.5
      s.grow += ((hot ? 1.14 : 1) - s.grow) * Math.min(1, dt * 9)
      s.mesh.rotation.set(0.5 + Math.sin(s.phase) * 0.18, s.spin, 0.28 + Math.cos(s.phase * 0.8) * 0.12)
      s.mesh.scale.setScalar((s.mesh.userData.base as number ?? 0) * s.grow)
      animateDieGlow(s.mesh, now / 1000 + s.phase)
    }
    this.draw()
    this.raf = requestAnimationFrame(this.tick)
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.raf = 0
    this.resizeObs?.disconnect()
    for (const m of this.ready.values()) { this.scene.remove(m); disposeDieMesh(m) }
    this.ready.clear()
    this.slots = []
    this.renderer.dispose()
    this.canvas.remove()
  }
}

// ── Guardar entre aberturas ─────────────────────────────

/** Quanto a vitrine fechada fica guardada (com os dados prontos) antes de ser solta. */
const PARK_MS = 90_000
const parked = new Map<string, { showcase: DiceShowcase; timer: number }>()
/** As chaves com uma vitrine na tela agora. */
const leased = new Set<string>()

function parkFor(key: string, showcase: DiceShowcase): void {
  parked.set(key, { showcase, timer: window.setTimeout(() => { parked.delete(key); showcase.dispose() }, PARK_MS) })
}

/**
 * Uma vitrine para `host`: a guardada com a mesma chave (dados já prontos, aparece na hora) ou uma nova. `release` guarda a vitrine
 * por PARK_MS em vez de soltar. Usado pelas listas de conjuntos (Meus dados), que abrem e fecham toda hora.
 */
export function leaseShowcase(host: HTMLElement, key: string, opts: ShowcaseOptions = {}): { showcase: DiceShowcase; release: () => void } {
  const p = parked.get(key)
  parked.delete(key)
  if (p) window.clearTimeout(p.timer)
  let showcase: DiceShowcase
  if (p && p.showcase.usable) { showcase = p.showcase; showcase.attach(host) }
  else { p?.showcase.dispose(); showcase = new DiceShowcase(host, opts) }
  leased.add(key)
  let released = false
  const release = () => {
    if (released) return
    released = true
    leased.delete(key)
    // outra igual já guardada (duas listas abertas juntas) ou contexto perdido: esta é solta
    if (parked.has(key) || !showcase.usable) { showcase.dispose(); return }
    showcase.park()
    parkFor(key, showcase)
  }
  return { showcase, release }
}

/**
 * Prepara a vitrine `key` antes de a lista abrir: monta os dados destes conjuntos aos poucos, fora da página, e guarda. Quando a lista
 * abre (leaseShowcase com a mesma chave), os dados já estão prontos. Não faz nada se a lista já está aberta.
 */
export function warmShowcase(key: string, ids: readonly string[], opts: ShowcaseOptions = {}): void {
  if (leased.has(key)) return
  let p = parked.get(key)
  if (p && !p.showcase.usable) { window.clearTimeout(p.timer); p.showcase.dispose(); parked.delete(key); p = undefined }
  if (p) {
    // ainda vai ser usada: o prazo de soltar recomeça
    window.clearTimeout(p.timer)
    parked.delete(key)
    parkFor(key, p.showcase)
    void p.showcase.prepare(ids)
    return
  }
  const showcase = new DiceShowcase(null, opts)
  parkFor(key, showcase)
  void showcase.prepare(ids)
}
