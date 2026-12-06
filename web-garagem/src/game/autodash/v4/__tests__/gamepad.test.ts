// Controle: zona morta, sinal do volante, gatilhos e freio de mão.
import { describe, expect, it } from "vitest"
import { PAD, converter, eixo } from "../gamepad"

const b = (value = 0, pressed = value > 0.5) => ({ value, pressed })
const botoes = (o: Record<number, number> = {}) => Array.from({ length: 17 }, (_, i) => b(o[i] ?? 0))

describe("gamepad", () => {
  it("zona morta zera o analógico parado e o resto começa do zero", () => {
    expect(eixo(0.05)).toBe(0)
    expect(eixo(PAD.zonaMorta + 0.001)).toBeGreaterThan(0)
    expect(eixo(PAD.zonaMorta + 0.001)).toBeLessThan(0.01)
    expect(eixo(1)).toBe(1); expect(eixo(-1)).toBe(-1)
  })
  it("analógico para a esquerda vira o volante para a esquerda (> 0), mais fino no centro", () => {
    expect(converter([-1, 0], botoes()).volante).toBe(1)
    expect(converter([1, 0], botoes()).volante).toBe(-1)
    const meio = converter([-0.5, 0], botoes()).volante
    expect(meio).toBeGreaterThan(0); expect(meio).toBeLessThan(0.45)
  })
  it("gatilhos dão gás e freio proporcionais; solto é zero", () => {
    const c = converter([0, 0], botoes({ 7: 0.6, 6: 0.02 }))
    expect(c.gas).toBe(0.6); expect(c.freio).toBe(0)
  })
  it("A ou RB puxam o freio de mão", () => {
    expect(converter([0, 0], botoes({ 0: 1 })).mao).toBe(true)
    expect(converter([0, 0], botoes({ 5: 1 })).mao).toBe(false) // RB agora sobe marcha
    expect(converter([0, 0], botoes()).mao).toBe(false)
  })
})
