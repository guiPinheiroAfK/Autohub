// Preparação mecânica (dono, 23/12): o original é o carro de sempre; cada peça mexe no que diz, e
// o id de física muda (recordes à parte).
import { describe, expect, it } from "vitest"
import { CARROS } from "../carros"
import { GRUPOS_PREP, PREPARACAO_ORIGINAL, fichaDoCarro, lerPreparacao, preparar, temPreparacao } from "../preparacao"

describe("preparação", () => {
  it("tudo original devolve o próprio carro", () => {
    for (const c of CARROS) expect(preparar(c.def, PREPARACAO_ORIGINAL)).toBe(c.def)
    expect(temPreparacao(PREPARACAO_ORIGINAL)).toBe(false)
  })

  it("cada peça muda o id e o número que diz", () => {
    const d = CARROS[0].def
    const m = preparar(d, { ...PREPARACAO_ORIGINAL, motor: 3 })
    expect(m.id).not.toBe(d.id)
    expect(m.motor.curva[2][1]).toBeCloseTo(d.motor.curva[2][1] * 1.2)
    expect(preparar(d, { ...PREPARACAO_ORIGINAL, peso: 2 }).massa).toBeCloseTo(d.massa * 0.9)
    expect(preparar(d, { ...PREPARACAO_ORIGINAL, pneu: 2 }).mu).toBeCloseTo(d.mu * 1.06)
    expect(preparar(d, { ...PREPARACAO_ORIGINAL, freio: 2 }).freio).toBeCloseTo(d.freio * 1.15)
    const ids = new Set(GRUPOS_PREP.map((g) => preparar(d, { ...PREPARACAO_ORIGINAL, [g.chave]: 1 }).id))
    expect(ids.size).toBe(GRUPOS_PREP.length)
  })

  it("a ficha mostra o ganho: motor acelera, freio para antes", () => {
    const d = CARROS[0].def, f = fichaDoCarro(d)
    expect(f.zeroCem).toBeGreaterThan(2); expect(f.zeroCem).toBeLessThan(10)
    expect(fichaDoCarro(preparar(d, { ...PREPARACAO_ORIGINAL, motor: 3 })).zeroCem).toBeLessThan(f.zeroCem)
    expect(fichaDoCarro(preparar(d, { ...PREPARACAO_ORIGINAL, freio: 2 })).freio).toBeLessThan(f.freio)
  })

  it("lê o original sem nada guardado e ignora valor estranho", () => {
    const m = new Map<string, string>()
    ;(globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
    try {
      expect(lerPreparacao("teste_x")).toEqual(PREPARACAO_ORIGINAL)
      m.set("autodash_v4_preparacao:teste_x", JSON.stringify({ motor: 9, pneu: 1, peso: "a" }))
      expect(lerPreparacao("teste_x")).toEqual({ ...PREPARACAO_ORIGINAL, pneu: 1 })
    } finally { delete (globalThis as { localStorage?: unknown }).localStorage }
  })
})
