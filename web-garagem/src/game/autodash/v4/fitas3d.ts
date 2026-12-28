// AutoDash V4 — as fitas de ar nas pontas da asa (dono, 28/12, do vídeo: "vórtices de ponta de asa:
// puxam fitas brancas no ar"). Na chuva, em alta velocidade, o ar que gira na ponta do aerofólio
// condensa e deixa duas fitas brancas finas atrás do carro (como nos carros de corrida de verdade).
// Só o carro do jogador; sem asa, as fitas saem dos cantos de trás do teto. Uma malha na cena (não
// no carro: o carro fica nas 15 chamadas), com o rastro dos últimos pontos de cada ponta.
import { AdditiveBlending, Box3, BufferAttribute, BufferGeometry, DoubleSide, type Group, Mesh, MeshBasicMaterial, type Scene, Vector3 } from "three"

export const FITAS = {
  /** km/h em que as fitas começam a aparecer e em que ficam no máximo. */
  de: 140, cheio: 240,
  /** Pontos do rastro de cada fita e a largura (m). */
  pontos: 16, largura: 0.045,
  /** s entre um ponto e outro do rastro. */
  passo: 1 / 45,
  /** Brilho no máximo (aditivo). */
  brilho: 0.45,
  /** m da câmera em que a fita some (a câmera de trás passa por dentro dela). */
  perto: [2.5, 7] as const,
}

export class FitasDeAr {
  readonly malha: Mesh
  private readonly rastro: Vector3[][] = [[], []]
  private readonly pos: Float32Array
  private readonly cor: Float32Array
  private acumulado = 0
  private pontas: [Vector3, Vector3] | null = null
  private dono: Group | null = null

  constructor(s: Scene) {
    const N = FITAS.pontos, nv = 2 * (N - 1) * 6
    this.pos = new Float32Array(nv * 3); this.cor = new Float32Array(nv * 3)
    const g = new BufferGeometry()
    g.setAttribute("position", new BufferAttribute(this.pos, 3)); g.setAttribute("color", new BufferAttribute(this.cor, 3))
    this.malha = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }))
    this.malha.name = "fitas-de-ar"; this.malha.frustumCulled = false; this.malha.visible = false
    s.add(this.malha)
  }

  /** As pontas (no carro): as da asa, se houver, senão os cantos de trás do teto. */
  private acharPontas(g: Group, dim: { comprimento: number; largura: number }): [Vector3, Vector3] {
    const asa = g.userData.asa as Group | undefined
    if (asa) {
      g.updateWorldMatrix(true, true)
      const b = new Box3().setFromObject(asa).applyMatrix4(g.matrixWorld.clone().invert())
      return [new Vector3(b.min.x + 0.05, b.max.y, b.min.z + 0.02), new Vector3(b.min.x + 0.05, b.max.y, b.max.z - 0.02)]
    }
    // sem asa: os cantos de trás, um pouco abaixo do teto (o carro anda em +x, a traseira em −x)
    const x = -dim.comprimento / 2 + 0.25, y = 1.0, z = dim.largura / 2 - 0.08
    return [new Vector3(x, y, -z), new Vector3(x, y, z)]
  }

  /** Um quadro. `kmh` a velocidade; `quer` se há umidade para as fitas (chuva). */
  quadro(g: Group, dim: { comprimento: number; largura: number }, kmh: number, quer: boolean, dt: number, cam: Vector3) {
    const F = FITAS
    if (this.dono !== g) { this.dono = g; this.pontas = this.acharPontas(g, dim); this.rastro[0].length = this.rastro[1].length = 0 }
    const forca = quer ? Math.min(1, Math.max(0, (kmh - F.de) / (F.cheio - F.de))) : 0
    if (forca <= 0) { this.malha.visible = false; this.rastro[0].length = this.rastro[1].length = 0; return }
    this.acumulado += dt
    const agora = this.pontas!.map((p) => p.clone().applyMatrix4(g.matrixWorld))
    if (this.acumulado >= F.passo || !this.rastro[0].length) {
      this.acumulado = 0
      for (let k = 0; k < 2; k++) { this.rastro[k].unshift(agora[k]); if (this.rastro[k].length > F.pontos) this.rastro[k].pop() }
    } else for (let k = 0; k < 2; k++) this.rastro[k][0] = agora[k] // a ponta segue o carro entre um ponto e outro
    let v = 0
    for (let k = 0; k < 2; k++) {
      const r = this.rastro[k]
      for (let i = 0; i + 1 < r.length; i++) {
        const a = r[i], b = r[i + 1], fa = (1 - i / (F.pontos - 1)) * forca * F.brilho, fb = (1 - (i + 1) / (F.pontos - 1)) * forca * F.brilho
        const w = F.largura, quad = [[a, w, fa], [b, w, fb], [b, -w, fb], [a, w, fa], [b, -w, fb], [a, -w, fa]] as const
        for (const [p, dy, f0] of quad) {
          const dc = p.distanceTo(cam), f = f0 * Math.min(1, Math.max(0, (dc - F.perto[0]) / (F.perto[1] - F.perto[0])))
          this.pos.set([p.x, p.y + dy, p.z], v * 3); this.cor.set([f, f, f * 1.05], v * 3); v++
        }
      }
    }
    this.pos.fill(0, v * 3); this.cor.fill(0, v * 3)
    const geo = this.malha.geometry
    geo.getAttribute("position").needsUpdate = true; geo.getAttribute("color").needsUpdate = true
    this.malha.visible = v > 0
  }

  limpar() { this.rastro[0].length = this.rastro[1].length = 0; this.malha.visible = false }
}
