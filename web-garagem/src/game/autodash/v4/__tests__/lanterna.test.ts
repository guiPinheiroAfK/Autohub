// Dono, 28/12 ("olha essa luz"): na chuva o halo da lanterna ficava num ponto de média da traseira
// (0,7 m de altura, no lado do farol), solto no ar ao lado do CARCARÁ. Agora ele sai da lanterna
// que cada modelo desenha.
import { beforeAll, describe, expect, it } from "vitest"
import { Vector3 } from "three"
import { GARAGEM } from "../carros"
import { LuzesNaChuva, TIPO_LUZ, ondeLanterna } from "../farois3d"
import { montarCarro } from "../modelo"

beforeAll(() => {
  const base = { createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }), putImageData() {}, createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), measureText: () => ({ width: 10 }) }
  const ctx = new Proxy(base as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : () => {}), set: () => true })
  ;(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})

describe("a lanterna de cada carro", () => {
  it.each(GARAGEM.map((c) => [c.def.nome, c] as const))("%s: o halo fica na lanterna do modelo", (_, c) => {
    const g = montarCarro(c.def), l = g.userData.lanterna as Vector3 | undefined
    expect(l).toBeTruthy()
    const t = ondeLanterna(c.def, g)
    expect(t.x).toBeLessThan(0)
    expect(Math.abs(t.x + c.def.comprimento / 2)).toBeLessThan(0.45)
    expect(t.y).toBeGreaterThan(0.4); expect(t.y).toBeLessThan(1.3)
    expect(t.z).toBeGreaterThan(0.2); expect(t.z).toBeLessThan(c.def.largura / 2)
    // o halo da freada, com o carro parado na origem e virado para +x
    const L = new LuzesNaChuva([], false)
    L.comecar(); L.carro(g, c.def, false, false, 1)
    const P = L.malha.geometry.getAttribute("aPos").array as Float32Array, D = L.malha.geometry.getAttribute("aDir").array as Float32Array
    const halos = [0, 1, 2, 3].filter((k) => D[k * 4 + 3] === TIPO_LUZ.halo)
    expect(halos.length).toBe(2)
    for (const k of halos) {
      expect(P[k * 4]).toBeCloseTo(t.x, 5); expect(P[k * 4 + 1]).toBeCloseTo(t.y, 5)
      expect(Math.abs(P[k * 4 + 2])).toBeCloseTo(t.z, 5)
    }
  })
})
