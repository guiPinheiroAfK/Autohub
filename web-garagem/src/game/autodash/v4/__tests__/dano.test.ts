import { describe, expect, it } from "vitest"
import { CARRO_TESTE, type Comando, HZ, velocidade } from "../carro"
import { DANO, type Dano, bater, consertar, destruido, efeitoDano, gravidade, gripEixo, motorDano, novoDano, pedrada, puxaDano, tempoDeConserto, totalDano, zonaDa } from "../dano"
import { EU, abandonar, largar, novaCorrida, resultado } from "../corrida"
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

// dano 2 (dono, 09/12): rodas, furo, conserto de 70% do recebido e o carro destruído
describe("dano 2", () => {
  it("de lado, a batida entorta a roda daquele canto; forte, fura o pneu", () => {
    const d = novoDano()
    bater(d, "esquerda", 10, 1.2) // na frente do carro
    expect(d.rodas[0]).toBeGreaterThan(0.2)
    expect(d.rodas[2]).toBe(0)
    expect(d.furos[0]).toBe(false)
    bater(d, "direita", DANO.furaEm + 1, -1.3) // atrás, forte
    expect(d.furos[3]).toBe(true)
    // pneu furado na direita puxa para a direita e tira aderência de trás
    expect(gripEixo(d, false)).toBeLessThan(0.8)
    expect(gripEixo(d, true)).toBeGreaterThan(0.9)
    expect(puxaDano({ ...novoDano(), furos: [false, false, false, true] })).toBeLessThan(0)
  })

  it("o box conserta 70% do recebido: anda como novo, mas o resto conta para quebrar", () => {
    const d = novoDano()
    d.frente = 1; d.esquerda = 0.6; d.rodas[0] = 0.8; d.furos[0] = true
    expect(gravidade(d)).toBeGreaterThan(0.3)
    expect(tempoDeConserto(d)).toBeGreaterThan(20)
    consertar(d)
    expect(d.frente).toBeCloseTo(0.3)
    expect(d.esquerda).toBeCloseTo(0.18)
    expect(motorDano(d)).toBe(1) // a cicatriz não tira força
    expect(puxaDano(d)).toBe(0)
    expect(gripEixo(d, true)).toBe(1) // roda e pneu novos
    expect(totalDano(d)).toBeCloseTo(0.12) // mas conta para quebrar
    expect(tempoDeConserto(d)).toBe(0)
  })

  it("destruído, o motor morre", () => {
    const d = { ...novoDano(), frente: 1, traseira: 1, esquerda: 0.7, direita: 0.7 }
    expect(destruido(d)).toBe(true)
    expect(motorDano(d)).toBe(0)
  })

  it("pneu passado do penhasco na brita fura em 1,5 s", () => {
    const d = novoDano()
    let furou = false
    for (let i = 0; i < HZ * 2 && !furou; i++) furou = pedrada(d, true, true, true, 1, 1 / HZ)
    expect(furou).toBe(true)
    expect(d.furos[2]).toBe(true)
    const novo = novoDano()
    for (let i = 0; i < HZ * 3; i++) pedrada(novo, true, false, true, 1, 1 / HZ) // pneu bom não fura
    expect(novo.furos.some((f) => f)).toBe(false)
  })

  it("quem sai de guincho fica atrás de todos e a corrida do jogador acaba", () => {
    const c = novaCorrida(3)
    c.fase = "grade"; largar(c, 0, 0); c.fase = "corrida"
    abandonar(c, EU)
    expect(c.fase).toBe("fim")
    const r = resultado(c, 100, 1000, [{ nome: EU, m: 2500, v: 0 }, { nome: "A", m: 1500, v: 40 }], 0)
    expect(r.map((q) => q.nome)).toEqual(["A", EU])
    expect(r[1].abandonou).toBe(true)
  })
})
