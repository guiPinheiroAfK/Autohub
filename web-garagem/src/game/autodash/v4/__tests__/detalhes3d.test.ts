// Os detalhes de autódromo (dono, 16/12): salsichas no miolo das curvas lentas, TecPro atrás do
// muro nas médias, a passarela longe da largada e da pit lane, e a coluna de posições.
import { describe, expect, it } from "vitest"
import { DETALHES, type LinhaDaColuna, lugarDaPassarela, pintarColuna, salsichas, siglaDa, tecpro } from "../detalhes3d"
import { PISTAS, montarPista, projetar } from "../pista"

const pistas = PISTAS.filter((d) => ["proto-1", "internacional", "planalto"].includes(d.id)).map((d) => montarPista(d))

describe("detalhes de autódromo", () => {
  it("salsichas só por dentro das curvas lentas, logo depois da zebra", () => {
    for (const p of pistas) {
      const gs = salsichas(p)
      expect(gs.length).toBeGreaterThan(0)
      for (const g of gs.slice(0, 30)) {
        g.computeBoundingBox()
        const c = g.boundingBox!.getCenter(g.boundingBox!.min.clone())
        const q = projetar(p, c.x, -c.z)
        expect(Math.abs(q.lado)).toBeGreaterThan(p.meia + 1.1)
        expect(Math.abs(q.lado)).toBeLessThan(p.meia + 2.2)
        expect(g.boundingBox!.max.y - p.z[q.i]).toBeLessThan(DETALHES.salsicha.alto + 0.02)
      }
    }
  })

  it("TecPro atrás do muro e nunca onde não há muro", () => {
    for (const p of pistas) {
      for (const g of tecpro(p, () => true).slice(0, 40)) {
        g.computeBoundingBox()
        const c = g.boundingBox!.getCenter(g.boundingBox!.min.clone())
        expect(Math.abs(projetar(p, c.x, -c.z).lado)).toBeGreaterThan(p.muro)
      }
      expect(tecpro(p, () => false)).toHaveLength(0)
    }
  })

  it("a passarela fica numa reta, longe da largada e fora da pit lane", () => {
    for (const p of pistas) {
      const i = lugarDaPassarela(p)
      if (i === null) continue
      const s = i * (p.comprimento / p.n)
      expect(Math.min(s, p.comprimento - s)).toBeGreaterThanOrEqual(DETALHES.passarela.longeDaLargada)
      if (p.pit) expect(s < p.pit.entra - 40 || s > p.pit.sai + 40).toBe(true)
      expect(Math.abs(p.k[i])).toBeLessThan(1 / 1000)
    }
  })

  it("a coluna pinta as posições e o jogador em amarelo", () => {
    const usados: string[] = [], cores: string[] = []
    const ctx = new Proxy({}, {
      get: (_, k) => (k === "fillText" ? (t: string) => { usados.push(t); cores.push(estilo) } : () => {}),
      set: (_, k, v) => { if (k === "fillStyle") estilo = v; return true },
    }) as unknown as CanvasRenderingContext2D
    let estilo = ""
    const linhas: LinhaDaColuna[] = [{ texto: "7 ROCHA", eu: false }, { texto: "VOCÊ", eu: true }]
    pintarColuna(ctx, "AT", linhas)
    expect(usados).toContain("VOCÊ")
    expect(cores[usados.indexOf("VOCÊ")]).toBe("#facc15")
    expect(siglaDa("Autódromo de Teste")).toBe("AT")
  })
})
