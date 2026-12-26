// A carreira como modo história (estudo 22, frente 4): os capítulos andam na ordem, o save antigo
// entra no capítulo do progresso, os objetivos são avaliados certo e as cenas aparecem na ordem.
import { describe, expect, it } from "vitest"
import { type Carreira, CHAVE_CARREIRA, migrar, novaCarreira } from "../carreira"
import { boasVindas, largar, provaDoEvento, registrarCorrida } from "../carreira-eventos"
import {
  CAPITULOS, CENAS, FIM_DA_HISTORIA, type Historia, type ResultadoHistoria, RIVAL_DA_HISTORIA, cenaDaLargada, cenaPendente, cenaPorId,
  comHistoria, cumpriu, historiaDe, historiaDoProgresso, jeitoDaCarreira, lerHistoria, mapaDaHistoria, verCena,
} from "../carreira-historia"
import { NIVEIS_XP, type EventoCarreira, eventosDaTemporada, podeFechar, proximoEvento } from "../carreira-temporada"
import { CARROS } from "../carros"
import { EU } from "../corrida"
import { PISTAS } from "../pista"
import { PREPARACAO_ORIGINAL } from "../preparacao"
import type { Feito } from "../prova"
import { RIVAIS } from "../rivais"

type FeitoCorrida = Extract<Feito, { tipo: "corrida" }>
const comCarro = (o: Partial<Carreira> = {}): Carreira => ({ ...novaCarreira(), carros: ["faisca"], atual: "faisca", dinheiro: 50000, ...o })
const doCapitulo = (c: Carreira): EventoCarreira | undefined => eventosDaTemporada(c).find((e) => e.historia === historiaDe(c).capitulo)

/**
 * Corre a prova-chave do capítulo em curso: a prova sai do evento como o jogo faria, e a chegada
 * põe o jogador em `pos` e o Rocha em `rocha` (1 = na frente de todos).
 */
function correrCapitulo(c: Carreira, pos: number, o: { rocha?: number; dano?: number; freio?: number } = {}) {
  const ev = doCapitulo(c)!
  let n = largar(c, ev)!
  if (o.freio) n = { ...n, prep: { ...n.prep, [n.atual!]: { ...PREPARACAO_ORIGINAL, freio: o.freio } } }
  const p = provaDoEvento(n, ev, "media", 5)
  const outros = (p.quem ?? p.grade ?? []).filter((x) => x !== EU && x !== RIVAL_DA_HISTORIA)
  const ordem: string[] = [...outros]
  ordem.splice(Math.min(ordem.length, (o.rocha ?? pos + 1) - 1), 0, RIVAL_DA_HISTORIA)
  ordem.splice(pos - 1, 0, EU)
  const lista = ordem.map((nome) => ({ nome, fora: false }))
  const k = lista.findIndex((x) => x.nome === EU) + 1
  const f: FeitoCorrida = { tipo: "corrida", pista: ev.pista!, pos: k, de: lista.length, largou: lista.length, voltas: ev.voltas, penal: 0, molhado: false, abandonou: false, dano: o.dano ?? 0, paradas: 1, melhorVolta: null }
  return { ev, prova: p, ...registrarCorrida(n, p, lista, f) }
}

describe("história: o começo", () => {
  it("a carreira nova começa no capítulo 1, com a cena da chegada e os rivais educados", () => {
    const c = boasVindas(novaCarreira())
    expect(c.historia).toBeDefined()
    expect(c.historia!.capitulo).toBe(1)
    expect(cenaPendente(c)!.id).toBe("c1-abre")
    expect(jeitoDaCarreira(c)).toBe("educados")
  })
  it("a prova-chave entra no calendário como convite: não muda a próxima prova nem trava o fecho da temporada", () => {
    const c = comHistoria(comCarro())
    const ev = doCapitulo(c)!
    expect(ev.pista).toBe("porto")
    expect(ev.opcional).toBe(true)
    expect(proximoEvento(c)!.copa).toBe("estreia")
    const feitos = Object.fromEntries(eventosDaTemporada(c).filter((e) => e.nivelMin <= 1 && !e.opcional).map((e) => [e.id, { nota: 1, texto: "" }]))
    expect(podeFechar({ ...c, feitos }).pronta).toBe(true)
  })
  it("toda pista de capítulo existe; o final é em Shibuya, à noite, com sete rivais", () => {
    for (const cap of CAPITULOS) expect(PISTAS.some((p) => p.id === cap.prova.pista), cap.prova.pista).toBe(true)
    const fim = CAPITULOS[CAPITULOS.length - 1]
    expect(fim.prova.pista).toBe("shibuya")
    expect(fim.prova.quantos).toBe(7)
    expect(fim.final).toBe(true)
    expect(CAPITULOS.map((x) => x.rivais)).toEqual(["educados", "educados", "duros", "duros", "sujos", "sujos", "sujos"])
  })
})

