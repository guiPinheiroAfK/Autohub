// Lote 3 (dono, 09/12): a lataria amassa por zona e volta ao original sem dano. (O guincho, que
// morava aqui, virou caminhão de verdade em 24/12: guincho.test.ts.)
import type { Mesh } from "three"
import { beforeAll, describe, expect, it } from "vitest"
import { amassarCarro } from "../amassado"
import { CARRO_TESTE } from "../carro"
import { novoDano } from "../dano"
import { montarCarro } from "../modelo"
import { FORMAS, VISUAL_PADRAO } from "../visual"

// o carro pinta adesivos e a sombra num canvas: no Node basta um de mentira (como visual.test)
beforeAll(() => {
  const base = { createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }), putImageData() {}, createLinearGradient: () => ({ addColorStop() {} }) }
  const ctx = new Proxy(base as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : () => {}), set: () => true })
  ;(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})

const pontas = (g: ReturnType<typeof montarCarro>) => {
  let x1 = -Infinity, zMin = Infinity
  for (const m of g.userData.carroceria as Mesh[]) {
    const P = m.geometry.getAttribute("position").array as Float32Array
    for (let k = 0; k < P.length; k += 3) { x1 = Math.max(x1, P[k]); zMin = Math.min(zMin, P[k + 2]) }
  }
  return { x1, zMin }
}

describe("carro amassado", () => {
  it("a frente destruída encolhe o bico, a esquerda entra a porta, e sem dano volta igual", () => {
    const g = montarCarro(CARRO_TESTE, undefined, "rival"), antes = pontas(g)
    amassarCarro(g, { ...novoDano(), frente: 1 })
    expect(pontas(g).x1).toBeLessThan(antes.x1 - 0.2)
    amassarCarro(g, { ...novoDano(), esquerda: 1 })
    expect(pontas(g).x1).toBeCloseTo(antes.x1, 5) // a frente voltou
    expect(pontas(g).zMin).toBeGreaterThan(antes.zMin + 0.02) // a esquerda (-z) entrou (a mossa ondula: a ponta mais de fora entra menos)
    amassarCarro(g, novoDano())
    expect(pontas(g)).toEqual(antes)
  })

  // dono, 16/12: "quando eu aperto o f8 o jogo crasha" (a asa virou um grupo e o amassado lia a geometria dele)
  it("o carro do jogador com asa amassa sem quebrar", () => {
    let comAsa = 0
    for (const forma of FORMAS) for (const asa of [0, 2]) {
      const g = montarCarro(CARRO_TESTE, { ...VISUAL_PADRAO, forma: forma.id, asa, kit: 3 }, "jogador")
      if (g.userData.asa) comAsa++
      expect(() => amassarCarro(g, { ...novoDano(), traseira: 1, frente: 1 })).not.toThrow()
    }
    expect(comAsa).toBeGreaterThan(0)
  })
})
