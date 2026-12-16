import { describe, expect, it } from "vitest"
import { Color } from "three"
import { CARRO_TESTE } from "../carro"
import { DISCO, aquecerDiscos, brilhoDoDisco } from "../freio3d"

// dono, 16/12: o disco de freio não avermelhava
describe("disco de freio que avermelha", () => {
  const def = CARRO_TESTE
  it("parado e sem frear, o disco fica na temperatura do ar e não brilha", () => {
    const t = [DISCO.ar, DISCO.ar]
    for (let k = 0; k < 600; k++) aquecerDiscos(t, { ax: 0, vx: 0, def }, 1 / 60)
    expect(t[0]).toBeCloseTo(DISCO.ar)
    expect(brilhoDoDisco(t[0], new Color()).r).toBe(0)
  })
  it("uma freada forte de 300 a 80 km/h esquenta a frente centenas de graus, mais que a traseira", () => {
    const t = [DISCO.ar, DISCO.ar], dt = 1 / 240, ax = -def.freio * 9.81
    let v = 300 / 3.6
    while (v > 80 / 3.6) { aquecerDiscos(t, { ax, vx: v, def }, dt); v += ax * dt }
    expect(t[0] - DISCO.ar).toBeGreaterThan(200)
    expect(t[0] - DISCO.ar).toBeLessThan(700)
    expect(t[0]).toBeGreaterThan(t[1])
  })
  it("só o arrasto (tirando o pé) quase não esquenta", () => {
    const t = [DISCO.ar, DISCO.ar], v = 250 / 3.6, arrasto = (0.5 * 1.2 * def.cda * v * v) / def.massa
    for (let k = 0; k < 240; k++) aquecerDiscos(t, { ax: -arrasto - 0.1, vx: v, def }, 1 / 240)
    expect(t[0] - DISCO.ar).toBeLessThan(2)
  })
  it("esfria mais rápido andando do que parado", () => {
    const parado = [700, 700], andando = [700, 700]
    for (let k = 0; k < 600; k++) { aquecerDiscos(parado, { ax: 0, vx: 0, def }, 1 / 60); aquecerDiscos(andando, { ax: 0, vx: 55, def }, 1 / 60) }
    expect(andando[0]).toBeLessThan(parado[0] - 100)
    expect(andando[0]).toBeGreaterThan(DISCO.ar)
  })
  it("o brilho vai do vermelho escuro ao laranja conforme esquenta", () => {
    const morno = brilhoDoDisco(560, new Color()), quente = brilhoDoDisco(900, new Color())
    expect(morno.r).toBeGreaterThan(0)
    expect(morno.g).toBeLessThan(morno.r * 0.2)
    expect(quente.r).toBeGreaterThan(morno.r)
    expect(quente.g / quente.r).toBeGreaterThan(morno.g / morno.r)
  })
})
