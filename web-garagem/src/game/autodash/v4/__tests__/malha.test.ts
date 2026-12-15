import { Box3 } from "three"
import { describe, expect, it } from "vitest"
import { GARAGEM } from "../carros"
import { MALHAS, pecasDaMalha } from "../malha"
import { CREDITOS_MALHA, FORMAS } from "../visual"

const kitsune = GARAGEM.find((c) => c.id === "kitsune")!.def

describe("carroceria de malha pronta (malha.ts)", () => {
  const pecas = pecasDaMalha("kitsune", kitsune.a, kitsune.b, kitsune.largura)
  const caixa = (n: keyof typeof pecas) => new Box3().setFromBufferAttribute(pecas[n]!.getAttribute("position") as never)

  it("toda malha tem crédito, e toda forma com malha aponta para uma que existe", () => {
    for (const id of Object.keys(MALHAS)) expect(CREDITOS_MALHA[id]?.autor).toBeTruthy()
    for (const f of FORMAS) if (f.malha) expect(MALHAS[f.malha]).toBeDefined()
  })

  it("o KITSUNE cai no lugar do carro: no chão, com o bico na frente do eixo e dentro da largura", () => {
    const t = caixa("tinta")
    expect(t.min.y).toBeGreaterThanOrEqual(0)
    expect(t.max.y).toBeGreaterThan(1.1); expect(t.max.y).toBeLessThan(1.5) // um cupê de ~1,3 m
    expect(t.max.x).toBeGreaterThan(kitsune.a + 0.6); expect(t.min.x).toBeLessThan(-kitsune.b - 0.6)
    expect(t.max.z).toBeLessThan(kitsune.largura / 2 + 0.15) // até a ponta do retrovisor
  })

  it("faróis na frente, lanternas e escapamento atrás", () => {
    expect(caixa("farol").min.x).toBeGreaterThan(kitsune.a)
    expect(caixa("lanterna").max.x).toBeLessThan(-kitsune.b)
    expect(caixa("metal").max.x).toBeLessThan(-kitsune.b)
  })

  it("toda malha cai no lugar do seu carro: no chão, faróis na frente e lanternas atrás", () => {
    for (const id of Object.keys(MALHAS)) {
      const def = GARAGEM.find((c) => c.id === id)!.def
      const ps = pecasDaMalha(id, def.a, def.b, def.largura)
      const cx = (n: keyof typeof ps) => new Box3().setFromBufferAttribute(ps[n]!.getAttribute("position") as never)
      const t = cx("tinta")
      expect(t.min.y, id).toBeGreaterThanOrEqual(0)
      // a picape (VAQUEIRO, uma C10) é mais alta que os carros
      expect(t.max.y, id).toBeGreaterThan(1.0); expect(t.max.y, id).toBeLessThan(id === "vaqueiro" ? 1.8 : 1.5)
      // balanço de pelo menos meio metro (um carro de motor central pode ter a traseira curta)
      expect(t.max.x, id).toBeGreaterThan(def.a + 0.5); expect(t.min.x, id).toBeLessThan(-def.b - 0.5)
      expect(cx("farol").min.x, id).toBeGreaterThan(def.a)
      expect(cx("lanterna").max.x, id).toBeLessThan(-def.b)
    }
  })

  it("peças prontas para juntar: sem índice, com normal e uv", () => {
    for (const g of Object.values(pecas)) {
      expect(g!.index).toBeNull()
      expect(g!.getAttribute("normal")).toBeDefined()
      expect(g!.getAttribute("uv").count).toBe(g!.getAttribute("position").count)
    }
  })
})
