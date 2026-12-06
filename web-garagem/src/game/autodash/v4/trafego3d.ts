// AutoDash V4 — desenho do trânsito (estudo 10-trafego.md): todos os carros de rua em duas
// chamadas de desenho, não importa quantos sejam. Uma `InstancedMesh` para a carroceria
// (caixa baixa, cabine e lanternas numa geometria, cor por vértice vezes a cor do carro) e
// uma para as rodas (quatro por carro). O carro do rival custa 8 chamadas: dez de rua assim
// custariam 80, e o teto do quadro é 150 (estudo 04).
import {
  BoxGeometry, type BufferGeometry, Color, CylinderGeometry, DynamicDrawUsage, Float32BufferAttribute, Group, InstancedMesh, Matrix4, MeshLambertMaterial, Quaternion, Vector3,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { CARRO_RUA } from "./trafego"

/** As cores dos carros de rua (as do trânsito do 2D, traffic/types.ts:40). */
export const CORES_TRANSITO = [0x64748b, 0x0ea5e9, 0x84cc16, 0xec4899, 0xeab308, 0xe2e8f0, 0x7c3aed, 0xb45309]

const RODA = 0.32 // m de raio

/** Uma caixa com uma cor em todos os vértices, posta em (x, y, z) do carro (x à frente, z à direita). */
function caixa(c: number, l: number, h: number, w: number, x: number, y: number, z = 0): BufferGeometry {
  const g = new BoxGeometry(l, h, w).toNonIndexed()
  g.translate(x, y, z)
  const cor = new Color(c), n = g.getAttribute("position").count, a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) { a[i * 3] = cor.r; a[i * 3 + 1] = cor.g; a[i * 3 + 2] = cor.b }
  g.setAttribute("color", new Float32BufferAttribute(a, 3))
  g.deleteAttribute("uv")
  return g
}

/** A carroceria de um carro de rua: sedã baixo, cabine com vidro escuro e lanternas. */
function carroceria(): BufferGeometry {
  const L = CARRO_RUA.comprimento, W = CARRO_RUA.largura
  return mergeGeometries([
    caixa(0xffffff, L, 0.62, W, 0, RODA + 0.22),                         // corpo
    caixa(0x2a2f38, L * 0.48, 0.5, W * 0.86, -L * 0.06, RODA + 0.78),    // cabine (vidro)
    caixa(0xffffff, L * 0.4, 0.06, W * 0.84, -L * 0.06, RODA + 1.05),    // teto
    caixa(0xff2a2a, 0.06, 0.14, 0.42, -L / 2 - 0.02, RODA + 0.36, W / 2 - 0.3),  // lanterna
    caixa(0xff2a2a, 0.06, 0.14, 0.42, -L / 2 - 0.02, RODA + 0.36, -W / 2 + 0.3),
    caixa(0xfff6d0, 0.06, 0.12, 0.38, L / 2 + 0.02, RODA + 0.36, W / 2 - 0.3),   // farol
    caixa(0xfff6d0, 0.06, 0.12, 0.38, L / 2 + 0.02, RODA + 0.36, -W / 2 + 0.3),
  ])!
}

/** O trânsito na cena: duas malhas instanciadas. */
export class DesenhoTransito {
  readonly grupo = new Group()
  private corpo: InstancedMesh
  private rodas: InstancedMesh
  private m = new Matrix4()
  private r = new Matrix4()
  private q = new Quaternion()
  private eixo = new Vector3(1, 0, 0)
  /** Onde ficam as quatro rodas no carro (x à frente, z à direita). */
  private cantos: [number, number][]

  constructor(cores: readonly number[]) {
    const n = Math.max(1, cores.length)
    this.corpo = new InstancedMesh(carroceria(), new MeshLambertMaterial({ vertexColors: true }), n)
    const roda = new CylinderGeometry(RODA, RODA, 0.24, 10)
    roda.rotateX(Math.PI / 2) // eixo da roda de lado (z)
    this.rodas = new InstancedMesh(roda, new MeshLambertMaterial({ color: 0x18181b }), n * 4)
    for (const im of [this.corpo, this.rodas]) {
      im.instanceMatrix.setUsage(DynamicDrawUsage)
      // as instâncias andam pela pista toda: a esfera de corte de uma vez só não vale
      im.frustumCulled = false
    }
    cores.forEach((c, k) => this.corpo.setColorAt(k, new Color(c)))
    if (this.corpo.instanceColor) this.corpo.instanceColor.needsUpdate = true
    this.corpo.count = cores.length; this.rodas.count = cores.length * 4
    const a = CARRO_RUA.a, b = CARRO_RUA.b, w = CARRO_RUA.largura / 2 - 0.12
    this.cantos = [[a, w], [a, -w], [-b, w], [-b, -w]]
    this.grupo.add(this.corpo, this.rodas)
  }

  /**
   * Põe o carro `k` na pose `pose` (a matriz do carro no mundo, já assentada no chão), com as
   * rodas girando `giro` rad e as da frente esterçando `esterco` rad.
   */
  posar(k: number, pose: Matrix4, giro: number, esterco: number) {
    this.corpo.setMatrixAt(k, pose)
    for (let j = 0; j < 4; j++) {
      const [x, z] = this.cantos[j]
      this.q.setFromAxisAngle(this.eixo.set(0, 1, 0), j < 2 ? esterco : 0)
      this.r.makeRotationFromQuaternion(this.q)
      this.m.makeRotationZ(giro).premultiply(this.r).setPosition(x, RODA, z)
      this.rodas.setMatrixAt(k * 4 + j, this.m.premultiply(pose))
    }
  }

  /** Avisa o Three que as matrizes mudaram (uma vez por quadro). */
  pronto() {
    this.corpo.instanceMatrix.needsUpdate = true
    this.rodas.instanceMatrix.needsUpdate = true
  }
}
