// Carreira de outro nível (dono, 24/12: "suba o nível do carreira, suba mesmo"; estudo 19, frente 2).
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { COPAS, acabou, novoCampeonato, somarEtapa } from "../campeonato"
import { CARREIRA, type Carreira, CARROS_CARREIRA, CHAVE_CARREIRA, lerCarreira, migrar, novaCarreira, pagarEtapa, precoDoCarro, somar } from "../carreira"
import { ENGENHEIROS, amassar, consertar, contratar, precoDoReparo } from "../carreira-equipe"
import {
  type Saida, apostar, copaDoEvento, eventoPorId, fecharCopa, fecharTemporada, largar, premioDoEvento, provaDaEtapa, provaDoEvento, registrarCorrida, registrarProva, tabelaDaTemporada,
} from "../carreira-eventos"
import { escrever, naoLidas } from "../carreira-mensagens"
import { PATROCINADORES, adesivoDe, assinar, avancar, propostas } from "../carreira-patrocinio"
import { acelerarParada, quemSai } from "../carreira-provas"
import { MIN_ARQUI, PERSONAS, arquirrival, contarPlacar } from "../carreira-rivais"
import {
  type EventoCarreira, NIVEIS_XP, NIVEL_CLASSE, bloqueio, bloqueioDoCarro, calendario, comprarNaLoja, estoque, eventosDaTemporada, fechado, nivelDaPeca, nivelDe, podeFechar, proximoEvento,
} from "../carreira-temporada"
import { CARROS } from "../carros"
import { EU, novaCorrida } from "../corrida"
import { MEDALHAS } from "../medalhas"
import { novoBox } from "../mundo"
import { PISTAS } from "../pista"
import type { Feito, Prova } from "../prova"
import { RIVAIS } from "../rivais"
import { gravar } from "../salvos"

type FeitoCorrida = Extract<Feito, { tipo: "corrida" }>
const carro = (id: string) => CARROS.find((c) => c.id === id)!
const comCarro = (o: Partial<Carreira> = {}): Carreira => ({ ...novaCarreira(), carros: ["faisca"], atual: "faisca", dinheiro: 13000, ...o })
const ev = (c: Carreira, tipo: EventoCarreira["tipo"]) => eventosDaTemporada(c).find((e) => e.tipo === tipo)!
const rivais = (n: number) => RIVAIS.slice(0, n).map((r) => r.nome)
/** A chegada com o jogador em `pos` (1 = vencedor) entre `n` rivais. */
const chegada = (pos: number, n = 5, nomes = rivais(n)) => { const l = [...nomes]; l.splice(pos - 1, 0, EU); return l.map((nome) => ({ nome, fora: false })) }
const feitoCorrida = (pos: number, de: number, o: Partial<FeitoCorrida> = {}): FeitoCorrida =>
  ({ tipo: "corrida", pista: "proto-1", pos, de, largou: 4, voltas: 5, penal: 0, molhado: false, abandonou: false, dano: 0, paradas: 0, melhorVolta: null, ...o })

/** Corre o evento até o fim do jeito mais simples (a prova do evento e o resultado), como o jogo faria. */
function correr(c: Carreira, e: EventoCarreira, pos: number, o: Partial<FeitoCorrida> = {}): Saida {
  const n = largar(c, e)!
  const p = provaDoEvento(n, e, "media", 1)
  if (e.tipo === "relogio") return registrarProva(n, p, { tipo: "volta", pista: e.pista!, carro: n.atual!, tempo: pos === 1 ? MEDALHAS[e.pista!][n.atual!].ouro - 1 : 999, medalha: null, molhado: false })
  if (e.tipo === "drift") return registrarProva(n, p, { tipo: "drift", pontos: pos === 1 ? 30000 : 9000, maior: 5000, giros: 0, perdidas: 0 })
  if (e.tipo === "arrancada") return registrarProva(n, p, { tipo: "arrancada", ganhou: pos === 1, reacao: 0.3, et: 11, v: 50 })
  if (e.tipo === "copa") {
    let camp = copaDoEvento(n, e, "media", 3), car = n
    const ganhos: Saida["ganhos"] = []
    for (let k = 0; !acabou(camp); k++) {
      const ordem = chegada(pos, e.quantos)
      camp = somarEtapa(camp, k, ordem)
      const r = pagarEtapa(car, camp, k, EU)
      ganhos.push(...r.ganhos)
      const s = registrarCorrida(r.carreira, provaDaEtapa({ ...camp, resultados: camp.resultados.slice(0, -1) }, r.carreira)!, ordem, feitoCorrida(pos, e.quantos + 1, o))
      car = s.carreira; ganhos.push(...s.ganhos)
    }
    const f = fecharCopa(car, camp)
    return { carreira: f.carreira, ganhos: [...ganhos, ...f.ganhos] }
  }
  const nomes = p.quem ? [...p.quem] : rivais(e.quantos)
  const ordem = chegada(Math.min(pos, nomes.length + 1), nomes.length, nomes)
  return registrarCorrida(n, p, ordem, feitoCorrida(Math.min(pos, nomes.length + 1), nomes.length + 1, { paradas: 1, ...o }))
}