describe("história: a prova-chave", () => {
  it("o Rocha larga na pole com o carro dele da sua classe, e a prova leva o capítulo, o objetivo e o jeito dos rivais", () => {
    const c = comHistoria(comCarro({ xp: 1e5 }))
    const ev = doCapitulo(c)!
    const p = provaDoEvento(largar(c, ev)!, ev, "media", 1)
    expect(p.grade![0]).toBe(RIVAL_DA_HISTORIA)
    expect(p.grade).toContain(EU)
    expect(p.carrosRivais![RIVAL_DA_HISTORIA]).toBe("raijin") // o carro de rua dele (carreira-rivais.ts)
    expect(p.titulo).toMatch(/^Capítulo 1/)
    expect(p.linha).toMatch(/objetivo: Termine no pódio/)
    expect(p.rivais).toBe("educados")
    expect(p.evento).toBe(ev.id)
  })
  it("as outras provas da carreira também levam o jeito do capítulo", () => {
    const c = comCarro({ xp: 1e5, historia: { capitulo: 5, tentativa: 0, fila: [], vistas: [], objetivos: {} } })
    const u = eventosDaTemporada(c).find((e) => e.tipo === "unica" && !e.historia)!
    expect(provaDoEvento(largar(c, u)!, u, "media", 1).rivais).toBe("sujos")
  })
})

describe("história: os sete capítulos", () => {
  it("cumprindo tudo, anda do 1 ao fim; cada objetivo paga uma vez e as cenas entram na ordem", () => {
    let c = comHistoria(comCarro({ xp: 1e5 }))
    const ordem: string[] = []
    const ver = () => { for (let s = cenaPendente(c); s; s = cenaPendente(c)) { ordem.push(s.id); c = verCena(c, s.id) } }
    ver()
    for (const cap of CAPITULOS) {
      expect(historiaDe(c).capitulo).toBe(cap.n)
      const largada = cenaDaLargada(c, doCapitulo(c)!)
      expect(largada!.id).toBe(`c${cap.n}-largada`)
      c = verCena(c, largada!.id); ordem.push(largada!.id)
      expect(cenaDaLargada(c, doCapitulo(c)!)).toBeNull() // só uma vez
      const antes = c.dinheiro
      const r = correrCapitulo(c, 1, { rocha: 3 })
      expect(r.ganhos.some((g) => g.oque.startsWith(`Capítulo ${cap.n}`) && g.quanto === cap.recompensa), `cap ${cap.n}`).toBe(true)
      expect(r.carreira.dinheiro).toBeGreaterThan(antes)
      c = r.carreira
      ver()
    }
    expect(historiaDe(c).capitulo).toBe(FIM_DA_HISTORIA)
    expect(doCapitulo(c)).toBeUndefined()
    expect(jeitoDaCarreira(c)).toBe("sujos")
    expect(mapaDaHistoria(c).every((x) => x.estado === "feito" && x.objetivo === true)).toBe(true)
    const esperada = ["c1-abre"]
    for (const cap of CAPITULOS) esperada.push(`c${cap.n}-largada`, `c${cap.n}-ok`, ...(cap.n < CAPITULOS.length ? [`c${cap.n + 1}-abre`] : []))
    expect(ordem).toEqual(esperada)
  })
  it("sem cumprir o objetivo, a história anda (o capítulo 1 ao 6), não paga e o rival reage diferente", () => {
    const c = comHistoria(comCarro({ xp: 1e5 }))
    const r = correrCapitulo(c, 4) // fora do pódio
    expect(r.ganhos.some((g) => g.oque.startsWith("Capítulo"))).toBe(false)
    expect(historiaDe(r.carreira).capitulo).toBe(2)
    expect(historiaDe(r.carreira).objetivos[1]).toBe(false)
    expect(historiaDe(r.carreira).fila).toEqual(["c1-abre", "c1-nao", "c2-abre"])
  })
  it("o final só fecha vencendo: perdendo, a prova volta como outra tentativa, com id novo", () => {
    const c = comCarro({ xp: 1e5, historia: { capitulo: 7, tentativa: 0, fila: [], vistas: [], objetivos: {} } })
    const r1 = correrCapitulo(c, 2)
    const h1 = historiaDe(r1.carreira)
    expect(h1.capitulo).toBe(7)
    expect(h1.tentativa).toBe(1)
    expect(h1.fila).toEqual(["c7-nao"])
    const deNovo = doCapitulo(r1.carreira)!
    expect(deNovo.id).not.toBe(r1.ev.id)
    expect(r1.carreira.feitos[deNovo.id]).toBeUndefined()
    const r2 = correrCapitulo(r1.carreira, 1)
    expect(historiaDe(r2.carreira).capitulo).toBe(FIM_DA_HISTORIA)
    expect(historiaDe(r2.carreira).fila).toEqual(["c7-nao", "c7-ok"])
  })
  it("a mesma prova contada duas vezes não anda dois capítulos", () => {
    const c = comHistoria(comCarro({ xp: 1e5 }))
    const r = correrCapitulo(c, 1)
    const lista = r.prova.grade!.map((nome) => ({ nome, fora: false }))
    const f: FeitoCorrida = { tipo: "corrida", pista: "porto", pos: 1, de: lista.length, largou: 3, voltas: 3, penal: 0, molhado: false, abandonou: false, dano: 0, paradas: 0, melhorVolta: null }
    expect(registrarCorrida(r.carreira, r.prova, lista, f).carreira).toBe(r.carreira)
  })
})

