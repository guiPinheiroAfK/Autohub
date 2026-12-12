// AutoDash V4 — desenho do trânsito (trafego.ts): todos os veículos de rua em poucas chamadas de
// desenho, não importa quantos sejam. Uma `InstancedMesh` por tipo de carroceria (carro,
// caminhão, ônibus: caixas numa geometria, cor por vértice vezes a cor do veículo) e uma para
// as rodas. Cada vaga do trânsito desenha no tipo que tem agora e some dos outros (matriz zero);
// a reserva (fora da pista) some de todos.
import {
  BoxGeometry, type BufferGeometry, Color, CylinderGeometry, DynamicDrawUsage, Float32BufferAttribute, Group, InstancedMesh, Matrix4, MeshBasicMaterial, MeshLambertMaterial, Quaternion, Vector3,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { CAMINHAO, CARRO_RUA, ONIBUS, type TipoVeiculo } from "./trafego"

/** As cores dos carros de rua (as do trânsito do 2D, traffic/types.ts:40). */
export const CORES_TRANSITO = [0x64748b, 0x0ea5e9, 0x84cc16, 0xec4899, 0xeab308, 0xe2e8f0, 0x7c3aed, 0xb45309]
/** As cabines dos caminhões e as faixas dos ônibus. */
const CORES_PESADO = [0xd11a2a, 0x1d4ed8, 0xf8fafc, 0x15803d, 0xf59e0b, 0x334155, 0x0e7490, 0x9a3412]

const RODA = 0.32 // m de raio (carro)
const RODA_PESADO = 0.5
/** Altura (m) das lanternas e faróis de cada tipo. */
export const ALTURA_LUZ: Record<TipoVeiculo, number> = { carro: RODA + 0.36, caminhao: RODA_PESADO + 0.45, onibus: RODA_PESADO + 0.65 }

/** Uma caixa com uma cor em todos os vértices, posta em (x, y, z) do veículo (x à frente, z à direita). */
function caixa(c: number, l: number, h: number, w: number, x: number, y: number, z = 0): BufferGeometry {
  const g = new BoxGeometry(l, h, w).toNonIndexed()
  g.translate(x, y, z)
  const cor = new Color(c), n = g.getAttribute("position").count, a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) { a[i * 3] = cor.r; a[i * 3 + 1] = cor.g; a[i * 3 + 2] = cor.b }
  g.setAttribute("color", new Float32BufferAttribute(a, 3))
  g.deleteAttribute("uv")
  return g
}

/** Lanternas e faróis nas pontas (vermelho atrás, amarelado na frente); `fora` m a mais para fora. */
function luzes(L0: number, W: number, y: number, fora = 0): BufferGeometry[] {
  const L = L0 + 2 * fora
  return [
    caixa(0xff2a2a, 0.06, 0.14, 0.42, -L / 2 - 0.02, y, W / 2 - 0.3), caixa(0xff2a2a, 0.06, 0.14, 0.42, -L / 2 - 0.02, y, -W / 2 + 0.3),
    caixa(0xfff6d0, 0.06, 0.12, 0.38, L / 2 + 0.02, y, W / 2 - 0.3), caixa(0xfff6d0, 0.06, 0.12, 0.38, L / 2 + 0.02, y, -W / 2 + 0.3),
  ]
}

/** O sedã: corpo baixo, cabine com vidro escuro e lanternas. Branco onde pega a cor do carro. */
function carroceria(): BufferGeometry {
  const L = CARRO_RUA.comprimento, W = CARRO_RUA.largura
  return mergeGeometries([
    caixa(0xffffff, L, 0.62, W, 0, RODA + 0.22),
    caixa(0x2a2f38, L * 0.48, 0.5, W * 0.86, -L * 0.06, RODA + 0.78),
    caixa(0xffffff, L * 0.4, 0.06, W * 0.84, -L * 0.06, RODA + 1.05),
    ...luzes(L, W, ALTURA_LUZ.carro),
  ])!
}

/** O caminhão: cabine na cor dele e baú branco comprido, para-choque e chassi escuros. */
function caminhao(): BufferGeometry {
  const L = CAMINHAO.comprimento, W = CAMINHAO.largura, cab = 2.3, y0 = RODA_PESADO + 0.35
  return mergeGeometries([
    caixa(0x1f2937, L, 0.35, W * 0.8, 0, RODA_PESADO + 0.1),                       // chassi
    caixa(0xffffff, cab, 2.0, W, L / 2 - cab / 2, y0 + 1.0),                         // cabine (cor)
    caixa(0x2a2f38, 0.08, 0.8, W * 0.86, L / 2 + 0.01, y0 + 1.45),                   // para-brisa
    caixa(0xe5e7eb, L - cab - 0.4, 2.7, W, -cab / 2 - 0.2, y0 + 1.35),               // baú
    caixa(0x9ca3af, L - cab - 0.5, 0.25, W + 0.02, -cab / 2 - 0.2, y0 + 0.2),        // faixa do baú
    ...luzes(L, W, ALTURA_LUZ.caminhao),
  ])!
}

/** O ônibus: caixa comprida na cor da empresa, faixa de janelas escuras e para-brisa. */
function onibus(): BufferGeometry {
  const L = ONIBUS.comprimento, W = ONIBUS.largura, y0 = RODA_PESADO + 0.3
  return mergeGeometries([
    caixa(0xf1f5f9, L, 2.9, W, 0, y0 + 1.45),                                        // corpo claro
    caixa(0xffffff, L + 0.02, 0.5, W + 0.02, 0, y0 + 0.5),                           // saia (cor da empresa)
    caixa(0x1f2937, L * 0.86, 0.9, W + 0.02, -L * 0.04, y0 + 2.05),                  // janelas
    caixa(0x2a2f38, 0.08, 1.3, W * 0.9, L / 2 + 0.01, y0 + 1.9),                     // para-brisa
    caixa(0xffffff, L + 0.02, 0.18, W + 0.02, 0, y0 + 1.3),                          // faixa (cor)
    ...luzes(L, W, ALTURA_LUZ.onibus),
  ])!
}