describe("carreira: o save antigo", () => {
  // o armazenamento do navegador, de mentira (como em lobby.test.ts)
  beforeEach(() => {
    const m = new Map<string, string>()
    ;(globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
  })
  afterEach(() => { delete (globalThis as { localStorage?: unknown }).localStorage })
  const antigo = { dinheiro: 48250, carros: ["faisca", "carcara"], atual: "carcara", pecas: { faisca: ["motor:1", "pneu:2"] }, prep: { faisca: { motor: 1, cambio: 0, pneu: 2, peso: 0, freio: 0 } }, melhor: { estreia: 1, chuvas: 5 }, extrato: [{ oque: "Copa Estreia, etapa 1: 1º", quanto: 6000 }] }

  it("migra sem perder dinheiro, carros, peças, copas nem extrato; ganha reputação e um recado", () => {
    gravar(CHAVE_CARREIRA, JSON.stringify(antigo))
    const c = lerCarreira()!
    expect(c.versao).toBe(2)
    expect(c.dinheiro).toBe(48250)
    expect(c.carros).toEqual(["faisca", "carcara"])
    expect(c.atual).toBe("carcara")
    expect(c.pecas).toEqual(antigo.pecas)
    expect(c.prep.faisca.pneu).toBe(2)
    expect(c.melhor).toEqual(antigo.melhor)
    expect(c.extrato).toEqual(antigo.extrato)
    expect(c.temporada).toBe(1)
    expect(c.xp).toBe(CARREIRA.xpPodioAntigo + CARREIRA.xpCopaAntiga)
    expect(naoLidas(c)).toBe(1)
  })
  it("o save novo volta igual (e sem recado de novo); campo estragado volta ao começo só nele", () => {
    const c = escrever(comCarro({ xp: 700, temporada: 3, dano: { faisca: 0.3 } }), "empresario", "Marta", "oi", "tudo bem")
    expect(migrar(JSON.parse(JSON.stringify(c)))).toEqual(c)
    const torto = migrar({ ...JSON.parse(JSON.stringify(c)), placar: "x", tabela: [1], dano: { faisca: 9, oni: 0.5 } })!
    expect(torto.placar).toEqual({})
    expect(torto.dano).toEqual({ faisca: 1 })
    expect(torto.xp).toBe(700)
  })
  it("o que não é carreira não lê", () => {
    expect(migrar({ dinheiro: "muito" })).toBeNull()
    expect(migrar({ ...antigo, carros: ["carro-que-nao-existe"] })).toBeNull()
  })
})

describe("carreira: reputação e níveis", () => {
  it("o nível sobe nos degraus de XP", () => {
    expect(nivelDe(0)).toBe(1)
    expect(nivelDe(NIVEIS_XP[1] - 1)).toBe(1)
    expect(nivelDe(NIVEIS_XP[1])).toBe(2)
    expect(nivelDe(1e9)).toBe(NIVEIS_XP.length)
  })
  it("o nível abre o que diz: eventos, carros, peças e engenheiro", () => {
    const c = comCarro({ dinheiro: 1e6 })
    const elim = ev(c, "eliminacao"), gt = carro("carcara")
    expect(bloqueio(c, elim)).toMatch(/nível/)
    expect(bloqueio({ ...c, xp: NIVEIS_XP[elim.nivelMin - 1] }, elim)).toBeNull()
    // um GT que está no estoque deste ano
    const t = Array.from({ length: 20 }, (_, k) => k + 1).find((k) => estoque(k).carros.includes(gt))!
    expect(bloqueioDoCarro({ ...c, temporada: t }, gt)).toMatch(/nível/)
    expect(comprarNaLoja({ ...c, temporada: t }, gt)).toBeNull()
    const gtAberto = { ...c, temporada: t, xp: NIVEIS_XP[NIVEL_CLASSE.gt - 1] }
    expect(comprarNaLoja(gtAberto, gt)!.carros).toContain("carcara")
    expect(nivelDaPeca("nitro", 3)).toBeGreaterThan(nivelDaPeca("nitro", 1))
    expect(nivelDaPeca("motor", 1)).toBe(1)
    expect(contratar(c, 2, 1)).toBeNull()
    expect(contratar(c, 2, ENGENHEIROS[2].nivel)!.engenheiro).toBe(2)
  })
  it("a concessionária muda o estoque de ano para ano e sempre tem o carro mais barato", () => {
    const barato = [...CARROS_CARREIRA].sort((a, b) => precoDoCarro(a) - precoDoCarro(b))[0]
    const anos = Array.from({ length: 8 }, (_, k) => estoque(k + 1).carros.map((x) => x.id).join())
    expect(new Set(anos).size).toBeGreaterThan(1)
    for (let t = 1; t <= 8; t++) expect(estoque(t).carros).toContain(barato)
    // o primeiro carro é escolha: todo ano há pelo menos três que cabem no dinheiro do começo
    for (let t = 1; t <= 20; t++) expect(estoque(t).carros.filter((x) => precoDoCarro(x) <= CARREIRA.inicial).length).toBeGreaterThanOrEqual(3)
  })
})

describe("carreira: calendário", () => {
  it("doze semanas com todos os tipos de evento; as pistas e as copas existem", () => {
    const tipos = new Set(calendario(1).map((e) => e.tipo))
    for (const t of ["copa", "unica", "eliminacao", "relogio", "duelo", "arrancada", "drift", "resistencia", "noite"] as const) expect(tipos.has(t), t).toBe(true)
    for (const t of [1, 2, 3, 7]) for (const e of calendario(t)) {
      if (e.pista) expect(PISTAS.some((p) => p.id === e.pista), e.pista).toBe(true)
      if (e.copa) expect(COPAS.some((x) => x.id === e.copa)).toBe(true)
      if (e.tipo === "resistencia") expect(PISTAS.find((p) => p.id === e.pista)!.pit).toBe(true)
      if (e.tipo === "relogio") expect(MEDALHAS[e.pista!]).toBeDefined()
    }
    expect(calendario(1).find((e) => e.tipo === "noite")!.pista).toBe("centro")
  })
  it("a Copa Estreia abre todo ano no nível 1, mansa; a dificuldade sobe com a temporada", () => {
    for (const t of [1, 2, 5]) {
      const e = calendario(t).find((x) => x.copa === "estreia")!
      expect(e.nivelMin).toBe(1); expect(e.inscricao).toBe(0); expect(e.folga).toBeGreaterThanOrEqual(0.03)
    }
    expect(calendario(1).find((x) => x.copa === "estreia")!.nivel).toBe("tranquilos")
    const unica = (t: number) => calendario(t).find((x) => x.tipo === "unica")!
    expect(unica(3).folga).toBeLessThan(unica(1).folga)
    expect(unica(3).nivel).toBe("dificeis")
    expect(unica(3).premio).toBeGreaterThan(unica(1).premio)
  })
  it("a próxima prova é a primeira que abre; a temporada fecha com tudo o que o nível abre feito", () => {
    const c = comCarro()
    expect(proximoEvento(c)!.copa).toBe("estreia")
    const feitos = Object.fromEntries(eventosDaTemporada(c).filter((e) => e.nivelMin <= 1 && !e.opcional).map((e) => [e.id, { nota: 1, texto: "" }]))
    expect(podeFechar({ ...c, feitos }).pronta).toBe(true)
    expect(podeFechar(c).pronta).toBe(false)
  })
})

describe("carreira: cada tipo de evento termina e paga", () => {
  const tipos = ["unica", "eliminacao", "relogio", "duelo", "arrancada", "drift", "resistencia", "noite", "copa"] as const
  for (const tipo of tipos) {
    it(`${tipo}: a prova sai certa, o resultado fecha o evento e paga`, () => {
      const c = comCarro({ xp: 1e5, dinheiro: 1e5 })
      const e = ev(c, tipo)
      const p = provaDoEvento(largar(c, e)!, e, "media", 1)
      expect(p.daCarreira).toBe(true)
      if (tipo !== "copa") expect(p.evento).toBe(e.id)
      if (tipo === "eliminacao") expect(p.eliminacao).toBe(true)
      if (tipo === "resistencia") { expect(p.paradaObrigatoria).toBe(true); expect(p.combustivel).toBe(true) }
      if (tipo === "duelo") { expect(p.quem).toEqual([e.rival]); expect(p.grade).toEqual([e.rival, EU]) }
      if (tipo === "noite") { expect(p.pista).toBe("centro"); expect(p.nitro).toBe(true) }
      if (tipo === "relogio" || tipo === "drift" || tipo === "arrancada") expect(p.campeonato).toBeFalsy()
      const r = correr(c, e, 1)
      expect(r.carreira.feitos[e.id]).toBeDefined()
      expect(fechado(r.carreira, e)).toBe(true)
      expect(r.ganhos.reduce((a, g) => a + g.quanto, 0)).toBeGreaterThan(0)
      expect(r.carreira.dinheiro).toBeGreaterThan(c.dinheiro - e.inscricao)
      expect(r.carreira.xp).toBeGreaterThan(c.xp)
    })
  }
  it("a corrida já contada não paga de novo; o relógio, o drift e a arrancada pagam só o que melhorar", () => {
    const c = comCarro({ xp: 1e5 })
    const u = ev(c, "unica"), r1 = correr(c, u, 2)
    const p = provaDoEvento(r1.carreira, u, "media", 1)
    expect(registrarCorrida(r1.carreira, p, chegada(1), feitoCorrida(1, 6)).carreira).toBe(r1.carreira)
    const d = ev(c, "drift"), fraco = correr(c, d, 2), forte = correr(fraco.carreira, d, 1)
    const pago = forte.carreira.dinheiro - fraco.carreira.dinheiro
    expect(pago).toBe(premioDoEvento(d, 1, "faisca") - premioDoEvento(d, 0.3, "faisca"))
    expect(correr(forte.carreira, d, 1).carreira.dinheiro).toBe(forte.carreira.dinheiro)
  })
  it("resistência sem parar no box não vale; eliminado ainda leva pela posição", () => {
    const c = comCarro({ xp: 1e5, dinheiro: 1e5 })
    const res = ev(c, "resistencia"), sem = correr(c, res, 1, { paradas: 0 })
    expect(sem.carreira.feitos[res.id].texto).toMatch(/parada/)
    expect(sem.ganhos).toHaveLength(0)
    const el = ev(c, "eliminacao"), fora = correr(c, el, 4, { abandonou: true })
    expect(fora.carreira.feitos[el.id].texto).toMatch(/eliminado/)
    expect(fora.ganhos.length).toBeGreaterThan(0)
  })
  it("o dano fica no carro e o reparo cobra; sem dinheiro, vai fiado e sai do próximo prêmio", () => {
    const c = comCarro({ xp: 1e5 })
    const r = correr(c, ev(c, "unica"), 3, { dano: 0.4 })
    expect(r.carreira.dano.faisca).toBeCloseTo(0.4)
    const preco = precoDoReparo(r.carreira, "faisca")
    expect(preco).toBeGreaterThan(0)
    const pobre = consertar({ ...r.carreira, dinheiro: 100 }, "faisca")
    expect(pobre.dano.faisca).toBeUndefined()
    expect(pobre.dinheiro).toBe(0)
    expect(pobre.divida).toBe(preco - 100)
    const depois = somar(pobre, { oque: "prêmio", quanto: 10000 })
    expect(depois.divida).toBe(0)
    expect(depois.dinheiro).toBe(10000 - (preco - 100))
    // a largada conserta antes de correr
    expect(largar(amassar(comCarro(), "faisca", 0.2), ev(c, "unica"))!.dano.faisca).toBeUndefined()
  })
})

describe("carreira: economia", () => {
  it("não dá para ficar rico em 3 provas: vencendo as três que pagam mais no começo, ainda não dá um GT", () => {
    let c = comCarro()
    for (let k = 0; k < 3; k++) {
      const abertos = eventosDaTemporada(c).filter((e) => e.tipo !== "copa" && !bloqueio(c, e) && !fechado(c, e))
      const melhor = abertos.sort((a, b) => premioDoEvento(b, 1, c.atual) - premioDoEvento(a, 1, c.atual))[0]
      c = correr(c, melhor, 1).carreira
    }
    const gtMaisBarato = Math.min(...CARROS_CARREIRA.filter((x) => x.classe === "gt").map(precoDoCarro))
    expect(c.dinheiro).toBeLessThan(gtMaisBarato)
  })
  it("uma temporada inteira vencendo: dá um GT, não um protótipo; terminando no meio, segue correndo", () => {
    const temporada = (pos: number) => {
      let c = comCarro()
      for (let volta = 0; volta < 40; volta++) {
        const e = eventosDaTemporada(c).find((x) => !x.opcional && !bloqueio(c, x) && !c.feitos[x.id])
        if (!e) break
        c = correr(c, e, pos).carreira
      }
      return c
    }
    const campeao = temporada(1)
    const gt = Math.min(...CARROS_CARREIRA.filter((x) => x.classe === "gt").map(precoDoCarro))
    const proto = Math.min(...CARROS_CARREIRA.filter((x) => x.classe === "prototipo").map(precoDoCarro))
    expect(campeao.dinheiro).toBeGreaterThan(gt)
    expect(campeao.dinheiro).toBeLessThan(proto)
    expect(nivelDe(campeao.xp)).toBeGreaterThanOrEqual(3)
    // o do meio do pelotão corre o que o nível abre, fecha o ano e segue para o próximo
    const meio = temporada(4)
    expect(meio.numeros.provas).toBeGreaterThan(5)
    expect(meio.dinheiro).toBeGreaterThan(0)
    expect(podeFechar(meio).pronta).toBe(true)
    const ano2 = fecharTemporada(meio).carreira
    expect(proximoEvento(ano2)).not.toBeNull()
  })
  it("ninguém trava: zerado e com o carro batido, ainda há evento de graça para correr e ele paga", () => {
    const c = amassar(comCarro({ dinheiro: 0 }), "faisca", 0.9)
    const livre = eventosDaTemporada(c).find((e) => !bloqueio(c, e) && e.inscricao === 0)!
    expect(livre).toBeDefined()
    const n = largar(c, livre)!
    expect(n).not.toBeNull()
    expect(n.divida).toBeGreaterThan(0)
    const r = correr(c, livre, 3)
    expect(r.carreira.feitos[livre.id]).toBeDefined()
  })
  it("o carro de classe mais alta paga mais; a inscrição sai uma vez só", () => {
    const u = calendario(1).find((e) => e.tipo === "unica")!
    expect(premioDoEvento(u, 1, "estrela")).toBeGreaterThan(premioDoEvento(u, 1, "carcara"))
    expect(premioDoEvento(u, 1, "carcara")).toBeGreaterThan(premioDoEvento(u, 1, "faisca"))
    const c = comCarro({ xp: 1e5, dinheiro: 10000 }), el = ev(c, "eliminacao")
    const a = largar(c, el)!, b = largar(a, el)!
    expect(a.dinheiro).toBe(10000 - el.inscricao)
    expect(b.dinheiro).toBe(a.dinheiro)
    expect(largar({ ...c, dinheiro: el.inscricao - 1 }, el)).toBeNull()
  })
})

describe("carreira: rivais e arquirrival", () => {
  it("cada rival da carreira é um piloto da pista, com carro de verdade em cada classe", () => {
    for (const p of PERSONAS) {
      expect(RIVAIS.some((r) => r.nome === p.id), p.id).toBe(true)
      for (const id of Object.values(p.carros)) expect(CARROS.some((c) => c.id === id), id).toBe(true)
    }
    for (const p of PERSONAS) expect(CARROS.find((c) => c.id === p.carros.gt)!.classe).toBe("gt")
  })
  it("o arquirrival é quem mais chegou na sua frente (ao menos duas vezes); empate: quem perdeu menos", () => {
    const [a, b, d] = rivais(3)
    let placar = {}
    expect(arquirrival({ placar })).toBeNull()
    placar = contarPlacar(placar, chegada(2, 3, [a, b, d])) // a na sua frente
    expect(arquirrival({ placar })).toBeNull()
    placar = contarPlacar(placar, chegada(3, 3, [b, a, d])) // b e a na frente: a 2×, b 1×
    expect(arquirrival({ placar })).toBe(a)
    placar = contarPlacar(placar, chegada(2, 3, [b, a, d])) // b na frente: a e b com 2× e 1 derrota cada
    expect(arquirrival({ placar })).toBe(a) // empate total: a ordem de RIVAIS
    placar = contarPlacar(placar, chegada(2, 3, [b, a, d])) // b 3×
    expect(arquirrival({ placar })).toBe(b)
  })
  it("com arquirrival aparece o duelo com ele e a aposta de carro; ganhar a aposta leva o carro dele", () => {
    const placar = { [RIVAIS[2].nome]: { ganhou: MIN_ARQUI + 1, perdeu: 0 } }
    let c = comCarro({ placar, carros: ["faisca", "oni"], dinheiro: 0 })
    const aposta = ev(c, "aposta")
    expect(aposta.rival).toBe(RIVAIS[2].nome)
    expect(eventosDaTemporada(c).some((e) => e.id.endsWith("arqui"))).toBe(true)
    expect(bloqueio({ ...c, carros: ["faisca"] }, aposta)).toMatch(/dois carros/)
    c = apostar(c, aposta.rival!, "oni")!
    const ganhou = correr(c, aposta, 1).carreira
    expect(ganhou.carros.length).toBe(3)
    expect(ganhou.aposta).toBeNull()
    const perdeu = correr(c, aposta, 2).carreira
    expect(perdeu.carros).toEqual(["faisca"])
  })
  it("o arquirrival novo manda mensagem", () => {
    const [a] = rivais(1)
    let c = comCarro({ xp: 1e5 })
    c = correr(c, ev(c, "unica"), 2).carreira // a na frente
    expect(c.caixa.some((m) => m.de === "arqui")).toBe(false)
    c = correr(c, ev(c, "noite"), 2).carreira
    expect(arquirrival(c)).toBe(a)
    expect(c.caixa.some((m) => m.de === "arqui")).toBe(true)
  })
})

describe("carreira: patrocínio", () => {
  it("as metas contam certo e pagam uma vez cada", () => {
    const ct = { id: "capivara", temporada: 1, metas: [
      { meta: { tipo: "top" as const, n: 5, vezes: 2 }, paga: 1000, feito: 0, cumprida: false },
      { meta: { tipo: "chuva" as const }, paga: 2000, feito: 0, cumprida: false },
      { meta: { tipo: "drift" as const, pontos: 20000 }, paga: 3000, feito: 0, cumprida: false },
    ] }
    let r = avancar(ct, { pos: 3, limpa: true, chuva: false, ultrapassagens: 0 })
    expect(r.cumpridas).toHaveLength(0); expect(r.contrato.metas[0].feito).toBe(1)
    r = avancar(r.contrato, { pos: 6, limpa: true, chuva: true, ultrapassagens: 0 })
    expect(r.contrato.metas[0].feito).toBe(1)
    r = avancar(r.contrato, { pos: 1, limpa: true, chuva: true, ultrapassagens: 0 })
    expect(r.cumpridas.map((m) => m.meta.tipo)).toEqual(["top", "chuva"])
    r = avancar(r.contrato, { pos: 1, limpa: true, chuva: true, ultrapassagens: 0 })
    expect(r.cumpridas).toHaveLength(0)
    r = avancar(r.contrato, { pos: null, limpa: false, chuva: false, ultrapassagens: 0, drift: 12000 })
    expect(r.contrato.metas[2].feito).toBe(12000)
    r = avancar(r.contrato, { pos: null, limpa: false, chuva: false, ultrapassagens: 0, drift: 21000 })
    expect(r.cumpridas.map((m) => m.meta.tipo)).toEqual(["drift"])
  })
  it("assinar paga as luvas, põe o adesivo na prova e a meta cumprida na corrida paga", () => {
    const c0 = comCarro({ xp: 1e5 }), ofertas = propostas(1, 1)
    expect(ofertas).toHaveLength(3)
    expect(new Set(ofertas.map((o) => o.id)).size).toBe(3)
    for (const o of ofertas) expect(PATROCINADORES.find((p) => p.id === o.id)!.nivel).toBeLessThanOrEqual(1)
    const ct = { id: "jabuti", temporada: 1, metas: [{ meta: { tipo: "vitoria" as const, vezes: 1 }, paga: 2500, feito: 0, cumprida: false }] }
    const c = assinar(c0, ct)
    expect(c.dinheiro).toBe(c0.dinheiro + PATROCINADORES.find((p) => p.id === "jabuti")!.luvas)
    expect(assinar(c, { ...ct, id: "capivara" })).toBe(c) // um por temporada
    expect(adesivoDe(c)!.texto).toBe("JABUTI REFRIGERANTES")
    const u = ev(c, "unica")
    expect(provaDoEvento(largar(c, u)!, u, "media", 1).adesivo).toEqual(adesivoDe(c))
    const r = correr(c, u, 1)
    expect(r.carreira.patrocinio!.metas[0].cumprida).toBe(true)
    expect(r.ganhos.some((g) => g.quanto === 2500)).toBe(true)
  })
})

describe("carreira: a temporada fecha", () => {
  it("a retrospectiva guarda os números; carros, dinheiro e reputação ficam; o resto zera", () => {
    let c = comCarro({ xp: 1e5 })
    c = correr(c, ev(c, "unica"), 1, { melhorVolta: MEDALHAS["proto-1"].faisca.ouro - 0.5 }).carreira
    const antes = c
    const { carreira, retro } = fecharTemporada(c)
    expect(retro.temporada).toBe(1)
    expect(retro.vitorias).toBe(1)
    expect(retro.melhorVolta?.pista).toBe("proto-1")
    expect(retro.lugar).toBe(tabelaDaTemporada(antes).findIndex((l) => l.eu) + 1)
    expect(carreira.temporada).toBe(2)
    expect(carreira.carros).toEqual(antes.carros)
    expect(carreira.xp).toBe(antes.xp)
    expect(carreira.dinheiro).toBeGreaterThanOrEqual(antes.dinheiro)
    expect(carreira.feitos).toEqual({})
    expect(carreira.historico[0]).toEqual(retro)
    expect(eventoPorId(carreira, `t2-unica`)).not.toBeNull()
  })
})

describe("carreira: durante a prova", () => {
  it("eliminação: a cada volta do líder sai o último; o de guincho conta; sobram dois", () => {
    const c = novaCorrida(5), L = 1000
    c.fase = "corrida"; c.inicio = 0
    const quem = [{ nome: EU, m: 900 }, { nome: "A", m: 1100 }, { nome: "B", m: 950 }, { nome: "C", m: 500 }]
    expect(quemSai(c, quem, L)).toBe("C") // o líder fechou a 1ª volta
    c.abandono.add("C")
    expect(quemSai(c, quem, L)).toBeNull()
    quem[1].m = 2100; quem[0].m = 1500; quem[2].m = 1400
    expect(quemSai(c, quem, L)).toBe("B")
    c.abandono.add("B")
    quem[1].m = 3100
    expect(quemSai(c, quem, L)).toBeNull() // sobraram dois
    // o jogador também sai
    const d = novaCorrida(5); d.fase = "corrida"; d.inicio = 0
    expect(quemSai(d, [{ nome: EU, m: 400 }, { nome: "A", m: 1001 }, { nome: "B", m: 900 }], L)).toBe(EU)
  })
  it("a equipe do engenheiro encurta a parada sem pular o fecho dela", () => {
    const b = novoBox()
    b.troca = 3
    acelerarParada(b, 1, 1.5)
    expect(b.troca).toBeCloseTo(2.5)
    acelerarParada(b, 10, 1.5)
    expect(b.troca).toBeGreaterThan(0)
    const igual = novoBox(); igual.troca = 3
    acelerarParada(igual, 1, 1)
    expect(igual.troca).toBe(3)
  })
  it("a etapa da copa da carreira leva as peças, o engenheiro, o adesivo e o nitro só se a copa deixa", () => {
    const c = { ...comCarro({ engenheiro: 2 }), patrocinio: { id: "boto", temporada: 1, metas: [] } }
    const e = calendario(1).find((x) => x.copa === "estreia")!
    const camp = copaDoEvento(c, e, "media", 1)
    const p = provaDaEtapa(camp, c)! as Prova
    expect(p.daCarreira).toBe(true)
    expect(p.equipe).toBe(ENGENHEIROS[2].equipe)
    expect(p.adesivo?.texto).toBe("BOTO AÇAÍ")
    expect(p.nitro).toBeUndefined()
    expect(provaDaEtapa({ ...camp, nitro: true }, c)!.nitro).toBe(true)
    expect(p.folgaRivais).toBe(e.folga)
    // a copa avulsa (fora da carreira) segue como antes
    expect(novoCampeonato({ copa: "estreia", carro: "faisca", acerto: "media", nivel: "pareo", quantos: 3, classificacao: false, semente: 1 }).carreira).toBeUndefined()
  })
})
