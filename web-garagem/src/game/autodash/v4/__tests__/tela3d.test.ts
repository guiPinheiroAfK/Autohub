// A tela em cima do muro (dono, 15/12): sobre o muro dos dois lados, inclinada para a pista, e
// aberta onde o muro dá lugar às garagens.
import { Vector3 } from "three"
import { describe, expect, it } from "vitest"
import { naFrenteDasGaragens } from "../pit"
import { PISTAS, montarPista, projetar } from "../pista"
import { TELA_MURO, geometriaDaTela } from "../tela3d"

describe("tela em cima do muro", () => {
  const p = montarPista(PISTAS[0]), passo = p.comprimento / p.n, pit = p.pit!
  const temMuro = (i: number, lado: number) => pit.lado !== lado || !naFrenteDasGaragens(pit, i * passo, lado, 0)
  const { tela, postes } = geometriaDaTela(p, temMuro)
  const P = tela.getAttribute("position").array as Float32Array

  it("do alto do muro até 2,8 m acima dele, com o alto mais perto da pista", () => {
    for (const q of postes.slice(0, 40)) {
      expect(q.topo.y - q.pe.y).toBeCloseTo(TELA_MURO.alto + 0.13, 5)
      const pe = projetar(p, q.pe.x, -q.pe.z), topo = projetar(p, q.topo.x, -q.topo.z)
      expect(Math.abs(topo.lado)).toBeLessThan(Math.abs(pe.lado))
      expect(Math.abs(pe.lado)).toBeCloseTo(p.muro, 0)
    }
  })

  it("postes a cada ~5 m, dos dois lados", () => {
    const n = postes.length, esperado = (2 * p.comprimento) / TELA_MURO.poste
    expect(n).toBeGreaterThan(esperado * 0.8)
    expect(n).toBeLessThan(esperado * 1.05)
  })

  it("na frente das garagens não tem tela (é a porta delas)", () => {
    const v = new Vector3()
    for (let k = 0; k < P.length; k += 3) {
      v.set(P[k], P[k + 1], P[k + 2])
      const q = projetar(p, v.x, -v.z)
      expect(naFrenteDasGaragens(pit, q.s, q.lado, -1)).toBe(false)
    }
  })
})
