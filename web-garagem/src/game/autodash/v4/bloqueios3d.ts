// AutoDash V4 — desenho das obras e acidentes da rodovia (bloqueios.ts): cones (que voam quando o
// carro os derruba), o carreto com a seta luminosa, a retroescavadeira e as placas de antes. Tudo
// instanciado: no máximo seis chamadas de desenho, e nenhuma com a estrada livre por perto. Os
// carros parados são do trânsito (trafego3d.ts), com o alerta ligado.
import {
  BoxGeometry, type BufferGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, Group, InstancedMesh, type Material, Matrix4, MeshBasicMaterial,
  MeshLambertMaterial, PlaneGeometry, SRGBColorSpace, Vector3,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { BLOQUEIO, type Bloqueio, type Bloqueios } from "./bloqueios"
import { difS } from "./disputa"
import { type Pista, pontoLateral } from "./pista"

/** m do jogador em que eles aparecem. */
const VISTA = 900

function peca(g0: BufferGeometry, cor: number): BufferGeometry {
  const g = g0.index ? g0.toNonIndexed() : g0, c = new Color(cor), n = g.getAttribute("position").count, a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3)
  g.setAttribute("color", new Float32BufferAttribute(a, 3)); g.deleteAttribute("uv")
  return g
}
const caixa = (c: number, l: number, h: number, w: number, x: number, y: number, z = 0) => peca(new BoxGeometry(l, h, w).translate(x, y, z), c)

/** Cone de 75 cm com as duas faixas brancas e a base. */
const cone = () => mergeGeometries([
  peca(new BoxGeometry(0.42, 0.05, 0.42).translate(0, 0.025, 0), 0x1f2937),
  peca(new CylinderGeometry(0.11, 0.17, 0.25, 10).translate(0, 0.17, 0), 0xf97316), peca(new CylinderGeometry(0.085, 0.11, 0.14, 10).translate(0, 0.365, 0), 0xffffff),
  peca(new CylinderGeometry(0.06, 0.085, 0.13, 10).translate(0, 0.5, 0), 0xf97316), peca(new CylinderGeometry(0.04, 0.06, 0.08, 10).translate(0, 0.605, 0), 0xffffff),
  peca(new ConeGeometry(0.04, 0.1, 10).translate(0, 0.695, 0), 0xf97316),
])!

/** O carreto da seta: chassi com faixas e o painel preto atrás (−x, de frente para quem vem). */
function carreto() {
  const p = [caixa(0xf59e0b, 4, 0.35, 1.9, 0, 0.75), caixa(0x374151, 1.2, 0.8, 1.4, 1, 1.3), caixa(0x111827, 0.12, 1.5, 2.3, -1.6, 2.35), caixa(0x6b7280, 0.12, 1, 0.12, -1.55, 1.3, 0.7), caixa(0x6b7280, 0.12, 1, 0.12, -1.55, 1.3, -0.7)]
  for (let k = 0; k < 6; k++) p.push(caixa(k % 2 ? 0xffffff : 0xd11a2a, 0.06, 0.3, 0.36, -2.04, 0.75, -0.9 + k * 0.36))
  for (const x of [-1, 0.6]) for (const z of [0.95, -0.95]) p.push(peca(new CylinderGeometry(0.36, 0.36, 0.22, 12).rotateX(Math.PI / 2).translate(x, 0.36, z), 0x18181b))
  return mergeGeometries(p)!
}

/** A retroescavadeira parada na obra. */
function maquina() {
  const amarelo = 0xf5b301, p = [
    caixa(0x27272a, 3.6, 0.8, 0.55, 0, 0.4, 0.95), caixa(0x27272a, 3.6, 0.8, 0.55, 0, 0.4, -0.95), caixa(amarelo, 3, 0.9, 2, -0.3, 1.35), caixa(amarelo, 1.3, 1.5, 1.1, 0.5, 2.4, 0.4),
    caixa(0x1f2937, 1.34, 0.8, 1.14, 0.52, 2.6, 0.4), caixa(0x3f3f46, 0.9, 0.7, 1.6, -1.5, 2),
    peca(new BoxGeometry(3, 0.35, 0.35).rotateZ(0.65).translate(2, 2.6, -0.5), amarelo), peca(new BoxGeometry(2, 0.3, 0.3).rotateZ(-1.1).translate(3.4, 2.6, -0.5), amarelo), caixa(0x52525b, 0.7, 0.6, 0.9, 3.8, 1.4, -0.5),
  ]
  return mergeGeometries(p)!
}

