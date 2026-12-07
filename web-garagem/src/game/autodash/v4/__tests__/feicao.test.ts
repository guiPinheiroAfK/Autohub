// A feição de cada carro (feicao.ts, 06/12 noite: "parece tudo igual"): cada inspiração com o
// seu jeito, os vidros por cima da cabine pintada, as luzes coladas na lataria e o afinamento
// que só mexe na largura.
import { describe, expect, it } from "vitest"
import { BoxGeometry, type BufferGeometry } from "three"
import { CARROS } from "../carros"
import { feicao, moldador, naBorda, vidros } from "../feicao"
import { CORES, FORMAS, FORMA_DO_CARRO, formaDoCarro } from "../visual"

const caixa = (g: BufferGeometry) => { g.computeBoundingBox(); return g.boundingBox! }

describe("feição dos carros", () => {
  it("cada carro tem uma forma e um estilo só seus", () => {
    const formas = CARROS.map((c) => formaDoCarro(c.id))
    expect(new Set(formas).size).toBe(CARROS.length)
    const estilos = FORMAS.filter((f) => Object.values(FORMA_DO_CARRO).includes(f.id)).map((f) => `${f.estilo.farol}/${f.estilo.lanterna}`)
    expect(new Set(estilos).size).toBe(estilos.length) // nenhum par de farol e lanterna repetido
    expect(new Set(FORMAS.map((f) => f.estilo.lanterna)).size).toBe(FORMAS.length) // de trás, cada um tem a sua lanterna
  })

  it("a cabine pintada leva vidro dos dois lados e na frente; a bolha do protótipo não precisa", () => {
    for (const c of CARROS) {
      const forma = FORMAS.find((f) => f.id === formaDoCarro(c.id))!, Wc = c.def.largura * forma.larguraCorpo
      const v = vidros(forma, c.def.comprimento, 0, Wc)
      if (forma.estilo.cabineVidro) continue
      expect(v.length, c.id).toBeGreaterThanOrEqual(4) // para-brisa, vigia e uma janela de cada lado
      const zs = v.map((g) => caixa(g)).filter((b) => b.max.z - b.min.z < 0.01).map((b) => Math.sign(b.max.z))
      expect(zs, c.id).toContain(1); expect(zs, c.id).toContain(-1)
      for (const g of v) { const b = caixa(g); expect(Math.max(-b.min.z, b.max.z), c.id).toBeLessThanOrEqual((Wc * forma.larguraCabine) / 2 + 0.01) }
    }
  })

  it("faróis na frente, lanternas atrás, tudo dentro da largura da carroceria", () => {
    for (const c of CARROS) {
      const forma = FORMAS.find((f) => f.id === formaDoCarro(c.id))!, L = c.def.comprimento, Wc = c.def.largura * forma.larguraCorpo
      const fe = feicao(forma, L, 0, Wc, CORES, true)
      expect(fe.farois.length, c.id).toBeGreaterThan(0)
      expect(fe.lanternas.length, c.id).toBeGreaterThan(0)
      expect(fe.escapes.length, c.id).toBeGreaterThan(0)
      for (const g of fe.farois) { const b = caixa(g); expect(b.min.x, c.id).toBeGreaterThan(L * 0.2); expect(b.max.z, c.id).toBeLessThanOrEqual(Wc / 2 + 1e-6) }
      for (const g of fe.lanternas) { const b = caixa(g); expect(b.max.x, c.id).toBeLessThan(-L * 0.4); expect(b.max.z, c.id).toBeLessThanOrEqual(Wc / 2 + 1e-6) }
    }
  })

  it("naBorda acha a frente e a traseira do perfil, com a normal para fora", () => {
    const quadrado = [[0.5, 0], [0.5, 1], [-0.5, 1], [-0.5, 0]] as const
    expect(naBorda(quadrado, 4, 1, 0.5)).toEqual({ x: 2, nx: 1, ny: -0 })
    const t = naBorda(quadrado, 4, -1, 0.5)!
    expect(t.x).toBe(-2); expect(t.nx).toBe(-1)
    expect(naBorda(quadrado, 4, 1, 2)).toBeNull()
  })

  it("o afinamento só encolhe a largura, e mais no bico que no meio", () => {
    const forma = FORMAS.find((f) => f.id === formaDoCarro("carcara"))!
    const molda = moldador(forma, 4.4, 0)
    const meio = molda(new BoxGeometry(0.1, 0.1, 1).translate(0, 0.4, 0)), bico = molda(new BoxGeometry(0.1, 0.1, 1).translate(2.15, 0.4, 0))
    const bm = caixa(meio), bb = caixa(bico)
    expect(bm.max.z).toBeCloseTo(0.5, 5)
    expect(bb.max.z).toBeLessThan(0.5 * (1 - forma.estilo.afina.nariz * 0.8))
    expect(bb.max.x).toBeCloseTo(2.2, 5); expect(bb.max.y).toBeCloseTo(0.45, 5)
  })
})
