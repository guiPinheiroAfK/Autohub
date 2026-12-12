// Medalhas por classe (medalhas.ts, MEDALHAS_CLASSE; lobby.ts, quadroPorClasse): a meta da
// classe fica entre as metas dos carros dela, e o quadro usa a melhor volta de qualquer carro.
import { describe, expect, it } from "vitest"
import { CARROS } from "../carros"
import { quadroPorClasse, type LinhaRecordes } from "../lobby"
import { MEDALHAS, MEDALHAS_CLASSE, medalhaDaClasse } from "../medalhas"
import { PISTAS } from "../pista"

describe("medalhas por classe", () => {
  it("em toda pista e classe, a meta fica entre a do carro mais lento e a do mais rápido", () => {
    for (const p of PISTAS) for (const classe of ["rua", "gt", "prototipo"] as const) {
      const m = MEDALHAS_CLASSE[p.id][classe]!, dos = CARROS.filter((c) => c.classe === classe).map((c) => MEDALHAS[p.id][c.id])
      for (const k of ["ouro", "prata", "bronze"] as const) {
        expect(m[k]).toBeGreaterThanOrEqual(Math.min(...dos.map((d) => d[k])) - 0.05)
        expect(m[k]).toBeLessThanOrEqual(Math.max(...dos.map((d) => d[k])) + 0.05)
      }
      expect(m.ouro).toBeLessThan(m.prata); expect(m.prata).toBeLessThan(m.bronze)
    }
  })

  it("o quadro pega a melhor volta da classe, de qualquer carro", () => {
    const p = PISTAS[0], gt = MEDALHAS_CLASSE[p.id].gt!
    const linha = (id: string, t: number | null): LinhaRecordes => ({
      variante: { carro: CARROS.find((c) => c.id === id)!, idFisica: id } as LinhaRecordes["variante"],
      tempos: PISTAS.map((_, i) => ({ tempo: i === 0 ? t : null, medalha: null })),
    })
    const q = quadroPorClasse([linha("carcara", gt.bronze + 2), linha("brasa", gt.ouro - 0.1), linha("raijin", 1)])
    const g = q.find((l) => l.classe === "gt")!.pistas[0]
    expect(g.carro).toBe("BRASA"); expect(g.medalha).toBe("ouro")
    expect(medalhaDaClasse(p.id, "gt", gt.prata)).toBe("prata")
    expect(q.find((l) => l.classe === "prototipo")!.pistas[0].tempo).toBeNull()
  })
})
