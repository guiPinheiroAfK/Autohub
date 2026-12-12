import { describe, expect, it } from "vitest"
import type { Bloqueio } from "../bloqueios"
import { novoDrift, passoDrift, quebrarDrift } from "../drift"
import { novoCarro } from "../carro"
import { CARROS } from "../carros"
import { avisoAdiante } from "../hud-transito"
import { bater, novoPlacar, zerarRodada } from "../trafego"

const obra: Bloqueio = { tipo: "obra", de: 100, ate: 270, faixa: 0, cones: [], versao: 1 }

describe("avisos do Trânsito", () => {
  it("o bloqueio ganha do radar e diz o lado", () => {
    expect(avisoAdiante({ bloqueio: null, radar: null })).toBeNull()
    expect(avisoAdiante({ bloqueio: null, radar: 200 })).toMatchObject({ tipo: "radar", m: 200 })
    expect(avisoAdiante({ bloqueio: { b: obra, m: 300 }, radar: 200 })).toMatchObject({ tipo: "bloqueio", texto: "OBRAS NA DIREITA" })
    expect(avisoAdiante({ bloqueio: { b: { ...obra, tipo: "quebrado", faixa: 3 }, m: 300 }, radar: null })!.texto).toBe("CARRO QUEBRADO NA ESQUERDA")
  })

  it("preso zera a rodada sem contar batida, e na mão dupla acaba a corrida", () => {
    const p = novoPlacar(); p.pontos = 900
    zerarRodada(p, 3, true)
    expect(p).toMatchObject({ pontos: 0, batidas: 0, melhorRodada: 900, zerou: { pontos: 900, preso: true } })
    bater(p, "preso"); bater(p)
    expect(p.fim).toBe("preso")
  })

  it("o carro quebrado acaba o drift e perde a sequência aberta", () => {
    const d = novoDrift(); d.pontos = 500; d.atual = 300; d.mult = 3
    quebrarDrift(d, 10)
    expect(d).toMatchObject({ fim: true, quebrou: true, pontos: 500, atual: 0, perdidas: 1 })
    passoDrift(d, novoCarro(CARROS[0].def), { fora: false, muro: false }, 0.1, 11)
    expect(d.pontos).toBe(500)
  })
})
