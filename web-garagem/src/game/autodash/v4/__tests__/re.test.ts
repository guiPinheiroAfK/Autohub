// Marcha ré (pedido do dono, 05/12): parado, segurar o freio engata; de ré o freio vira o
// gás para trás e o gás freia; no sequencial, reduzir da 1ª parado também engata.
import { describe, expect, it } from "vitest"
import { ACERTO_PADRAO } from "../acertos"
import { ASFALTO, HZ, novoCarro, passoCarro } from "../carro"
import { AJUDAS_PADRAO, lerTeclas, novoControle, type Teclas } from "../controle"
import { RE, passoMotor } from "../motor"

const def = ACERTO_PADRAO.def
const T = (o: Partial<Teclas>): Teclas => ({ esq: false, dir: false, gas: false, freio: false, mao: false, ...o })

function dirigir(c = novoCarro(def), ct = novoControle()) {
  return (t: Teclas, dur: number) => {
    for (let i = 0; i < dur * HZ; i++) passoCarro(c, lerTeclas(ct, t, c, AJUDAS_PADRAO, 1 / HZ), ASFALTO)
    return c
  }
}

describe("marcha ré", () => {
  it("parado, segurar o freio engata a ré e o carro anda para trás até o corte", () => {
    const c = novoCarro(def), ir = dirigir(c)
    ir(T({ freio: true }), 0.2)
    expect(c.cambio.re).toBe(false) // um toque no freio não engata
    ir(T({ freio: true }), 3)
    expect(c.cambio.re).toBe(true)
    expect(c.vx).toBeLessThan(-30 / 3.6)
    ir(T({ freio: true }), 4)
    expect(-c.vx * 3.6).toBeLessThan(RE.kmh + 1)
  })

  it("de ré, o gás freia; parado, o gás volta para a 1ª e o carro anda para frente", () => {
    const c = novoCarro(def), ir = dirigir(c)
    ir(T({ freio: true }), 2.5)
    expect(c.vx).toBeLessThan(-30 / 3.6)
    ir(T({ gas: true }), 1.1) // de ~43 km/h a ré para em ~1 s (freando de ré o peso vai para trás e a frente, que tem 68% do freio, fica leve)
    expect(c.vx).toBeGreaterThan(-RE.parado)
    ir(T({ gas: true }), 1.5)
    expect(c.cambio.re).toBe(false)
    expect(c.vx).toBeGreaterThan(5)
  })

  it("andando, o freio só freia (não engata a ré)", () => {
    const c = novoCarro(def); c.vx = 100 / 3.6
    dirigir(c)(T({ freio: true }), 1)
    expect(c.cambio.re).toBe(false)
    expect(c.vx).toBeGreaterThanOrEqual(0)
  })

  it("no sequencial, reduzir da 1ª parado engata a ré, e subir volta para a 1ª", () => {
    const c = novoCarro(def); c.cambio.manual = true
    c.cambio.pedido = -1
    passoMotor(def.motor, c.cambio, 0, 0, 1 / HZ)
    expect(c.cambio.re).toBe(true)
    for (let i = 0; i < HZ; i++) passoMotor(def.motor, c.cambio, 0, 0, 1 / HZ)
    c.cambio.pedido = 1
    passoMotor(def.motor, c.cambio, 0, 0, 1 / HZ)
    expect(c.cambio.re).toBe(false)
    expect(c.cambio.marcha).toBe(1)
    // andando, reduzir da 1ª não engata
    c.cambio.trocando = 0; c.cambio.pedido = -1
    passoMotor(def.motor, c.cambio, 10, 0, 1 / HZ)
    expect(c.cambio.re).toBe(false)
  })
})
