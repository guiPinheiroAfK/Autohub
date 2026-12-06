import { describe, expect, it } from "vitest"
import { RODA_MARCHA, lerRoda, novaRodaMarcha } from "../controle"

// Pedido do dono (04/12): trocar marcha pela roda do mouse também.
describe("roda do mouse troca marcha", () => {
  it("um dente para cima sobe, para baixo reduz", () => {
    expect(lerRoda(novaRodaMarcha(), -100, 0, 1)).toBe(1)
    expect(lerRoda(novaRodaMarcha(), 100, 0, 1)).toBe(-1)
  })
  it("roda em linhas (Firefox) vale como dente", () => {
    expect(lerRoda(novaRodaMarcha(), -3, 1, 1)).toBe(1)
  })
  it("touchpad: eventos pequenos somam até virar uma troca", () => {
    const r = novaRodaMarcha()
    const saidas = [0, 0.01, 0.02, 0.03, 0.04].map((t) => lerRoda(r, -12, 0, t))
    expect(saidas.filter((d) => d !== 0)).toEqual([1])
  })
  it("um giro rápido de vários dentes não pula marchas demais", () => {
    const r = novaRodaMarcha()
    const trocas = [0, 0.03, 0.06, 0.09, 0.12].map((t) => lerRoda(r, -100, 0, t)).filter((d) => d !== 0)
    expect(trocas).toHaveLength(1)
    expect(lerRoda(r, -100, 0, 0.12 + RODA_MARCHA.intervalo + 0.01)).toBe(1)
  })
  it("o resto de um gesto antigo não soma no próximo", () => {
    const r = novaRodaMarcha()
    expect(lerRoda(r, -30, 0, 0)).toBe(0)
    expect(lerRoda(r, -30, 0, 1)).toBe(0) // passou do `esquece`: começa do zero
  })
})
