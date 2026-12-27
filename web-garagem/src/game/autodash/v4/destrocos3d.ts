// AutoDash V4 — os destroços da batida e da capotagem (estudo 19, frente 5: "peças que soltam e
// quicam, vidro estilhaçado, faísca no fundo na batida"). Só desenho: a física do dano não muda.
//
// Duas chamadas, e só quando há algo no ar (sem destroço, as malhas ficam escondidas):
// - as peças: lascas de lataria (na cor do carro), de fibra (preto) e cacos de vidro (pequenos,
//   azulados) que saem com a velocidade do carro mais um tranco para fora, giram, quicam no chão
//   perdendo energia (restituição ~0,3 e atrito ~0,5, como plástico e fibra no asfalto) e param
//   deitadas. Ficam no chão `fica` s e somem;
// - as faíscas: o metal raspando no asfalto ou no muro solta fagulhas que vivem ~0,3–0,5 s,
//   caem com a gravidade e esfriam de amarelo a vermelho até apagar.
// Tudo nasce num pool fixo (nada novo por quadro): a peça mais velha dá lugar à nova.
//
// Os rivais também soltam (estudo 20, frente C): o mesmo pool serve a cena toda (as mesmas duas
// chamadas, nenhuma por rival). O jogo não conta ao desenho a batida do rival, então a cena a
// vê pelo tranco: a velocidade que muda de uma vez num quadro (`RastroDeBatida`); a freada mais
// forte tira ~0,5 m/s num quadro, a batida que solta peça tira 9 m/s ou mais.
import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, MeshLambertMaterial, Points, PointsMaterial, Quaternion, Vector3 } from "three"

export const DESTROCOS = {
  /** Peças no pool e faíscas no pool. */
  pecas: 96, faiscas: 400,
  /** Restituição e atrito no quique, giro que sobra a cada quique, e abaixo de que m/s a peça deita e para. */
  quica: 0.32, atrito: 0.5, giroQuica: 0.6, para: 0.35,
  /** s que a peça fica no chão antes de sumir, e o arrasto do ar (1/s). */
  fica: 8, ar: 0.25,
  /** Força da batida (0..1, bordas.ts forcaDaBatida) a partir da qual solta peça; peças e cacos com a força cheia. */
  minimo: 0.12, porBatida: 14, cacos: 8,
  /**
   * A pancada de verdade (dono, 27/12): a partir da força `paineis[0]` saem também até
   * `paineis[1]` pedaços grandes de lataria (para-choque, spoiler, tampa: 3× uma lasca, ~0,6 m).
   */
  paineis: [0.45, 3] as const,
  /** m/s do tranco para fora e para cima com a força cheia. */
  tranco: 7, sobe: 4.5,
  /** Faíscas: s de vida (de, até), m/s de espalhar, por batida cheia, e por s raspando de capota. */
  vida: [0.3, 0.5] as const, espalha: 6, faiscasPorBatida: 110, raspando: 220,
  /** Gráficos leves (o celular): esta fração das peças e das faíscas de cada batida. */
  leve: 0.5,
}

const G = 9.81

/** A batida do rival vista pelo tranco: quanto do salto de velocidade é a batida, e o limite de salto de posição (m) que é teleporte (box, guincho, rebobinar). */
export const TRANCO_RIVAL = { parte: 0.75, teleporte: 2.5, meiaLargura: 0.9 }

/** O que a cena lembra de um carro para ver a batida dele pelo tranco (um por rival, criado uma vez). */
export interface RastroDeBatida {
  tem: boolean
  /** A velocidade (m/s) e a posição (Three) do quadro de antes. */
  vx: number; vz: number; x: number; z: number
  /** Da última batida vista: a normal para fora dela e o ponto de contato. */
  nx: number; nz: number; px: number; pz: number
  /** Quinas da capotagem já vistas. */
  quinas: number
}

export const novoRastro = (): RastroDeBatida => ({ tem: false, vx: 0, vz: 0, x: 0, z: 0, nx: 0, nz: 0, px: 0, pz: 0, quinas: 0 })

/**
 * Um quadro de `h` s do carro em (x, z) a (vx, vz) m/s (Three): o tamanho da batida (m/s, como o
 * `impacto` do jogo), 0 sem batida. A batida empurra o carro para longe do que ele bateu: a
 * normal é o rumo do salto de velocidade, e o contato fica meia largura atrás dela.
 */