describe("história: os objetivos", () => {
  const r = (o: Partial<ResultadoHistoria> = {}): ResultadoHistoria => ({ pos: 1, fora: false, ordem: [{ nome: EU, fora: false }, { nome: "ROCHA", fora: false }], limpa: true, freioRua: true, ...o })
  it("pódio, vitória e quem abandona", () => {
    expect(cumpriu({ tipo: "podio" }, r({ pos: 3 }))).toBe(true)
    expect(cumpriu({ tipo: "podio" }, r({ pos: 4 }))).toBe(false)
    expect(cumpriu({ tipo: "vitoria" }, r({ pos: 2 }))).toBe(false)
    expect(cumpriu({ tipo: "vitoria" }, r({ fora: true }))).toBe(false)
  })
  it("na frente do rival: pela chegada (quem abandonou vem atrás)", () => {
    const o = { tipo: "frente", rival: "ROCHA" } as const
    expect(cumpriu(o, r())).toBe(true)
    expect(cumpriu(o, r({ pos: 2, ordem: [{ nome: "ROCHA", fora: false }, { nome: EU, fora: false }] }))).toBe(false)
    expect(cumpriu(o, r({ pos: 5, ordem: [{ nome: "X", fora: false }, { nome: EU, fora: false }, { nome: "ROCHA", fora: true }] }))).toBe(true)
  })
  it("sem bater e com o freio de rua", () => {
    expect(cumpriu({ tipo: "limpa" }, r({ limpa: false }))).toBe(false)
    expect(cumpriu({ tipo: "freioRua", podio: true }, r({ pos: 3 }))).toBe(true)
    expect(cumpriu({ tipo: "freioRua", podio: true }, r({ pos: 3, freioRua: false }))).toBe(false)
  })
  it("na prova de verdade: o dano tira o 'sem bater' do capítulo 3 e o freio de corrida tira o do 5", () => {
    const em = (n: number) => comCarro({ xp: 1e5, historia: { capitulo: n, tentativa: 0, fila: [], vistas: [], objetivos: {} } })
    expect(historiaDe(correrCapitulo(em(3), 1, { dano: 0.3 }).carreira).objetivos[3]).toBe(false)
    expect(historiaDe(correrCapitulo(em(3), 2).carreira).objetivos[3]).toBe(true)
    expect(historiaDe(correrCapitulo(em(5), 1, { freio: 2 }).carreira).objetivos[5]).toBe(false)
    expect(historiaDe(correrCapitulo(em(5), 3).carreira).objetivos[5]).toBe(true)
    expect(historiaDe(correrCapitulo(em(2), 2, { rocha: 1 }).carreira).objetivos[2]).toBe(false)
  })
})

