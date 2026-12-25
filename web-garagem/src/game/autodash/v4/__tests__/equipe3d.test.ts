// Dono, 15/12: "animações da pitlane + animações de fim da corrida". A equipe sai da garagem
// quando o carro vem, levanta o carro no macaco na troca, espera ele sair e volta para dentro.
import { beforeAll, describe, expect, it } from "vitest"
import { Scene } from "three"
import { CARRO_TESTE } from "../carro"
import { Bandeirada, type CarroNoBox, EQUIPE, EquipeDoBox, type FaseNoBox, RODA, pernaNaPose, pneuNaMao } from "../equipe3d"
import { PIT, faixaTrabalho } from "../pit"
import { DANO, novoDano } from "../dano"
import { planoDaParada } from "../oficina"
import { PISTA_TESTE, montarPista, pontoLateral } from "../pista"

beforeAll(() => {
  const ctx = new Proxy({} as Record<string, unknown>, { get: () => () => {}, set: () => true })
  ;(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})

const p = montarPista(PISTA_TESTE, { boxes: true })
const pit = p.pit!
const vaga = pit.box - PIT.vaga

/** O carro do jogador na vaga, andando `m` m a partir dela. */
function noBox(fase: FaseNoBox, m = 0, venceu = false): CarroNoBox {
  const i = Math.round(vaga / (p.comprimento / p.n)), q = pontoLateral(p, i, faixaTrabalho(p, pit)), h = p.rumo[i]
  return { quem: -1, x: q.x + Math.cos(h) * m, y: q.y + Math.sin(h) * m, psi: h, a: CARRO_TESTE.a, b: CARRO_TESTE.b, vaga, fase, venceu }
}
const rodar = (e: EquipeDoBox, c: CarroNoBox[], s: number) => { for (let k = 0; k < s * 60; k++) e.passo(c, 1 / 60) }
const minha = (e: EquipeDoBox) => e.garagens[e.garagemDa(vaga)]
const longeDoCarro = (e: EquipeDoBox, c: CarroNoBox) => Math.min(...minha(e).pessoas.map((x) => Math.hypot(x.x - c.x, x.y - c.y)))

describe("a equipe do box", () => {
  it("parada: sai quando o carro vem, levanta na troca, espera ele ir e volta para dentro", () => {
    const e = new EquipeDoBox(p, pit, -1)
    const naPorta = minha(e).pessoas.map((x) => ({ ...x }))
    rodar(e, [], 1)
    expect(minha(e).pessoas[0].x).toBeCloseTo(naPorta[0].x) // sem carro, ninguém sai
    rodar(e, [noBox("vem")], 3)
    expect(longeDoCarro(e, noBox("vem"))).toBeLessThan(3) // esperando na vaga
    // fora do caminho do carro (dono, 15/12: "atropela o mecânico"): ninguém na faixa dele
    const v = noBox("vem"), meiaLargura = CARRO_TESTE.largura / 2 + 0.4
    for (const x of minha(e).pessoas) {
      const l = -(x.x - v.x) * Math.sin(v.psi) + (x.y - v.y) * Math.cos(v.psi)
      expect(Math.abs(l)).toBeGreaterThan(meiaLargura)
    }
    expect(e.ergueDe(-1)).toBe(0)
    rodar(e, [noBox("troca")], 1)
    expect(e.ergueDe(-1)).toBeCloseTo(EQUIPE.ergue)
    expect(minha(e).pessoas.slice(0, 4).every((x) => x.agacha > 0.9)).toBe(true) // de joelhos nas rodas
    rodar(e, [noBox("sai", 1)], 1)
    expect(e.ergueDe(-1)).toBe(0) // o macaco solta de uma vez
    expect(longeDoCarro(e, noBox("sai"))).toBeLessThan(2) // de pé, esperando ele ir
    rodar(e, [noBox("sai", 20)], 8)
    minha(e).pessoas.forEach((x, j) => expect(Math.hypot(x.x - naPorta[j].x, x.y - naPorta[j].y)).toBeLessThan(0.1))
  })
  it("no fim da prova a equipe recebe o carro em volta dele; os outros boxes não se mexem", () => {
    const e = new EquipeDoBox(p, pit, -1)
    const outra = e.garagens.find((g) => g !== minha(e))!, antes = outra.pessoas.map((x) => x.x)
    rodar(e, [noBox("fica", 0, true)], 4)
    expect(longeDoCarro(e, noBox("fica"))).toBeLessThan(2)
    expect(e.ergueDe(-1)).toBe(0)
    expect(outra.pessoas.map((x) => x.x)).toEqual(antes)
  })
  it("com cena: 8 chamadas para as 49 pessoas, 4 para as ferramentas (com o bico), 3 para as peças, 2 para os pneus no chão, a mangueira, as bombas, os macacos e os semáforos", () => {
    const s = new Scene()
    new EquipeDoBox(p, pit, -1, s)
    expect(s.children).toHaveLength(21)
  })
  // dono, 16/12: "por que eles enfiam os pés dentro do pneu quando fazem a troca"
  it("ajoelhado na roda, os pés não passam do joelho para dentro do carro e ficam no chão", () => {
    for (const ag of [0.25, 0.6, 1]) for (const lado of [0, 1]) {
      const quadril = 0.8 - 0.42 * ag, perna = pernaNaPose(quadril, ag, 0, lado)
      // o mecânico fica a EQUIPE.ladoRoda do meio do carro; a roda fora do cubo chega a ~1,55 m
      expect(perna.pe).toBeLessThan(0.38)
      expect(perna.chao).toBeGreaterThan(-0.03)
    }
    // em pé, a perna reta até o chão
    const empe = pernaNaPose(0.8, 0, 0, 0)
    expect(empe.pe).toBeCloseTo(0, 5)
    expect(empe.chao).toBeGreaterThan(-0.01)
  })
  it("só pneus: a roda velha sai do cubo e a nova entra sem o dano", () => {
    const e = new EquipeDoBox(p, pit, -1), d = novoDano()
    d.rodas[0] = 0.6
    const plano = planoDaParada(true, d, "pneus"), em = (feito: number) => ({ ...noBox("troca"), plano, feito })
    rodar(e, [noBox("vem")], 3)
    e.passo([em(0)], 1 / 60)
    expect(e.rodasDe(-1)!.fora[0]).toBe(0)
    const pneus = plano.passos[0], meio = (f: number) => pneus.ini + f * (pneus.fim - pneus.ini)
    e.passo([em(meio(0.4))], 1 / 60)
    expect(e.rodasDe(-1)!.fora[0]).toBeCloseTo(EQUIPE.rodaSai)
    expect(e.rodasDe(-1)!.novas[0]).toBe(true)
    e.passo([em(meio(0.95))], 1 / 60)
    expect(e.rodasDe(-1)!.fora[0]).toBe(0)
    expect(e.danoNaTela(-1, d)).toBe(d) // só pneus: a lataria não muda
  })
  it("arrumar tudo: a zona em serviço desamassa aos poucos, até como o box deixa", () => {
    const e = new EquipeDoBox(p, pit, -1), d = novoDano()
    d.esquerda = 0.5
    const plano = planoDaParada(true, d, "tudo"), z = plano.passos.find((x) => x.o === "esquerda")!
    const ver = (feito: number) => { e.passo([{ ...noBox("troca"), plano, feito }], 1 / 60); return e.danoNaTela(-1, d)!.esquerda }
    expect(ver(z.ini)).toBeCloseTo(0.5)
    expect(ver((z.ini + z.fim) / 2)).toBeCloseTo(0.5 - 0.5 * DANO.conserta / 2)
    expect(ver(z.fim + 0.01)).toBeCloseTo(0.5 * (1 - DANO.conserta))
    expect(d.esquerda).toBe(0.5) // o dano de verdade é do mundo: a tela só mostra
  })
  it("faz barulho (dono, 15/12): a pistola ao soltar e ao apertar as rodas, e o martelo no painel do lado", () => {
    const e = new EquipeDoBox(p, pit, -1), d = novoDano()
    d.esquerda = 0.5
    const plano = planoDaParada(true, d, "tudo"), total = plano.total
    // a equipe sai e espera o carro ao lado da vaga; ele para e ela entra
    rodar(e, [noBox("vem")], 3)
    e.tirarSons()
    e.passo([{ ...noBox("troca"), plano, feito: 0 }], 1 / 60)
    expect(e.tirarSons()).toHaveLength(0) // a equipe ainda não está no carro: nada de pistola
    for (let f = 1 / 60; f <= total; f += 1 / 60) e.passo([{ ...noBox("troca"), plano, feito: f }], 1 / 60)
    const sons = e.tirarSons()
    expect(sons.filter((x) => x.tipo === "parafusa")).toHaveLength(2) // soltou e apertou
    const lateral = plano.passos.find((x) => x.o === "esquerda")!
    const marteladas = sons.filter((x) => x.tipo === "martela").length
    // no ritmo do braço: uma a cada 2π/9 s, enquanto dura o serviço do lado
    expect(marteladas).toBeGreaterThanOrEqual(Math.floor(((lateral.fim - lateral.ini) * 9) / (2 * Math.PI)))
    expect(marteladas).toBeLessThanOrEqual(Math.ceil(((lateral.fim - lateral.ini) * 9) / (2 * Math.PI)) + 1)
    expect(e.tirarSons()).toHaveLength(0) // a fila esvazia na leitura
    // sem carro, silêncio
    rodar(e, [], 2)
    expect(e.tirarSons()).toHaveLength(0)
  })
  it("troca de pneu: a velha vai deitada para o chão de trás, a nova vem do chão da frente, e a do carro some enquanto isso", () => {
    expect(pneuNaMao(RODA.saiu - 0.01)).toBeNull()
    const larga = pneuNaMao(RODA.larga - 1e-6)!, pega = pneuNaMao(RODA.larga + 1e-6)!
    expect(larga.novo).toBe(false); expect(larga.f).toBeLessThan(-0.5); expect(larga.pe).toBeLessThan(0.01)
    expect(pega.novo).toBe(true); expect(pega.f).toBeGreaterThan(0.5)
    expect(pneuNaMao(RODA.pega - 1e-6)!.pe).toBeGreaterThan(0.99) // de pé, pronta para entrar no cubo
    expect(pneuNaMao(RODA.pega)).toBeNull()
    const e = new EquipeDoBox(p, pit, -1), plano = planoDaParada(true, novoDano(), "pneus"), pneus = plano.passos[0]
    rodar(e, [noBox("vem")], 3)
    e.passo([{ ...noBox("troca"), plano, feito: pneus.ini + (RODA.saiu + RODA.larga) / 2 * (pneus.fim - pneus.ini) }], 1 / 60)
    expect(e.rodasDe(-1)!.esconde[0]).toBe(true)
    e.passo([{ ...noBox("troca"), plano, feito: pneus.ini + RODA.aperta * (pneus.fim - pneus.ini) }], 1 / 60)
    expect(e.rodasDe(-1)!.esconde[0]).toBe(false)
  })
  it("a bandeira só aparece depois da bandeirada", () => {
    const b = new Bandeirada(p, pit)
    b.passo(false, 1 / 60)
    expect(b.grupo.visible).toBe(false)
    b.passo(true, 1 / 60)
    expect(b.grupo.visible).toBe(true)
  })
})
