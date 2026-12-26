// Estudo 20, frente B: todo evento da carreira chega a um fim e devolve o resultado para ela, e o
// contra o relógio tem o fantasma do tempo-alvo e acaba sozinho nas voltas pedidas. Na lógica, sem
// Three: as mesmas funções que o jogo chama no passo (corrida.ts, carreira-provas.ts, drift.ts,
// arrancada.ts, fantasma-alvo.ts) e o mesmo critério de fim (prova.ts acabouAProva e seguirNoFim).
import { describe, expect, it } from "vitest"
import { ARRANCADA, novaArrancada, passoArrancada } from "../arrancada"
import { acabou as copaAcabou, somarEtapa } from "../campeonato"
import { type Carreira, novaCarreira, pagarEtapa } from "../carreira"
import { copaDoEvento, fecharCopa, largar, provaDaEtapa, provaDoEvento, registrarCorrida, registrarProva } from "../carreira-eventos"
import { quemSai } from "../carreira-provas"
import { PERSONAS, arquirrival } from "../carreira-rivais"
import { type EventoCarreira, eventosDaTemporada } from "../carreira-temporada"
import { EU, abandonar, casaNaGrade, gradeMarcada, largar as verde, novaCorrida, passoCorrida, resultado } from "../corrida"
import { DRIFT, fecharVoltaDrift, novoDrift } from "../drift"
import { bateuOAlvo, contarVolta, deltaPara, fantasmaDoAlvo, melhorDoRelogio, novaProvaRelogio, voltaDoRelogio } from "../fantasma-alvo"
import { CARROS } from "../carros"
import { MEDALHAS } from "../medalhas"
import { FANTASMA_HZ, poseDoFantasma } from "../mundo"
import { PISTAS, montarPista } from "../pista"
import { type Feito, type Prova, VOLTAS_RELOGIO, acabouAProva, relogioDaCarreira, seguirNoFim } from "../prova"
import { RIVAIS } from "../rivais"

type FeitoCorrida = Extract<Feito, { tipo: "corrida" }>
/**
 * Uma carreira com tudo aberto: dinheiro para as inscrições, reputação alta, dois carros e um
 * arquirrival (o duelo com ele e a aposta de carro entram no calendário).
 */
const carreira = (): Carreira => ({
  ...novaCarreira(), carros: ["faisca", "carcara"], atual: "faisca", dinheiro: 500000, xp: 1e6,
  placar: { [PERSONAS[0].id]: { ganhou: 5, perdeu: 1 } }, aposta: { rival: PERSONAS[0].id, carro: "carcara" },
})
const L = 1000

/**
 * Corre a prova de corrida como o passo do jogo: todos andam, a bandeirada de quem chega e, na
 * eliminação, o último sai a cada volta do líder. `rapido`: o jogador anda mais que todos (senão,
 * menos que todos). Devolve a corrida no fim, a chegada (como aoEtapa) e o feito (como jogo.ts fez).
 */
function correr(p: Prova, rapido: boolean) {
  const c = novaCorrida(p.voltas!)
  const nomes = p.grade ?? [EU, ...RIVAIS.slice(0, p.quantos ?? 3).map((r) => r.nome)]
  gradeMarcada(c, nomes); c.fase = "grade"; verde(c, 0, 0)
  const quem = nomes.map((nome, k) => ({ nome, m: 0, v: nome === EU ? (rapido ? 90 : 20) : 40 + k }))
  let t = 0
  for (; t < 5000 && c.fase !== "fim"; t += 0.25) {
    for (const q of quem) if (!c.abandono.has(q.nome) && !c.chegada.has(q.nome)) q.m += q.v * 0.25
    passoCorrida(c, t, L, quem)
    if (p.eliminacao && c.fase === "corrida") { const fora = quemSai(c, quem, L); if (fora) abandonar(c, fora) }
  }
  const r = resultado(c, t, L, quem, 0), eu = r.find((x) => x.eu)!
  const ordem = r.map((x) => ({ nome: x.nome, fora: x.abandonou }))
  const f: FeitoCorrida = {
    tipo: "corrida", pista: p.pista!, pos: r.indexOf(eu) + 1, de: r.length, largou: casaNaGrade(c) + 1, voltas: c.voltas, penal: 0,
    molhado: false, abandonou: eu.abandonou, dano: 0, paradas: p.paradaObrigatoria ? 1 : 0, melhorVolta: null,
  }
  return { c, ordem, f }
}

/** Enter no fim segue para a carreira (o critério de jogo.ts etapaValeu). */
const segue = (p: Prova, e: Parameters<typeof acabouAProva>[0]) => seguirNoFim(p, acabouAProva(e), !!p.campeonato && e.corrida?.fase === "fim")

