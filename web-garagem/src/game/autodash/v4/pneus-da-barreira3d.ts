// AutoDash V4 — as pilhas de pneus da barreira levam a pancada (dono, 27/12: "falta de batidas
// mais agressivas"; no vídeo o ZÊNITE entra na barreira de pneus a 200 km/h e nenhum pneu se mexe).
// Só desenho: a física da barreira está em bordas.ts (PNEUS).
//
// As pilhas são as instâncias de cenario.ts (cilindro preto e a faixa branca, as mesmas duas
// chamadas de desenho). Na batida, as pilhas perto do ponto são empurradas para fora da pista e
// arrastadas um pouco com o carro; com a pancada forte, as mais próximas voam girando, quicam e
// caem deitadas (pilha de pneus de barreira é amarrada: sai inteira). Só as que se mexem são
// andadas por quadro; paradas, ficam onde caíram até a corrida nova (`restaurar`).
import type { InstancedMesh } from "three"
import { Matrix4, Quaternion, Vector3 } from "three"

export const BARREIRA_3D = {
  /** m em volta do ponto da batida que a pancada alcança: com o toque e com a força cheia. */
  alcance: [1.2, 4.5] as const,
  /** m/s para fora da pista com a força cheia (na pilha mais perto; cai com a distância), e quanto da velocidade do carro ela leva. */
  empurra: 6, arrasta: 0.25,
  /** A partir de que força a pilha voa, e com quantos m/s para cima (força cheia). */
  voa: 0.35, sobe: 5,
  /** rad/s de giro no ar com a força cheia. */
  giro: 9,
  /** Restituição e atrito no quique (borracha na grama), e o freio arrastando no chão (m/s²). */
  quica: 0.3, atrito: 0.4, freio: 6,
  /** Meia altura em pé, raio deitada (m: o cilindro de cenario.ts tem 0,9 × 0,33). */
  meiaAltura: 0.45, raio: 0.33,
  /** A faixa branca fica tanto acima do meio da pilha (m). */
  faixa: 0.15,
  /** Gráficos leves: só esta fração das pilhas perto voa (as outras só arrastam). */
  leve: 0.5,
}

const G = 9.81
const CIMA = new Vector3(0, 1, 0)

/** As pilhas de pneus de uma pista e o que a batida fez com elas. */
export class PneusDaBarreira {
  /** Quantas pilhas se mexem agora (os testes leem). */
  get mexendo() { return this.nAtivas }
  private readonly n: number
  /** Deslocamento da pilha (m, Three), velocidade, giro e rotação (quatérnio). */
  private readonly off: Float32Array; private readonly vel: Float32Array; private readonly giroA: Float32Array; private readonly rot: Float32Array
  /** 0 no lugar, 1 se mexendo, 2 parada fora do lugar. */
  private readonly estado: Uint8Array
  private readonly ativas: Int32Array
  private nAtivas = 0
  private mexeu = false
  private m = new Matrix4(); private mf = new Matrix4(); private q = new Quaternion(); private dq = new Quaternion()
  private p = new Vector3(); private v = new Vector3(); private e = new Vector3(); private um = new Vector3(1, 1, 1)
  private sorte: () => number

  /** `onde`: x, chão e z (Three) de cada pilha, na ordem das instâncias. */
  private readonly pilha: InstancedMesh; private readonly faixa: InstancedMesh; private readonly onde: Float32Array; private readonly leve: boolean
  constructor(pilha: InstancedMesh, faixa: InstancedMesh, onde: Float32Array, leve = false) {
    this.pilha = pilha; this.faixa = faixa; this.onde = onde; this.leve = leve
    const n = this.n = onde.length / 3
    this.off = new Float32Array(3 * n); this.vel = new Float32Array(3 * n); this.giroA = new Float32Array(3 * n)
    this.rot = new Float32Array(4 * n); for (let k = 0; k < n; k++) this.rot[4 * k + 3] = 1
    this.estado = new Uint8Array(n); this.ativas = new Int32Array(n)
    let s = 27
    this.sorte = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
  }

  /**
   * Uma batida de força `f` (0..1) em (x, z) do Three; (nx, nz) aponta do muro para a pista e o
   * carro vinha a (vx, vz) m/s. Devolve quantas pilhas voaram.
   */
  bater(x: number, z: number, nx: number, nz: number, vx: number, vz: number, f: number): number {
    const B = BARREIRA_3D, O = this.onde, r = this.sorte
    if (f <= 0 || this.n === 0) return 0
    const alc = B.alcance[0] + (B.alcance[1] - B.alcance[0]) * f
    let voaram = 0
    for (let k = 0; k < this.n; k++) {
      const dx = O[3 * k] + this.off[3 * k] - x, dz = O[3 * k + 2] + this.off[3 * k + 2] - z, d = Math.hypot(dx, dz)
      if (d > alc) continue
      const perto = 1 - d / alc, i = 3 * k
      // para fora da pista (contra a normal) e um tanto junto com o carro
      const emp = B.empurra * f * perto * (0.7 + 0.6 * r())
      this.vel[i] += -nx * emp + B.arrasta * vx * perto + (r() - 0.5) * 1.5 * f
      this.vel[i + 2] += -nz * emp + B.arrasta * vz * perto + (r() - 0.5) * 1.5 * f
      const voa = f > B.voa && perto > 0.35 && (!this.leve || r() < B.leve)
      if (voa) {
        this.vel[i + 1] += B.sobe * f * perto * (0.6 + 0.6 * r())
        for (let e = 0; e < 3; e++) this.giroA[i + e] += (r() - 0.5) * 2 * B.giro * f * perto
        voaram++
      } else {
        // só arrasta: tomba um pouco para fora
        this.giroA[i] += -nz * 2.5 * f * perto; this.giroA[i + 2] += nx * 2.5 * f * perto
        this.vel[i + 1] += 0.8 * f * perto
      }
      if (this.estado[k] !== 1) { this.estado[k] = 1; this.ativas[this.nAtivas++] = k }
    }
    return voaram
  }

