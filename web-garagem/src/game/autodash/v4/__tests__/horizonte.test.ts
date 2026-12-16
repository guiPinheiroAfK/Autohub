import { describe, expect, it } from "vitest"
import { Matrix4, Vector3 } from "three"
import { AMBIENTES } from "../ambiente"
import { mataAoLonge } from "../cenario"
import { caixa, livre } from "../cenario-pecas"
import { morros } from "../cenario-ceu"
import { PISTAS, montarPista } from "../pista"

// dono, 16/12: "o fundo fundo (além do cenário principal) é aquele verde plano eterno"
describe("horizonte", () => {
  const p = montarPista(PISTAS[0]), { cx, cy, raio } = caixa(p)
  it("a mata ao longe tem centenas de árvores e nenhuma perto da pista", () => {
    const m = mataAoLonge(p, () => 0, AMBIENTES.dia, () => false, raio + 40, raio + 700, cx, cy)
    expect(m.count).toBeGreaterThan(300)
    const M = new Matrix4(), v = new Vector3()
    for (let k = 0; k < m.count; k++) {
      m.getMatrixAt(k, M); v.setFromMatrixPosition(M)
      expect(livre(p, v.x, -v.z, p.muro + 55)).toBe(true)
    }
  })
  it("o morro com pé começa no chão e sobe até o cume", () => {
    const g = morros(cx, cy, 1100, 0x445566, 200, 11, 0, false, { cor: 0x336633, largura: 300 }).geometry
    const P = g.getAttribute("position")
    let min = Infinity, max = -Infinity
    for (let k = 0; k < P.count; k++) { min = Math.min(min, P.getY(k)); max = Math.max(max, P.getY(k)) }
    expect(min).toBeLessThan(0)
    expect(max).toBeGreaterThan(100)
    expect(g.getAttribute("color")).toBeTruthy()
  })
})
