// Laboratório de acertos (ESTUDO-CURVA-V4.md): os três passam nas mesmas queixas de
// playtest da sensacao.test e fecham a Serra limpos, e cada um mostra o seu caráter.
import { describe, expect, it } from "vitest"
import { ACERTOS } from "../acertos"
import { ASFALTO, type CarroDef, HZ, deriva, novoCarro, passoCarro, velocidade } from "../carro"
import { AJUDAS_PADRAO, lerTeclas, novoControle, type Teclas } from "../controle"
import { PISTA_SERRA, montarPista } from "../pista"
import { correr, linhaDeCorrida, perfil } from "./pilotos"

const T = (o: Partial<Teclas>): Teclas => ({ esq: false, dir: false, gas: false, freio: false, mao: false, ...o })
function dirigir(def: CarroDef, kmh: number, teclas: (v: number) => Teclas, dur: number) {
  const c = novoCarro(def); c.vx = kmh / 3.6
  const ct = novoControle(), psi0 = c.psi
  let dist = 0, betaMax = 0
  for (let i = 0; i < dur * HZ; i++) {
    const v = velocidade(c), t = teclas(v)
    passoCarro(c, lerTeclas(ct, t, c, AJUDAS_PADRAO, 1 / HZ), ASFALTO)
    dist += v / HZ
    betaMax = Math.max(betaMax, Math.abs(deriva(c)))
    if (t.freio && velocidade(c) < 0.3) break
  }
  return { dist, betaMax, giro: Math.abs(c.psi - psi0), c }
}
const raio = (def: CarroDef, kmh: number) => {
  const { c } = dirigir(def, kmh, (v) => T({ esq: true, gas: v < kmh / 3.6 }), 2.5)
  return velocidade(c) / c.r
}

describe("acertos", () => {
  it("cada acerto tem recordes próprios (id do carro diferente)", () => {
    expect(new Set(ACERTOS.map((a) => a.def.id)).size).toBe(ACERTOS.length)
    expect(new Set(ACERTOS.map((a) => a.id)).size).toBe(ACERTOS.length)
  })

  describe.each(ACERTOS.map((a) => [a.nome, a.def] as const))("%s", (_n, def) => {
    it("freia de 100 a 0 em menos de 33 m, reto", () => {
      const r = dirigir(def, 100, () => T({ freio: true }), 6)
      expect(r.dist).toBeLessThan(33)
      expect(r.betaMax).toBeLessThan(0.02)
    })
    it("vira freando sem rodar", () => {
      const r = dirigir(def, 100, () => T({ freio: true, esq: true }), 1.5)
      expect(r.giro).toBeGreaterThan((25 * Math.PI) / 180)
      expect(r.betaMax).toBeLessThan(0.2)
    })
    it("tirar o pé na curva rápida não roda", () => {
      expect(dirigir(def, 150, () => T({ esq: true }), 1.5).betaMax).toBeLessThan(0.25)
    })
    it("fecha a Serra limpa na linha a 88%", () => {
      const p = montarPista(PISTA_SERRA), t = linhaDeCorrida(p), v = perfil(t, def, { fator: 0.88 })
      const r = correr(p, def, { trajeto: t, alvo: (_w, i) => v[i] })
      expect(r.tempos).toHaveLength(2)
      expect(r.invalidas).toBe(0)
    })
  })

  it("aderência alta fecha a curva ~10% mais que o atual", () => {
    const [atual, , aderente] = ACERTOS.map((a) => a.def)
    expect(raio(aderente, 160) / raio(atual, 160)).toBeLessThan(0.93)
  })

  it("motor atrás põe a traseira para trabalhar: o nariz entra mais no Gancho", () => {
    const [atual, traseira] = ACERTOS.map((a) => a.def)
    const gancho = (def: CarroDef) => { let fr = true; return dirigir(def, 130, (v) => { if (v < 60 / 3.6) fr = false; return T({ esq: true, freio: fr, gas: !fr && v < 60 / 3.6 }) }, 4).betaMax }
    expect(gancho(traseira)).toBeGreaterThan(gancho(atual) + 0.1)
  })
})
