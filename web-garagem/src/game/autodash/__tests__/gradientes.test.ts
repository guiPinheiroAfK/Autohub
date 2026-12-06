import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { degradeVertical, haloElipse } from "../render/gradientes"

// canvas de mentira: conta quantos sprites foram criados e quantas vezes foram pintados
let criados = 0
let pinturas = 0

function ctxFalso(desenhos: number[][] = [], retangulos: number[][] = []) {
  return {
    fillStyle: "",
    drawImage: (_img: unknown, ...a: number[]) => { desenhos.push(a) },
    fillRect: (...a: number[]) => { retangulos.push(a) },
  } as unknown as CanvasRenderingContext2D
}

beforeEach(() => {
  criados = 0; pinturas = 0
  const pintor = () => {
    const g = { addColorStop() {} }
    return {
      createLinearGradient: () => { pinturas++; return g },
      createRadialGradient: () => { pinturas++; return g },
      fillRect() {}, clearRect() {}, beginPath() {}, ellipse() {}, fill() {},
    }
  }
  vi.stubGlobal("document", { createElement: () => { criados++; const c = pintor(); return { width: 0, height: 0, getContext: () => c } } })
})
afterEach(() => { vi.unstubAllGlobals() })

describe("degradês pré-desenhados", () => {
  const paradas = [[0, "#000000"], [1, "#ffffff"]] as const

  it("pinta uma vez e reaproveita enquanto as cores não mudam", () => {
    const ctx = ctxFalso()
    for (let i = 0; i < 100; i++) degradeVertical(ctx, "ceu", 0, 100, paradas, 0, 0, 10, 100)
    expect(criados).toBe(1)
    expect(pinturas).toBe(1)
    degradeVertical(ctx, "ceu", 0, 100, [[0, "#111111"], [1, "#ffffff"]], 0, 0, 10, 100)
    expect(criados).toBe(1)   // mesmo canvas
    expect(pinturas).toBe(2)  // repintado
  })

  it("fora do intervalo preenche com a cor da ponta", () => {
    const desenhos: number[][] = [], retangulos: number[][] = []
    degradeVertical(ctxFalso(desenhos, retangulos), "x", 100, 200, paradas, 0, 50, 10, 200)
    expect(retangulos).toEqual([[0, 50, 10, 50], [0, 200, 10, 50]])
    expect(desenhos).toEqual([[0, 0, 1, 256, 0, 100, 10, 100]])
  })

  it("recorta a faixa quando o retângulo é menor que o degradê", () => {
    const desenhos: number[][] = []
    degradeVertical(ctxFalso(desenhos), "y", 0, 100, paradas, 0, 50, 10, 25)
    expect(desenhos).toEqual([[0, 128, 1, 64, 0, 50, 10, 25]])
  })

  it("o halo de mesma forma em tamanhos diferentes não é repintado", () => {
    const ctx = ctxFalso()
    for (const s of [34, 48, 78]) haloElipse(ctx, "nuvem", 0, 0, s * 1.7, s * 0.55, s * 0.08, s, [[0, "#ffffff"], [1, "#000000"]])
    expect(pinturas).toBe(1)
  })
})
