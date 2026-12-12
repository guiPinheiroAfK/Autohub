// As faixas do chão (linha branca, zebra, brita) precisam ficar de frente para cima dos
// dois lados da pista. Do lado direito a ordem dos vértices invertia e a faixa ficava de
// costas: a linha da borda direita e as zebras da direita nunca apareciam.
import { describe, expect, it } from "vitest"
import { PISTA_TESTE, montarPista } from "../pista"
import { faixa } from "../fitas-da-pista"

const p = montarPista(PISTA_TESTE)

/** Normal (y) do primeiro triângulo, pela ordem dos vértices. */
function normalY(de: number, ate: number) {
  const g = faixa(p, de, ate, 0), pos = g.getAttribute("position"), idx = g.getIndex()!
  const v = (k: number) => [pos.getX(idx.getX(k)), pos.getY(idx.getX(k)), pos.getZ(idx.getX(k))]
  const [a, b, c] = [v(0), v(1), v(2)]
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
  return u[2] * w[0] - u[0] * w[2] // componente y de u × w
}

describe("faixas do chão", () => {
  it("ficam de frente para cima à esquerda, à direita e no asfalto", () => {
    expect(normalY(5.65, 5.85)).toBeGreaterThan(0)
    expect(normalY(-5.65, -5.85)).toBeGreaterThan(0)
    expect(normalY(-6, 6)).toBeGreaterThan(0)
  })
})
