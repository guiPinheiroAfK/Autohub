// AutoDash V4 — a faixa rosa da lição da freada (aula-abertura.ts): uma tira de neon de lado a
// lado da pista, onde o carro tem de chegar quase parado. Uma malha só, que muda de lugar.
import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial, type Scene } from "three"
import { PASSO, type Pista, pontoLateral } from "./pista"

const FAIXA = { largo: 1.4, cor: 0xff3fbf, altura: 0.05 }

export class FaixaDaAula {
  private readonly mesh: Mesh
  private readonly pos = new Float32Array(12)
  private onde = -1

  constructor(scene: Scene) {
    const g = new BufferGeometry()
    g.setAttribute("position", new BufferAttribute(this.pos, 3))
    g.setIndex([0, 1, 2, 1, 3, 2])
    this.mesh = new Mesh(g, new MeshBasicMaterial({ color: FAIXA.cor, side: DoubleSide, transparent: true, opacity: 0.9, blending: AdditiveBlending, depthWrite: false }))
    this.mesh.visible = false
    this.mesh.frustumCulled = false
    scene.add(this.mesh)
  }

  /** Põe a faixa no metro `s` da pista (null: some). */
  mostrar(p: Pista, s: number | null) {
    if (s === null) { this.mesh.visible = false; this.onde = -1; return }
    const i = Math.round(s / PASSO) % p.n
    this.mesh.visible = true
    if (i === this.onde) return
    this.onde = i
    const d = Math.max(1, Math.round(FAIXA.largo / 2 / PASSO)), m = p.meia
    const cantos = [pontoLateral(p, i - d, m), pontoLateral(p, i - d, -m), pontoLateral(p, i + d, m), pontoLateral(p, i + d, -m)]
    const h = (p.z[i] ?? 0) + FAIXA.altura
    cantos.forEach((c, k) => this.pos.set([c.x, h, -c.y], k * 3))
    const at = this.mesh.geometry.getAttribute("position") as BufferAttribute
    at.needsUpdate = true
    this.mesh.geometry.computeBoundingSphere()
  }

  soltar(scene: Scene) {
    scene.remove(this.mesh)
    this.mesh.geometry.dispose()
    ;(this.mesh.material as MeshBasicMaterial).dispose()
  }
}
