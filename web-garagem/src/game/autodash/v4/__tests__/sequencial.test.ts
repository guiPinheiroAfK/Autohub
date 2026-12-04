// Câmbio sequencial: o jogador troca uma marcha por vez; sem pedido o câmbio não troca
// (bate no limitador); a redução que passaria do corte é recusada.
import { describe, expect, it } from "vitest"
import { ASFALTO, CARRO_TESTE, type Comando, HZ, novoCarro, passoCarro, velocidade } from "../carro"

const gas: Comando = { volante: 0, angulo: 0, gas: 1, freio: 0, mao: false }

function carroManual() {
  const c = novoCarro(CARRO_TESTE)
  c.cambio.manual = true
  return c
}
const andar = (c: ReturnType<typeof novoCarro>, s: number, cmd = gas) => { for (let i = 0; i < s * HZ; i++) passoCarro(c, cmd, ASFALTO, 1 / HZ) }

describe("câmbio sequencial", () => {
  it("sem pedido fica na marcha e bate no limitador", () => {
    const c = carroManual()
    let cortou = false
    for (let i = 0; i < 8 * HZ; i++) { passoCarro(c, gas, ASFALTO, 1 / HZ); cortou ||= c.cambio.cortou }
    expect(c.cambio.marcha).toBe(1)
    expect(cortou).toBe(true)
    expect(velocidade(c) * 3.6).toBeLessThan(CARRO_TESTE.motor.marchas[0] + 2)
  })

  it("sobe uma marcha por pedido e volta a empurrar", () => {
    const c = carroManual()
    andar(c, 4)
    const v1 = velocidade(c)
    c.cambio.pedido = 1; andar(c, 0.5)
    expect(c.cambio.marcha).toBe(2)
    andar(c, 2)
    expect(velocidade(c)).toBeGreaterThan(v1 + 5)
  })

  it("recusa a redução que passaria do corte e aceita quando o giro cabe", () => {
    const c = carroManual()
    andar(c, 4)
    for (const _ of [2, 3, 4]) { c.cambio.pedido = 1; andar(c, 3) }
    expect(c.cambio.marcha).toBe(4)
    const kmh = velocidade(c) * 3.6
    expect(kmh).toBeGreaterThan(CARRO_TESTE.motor.marchas[0] + 10) // rápido demais para a 1ª
    // pedir 3 reduções seguidas: a que passaria do corte não entra
    const solto: Comando = { ...gas, gas: 0 }
    c.cambio.pedido = -1; andar(c, 0.2, solto)
    c.cambio.pedido = -1; andar(c, 0.2, solto)
    c.cambio.pedido = -1; andar(c, 0.02, solto)
    expect(c.cambio.marcha).toBeGreaterThan(1)
    expect(c.cambio.recusou).toBeGreaterThan(0)
  })

  it("o automático continua trocando sozinho", () => {
    const c = novoCarro(CARRO_TESTE)
    andar(c, 10)
    expect(c.cambio.marcha).toBeGreaterThan(2)
  })
})
