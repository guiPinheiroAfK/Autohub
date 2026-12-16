import { describe, expect, it } from "vitest"
import { PISTAS, montarPista } from "../pista"
import { PIT, pitDa, temMureta } from "../pit"
import { TROCA_ASA, asaNaTroca } from "../modelo"

// dono, 16/12: "Quando eles trocam o aerofolio ele não sai" e depois "eles podiam trocar o aero
// de verdade, pegar um outro e colocar"
describe("troca da asa", () => {
  it("fora da troca a asa está no lugar e não há velha", () => {
    const a = asaNaTroca(-1)
    expect(a.velha).toBeNull()
    expect(a.nova).toEqual({ f: 0, l: 0, h: 0 })
  })

  it("a velha vai para um cavalete do lado da garagem e a nova vem do outro", () => {
    for (const lado of [-1, 1]) {
      const T = TROCA_ASA, inicio = asaNaTroca(0, lado), larga = asaNaTroca(T.larga + 0.01, lado), fim = asaNaTroca(1, lado)
      // no começo a nova espera no cavalete dela, longe da velha (não ficam uma em cima da outra)
      expect(inicio.nova.f).toBeCloseTo(T.fNova, 5)
      expect(Math.sign(inicio.nova.l)).toBe(lado)
      // a velha chegou ao cavalete dela, mais para trás; a nova ainda espera
      expect(larga.velha!.f).toBeCloseTo(T.fVelha, 5)
      expect(Math.abs(larga.velha!.f - larga.nova.f)).toBeGreaterThan(0.8)
      expect(larga.carrega).toBe(false)
      // no fim a nova está no lugar e a velha continua no cavalete
      expect(fim.nova.f).toBeCloseTo(0, 5); expect(fim.nova.h).toBeCloseTo(0, 5); expect(fim.nova.l).toBeCloseTo(0, 5)
      expect(fim.velha!.f).toBeCloseTo(T.fVelha, 5)
    }
  })

  it("as mãos seguem a asa que carregam", () => {
    const a = asaNaTroca(0.2), b = asaNaTroca(0.7)
    expect(a.carrega && b.carrega).toBe(true)
    expect(a.mao).toEqual(a.velha)
    expect(b.mao).toEqual(b.nova)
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