function tela(w: number, h: number, f: (x: CanvasRenderingContext2D) => void) {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h
  f(cv.getContext("2d")!)
  const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace
  return t
}

/** A seta de lâmpadas, apontando para a esquerda da imagem. */
const texSeta = () => tela(256, 160, (x) => {
  x.fillStyle = "#ffb020"
  const bola = (a: number, b: number) => { x.beginPath(); x.arc(a, b, 11, 0, 7); x.fill() }
  for (let k = 0; k < 7; k++) bola(44 + k * 28, 80)
  for (let k = 1; k <= 2; k++) { bola(44 + k * 28, 80 - k * 28); bola(44 + k * 28, 80 + k * 28) }
})

/** Losango laranja: o homem na obra, ou o "!" do acidente. */
const texPlaca = (obra: boolean) => tela(256, 256, (x) => {
  const losango = (r: number) => { x.beginPath(); x.moveTo(128, 128 - r); x.lineTo(128 + r, 128); x.lineTo(128, 128 + r); x.lineTo(128 - r, 128); x.closePath(); x.fill() }
  x.fillStyle = "#111827"; losango(126); x.fillStyle = "#f97316"; losango(114)
  x.fillStyle = "#111827"; x.textAlign = "center"; x.textBaseline = "middle"
  if (obra) {
    x.beginPath(); x.arc(112, 70, 13, 0, 7); x.fill()
    x.strokeStyle = "#111827"; x.lineWidth = 15; x.lineCap = "round"
    x.beginPath(); x.moveTo(110, 92); x.lineTo(122, 128); x.lineTo(98, 166); x.moveTo(122, 128); x.lineTo(138, 166); x.moveTo(112, 98); x.lineTo(146, 118); x.stroke()
    x.lineWidth = 8; x.beginPath(); x.moveTo(132, 96); x.lineTo(172, 152); x.stroke()
    x.beginPath(); x.moveTo(156, 170); x.lineTo(200, 170); x.lineTo(178, 144); x.closePath(); x.fill()
    x.font = "bold 26px system-ui, sans-serif"; x.fillText("OBRAS", 128, 194)
  } else {
    x.font = "bold 130px system-ui, sans-serif"; x.fillText("!", 128, 108)
    x.font = "bold 24px system-ui, sans-serif"; x.fillText("ACIDENTE", 128, 186)
  }
})

export class DesenhoBloqueios {
  readonly grupo = new Group()
  private cones: InstancedMesh
  private carretos: InstancedMesh
  private maquinas: InstancedMesh
  private setas: InstancedMesh
  private placas: { obra: InstancedMesh; acidente: InstancedMesh }
  private postes: InstancedMesh
  private m = new Matrix4()
  private r = new Matrix4()
  private e = new Vector3()
  private p: Pista

  constructor(p: Pista, escuro: boolean) {
    this.p = p
    const Q = BLOQUEIO.quantos
    const liso = new MeshLambertMaterial({ vertexColors: true, ...(escuro ? { emissive: 0x2b2b2b } : {}) })
    const por = (g: BufferGeometry, mat: Material, n: number) => {
      const im = new InstancedMesh(g, mat, n)
      im.instanceMatrix.setUsage(DynamicDrawUsage); im.frustumCulled = false; im.visible = false
      this.grupo.add(im)
      return im
    }
    // o cone é refletivo: de noite ele se vê de longe
    this.cones = por(cone(), escuro ? new MeshBasicMaterial({ vertexColors: true, color: 0xb0b0b0 }) : liso, Q * 32)
    this.carretos = por(carreto(), liso, Q); this.maquinas = por(maquina(), liso, Q)
    this.setas = por(new PlaneGeometry(2.1, 1.31), new MeshBasicMaterial({ map: texSeta(), alphaTest: 0.4, side: DoubleSide }), Q)
    const placa = (obra: boolean) => por(new PlaneGeometry(2.3, 2.3), new MeshBasicMaterial({ map: texPlaca(obra), alphaTest: 0.5, side: DoubleSide, color: escuro ? 0xc8c8c8 : 0xffffff }), Q * 2)
    this.placas = { obra: placa(true), acidente: placa(false) }
    this.postes = por(peca(new BoxGeometry(0.1, 3, 0.1).translate(0, 1.5, -0.08), 0x9ca3af), liso, Q * 2)
  }

