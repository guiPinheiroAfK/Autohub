// Trânsito (trafego.ts; estudo 10-trafego.md): carros de rua na mesma direção, em três
// faixas, reciclados em volta do jogador. Ninguém fica preso nem atravessa ninguém, nunca
// fecham as três faixas, não nascem numa batida certa, o QUASE conta só perto e mais rápido,
// o toque zera o combo e o raspão não, e a mesma semente dá a mesma corrida.
import { describe, expect, it } from "vitest"
import { HZ, novoCarro, velocidade } from "../carro"
import { CARROS } from "../carros"
import { difS } from "../disputa"
import { PISTA_PORTO, PISTA_SERRA, PISTA_TESTE, type Pista, montarPista, pontoLateral, projetar } from "../pista"
import { CONTATO, type Rival, colisoes, novosRivais, passoRivais } from "../rivais"
import {
  CARRO_RUA, PLACAR, TRANSITO, type Transito, cabe, fecharVoltaPlacar, novoPlacar, novoTransito, passoPlacar, passoTransito, perderCombo,
} from "../trafego"

const def = CARROS[0].def
const serra = montarPista(PISTA_SERRA)

/** O jogador de mentira: um rival da disputa a `fator`, que passa o trânsito como passa rivais. */
function jogador(p: Pista, fator = 0.88, semente = 1): Rival {
  return novosRivais(p, def, [{ nome: "EU", fator, pintura: 0, adiante: 0, jeito: { constancia: 0, erro: 0, agressao: 0.6 } }], semente)[0]
}

/** Uma prova de `voltas` voltas com o trânsito: o que mediu. */
function prova(p: Pista, semente: number, voltas = 3, fator = 0.88) {
  const eu = jogador(p, fator, semente)
  const tr = novoTransito(p, semente, eu)
  const pl = novoPlacar()
  const longe: number[] = []
  let fundo = 0, toques = 0, presoMax = 0, euParado = 0, euPresoMax = 0, faixasCheias = 0, ultS = eu.proj.s, t = 0
  const dt = 1 / HZ
  for (let k = 0; k < voltas * 140 * HZ && pl.voltas.length < voltas; k++) {
    passoRivais([eu], p, null, dt, tr.carros)
    passoTransito(tr, p, null, dt, [eu])
    for (const c of colisoes([eu.carro, ...tr.carros.map((x) => x.carro)], longe, dt)) {
      fundo = Math.max(fundo, c.fundo)
      if (c.novo && c.tipo !== "raspao") { toques++; if (c.a === 0) perderCombo(pl) }
    }
    t += dt
    passoPlacar(pl, tr, eu, p, dt, t)
    if (ultS > p.comprimento - 60 && eu.proj.s < 60) fecharVoltaPlacar(pl, t - pl.voltas.reduce((a, b) => a + b, 0))
    ultS = eu.proj.s
    for (const c of tr.carros) presoMax = Math.max(presoMax, c.parado)
    euParado = velocidade(eu.carro) < 1.5 ? euParado + dt : 0
    euPresoMax = Math.max(euPresoMax, euParado)
    if (k % 24 === 0 && tresFaixasPerto(p, tr, eu)) faixasCheias++
  }
  return { eu, tr, pl, fundo, toques, presoMax, euPresoMax, faixasCheias, t }
}

/**
 * Parede: as três faixas ocupadas num trecho de 50 m à frente do jogador (sem espaço para
 * trocar de faixa entre eles). Um zigue-zague com 60 m entre os carros dá para costurar.
 */
function tresFaixasPerto(p: Pista, tr: Transito, eu: Rival) {
  const L = p.comprimento
  const frente = tr.carros.filter((c) => { const d = difS(c.proj.s - eu.proj.s, L); return d > 30 && d < 400 })
  for (const a of frente) {
    const f = new Set<number>()
    for (const b of frente) { const d = difS(b.proj.s - a.proj.s, L); if (d >= 0 && d < 50) f.add(maisPerto(tr, b.proj.lado)) }
    if (f.size === 3) return true
  }
  return false
}
const maisPerto = (tr: Transito, lado: number) => tr.lados.reduce((m, l, k) => (Math.abs(lado - l) < Math.abs(lado - tr.lados[m]) ? k : m), 0)