const ZERO = new Matrix4().makeScale(0, 0, 0)
const TIPOS: readonly TipoVeiculo[] = ["carro", "caminhao", "onibus"]

/** O trânsito na cena: uma malha instanciada por tipo e as rodas. */
export class DesenhoTransito {
  readonly grupo = new Group()
  private corpos: Record<TipoVeiculo, InstancedMesh>
  private rodas: InstancedMesh
  /** De noite, as lanternas e os faróis acesos (cor própria), por cima dos da carroceria. */
  private luzes: Record<TipoVeiculo, InstancedMesh> | null = null
  private m = new Matrix4()
  private r = new Matrix4()
  private q = new Quaternion()
  private eixo = new Vector3(0, 1, 0)
  private cor = new Color()
  private esc = new Vector3()
  /** Onde ficam as quatro rodas de cada tipo (x à frente, z à direita) e o raio. */
  private cantos: Record<TipoVeiculo, { c: [number, number][]; raio: number }>

  readonly vagas: number

  constructor(vagas: number, escuro = false) {
    this.vagas = vagas
    const n = Math.max(1, vagas)
    const mat = () => new MeshLambertMaterial({ vertexColors: true })
    this.corpos = { carro: new InstancedMesh(carroceria(), mat(), n), caminhao: new InstancedMesh(caminhao(), mat(), n), onibus: new InstancedMesh(onibus(), mat(), n) }
    const roda = new CylinderGeometry(1, 1, 0.26, 12)
    roda.rotateX(Math.PI / 2) // eixo da roda de lado (z)
    this.rodas = new InstancedMesh(roda, new MeshLambertMaterial({ color: 0x18181b }), n * 4)
    if (escuro) {
      const acesa = new MeshBasicMaterial({ vertexColors: true })
      const de = (t: TipoVeiculo, d: typeof CARRO_RUA) => new InstancedMesh(mergeGeometries(luzes(d.comprimento, d.largura, ALTURA_LUZ[t], 0.02))!, acesa, n)
      this.luzes = { carro: de("carro", CARRO_RUA), caminhao: de("caminhao", CAMINHAO), onibus: de("onibus", ONIBUS) }
    }
    for (const im of [...Object.values(this.corpos), this.rodas, ...Object.values(this.luzes ?? {})]) {
      im.instanceMatrix.setUsage(DynamicDrawUsage)
      // as instâncias andam pela pista toda: a esfera de corte de uma vez só não vale
      im.frustumCulled = false
      for (let k = 0; k < im.count; k++) im.setMatrixAt(k, ZERO)
      this.grupo.add(im)
    }
    for (const t of TIPOS) { for (let k = 0; k < n; k++) this.corpos[t].setColorAt(k, this.cor.setHex(0xffffff)) }
    const de = (d: typeof CARRO_RUA, raio: number, dentro: number) => ({ c: [[d.a, d.largura / 2 - dentro], [d.a, -d.largura / 2 + dentro], [-d.b, d.largura / 2 - dentro], [-d.b, -d.largura / 2 + dentro]] as [number, number][], raio })
    this.cantos = { carro: de(CARRO_RUA, RODA, 0.12), caminhao: de(CAMINHAO, RODA_PESADO, 0.2), onibus: de(ONIBUS, RODA_PESADO, 0.2) }
  }

  /**
   * Põe a vaga `k` (do `tipo`, na `cor`) na pose `pose` (a matriz no mundo, já assentada no
   * chão), com as rodas girando `giro` rad e as da frente esterçando `esterco` rad.
   */
  posar(k: number, tipo: TipoVeiculo, cor: number, pose: Matrix4, giro: number, esterco: number) {
    for (const t of TIPOS) { const m = t === tipo ? pose : ZERO; this.corpos[t].setMatrixAt(k, m); this.luzes?.[t].setMatrixAt(k, m) }
    this.corpos[tipo].setColorAt(k, this.cor.setHex(tipo === "carro" ? CORES_TRANSITO[cor % CORES_TRANSITO.length] : CORES_PESADO[cor % CORES_PESADO.length]))
    const { c, raio } = this.cantos[tipo]
    for (let j = 0; j < 4; j++) {
      const [x, z] = c[j]
      this.q.setFromAxisAngle(this.eixo, j < 2 ? esterco : 0)
      this.r.makeRotationFromQuaternion(this.q)
      this.m.makeRotationZ(giro).premultiply(this.r).scale(this.esc.set(raio, raio, 1)).setPosition(x, raio, z)
      this.rodas.setMatrixAt(k * 4 + j, this.m.premultiply(pose))
    }
  }

  /** A vaga `k` some (reserva, fora da pista). */
  esconder(k: number) {
    for (const t of TIPOS) { this.corpos[t].setMatrixAt(k, ZERO); this.luzes?.[t].setMatrixAt(k, ZERO) }
    for (let j = 0; j < 4; j++) this.rodas.setMatrixAt(k * 4 + j, ZERO)
  }

  /** Avisa o Three que as matrizes e as cores mudaram (uma vez por quadro). */
  pronto() {
    for (const t of TIPOS) {
      this.corpos[t].instanceMatrix.needsUpdate = true
      if (this.luzes) this.luzes[t].instanceMatrix.needsUpdate = true
      if (this.corpos[t].instanceColor) this.corpos[t].instanceColor!.needsUpdate = true
    }
    this.rodas.instanceMatrix.needsUpdate = true
  }
}