export function batidaPeloTranco(r: RastroDeBatida, x: number, z: number, vx: number, vz: number, h: number): number {
  const T = TRANCO_RIVAL, tinha = r.tem, dvx = vx - r.vx, dvz = vz - r.vz
  const andou = Math.hypot(x - r.x, z - r.z), espera = 0.5 * (Math.hypot(vx, vz) + Math.hypot(r.vx, r.vz)) * h
  r.tem = true; r.vx = vx; r.vz = vz; r.x = x; r.z = z
  // o primeiro quadro, e o carro que sumiu e apareceu em outro lugar, não batem
  if (!tinha || Math.abs(andou - espera) > T.teleporte) return 0
  const dv = Math.hypot(dvx, dvz)
  if (dv < 1e-6) return 0
  r.nx = dvx / dv; r.nz = dvz / dv
  r.px = x - r.nx * T.meiaLargura; r.pz = z - r.nz * T.meiaLargura
  return dv * T.parte
}

/** Sorteio repetível (o mesmo replay solta as mesmas peças). */
function sorteio(semente: number) {
  let s = semente >>> 0 || 1
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}

/** As peças e as faíscas de uma cena. */
export class Destrocos {
  readonly grupo = new Group()
  /** Estado das peças: posição, velocidade, rotação (quatérnio), giro, tamanho, s no chão (−1 no ar; NaN livre). */
  readonly pos: Float32Array; readonly vel: Float32Array; readonly rot: Float32Array; readonly giro: Float32Array
  readonly escala: Float32Array; readonly noChao: Float32Array
  private readonly pecas: InstancedMesh
  private readonly faiscas: Points
  private readonly fp: Float32Array; private readonly fv: Float32Array; private readonly fvida: Float32Array; private readonly fdura: Float32Array
  private proxima = 0
  private proximaFaisca = 0
  private vivas = 0
  private faiscasVivas = 0
  private sobraRaspa = 0
  private sorte = sorteio(19)
  private m = new Matrix4()
  private q = new Quaternion()
  private dq = new Quaternion()
  private v = new Vector3()
  private s = new Vector3()
  private cor = new Color()
  private eixo = new Vector3()

  /** Fração das peças e faíscas de cada batida (1; DESTROCOS.leve nos gráficos leves). */
  private readonly quanto: number

  constructor(leve = false) {
    const D = DESTROCOS
    this.quanto = leve ? D.leve : 1
    this.pos = new Float32Array(3 * D.pecas); this.vel = new Float32Array(3 * D.pecas)
    this.rot = new Float32Array(4 * D.pecas); this.giro = new Float32Array(3 * D.pecas)
    this.escala = new Float32Array(D.pecas); this.noChao = new Float32Array(D.pecas).fill(NaN)
    // uma lasca fina; a instância estica (peça grande ou caco) e tinge (pintura, fibra ou vidro)
    const lasca = new BoxGeometry(0.2, 0.025, 0.13)
    this.pecas = new InstancedMesh(lasca, new MeshLambertMaterial(), D.pecas)
    this.pecas.instanceMatrix.setUsage(DynamicDrawUsage)
    const zero = new Matrix4().makeScale(0, 0, 0)
    for (let k = 0; k < D.pecas; k++) { this.pecas.setMatrixAt(k, zero); this.pecas.setColorAt(k, this.cor.setHex(0xffffff)) }
    this.pecas.frustumCulled = false
    this.pecas.visible = false
    this.fp = new Float32Array(3 * D.faiscas); this.fv = new Float32Array(3 * D.faiscas)
    this.fvida = new Float32Array(D.faiscas); this.fdura = new Float32Array(D.faiscas).fill(1)
    const geo = new BufferGeometry()
    geo.setAttribute("position", new BufferAttribute(this.fp, 3).setUsage(DynamicDrawUsage))
    geo.setAttribute("color", new BufferAttribute(new Float32Array(3 * D.faiscas), 3).setUsage(DynamicDrawUsage))
    this.faiscas = new Points(geo, new PointsMaterial({ size: 0.07, vertexColors: true, blending: AdditiveBlending, transparent: true, depthWrite: false }))
    this.faiscas.frustumCulled = false
    this.faiscas.visible = false
    this.grupo.add(this.pecas, this.faiscas)
  }

  /** Peças no ar ou no chão agora, e faíscas acesas (os testes leem). */
  get quantas() { return { pecas: this.vivas, faiscas: this.faiscasVivas } }