describe("carreira: todo evento chega ao fim e volta com o resultado", () => {
  const c0 = carreira(), eventos = eventosDaTemporada(c0)

  it("o calendário tem todos os tipos que a carreira promete", () => {
    expect(arquirrival(c0)).toBe(PERSONAS[0].id)
    const tipos = new Set(eventos.map((e) => e.tipo))
    for (const t of ["copa", "unica", "eliminacao", "relogio", "duelo", "arrancada", "drift", "resistencia", "noite", "aposta"] as const) expect(tipos.has(t), t).toBe(true)
  })

  for (const ev of eventos) {
    it(`${ev.tipo}: ${ev.nome}`, () => {
      const c = largar(c0, ev)!
      expect(c).not.toBeNull()
      if (ev.tipo === "copa") return copa(c, ev)
      const p = provaDoEvento(c, ev, "media", 7)
      expect(p.daCarreira).toBe(true)
      expect(p.evento).toBe(ev.id)
      let feitoDepois: Carreira
      if (ev.tipo === "relogio") {
        const alvo = relogioDaCarreira(p)!
        expect(alvo.voltas).toBe(VOLTAS_RELOGIO)
        expect(alvo.alvo).toBe(MEDALHAS[ev.pista!][c.atual!].ouro)
        const r = novaProvaRelogio(alvo.alvo, alvo.voltas, null)
        let n = c
        for (let k = 0; k < alvo.voltas; k++) {
          expect(segue(p, { relogio: r })).toBe(false) // no meio, Enter recomeça
          const tempo = alvo.alvo! + 1 - k // a última volta bate o alvo
          contarVolta(r, tempo, true)
          n = registrarProva(n, p, { tipo: "volta", pista: ev.pista!, carro: c.atual!, tempo, medalha: null, molhado: false }).carreira
        }
        expect(r.fim).toBe(true)
        expect(bateuOAlvo(r)).toBe(true)
        expect(segue(p, { relogio: r })).toBe(true)
        feitoDepois = n
      } else if (ev.tipo === "drift") {
        const d = novoDrift()
        for (let k = 0; k < DRIFT.voltas; k++) fecharVoltaDrift(d, 60, 60 * (k + 1))
        expect(segue(p, { drift: d })).toBe(true)
        feitoDepois = registrarProva(c, p, { tipo: "drift", pontos: 12000, maior: 4000, giros: 0, perdidas: 0 }).carreira
      } else if (ev.tipo === "arrancada") {
        // o jogador nem sai: a prova acaba no tempo-limite depois da verde, e conta como perdida
        const a = novaArrancada(0.5, 0.5, 0.5), parado = { s: 0, v: 0, lado: 0, deriva: 0, largura: 1.9 }
        for (let t = 0; t < 120 && a.fase !== "fim"; t += 1 / 60) passoArrancada(a, 1 / 60, parado, parado)
        expect(a.fase).toBe("fim")
        expect(ARRANCADA.limite).toBeGreaterThan(0)
        expect(segue(p, { arrancada: a })).toBe(true)
        feitoDepois = registrarProva(c, p, { tipo: "arrancada", ganhou: a.vencedor === "jogador", reacao: null, et: null, v: null }).carreira
      } else {
        expect(p.campeonato).toBe(true) // a chegada trava na bandeirada (jogo-corrida.ts fecharCorrida)
        const { c: corrida, ordem, f } = correr(p, true)
        expect(corrida.fase).toBe("fim")
        expect(segue(p, { corrida })).toBe(true)
        feitoDepois = registrarCorrida(c, p, ordem, f).carreira
      }
      expect(feitoDepois.feitos[ev.id], "o resultado entrou na carreira").toBeDefined()
    })
  }

  /** A copa: cada etapa acaba e segue, e a última fecha o evento. */
  function copa(c: Carreira, ev: EventoCarreira) {
    let camp = copaDoEvento(c, ev, "media", 3), car = c
    for (let k = 0; !copaAcabou(camp); k++) {
      const p = provaDaEtapa(camp, car)!
      expect(p.daCarreira).toBe(true)
      const { c: corrida, ordem, f } = correr(p, true)
      expect(segue(p, { corrida })).toBe(true)
      camp = somarEtapa(camp, k, ordem)
      car = registrarCorrida(pagarEtapa(car, camp, k, EU).carreira, p, ordem, f).carreira
      expect(k).toBeLessThan(20)
    }
    expect(fecharCopa(car, camp).carreira.feitos[ev.id]).toBeDefined()
  }

  it("eliminação: o jogador mais lento sai e recebe a bandeirada ali (o resultado vale)", () => {
    const ev = eventos.find((e) => e.tipo === "eliminacao")!, c = largar(c0, ev)!, p = provaDoEvento(c, ev, "media", 2)
    const { c: corrida, ordem, f } = correr(p, false)
    expect(corrida.fase).toBe("fim")
    expect(f.abandonou).toBe(true)
    expect(segue(p, { corrida })).toBe(true)
    expect(registrarCorrida(c, p, ordem, f).carreira.feitos[ev.id]?.texto).toMatch(/eliminado/)
  })

  it("o guincho no meio da corrida também fecha a prova (abandonou)", () => {
    const ev = eventos.find((e) => e.tipo === "unica")!, p = provaDoEvento(largar(c0, ev)!, ev, "media", 2)
    const corrida = novaCorrida(p.voltas!)
    gradeMarcada(corrida, p.grade!); corrida.fase = "grade"; verde(corrida, 0, 0)
    abandonar(corrida, EU)
    expect(segue(p, { corrida })).toBe(true)
  })

  it("fora da carreira nada muda: o relógio livre não acaba e a prova avulsa recomeça com Enter", () => {
    const p: Prova = { modo: "relogio", titulo: "Desafio do dia", linha: "", carro: "faisca", pista: "proto-1" }
    expect(relogioDaCarreira(p)).toBeNull()
    expect(acabouAProva({})).toBe(false)
    expect(seguirNoFim(p, true, false)).toBe(false)
    expect(seguirNoFim(undefined, true, false)).toBe(false)
  })
})

