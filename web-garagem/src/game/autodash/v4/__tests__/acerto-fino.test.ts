// O acerto fino da Mecânica (preparacao.ts AJUSTES_FINOS): pacote do carro, 24/12.
import { describe, expect, it } from "vitest"
import { CARROS } from "../carros"
import { PREPARACAO_ORIGINAL, lerPreparacao, preparar } from "../preparacao"

const K = CARROS.find((c) => c.id === "kitsune")!.def

describe("acerto fino", () => {
  it("sem mexer, o carro de fábrica (o mesmo objeto)", () => {
    expect(preparar(K, { ...PREPARACAO_ORIGINAL, asaFina: 0, freioFrente: 0, balanco: 0, pressao: 0 })).toBe(K)
  })
  it("cada ajuste mexe para o lado certo, e entra no id", () => {
    const d = preparar(K, { ...PREPARACAO_ORIGINAL, asaFina: 2, freioFrente: -1, balanco: 3, pressao: -2 })
    expect(d.id).toBe(`${K.id}-prep00000f5261`) // cada passo +3
    expect(d.cla).toBeGreaterThan(K.cla)
    expect(d.cda).toBeGreaterThan(K.cda)
    expect(d.freioFrente).toBeLessThan(K.freioFrente)
    expect(d.equilibrio).toBeGreaterThan(K.equilibrio)
    expect(d.mu).toBeGreaterThan(K.mu) // pressão baixa agarra mais
    expect(d.gastaPneu).toBeGreaterThan(1) // e gasta mais
    // o resto fica como era
    expect(d.motor).toEqual(K.motor)
    expect(d.massa).toBe(K.massa)
  })
  it("fora da faixa, o guardado volta para o de fábrica", () => {
    const m = new Map<string, string>([["autodash_v4_preparacao:kitsune", JSON.stringify({ motor: 0, asaFina: 9, balanco: -2, pressao: 1.5 })]])
    ;(globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
    try {
      const p = lerPreparacao("kitsune")
      expect(p.asaFina ?? 0).toBe(0)
      expect(p.balanco).toBe(-2)
      expect(p.pressao ?? 0).toBe(0)
    } finally { delete (globalThis as { localStorage?: unknown }).localStorage }
  })
})
