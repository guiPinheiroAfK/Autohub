// AutoDash V4 — vitrine da garagem (estudo 02, passo 3): o carro da receita girando num
// palco simples. Usa o mesmo `montarCarro` do jogo, então o que se vê aqui é o que vai à
// pista. Carregada só quando a garagem abre (import() na página): o lobby segue sem Three.
import {
  BoxGeometry, CircleGeometry, Color, CylinderGeometry, DirectionalLight, Fog, Group, HemisphereLight, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, PerspectiveCamera, RingGeometry, Scene, SpotLight, WebGLRenderer,
} from "three"
import type { CarroDef } from "./carro"
import { montarCarro, posarRodas } from "./modelo"
import { montarPiloto } from "./podio"
import { soltar } from "./soltar"
import { type VisualPiloto, coresDoPiloto, lerPiloto } from "./traje"
import { mostrarPiloto, vestirPiloto } from "./piloto3d"
import { type VisualCarro, coresDe } from "./visual"

/** Px em volta do carro cobertos por outra coisa (os painéis do lobby): ele fica no meio do que sobra. */
export interface Margens { esquerda: number; direita: number; topo: number; base: number }
export const SEM_MARGENS: Margens = { esquerda: 0, direita: 0, topo: 0, base: 0 }

const FUNDO = 0x0b0c0f, VERMELHO = 0xdc2626
/** A entrada do carro novo: chega de perto e assenta (s). */
const ENTRADA = 0.55

/** A oficina em volta do palco: parede, colunas com luz, lâmpadas do teto, pneus e armários. */
function oficina(): Group {
  const g = new Group()
  const caixa = (x: number, y: number, z: number, l: number, a: number, p: number, cor: number, luz = false) => {
    const m = new Mesh(new BoxGeometry(l, a, p), luz ? new MeshBasicMaterial({ color: cor, fog: false }) : new MeshLambertMaterial({ color: cor }))
    m.position.set(x, y, z); g.add(m)
  }
  caixa(0, 3, -9.2, 44, 6, 0.3, 0x24272e)
  caixa(0, 1.05, -9, 44, 0.07, 0.1, VERMELHO, true)
  for (let k = -3; k <= 3; k++) {
    caixa(k * 5.2, 3, -8.9, 0.5, 6, 0.4, 0x15171c)
    caixa(k * 5.2 + 0.32, 2.7, -8.75, 0.06, 3, 0.06, 0xf1f5ff, true)
  }
  // lâmpadas compridas no teto: aparecem mesmo é no reflexo do chão
  for (const x of [-3.2, 0, 3.2]) caixa(x, 5.6, -3.4, 0.22, 0.08, 5.5, 0xffffff, true)
  // armário de ferramentas e bancada
  caixa(-8, 0.75, -7.9, 2.6, 1.5, 0.9, 0x991b1b)
  for (let k = 0; k < 4; k++) caixa(-8, 0.35 + k * 0.32, -7.43, 2.4, 0.03, 0.02, 0x0f1013)
  caixa(8, 0.5, -7.9, 3, 1, 0.9, 0x2b2f37); caixa(8, 1.02, -7.9, 3.2, 0.06, 1, 0x6b7280)
  const borracha = new MeshLambertMaterial({ color: 0x17181b }), pneu = new CylinderGeometry(0.36, 0.36, 0.24, 20)
  for (const [x, z, n] of [[-5.6, -7.8, 4], [-4.85, -7.9, 3], [5.4, -7.9, 4], [10.4, -7.6, 2]]) for (let k = 0; k < n; k++) {
    const m = new Mesh(pneu, borracha); m.position.set(x, 0.13 + k * 0.25, z); g.add(m)
  }
  return g
}

/** Quadros por segundo da vitrine parada (girando sozinha). */
export const VITRINE_QPS = 30
/** O zoom da garagem (estudo 19): o quanto a câmera chega perto (fração da distância de sempre) e o quanto se afasta. */
export const ZOOM = { perto: 0.55, longe: 1.6 }
/** As luzes da oficina com a garagem de noite (estudo 19: ver o neon aceso), em fração da de sempre. */
const NOITE = { luz: 0.16, contra: 0.5 }

