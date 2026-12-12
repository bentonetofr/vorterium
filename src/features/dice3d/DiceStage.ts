import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { alignments, labelForValue, labelText, numberUp, polyhedron, quatFromM3, upIndex, type DieKind, type V3 } from './polyhedra'
import { BASE_CAMERA, fitCamera, floorArena, placeCamera, type ScreenBox } from './camera'
import { DIE_RADIUS, STEP_HZ, type SimResult, type ThrowStyle } from './simulate'
import { simulateThrowAsync } from './simulateAsync'
import { planThrow } from './timing'
import { animateDieGlow, ballCells, disposeDieMesh, ensureDiceFont, makeDieMesh } from './dieMesh'
import { FlatPainter, type FlatDieData } from './flatPainter'
import { getSkin, type DiceSkin } from './skins'
import { playDiceHit, prepareDiceSound, type DiceVoice } from './sound'
import { LITE_DICE } from './lite'

// ────────────────────────────────────────────────────────
// O palco dos dados: uma cena 3D transparente por cima de um elemento da
// página. `roll` simula o lançamento inteiro (simulate.ts), gira cada dado
// pela simetria que mostra o valor sorteado (polyhedra.ts) e toca a gravação
// com som. Dois estilos: 'stage' (um d20 de perto, no painel de teste) e
// 'tray' (vários dados numa bandeja larga).
// ────────────────────────────────────────────────────────

export interface StageDie {
  kind:   DieKind
  /** Valor sorteado (d10: 1 a 10; d%: 0, 10 ... 90). */
  value:  number
  /** Conjunto deste dado (padrão: o do lançamento). */
  skin?:  string
  /** Não vale (ex.: o d20 descartado na vantagem): apaga quando para. */
  dim?:   boolean
}

export interface RollOptions {
  skin?: string; seed?: number; sound?: boolean; speed?: number
  /** Quanto dura o arremesso (s); o padrão depende só de quantos dados são (timing.ts), igual em todas as telas. */
  duration?: number
  /** Quantos segundos do arremesso já passaram: a animação entra "cortada", já no meio (rolagem dos outros, em tempo real com quem rolou). */
  startAt?: number
  /** Vários lançamentos ao mesmo tempo: cada um usa a sua faixa do chão (`index` de 0 a `count - 1`). */
  lane?: { index: number; count: number }
}

/** Um lançamento em andamento ou parado na mesa. `done` resolve quando os dados param; `remove` tira só os dados dele. */
export interface ThrowHandle { done: Promise<void>; remove: () => void }

interface LiveDie {
  mesh:   THREE.Object3D
  frames: Float32Array
  fix:    THREE.Quaternion
  /** Giro em torno do eixo vertical aplicado em todo o lançamento (só no palco). */
  yaw:    THREE.Quaternion
  dim:    boolean
  /** O som do material deste dado (conjuntos com voz própria). */
  voice?: DiceVoice
}

/** Um lançamento: os dados dele, a gravação da física e o ponto em que está. */
interface Throw {
  dice:    LiveDie[]
  sim:     SimResult
  start:   number
  speed:   number
  sound:   boolean
  sounds:  SimResult['impacts']
  nextSound: number
  /** Deslocamento da faixa do chão em x. */
  dx:      number
  /** Deslocamento da mesa em z (a câmera do palco largo não olha para o meio do chão). */
  dz:      number
  phase:   'run' | 'settle' | 'rest'
  /** Antes disto o arremesso não termina (relógio do performance.now): um arremesso curto espera parado até a hora, para todas as telas acabarem juntas. */
  minEnd:  number
  settleStart: number
  resolve: () => void
}

/** Altura em que o dado parado (antes de rolar) flutua sobre o chão. */
const IDLE_HEIGHT = 2.2
const IDLE_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), -IDLE_HEIGHT)

