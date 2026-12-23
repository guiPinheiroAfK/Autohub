// Ré de verdade no sequencial (dono, 22/12: "engatou a ré no sequencial e dps aperta W para dar
// ré… como se fosse um carro de vdd"): a ré entra reduzindo da 1ª parado; aí o gás empurra para
// trás e o freio freia. Segurar o freio não engata nada, e andando a troca avisa para parar.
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

describe("ré no sequencial", () => {
  it("segurar o freio parado não engata a ré", () => {
    const c = novoCarro(def); c.cambio.manual = true
    dirigir(c)(T({ freio: true }), 2)
    expect(c.cambio.re).toBe(false)
    expect(Math.abs(c.vx)).toBeLessThan(0.1)
  })

  it("engatada a ré (reduzindo da 1ª), o gás (W) leva o carro para trás e o freio (S) freia", () => {
    const c = novoCarro(def), ct = novoControle(), ir = dirigir(c, ct); c.cambio.manual = true
    c.cambio.pedido = -1
    ir(T({}), 0.5)
    expect(c.cambio.re).toBe(true)
    ir(T({ gas: true }), 2)
    expect(c.vx).toBeLessThan(-15 / 3.6)
    expect(c.cambio.re).toBe(true)
    ir(T({ freio: true }), 2)
    expect(Math.abs(c.vx)).toBeLessThan(RE.parado)
    // parado na ré e com o pé no gás, ele não volta sozinho para a 1ª (é o jogador quem sobe)
    ir(T({ gas: true }), 0.5)
    expect(c.cambio.re).toBe(true)
    expect(c.vx).toBeLessThan(0)
  })

  it("andando, não entra a ré nem a 1ª: avisa para parar", () => {
    const c = novoCarro(def); c.cambio.manual = true
    c.cambio.pedido = -1
    passoMotor(def.motor, c.cambio, 5, 0, 1 / HZ)
    expect(c.cambio.re).toBe(false)
    expect(c.cambio.pareParaRe).toBeGreaterThan(0)
    c.cambio.re = true; c.cambio.pedido = 1; c.cambio.pareParaRe = 0
    passoMotor(def.motor, c.cambio, -5, 0, 1 / HZ)
    expect(c.cambio.re).toBe(true)
    expect(c.cambio.pareParaRe).toBeGreaterThan(0)
    // quase parado, sobe para a 1ª
    c.cambio.trocando = 0; c.cambio.pedido = 1
    passoMotor(def.motor, c.cambio, -0.5, 0, 1 / HZ)
    expect(c.cambio.re).toBe(false)
    expect(c.cambio.marcha).toBe(1)
  })

  it("no automático, `semRe` (o estágio da arrancada) não deixa o freio engatar a ré", () => {
    const c = novoCarro(def), ct = novoControle(); ct.semRe = true
    dirigir(c, ct)(T({ freio: true }), 2)
    expect(c.cambio.re).toBe(false)
  })
})
