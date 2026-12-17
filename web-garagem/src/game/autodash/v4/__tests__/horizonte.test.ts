import { beforeAll, describe, expect, it } from "vitest"
import { Matrix4, Mesh, Scene, Vector3 } from "three"
import { AMBIENTES, ambienteDe } from "../ambiente"
import { mataAoLonge, montarCenario } from "../cenario"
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

// dono, 17/12: "a montanha tá invadindo em vários pontos" (o pé largo começava dentro da pista)
describe("os morros ficam fora da pista em todos os mapas", () => {
  // sem navegador: um canvas de mentira (as placas e texturas só desenham nele)
  beforeAll(() => {
    const ctx = new Proxy({}, { get: (_t, k) => (k === "measureText" ? () => ({ width: 100 }) : k === "createRadialGradient" || k === "createLinearGradient" ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true })
    ;(globalThis as unknown as { document: unknown }).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
  })
  for (const def of PISTAS) {
    it(def.id, () => {
      const p = montarPista(def), { cx, cy } = caixa(p), s = new Scene()
      montarCenario(s, p, () => 0, ambienteDe(p), 0x4f7a38)
      let longe = 0
      for (let i = 0; i < p.n; i++) longe = Math.max(longe, Math.hypot(p.x[i] - cx, p.y[i] - cy))
      if (ambienteDe(p).silhueta === "predios") return
      const morro = s.children.filter((o): o is Mesh => o instanceof Mesh && o.name === "morros")
      expect(morro.length).toBeGreaterThan(0)
      for (const m of morro) {
        const P = m.geometry.getAttribute("position")
        for (let k = 0; k < P.count; k++) {
          expect(Math.hypot(P.getX(k) - cx, -P.getZ(k) - cy)).toBeGreaterThan(longe + p.muro + 60)
        }
      }
    })
  }
})
