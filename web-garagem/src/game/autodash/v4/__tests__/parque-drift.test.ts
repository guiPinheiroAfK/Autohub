// Parque de Drift (drift.ts, PISTA_PARQUE; dono, 08/12: "drift melhorou, só estamos sem espaço por
// causa do mapa"). A pista fecha, não passa perto de si mesma, tem o dobro da largura das de
// corrida e um jogador de teclado entra de lado na Primeira sem rodar nem bater no muro.
import { describe, expect, it } from "vitest"
import { HZ, deriva, velocidade } from "../carro"
import { CARROS } from "../carros"
import { AJUDAS_PADRAO, lerTeclas, novoControle, type Teclas } from "../controle"
import { PISTA_PARQUE, defDrift } from "../drift"
import { pilotoDeDrift } from "../drift-tutorial"
import { novoMundo, passoMundo } from "../mundo"
import { PASSO, PISTAS, montarPista } from "../pista"
import { VENTO_PADRAO } from "../vento"

const parque = montarPista(PISTA_PARQUE)
const aj = { ...AJUDAS_PADRAO, tc: false, drift: true }

describe("Parque de Drift", () => {
  it("fecha a volta em ~1 km, fora da lista de pistas de corrida", () => {
    expect(parque.comprimento).toBeGreaterThan(900)
    expect(parque.comprimento).toBeLessThan(1200)
    const n = parque.n - 1
    expect(Math.hypot(parque.x[n] - parque.x[0], parque.y[n] - parque.y[0])).toBeLessThan(PASSO * 2)
    expect(PISTAS.some((p) => p.id === PISTA_PARQUE.id)).toBe(false)
  })

  it("é larga e não passa perto de si mesma", () => {
    expect(parque.meia * 2).toBeGreaterThanOrEqual(2 * Math.max(...PISTAS.map((p) => p.largura)) - 2)
    // dois pontos afastados mais de 150 m na volta ficam a mais de 2 muros um do outro
    const passo = Math.max(1, Math.round(5 / PASSO)), longe = 150 / PASSO
    let menor = Infinity
    for (let i = 0; i < parque.n; i += passo) {
      for (let j = i + longe; j < parque.n; j += passo) {
        if (parque.n - (j - i) < longe) continue
        menor = Math.min(menor, Math.hypot(parque.x[i] - parque.x[j], parque.y[i] - parque.y[j]))
      }
    }
    expect(menor).toBeGreaterThan(2 * parque.muro)
  })

  it("no teclado dá para atravessar a Primeira de lado sem rodar nem bater", () => {
    const primeira = parque.curvas.find((c) => c.nome === "Primeira")!
    for (const id of ["zenite", "taifu"]) {
      const d = CARROS.find((c) => c.id === id)?.def
      if (!d) continue
      const w = novoMundo(parque, defDrift(d, "media")); w.rodouEm = Infinity
      const ct = novoControle()
      let fase = 0, t0 = 0, deLado = 0, rodou = false, maisLonge = 0
      for (let i = 0; i < 40 * HZ && !rodou && !(fase === 2 && w.proj.i >= primeira.fim); i++) {
        const c = w.carro, ang = -Math.atan2(c.vy, c.vx) * 180 / Math.PI
        const k: Teclas = { esq: false, dir: false, gas: false, freio: false, mao: false }
        if (fase === 0) { k.gas = velocidade(c) < 70 / 3.6; if (w.proj.i >= primeira.ini - 10 && w.proj.i < primeira.ini) { fase = 1; t0 = w.t } }
        if (fase === 1) { k.mao = true; k.esq = true; if (w.t - t0 > 0.3) fase = 2 }
        if (fase === 2) {
          k.gas = true
          if (ang < 25) k.esq = true
          else if (ang > 45) k.dir = true
          if (ang > 15 && ang < 70) deLado += 1 / HZ
          rodou = ang > 110
          maisLonge = Math.max(maisLonge, Math.abs(w.proj.lado))
        }
        passoMundo(w, lerTeclas(ct, k, w.carro, aj, 1 / HZ))
      }
      expect(rodou, id).toBe(false)
      expect(deLado, id).toBeGreaterThan(2)
      expect(maisLonge, id).toBeLessThan(parque.muro)
    }
  })

  // dono, 08/12: "eu queria ver um bot conseguindo fazer a volta completa". O piloto de drift
  // (tecla 3) dá a volta inteira com cada carro, de lado nas curvas, sem rodar nem bater.
  it("o piloto de drift dá a volta rápida com todos os carros, de lado, sem rodar nem bater", () => {
    const SEM = { esq: false, dir: false, gas: false, freio: false, mao: false }
    for (const cc of CARROS) {
      const w = novoMundo(parque, defDrift(cc.def, "media")); w.rodouEm = Infinity
      const ct = novoControle(), bot = pilotoDeDrift()
      let voltas = 0, ant = w.proj.i, deLado = 0, maior = 0, t1 = 0, vLado = 0
      for (let i = 0; i < 150 * HZ && voltas < 2; i++) {
        passoMundo(w, lerTeclas(ct, SEM, w.carro, aj, 1 / HZ, bot(w)))
        if (ant > parque.n - 30 && w.proj.i < 30 && ++voltas === 1) t1 = w.t
        ant = w.proj.i
        const b = Math.abs(deriva(w.carro))
        if (voltas === 1) { if (b > 0.26) { deLado += 1 / HZ; vLado += velocidade(w.carro) / HZ } maior = Math.max(maior, b) }
      }
      expect(voltas, cc.id).toBe(2)
      expect(maior * 180 / Math.PI, cc.id).toBeLessThan(100)
      expect(w.toquesMuro, cc.id).toBe(0)
      // (o TORMENTA, carro de pista, agarra mais e fica ~6 s de lado; os outros de 13 a 29 s)
      expect(deLado, cc.id).toBeGreaterThan(5)
      // e não é o drift de passeio: de lado a mais de 65 km/h, a volta em menos de 50 s
      expect(vLado / deLado * 3.6, cc.id).toBeGreaterThan(65)
      expect(w.t - t1, cc.id).toBeLessThan(50)
    }
  })

  // dono, 08/12: "o piloto de drift se perdeu algumas vezes com o ZÊNITE". Com a traseira Solta
  // ele rodava oito vezes em três voltas, e no jogo (com o vento) rodava também com a Média: o carro
  // saía de lado, a traseira voltava num chicote e o piloto virava a favor do giro. Agora, com o
  // vento do jogo em três momentos e as três traseiras (27 voltas), o ZÊNITE quase não roda.
  it("com o vento do jogo e qualquer traseira, o ZÊNITE dá as voltas quase sem rodar e sem bater", () => {
    const SEM = { esq: false, dir: false, gas: false, freio: false, mao: false }
    let rodadas = 0, muros = 0
    for (const fase of [0, 23, 61]) for (const tr of ["presa", "media", "solta"] as const) {
      const w = novoMundo(parque, defDrift(CARROS.find((c) => c.id === "zenite")!.def, tr)); w.rodouEm = Infinity
      w.vento = VENTO_PADRAO; w.t = fase
      const ct = novoControle(), bot = pilotoDeDrift()
      let voltas = 0, ant = w.proj.i, girando = false
      for (let i = 0; i < 200 * HZ && voltas < 4; i++) {
        passoMundo(w, lerTeclas(ct, SEM, w.carro, aj, 1 / HZ, bot(w)))
        if (ant > parque.n - 30 && w.proj.i < 30) voltas++
        ant = w.proj.i
        const b = Math.abs(deriva(w.carro))
        if (b > 1.75 && !girando) rodadas++
        girando = b > 1.75
      }
      expect(voltas, `${tr} ${fase}`).toBe(4)
      muros += w.toquesMuro
    }
    // com a roda de giro próprio (15/12, carro.ts RODA) a traseira demora uns décimos para voltar
    // a agarrar depois de tirar o pé: 3 rodadas em 27 voltas (antes 2)
    expect(rodadas).toBeLessThanOrEqual(3)
    expect(muros).toBe(0)
  })
})