  /**
   * Uma batida de força `forca` (0..1) em (x, y, z) do Three, com o carro a (vx, vz) m/s e a
   * normal (nx, nz) para fora da batida: as lascas na cor `cor`, a fibra, os cacos e as faíscas.
   */
  batida(x: number, y: number, z: number, vx: number, vz: number, nx: number, nz: number, forca: number, cor: number) {
    const D = DESTROCOS
    if (forca < D.minimo) return
    const f = Math.min(1, forca), q = this.quanto, n = Math.round(D.porBatida * f * q), cacos = Math.round(D.cacos * f * q)
    for (let k = 0; k < n + cacos; k++) this.soltar(x, y, z, vx, vz, nx, nz, f, k < n ? (k % 3 === 2 ? 0x1b1c20 : cor) : 0x9fc4dd, k < n ? 0.6 + 0.8 * this.sorte() : 0.25 + 0.2 * this.sorte())
    // os pedaços grandes: na cor do carro (um de fibra preta a cada três), saem mais devagar e altos
    const P = D.paineis, grandes = f < P[0] ? 0 : Math.max(1, Math.round(P[1] * (f - P[0]) / (1 - P[0]) * q))
    for (let k = 0; k < grandes; k++) this.soltar(x, y, z, vx, vz, nx, nz, f * 0.8, k === 2 ? 0x1b1c20 : cor, 2.4 + 0.8 * this.sorte())
    this.fagulhas(x, y, z, vx, vz, Math.round(D.faiscasPorBatida * f * q))
  }

  /** Raspando no chão (capotando de teto ou de lado) por `dt` s: as faíscas saem do ponto de contato. */
  raspar(x: number, y: number, z: number, vx: number, vz: number, dt: number) {
    if (Math.hypot(vx, vz) < 3) return
    this.sobraRaspa += DESTROCOS.raspando * dt
    const n = Math.floor(this.sobraRaspa)
    this.sobraRaspa -= n
    if (n > 0) this.fagulhas(x, y, z, vx, vz, n)
  }

