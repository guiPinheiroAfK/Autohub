// O prêmio no placar do contra o relógio da carreira (estudo 21): a prova leva quanto cada medalha
// paga agora (só o que falta receber, como a carreira paga), o placar mostra o R$ e desconta o que
// uma tentativa de antes da mesma prova já pagou.
import { describe, expect, it } from "vitest"
import { type Carreira, novaCarreira } from "../carreira"
import { NOTA_RELOGIO, premiosDoRelogio, provaDoEvento, registrarProva } from "../carreira-eventos"
import { eventosDaTemporada } from "../carreira-temporada"
import { melhorMedalha } from "../fantasma-alvo"
import { descontarPago, linhaDoPremio } from "../fantasma-alvo-hud"
import { MEDALHAS } from "../medalhas"

const carreira = (): Carreira => ({ ...novaCarreira(), carros: ["faisca"], atual: "faisca", dinheiro: 50000, xp: 1e6 })
const relogio = (c: Carreira) => eventosDaTemporada(c).find((e) => e.tipo === "relogio")!

describe("prêmio do contra o relógio", () => {
  it("a prova leva o prêmio de cada medalha, do ouro ao sem medalha", () => {
    const c = carreira(), ev = relogio(c), p = provaDoEvento(c, ev, "", 1)
    const pr = p.premioRelogio!
    expect(pr).toEqual(premiosDoRelogio(c, ev))
    expect(pr.ouro).toBeGreaterThan(pr.prata)
    expect(pr.prata).toBeGreaterThan(pr.bronze)
    expect(pr.bronze).toBeGreaterThan(pr.sem)
    expect(pr.sem).toBeGreaterThan(0)
  })

  it("o valor do placar é o que a carreira paga de fato", () => {
    const c = carreira(), ev = relogio(c), pr = premiosDoRelogio(c, ev)
    const ouro = MEDALHAS[ev.pista!]!.faisca!
    const prova = provaDoEvento(c, ev, "", 1)
    const s = registrarProva(c, prova, { tipo: "volta", pista: ev.pista!, carro: "faisca", tempo: ouro.ouro - 0.1, medalha: "ouro", molhado: false })
    expect(s.ganhos.reduce((a, g) => a + g.quanto, 0)).toBe(pr.ouro)
  })

  it("depois da prata, a prata não paga de novo e o ouro paga só a diferença", () => {
    const c0 = carreira(), ev = relogio(c0)
    const c: Carreira = { ...c0, feitos: { ...c0.feitos, [ev.id]: { nota: NOTA_RELOGIO.prata, texto: "volta de prata" } } }
    const antes = premiosDoRelogio(c0, ev), agora = premiosDoRelogio(c, ev)
    expect(agora.prata).toBe(0)
    expect(agora.bronze).toBe(0)
    expect(agora.sem).toBe(0)
    expect(agora.ouro).toBe(antes.ouro - antes.prata)
  })

  it("a linha do placar diz o R$ e o que o ouro ainda paga", () => {
    const pr = { ouro: 3500, prata: 2100, bronze: 1200, sem: 350 }
    expect(linhaDoPremio("ouro", pr)).toBe(`Prêmio: R$ ${(3500).toLocaleString("pt-BR")}`)
    expect(linhaDoPremio("prata", pr)).toBe(`Prêmio: R$ ${(2100).toLocaleString("pt-BR")} · o ouro paga R$ ${(3500).toLocaleString("pt-BR")}`)
    expect(linhaDoPremio("prata", { ...pr, prata: 0 })).toBe(`Esse prêmio você já recebeu · o ouro paga R$ ${(3500).toLocaleString("pt-BR")}`)
    expect(linhaDoPremio("ouro", { ...pr, ouro: 0 })).toBe("Esse prêmio você já recebeu")
    expect(linhaDoPremio(null, undefined)).toBe("A medalha decide o prêmio: ouro paga tudo")
  })

  it("recomeçar a mesma prova desconta o que a tentativa de antes pagou", () => {
    const pr = { ouro: 3500, prata: 2100, bronze: 1200, sem: 350 }
    expect(descontarPago(pr, null)).toBe(pr)
    expect(descontarPago(pr, "prata")).toEqual({ ouro: 1400, prata: 0, bronze: 0, sem: 0 })
    expect(descontarPago(undefined, "ouro")).toBeUndefined()
    expect(melhorMedalha(null, "bronze")).toBe("bronze")
    expect(melhorMedalha("prata", "bronze")).toBe("prata")
    expect(melhorMedalha("sem", "ouro")).toBe("ouro")
    expect(melhorMedalha("ouro", null)).toBe("ouro")
  })
})
