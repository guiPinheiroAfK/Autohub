// AutoDash V4 — a linha de corrida pintada na pista (saiu do render3d.ts, 22/12).
import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Mesh, MeshBasicMaterial, type Scene } from "three"
import { type Carro, type CarroDef, G, aderencia, velocidade } from "./carro"
import { linhaGuardada, perfilGuardado } from "./linha"
import type { Pista } from "./pista"

/**
 * Linha de corrida pintada na pista. A cor diz o que fazer agora, pela velocidade
 * de quem joga: verde dá para ir, amarelo é frear logo, vermelho é frear já (a freada
 * que falta para chegar à velocidade daquele trecho passa do que o pneu dá). Some
 * atrás do carro e esmaece longe.
 */
// vermelho a 60% da freada possível: sobra margem para o tempo de reação (no vídeo da
// rodada 5, com o vermelho a 85%, quem freava no vermelho ainda entrava rápido)
// `fator`: fração da aderência na velocidade de cada trecho. 0,92 sem vento passava limpo;
// com o vento do jogo o piloto dos testes a 92% (e até a 89%) escapava de frente no
// Curvão com vento a favor (a asa perde carga). A 88% fez 8 voltas limpas.
const LINHA = { largura: 1.3, alcance: 380, some: 260, freadaBoa: 0.35, freadaLimite: 0.6, fator: 0.88 }

export class LinhaDeCorrida {
  readonly mesh: Mesh
  private cor: BufferAttribute
  /** m/s alvo em cada metro da linha. */
  private vel: Float64Array
  private pista: Pista

  constructor(scene: Scene, p: Pista, def: CarroDef) {
    this.pista = p
    const t = linhaGuardada(p), N = p.n
    this.vel = perfilGuardado(t, def, LINHA.fator)
    const pos = new Float32Array(N * 2 * 3), idx: number[] = []
    for (let i = 0; i < N; i++) {
      const a = (i - 1 + N) % N, b = (i + 1) % N
      const dx = t.x[b] - t.x[a], dy = t.y[b] - t.y[a], l = Math.hypot(dx, dy) || 1
      const ox = -dy / l * LINHA.largura / 2, oy = dx / l * LINHA.largura / 2
      const h = p.z[i] + 0.035
      pos.set([t.x[i] + ox, h, -(t.y[i] + oy), t.x[i] - ox, h, -(t.y[i] - oy)], i * 6)
      const j = (i + 1) % N
      idx.push(2 * i, 2 * j, 2 * i + 1, 2 * j, 2 * j + 1, 2 * i + 1)
    }
    const g = new BufferGeometry()
    g.setAttribute("position", new BufferAttribute(pos, 3))
    this.cor = new BufferAttribute(new Float32Array(N * 2 * 4), 4)
    this.cor.setUsage(DynamicDrawUsage)
    g.setAttribute("color", this.cor)
    g.setIndex(idx)
    this.mesh = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 }))
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = -1 // a sombra dos carros passa por cima da linha (estudo 05)
    scene.add(this.mesh)
  }

  /** Pinta a linha à frente do carro (índice `i` da pista) pela velocidade atual; `mostra` false a esconde. */
  pintar(c: Carro, i: number, mostra: boolean) {
    this.mesh.visible = mostra
    if (!mostra) return
    const N = this.pista.n, cor = this.cor.array as Float32Array, v = velocidade(c)
    const aMax = aderencia(c.def, v), inc = this.pista.inclina
    cor.fill(0)
    for (let d = 2; d < LINHA.alcance; d++) {
      const j = (i + d) % N, vt = this.vel[j]
      // freada que falta para chegar a `vt` em `d` metros, em fração do que o pneu dá
      // (morro abaixo o pneu freia menos; morro acima, mais)
      const precisa = v > vt ? (v * v - vt * vt) / (2 * d) / Math.max(1, aMax + G * inc[j]) : 0
      let r: number, gg: number, b: number
      if (precisa < LINHA.freadaBoa) { const f = precisa / LINHA.freadaBoa; r = 0.2 + 0.75 * f; gg = 0.85; b = 0.3 * (1 - f) }
      else if (precisa < LINHA.freadaLimite) { r = 0.98; gg = 0.8 - 0.5 * (precisa - LINHA.freadaBoa) / (LINHA.freadaLimite - LINHA.freadaBoa); b = 0.1 }
      else { r = 0.95; gg = 0.15; b = 0.12 }
      const alfa = (d < 8 ? d / 8 : 1) * (d > LINHA.some ? 1 - (d - LINHA.some) / (LINHA.alcance - LINHA.some) : 1) * 0.75
      // sem array novo por metro (era ~20% do lixo por quadro)
      const o = j * 8
      cor[o] = cor[o + 4] = r; cor[o + 1] = cor[o + 5] = gg; cor[o + 2] = cor[o + 6] = b; cor[o + 3] = cor[o + 7] = alfa
    }
    this.cor.needsUpdate = true
  }
}
