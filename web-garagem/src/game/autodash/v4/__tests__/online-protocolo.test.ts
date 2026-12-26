// Protocolo das salas ao vivo (E2): o pacote de 60 bytes vai e volta, e o que vem de fora
// errado é jogado fora sem exceção.
import { describe, expect, it } from "vitest"
import { novoCarro } from "../carro"
import { CARRO_PADRAO } from "../carros"
import { ativo, bater, consertar, destruido, novoDano } from "../dano"
import { pneuGasto } from "../pneus"
import { estadoDoCarro, resumoDoCarro } from "../online/corrida"
import { Remoto } from "../online/remoto"
import { type EstadoCarro, type Pacote, TAMANHO_PACOTE, escreverPacote, juntarPacotes, lerEvento, lerPacote, lerPacotes } from "../online/protocolo"

const P: Pacote = {
  id: 2, seq: 12345, tempo: 1_234_567.891, x: -512.25, y: 1033.5, psi: 2.5, vx: 41.2, vy: -1.3, r: 0.42, delta: -0.12, s: 1500.75,
  gas: 0.8, freio: 0, marcha: 4, rpm: 6789, volta: 1, terminou: false, mao: true,
}

describe("pacote de estado", () => {
  it("vai e volta em 60 bytes (float32 nas posições, o resto exato)", () => {
    const b = escreverPacote(P)
    expect(b.byteLength).toBe(TAMANHO_PACOTE)
    const q = lerPacote(b)!
    expect(q.id).toBe(2); expect(q.seq).toBe(12345); expect(q.tempo).toBe(P.tempo)
    expect(q.marcha).toBe(4); expect(q.rpm).toBe(6789); expect(q.volta).toBe(1); expect(q.mao).toBe(true); expect(q.terminou).toBe(false)
    for (const k of ["x", "y", "psi", "vx", "vy", "r", "delta", "s"] as const) expect(q[k]).toBeCloseTo(P[k], 3)
    expect(q.gas).toBeCloseTo(0.8, 2)
    expect(lerPacote(escreverPacote({ ...P, marcha: -1 }))!.marcha).toBe(-1)
  })

  it("leva os sinais sem mexer nos outros avisos, e quem não manda nada chega como 0", () => {
    const q = lerPacote(escreverPacote({ ...P, sinais: 0xff }))!
    expect(q.sinais).toBe(0x3c)
    expect([q.mao, q.terminou]).toEqual([true, false])
    expect(lerPacote(escreverPacote(P))!.sinais).toBe(0)
  })

  it("leva o dano e o pneu; sem eles chega inteiro e sem pneu", () => {
    const estado: EstadoCarro = { zonas: [0.5, 0, 1, 0.2], rodas: [0, 0.6, 1, 0], furos: [false, true, false, true], destruido: false, composto: "neve", desgaste: 0.42 }
    const q = lerPacote(escreverPacote({ ...P, estado }))!.estado!
    q.zonas.forEach((z, k) => expect(z).toBeCloseTo(estado.zonas[k], 2))
    q.rodas.forEach((r, k) => expect(r).toBeCloseTo(estado.rodas[k], 1))
    expect(q.furos).toEqual(estado.furos); expect(q.destruido).toBe(false); expect(q.composto).toBe("neve"); expect(q.desgaste).toBeCloseTo(0.42, 2)
    expect(lerPacote(escreverPacote({ ...P, estado: { ...estado, destruido: true } }))!.estado!.destruido).toBe(true)
    expect(lerPacote(escreverPacote(P))!.estado).toEqual({ zonas: [0, 0, 0, 0], rodas: [0, 0, 0, 0], furos: [false, false, false, false], destruido: false, composto: null, desgaste: 0 })
    const b = escreverPacote(P)
    new DataView(b).setUint8(56, 7 << 4) // composto que não existe
    expect(lerPacote(b)).toBeNull()
  })

  it("o carro remoto mostra o dano e o pneu de quem manda, e o conserto limpa", () => {
    const r = new Remoto(CARRO_PADRAO.def), c = novoCarro(CARRO_PADRAO.def)
    const manda = (seq: number) => { r.receber(lerPacote(escreverPacote({ ...P, seq, tempo: 1000 * seq, estado: estadoDoCarro(c) }))!, 0); r.atualizar(1000 * seq, 1 / 60) }
    manda(1)
    expect(r.carro.dano).toBeUndefined(); expect(r.carro.pneu).toBeUndefined()
    c.dano = novoDano(); c.pneu = pneuGasto("macio", 0.5)
    bater(c.dano, "frente", 20)
    manda(2)
    expect(ativo(r.carro.dano!, "frente")).toBeCloseTo(ativo(c.dano, "frente"), 2)
    expect(r.carro.pneu!.composto).toBe("macio")
    expect(resumoDoCarro(r.carro)).toMatch(/^ · S 50% · dano \d+%$/)
    consertar(c.dano) // a cicatriz não aparece: ela não tira desempenho
    manda(3)
    expect(ativo(r.carro.dano!, "frente")).toBe(0)
    for (const z of ["frente", "traseira", "esquerda", "direita"] as const) bater(c.dano, z, 40)
    manda(4)
    expect(destruido(r.carro.dano!)).toBe(true)
    c.dano = novoDano()
    manda(5)
    expect(destruido(r.carro.dano!)).toBe(false)
  })

  it("joga fora tamanho errado, id fora da sala, NaN e números absurdos", () => {
    expect(lerPacote(new ArrayBuffer(51))).toBeNull()
    expect(lerPacote("oi")).toBeNull()
    expect(lerPacote(escreverPacote({ ...P, id: 12 }))).toBeNull() // até 12 carros (gente e bots)
    expect(lerPacote(escreverPacote({ ...P, x: NaN }))).toBeNull()
    expect(lerPacote(escreverPacote({ ...P, vx: 900 }))).toBeNull()
    expect(lerPacote(escreverPacote({ ...P, tempo: Infinity }))).toBeNull()
  })

  it("o host junta até 11 estados; mais que isso ou pedaço quebrado não passa", () => {
    const tres = juntarPacotes([escreverPacote(P), escreverPacote({ ...P, id: 0 }), escreverPacote({ ...P, id: 3 })])
    expect(lerPacotes(tres).map((p) => p.id)).toEqual([2, 0, 3])
    expect(lerPacotes(juntarPacotes([escreverPacote(P), escreverPacote({ ...P, x: NaN })])).map((p) => p.id)).toEqual([2])
    expect(lerPacotes(new ArrayBuffer(TAMANHO_PACOTE * 12))).toEqual([])
    expect(lerPacotes(new ArrayBuffer(TAMANHO_PACOTE + 3))).toEqual([])
  })
})

