// AutoDash V4 — desenho dos sinais (sinais.ts): setas, alerta, piscada de farol, freio e ré de
// todos os carros em dois `Points` (pequenos e grandes), refeitos a cada quadro em coordenadas do
// mundo. Sem nada aceso não há chamada de desenho; com dez carros piscando são as mesmas duas.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Group, type Matrix4, NormalBlending, Points, PointsMaterial, type Texture, Vector3 } from "three"
import type { Sinais } from "./sinais"

const COR = { seta: new Color(0xffa31a), farol: new Color(0xfff6dc), freio: new Color(0xff2418), re: new Color(0xf4f7ff), vermelho: new Color(0xff2030), azul: new Color(0x2f6bff) }

/** Um monte de pontos que se enche a cada quadro. */
class Monte {
  readonly pontos: Points
  private n = 0
  private readonly max: number
  private readonly pos: BufferAttribute
  private readonly cor: BufferAttribute
  constructor(max: number, tamanho: number, mapa: Texture, escuro: boolean) {
    this.max = max
    this.pos = new BufferAttribute(new Float32Array(max * 3), 3).setUsage(DynamicDrawUsage)
    this.cor = new BufferAttribute(new Float32Array(max * 3), 3).setUsage(DynamicDrawUsage)
    const g = new BufferGeometry()
    g.setAttribute("position", this.pos); g.setAttribute("color", this.cor)
    // de dia a luz somada some na lataria clara: lá o ponto cobre em vez de somar
    this.pontos = new Points(g, new PointsMaterial({ map: mapa, vertexColors: true, size: tamanho, sizeAttenuation: true, transparent: true, depthWrite: false, blending: escuro ? AdditiveBlending : NormalBlending }))
    this.pontos.frustumCulled = false; this.pontos.visible = false
  }
  zerar() { this.n = 0 }
  por(p: Vector3, c: Color) {
    if (this.n >= this.max) return
    this.pos.setXYZ(this.n, p.x, p.y, p.z); this.cor.setXYZ(this.n, c.r, c.g, c.b)
    this.n++
  }
  pronto() {
    this.pontos.visible = this.n > 0
    this.pontos.geometry.setDrawRange(0, this.n)
    if (this.n) { this.pos.needsUpdate = true; this.cor.needsUpdate = true }
  }
}

/** Medidas de quem sinaliza (m): comprimento, largura e altura das luzes. */
export interface CaixaLuz { comprimento: number; largura: number; altura: number }

export class LuzesSinais {
  readonly grupo = new Group()
  private pequenos: Monte
  private grandes: Monte
  private v = new Vector3()

  constructor(carros: number, mapa: Texture, escuro: boolean) {
    this.pequenos = new Monte(Math.max(1, carros) * 8, 0.7, mapa, escuro)
    this.grandes = new Monte(Math.max(1, carros) * 2, 2.4, mapa, escuro)
    this.grupo.add(this.pequenos.pontos, this.grandes.pontos)
  }

  comecar() { this.pequenos.zerar(); this.grandes.zerar() }

  /**
   * As luzes de um carro na pose `m` (x à frente, z à direita). `aceso`: a fase das que piscam
   * agora. `freio` e `re` só para quem não tem lanterna própria que acende (o trânsito).
   */
  carro(m: Matrix4, c: CaixaLuz, s: Sinais, aceso: boolean, freio = false, re = false) {
    const x = c.comprimento / 2 + 0.06, z = c.largura / 2 - 0.16, y = c.altura
    const por = (monte: Monte, px: number, pz: number, cor: Color) => monte.por(this.v.set(px, y, pz).applyMatrix4(m), cor)
    if (aceso) for (const lado of [1, -1] as const) {
      if (!s.alerta && s.seta !== lado) continue
      por(this.pequenos, x, -lado * z, COR.seta); por(this.pequenos, -x, -lado * z, COR.seta)
    }
    if (s.farol) { por(this.grandes, x, z - 0.2, COR.farol); por(this.grandes, x, 0.2 - z, COR.farol) }
    if (freio) { por(this.pequenos, -x, z - 0.14, COR.freio); por(this.pequenos, -x, 0.14 - z, COR.freio) }
    if (re) { por(this.pequenos, -x, z - 0.45, COR.re); por(this.pequenos, -x, 0.45 - z, COR.re) }
  }

  /** O giroflex da viatura: vermelho e azul, um de cada vez, em cima do teto. `t` em s. */
  giroflex(m: Matrix4, altura: number, t: number) {
    const f = Math.floor(t * 7) % 4
    if (f < 2) this.grandes.por(this.v.set(-0.15, altura, -0.42).applyMatrix4(m), COR.vermelho)
    else this.grandes.por(this.v.set(-0.15, altura, 0.42).applyMatrix4(m), COR.azul)
  }

  pronto() { this.pequenos.pronto(); this.grandes.pronto() }
}