describe("trânsito na pista", () => {
  it("3 voltas na Serra com o trânsito: ninguém preso, ninguém atravessa ninguém, o placar anda", () => {
    for (const semente of [1, 2]) {
      const r = prova(serra, semente)
      console.info(`[trânsito] serra semente ${semente}: ${r.pl.voltas.map((v) => v.toFixed(1)).join(" / ")} s · passou ${r.pl.passou} · QUASE ${r.pl.quase} · ${r.pl.pontos} pts · combo ${r.pl.maiorCombo} · toques ${r.toques} · fundo ${r.fundo.toFixed(3)} m · preso ${r.presoMax.toFixed(2)} s · eu parado ${r.euPresoMax.toFixed(2)} s · repostos ${r.tr.carros.reduce((a, c) => a + c.repostos, 0)} · resgates ${r.tr.carros.reduce((a, c) => a + c.resgates, 0)} + eu ${r.eu.resgates} · 3 faixas ${r.faixasCheias}`)
      expect(r.pl.voltas.length).toBe(3)
      expect(r.pl.fim).toBe(true)
      expect(r.tr.carros.length).toBe(TRANSITO.carros)
      // um passo de física numa batida a 30 m/s de aproximação entra 0,125 m antes de separar;
      // atravessar seria passar disso (o jogador de mentira bate de traseira a 18 m/s às vezes)
      expect(r.fundo).toBeLessThan(0.15)
      expect(r.presoMax).toBeLessThan(TRANSITO.resgate + 1)
      expect(r.euPresoMax).toBeLessThan(2)
      expect(r.eu.resgates).toBe(0)
      expect(r.pl.passou).toBeGreaterThan(15)
      expect(r.faixasCheias).toBe(0)
      expect(r.pl.quase).toBeGreaterThan(0)
    }
  }, 60_000)

  it("Autódromo e Rua do Porto: uma volta sem ninguém preso nem atravessado", () => {
    for (const def of [PISTA_TESTE, PISTA_PORTO]) {
      const r = prova(montarPista(def), 3, 1, 0.85)
      console.info(`[trânsito] ${def.id}: ${r.pl.voltas.map((v) => v.toFixed(1)).join(" / ")} s · passou ${r.pl.passou} · QUASE ${r.pl.quase} · toques ${r.toques} · fundo ${r.fundo.toFixed(3)} m · preso ${r.presoMax.toFixed(2)} s · eu parado ${r.euPresoMax.toFixed(2)} s`)
      expect(r.pl.voltas.length).toBe(1)
      expect(r.fundo).toBeLessThan(0.15)
      expect(r.presoMax).toBeLessThan(TRANSITO.resgate + 1)
      expect(r.eu.resgates).toBe(0)
    }
  }, 60_000)

  it("a mesma semente dá o mesmo trânsito", () => {
    const rastro = (s: number) => {
      const eu = jogador(serra, 0.88, s), tr = novoTransito(serra, s, eu)
      for (let k = 0; k < 20 * HZ; k++) { passoRivais([eu], serra, null, 1 / HZ, tr.carros); passoTransito(tr, serra, null, 1 / HZ, [eu]) }
      return tr.carros.map((c) => `${c.carro.x.toFixed(4)},${c.carro.y.toFixed(4)},${c.faixa}`).join(";")
    }
    expect(rastro(5)).toBe(rastro(5))
    expect(rastro(5)).not.toBe(rastro(6))
  })
})

