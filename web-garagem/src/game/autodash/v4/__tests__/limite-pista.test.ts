// Limite da pista com meio-termo (dono, 07/12: "pisei 75% na grama no último segundo da volta e
// tive ela totalmente invalidada"): sair do asfalto só invalida quando ganha caminho.
import { describe, expect, it } from "vitest"
import { CARRO_TESTE } from "../carro"
import { type Trajeto } from "../linha"
import { LIMITE_PISTA, ganhoForaDaPista } from "../mundo"
import { montarPista, PISTA_TESTE } from "../pista"
import { correr, perfil, type Piloto } from "./pilotos"

const pista = montarPista(PISTA_TESTE)
/** A mesma pista com grama por fora das curvas (sem a área de escape asfaltada de 17/12). */
const naGrama = montarPista({ ...PISTA_TESTE, escapes: false })

/** A linha central deslocada `desl` m para dentro das curvas (< 0: para fora), com rampa suave. */
function deslocada(desl: number): Trajeto {
  const n = new Float64Array(pista.n), x = new Float64Array(pista.n), y = new Float64Array(pista.n), R = 25
  for (let i = 0; i < pista.n; i++) {
    let soma = 0
    for (let o = -R; o <= R; o++) soma += Math.sign(pista.k[(i + o + pista.n) % pista.n])
    n[i] = desl * (soma / (2 * R + 1))
    x[i] = pista.x[i] - Math.sin(pista.rumo[i]) * n[i]; y[i] = pista.y[i] + Math.cos(pista.rumo[i]) * n[i]
  }
  return { x, y, n }
}
const piloto = (t: Trajeto): Piloto => { const v = perfil(t, CARRO_TESTE, { fator: 0.75 }); return { trajeto: t, alvo: (_w, i) => v[i] } }

describe("limite da pista", () => {
  it("abrir por fora das curvas, na grama, custa tempo mas a volta vale", () => {
    const r = correr(naGrama, CARRO_TESTE, piloto(deslocada(-(pista.meia + 2.5))))
    expect(r.mundo.toquesMuro).toBe(0)
    expect(r.erros).not.toContain("cortou")
    expect(r.invalidas).toBe(0)
  })

  it("na área de escape asfaltada, o carro inteiro além da zebra invalida (regra da F1)", () => {
    const r = correr(pista, CARRO_TESTE, piloto(deslocada(-(pista.meia + 2.5))))
    expect(r.erros).toContain("limite")
    expect(r.invalidas).toBe(r.tempos.length)
  })

  it("na corrida com voltas, cortar e passar do limite só somam penalidade: a volta vale (dono, 18/12)", () => {
    const fora = correr(pista, CARRO_TESTE, piloto(deslocada(-(pista.meia + 2.5))), 2, 400, true)
    expect(fora.erros).toContain("limite")
    expect(fora.invalidas).toBe(0)
    expect(fora.mundo.cortes).toBeGreaterThan(0)
    const dentro = correr(pista, CARRO_TESTE, piloto(deslocada(pista.meia + 5)), 2, 400, true)
    expect(dentro.erros).toContain("cortou")
    expect(dentro.invalidas).toBe(0)
    expect(dentro.mundo.cortes).toBeGreaterThan(0)
  })

  it("na área de escape, pôr só as rodas de fora na zebra não invalida", () => {
    const r = correr(pista, CARRO_TESTE, piloto(deslocada(-(pista.meia - 0.4))))
    expect(r.erros).not.toContain("limite")
    expect(r.invalidas).toBe(0)
  })

  it("cortar por dentro das curvas ganha caminho e invalida a volta", () => {
    const r = correr(pista, CARRO_TESTE, piloto(deslocada(pista.meia + 5)))
    expect(r.mundo.toquesMuro).toBe(0)
    expect(r.erros).toContain("cortou")
    expect(r.invalidas).toBe(r.tempos.length)
  })

  it("na reta, andar fora não ganha nada; por dentro da curva ganha, por fora perde", () => {
    const reta = pista.retas.length ? Math.floor((pista.retas[0].ini + pista.retas[0].fim) / 2) : 0
    expect(Math.abs(pista.k[reta])).toBeLessThan(1e-6)
    expect(ganhoForaDaPista(pista, reta, 8, 1, 1, 2)).toBeCloseTo(0, 6)
    const c = pista.curvas[0], i = Math.floor((c.ini + c.fim) / 2), dentro = Math.sign(pista.k[i])
    const borda = pista.meia + 1, d = borda + 2
    // andando paralelo à pista: o carro a `d` m faz ds·(1 − k·d)
    const anda = (lado: number) => 1 - pista.k[i] * lado
    expect(ganhoForaDaPista(pista, i, dentro * d, 1, anda(dentro * d), 2)).toBeGreaterThan(0)
    expect(ganhoForaDaPista(pista, i, -dentro * d, 1, anda(-dentro * d), 2)).toBeLessThan(0)
    expect(LIMITE_PISTA.ganho).toBeGreaterThan(0.5) // um pneu na grama da tangência não basta
  })
})
