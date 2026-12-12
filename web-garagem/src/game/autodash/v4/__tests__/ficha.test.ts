// A tabela FICHAS (ficha.ts) bate com o que os carros fazem hoje. FICHA_TABELA=1 imprime a nova.
import { describe, expect, it } from "vitest"
import { GARAGEM } from "../carros"
import { FICHAS, fichaDe, medir } from "../ficha"

describe("ficha dos carros", () => {
  it.each(GARAGEM.map((c) => [c.nome, c.id] as const))("%s: a tabela bate com a medida", (_n, id) => {
    const c = GARAGEM.find((x) => x.id === id)!, m = medir(c.def)
    if (process.env.FICHA_TABELA) console.log(`FICHA   ${id}: { maxima: ${m.maxima}, zeroCem: ${m.zeroCem} },`)
    expect(FICHAS[id], id).toBeDefined()
    expect(Math.abs(FICHAS[id].maxima - m.maxima), id).toBeLessThanOrEqual(2)
    expect(Math.abs(FICHAS[id].zeroCem - m.zeroCem), id).toBeLessThanOrEqual(0.15)
  })

  it("a parte que sai da definição faz sentido", () => {
    for (const c of GARAGEM) {
      const f = fichaDe(c.id, c.def)
      expect(f.cv, c.id).toBeGreaterThan(100)
      expect(f.cv, c.id).toBeLessThan(1300)
      expect(f.frente, c.id).toBeGreaterThan(0.3)
      expect(f.frente, c.id).toBeLessThan(0.7)
      expect(f.zeroCem, c.id).toBeGreaterThan(1.5)
      expect(f.zeroCem, c.id).toBeLessThan(10)
    }
    expect(fichaDe("faisca", GARAGEM.find((c) => c.id === "faisca")!.def).tracao).toBe("dianteira")
    expect(fichaDe("raijin", GARAGEM.find((c) => c.id === "raijin")!.def).tracao).toBe("integral")
    expect(fichaDe("carcara", GARAGEM.find((c) => c.id === "carcara")!.def).tracao).toBe("traseira")
  })
})
