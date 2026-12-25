// AutoDash V4 — o pessoal no grid (estudo 19, frente 5: "largada com a luz e o pessoal saindo do
// grid"). Três mecânicos da equipe do jogador ficam em volta do carro parado na grade; na primeira
// luz do semáforo (ou quando o carro anda) cada um sai pelo seu lado (o da frente, pelo dos
// boxes), sem cruzar o carro, e ficam fora do asfalto olhando a largada. Na F1 a grade é
// esvaziada antes da volta de apresentação (o sinal de 15 s); aqui a largada não tem essa volta,
// então eles saem com as luzes, num trote de 2,8 m/s, todos fora do asfalto em ~3 s, antes de
// apagarem (as cinco luzes levam 3 s, largada.ts).
//
// Quatro chamadas (coxas, canelas, corpo com o capacete, braços), só enquanto estão à vista.
import { BoxGeometry, CapsuleGeometry, Color, CylinderGeometry, type BufferGeometry, Group, InstancedMesh, Matrix4, MeshLambertMaterial, SphereGeometry } from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { pintarVertices } from "./feicao"
import { type PoseDaPerna, pernaNaPose } from "./equipe3d"

export const GRADE = {
  /** m/s saindo (um trote: a largada não espera), m/s² de arrancar e frear, e m do carro em que ficam (frente, esquerda; olhando para ele). */
  anda: 2.8, acelera: 4,
  lugares: [[2.6, 0.4], [0.2, 1.7], [-0.6, -1.7]] as const,
  /** m além da beira do asfalto em que param (sem passar do muro), e a que distância do jogador eles somem. */
  fora: 2.5, some: 160,
}

/** Uma pessoa: onde está (física), para onde olha, os pontos do caminho que faltam, a velocidade e o passo. */
interface Gente { x: number; y: number; face: number; caminho: [number, number][]; v: number; passo: number }

const pintada = (g: BufferGeometry, cor: number) => { const n = g.index ? g.toNonIndexed() : g; pintarVertices(n, cor); return n }

export class PessoalDoGrid {
  readonly grupo = new Group()
  readonly gente: Gente[] = []
  private partes: InstancedMesh[] = []
  /** Rascunho da perna (pernaNaPose): nada novo por pessoa por quadro. */
  private readonly perna: PoseDaPerna = { a1: 0, joelho: 0, a2: 0, pe: 0, chao: 0 }
  private m = new Matrix4()
  private b = new Matrix4()
  private q = new Matrix4()
  /** null: ainda não montou; true: saindo (ou já fora). */
  saindo: boolean | null = null

  constructor(cor: number) {
    // o mesmo corte dos mecânicos do box (equipe3d.ts), numa versão leve
    const coxa = pintada(new CapsuleGeometry(0.08, 0.29, 3, 8).translate(0, -0.185, 0), 0xffffff)
    const canela = mergeGeometries([pintada(new CapsuleGeometry(0.075, 0.25, 3, 8).translate(0, -0.18, 0), 0xffffff), pintada(new BoxGeometry(0.25, 0.1, 0.15).translate(0.05, -0.38, 0), 0x1f2125)], false)!
    const corpo = mergeGeometries([
      pintada(new CapsuleGeometry(0.13, 0.36, 4, 10).scale(1, 1, 1.55).translate(0, 1.1, 0), 0xffffff),
      pintada(new SphereGeometry(0.185, 12, 8).scale(1.06, 1, 0.94).translate(0, 1.57, 0), 0x16171a),
      pintada(new CylinderGeometry(0.125, 0.12, 0.07, 12).scale(1, 1, 1.55).translate(0, 0.86, 0), 0xe5e7eb),
    ], false)!
    const braco = mergeGeometries([pintada(new CapsuleGeometry(0.062, 0.36, 3, 8).translate(0, -0.24, 0), 0xffffff), pintada(new SphereGeometry(0.068, 8, 6).translate(0, -0.53, 0), 0x1f2125)], false)!
    const mat = new MeshLambertMaterial({ vertexColors: true }), n = GRADE.lugares.length, c = new Color(cor)
    this.partes = [new InstancedMesh(coxa, mat, 2 * n), new InstancedMesh(canela, mat, 2 * n), new InstancedMesh(corpo, mat, n), new InstancedMesh(braco, mat, 2 * n)]
    for (const p of this.partes) { for (let k = 0; k < p.count; k++) p.setColorAt(k, c); p.frustumCulled = false; this.grupo.add(p) }
    this.grupo.visible = false
  }

