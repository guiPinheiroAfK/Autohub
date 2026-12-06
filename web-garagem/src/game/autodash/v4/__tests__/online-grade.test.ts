// Grade da sala ao vivo (E2): cada jogador na sua vaga, ninguém largando atrás.
import { describe, expect, it } from "vitest"
import { GRADE, posicaoNoGrid } from "../online/corrida"
import { PISTAS, montarPista, projetar } from "../pista"

describe("grade da sala", () => {
  it("quatro vagas lado a lado, separadas, dentro do asfalto e à mesma distância da linha, em todas as pistas", () => {
    for (const def of PISTAS) {
      const p = montarPista(def)
      const vagas = GRADE.lados.map((_, id) => posicaoNoGrid(p, id))
      const projs = vagas.map((v) => projetar(p, v.x, v.y))
      for (const [k, pr] of projs.entries()) {
        expect(Math.abs(pr.lado) + 0.95, `${def.id} vaga ${k}`).toBeLessThan(p.meia) // meia-largura do carro ~0,95 m
        expect(Math.abs(pr.s - projs[0].s)).toBeLessThan(0.3)
      }
      for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++)
        expect(Math.hypot(vagas[a].x - vagas[b].x, vagas[a].y - vagas[b].y)).toBeGreaterThan(2.2)
    }
  })
})
