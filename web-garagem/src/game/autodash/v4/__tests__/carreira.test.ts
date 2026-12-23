// Carreira (dono, 23/12): dinheiro das copas compra carros e peças da oficina.
import { describe, expect, it } from "vitest"
import { COPAS, novoCampeonato, proximaProva, somarEtapa } from "../campeonato"
import {
  CARREIRA, CARROS_CARREIRA, comprarCarro, copaAberta, instalarPeca, novaCarreira, pagarEtapa, precoDaPeca, precoDoCarro, premioDaEtapa, prepDe, venderCarro,
} from "../carreira"
import { CARROS } from "../carros"
import { EU } from "../corrida"
import { RIVAIS } from "../rivais"

const carro = (id: string) => CARROS.find((c) => c.id === id)!

describe("carreira: compras", () => {
  it("o dinheiro do começo compra o carro mais barato e sobra para uma peça", () => {
    const barato = Math.min(...CARROS_CARREIRA.map(precoDoCarro))
    expect(CARREIRA.inicial).toBeGreaterThan(barato)
    expect(CARROS_CARREIRA.some((c) => c.so)).toBe(false)
  })
  it("comprar debita, o primeiro vira o atual; sem dinheiro ou repetido, não compra", () => {
    let c = novaCarreira()
    c = comprarCarro(c, carro("faisca"))!
    expect(c.dinheiro).toBe(CARREIRA.inicial - precoDoCarro(carro("faisca")))
    expect(c.atual).toBe("faisca")
    expect(comprarCarro(c, carro("faisca"))).toBeNull()
    expect(comprarCarro(c, carro("zenite"))).toBeNull()
  })
  it("a peça comprada fica guardada: voltar ao Original e pôr de novo não custa", () => {
    let c = comprarCarro(novaCarreira(), carro("faisca"))!
    const antes = c.dinheiro
    c = instalarPeca(c, carro("faisca"), "motor", 1)!
    expect(c.dinheiro).toBe(antes - precoDaPeca(carro("faisca"), "motor", 1))
    expect(prepDe(c, "faisca").motor).toBe(1)
    c = instalarPeca(c, carro("faisca"), "motor", 0)!
    c = instalarPeca(c, carro("faisca"), "motor", 1)!
    expect(c.dinheiro).toBe(antes - precoDaPeca(carro("faisca"), "motor", 1))
    // peça de carro que não é seu, ou cara demais, não
    expect(instalarPeca(c, carro("oni"), "motor", 1)).toBeNull()
    expect(instalarPeca({ ...c, dinheiro: 0 }, carro("faisca"), "motor", 3)).toBeNull()
  })
  it("peça de protótipo custa mais que a de carro de rua", () => {
    expect(precoDaPeca(carro("zenite"), "motor", 3)).toBeGreaterThan(precoDaPeca(carro("faisca"), "motor", 3))
  })
  it("vender devolve parte do preço e leva as peças; o último carro não vende", () => {
    let c = comprarCarro({ ...novaCarreira(), dinheiro: 100000 }, carro("faisca"))!
    expect(venderCarro(c, carro("faisca"))).toBeNull()
    c = comprarCarro(c, carro("oni"))!
    c = instalarPeca(c, carro("faisca"), "pneu", 2)!
    const d = c.dinheiro, v = venderCarro(c, carro("faisca"))!
    expect(v.dinheiro).toBe(d + Math.round(precoDoCarro(carro("faisca")) * CARREIRA.revenda))
    expect(v.carros).toEqual(["oni"])
    expect(v.atual).toBe("oni")
    expect(v.prep.faisca).toBeUndefined()
  })
})

describe("carreira: copas e prêmios", () => {
  const copa = (id: string) => novoCampeonato({ copa: id, carro: "faisca", acerto: "media", nivel: "pareo", quantos: 3, classificacao: false, semente: 1, carreira: true })
  const ordem = (eu: number) => { const n = [RIVAIS[0].nome, RIVAIS[1].nome, RIVAIS[2].nome]; n.splice(eu, 0, EU); return n.map((nome) => ({ nome, fora: false })) }

  it("as copas abrem em ordem, com pódio na anterior", () => {
    const c = novaCarreira()
    expect(copaAberta(c, COPAS[0].id)).toBe(true)
    expect(copaAberta(c, COPAS[1].id)).toBe(false)
    expect(copaAberta({ ...c, melhor: { [COPAS[0].id]: 4 } }, COPAS[1].id)).toBe(false)
    expect(copaAberta({ ...c, melhor: { [COPAS[0].id]: 3 } }, COPAS[1].id)).toBe(true)
  })
  it("paga a etapa pela posição, e o troféu no fim; quem abandona não ganha", () => {
    let camp = copa("estreia"), car = novaCarreira()
    const etapas = COPAS[0].etapas.length
    let total = 0
    for (let k = 0; k < etapas; k++) {
      camp = somarEtapa(camp, k, ordem(0))
      const r = pagarEtapa(car, camp, k, EU)
      car = r.carreira
      total += r.ganhos.reduce((a, g) => a + g.quanto, 0)
    }
    expect(car.dinheiro).toBe(CARREIRA.inicial + total)
    expect(car.melhor.estreia).toBe(1)
    expect(copaAberta(car, "chuvas")).toBe(true)
    expect(total).toBeGreaterThan(etapas * premioDaEtapa(0, false, "estreia", "pareo"))
    expect(premioDaEtapa(0, true, "estreia", "pareo")).toBe(0)
    expect(premioDaEtapa(0, false, "brasil", "dificeis")).toBeGreaterThan(premioDaEtapa(0, false, "estreia", "tranquilos"))
  })
  it("a prova da etapa leva as peças da carreira (e o título diz carreira)", () => {
    const prep = { motor: 3, cambio: 0, pneu: 2, peso: 0, freio: 1 }
    const p = proximaProva(copa("estreia"), prep)!
    expect(p.prep).toEqual(prep)
    expect(p.titulo.startsWith("Carreira")).toBe(true)
    // fora da carreira, nada de prep (vale a da Garagem)
    expect(proximaProva({ ...copa("estreia"), carreira: undefined }, prep)!.prep).toBeUndefined()
  })
  it("na carreira os rivais da primeira copa andam mais calmos; a do Grande Prêmio, não", () => {
    expect(proximaProva(copa("estreia"))!.folgaRivais).toBeGreaterThan(0)
    expect(proximaProva(copa("brasil"))!.folgaRivais).toBe(0)
    expect(proximaProva({ ...copa("estreia"), carreira: undefined })!.folgaRivais).toBeUndefined()
    // mais voltas por etapa (dono, 23/12)
    expect(COPAS.every((x) => x.etapas.every((e) => e.voltas >= 5))).toBe(true)
  })
})
