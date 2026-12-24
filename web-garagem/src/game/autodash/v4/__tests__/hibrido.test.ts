// O híbrido (carro.ts `passoHibrido`, preparacao.ts "Híbrido") e o câmbio de verdade (motor.ts
// `longa`): pedidos do dono em 24/12.
import { describe, expect, it } from "vitest"
import { ASFALTO, HZ, novoCarro, passoCarro, velocidade } from "../carro"
import { CARROS } from "../carros"
import { kmhNoCorte, vMaxLimitador } from "../motor"
import { PREPARACAO_ORIGINAL, preparar, temPreparacao } from "../preparacao"

const kitsune = CARROS.find((c) => c.id === "kitsune")!.def

/** Pé no fundo por `s` segundos numa reta; devolve o carro. */
function reta(def: typeof kitsune, s: number, ers = false) {
  const c = novoCarro(def)
  for (let q = 0; q < s * HZ; q++) passoCarro(c, { volante: 0, gas: 1, freio: 0, mao: false, ers }, ASFALTO)
  return c
}

describe("câmbio de verdade: a máxima no limitador de velocidade, não no corte", () => {
  it("o KITSUNE chega a 250 km/h abaixo do corte e não bate no limitador do motor", () => {
    const c = reta(kitsune, 45)
    expect(velocidade(c) * 3.6).toBeGreaterThan(248)
    expect(velocidade(c)).toBeLessThanOrEqual(vMaxLimitador(kitsune.motor) + 0.2)
    expect(c.cambio.marcha).toBe(6)
    expect(c.cambio.rpm).toBeLessThan(kitsune.motor.rpmCorte * 0.9)
    expect(c.cambio.cortou).toBe(false)
  })
  it("a 6ª é mais longa que a máxima; as outras marchas são as de sempre", () => {
    const m = kitsune.motor
    expect(kmhNoCorte(m, 6)).toBeGreaterThan(m.marchas[5] * 1.1)
    expect(kmhNoCorte(m, 5)).toBe(m.marchas[4])
  })
  it("a picape de arrancada segue sem limitador", async () => {
    const { PICAPE } = await import("../carros")
    expect(vMaxLimitador(PICAPE.def.motor)).toBe(Infinity)
  })
})

describe("híbrido", () => {
  const corrida = preparar(kitsune, { ...PREPARACAO_ORIGINAL, hibrido: 2 })
  it("a peça põe o motor elétrico, a bateria cheia e o peso, e muda o id", () => {
    expect(corrida.hibrido?.kw).toBe(120)
    expect(corrida.massa).toBe(kitsune.massa + 50)
    expect(corrida.id).toBe(`${kitsune.id}-prep00000h2`)
    expect(novoCarro(corrida).bateria).toBe(corrida.hibrido!.kj)
  })
  it("a preparação de antes do híbrido (sem o campo) continua a mesma", () => {
    const antiga = { motor: 1, cambio: 0, pneu: 0, peso: 0, freio: 0 }
    expect(preparar(kitsune, antiga).id).toBe(`${kitsune.id}-prep10000`)
    expect(temPreparacao({ motor: 0, cambio: 0, pneu: 0, peso: 0, freio: 0 })).toBe(false)
  })
  it("usando, acelera mais em alta e gasta a bateria; sem usar, é só peso", () => {
    const comEle = reta(corrida, 9, true), semEle = reta(corrida, 9, false), fabrica = reta(kitsune, 9)
    expect(velocidade(comEle)).toBeGreaterThan(velocidade(fabrica) + 2)
    expect(velocidade(semEle)).toBeLessThan(velocidade(fabrica))
    expect(comEle.bateria!).toBeLessThan(corrida.hibrido!.kj)
    expect(semEle.bateria).toBe(corrida.hibrido!.kj)
  })
  it("acaba a bateria, o elétrico para; freando, ela recarrega", () => {
    const c = reta(corrida, 40, true)
    expect(c.bateria).toBe(0)
    expect(c.eletrico).toBe(0)
    for (let q = 0; q < 2 * HZ; q++) passoCarro(c, { volante: 0, gas: 0, freio: 1, mao: false, ers: true }, ASFALTO)
    expect(c.bateria!).toBeGreaterThan(100)
  })
  it("não passa do limitador de velocidade", () => {
    const c = reta(preparar(kitsune, { ...PREPARACAO_ORIGINAL, hibrido: 2, motor: 3 }), 60, true)
    expect(velocidade(c)).toBeLessThanOrEqual(vMaxLimitador(c.def.motor) + 0.2)
  })
})
