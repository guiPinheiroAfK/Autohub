// Sombras pintadas do cenário (estudo 05-sombras-visual.md, passos 2 e 3): a mancha cai para
// longe do sol, anda mais com o sol baixo, e some com a noite e a névoa.
import { describe, expect, it } from "vitest"
import { AMBIENTES, ambienteDe } from "../ambiente"
import { direcaoDaSombra, opacidadeDaSombra } from "../cenario-pecas"
import { PISTAS, montarPista } from "../pista"

describe("sombra pintada", () => {
  it("cai no chão para longe do sol, e o ângulo põe o eixo x da mancha nessa direção", () => {
    for (const amb of Object.values(AMBIENTES)) {
      const [sx, , sz] = amb.sol.pos, d = direcaoDaSombra(amb.sol.pos)
      expect(Math.hypot(d.dx, d.dz)).toBeCloseTo(1, 9)
      expect((d.dx * sx + d.dz * sz) / Math.hypot(sx, sz)).toBeCloseTo(-1, 9)
      // girar (1, 0, 0) por `angulo` em torno do alto dá (cos, 0, -sen)
      expect(Math.cos(d.angulo)).toBeCloseTo(d.dx, 9)
      expect(-Math.sin(d.angulo)).toBeCloseTo(d.dz, 9)
    }
  })

  it("o sol baixo da Serra estica a sombra mais que o sol alto do Autódromo", () => {
    expect(direcaoDaSombra(AMBIENTES.serra.sol.pos).porMetro).toBeGreaterThan(2 * direcaoDaSombra(AMBIENTES.dia.sol.pos).porMetro)
  })

  it("noite e névoa deixam a sombra mais fraca que o dia", () => {
    const p = montarPista(PISTAS[0]), dia = opacidadeDaSombra(ambienteDe(p))
    expect(opacidadeDaSombra(ambienteDe(p, "noite"))).toBeLessThan(dia / 2)
    expect(opacidadeDaSombra(ambienteDe(p, "pista", true))).toBeLessThan(dia)
    expect(dia).toBeLessThanOrEqual(0.6)
  })
})
