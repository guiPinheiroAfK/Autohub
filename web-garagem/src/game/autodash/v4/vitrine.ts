// AutoDash V4 — vitrine da garagem (estudo 02, passo 3): o carro da receita girando num
// palco simples. Usa o mesmo `montarCarro` do jogo, então o que se vê aqui é o que vai à
// pista. Carregada só quando a garagem abre (import() na página): o lobby segue sem Three.
import {
  CircleGeometry, Color, DirectionalLight, Group, HemisphereLight, type InstancedMesh, type Material, Mesh, MeshLambertMaterial,
  type MeshBasicMaterial, type Object3D, PerspectiveCamera, Scene, WebGLRenderer,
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
  private readonly canvas: HTMLCanvasElement
  private readonly def: CarroDef

  constructor(canvas: HTMLCanvasElement, def: CarroDef, visual: VisualCarro) {
    this.canvas = canvas
    this.def = def
    this.renderer = new WebGLRenderer({ canvas, antialias: true })
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2))
    this.cena.background = new Color(0x15161a)
    this.cena.add(new HemisphereLight(0xdfe8ff, 0x30302c, 1.4))
    const sol = new DirectionalLight(0xffffff, 2.2); sol.position.set(4, 6, 3); this.cena.add(sol)
    const chao = new Mesh(new CircleGeometry(3.6, 48), new MeshLambertMaterial({ color: 0x2b2d33 }))
    chao.rotation.x = -Math.PI / 2
    this.cena.add(chao, this.palco)
    this.camera.position.set(0, 1.7, 7.4)
    this.camera.lookAt(0, 0.55, 0)
    this.mostrar(visual)
    this.tamanho()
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

  /** Remonta o carro com a receita nova e solta o anterior (não acumula memória). */
  mostrar(visual: VisualCarro) {
    if (this.carro) { this.palco.remove(this.carro); soltar(this.carro) }
    const g = montarCarro(this.def, visual, "jogador")
    g.rotation.y = Math.PI / 2 // o carro aponta em +x; a vitrine começa de três-quartos
    posarRodas(g, 0.25, 0)
    this.carro = g
    this.palco.add(g)
  }

  tamanho() {
    const r = this.canvas.getBoundingClientRect()
    const w = Math.max(160, Math.round(r.width)), h = Math.max(120, Math.round(r.height))
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  /** Só para medir: a memória do renderer (geometrias, texturas) e as chamadas do último quadro. */
  get info() { return { ...this.renderer.info.memory, chamadas: this.renderer.info.render.calls } }

  destruir() {
    cancelAnimationFrame(this.raf)
    this.raf = -1
    soltar(this.cena)
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
