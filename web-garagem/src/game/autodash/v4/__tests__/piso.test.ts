// O chão sob as rodas (só som e câmera): zebra só nas curvas, grama fora dela.
import { describe, expect, it } from "vitest"
import { CARRO_TESTE } from "../carro"
import { ZEBRA, novoMundo, piso } from "../mundo"
import { PISTA_TESTE, montarPista } from "../pista"

const p = montarPista(PISTA_TESTE)
const curva = Array.from(p.k).findIndex((k) => Math.abs(k) > 1 / 100)
const reta = Array.from(p.k).findIndex((k) => Math.abs(k) < ZEBRA.curvatura / 4)
const meiaCarro = CARRO_TESTE.largura / 2

function em(i: number, lado: number) {
  const w = novoMundo(p, CARRO_TESTE)
  w.proj = { ...w.proj, i, lado }
  return piso(w)
}

describe("piso", () => {
  it("no meio do asfalto não há zebra nem grama", () => {
    expect(em(curva, 0)).toEqual({ zebra: 0, grama: 0, brita: 0 })
  })
  it("roda de fora na zebra da curva", () => {
    expect(em(curva, p.meia + 0.3 - meiaCarro).zebra).toBe(1)
    expect(em(curva, p.meia + 0.3 - meiaCarro).grama).toBe(0)
  })
  it("na reta não tem zebra: a roda de fora já está na grama", () => {
    const r = em(reta, p.meia + 0.3 - meiaCarro)
    expect(r.zebra).toBe(0)
    expect(r.grama).toBe(0.5)
  })
  it("o carro inteiro fora é grama cheia", () => {
    expect(em(reta, p.meia + meiaCarro + 1).grama).toBe(1)
  })
})
