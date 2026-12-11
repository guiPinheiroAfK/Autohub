// AutoDash V4 — vitrine da garagem (estudo 02, passo 3): o carro da receita girando num
// palco simples. Usa o mesmo `montarCarro` do jogo, então o que se vê aqui é o que vai à
// pista. Carregada só quando a garagem abre (import() na página): o lobby segue sem Three.
import {
  CircleGeometry, Color, DirectionalLight, Fog, Group, HemisphereLight, type InstancedMesh, type Material, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, type Object3D, PerspectiveCamera, RingGeometry, Scene, SpotLight, WebGLRenderer,
} from "three"
import type { CarroDef } from "./carro"
import { montarCarro, posarRodas } from "./modelo"
import type { VisualCarro } from "./visual"

/** Solta geometria, material e textura de tudo o que está pendurado em `raiz`. */
function soltar(raiz: Object3D) {
  raiz.traverse((o) => {
    if ((o as InstancedMesh).isInstancedMesh) (o as InstancedMesh).dispose()
    const m = o as Mesh
    m.geometry?.dispose()
    const mat = m.material as Material | Material[] | undefined
    for (const x of Array.isArray(mat) ? mat : mat ? [mat] : []) { (x as MeshBasicMaterial).map?.dispose(); x.dispose() }
  })
}

export class Vitrine {
  private renderer: WebGLRenderer
  private cena = new Scene()
  private camera = new PerspectiveCamera(30, 4 / 3, 0.1, 100)
  private palco = new Group()
  private carro: Group | null = null
  private raf = 0
  private t0 = performance.now()
  /** Ângulo da volta (rad). Arrastar com o mouse gira; solto, volta a girar sozinho. */
  angulo = 0.6
  arrastando = false
  /** Quanto o carro vai para a direita do quadro (0 no meio; o lobby põe a ficha à esquerda). */
  desvio = 0
  private readonly canvas: HTMLCanvasElement
  private def: CarroDef
  private readonly observador: ResizeObserver | null

  constructor(canvas: HTMLCanvasElement, def: CarroDef, visual: VisualCarro, desvio = 0) {
    this.canvas = canvas
    this.desvio = desvio
    this.def = def
    this.renderer = new WebGLRenderer({ canvas, antialias: true })
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2))
    // o palco de exposição (11/12, lobby novo): chão escuro que some na névoa, um foco de cima
    // e o anel vermelho em volta do carro
    this.cena.background = new Color(0x0f1013)
    this.cena.fog = new Fog(0x0f1013, 9, 22)
    this.cena.add(new HemisphereLight(0xdfe8ff, 0x30302c, 1.1))
    const sol = new DirectionalLight(0xffffff, 1.8); sol.position.set(4, 6, 3); this.cena.add(sol)
    const foco = new SpotLight(0xfff2e0, 60, 16, 0.5, 0.6); foco.position.set(0, 8, 1.5); this.cena.add(foco)
    const chao = new Mesh(new CircleGeometry(30, 64), new MeshLambertMaterial({ color: 0x1d1f24 }))
    const disco = new Mesh(new CircleGeometry(3.4, 64), new MeshLambertMaterial({ color: 0x2b2d33 }))
    const anel = new Mesh(new RingGeometry(3.4, 3.48, 96), new MeshBasicMaterial({ color: 0xdc2626 }))
    for (const m of [chao, disco, anel]) m.rotation.x = -Math.PI / 2
    disco.position.y = 0.004; anel.position.y = 0.006
    this.cena.add(chao, disco, anel, this.palco)
    this.mostrar(visual)
    this.tamanho()
    this.observador = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => this.tamanho())
    this.observador?.observe(canvas)
    const quadro = (t: number) => {
      if (this.raf === -1) return
      const dt = Math.min(0.05, (t - this.t0) / 1000); this.t0 = t
      if (!this.arrastando) this.angulo += dt * 0.45
      this.palco.rotation.y = this.angulo
      this.renderer.render(this.cena, this.camera)
      this.raf = requestAnimationFrame(quadro)
    }
    this.raf = requestAnimationFrame(quadro)
  }

  /** Troca o carro sem trocar o renderer (o lobby troca de carro a toda hora). */
  trocar(def: CarroDef, visual: VisualCarro) {
    this.def = def
    this.mostrar(visual)
  }

  /** Remonta o carro com a receita nova e solta o anterior (não acumula memória). */
  mostrar(visual: VisualCarro) {
    if (this.carro) { this.palco.remove(this.carro); soltar(this.carro) }
    const g = montarCarro(this.def, visual, "jogador")
    g.rotation.y = Math.PI / 2 // o carro aponta em +x; a vitrine começa de três-quartos
    posarRodas(g, 0.25, 0)
    this.carro = g
    this.palco.add(g)
    this.enquadrar()
  }

  /** A câmera de três-quartos, mais longe para o carro comprido e para a tela estreita. */
  private enquadrar() {
    const L = this.def.comprimento, estreita = Math.max(1, 1.5 / this.camera.aspect)
    const d = (5.6 + L * 0.45) * estreita * (1 + this.desvio * 0.6)
    this.camera.position.set(0, 0.26 * d, d)
    this.camera.lookAt(0, 0.5, 0)
    // anda de lado olhando para a mesma direção: o carro desliza no quadro sem girar
    this.camera.translateX(-this.desvio * d * 0.2)
  }

  tamanho() {
    const r = this.canvas.getBoundingClientRect()
    const w = Math.max(160, Math.round(r.width)), h = Math.max(120, Math.round(r.height))
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.enquadrar()
  }

  /** Só para medir: a memória do renderer (geometrias, texturas) e as chamadas do último quadro. */
  get info() { return { ...this.renderer.info.memory, chamadas: this.renderer.info.render.calls } }

  destruir() {
    cancelAnimationFrame(this.raf)
    this.raf = -1
    this.observador?.disconnect()
    soltar(this.cena)
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