export class Vitrine {
  private renderer: WebGLRenderer
  private cena = new Scene()
  private camera = new PerspectiveCamera(30, 4 / 3, 0.1, 100)
  /** Tudo o que o chão reflete (a oficina e o carro); vira de cabeça para baixo na passada do reflexo. */
  private mundo = new Group()
  private palco = new Group()
  private chao = new Group()
  private fundo = new Color(FUNDO)
  private carro: Group | null = null
  /** O piloto em pé ao lado da porta (só na Garagem, que passa o traje): null sem ele. */
  private piloto: Group | null = null
  private traje: VisualPiloto | null = null
  private visual: VisualCarro
  private raf = 0
  private t0 = performance.now()
  private entrou = 0
  private aVista = true
  /**
   * Algo mudou desde o último desenho (carro, piloto, enquadramento, voltou à vista). Sem isso e
   * com o palco no mesmo giro (movimento reduzido, ou o dedo parado no arrasto), o quadro não
   * desenha: a tela guarda a imagem anterior.
   */
  private sujo = true
  /** O giro e o recuo do palco no último desenho. */
  private desenhado = { giro: NaN, z: NaN }
  /** Ângulo da volta (rad). Arrastar com o mouse gira; solto, volta a girar sozinho. */
  angulo = 0.6
  arrastando = false
  /** A distância da câmera em fração da de sempre (pinça, roda do mouse e botões da garagem). */
  private zoom = 1
  /** As luzes da oficina e a força de cada uma (a noite apaga e volta a elas). */
  private luzes: { luz: { intensity: number }; forca: number; contra: boolean }[] = []
  private readonly canvas: HTMLCanvasElement
  private def: CarroDef
  private margens: Margens
  private readonly parado = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches
  private readonly observador: ResizeObserver | null
  private readonly vigia: IntersectionObserver | null

