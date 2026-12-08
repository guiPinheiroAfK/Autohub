import { describe, expect, it } from "vitest"
import { DANO, bater, efeitoDano, novoDano, totalDano, zonaDa } from "../dano"

describe("dano", () => {
  it("acha a zona que encostou pela normal da batida e pelo rumo do carro", () => {
    // carro para +x: o obstáculo à frente empurra para -x
    expect(zonaDa(-1, 0, 0)).toBe("frente")
    expect(zonaDa(1, 0, 0)).toBe("traseira")
    // à esquerda (+y) o obstáculo empurra para -y
    expect(zonaDa(0, -1, 0)).toBe("esquerda")
    expect(zonaDa(0, 1, 0)).toBe("direita")
    // virado para +y, o muro à frente empurra para -y
    expect(zonaDa(0, -1, Math.PI / 2)).toBe("frente")
  })

  it("raspar não amassa; batida forte amassa a zona, até destruir", () => {
    const d = novoDano()
    expect(bater(d, "frente", DANO.minimo)).toBe(0)
    bater(d, "frente", DANO.minimo + DANO.destroi / 2)
    expect(d.frente).toBeCloseTo(0.5)
    bater(d, "frente", 60)
    expect(d.frente).toBe(1)
    expect(d.traseira).toBe(0)
  })

  it("os efeitos crescem com o dano e o carro para quando está todo destruído", () => {
    const d = novoDano()
    expect(efeitoDano(d)).toEqual({ motor: 1, puxa: 0, arrasto: 0, fora: false })
    d.frente = 1; d.esquerda = 1
    const e = efeitoDano(d)
    expect(e.motor).toBeCloseTo(1 - DANO.motor)
    expect(e.puxa).toBeGreaterThan(0)
    expect(e.arrasto).toBeGreaterThan(0)
    expect(e.fora).toBe(false)
    d.traseira = 1; d.direita = 1
    expect(totalDano(d)).toBe(1)
    expect(efeitoDano(d).fora).toBe(true)
  })
})