/**
 * Os dados podem rolar na tela? Sempre que há uma página. Antes o "reduzir movimento" do sistema (no Windows, "Efeitos de animação"
 * desligado ou o modo de melhor desempenho) apagava o dado e a tela mostrava só o número, e muita gente tem isso ligado sem saber.
 * Rolar o dado é o coração da mesa; quem quer menos coisa na tela escolhe "Dados dos outros simplificados" nas Configurações.
 */
export function diceMotionAllowed(): boolean {
  return typeof window !== 'undefined'
}

// O teste "tem WebGL?" cria um contexto de verdade; o navegador só aguenta uns 16 ao mesmo tempo e, passando disso, derruba os mais
// antigos, que eram os dados da tela (sobrava só o número). Por isso o teste devolve o contexto na hora e guarda a resposta.
// WebGL feito pelo processador (SwiftShader, llvmpipe: placa de vídeo bloqueada ou aceleração desligada) conta como "sem WebGL": o
// 3D completo ali anda a poucos quadros por segundo, e o desenho 2D (flatPainter.ts) roda liso.
let webglState: 'unknown' | 'ok' | 'none' = 'unknown'

/** Este aparelho tem WebGL de verdade (na placa de vídeo)? Testado uma vez. */
export function webglAvailable(): boolean {
  if (webglState !== 'unknown') return webglState === 'ok'
  if (typeof document === 'undefined') return false
  try {
    const c = document.createElement('canvas')
    const gl = (c.getContext('webgl2') ?? c.getContext('webgl')) as WebGLRenderingContext | WebGL2RenderingContext | null
    if (!gl) { webglState = 'none'; return false }
    let renderer = ''
    try {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info')
      renderer = String((dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) ?? '')
    } catch { /* sem o nome da placa: vale como placa de verdade */ }
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    webglState = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer) ? 'none' : 'ok'
  } catch { webglState = 'none' }
  return webglState === 'ok'
}

/** O WebGL falhou de verdade neste aparelho (não deu para criar o palco): os próximos palcos já nascem desenhados em 2D. */
export function markWebglBroken(): void {
  webglState = 'none'
}

/** Dá para usar o palco 3D (WebGL)? Sem ele, os painéis usam o palco desenhado em 2D (`new DiceStage(host, style, { flat: true })`). */
export function diceStageSupported(): boolean {
  return diceMotionAllowed() && webglAvailable()
}

export class DiceStage {
  readonly style: ThrowStyle
  private host: HTMLElement
  /** O desenho em 3D de verdade (WebGL) ou, sem ele, o desenho em 2D (flatPainter.ts). Um dos dois existe. */
  private renderer: THREE.WebGLRenderer | null = null
  private flat: FlatPainter | null = null
  private canvas: HTMLCanvasElement
  private scene = new THREE.Scene()
  private camera: THREE.PerspectiveCamera
  private throws: Throw[] = []
  private raf = 0
  private resizeObs: ResizeObserver
  private disposed = false
  /** Muda a cada `clear`: um lançamento cuja física ainda estava sendo calculada quando a mesa foi limpa não entra mais. */
  private generation = 0
  /** O navegador tirou o contexto WebGL deste palco: ele não serve mais (o palco guardado não é reaproveitado). */
  private contextLost = false
  /** Avisa quando o navegador tira o contexto WebGL deste palco (quem usa troca por um palco novo, ver useDiceStage). */
  onContextLost: (() => void) | null = null
  private idleMesh: THREE.Object3D | null = null
  private idleRay = new THREE.Raycaster()