  constructor(canvas: HTMLCanvasElement, def: CarroDef, visual: VisualCarro, margens: Margens = SEM_MARGENS) {
    this.canvas = canvas
    this.margens = margens
    this.def = def
    this.visual = visual
    this.renderer = new WebGLRenderer({ canvas, antialias: true })
    this.renderer.autoClear = false
    // 1,5 já fica nítido com o antialias (no celular e no computador), e são duas passadas por quadro
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5))
    this.cena.fog = new Fog(FUNDO, 9, 22)
    const ceu = new HemisphereLight(0xdfe8ff, 0x3a3836, 1.5); this.cena.add(ceu)
    const sol = new DirectionalLight(0xffffff, 2.3); sol.position.set(4, 6, 3); this.cena.add(sol)
    const contra = new DirectionalLight(0xff6b5e, 0.7); contra.position.set(-5, 2.5, -6); this.cena.add(contra)
    const foco = new SpotLight(0xfff2e0, 60, 16, 0.5, 0.6); foco.position.set(0, 8, 1.5); this.cena.add(foco)
    this.luzes = [ceu, sol, contra, foco].map((luz) => ({ luz, forca: luz.intensity, contra: luz === contra }))
    // o chão polido: escuro e meio transparente por cima do reflexo
    const chao = new Mesh(new CircleGeometry(30, 64), new MeshLambertMaterial({ color: 0x1d1f24, transparent: true, opacity: 0.72 }))
    const disco = new Mesh(new CircleGeometry(3.4, 64), new MeshLambertMaterial({ color: 0x2b2d33, transparent: true, opacity: 0.5 }))
    const anel = new Mesh(new RingGeometry(3.4, 3.48, 96), new MeshBasicMaterial({ color: VERMELHO }))
    for (const m of [chao, disco, anel]) m.rotation.x = -Math.PI / 2
    disco.position.y = 0.004; anel.position.y = 0.006
    disco.renderOrder = 1
    this.chao.add(chao, disco, anel)
    this.mundo.add(oficina(), this.palco)
    this.cena.add(this.mundo, this.chao)
    this.mostrar(visual)
    this.entrou = -1
    this.tamanho()
    this.observador = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => this.tamanho())
    this.observador?.observe(canvas)
    this.vigia = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver((v) => { const antes = this.aVista; this.aVista = v[v.length - 1].isIntersecting; if (this.aVista && !antes) this.sujo = true })
    this.vigia?.observe(canvas)
    this.raf = requestAnimationFrame(this.quadro)
  }

  private quadro = (t: number) => {
    if (this.raf === -1) return
    this.raf = requestAnimationFrame(this.quadro)
    // parado no lobby, 30 quadros por segundo bastam para o carro girando (dono, 24/12: o lobby
    // parado gastava CPU e memória à toa); arrastando ou na entrada, todos os quadros
    if (!this.arrastando && this.entrou < 0 && t - this.t0 < 1000 / VITRINE_QPS - 2) return
    const dt = Math.min(0.05, (t - this.t0) / 1000); this.t0 = t
    if (!this.aVista) return // rolou para fora da tela (celular): não desenha
    if (!this.arrastando && !this.parado) this.angulo += dt * 0.3
    if (this.entrou >= 0) {
      this.entrou += dt
      const k = 1 - Math.min(1, this.entrou / ENTRADA), e = k * k * k
      this.palco.position.z = -e * 2.2
      this.palco.rotation.y = this.angulo - e * 1.3
      if (k === 0) this.entrou = -1
    } else this.palco.rotation.y = this.angulo
    // nada mudou (o giro, o recuo da entrada, o carro): a imagem de antes ainda vale
    if (!this.sujo && this.palco.rotation.y === this.desenhado.giro && this.palco.position.z === this.desenhado.z) return
    this.desenhar()
  }

  /** Duas passadas: a cena de cabeça para baixo (o reflexo) e, com o chão por cima, a de verdade. */
  private desenhar() {
    const r = this.renderer
    this.sujo = false; this.desenhado.giro = this.palco.rotation.y; this.desenhado.z = this.palco.position.z
    r.clear()
    this.cena.background = this.fundo
    this.mundo.scale.y = -1; this.chao.visible = false
    r.render(this.cena, this.camera)
    r.clearDepth()
    this.cena.background = null
    this.mundo.scale.y = 1; this.chao.visible = true
    r.render(this.cena, this.camera)
  }

  /** Troca o carro sem trocar o renderer (o lobby troca de carro a toda hora). */
  trocar(def: CarroDef, visual: VisualCarro) {
    if (def.comprimento !== this.def.comprimento || def.id !== this.def.id) this.entrou = this.parado ? -1 : 0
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
    this.visual = visual
    this.palco.add(g)
    this.sujo = true
    this.vestir(this.traje) // as cores do macacão de fábrica e do capacete vêm do carro
    this.enquadrar()
  }

  /**
   * O piloto em pé na frente do palco, sem o capacete (que ele segura):
   * dá para ver o macacão e a pele que se escolhe (dono, 15/12: "a garagem só mostra o carro").
   * null tira o piloto.
   */
  vestir(traje: VisualPiloto | null) {
    if (this.piloto) { this.mundo.remove(this.piloto); soltar(this.piloto); this.piloto = null }
    this.traje = traje
    this.sujo = true
    const c = coresDoPiloto(traje ?? lerPiloto(), coresDe(this.visual))
    if (this.carro) { vestirPiloto(this.carro, c); mostrarPiloto(this.carro, !traje) } // ao volante, menos quando está em pé ao lado
    if (!traje) return
    const p = montarPiloto(c.terno, c.capacete, "parado", { pele: c.pele, capaceteNaMao: true })
    // parado na frente do palco, à direita, olhando para a câmera: o carro gira atrás dele sem
    // encostar (as pontas do carro passam a ~2,5 m do meio)
    p.position.set(2.0, 0, 2.2)
    p.rotation.y = -0.45
    this.piloto = p
    this.mundo.add(p)
  }

  /** Chega perto (< 1) ou afasta (> 1) a câmera, em fração da distância de sempre; devolve o zoom que ficou. */
  aproximar(z: number): number {
    this.zoom = Math.min(ZOOM.longe, Math.max(ZOOM.perto, z))
    this.enquadrar()
    return this.zoom
  }

  /** A oficina de luz apagada (estudo 19): o neon e os faróis acesos aparecem, no carro e no chão. */
  noite(liga: boolean) {
    for (const l of this.luzes) l.luz.intensity = l.forca * (liga ? (l.contra ? NOITE.contra : NOITE.luz) : 1)
    this.sujo = true
  }

  /** Muda o que está coberto em volta do carro. */
  cobrir(m: Margens) { this.margens = m; this.enquadrar() }

  /** A câmera de três-quartos, mais longe para o carro comprido e para o vão estreito. */
  private enquadrar() {
    const { clientWidth: W, clientHeight: H } = this.canvas, m = this.margens
    this.sujo = true
    if (!W || !H) return
    const w = Math.max(W * 0.2, W - m.esquerda - m.direita), h = Math.max(H * 0.2, H - m.topo - m.base)
    const L = this.def.comprimento, estreita = Math.max(1, 1.5 / (w / h))
    const d = (5.6 + L * 0.45) * estreita * (H / h) * this.zoom
    this.camera.position.set(0, 0.22 * d + 0.3, d)
    this.camera.lookAt(0, 0.55, 0)
    // o quadro desliza até o carro cair no meio do vão, sem girar a câmera
    this.camera.setViewOffset(W, H, (m.direita - m.esquerda) / 2, (m.base - m.topo) / 2, W, H)
    const nevoa = this.cena.fog as Fog
    nevoa.near = d + 1; nevoa.far = d + 17
  }

  tamanho() {
    const r = this.canvas.getBoundingClientRect()
    const w = Math.max(160, Math.round(r.width)), h = Math.max(120, Math.round(r.height))
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.enquadrar()
    this.desenhar() // já: mudar o tamanho apaga a tela, e ela piscava até o quadro seguinte
  }

  /** Só para medir: a memória do renderer (geometrias, texturas) e as chamadas do último quadro. */
  get info() { return { ...this.renderer.info.memory, chamadas: this.renderer.info.render.calls } }

  destruir() {
    cancelAnimationFrame(this.raf)
    this.raf = -1
    this.observador?.disconnect()
    this.vigia?.disconnect()
    soltar(this.cena)
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