  /** Um quadro de `dt` s: as pilhas que se mexem voam, quicam, arrastam e param. */
  quadro(dt: number) {
    if (dt <= 0 || this.nAtivas === 0) { this.publicar(); return }
    const B = BARREIRA_3D, O = this.onde
    for (let a = 0; a < this.nAtivas; a++) {
      const k = this.ativas[a], i = 3 * k
      this.vel[i + 1] -= G * dt
      this.off[i] += this.vel[i] * dt; this.off[i + 1] += this.vel[i + 1] * dt; this.off[i + 2] += this.vel[i + 2] * dt
      this.q.fromArray(this.rot, 4 * k)
      const gx = this.giroA[i], gy = this.giroA[i + 1], gz = this.giroA[i + 2], w = Math.hypot(gx, gy, gz)
      if (w > 1e-4) { this.dq.setFromAxisAngle(this.e.set(gx / w, gy / w, gz / w), w * dt); this.q.premultiply(this.dq) }
      // quanto o fundo da pilha desce do meio: em pé a meia altura, deitada o raio
      const up = this.v.copy(CIMA).applyQuaternion(this.q), cy = Math.abs(up.y)
      const fundo = B.meiaAltura * cy + B.raio * Math.sqrt(Math.max(0, 1 - cy * cy))
      const chao = O[i + 1] + fundo - B.meiaAltura // o meio da pilha em pé fica a meiaAltura do chão: o off é medido dali
      if (this.off[i + 1] < chao) {
        this.off[i + 1] = chao
        if (this.vel[i + 1] < 0) this.vel[i + 1] = -this.vel[i + 1] * B.quica
        const h = Math.hypot(this.vel[i], this.vel[i + 2])
        if (h > 0) { const k2 = Math.max(0, h - B.freio * dt) / h * (1 - B.atrito * dt * 4); this.vel[i] *= k2; this.vel[i + 2] *= k2 }
        for (let e = 0; e < 3; e++) this.giroA[i + e] *= 1 - Math.min(1, 6 * dt)
        // parou: assenta em pé ou deitada (o que estiver mais perto) e sai da lista
        if (Math.abs(this.vel[i + 1]) < 0.4 && Math.hypot(this.vel[i], this.vel[i + 2]) < 0.3 && w < 0.6) {
          const deitada = cy < 0.7
          this.v.set(0, 0, 1).applyQuaternion(this.q)
          const rumo = Math.atan2(this.v.x, this.v.z)
          this.q.setFromAxisAngle(this.e.set(0, 1, 0), rumo)
          if (deitada) { this.dq.setFromAxisAngle(this.e.set(1, 0, 0), Math.PI / 2); this.q.multiply(this.dq) }
          this.off[i + 1] = deitada ? B.raio - B.meiaAltura : 0
          this.vel[i] = this.vel[i + 1] = this.vel[i + 2] = 0; this.giroA[i] = this.giroA[i + 1] = this.giroA[i + 2] = 0
          this.estado[k] = 2
        }
      }
      this.q.toArray(this.rot, 4 * k)
      this.pousar(k)
    }
    // tira da lista as que pararam (sem lista nova: compacta no lugar)
    let n = 0
    for (let a = 0; a < this.nAtivas; a++) { const k = this.ativas[a]; if (this.estado[k] === 1) this.ativas[n++] = k }
    this.nAtivas = n
    this.mexeu = true
    this.publicar()
  }

  /** As pilhas de volta ao lugar (corrida nova). */
  restaurar() {
    let algum = false
    for (let k = 0; k < this.n; k++) {
      if (this.estado[k] === 0) continue
      this.estado[k] = 0; algum = true
      this.off.fill(0, 3 * k, 3 * k + 3); this.vel.fill(0, 3 * k, 3 * k + 3); this.giroA.fill(0, 3 * k, 3 * k + 3)
      this.rot[4 * k] = this.rot[4 * k + 1] = this.rot[4 * k + 2] = 0; this.rot[4 * k + 3] = 1
      this.pousar(k)
    }
    this.nAtivas = 0
    if (algum) { this.mexeu = true; this.publicar() }
  }

  /** A matriz da pilha `k` (e a da faixa dela) pelo estado de agora. */
  private pousar(k: number) {
    const O = this.onde, i = 3 * k
    this.q.fromArray(this.rot, 4 * k)
    this.p.set(O[i] + this.off[i], O[i + 1] + BARREIRA_3D.meiaAltura + this.off[i + 1], O[i + 2] + this.off[i + 2])
    this.m.compose(this.p, this.q, this.um)
    this.pilha.setMatrixAt(k, this.m)
    this.mf.makeTranslation(0, BARREIRA_3D.faixa, 0).premultiply(this.m)
    this.faixa.setMatrixAt(k, this.mf)
  }

  private publicar() {
    if (!this.mexeu) return
    this.mexeu = false
    this.pilha.instanceMatrix.needsUpdate = true; this.faixa.instanceMatrix.needsUpdate = true
    this.pilha.computeBoundingSphere(); this.faixa.computeBoundingSphere()
  }
}
