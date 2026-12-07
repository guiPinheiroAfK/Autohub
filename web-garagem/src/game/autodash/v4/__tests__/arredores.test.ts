// Arredores (dono, 07/12: "telas de patrocinadores nos muros, arquibancadas, mais vida"):
// as placas ficam onde o muro é reto e as arquibancadas longe de todo trecho da pista.
import { describe, expect, it } from "vitest"
import { PLACA_MURO, lugaresDeArquibancada, placasDoMuro } from "../arredores"
import { PISTAS, montarPista } from "../pista"

describe("arredores da pista", () => {
  for (const def of PISTAS) {
    const p = montarPista(def), passo = p.comprimento / p.n, n = Math.round(PLACA_MURO.comp / passo)
    it(`${def.nome}: placas no muro reto, sem uma em cima da outra`, () => {
      const placas = placasDoMuro(p)
      expect(placas.length).toBeGreaterThan(10)
      for (const lado of [1, -1]) {
        const doLado = placas.filter((q) => q.lado === lado).map((q) => q.i)
        for (let k = 1; k < doLado.length; k++) expect(doLado[k] - doLado[k - 1]).toBeGreaterThanOrEqual(n)
      }
      for (const q of placas) for (let j = q.i; j <= q.i + n; j++) expect(Math.abs(p.k[j % p.n])).toBeLessThanOrEqual(PLACA_MURO.curvatura)
    })
    it(`${def.nome}: arquibancada longe da pista`, () => {
      for (const l of lugaresDeArquibancada(p, () => false, () => 0)) {
        let perto = Infinity
        for (let j = 0; j < p.n; j++) perto = Math.min(perto, Math.hypot(p.x[j] - l.x, p.y[j] - l.y))
        expect(perto).toBeGreaterThan(p.muro + l.fundo)
      }
    })
  }
  it("as curvas lentas do Autódromo de Teste ganham arquibancada", () => {
    expect(lugaresDeArquibancada(montarPista(PISTAS[0]), () => false, () => 0).length).toBeGreaterThanOrEqual(2)
  })
})