describe("nascer e repor", () => {
  it("nunca põe as três faixas ocupadas na janela; não nasce em cima nem numa batida certa", () => {
    const eu = jogador(serra)
    const tr = novoTransito(serra, 9, eu, 0)
    const s0 = 500
    // dois parados lado a lado (faixas 0 e 1): a 2 tem de ficar livre perto deles
    for (const f of [0, 1]) {
      const c = novoCarro(CARRO_RUA)
      const i = s0, q = pontoLateral(serra, i, tr.lados[f])
      c.x = q.x; c.y = q.y; c.psi = serra.rumo[i]
      tr.carros.push({ carro: c, proj: projetar(serra, c.x, c.y, i), faixa: f, cruzeiro: 25, cor: 0, teto: Infinity, parado: 0, impacto: 0, dsAntes: null, repostos: 0, resgates: 0 })
    }
    const s = tr.carros[0].proj.s, longe = (eu.proj.s + 1500) % serra.comprimento
    eu.proj = { ...eu.proj, s: longe } // o jogador longe dali
    expect(cabe(serra, tr, s + 40, 2, 20, [eu])).toBe(false)               // fecharia as 3 faixas
    expect(cabe(serra, tr, s + TRANSITO.janela + 30, 2, 20, [eu])).toBe(true) // longe da dupla: pode
    expect(cabe(serra, tr, s + 3, 0, 0, [eu])).toBe(false)                  // em cima do outro
    expect(cabe(serra, tr, s - 30, 0, 30, [eu])).toBe(false)                // atrás do parado a 108 km/h: batida certa
    expect(cabe(serra, tr, s - 30, 0, 3, [eu])).toBe(true)                  // devagar dá
  })

  it("quem fica para trás reaparece à frente, longe da vista", () => {
    const eu = jogador(serra)
    const tr = novoTransito(serra, 4, eu)
    const c = tr.carros[0]
    // põe o primeiro 250 m atrás do jogador
    const i = Math.round(((eu.proj.s - 250) % serra.comprimento + serra.comprimento) % serra.comprimento / serra.comprimento * serra.n) % serra.n
    c.carro.x = serra.x[i]; c.carro.y = serra.y[i]; c.proj = projetar(serra, c.carro.x, c.carro.y, i)
    passoTransito(tr, serra, null, 1 / HZ, [eu])
    const ds = difS(c.proj.s - eu.proj.s, serra.comprimento)
    expect(c.repostos).toBe(1)
    expect(ds).toBeGreaterThanOrEqual(TRANSITO.frente[0] - 1)
    expect(ds).toBeLessThanOrEqual(TRANSITO.frente[1] + 1)
  })
})

describe("placar", () => {
  /** O jogador passando um carro do trânsito: `folga` m de lado, `dv` m/s mais rápido. */
  function passar(folga: number, dv: number) {
    const eu = jogador(serra)
    const tr = novoTransito(serra, 1, eu, 1)
    const k = tr.carros[0], pl = novoPlacar()
    const i = 300, lado = (def.largura + CARRO_RUA.largura) / 2 + folga
    const pos = (c: typeof k.carro, s: number, l: number) => {
      const q = pontoLateral(serra, i + s, l); c.x = q.x; c.y = q.y; c.psi = serra.rumo[i + s]
      return projetar(serra, c.x, c.y, i + s)
    }
    k.proj = pos(k.carro, 0, 0); k.carro.vx = 25; k.carro.vy = 0
    eu.carro.vx = 25 + dv; eu.carro.vy = 0
    eu.proj = pos(eu.carro, -2, lado); passoPlacar(pl, tr, eu, serra, 1 / HZ, 0)
    eu.proj = pos(eu.carro, 1, lado); passoPlacar(pl, tr, eu, serra, 1 / HZ, 0)
    return pl
  }

  it("QUASE só perto e mais rápido; 200 × (1 + combo)", () => {
    expect(passar(0.5, 8)).toMatchObject({ quase: 1, passou: 1, combo: 1, pontos: 400 })
    expect(passar(1.5, 8)).toMatchObject({ quase: 0, passou: 1, pontos: 0 }) // longe
    expect(passar(0.5, 2)).toMatchObject({ quase: 0, passou: 1, pontos: 0 }) // devagar
  })

  it("o combo vence em 5 s, toque o zera, a prova acaba na 3ª volta", () => {
    const pl = passar(0.3, 8)
    pl.combo = 3; pl.comboT = 1
    const eu = jogador(serra), tr = novoTransito(serra, 1, eu, 0)
    passoPlacar(pl, tr, eu, serra, 0.5, 0)
    expect(pl.combo).toBe(3)
    passoPlacar(pl, tr, eu, serra, 0.6, 0)
    expect(pl.combo).toBe(0)
    pl.combo = 2; perderCombo(pl)
    expect(pl.combo).toBe(0)
    expect(PLACAR.janela).toBe(5)
    for (const v of [70, 71, 72]) fecharVoltaPlacar(pl, v)
    expect(pl.fim).toBe(true)
    fecharVoltaPlacar(pl, 73)
    expect(pl.voltas).toEqual([70, 71, 72])
    // o raspão (abaixo de CONTATO.raspao) não é toque: quem chama só zera o combo do toque
    expect(CONTATO.raspao).toBe(2)
  })
})
