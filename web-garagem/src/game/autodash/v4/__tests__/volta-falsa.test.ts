// Volta falsa (estudo 11-pistas-longas.md): quando as amostras somam mais que o comprimento
// da volta (cada peça arredonda o passo), o fim da pista dava s além do comprimento e o carro
// "cruzava a linha" antes dela, fazendo uma volta válida de 0,05 s. A Serra × 2 tem
// n·PASSO 1,5 m maior que o comprimento.
import { describe, expect, it } from "vitest"
import { HZ } from "../carro"
import { CARROS } from "../carros"
import { linhaGuardada, perfil } from "../linha"
import { novoMundo, passoMundo } from "../mundo"
import { comandar } from "../piloto"
import { PASSO, PISTAS, PISTA_SERRA, type PistaDef, montarPista, projetar } from "../pista"

const serraX2: PistaDef = {
  ...PISTA_SERRA, id: "serra-x2",
  pecas: PISTA_SERRA.pecas.map((q) => (q.tipo === "reta" ? { ...q, m: q.m * 2 } : { ...q, raio: q.raio * 2 })),
}

describe("volta falsa", () => {
  it("a Serra × 2 tem amostras a mais que o comprimento (o caso que dava a volta falsa)", () => {
    const p = montarPista(serraX2)
    expect(p.n * PASSO - p.comprimento).toBeGreaterThan(1)
  })

  it.each([serraX2, ...PISTAS].map((d) => [d.id, d] as const))("%s: s fica em [0, comprimento) e só volta a 0 na linha", (_id, d) => {
    const p = montarPista(d)
    let ant = -1
    for (let i = 0; i < p.n; i++) {
      const s = projetar(p, p.x[i], p.y[i], i).s
      expect(s).toBeGreaterThanOrEqual(0)
      expect(s).toBeLessThan(p.comprimento)
      if (i > 0) expect(s).toBeGreaterThan(ant) // cresce sempre: não "cruza a linha" no meio
      ant = s
    }
  })

  it("Serra × 2: nenhuma volta abaixo de metade da volta do piloto", () => {
    const p = montarPista(serraX2), def = CARROS[0].def, t = linhaGuardada(p), v = perfil(t, def, { fator: 0.92 })
    const w = novoMundo(p, def), pil = { trajeto: t, alvo: (_: unknown, i: number) => v[i] }
    const voltas: number[] = []
    for (let q = 0; q < 400 * HZ && voltas.length < 2; q++) {
      const a = w.voltaIni
      passoMundo(w, comandar(w, pil))
      if (w.voltaIni !== a && w.ultima !== null) voltas.push(w.ultima)
    }
    expect(voltas).toHaveLength(2)
    for (const t of voltas) expect(t).toBeGreaterThan(90) // ~7 km a 92%: perto de 2 min
  })
})
