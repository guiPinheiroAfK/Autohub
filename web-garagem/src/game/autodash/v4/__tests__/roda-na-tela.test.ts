import { describe, expect, it } from "vitest"
import { ASFALTO, CARRO_TESTE, HZ, fracaoDoLimite, novoCarro, passoCarro, velocidade } from "../carro"
import { AJUDAS_PADRAO, lerTeclas, novoControle } from "../controle"

// Playtest de 04/12: "o volante não vira, tá faltando ângulo". Com a direção assistida
// a roda fica em 4–6° em alta; o desenho e a barra do HUD medem contra a curva no limite.
describe("roda na tela", () => {
  for (const kmh of [60, 120, 160]) {
    it(`volante no fundo a ${kmh} km/h aparece perto do limite`, () => {
      const c = novoCarro(CARRO_TESTE); c.vx = kmh / 3.6
      const ct = novoControle(), dt = 1 / HZ
      for (let k = 0; k < HZ * 2; k++) {
        const t = { esq: true, dir: false, gas: velocidade(c) < kmh / 3.6, freio: false, mao: false }
        passoCarro(c, lerTeclas(ct, t, c, AJUDAS_PADRAO, dt), ASFALTO, dt)
      }
      expect(fracaoDoLimite(c)).toBeGreaterThan(0.8)
      expect(fracaoDoLimite(c)).toBeLessThan(1.2)
    })
  }
  it("parado, o batente é o limite", () => {
    const c = novoCarro(CARRO_TESTE); c.delta = CARRO_TESTE.esterco
    expect(fracaoDoLimite(c)).toBeCloseTo(1)
  })
})
