// AutoDash V4 — o retrovisor (saiu do render3d.ts, 22/12): a cena de trás numa textura, num
// quadro preto no alto da tela, espelhada (o que está à esquerda fica à esquerda).
import { type Group, type InstancedMesh, Mesh, MeshBasicMaterial, type Object3D, OrthographicCamera, PerspectiveCamera, PlaneGeometry, SRGBColorSpace, Scene, Sphere, Vector2, type WebGLRenderer, WebGLRenderTarget } from "three"
import type { Carro } from "./carro"
import { miudosDoEspelho } from "./espelho3d"
import { PASSO, type Pista } from "./pista"

// `ms`: o espelho é redesenhado no máximo uma vez a cada 33 ms, 30 por segundo em qualquer fps (30/12,
// dono: "capar ele abaixo da frente, meio que só para saber o que está acontecendo"; era ~48); nos
// outros quadros fica a imagem anterior. É um terço das chamadas do quadro, e a imagem pequena lá no alto não pede mais;
// `longe`/`miudo`: na passada dele some o que tem raio < 25 m e está a mais de 300 m.
// Baixar o `far` para 300 m tirava mais chamadas, mas apagava os morros (16% dos
// pixels do espelho); assim muda 0,02% (estudos-v5/04-otimizacao.md, passo 2).
// 30/12 (dono: "notei que o retrovisor pesava muito"; o F4 no PC dele: 90 chamadas e 1,1 ms): o
// espelho não refaz a sombra do sol (a do quadro vale; a imagem não muda) e a chuva que cai não
// entra nele (dono: "o retrovisor podemos testar só esconder a chuva": ~100 → 99 chamadas). Depois
// ("pode tirar"): saem também o miúdo instanciado (torcida, tufos, pedras, postes: o mesmo do espelho
// da chuva, `miudosDoEspelho`), as partículas e os transparentes parados do cenário (alambrado,
// faixas, vidros), que naquele quadro de 512 px ninguém distingue: ~100 → 65. O alcance de 150 m
// para as peças pequenas não mudou nada (70).
export const RETROVISOR = { largura: 0.3, topo: 0.012, fov: 18, aspecto: 4, px: 512, alto: 1.15, borda: 3, cada: 1, ms: 33, longe: 300, miudo: 25 }

export class Retrovisor {
  private cam = new PerspectiveCamera(RETROVISOR.fov, RETROVISOR.aspecto, 0.3, 900)
  private alvo = new WebGLRenderTarget(RETROVISOR.px, RETROVISOR.px / RETROVISOR.aspecto)
  private cena = new Scene()
  private camQuadro = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private quadro = 0
  private desenhouEm = -Infinity
  private valido = false // a textura tem uma imagem recente (senão redesenha já)
  /** Peças paradas e pequenas do cenário (centro e raio no mundo), para o espelho pular as longe. */
  private miudos: { o: Object3D; x: number; y: number; z: number; r: number }[] = []
  /** O que nunca entra no espelho (a chuva que cai, o miúdo, os transparentes parados). */
  private semNele: readonly Object3D[]
  private escondidos: Object3D[] = []
  private tela = new Vector2()
  private renderer: WebGLRenderer
  private scene: Scene
  private pista: Pista

  /** `fora`: o que nunca some no espelho (o céu, a linha pintada); `semNele`: o que nunca entra (a chuva). */
  constructor(renderer: WebGLRenderer, scene: Scene, pista: Pista, fora: readonly Object3D[], semNele: readonly Object3D[] = []) {
    this.renderer = renderer; this.scene = scene; this.pista = pista; this.semNele = semNele
    // retrovisor: a imagem de trás num quadro preto, espelhada (o que está à esquerda fica à esquerda)
    this.alvo.texture.colorSpace = SRGBColorSpace
    this.alvo.texture.repeat.x = -1; this.alvo.texture.offset.x = 1
    const bordaRetro = new Mesh(new PlaneGeometry(2, 2), new MeshBasicMaterial({ color: 0x0b0b0c }))
    const espelho = new Mesh(new PlaneGeometry(2, 2), new MeshBasicMaterial({ map: this.alvo.texture })); espelho.position.z = -0.1
    bordaRetro.position.z = -0.5
    this.cena.add(bordaRetro, espelho)
    this.cena.userData.espelho = espelho
    this.acharMiudos(scene, fora)
  }

