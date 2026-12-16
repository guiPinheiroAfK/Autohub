import { describe, expect, it } from "vitest"
import { PISTAS, montarPista } from "../pista"
import { PIT, pitDa, temMureta } from "../pit"
import { asaNaTroca } from "../modelo"

// dono, 16/12: "Quando eles trocam o aerofolio ele não sai, tipo, eles colocam um em cima do outro"
describe("troca da asa", () => {
  it("a velha sobe e sai antes, e a nova desce até o lugar", () => {
    expect(asaNaTroca(-1)).toEqual({ dx: 0, dy: 0 })
    const meio = asaNaTroca(0.5)
    expect(meio.dy).toBeGreaterThan(0.5)
    expect(meio.dx).toBeLessThan(-0.5)
    expect(asaNaTroca(1).dy).toBeCloseTo(0, 5)
    expect(asaNaTroca(1).dx).toBeCloseTo(0, 5)
  })
})

// dono, 16/12: "imagina na vida real alguém saindo a 80kmh na mesma pista que tem gente a 270kmh"
describe("saída do box com faixa de aceleração", () => {
  for (const def of PISTAS) {
    const p = montarPista(def), pit = p.pit
    if (!pit) continue
    it(`${def.id}: limitador só na frente das garagens, mureta até o fim da faixa`, () => {
      expect(pit.libera).toBeGreaterThan(pit.garagens[pit.garagens.length - 1])
      expect(pit.funde).toBeGreaterThanOrEqual(pit.libera)
      expect(pit.sai).toBeGreaterThanOrEqual(pit.funde)
      expect(temMureta(pit, (pit.libera + pit.funde) / 2)).toBe(true)
      expect(temMureta(pit, pit.sai + 1)).toBe(false)
    })
  }

  it("onde a reta deixa, a faixa livre tem os 200 m depois do limitador", () => {
    const longas = PISTAS.map((d) => pitDa(montarPista(d), true)).filter((x) => x && x.funde - x.libera >= PIT.acelera - 1)
    expect(longas.length).toBeGreaterThan(0)
  })
})
