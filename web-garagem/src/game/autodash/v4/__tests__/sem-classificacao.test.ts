// A corrida sem classificação (corrida.ts gradeSemClassificacao; dono, 24/12).
import { describe, expect, it } from "vitest"
import { EU, casaNaGrade, gradeSemClassificacao, novaCorrida } from "../corrida"

const rivais = [{ nome: "ROCHA", tempo: 82 }, { nome: "KATO", tempo: 80 }, { nome: "VIDAL", tempo: 84 }, { nome: "LIMA", tempo: 81 }]

describe("grade sem classificação", () => {
  it("o jogador fica na casa escolhida; os rivais em volta, do mais rápido ao mais lento", () => {
    for (const casa of [0, 2, 4]) {
      const c = novaCorrida(5)
      const g = gradeSemClassificacao(c, rivais, casa, 7)
      expect(g).toHaveLength(5)
      expect(casaNaGrade(c)).toBe(casa)
      const r = g.filter((x) => !x.eu).map((x) => x.tempo!)
      expect([...r].sort((a, b) => a - b)).toEqual(r)
    }
  })
  it("casa além do fim vai para o último lugar", () => {
    const c = novaCorrida(5)
    gradeSemClassificacao(c, rivais, 99, 1)
    expect(c.grade.at(-1)!.nome).toBe(EU)
  })
})