  /** Põe a turma em volta do carro parado em (x, y, psi) da física. */
  montar(x: number, y: number, psi: number) {
    const cs = Math.cos(psi), sn = Math.sin(psi)
    this.gente.length = 0
    for (const [f, l] of GRADE.lugares) {
      const px = x + cs * f - sn * l, py = y + sn * f + cs * l
      this.gente.push({ x: px, y: py, face: Math.atan2(y - py, x - px), caminho: [], v: 0, passo: 0 })
    }
    this.saindo = false
    this.grupo.visible = true
  }

  /**
   * Manda sair: cada um vai para fora do asfalto do lado `lado` (+1 à esquerda do carro): `meia` m
   * do meio é a beira e `muro` o muro; quem está de um lado do carro sai por ele.
   */
  sair(x: number, y: number, psi: number, lado: number, muro: number, meia: number, meio: { x: number; y: number }) {
    if (this.saindo !== false) return
    this.saindo = true
    const cs = Math.cos(psi), sn = Math.sin(psi)
    for (const g of this.gente) {
      // quem está de um lado do carro sai por ele (sem cruzar na frente nem atrás); o da frente, pelo lado dos boxes
      const l = -(g.x - x) * sn + (g.y - y) * cs, por = Math.abs(l) > 1 ? Math.sign(l) : lado
      const d = (g.x - meio.x) * cs + (g.y - meio.y) * sn, ate = Math.min(muro - 0.8, meia + GRADE.fora)
      g.caminho.push([meio.x + cs * d - sn * por * ate, meio.y + sn * d + cs * por * ate])
    }
  }

  /** Um quadro de `dt` s; `chao(x, y)` é a altura da pista no ponto; `perto`: o jogador está a menos de GRADE.some. */
  quadro(dt: number, chao: (x: number, y: number) => number, olhar: { x: number; y: number }, perto: boolean) {
    if (this.saindo === null) return
    this.grupo.visible = perto
    if (!perto || dt <= 0) return
    const P = this.partes, coxas = P[0], canelas = P[1], corpos = P[2], bracos = P[3] // (por índice: nada novo por quadro)
    for (let k = 0; k < this.gente.length; k++) {
      const g = this.gente[k], alvo = g.caminho[0]
      if (alvo) {
        const dx = alvo[0] - g.x, dy = alvo[1] - g.y, d = Math.hypot(dx, dy)
        // ganha velocidade aos poucos e freia chegando (no último ponto)
        const ultimo = g.caminho.length === 1, quer = ultimo ? Math.min(GRADE.anda, Math.sqrt(2 * GRADE.acelera * d)) : GRADE.anda
        g.v += Math.max(-GRADE.acelera * dt, Math.min(GRADE.acelera * dt, quer - g.v))
        const passo = Math.min(d, g.v * dt)
        if (d > 1e-4) { g.x += (dx / d) * passo; g.y += (dy / d) * passo }
        g.passo += passo * 3.4
        if (d < (ultimo ? 0.02 : 0.3)) { g.caminho.shift(); if (!g.caminho.length) g.v = 0 }
        const vira = Math.atan2(Math.sin(Math.atan2(dy, dx) - g.face), Math.cos(Math.atan2(dy, dx) - g.face))
        if (d > 0.1) g.face += vira * Math.min(1, dt * 6)
      } else {
        // parado: olha para o carro
        const o = Math.atan2(olhar.y - g.y, olhar.x - g.x), vira = Math.atan2(Math.sin(o - g.face), Math.cos(o - g.face))
        g.face += vira * Math.min(1, dt * 3)
      }
      const balanco = Math.sin(g.passo) * Math.min(0.6, g.v * 0.25)
      this.b.makeRotationY(g.face).setPosition(g.x, chao(g.x, g.y), -g.y)
      for (let lado = 0; lado < 2; lado++) {
        const s = lado ? 1 : -1, p = pernaNaPose(0.8, 0, s * balanco, lado, this.perna)
        this.parte(coxas, 2 * k + lado, 0, 0.8, s * 0.11, p.a1)
        this.parte(canelas, 2 * k + lado, 0.37 * Math.sin(p.a1), p.joelho, s * 0.11, p.a2)
        this.parte(bracos, 2 * k + lado, 0, 1.36, s * 0.265, -s * balanco)
      }
      corpos.setMatrixAt(k, this.b)
    }
    for (const p of this.partes) p.instanceMatrix.needsUpdate = true
  }

  /** Já fora da pista (todos chegaram ao muro)? */
  get fora() { return this.saindo === true && this.gente.every((g) => !g.caminho.length) }

  private parte(m: InstancedMesh, u: number, x: number, y: number, z: number, rz: number) {
    this.q.makeRotationZ(rz).setPosition(x, y, z)
    m.setMatrixAt(u, this.m.multiplyMatrices(this.b, this.q))
  }
}
