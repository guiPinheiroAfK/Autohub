// Grade da sala ao vivo (E2): cada carro (gente e bots, até 12) na sua casa, a mesma grade
// da corrida contra os rivais: casas alternadas da pole para trás.
import { describe, expect, it } from "vitest"
import { posicaoNoGrid } from "../online/corrida"
import { MAX_JOGADORES } from "../online/protocolo"
import { PISTAS, montarPista, projetar } from "../pista"

describe("grade da sala", () => {
  it("12 casas, separadas, dentro do asfalto e cada uma atrás da anterior, em todas as pistas", () => {
    for (const def of PISTAS) {
      const p = montarPista(def)
      const casas = Array.from({ length: MAX_JOGADORES }, (_, k) => posicaoNoGrid(p, k))
      const projs = casas.map((v) => projetar(p, v.x, v.y))
      for (const [k, pr] of projs.entries()) expect(Math.abs(pr.lado) + 0.95, `${def.id} casa ${k}`).toBeLessThan(p.meia) // meia-largura do carro ~0,95 m
      for (let a = 0; a < casas.length; a++) for (let b = a + 1; b < casas.length; b++)
        expect(Math.hypot(casas[a].x - casas[b].x, casas[a].y - casas[b].y), `${def.id} ${a}-${b}`).toBeGreaterThan(2.2)
      // a pole na frente: distância da linha cresce com a casa
      const L = p.comprimento, atras = projs.map((pr) => (L - pr.s) % L)
      for (let k = 1; k < casas.length; k++) expect(atras[k]).toBeGreaterThan(atras[k - 1])
    }
  })
})