describe("eventos", () => {
  it("lê os eventos válidos", () => {
    expect(lerEvento(JSON.stringify({ t: "largada", em: 5000, sorte: 0.5, grade: [2, 0, 11] }))).toEqual({ t: "largada", em: 5000, sorte: 0.5, grade: [2, 0, 11] })
    expect(lerEvento(JSON.stringify({ t: "resultado", ordem: [{ id: 0, tempo: 48.9 }, { id: 1, tempo: null }], final: false }))?.t).toBe("resultado")
    const sala = { t: "sala", voce: 1, voltas: 2, pista: "proto-1", jogadores: [{ id: 0, nome: "A", idFisica: "f", carro: "c", pintura: 0, visual: { forma: "cupe", pintura: 3, detalhe: -1, acabamento: "fosco", aro: 1, corAro: 0, asa: 0, kit: 2, capo: 1, adesivo: 5, numero: 27, equipe: 2, painel: 1, parabrisa: 2, farol: 1, extras: 9, altura: 2, letraPneu: 1, vidro: 3 }, pronto: true, bot: false }], cfg: { carro: "c", bots: 3, nivel: "pareo", classif: 2, estacao: "outono", tempo: "chuva", pneus: true, dano: false, reviver: true, via: "dupla", safety: false, rivais: "duros", sorteio: null, iniciou: false } }
    expect(lerEvento(JSON.stringify(sala))).toEqual(sala)
    expect(lerEvento(JSON.stringify({ ...sala, voltas: 0 }))?.t).toBe("sala") // voltas livres
    expect(lerEvento(JSON.stringify({ ...sala, cfg: { ...sala.cfg, reviver: undefined } }))).toBeNull() // versão 6 sem reviver
    // sem o campo do safety car (quem joga uma versão de antes): ligado, como era
    const semSC = lerEvento(JSON.stringify({ ...sala, cfg: { ...sala.cfg, safety: undefined } }))
    expect(semSC?.t === "sala" && semSC.cfg.safety).toBe(true)
    expect(lerEvento(JSON.stringify({ ...sala, cfg: { ...sala.cfg, via: undefined } }))).toBeNull() // versão 7 sem a via
    expect(lerEvento(JSON.stringify({ t: "perfil", idFisica: "f", carro: "c", pronto: true, visual: sala.jogadores[0].visual }))?.t).toBe("perfil")
    expect(lerEvento(JSON.stringify({ t: "classif", em: 1000, ate: 121000 }))).toEqual({ t: "classif", em: 1000, ate: 121000 })
    expect(lerEvento(JSON.stringify({ t: "volta", tempo: null }))).toEqual({ t: "volta", tempo: null })
  })

  it("recusa o que não é do protocolo ou passa dos limites", () => {
    const ruins: unknown[] = [
      "não é json", 42, JSON.stringify(null), JSON.stringify({ t: "desconhecido" }),
      JSON.stringify({ t: "largada", em: 5000, sorte: 1 }),
      JSON.stringify({ t: "chegada", tempo: -1 }),
      JSON.stringify({ t: "ola", v: 1, fisica: 1, pista: "p", idFisica: "f", carro: "c", nome: "NOME COMPRIDO DEMAIS", pintura: 0 }),
      JSON.stringify({ t: "sala", voce: 1, voltas: 2, pista: "p", jogadores: Array(13).fill({ id: 0, nome: "A", idFisica: "f", carro: "c", pintura: 0, visual: { forma: "cupe", pintura: 3, detalhe: -1, acabamento: "fosco", aro: 1, corAro: 0, asa: 0, kit: 2, capo: 1, adesivo: 5, numero: 27 } }) }),
      JSON.stringify({ t: "saiu", id: 12 }),
      JSON.stringify({ t: "largada", em: 5000, sorte: 0.5, grade: [1, 1] }),
      JSON.stringify({ t: "largada", em: 5000, sorte: 0.5 }),
      "x".repeat(5000),
    ]
    for (const r of ruins) expect(lerEvento(r)).toBeNull()
  })

  it("ola leva o visual do carro; sem visual não entra, campo estranho vira o padrão", () => {
    const ola = { t: "ola", v: 2, fisica: 7, pista: "proto-1", idFisica: "f", carro: "tormenta", nome: "ANA", pintura: 3 }
    expect(lerEvento(JSON.stringify(ola))).toBeNull()
    expect(lerEvento(JSON.stringify({ ...ola, visual: "vermelho" }))).toBeNull()
    const e = lerEvento(JSON.stringify({ ...ola, visual: { forma: "cupe", pintura: 3, detalhe: 9999, acabamento: "ouro", aro: 1, corAro: 0, asa: 0, extra: "x" } }))
    expect(e?.t === "ola" && e.visual).toEqual({ forma: "cupe", pintura: 3, detalhe: -1, acabamento: "brilhante", aro: 1, corAro: 0, asa: 0, kit: 0, capo: 0, adesivo: 0, numero: 0, equipe: -1, painel: 0, parabrisa: 0, farol: 0, extras: 0, altura: 0, letraPneu: 0, vidro: 0 }) // quem joga uma versão sem kit, adesivos e equipe chega com o carro de fábrica
  })

  it("ola leva o macacão de quem entra (traje.ts); sem ele, o de fábrica; fora da faixa vira o padrão", () => {
    const ola = { t: "ola", v: 2, fisica: 7, pista: "proto-1", idFisica: "f", carro: "tormenta", nome: "ANA", pintura: 3, visual: { pintura: 3 } }
    const sem = lerEvento(JSON.stringify(ola))
    expect(sem?.t === "ola" && sem.piloto).toBeUndefined()
    const com = lerEvento(JSON.stringify({ ...ola, piloto: { macacao: 5, pele: 2 } }))
    expect(com?.t === "ola" && com.piloto).toEqual({ macacao: 5, pele: 2 })
    const torto = lerEvento(JSON.stringify({ ...ola, piloto: { macacao: 9999, pele: "x" } }))
    expect(torto?.t === "ola" && torto.piloto).toEqual({ macacao: -1, pele: 0 })
  })
})
