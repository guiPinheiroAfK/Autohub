// Dono, 15/12: "palmas e o som da torcida". A plateia se ouve de onde a câmera está.
import { describe, expect, it } from "vitest"
import { PLATEIA, animoDaPlateia, nivelDasPalmas, pertoDaPlateia } from "../plateia"
import { TORCIDA } from "../torcida3d"

describe("o som da plateia", () => {
  it("cheia perto da arquibancada, cai com a distância e some de longe sem degrau", () => {
    expect(pertoDaPlateia(0)).toBe(1)
    expect(pertoDaPlateia(PLATEIA.perto)).toBe(1)
    expect(pertoDaPlateia(30)).toBeCloseTo(0.5)
    expect(pertoDaPlateia(PLATEIA.some)).toBe(0)
    // sem degrau perto do fim do alcance
    expect(pertoDaPlateia(PLATEIA.some - 1)).toBeLessThan(0.01)
    for (let d = 0; d < PLATEIA.some; d += 5) expect(pertoDaPlateia(d + 5)).toBeLessThanOrEqual(pertoDaPlateia(d))
  })
  it("vibra quando um carro passa na frente (como a torcida levanta) e não liga de longe", () => {
    const L = 3000
    expect(animoDaPlateia(500, [500], L)).toBe(1)
    expect(animoDaPlateia(500, [500 + TORCIDA.perto], L)).toBe(1)
    expect(animoDaPlateia(500, [500 + TORCIDA.longe], L)).toBe(0)
    expect(animoDaPlateia(500, [500 + (TORCIDA.perto + TORCIDA.longe) / 2], L)).toBeCloseTo(0.5)
    // a volta fecha: a 10 m da linha, do outro lado do zero
    expect(animoDaPlateia(5, [L - 5], L)).toBe(1)
    // o mais perto manda
    expect(animoDaPlateia(500, [1500, 510], L)).toBe(1)
    expect(animoDaPlateia(500, [], L)).toBe(0)
  })
  it("palmas: caladas sem carro nem festa, baixas com carro passando, cheias na festa", () => {
    expect(nivelDasPalmas({ perto: 1, animo: 0, festa: 0 })).toBe(0)
    expect(nivelDasPalmas({ perto: 1, animo: 1, festa: 0 })).toBe(PLATEIA.passa)
    expect(nivelDasPalmas({ perto: 1, animo: 1, festa: 1 })).toBe(PLATEIA.festa)
    expect(PLATEIA.festa).toBeGreaterThan(PLATEIA.passa * 2)
  })
})
