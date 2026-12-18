// Pistas mais longas (dono, 18/12: "as voltas poderiam ser um pouco mais longas em alguns mapas")
import { describe, expect, it } from "vitest"
import { fora } from "../cenario-pecas"
import { PISTAS, montarPista } from "../pista"
import { lerPista, CHAVE_PISTA } from "../salvos"

const pista = (id: string) => montarPista(PISTAS.find((d) => d.id === id)!)

describe("Litoral mais longo", () => {
  it("Litoral com ~3,3 km e a Orla de quase 1 km", () => {
    const l = pista("litoral-longo")
    expect(l.comprimento).toBeGreaterThan(3200)
    const orla = l.retas.find((r) => r.nome === "Orla")!
    expect(orla.fim - orla.ini).toBeGreaterThan(900)
  })

  it("o Litoral inteiro fica do lado de terra: nenhum trecho chega no mar", () => {
    const p = pista("litoral-longo"), orla = p.retas.find((r) => r.nome === "Orla")!
    const h = p.rumo[orla.ini], lado = fora(p), nx = -Math.sin(h) * lado, ny = Math.cos(h) * lado
    const ox = p.x[orla.ini], oy = p.y[orla.ini]
    let mais = -Infinity
    for (let i = 0; i < p.n; i++) mais = Math.max(mais, (p.x[i] - ox) * nx + (p.y[i] - oy) * ny)
    expect(mais).toBeLessThan(1)
  })

  it("nenhum trecho encosta em outro (os muros não se cruzam)", () => {
    for (const p of [pista("litoral-longo")]) {
      const passo = 4, perto = 2 * p.muro + 2
      let menor = Infinity
      for (let i = 0; i < p.n; i += passo)
        for (let j = i + passo; j < p.n; j += passo) {
          if (Math.min(j - i, p.n - (j - i)) < 3 * perto) continue // vizinhos na própria pista
          menor = Math.min(menor, Math.hypot(p.x[i] - p.x[j], p.y[i] - p.y[j]))
        }
      expect(menor).toBeGreaterThan(perto)
    }
  })

  it("quem tinha escolhido o traçado antigo cai no novo", () => {
    const m = new Map<string, string>()
    globalThis.localStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } as Storage
    m.set(CHAVE_PISTA, "litoral"); expect(lerPista().id).toBe("litoral-longo")
    m.set(CHAVE_PISTA, "serra"); expect(lerPista().id).toBe("serra-longa")
  })
})
