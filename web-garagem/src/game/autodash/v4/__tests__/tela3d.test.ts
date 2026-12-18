// A tela em cima do muro (dono, 15/12): sobre o muro dos dois lados, dobrada no alto para a pista, e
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

  it("de pé sobre o muro até a dobra e, no alto, o braço entortado para dentro da pista (dono, 18/12)", () => {
    const a = (TELA_MURO.angulo * Math.PI) / 180
    for (const q of postes.slice(0, 40)) {
      expect(q.joelho.y - q.pe.y).toBeCloseTo(TELA_MURO.alto + 0.05, 5)
      expect(q.topo.y - q.pe.y).toBeCloseTo(TELA_MURO.alto + TELA_MURO.dobra * Math.cos(a) + 0.13, 5)
      const pe = projetar(p, q.pe.x, -q.pe.z), joelho = projetar(p, q.joelho.x, -q.joelho.z), topo = projetar(p, q.topo.x, -q.topo.z)
      expect(Math.abs(pe.lado)).toBeCloseTo(p.muro, 0)
      expect(Math.abs(joelho.lado)).toBeCloseTo(Math.abs(pe.lado), 1) // a parte de baixo é de pé
      expect(Math.abs(pe.lado) - Math.abs(topo.lado)).toBeCloseTo(TELA_MURO.dobra * Math.sin(a), 1) // o braço entra na pista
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