describe("contra o relógio da carreira: o fantasma do tempo-alvo", () => {
  const def = PISTAS.find((x) => MEDALHAS[x.id]?.faisca)!, pista = montarPista(def), carro = CARROS.find((x) => x.id === "faisca")!.def
  const alvo = MEDALHAS[def.id].faisca.ouro, f = fantasmaDoAlvo(pista, carro, alvo, 1)

  it("fecha a volta exatamente no alvo, andando para a frente pela pista inteira", () => {
    expect(f.tempo).toBe(alvo)
    expect(f.x.length).toBe(Math.ceil(alvo * FANTASMA_HZ) + 1)
    expect(f.s[0]).toBeLessThan(2)
    expect(f.s.at(-1)!).toBeGreaterThan(pista.comprimento - 5)
    for (let k = 1; k < f.s.length; k++) expect(f.s[k]).toBeGreaterThanOrEqual(f.s[k - 1])
    expect(poseDoFantasma(f, alvo / 2)).not.toBeNull()
    expect(poseDoFantasma(f, alvo + 1)).toBeNull()
  })

  it("fica no asfalto (perto da linha central, dentro da meia-largura)", () => {
    for (let k = 0; k < f.x.length; k += 25) {
      let d = Infinity
      for (let i = 0; i < pista.n; i += 2) d = Math.min(d, Math.hypot(pista.x[i] - f.x[k], pista.y[i] - f.y[k]))
      expect(d).toBeLessThan(pista.meia + 1)
    }
  })

  it("anda devagar nas curvas e rápido nas retas (o perfil, não velocidade constante)", () => {
    const v: number[] = []
    for (let k = 1; k < f.s.length; k++) v.push((f.s[k] - f.s[k - 1]) * FANTASMA_HZ)
    expect(Math.max(...v)).toBeGreaterThan(Math.min(...v.filter((x) => x > 0)) * 1.5)
  })

  it("a diferença para o fantasma: no mesmo ponto e no mesmo instante, zero", () => {
    expect(deltaPara(f, 10, f.s[10 * FANTASMA_HZ])).toBeCloseTo(0, 1)
    expect(deltaPara(f, 12, f.s[10 * FANTASMA_HZ])).toBeCloseTo(2, 1) // 2 s atrás
    expect(deltaPara(f, 0.5, 0)).toBeNull()
  })

  it("as voltas pedidas: a inválida conta como dada, mas não vale tempo", () => {
    const r = novaProvaRelogio(60, 3, f)
    expect(voltaDoRelogio(r)).toBe(1)
    expect(contarVolta(r, 58, false)).toBe(false)
    expect(contarVolta(r, 61, true)).toBe(false)
    expect(voltaDoRelogio(r)).toBe(3)
    expect(melhorDoRelogio(r)).toBe(61)
    expect(bateuOAlvo(r)).toBe(false)
    expect(contarVolta(r, 59.5, true)).toBe(true)
    expect(r.fim).toBe(true)
    expect(bateuOAlvo(r)).toBe(true)
    expect(contarVolta(r, 50, true)).toBe(false) // depois do fim nada conta
    expect(r.feitas).toEqual([null, 61, 59.5])
  })
})
