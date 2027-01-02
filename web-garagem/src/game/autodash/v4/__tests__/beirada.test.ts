// A beirada do Quarto (beirada.ts; dono, 28/12: "existir a possibilidade do carro cair para fora
// em alguns cantos"): no alto da pilha de livros a borda some e o carro que passa dela cai e
// volta para a pista; no chão a borda segura como sempre.
import { describe, expect, it } from "vitest"
import { BEIRADA, beiradasDa } from "../beirada"
import { CARRO_TESTE, HZ } from "../carro"
import { novoMundo, passoMundo } from "../mundo"
import { PISTA_QUARTO, PISTA_TESTE, montarPista, projetar } from "../pista"

const solto = { acel: 0, freio: 0, volante: 0, freioMao: false } as never

function noLado(i: number) {
  const p = montarPista(PISTA_QUARTO), w = novoMundo(p, CARRO_TESTE), c = w.carro
  // de frente para fora, a 12 m/s, a 1 m da linha da borda
  const nx = -Math.sin(p.rumo[i]), ny = Math.cos(p.rumo[i]), d = p.muro - 1
  c.x = p.x[i] + nx * d; c.y = p.y[i] + ny * d; c.psi = p.rumo[i] + Math.PI / 2; c.vx = 12
  w.proj = projetar(p, c.x, c.y, i)
  return { p, w, c }
}

describe("a beirada do Quarto", () => {
  it("só o alto da pilha de livros fica sem borda, e só no Quarto", () => {
    const m = beiradasDa(montarPista(PISTA_QUARTO))!
    const n = m.reduce((a, b) => a + b, 0)
    expect(n).toBeGreaterThan(10)
    expect(n).toBeLessThan(m.length * 0.15)
    expect(beiradasDa(montarPista(PISTA_TESTE))).toBeNull()
  })

  it("no alto, quem passa da beirada cai e volta para a pista com a volta perdida", () => {
    const p0 = montarPista(PISTA_QUARTO), m = beiradasDa(p0)!, i = m.indexOf(1) + 4
    const { p, w, c } = noLado(i)
    w.voltaIni = 0
    let caiu = false
    for (let k = 0; k < HZ; k++) { passoMundo(w, solto); if (c.queda != null) { caiu = true; break } }
    expect(caiu).toBe(true)
    expect(w.invalida).toBe(true)
    for (let k = 0; k < (BEIRADA.cai + 0.2) * HZ; k++) passoMundo(w, solto)
    expect(c.queda).toBeNull()
    expect(Math.abs(projetar(p, c.x, c.y, w.proj.i).lado)).toBeLessThan(0.5)
  })

  it("no chão a borda segura: ninguém cai", () => {
    const { p, w, c } = noLado(5)
    for (let k = 0; k < 2 * HZ; k++) passoMundo(w, solto)
    expect(c.queda).toBeNull()
    expect(Math.abs(projetar(p, c.x, c.y, w.proj.i).lado)).toBeLessThanOrEqual(p.muro + 0.1)
  })
})
