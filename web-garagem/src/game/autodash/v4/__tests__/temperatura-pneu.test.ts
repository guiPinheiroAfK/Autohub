// A temperatura do pneu (pneus.ts TEMPERATURA): pacote do carro, 24/12.
import { describe, expect, it } from "vitest"
import { HZ } from "../carro"
import { CARROS } from "../carros"
import { linhaGuardada, perfilGuardado } from "../linha"
import { novoMundo, passoMundo } from "../mundo"
import { comandar } from "../piloto"
import { PISTA_PORTO, montarPista } from "../pista"
import { ASFALTO } from "../carro"
import { TEMPERATURA, aderenciaDoPneu, calorDe, fatorDaTemperatura, gastar, novoPneu, pneuDoBox } from "../pneus"

describe("temperatura do pneu", () => {
  it("na janela boa vale a aderência de sempre; frio ou quente, menos", () => {
    expect(fatorDaTemperatura(0.9)).toBe(1)
    expect(fatorDaTemperatura(TEMPERATURA.janela[1])).toBe(1)
    expect(fatorDaTemperatura(0)).toBeCloseTo(1 - TEMPERATURA.frio)
    expect(fatorDaTemperatura(1.6)).toBeLessThan(0.9)
    const morno = novoPneu("medio"), frio = pneuDoBox("medio")
    expect(aderenciaDoPneu(frio, ASFALTO)).toBeLessThan(aderenciaDoPneu(morno, ASFALTO))
  })
  it("saindo do box frio, esquenta até a janela em poucas curvas e fica nela correndo", () => {
    const p = montarPista(PISTA_PORTO), def = CARROS.find((c) => c.id === "kitsune")!.def
    const w = novoMundo(p, def); w.carro.pneu = pneuDoBox("medio", p.comprimento)
    const t = linhaGuardada(p), v = perfilGuardado(t, def, 0.96), pil = { trajeto: t, alvo: (_: unknown, i: number) => v[i] }
    let naJanela = -1, foraDepois = 0
    for (let q = 0; q < 120 * HZ; q++) {
      passoMundo(w, comandar(w, pil))
      const c = calorDe(w.carro.pneu!)!
      if (naJanela < 0 && c >= TEMPERATURA.janela[0]) naJanela = q / HZ
      if (naJanela >= 0 && q / HZ > naJanela + 10 && (c < TEMPERATURA.janela[0] || c > TEMPERATURA.janela[1])) foraDepois++
    }
    expect(naJanela).toBeGreaterThan(5)
    expect(naJanela).toBeLessThan(25)
    expect(foraDepois).toBe(0)
  })
  it("escorregando muito (o drift longo), esquenta além da janela", () => {
    const pn = novoPneu("medio")
    for (let k = 0; k < 600; k++) gastar(pn, ASFALTO, 1, 1.3, 1.3)
    expect(calorDe(pn)!).toBeGreaterThan(TEMPERATURA.janela[1])
    expect(aderenciaDoPneu(pn, ASFALTO)).toBeLessThan(0.95)
  })
})

describe("janela do pneu pela asa (dono, 24/12: o ZÊNITE colado no limite)", () => {
  it("o carro de rua esquenta como antes; o de muita asa, menos", async () => {
    const { aquecimentoDoCarro } = await import("../pneus")
    const { CARROS } = await import("../carros")
    for (const c of CARROS.filter((x) => x.classe === "rua")) expect(aquecimentoDoCarro(c.def.cla)).toBe(1)
    const z = CARROS.find((c) => c.id === "zenite")!.def
    expect(aquecimentoDoCarro(z.cla)).toBeLessThan(0.95)
    expect(aquecimentoDoCarro(z.cla)).toBeGreaterThan(0.85)
  })
})
