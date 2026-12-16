import { describe, expect, it } from "vitest"
import { CARRO_TESTE, novoCarro } from "../carro"
import { PAINEL, lerPainel, luzesAcesas } from "../painel3d"

// dono, 16/12: "por dentro do carro... como um carro de verdade: RPM, velocidade"
describe("painel de instrumentos", () => {
  it("as luzes de troca: apagadas em giro baixo, todas perto do corte", () => {
    expect(luzesAcesas(3000, 7000)).toBe(0)
    expect(luzesAcesas(6800, 7000)).toBe(PAINEL.luzes)
    expect(luzesAcesas(6000, 7000)).toBeGreaterThan(0)
    expect(luzesAcesas(6000, 7000)).toBeLessThan(PAINEL.luzes)
  })
  it("lê a velocidade, o giro e a marcha do carro; ré é R", () => {
    const c = novoCarro(CARRO_TESTE, 0, 0, 0)
    c.vx = 100 / 3.6; c.cambio.rpm = 5000; c.cambio.marcha = 3
    const l = lerPainel(c, 0)
    expect(l.kmh).toBe(100); expect(l.rpm).toBe(5000); expect(l.marcha).toBe("3"); expect(l.corte).toBe(CARRO_TESTE.motor.rpmCorte)
    c.cambio.re = true
    expect(lerPainel(c, 0).marcha).toBe("R")
  })
  it("ABS acende na freada com corte; TC fora dela", () => {
    const c = novoCarro(CARRO_TESTE, 0, 0, 0)
    c.ajudou = true; c.ax = -8
    expect(lerPainel(c, 0)).toMatchObject({ abs: true, tc: false })
    c.ax = 3
    expect(lerPainel(c, 0)).toMatchObject({ abs: false, tc: true })
  })
})