  /** A imagem guardada não vale mais (o espelho ficou escondido): redesenha já na volta. */
  invalidar() { this.valido = false }

  destruir() { this.alvo.dispose() }

  private acharMiudos(s: Scene, fora: readonly Object3D[]) {
    const esfera = new Sphere()
    s.updateMatrixWorld(true)
    const sai = new Set<Object3D>([...this.semNele, ...miudosDoEspelho(s).filter((o) => !fora.includes(o))])
    const carros = new Set<Object3D>()
    s.traverse((o) => { if (o.userData.raioRoda !== undefined) o.traverse((d) => { carros.add(d) }) })
    s.traverse((o) => {
      const m = o as Mesh
      if (m.isMesh && !carros.has(o) && !fora.includes(o) && [m.material].flat().some((x) => x.transparent)) sai.add(o)
    })
    this.semNele = [...sai]
    s.traverse((o) => {
      const m = o as Mesh
      if (this.semNele.includes(o)) return
      if (!m.isMesh || (o as InstancedMesh).isInstancedMesh || !o.frustumCulled || fora.includes(o)) return
      const g = m.geometry
      if (!g.boundingSphere) g.computeBoundingSphere()
      esfera.copy(g.boundingSphere!).applyMatrix4(o.matrixWorld)
      if (esfera.radius < RETROVISOR.miudo) this.miudos.push({ o, x: esfera.center.x, y: esfera.center.y, z: esfera.center.z, r: esfera.radius })
    })
  }

  /**
   * Desenha o espelho no alto da tela (sem o próprio carro, `carro`). `ocupado`: outra passada pesada
   * (o espelho da chuva) já desenhou a cena neste quadro; com uma imagem válida, espera o próximo.
   */
  /** ms no mínimo entre duas imagens (opcoes.ts `retroQps`: 0 é a cada quadro do jogo). */
  ms: number = RETROVISOR.ms
  desenhar(c: Carro, i: number, carro: Group, ocupado = false) {
    const R = RETROVISOR, r = this.renderer, p = this.pista
    // a cena de trás só a cada `cada` quadros; no outro o quadro mostra a imagem anterior
    const agora = performance.now()
    if (!this.valido || (++this.quadro >= R.cada && agora - this.desenhouEm >= this.ms && !ocupado)) {
      this.quadro = 0
      this.desenhouEm = agora
      this.valido = true
      const cp = Math.cos(c.psi), sp = Math.sin(c.psi), z0 = p.z[i]
      this.cam.position.set(c.x - cp * 0.3, z0 + R.alto, -(c.y - sp * 0.3))
      // mira 40 m atrás, na altura da pista de lá (na descida o espelho não olha para o céu)
      const j = (i - Math.round(40 / PASSO) + p.n * 4) % p.n
      this.cam.lookAt(c.x - cp * 40, p.z[j] + 0.8, -(c.y - sp * 40))
      const e = this.escondidos, cam = this.cam.position
      for (const m of this.miudos) {
        if (m.o.visible && Math.hypot(m.x - cam.x, m.y - cam.y, m.z - cam.z) - m.r > R.longe) { m.o.visible = false; e.push(m.o) }
      }
      for (const o of this.semNele) if (o.visible) { o.visible = false; e.push(o) }
      carro.visible = false
      const sombra = r.shadowMap.autoUpdate
      r.shadowMap.autoUpdate = false
      r.setRenderTarget(this.alvo)
      r.render(this.scene, this.cam)
      r.setRenderTarget(null)
      r.shadowMap.autoUpdate = sombra
      carro.visible = true
      for (const o of e) o.visible = true
      e.length = 0
    }
    // o quadro: centrado no alto, `largura` da tela, na proporção do espelho
    const tela = r.getSize(this.tela)
    const w = Math.round(tela.x * R.largura), h = Math.round(w / R.aspecto)
    const x = Math.round((tela.x - w) / 2), y = Math.round(tela.y * (1 - R.topo)) - h
    ;(this.cena.userData.espelho as Mesh).scale.set(1 - (2 * R.borda) / w, 1 - (2 * R.borda) / h, 1)
    const auto = r.autoClear
    r.autoClear = false
    r.setViewport(x, y, w, h)
    r.clearDepth()
    r.render(this.cena, this.camQuadro)
    r.setViewport(0, 0, tela.x, tela.y)
    r.autoClear = auto
  }
}