describe("história: o save antigo", () => {
  const antigo = { dinheiro: 48250, carros: ["faisca"], atual: "faisca", pecas: {}, prep: {}, melhor: {}, extrato: [] }
  it("sem corrida feita, entra no capítulo 1", () => {
    const c = migrar(antigo)!
    expect(c.historia).toBeUndefined()
    expect(historiaDoProgresso(c).capitulo).toBe(1)
  })
  it("com a Copa Estreia corrida, entra no capítulo do nível, com a cena do 'até aqui' antes", () => {
    const c = migrar({ ...antigo, melhor: { estreia: 1 } })! // 300 de XP do pódio: nível 2
    const h = historiaDoProgresso(c)
    expect(h.capitulo).toBe(3)
    expect(h.fila).toEqual(["resumo-3", "c3-abre"])
    expect(cenaPorId("resumo-3")!.falas.length).toBeGreaterThanOrEqual(3)
    for (const [xp, cap] of [[NIVEIS_XP[2], 4], [NIVEIS_XP[3], 5], [NIVEIS_XP[4], 6], [NIVEIS_XP[5], 7], [NIVEIS_XP[9], 7]] as const)
      expect(historiaDoProgresso({ ...c, xp }).capitulo, `xp ${xp}`).toBe(cap)
  })
  it("a história gravada sobrevive ao save; a estragada é refeita pelo progresso", () => {
    const h: Historia = { capitulo: 4, tentativa: 0, fila: ["c4-abre"], vistas: ["c1-abre"], objetivos: { 1: true } }
    const c = comCarro({ historia: h })
    expect(migrar(JSON.parse(JSON.stringify(c)))!.historia).toEqual(h)
    expect(migrar({ ...JSON.parse(JSON.stringify(c)), historia: { capitulo: 99 } })!.historia).toBeUndefined()
    expect(lerHistoria({ capitulo: 2, fila: "x", vistas: [] })).toBeNull()
    expect(comHistoria(c)).toBe(c) // já tem: não muda
    expect(CHAVE_CARREIRA).toBe("autodash_v4_carreira")
  })
})

describe("história: as cenas", () => {
  it("toda cena tem de 3 a 6 falas, de personagens conhecidos, e cada capítulo tem abre, largada, ok e nao", () => {
    for (const cena of Object.values(CENAS)) {
      expect(cena.falas.length, cena.id).toBeGreaterThanOrEqual(3)
      expect(cena.falas.length, cena.id).toBeLessThanOrEqual(6)
    }
    for (const cap of CAPITULOS) for (const k of ["abre", "largada", "ok", "nao"]) expect(CENAS[`c${cap.n}-${k}`], `c${cap.n}-${k}`).toBeDefined()
    for (let n = 2; n <= CAPITULOS.length; n++) {
      const r = cenaPorId(`resumo-${n}`)!
      expect(r.falas.length).toBeGreaterThanOrEqual(3)
      expect(r.falas.length).toBeLessThanOrEqual(6)
    }
  })
  it("ver uma cena tira da fila e guarda nas vistas, na ordem", () => {
    let c = comCarro({ historia: { capitulo: 2, tentativa: 0, fila: ["c1-ok", "c2-abre"], vistas: [], objetivos: {} } })
    expect(cenaPendente(c)!.id).toBe("c1-ok")
    c = verCena(c, "c1-ok")
    expect(cenaPendente(c)!.id).toBe("c2-abre")
    c = verCena(c, "c2-abre")
    expect(cenaPendente(c)).toBeNull()
    expect(historiaDe(c).vistas).toEqual(["c1-ok", "c2-abre"])
  })
  it("o rival principal é o ROCHA da pista, sujo, com carro em todas as classes", () => {
    const r = RIVAIS.find((x) => x.nome === RIVAL_DA_HISTORIA)!
    expect(r.jeito.estilo).toBe("sujo")
    expect(RIVAIS[0].nome).toBe(RIVAL_DA_HISTORIA) // está em toda grade da carreira
    expect(CARROS.some((x) => x.id === "raijin")).toBe(true)
  })
})
