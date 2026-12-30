import { describe, expect, it } from "vitest"
import { OUVIR_RIVAL, seguraORival } from "../jogo-desenho"

// dono, 30/12: com 11 bots "senti o som bugando e travando": o motor de fora trocava de rival
// (e de motor) 6 vezes em menos de 1 s com dois carros à mesma distância
describe("o motor de fora não fica pulando de rival", () => {
  it("o que soa fica enquanto o outro não está bem mais perto", () => {
    expect(seguraORival(100, 90, 0.2)).toBe(true) // 5% mais perto: fica
    expect(seguraORival(100, 100 * OUVIR_RIVAL.troca ** 2 - 1, 0.2)).toBe(false) // bem mais perto: troca
  })
  it("depois de segurar um tempo, qualquer um mais perto leva", () => {
    expect(seguraORival(100, 90, OUVIR_RIVAL.segura + 0.1)).toBe(false)
  })
  it("mais longe nunca leva", () => {
    expect(seguraORival(100, 120, 10)).toBe(true)
  })
})