  private soltar(x: number, y: number, z: number, vx: number, vz: number, nx: number, nz: number, f: number, cor: number, tam: number) {
    const D = DESTROCOS, k = this.proxima, r = this.sorte
    this.proxima = (k + 1) % D.pecas
    if (Number.isNaN(this.noChao[k])) this.vivas++
    const t = D.tranco * f * (0.4 + 0.6 * r()), lado = (r() - 0.5) * 2
    // a peça sai com a velocidade do carro (um pouco menos: ela se solta raspando) e o tranco para fora
    this.pos[3 * k] = x + (r() - 0.5) * 0.6; this.pos[3 * k + 1] = y + 0.2 + 0.4 * r(); this.pos[3 * k + 2] = z + (r() - 0.5) * 0.6
    this.vel[3 * k] = 0.7 * vx + nx * t - nz * lado * t * 0.5
    this.vel[3 * k + 1] = D.sobe * f * (0.5 + 0.5 * r())
    this.vel[3 * k + 2] = 0.7 * vz + nz * t + nx * lado * t * 0.5
    this.q.setFromAxisAngle(this.eixo.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), r() * Math.PI * 2)
    this.q.toArray(this.rot, 4 * k)
    for (let e = 0; e < 3; e++) this.giro[3 * k + e] = (r() - 0.5) * 24 * f
    this.escala[k] = tam
    this.noChao[k] = -1
    this.pecas.setColorAt(k, this.cor.setHex(cor))
    if (this.pecas.instanceColor) this.pecas.instanceColor.needsUpdate = true
  }

  private fagulhas(x: number, y: number, z: number, vx: number, vz: number, n: number) {
    const D = DESTROCOS, r = this.sorte
    for (let j = 0; j < n; j++) {
      const k = this.proximaFaisca
      this.proximaFaisca = (k + 1) % D.faiscas
      if (this.fvida[k] <= 0) this.faiscasVivas++
      this.fp[3 * k] = x; this.fp[3 * k + 1] = y + 0.05; this.fp[3 * k + 2] = z
      // para trás do carro (o chão "puxa") e espalhadas, subindo um pouco
      const e = D.espalha
      this.fv[3 * k] = 0.5 * vx + (r() - 0.5) * e; this.fv[3 * k + 1] = 0.5 + r() * e * 0.4; this.fv[3 * k + 2] = 0.5 * vz + (r() - 0.5) * e
      this.fdura[k] = D.vida[0] + (D.vida[1] - D.vida[0]) * r()
      this.fvida[k] = this.fdura[k]
    }
    this.faiscas.visible = this.faiscasVivas > 0
  }

  /** Um quadro de `dt` s; `chao(x, z)` dá a altura do chão no ponto (Three). */
  quadro(dt: number, chao: (x: number, z: number) => number) {
    if (dt <= 0) return
    const D = DESTROCOS
    if (this.vivas > 0) {
      for (let k = 0; k < D.pecas; k++) {
        const c = this.noChao[k]
        if (Number.isNaN(c)) continue
        const i = 3 * k, meia = 0.0125 * this.escala[k]
        if (c >= 0) {
          // deitada no chão: espera e some
          this.noChao[k] = c + dt
          if (this.noChao[k] > D.fica) { this.noChao[k] = NaN; this.vivas--; this.pecas.setMatrixAt(k, this.m.makeScale(0, 0, 0)); continue }
        } else {
          const ar = Math.max(0, 1 - D.ar * dt)
          this.vel[i] *= ar; this.vel[i + 2] *= ar; this.vel[i + 1] -= G * dt
          this.pos[i] += this.vel[i] * dt; this.pos[i + 1] += this.vel[i + 1] * dt; this.pos[i + 2] += this.vel[i + 2] * dt
          // o giro no ar
          const gx = this.giro[i], gy = this.giro[i + 1], gz = this.giro[i + 2], w = Math.hypot(gx, gy, gz)
          this.q.fromArray(this.rot, 4 * k)
          if (w > 1e-4) { this.dq.setFromAxisAngle(this.eixo.set(gx / w, gy / w, gz / w), w * dt); this.q.premultiply(this.dq) }
          const h = chao(this.pos[i], this.pos[i + 2]) + meia
          if (this.pos[i + 1] < h) {
            // quica: perde a maior parte da velocidade de cima e um tanto da de lado
            this.pos[i + 1] = h
            this.vel[i + 1] = -this.vel[i + 1] * D.quica
            this.vel[i] *= 1 - D.atrito; this.vel[i + 2] *= 1 - D.atrito
            for (let e = 0; e < 3; e++) this.giro[i + e] *= D.giroQuica
            if (Math.abs(this.vel[i + 1]) < D.para * 2 && Math.hypot(this.vel[i], this.vel[i + 2]) < D.para * 4) {
              // parou: deita (a face larga para baixo, mantendo o rumo que ela tinha)
              this.v.set(0, 0, 1).applyQuaternion(this.q)
              this.q.setFromAxisAngle(this.eixo.set(0, 1, 0), Math.atan2(this.v.x, this.v.z))
              this.vel[i] = this.vel[i + 1] = this.vel[i + 2] = 0
              this.noChao[k] = 0
            }
          }
          this.q.toArray(this.rot, 4 * k)
        }
        this.q.fromArray(this.rot, 4 * k)
        const e = this.escala[k]
        this.m.compose(this.v.set(this.pos[i], this.pos[i + 1], this.pos[i + 2]), this.q, this.s.set(e, 1, e))
        this.pecas.setMatrixAt(k, this.m)
      }
      this.pecas.instanceMatrix.needsUpdate = true
    }
    this.pecas.visible = this.vivas > 0
    if (this.faiscasVivas > 0) {
      const cor = this.faiscas.geometry.getAttribute("color") as BufferAttribute, cs = cor.array as Float32Array
      for (let k = 0; k < D.faiscas; k++) {
        if (this.fvida[k] <= 0) { cs[3 * k] = cs[3 * k + 1] = cs[3 * k + 2] = 0; continue }
        const i = 3 * k
        this.fvida[k] -= dt
        if (this.fvida[k] <= 0) { this.faiscasVivas--; cs[i] = cs[i + 1] = cs[i + 2] = 0; continue }
        this.fv[i + 1] -= G * dt
        this.fp[i] += this.fv[i] * dt; this.fp[i + 1] += this.fv[i + 1] * dt; this.fp[i + 2] += this.fv[i + 2] * dt
        const h = chao(this.fp[i], this.fp[i + 2])
        if (this.fp[i + 1] < h) { this.fp[i + 1] = h; this.fv[i + 1] *= -0.3; this.fv[i] *= 0.6; this.fv[i + 2] *= 0.6 }
        // esfria: amarelo-branco, laranja, vermelho e apaga
        const u = this.fvida[k] / this.fdura[k]
        cs[i] = Math.min(1, 0.4 + 1.2 * u); cs[i + 1] = Math.max(0, 1.1 * u * u); cs[i + 2] = 0.35 * u * u * u
      }
      ;(this.faiscas.geometry.getAttribute("position") as BufferAttribute).needsUpdate = true
      cor.needsUpdate = true
    }
    this.faiscas.visible = this.faiscasVivas > 0
  }

  /** Some com tudo (corrida nova, replay). */
  limpar() {
    this.noChao.fill(NaN); this.fvida.fill(0); this.vivas = 0; this.faiscasVivas = 0
    const zero = this.m.makeScale(0, 0, 0)
    for (let k = 0; k < DESTROCOS.pecas; k++) this.pecas.setMatrixAt(k, zero)
    this.pecas.instanceMatrix.needsUpdate = true
    this.pecas.visible = this.faiscas.visible = false
  }
}