  /** Matriz na estrada em `s` e `lado`: +x para a frente da pista. */
  private em(s: number, lado: number, torto = 0): Matrix4 {
    const p = this.p, L = p.comprimento, i = Math.round((((s % L) + L) % L) / L * p.n) % p.n, q = pontoLateral(p, i, lado)
    return this.m.makeRotationY(p.rumo[i] + torto).setPosition(q.x, p.z[i], -q.y)
  }

  private umCone(b: Bloqueio, k: number, n: number) {
    const c = b.cones[k], q = c.caiu
    if (!q) { this.cones.setMatrixAt(n, this.em(c.s, c.lado)); return }
    // saiu voando: anda e gira até parar deitado
    const f = (1 - Math.exp(-1.6 * q.t)) / 1.6, alto = Math.max(0, 3.2 * q.t - 5.5 * q.t * q.t), gira = q.t < 1.2 ? q.t * 9 : Math.PI / 2
    const lado = Math.max(-this.p.muro + 0.3, Math.min(this.p.muro - 0.3, c.lado + q.vl * f))
    this.em(c.s + q.v * f, lado, k)
    this.m.multiply(this.r.makeRotationZ(gira))
    this.m.setPosition(this.e.setFromMatrixPosition(this.m).setY(this.e.y + alto + 0.12))
    this.cones.setMatrixAt(n, this.m)
  }

  /** Um quadro: `s`, onde o jogador está; `t`, o relógio (a seta pisca). */
  desenhar(b: Bloqueios, s: number, t: number) {
    const L = this.p.comprimento, n = { cone: 0, carreto: 0, maquina: 0, seta: 0, obra: 0, acidente: 0, poste: 0 }
    b.lista.forEach((o, k) => {
      const d = difS(o.de - s, L)
      if (d > VISTA || d < -(o.ate - o.de) - 300) return
      for (let c = 0; c < o.cones.length; c++) this.umCone(o, c, n.cone++)
      const fora = Math.sign(o.cones[0].lado) || -1
      if (o.tipo === "obra") {
        const [seta, maq] = [b.solidos[2 * k], b.solidos[2 * k + 1]]
        this.m.makeRotationY(seta.psi).setPosition(seta.x, 0, -seta.y); this.carretos.setMatrixAt(n.carreto++, this.m)
        // o painel fica atrás do carreto; a seta aponta para a faixa livre (de quem vem: esquerda é fora < 0)
        if (Math.floor(t * 2.2) % 2 === 0) {
          this.r.makeRotationY(-Math.PI / 2).scale(this.e.set(fora < 0 ? 1 : -1, 1, 1)).setPosition(-1.68, 2.35, 0)
          this.setas.setMatrixAt(n.seta++, this.m.multiply(this.r))
        }
        this.m.makeRotationY(maq.psi).setPosition(maq.x, 0, -maq.y); this.maquinas.setMatrixAt(n.maquina++, this.m)
      }
      const im = o.tipo === "obra" ? "obra" : "acidente"
      for (const a of BLOQUEIO.placas) {
        this.em(o.de - a, fora * (this.p.muro + 1), -Math.PI / 2)
        this.postes.setMatrixAt(n.poste++, this.m)
        this.placas[im].setMatrixAt(n[im]++, this.m.multiply(this.r.makeTranslation(0, 3.2, 0.02)))
      }
    })
    const fim = (im: InstancedMesh, q: number) => { im.count = q; im.visible = q > 0; if (q) im.instanceMatrix.needsUpdate = true }
    fim(this.cones, n.cone); fim(this.carretos, n.carreto); fim(this.maquinas, n.maquina); fim(this.setas, n.seta)
    fim(this.placas.obra, n.obra); fim(this.placas.acidente, n.acidente); fim(this.postes, n.poste)
  }
}