  /** `flat`: desenha em 2D, sem WebGL (para os aparelhos em que o navegador não dá WebGL). */
  constructor(host: HTMLElement, style: ThrowStyle, opts: { flat?: boolean } = {}) {
    this.host = host
    this.style = style
    if (opts.flat) {
      this.flat = new FlatPainter()
      this.canvas = this.flat.canvas
    } else {
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
      this.renderer = renderer
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, LITE_DICE ? 1.5 : 2))
      renderer.outputColorSpace = THREE.SRGBColorSpace
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.05
      // sombra em tempo real: só no modo completo (no celular algumas GPUs pintavam tudo de preto)
      renderer.shadowMap.enabled = !LITE_DICE
      renderer.shadowMap.type = THREE.PCFSoftShadowMap
      renderer.setClearColor(0x000000, 0)
      this.canvas = renderer.domElement
    }
    const el = this.canvas
    el.style.position = 'absolute'
    el.style.inset = '0'
    el.style.width = '100%'
    el.style.height = '100%'
    el.style.pointerEvents = 'none'
    host.appendChild(el)

    this.camera = new THREE.PerspectiveCamera(style === 'tray' ? 32 : 30, 1, 0.1, 200)
    if (style === 'stage') this.camera.position.set(0, 8.4, 2.1)
    else if (style === 'wide') this.camera.position.set(0, BASE_CAMERA.y, BASE_CAMERA.z)
    else this.camera.position.set(0, 16.5, 3.4)
    this.camera.lookAt(0, 0, 0)

    this.resizeObs = new ResizeObserver(() => this.resize())
    this.resizeObs.observe(host)
    if (this.renderer) this.setupLights(this.renderer, style)
    this.resize()
  }

  /** É o palco desenhado em 2D (sem WebGL)? */
  get isFlat(): boolean { return this.flat !== null }

  /** Luzes, sombra, chão e o reflexo do ambiente do palco 3D. */
  private setupLights(renderer: THREE.WebGLRenderer, style: ThrowStyle): void {
    const el = renderer.domElement
    // contexto perdido (o navegador tira de quem passa do limite): some, em vez de ficar um retângulo em branco por cima da tela
    el.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.contextLost = true; el.style.visibility = 'hidden'; if (!this.disposed) this.onContextLost?.() })
    el.addEventListener('webglcontextrestored', () => { this.contextLost = false; el.style.visibility = ''; this.render() })

    const pmrem = new THREE.PMREMGenerator(renderer)
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    this.scene.environmentIntensity = 0.35
    pmrem.dispose()

    this.scene.add(new THREE.HemisphereLight(0xfff1dc, 0x1c1424, 0.55))
    const key = new THREE.DirectionalLight(0xfff4e6, 2.4)
    key.position.set(6, 16, 9)
    key.castShadow = true
    key.shadow.mapSize.set(style === 'stage' ? 1024 : 2048, style === 'stage' ? 1024 : 2048)
    const sc = key.shadow.camera
    const reach = style === 'wide' ? 30 : 16
    sc.left = -reach; sc.right = reach; sc.top = reach; sc.bottom = -reach; sc.near = 1; sc.far = style === 'wide' ? 90 : 50
    key.shadow.bias = -0.0004
    key.shadow.radius = 4
    this.scene.add(key)
    const rim = new THREE.PointLight(0xd9363e, 18, 30, 2)
    rim.position.set(-7, 4, -5)
    this.scene.add(rim)

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.42 }))
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    this.scene.add(floor)
  }

  private resize(): void {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight)
    if (this.renderer) this.renderer.setSize(w, h, false)
    else this.flat?.setSize(w, h)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.render()
  }

  /**
   * A caixa da tela em que os dados precisam aparecer inteiros: o palco todo, menos o que o título e o total
   * cobrem (o elemento diz quantos px em `data-insets="cima,baixo"`) e um respiro: 10 px em cima e embaixo e
   * 6% de cada lado, ou o que o elemento pedir em `data-margin` (px) e `data-xbox` (0 a 1, a parte da largura usada).
   * Com `data-margin="2" data-xbox="0.99" data-fit="0.4"` as paredes da rolagem ficam praticamente nas bordas do palco
   * (`data-fit`, de 0 a 1: quanto da altura do dado conta para ele caber inteiro; ver ScreenBox).
   */
  private screenBox(): ScreenBox {
    const h = Math.max(1, this.host.clientHeight)
    const [top, bottom] = (this.host.dataset.insets ?? '0,0').split(',').map((n) => Number(n) || 0)
    const margin = Number(this.host.dataset.margin ?? 10)
    const x = Math.min(1, Math.max(0.5, Number(this.host.dataset.xbox ?? 0.94) || 0.94))
    const m = Number.isFinite(margin) ? Math.max(0, margin) : 10
    const fit = Number(this.host.dataset.fit ?? 1)
    return { x, top: 1 - (2 * (top + m)) / h, bottom: -1 + (2 * (bottom + m)) / h, fit: Number.isFinite(fit) ? Math.min(1, Math.max(0, fit)) : 1 }
  }

  /** Palco largo: a câmera se afasta conforme a quantidade de dados (ver camera.ts) e devolve a mesa visível. */
  private fitCamera(count: number): { halfW: number; halfD: number; dz: number } {
    const fit = fitCamera(this.camera, count, this.screenBox())
    this.render()
    return fit.arena
  }

  /** O retângulo do chão que a câmera vê, menos uma margem: ali os dados podem parar. */
  private arena(): { halfW: number; halfD: number } {
    return floorArena(this.camera, this.style === 'tray' ? 1.45 : 1.7)
  }

  private render(): void {
    if (this.disposed) return
    if (this.renderer) { if (!this.contextLost) this.renderer.render(this.scene, this.camera) }
    else this.flat?.render(this.scene.children, this.camera)
  }

  // ── Os dados, no 3D ou no 2D ──────────────────────────

  /** Um dado pronto para a mesa: a malha 3D ou, no palco 2D, só o objeto com o que o pintor precisa. */
  private makeDie(kind: DieKind, skin: DiceSkin, show?: { face: number; label: number }): THREE.Object3D {
    if (!this.flat) {
      const mesh = makeDieMesh(kind, skin, show)
      mesh.castShadow = true
      return mesh
    }
    const obj = new THREE.Object3D()
    const labels = kind === 'd100' && show ? ballCells(show.face, show.label).labels : [...polyhedron(kind).labels]
    const data: FlatDieData = { kind, skin, labels, opacity: 1 }
    obj.userData.flat = data
    if (kind === 'd100') obj.userData.faceLabels = labels
    return obj
  }

  private disposeDie(obj: THREE.Object3D): void {
    if (obj instanceof THREE.Mesh) disposeDieMesh(obj)
  }

  private glow(obj: THREE.Object3D, t: number, rest = 0): void {
    if (obj instanceof THREE.Mesh) animateDieGlow(obj, t, rest)
  }

  /** O descartado (ex.: o d20 que perdeu na vantagem) começa a apagar. */
  private startDim(obj: THREE.Object3D): void {
    if (obj instanceof THREE.Mesh) {
      const m = obj.material as THREE.MeshPhysicalMaterial; m.transparent = true; m.depthWrite = false; m.needsUpdate = true
      // o brinquedo da resina (materiais divididos entre os dados) não apaga junto: sai de cena
      for (const c of obj.children) c.visible = false
    }
  }

  private setOpacity(obj: THREE.Object3D, opacity: number): void {
    if (obj instanceof THREE.Mesh) (obj.material as THREE.MeshPhysicalMaterial).opacity = opacity
    else if (obj.userData.flat) (obj.userData.flat as FlatDieData).opacity = opacity
  }

  /**
   * Antes de o relógio do lançamento começar: compila os sombreadores e manda as texturas dos dados novos para a placa de vídeo.
   * Sem isso, o primeiro quadro (de um conjunto que esta tela ainda não tinha desenhado) travava a página e o dado "pulava" o começo.
   */
  private async warmGpu(objs: readonly THREE.Object3D[]): Promise<void> {
    const r = this.renderer
    if (!r || this.contextLost) return
    try {
      for (const o of objs) {
        if (!(o instanceof THREE.Mesh)) continue
        const m = o.material as THREE.MeshPhysicalMaterial
        for (const t of [m.map, m.emissiveMap, m.roughnessMap, m.bumpMap, m.alphaMap]) if (t) r.initTexture(t)
      }
      await Promise.race([r.compileAsync(this.scene, this.camera), new Promise((ok) => setTimeout(ok, 1200))])
    } catch { /* desenha mesmo assim */ }
  }

  /** Os dados que estão na mesa agora (de todos os lançamentos). */
  private get live(): LiveDie[] { return this.throws.flatMap((t) => t.dice) }

  /** Quantos lançamentos cabem lado a lado no chão que a câmera vê (1 a 3). */
  laneCount(): number {
    return Math.max(1, Math.min(3, Math.floor((this.arena().halfW * 2) / 5.5)))
  }

  /** Tira os dados da mesa (e o dado parado do palco). */
  clear(): void {
    cancelAnimationFrame(this.raf)
    this.raf = 0
    this.generation++
    // quem esperava esses lançamentos terminarem não fica esperando para sempre (ex.: a marca de "rolando" do painel)
    for (const t of this.throws) { this.dropDice(t); t.resolve() }
    this.throws = []
    if (this.idleMesh) { this.scene.remove(this.idleMesh); this.disposeDie(this.idleMesh); this.idleMesh = null }
    this.render()
  }

  private dropDice(t: Throw): void {
    for (const d of t.dice) { this.scene.remove(d.mesh); this.disposeDie(d.mesh) }
  }

  /** Antes de rolar: um dado flutuando no meio do palco, girando devagar ("clique para rolar"). */
  async idle(kind: DieKind, skin?: string): Promise<void> {
    await ensureDiceFont()
    this.clear()
    if (this.disposed) return
    if (this.style === 'wide') placeCamera(this.camera, 1)
    const mesh = this.makeDie(kind, getSkin(skin))
    mesh.scale.setScalar(this.style === 'wide' ? 0.78 : 1.15)
    this.idleMesh = mesh
    this.scene.add(mesh)
    const start = performance.now()
    const home = new THREE.Vector3(0, IDLE_HEIGHT, 0)
    const tick = () => {
      if (this.disposed || this.idleMesh !== mesh) return
      const t = (performance.now() - start) / 1000
      this.glow(mesh, t)
      if (this.style === 'wide') this.idleHome(home)
      mesh.position.set(home.x, home.y + Math.sin(t * 1.6) * 0.18, home.z)
      mesh.rotation.set(0.5 + Math.sin(t * 0.7) * 0.25, t * 0.6, 0.3 + Math.cos(t * 0.5) * 0.2)
      this.render()
      this.raf = requestAnimationFrame(tick)
    }
    this.raf = requestAnimationFrame(tick)
  }

  /**
   * Onde o dado parado do palco largo flutua: no meio da caixa livre da tela (entre o título e o total), e
   * não em cima do meio do chão, que com a câmera inclinada aparece mais para cima. Recalculado a cada
   * quadro, então acompanha o palco quando ele muda de tamanho.
   */
  private idleHome(out: THREE.Vector3): void {
    const box = this.screenBox()
    this.idleRay.setFromCamera(new THREE.Vector2(0, (box.top + box.bottom) / 2), this.camera)
    if (!this.idleRay.ray.intersectPlane(IDLE_PLANE, out)) out.set(0, IDLE_HEIGHT, 0)
  }

  /** Joga os dados (tirando os que estavam na mesa) e resolve quando todos param e os descartados apagam. */
  async roll(dice: readonly StageDie[], opts: RollOptions = {}): Promise<void> {
    // uma rolagem nova vence a que ainda estava calculando a física; a mesa só é limpa quando a nova está pronta para sair
    this.generation++
    const handle = await this.addThrow(dice, opts, true)
    await handle.done
  }

  /**
   * Joga os dados SEM tirar os que já estão na mesa: vários lançamentos
   * rolam juntos, cada um na sua faixa (`opts.lane`), e cada um pode sair da
   * mesa sozinho (`remove`).
   */
  async addThrow(dice: readonly StageDie[], opts: RollOptions = {}, replace = false): Promise<ThrowHandle> {
    const none: ThrowHandle = { done: Promise.resolve(), remove: () => {} }
    const gen = this.generation
    await ensureDiceFont()
    if (this.disposed || dice.length === 0 || gen !== this.generation) return none
    const table = this.style === 'wide' ? this.fitCamera(dice.length) : null
    const arena = table ? { halfW: table.halfW, halfD: table.halfD } : this.arena()
    const dz = table?.dz ?? 0
    let dx = 0
    if (opts.lane && opts.lane.count > 1) {
      const w = arena.halfW / opts.lane.count
      dx = -arena.halfW + (2 * opts.lane.index + 1) * w
      arena.halfW = w
    }
    const seed = opts.seed ?? Math.floor(Math.random() * 2 ** 31)
    // a física roda fora da página (simulateAsync.ts); enquanto isso o dado parado continua na mesa
    const sim: SimResult = await simulateThrowAsync(dice.map((d) => d.kind), { arena, style: this.style, seed })
    if (this.disposed || gen !== this.generation) return none
    if (replace || this.idleMesh) this.clear()
    const myGen = this.generation

    const live: LiveDie[] = dice.map((d, i) => {
      const p = polyhedron(d.kind)
      // a face lida é a que fica de frente para a câmera (no d4, o vértice de cima)
      const fr = sim.frames[i], o = (sim.steps - 1) * 7
      const toCam: V3 = [this.camera.position.x - (fr[o] + dx), this.camera.position.y - fr[o + 1], this.camera.position.z - (fr[o + 2] + dz)]
      const body = new THREE.Quaternion(fr[o + 3], fr[o + 4], fr[o + 5], fr[o + 6])
      const up = p.readsVertex ? sim.up[i] : upIndex(p, [body.x, body.y, body.z, body.w], toCam)
      const label = labelForValue(d.kind, d.value)
      // bolão: não há simetria que troque os números; a face de frente é que passa a mostrar o número sorteado
      const ball = d.kind === 'd100'
      // entre as simetrias possíveis, a que deixa o número mais em pé na tela (topo da tela = −z)
      let fix = new THREE.Quaternion(), best = -Infinity
      for (const m of ball ? [] : alignments(p, up, label)) {
        const q = new THREE.Quaternion(...quatFromM3(m))
        const face = p.readsVertex ? -1 : p.labels.indexOf(label)
        const score = face < 0 ? 0 : -new THREE.Vector3(...numberUp(p, face)).applyQuaternion(q).applyQuaternion(body).z
        if (score > best) { best = score; fix = q }
      }
      // no palco (um dado só), gira tudo em torno do eixo vertical para o número ficar reto
      const yaw = new THREE.Quaternion()
      if (this.style !== 'tray' && !p.readsVertex) {
        const dir = new THREE.Vector3(...numberUp(p, ball ? up : p.labels.indexOf(label))).applyQuaternion(fix).applyQuaternion(body)
        yaw.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(dir.x, -dir.z))
      }
      const skin = getSkin(d.skin ?? opts.skin)
      const mesh = this.makeDie(d.kind, skin, ball ? { face: up, label } : undefined)
      mesh.userData.kind = d.kind
      mesh.scale.setScalar(0)   // fica fora de vista até sair (o compileAsync só olha o que está visível)
      this.scene.add(mesh)
      return { mesh, frames: sim.frames[i], fix, yaw, dim: !!d.dim, voice: skin.sound }
    })
    await this.warmGpu(live.map((d) => d.mesh))
    if (this.disposed || myGen !== this.generation) {
      // a mesa foi limpa enquanto isso: estes dados não chegaram a entrar
      for (const d of live) { this.scene.remove(d.mesh); this.disposeDie(d.mesh) }
      return none
    }

    let resolve: () => void = () => {}
    const done = new Promise<void>((r) => { resolve = r })
    // a duração é igual em todas as telas (depende só de quantos dados são), e o início pode vir cortado: sempre sobra um pedaço visível
    const plan = planThrow(sim.steps, STEP_HZ, dice.length, opts)
    const { speed, startAt } = plan
    const started = performance.now()
    const th: Throw = {
      minEnd: plan.endAtMs === 0 ? 0 : started + plan.endAtMs,
      dice: live, sim, start: started - startAt * 1000, speed, sound: opts.sound !== false,
      sounds: [...sim.impacts].sort((x, y) => x.step - y.step), nextSound: 0, dx, dz, phase: 'run', settleStart: 0, resolve,
    }
    // o que já "aconteceu" no pedaço cortado não toca de uma vez
    const cutStep = startAt * STEP_HZ * speed
    while (th.nextSound < th.sounds.length && th.sounds[th.nextSound].step <= cutStep) th.nextSound++
    // as gravações dos materiais destes dados carregam enquanto eles caem (cada banco só baixa uma vez)
    if (th.sound) for (const v of new Set(live.map((d) => d.voice))) void prepareDiceSound(v)
    this.throws.push(th)
    if (!this.raf) this.raf = requestAnimationFrame(this.loop)
    return { done, remove: () => this.removeThrow(th) }
  }

  private removeThrow(t: Throw): void {
    const i = this.throws.indexOf(t)
    if (i < 0) return
    this.dropDice(t)
    this.throws.splice(i, 1)
    this.render()
  }

  private q0 = new THREE.Quaternion()
  private q1 = new THREE.Quaternion()

  /** Um quadro: cada lançamento em andamento toca a gravação (ou dá o pulinho final), e a cena é desenhada uma vez. */
  private loop = (): void => {
    this.raf = 0
    if (this.disposed) { for (const t of this.throws) t.resolve(); return }
    const now = performance.now()
    let running = false
    for (const t of this.throws) {
      if (t.phase === 'run') this.stepRun(t, now)
      if (t.phase === 'settle') this.stepSettle(t, now)
      if (t.phase !== 'rest') running = true
    }
    this.render()
    if (running) this.raf = requestAnimationFrame(this.loop)
  }

  private stepRun(th: Throw, now: number): void {
    const sim = th.sim
    const t = ((now - th.start) / 1000) * STEP_HZ * th.speed
    const i0 = Math.min(Math.floor(t), sim.steps - 1)
    const i1 = Math.min(i0 + 1, sim.steps - 1)
    const f = Math.min(1, t - i0)
    for (const d of th.dice) {
      const a = i0 * 7, b = i1 * 7, fr = d.frames
      d.mesh.position.set(th.dx + fr[a] + (fr[b] - fr[a]) * f, fr[a + 1] + (fr[b + 1] - fr[a + 1]) * f, th.dz + fr[a + 2] + (fr[b + 2] - fr[a + 2]) * f)
      this.q0.set(fr[a + 3], fr[a + 4], fr[a + 5], fr[a + 6])
      this.q1.set(fr[b + 3], fr[b + 4], fr[b + 5], fr[b + 6])
      d.mesh.quaternion.slerpQuaternions(this.q0, this.q1, f).premultiply(d.yaw).multiply(d.fix)
      // entrada: cresce nos primeiros quadros, como se viesse da mão
      d.mesh.scale.setScalar(Math.min(1, 0.55 + t / 10))
      this.glow(d.mesh, now / 1000)
    }
    if (th.sound) {
      while (th.nextSound < th.sounds.length && th.sounds[th.nextSound].step <= t) {
        const hit = th.sounds[th.nextSound]
        playDiceHit(hit.strength, hit.withDie, th.dice[hit.die]?.voice)
        th.nextSound++
      }
    }
    if (i0 >= sim.steps - 1 && now >= th.minEnd) {
      // fim do lançamento: os descartados (ex.: o d20 que perdeu na vantagem) ficam translúcidos
      th.phase = 'settle'
      th.settleStart = now
      for (const d of th.dice) if (d.dim) this.startDim(d.mesh)
    }
  }

  /** Fim do lançamento: os que valem dão um pulinho e os descartados apagam. */
  private stepSettle(th: Throw, now: number): void {
    const k = Math.min(1, (now - th.settleStart) / 360)
    for (const d of th.dice) {
      if (d.dim) this.setOpacity(d.mesh, 1 - 0.7 * k)
      else d.mesh.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.1)
      // parado, o dado fica com a luz cheia (a cena para de ser desenhada: não pode congelar num clarão nem no escuro)
      this.glow(d.mesh, now / 1000, k)
    }
    if (k >= 1) { th.phase = 'rest'; th.resolve() }
  }

  /** O número que cada dado mostra agora, lido pela face de frente para a câmera (para conferir). */
  readFaces(): string[] {
    return this.live.map((d) => {
      const kind = d.mesh.userData.kind as DieKind
      const p = polyhedron(kind)
      const q = d.mesh.quaternion
      const toCam: V3 = [this.camera.position.x - d.mesh.position.x, this.camera.position.y - d.mesh.position.y, this.camera.position.z - d.mesh.position.z]
      const i = upIndex(p, p.readsVertex ? [q.x, q.y, q.z, q.w] : [q.x, q.y, q.z, q.w], p.readsVertex ? [0, 1, 0] : toCam)
      const labels = (d.mesh.userData.faceLabels as number[] | undefined) ?? p.labels
      return labelText(kind, labels[i])
    })
  }

  /** Posição na tela (em px, relativa ao elemento) de cada dado, para efeitos por cima. */
  screenPositions(): { x: number; y: number; r: number }[] {
    const w = this.host.clientWidth, h = this.host.clientHeight
    return this.live.map((d) => {
      const p = d.mesh.position.clone().project(this.camera)
      const edge = d.mesh.position.clone().add(new THREE.Vector3(DIE_RADIUS[d.mesh.userData.kind as DieKind] ?? 1, 0, 0)).project(this.camera)
      return { x: (p.x + 1) / 2 * w, y: (1 - p.y) / 2 * h, r: Math.abs(edge.x - p.x) / 2 * w }
    })
  }

  /** Serve para reaproveitar? (não foi destruído nem perdeu o contexto) */
  get usable(): boolean { return !this.disposed && !this.contextLost }

  /**
   * Tira o palco da tela SEM destruí-lo: apaga os dados, para de desenhar e solta o elemento. Montar um palco novo (renderizador,
   * mapa de ambiente, sombras) trava a página por uns 150 ms, e com vários jogadores rolando juntos isso se repetia a cada rolagem;
   * o palco guardado volta com `attach` (ver stagePool.ts).
   */
  park(): void {
    if (this.disposed) return
    for (const t of this.throws) t.resolve()
    this.clear()
    this.resizeObs.disconnect()
    this.canvas.remove()
  }

  /** Põe um palco guardado (`park`) de volta numa tela. */
  attach(host: HTMLElement): void {
    if (this.disposed) return
    this.host = host
    host.appendChild(this.canvas)
    this.resizeObs.observe(host)
    this.resize()
  }

  dispose(): void {
    this.disposed = true
    this.generation++
    cancelAnimationFrame(this.raf)
    this.resizeObs.disconnect()
    for (const t of this.throws) { this.dropDice(t); t.resolve() }
    this.throws = []
    this.onContextLost = null
    this.canvas.remove()
    if (!this.renderer) return
    this.renderer.dispose()
    // devolve o contexto WebGL já: só soltar o palco o deixava vivo até o navegador limpar a memória, e os contextos esquecidos
    // se somavam até o navegador derrubar os que estavam na tela
    try { this.renderer.forceContextLoss() } catch { /* já perdido */ }
  }
}
