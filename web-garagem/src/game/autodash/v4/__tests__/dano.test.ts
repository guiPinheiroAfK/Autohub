import { describe, expect, it } from "vitest"
import { CARRO_TESTE, type Comando, HZ, velocidade } from "../carro"
import { DANO, type Dano, bater, efeitoDano, novoDano, totalDano, zonaDa } from "../dano"
import { novoMundo, passoMundo } from "../mundo"
import { PISTA_TESTE, montarPista } from "../pista"

describe("dano", () => {
  it("acha a zona que encostou pela normal da batida e pelo rumo do carro", () => {
    // carro para +x: o obstáculo à frente empurra para -x
    expect(zonaDa(-1, 0, 0)).toBe("frente")
    expect(zonaDa(1, 0, 0)).toBe("traseira")
    // à esquerda (+y) o obstáculo empurra para -y
    expect(zonaDa(0, -1, 0)).toBe("esquerda")
    expect(zonaDa(0, 1, 0)).toBe("direita")
    // virado para +y, o muro à frente empurra para -y
    expect(zonaDa(0, -1, Math.PI / 2)).toBe("frente")
  })

  it("raspar não amassa; batida forte amassa a zona, até destruir", () => {
    const d = novoDano()
    expect(bater(d, "frente", DANO.minimo)).toBe(0)
    bater(d, "frente", DANO.minimo + DANO.destroi / 2)
    expect(d.frente).toBeCloseTo(0.5)
    bater(d, "frente", 60)
    expect(d.frente).toBe(1)
    expect(d.traseira).toBe(0)
  })

  it("os efeitos crescem com o dano e o carro para quando está todo destruído", () => {
    const d = novoDano()
    expect(efeitoDano(d)).toEqual({ motor: 1, puxa: 0, arrasto: 0, fora: false })
    d.frente = 1; d.esquerda = 1
    const e = efeitoDano(d)
    expect(e.motor).toBeCloseTo(1 - DANO.motor)
    expect(e.puxa).toBeGreaterThan(0)
    expect(e.arrasto).toBeGreaterThan(0)
    expect(e.fora).toBe(false)
    d.traseira = 1; d.direita = 1
    expect(totalDano(d)).toBe(1)
    expect(efeitoDano(d).fora).toBe(true)
  })
})

// ligado no jogo (carro.ts e mundo.ts): só com `carro.dano`, que a corrida com voltas põe
describe("dano no carro", () => {
  const GAS: Comando = { volante: 0, gas: 1, freio: 0, mao: false }
  const acelera = (dano?: Dano) => {
    const w = novoMundo(montarPista(PISTA_TESTE), CARRO_TESTE)
    if (dano) w.carro.dano = dano
    for (let i = 0; i < HZ * 4; i++) passoMundo(w, GAS)
    return velocidade(w.carro)
  }

  it("sem dano (zerado) o carro é o de sempre; a frente destruída tira força", () => {
    const limpo = acelera()
    expect(acelera(novoDano())).toBe(limpo)
    expect(acelera({ ...novoDano(), frente: 1 })).toBeLessThan(limpo * 0.95)
  })

  it("bater de frente no muro amassa a frente", () => {
    const p = montarPista(PISTA_TESTE), w = novoMundo(p, CARRO_TESTE)
    const c = w.carro, d = novoDano()
    c.dano = d
    // virado 90° para a esquerda da pista, a 20 m/s: vai de bico no muro
    c.psi += Math.PI / 2; c.vx = 20
    for (let i = 0; i < HZ * 2; i++) passoMundo(w, { ...GAS, gas: 0 })
    expect(d.frente).toBeGreaterThan(0.3)
    expect(d.traseira).toBe(0)
  })
})
