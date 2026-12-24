// O motor que sofre no limitador (carro.ts MOTOR_QUENTE): pacote do carro, 24/12.
import { describe, expect, it } from "vitest"
import { ASFALTO, HZ, MOTOR_QUENTE, fatorDoCalor, novoCarro, passoCarro } from "../carro"
import { CARROS } from "../carros"
import { novoDano } from "../dano"

const K = CARROS.find((c) => c.id === "kitsune")!.def
const GAS = { volante: 0, gas: 1, freio: 0, mao: false }

function andar(manual: boolean, s: number, dano = true) {
  const c = novoCarro(K, 0, 0, 0)
  if (dano) c.dano = novoDano()
  c.cambio.manual = manual
  for (let q = 0; q < s * HZ; q++) passoCarro(c, GAS, ASFALTO, 1 / HZ)
  return c
}

describe("motor quente", () => {
  it("segurando a 1ª no limitador, esquenta e perde força", () => {
    const c = andar(true, 25)
    expect(c.motorCalor!).toBeGreaterThan(1)
    expect(fatorDoCalor(c)).toBeLessThan(1)
    expect(c.motorCalor!).toBeLessThanOrEqual(MOTOR_QUENTE.max)
  })
  it("no automático, que troca antes do corte, não esquenta", () => {
    expect(andar(false, 25).motorCalor ?? 0).toBeLessThan(0.3)
  })
  it("sem a regra do dano, o motor não sofre", () => {
    expect(andar(true, 25, false).motorCalor).toBeUndefined()
  })
})
