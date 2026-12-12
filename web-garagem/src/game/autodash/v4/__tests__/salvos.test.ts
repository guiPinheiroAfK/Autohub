// Gravar no navegador (salvos.ts): armazenamento bloqueado ou cheio não pode derrubar o jogo.
import { afterEach, describe, expect, it, vi } from "vitest"
import { CHAVE_VOLTAS, gravar, ler } from "../salvos"

/** Um armazenamento de mentira que aceita até `teto` letras somadas. */
function armazem(teto: number) {
  const m = new Map<string, string>()
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => {
      let soma = v.length
      for (const [c, x] of m) if (c !== k) soma += x.length
      if (soma > teto) throw new Error("cheio")
      m.set(k, v)
    },
  }
}

describe("gravar", () => {
  afterEach(() => { vi.unstubAllGlobals() })

  it("com os dados do site bloqueados, ler dá null e gravar dá false, sem lançar", () => {
    const antes = Object.getOwnPropertyDescriptor(globalThis, "localStorage")
    Object.defineProperty(globalThis, "localStorage", { configurable: true, get() { throw new Error("SecurityError") } })
    try {
      expect(gravar("x", "1")).toBe(false)
      expect(ler("x")).toBeNull()
    } finally {
      if (antes) Object.defineProperty(globalThis, "localStorage", antes); else delete (globalThis as { localStorage?: unknown }).localStorage
    }
  })

  it("cheio, as voltas mais velhas saem para o recorde novo caber", () => {
    vi.stubGlobal("localStorage", armazem(60))
    expect(gravar(CHAVE_VOLTAS, JSON.stringify([11111111, 22222222, 33333333, 44444444, 55555555]))).toBe(true)
    expect(gravar("recorde", "x".repeat(30))).toBe(true)
    expect(ler("recorde")).toHaveLength(30)
    expect(JSON.parse(ler(CHAVE_VOLTAS)!).at(-1)).toBe(55555555)
  })
})
