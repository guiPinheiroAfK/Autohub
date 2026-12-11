import { describe, expect, it } from "vitest"
import { SEPARAR_RIVAL, separarDoJogador } from "../som"

describe("mixagem: o rival no mesmo giro do jogador", () => {
  it("no mesmo giro, baixa o rival e empurra o tom dele", () => {
    const s = separarDoJogador(6000, 6000)
    expect(s.ganho).toBeCloseTo(SEPARAR_RIVAL.ganho)
    expect(Math.abs(s.cents)).toBeCloseTo(SEPARAR_RIVAL.desvio)
  })
  it("um pouco acima, empurra para cima; um pouco abaixo, para baixo", () => {
    expect(separarDoJogador(6100, 6000).cents).toBeGreaterThan(0)
    expect(separarDoJogador(5900, 6000).cents).toBeLessThan(0)
  })
  it("uma oitava acima (o dobro do giro) também bate", () => {
    expect(separarDoJogador(12000, 6000).ganho).toBeLessThan(0.7)
  })
  it("longe de um semitom, não mexe", () => {
    expect(separarDoJogador(7000, 6000)).toEqual({ ganho: 1, cents: 0 })
    expect(separarDoJogador(4000, 0)).toEqual({ ganho: 1, cents: 0 })
  })
  it("o desvio nunca fecha a distância (o rival não cruza o tom do jogador)", () => {
    for (let r = 5700; r <= 6300; r += 25) {
      const s = separarDoJogador(r, 6000), antes = 1200 * Math.log2(r / 6000)
      if (antes !== 0) expect(Math.abs(antes + s.cents)).toBeGreaterThanOrEqual(Math.abs(antes))
    }
  })
})
