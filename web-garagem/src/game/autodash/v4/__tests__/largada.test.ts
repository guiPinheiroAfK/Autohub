import { describe, expect, it } from "vitest"
import { LARGADA, novaLargada, passoLargada, presa } from "../largada"

const dt = 1 / 120

describe("largada com semáforo", () => {
  it("acende as cinco luzes uma por vez e apaga todas juntas dentro da janela", () => {
    const l = novaLargada(0.5), luzes: number[] = []
    let apagouEm = -1
    for (let i = 0; i < 10 * 120 && apagouEm < 0; i++) {
      for (const e of passoLargada(l, dt, 0)) {
        if (e.tipo === "luz") luzes.push(e.n)
        if (e.tipo === "apagou") apagouEm = l.t
      }
    }
    expect(luzes).toEqual([1, 2, 3, 4, 5])
    const min = LARGADA.luzes * LARGADA.intervalo + LARGADA.esperaMin
    expect(apagouEm).toBeGreaterThanOrEqual(min)
    expect(apagouEm).toBeLessThanOrEqual(LARGADA.luzes * LARGADA.intervalo + LARGADA.esperaMax + dt)
    expect(presa(l)).toBe(false)
  })

  it("a espera muda com a sorte (o jogador não decora)", () => {
    expect(novaLargada(0).apaga).toBeLessThan(novaLargada(0.99).apaga - 1)
  })

  it("mede a reação do apagar até o gás", () => {
    const l = novaLargada(0)
    while (presa(l)) passoLargada(l, dt, 0)
    for (let i = 0; i < 24; i++) passoLargada(l, dt, 0) // 0,2 s
    const ev = passoLargada(l, dt, 1)
    const r = ev.find((e) => e.tipo === "reagiu")
    expect(r && r.tipo === "reagiu" && r.perfeita).toBe(true)
    expect(l.reacao).toBeCloseTo(0.208, 2)
  })

  it("gás já apertado conta reação zero; reação lenta não é perfeita", () => {
    const a = novaLargada(0)
    while (presa(a)) passoLargada(a, dt, 1)
    expect(a.reacao).toBe(0)
    const b = novaLargada(0)
    while (presa(b)) passoLargada(b, dt, 0)
    for (let i = 0; i < 60; i++) passoLargada(b, dt, 0)
    const r = passoLargada(b, dt, 1).find((e) => e.tipo === "reagiu")
    expect(r && r.tipo === "reagiu" && r.perfeita).toBe(false)
  })
})
