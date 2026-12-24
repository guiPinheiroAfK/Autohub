// O combustível (carro.ts COMBUSTIVEL): pacote do carro, 24/12.
import { describe, expect, it } from "vitest"
import { ASFALTO, COMBUSTIVEL, HZ, escalaDoCombustivel, litrosPara, novoCarro, passoCarro, velocidade } from "../carro"
import { CARROS } from "../carros"
import { linhaGuardada, perfilGuardado } from "../linha"
import { novoMundo, passoMundo } from "../mundo"
import { comandar } from "../piloto"
import { PISTA_PLANALTO, PISTA_PORTO, montarPista } from "../pista"
import { planoDaParada } from "../oficina"
import { PIT } from "../pit"

const KITSUNE = CARROS.find((c) => c.id === "kitsune")!.def

describe("combustível", () => {
  it("uma volta de corrida gasta uns porVolta litros em qualquer pista", () => {
    for (const pd of [PISTA_PORTO, PISTA_PLANALTO]) {
      const p = montarPista(pd), w = novoMundo(p, KITSUNE)
      w.carro.combustivel = COMBUSTIVEL.tanque; w.carro.escalaCombustivel = escalaDoCombustivel(p.comprimento)
      const t = linhaGuardada(p), v = perfilGuardado(t, KITSUNE, 0.96), pil = { trajeto: t, alvo: (_: unknown, i: number) => v[i] }
      let q = 0, naLinha = -1
      while (w.voltas.length < 2 && q < 600 * HZ) {
        passoMundo(w, comandar(w, pil)); q++
        if (naLinha < 0 && w.voltas.length === 1) naLinha = w.carro.combustivel
      }
      const volta = naLinha - w.carro.combustivel
      expect(volta).toBeGreaterThan(COMBUSTIVEL.porVolta * 0.6)
      expect(volta).toBeLessThan(COMBUSTIVEL.porVolta * 1.4)
    }
  })
  it("o tanque cheio pesa: o carro acelera menos", () => {
    const ate100 = (litros?: number) => {
      const c = novoCarro(KITSUNE, 0, 0, 0)
      if (litros !== undefined) { c.combustivel = litros; c.escalaCombustivel = 0 }
      let t = 0
      while (velocidade(c) < 100 / 3.6 && t < 30) { passoCarro(c, { volante: 0, gas: 1, freio: 0, mao: false }, ASFALTO, 1 / HZ); t += 1 / HZ }
      return t
    }
    expect(ate100(COMBUSTIVEL.tanque)).toBeGreaterThan(ate100(1) + 0.05)
  })
  it("seco, o motor morre", () => {
    const c = novoCarro(KITSUNE, 0, 0, 0)
    c.combustivel = 0
    for (let q = 0; q < 3 * HZ; q++) passoCarro(c, { volante: 0, gas: 1, freio: 0, mao: false }, ASFALTO, 1 / HZ)
    expect(velocidade(c)).toBeLessThan(0.5)
  })
  it("o box põe o que falta: corre junto com a troca, e se demora mais o carro espera", () => {
    const pouco = planoDaParada(true, undefined, "tudo", 6), muito = planoDaParada(true, undefined, "tudo", 50)
    expect(pouco.total).toBe(PIT.troca)
    expect(pouco.litros).toBe(6)
    expect(muito.total).toBeCloseTo(50 / COMBUSTIVEL.vazao)
    expect(muito.passos.at(-1)!.o).toBe("combustivel")
    expect(planoDaParada(true, undefined, "tudo").litros).toBeUndefined()
    // o tanque da prova: o que falta, com sobra, nunca mais que o tanque
    expect(litrosPara(5)).toBeGreaterThan(5 * COMBUSTIVEL.porVolta)
    expect(litrosPara(30)).toBe(COMBUSTIVEL.tanque)
  })
})
