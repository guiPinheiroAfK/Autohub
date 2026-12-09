// Lote 3 (dono, 09/12): a lataria amassa por zona e volta ao original sem dano; o caminhão do
// guincho vem por fora, encosta no carro e vai embora.
import type { Mesh } from "three"
import { beforeAll, describe, expect, it } from "vitest"
import { amassarCarro } from "../amassado"
import { CARRO_TESTE } from "../carro"
import { novoDano } from "../dano"
import { GUINCHO_3D, poseDoGuincho } from "../guincho3d"
import { montarCarro } from "../modelo"
import { PISTA_TESTE, montarPista } from "../pista"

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
})

describe("guincho", () => {
  it("vem por fora do muro, para à frente do carro, levanta em 15 s e some", () => {
    const p = montarPista(PISTA_TESTE), q = { x: 0, y: 0, psi: 0, i: 300, s: 300, lado: 2 }
    expect(poseDoGuincho(p, q, 0).levou).toBe(false)
    const longe = poseDoGuincho(p, q, 1)
    // começa além do muro, do lado do carro
    const proj = (x: number, y: number) => Math.hypot(x - p.x[longe.i], y - p.y[longe.i])
    expect(proj(longe.x, longe.y)).toBeGreaterThan(p.muro)
    const parado = poseDoGuincho(p, q, GUINCHO_3D.levanta)
    expect(parado.levou).toBe(true)
    expect(Math.hypot(parado.x - (p.x[parado.i] - Math.sin(p.rumo[parado.i]) * 2), parado.y - (p.y[parado.i] + Math.cos(p.rumo[parado.i]) * 2))).toBeLessThan(0.01)
    expect(poseDoGuincho(p, q, GUINCHO_3D.some).sumiu).toBe(true)
  })
})
