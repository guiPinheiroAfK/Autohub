// Dono, 15/12: "acho que está na hora de podermos decidir se só vai trocar os pneus ou arrumar
// tudo (às vezes compensa mais ficar com a lateral machucada do que fazer toda a manutenção)".
import { describe, expect, it } from "vitest"
import { DANO, novoDano, tempoDeConserto } from "../dano"
import { concluirParada, planoDaParada, servicoEm } from "../oficina"
import { PIT } from "../pit"

const batido = () => {
  const d = novoDano()
  d.frente = 0.3; d.esquerda = 0.4; d.rodas[1] = 0.5; d.furos[1] = true
  return d
}

describe("a parada no box", () => {
  it("arrumar tudo leva o mesmo tempo de sempre: a lataria, as rodas e os pneus", () => {
    const d = batido(), plano = planoDaParada(true, d, "tudo")
    expect(plano.total).toBeCloseTo(PIT.troca + tempoDeConserto(d))
    expect(plano.passos.map((p) => p.o)).toEqual(["frente", "esquerda", "pneus"]) // os pneus por último: aí o carro desce
    // cada zona leva pelo dano que tem
    expect((plano.passos[1].fim - plano.passos[1].ini) / (plano.passos[0].fim - plano.passos[0].ini)).toBeCloseTo(0.4 / 0.3)
  })
  it("só pneus troca as rodas inteiras e deixa a lataria, bem mais rápido", () => {
    const d = batido(), plano = planoDaParada(true, d, "pneus")
    expect(plano.total).toBeCloseTo(PIT.troca + DANO.tempoRodas)
    expect(plano.total).toBeLessThan(planoDaParada(true, d, "tudo").total)
    concluirParada(plano, d)
    expect(d.furos).toEqual([false, false, false, false])
    expect(d.rodas).toEqual([0, 0, 0, 0])
    expect(d.esquerda).toBe(0.4)
    expect(d.frente).toBe(0.3)
  })
  it("arrumar tudo conserta 70% da lataria", () => {
    const d = batido()
    concluirParada(planoDaParada(true, d, "tudo"), d)
    expect(d.esquerda).toBeCloseTo(0.4 * (1 - DANO.conserta))
    expect(d.resto.esquerda).toBeCloseTo(d.esquerda)
  })
  it("carro inteiro sem pneus a trocar (sala sem pneus): nada a fazer", () => {
    expect(planoDaParada(false, novoDano(), "tudo").total).toBe(0)
    expect(planoDaParada(false, undefined, "pneus").passos).toEqual([])
  })
  it("o serviço de cada instante", () => {
    const plano = planoDaParada(true, batido(), "tudo")
    expect(servicoEm(plano, 0)?.passo.o).toBe("frente")
    expect(servicoEm(plano, plano.total - 0.1)?.passo.o).toBe("pneus")
    expect(servicoEm(plano, plano.total)).toBeNull()
  })
})
