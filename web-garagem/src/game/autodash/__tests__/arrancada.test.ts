// Fase 14: arrancada (modes/arrancada.ts).
import { describe, expect, it } from "vitest"
import { CARS, loadConfig } from "../data"
import { ARRANCADA, NIVEIS, simularPassada } from "../modes/arrancada"
import { runScenario } from "./harness"

const cfgDe = (carIdx: number) => ({ ...loadConfig(), carIdx, customs: [] }) as ReturnType<typeof loadConfig>

describe("passada simulada (a mesma física do jogo)", () => {
  const medio = NIVEIS[1]

  for (const metros of ARRANCADA.distancias) {
    it(`${metros} m: em todo carro, trocar bem ganha do rival médio e trocar mal perde`, () => {
      const linhas: string[] = []
      for (let i = 0; i < CARS.length; i++) {
        const cfg = cfgDe(i)
        const rival = simularPassada(cfg, metros, medio).tempo
        const bom = simularPassada(cfg, metros, { reacao: 0.3, troca: "ideal", largada: 52 }).tempo
        const tarde = simularPassada(cfg, metros, { reacao: 0.45, troca: "tarde", largada: 32 }).tempo
        const cedo = simularPassada(cfg, metros, { reacao: 0.45, troca: "cedo", largada: 32 }).tempo
        linhas.push(`${CARS[i].id}: bom ${bom.toFixed(2)} médio ${rival.toFixed(2)} tarde ${tarde.toFixed(2)} cedo ${cedo.toFixed(2)}`)
        expect(rival, CARS[i].id).toBeLessThan(ARRANCADA.limite)
        expect(bom, linhas.at(-1)).toBeLessThan(rival)
        expect(tarde, linhas.at(-1)).toBeGreaterThan(rival)
        expect(cedo, linhas.at(-1)).toBeGreaterThan(rival)
      }
      if (process.env.MEDIDAS) console.log(linhas.join("\n"))
    })
  }

  it("os quatro níveis vêm em ordem", () => {
    const t = NIVEIS.map((n) => simularPassada(cfgDe(0), 402, n).tempo)
    expect(t[0]).toBeGreaterThan(t[1])
    expect(t[1]).toBeGreaterThan(t[2])
    expect(t[2]).toBeGreaterThan(t[3]) // a lenda: reação de bicho e nitro
  })
})

describe("como chegar na arrancada", () => {
  it("[A] no menu abre o lobby já nela; [C] abre nas voltas; [T] alterna e [M] só mexe no som", async () => {
    const visto: [string, string, boolean][] = []
    const teclas: Record<number, string> = { 2: "a", 6: "m", 10: "t", 14: "Escape", 18: "c" }
    await runScenario(24, 5, (i, api) => { if (teclas[i]) api.tap(teclas[i]) },
      (i, eng) => { if (teclas[i - 1]) visto.push([eng.state, eng.modoCorrida, eng.cfg.sound]) })
    expect(visto).toEqual([
      ["racelobby", "arrancada", true],
      ["racelobby", "arrancada", false], // [M]: só desligou o som
      ["racelobby", "drift", false], // [T]: depois da arrancada vem o drift (último da lista)
      ["menu", "drift", false],
      ["racelobby", "voltas", false],
    ])
  }, 120_000)
})

describe("arrancada no engine real", () => {
  it("jogando certo pelo teclado: larga no verde, troca na luz e vence", async () => {
    const { giroIdeal } = await import("../modes/arrancada")
    const { motorDe, fracGiro } = await import("../physics/motores")
    let apertar = false, gas = false, querGas = false
    const fatos = { fim: null as string | null, tempo: 0, trocas: 0, perfeitas: 0, desvio: 0, transito: 0 }
    await runScenario(1300, 5, (i, api) => {
      // entra pelo menu: [A] arrancada, [ENTER]
      if (i === 2) api.tap("a")
      if (i === 24) api.tap("Enter")
      if (querGas !== gas) { gas = querGas; if (gas) api.down("w"); else api.up("w") }
      if (apertar) { api.tap("e"); apertar = false }
    }, (_i, eng) => {
      const a = eng.arrancada
      if (!a) return
      // no grid dosa o pé para segurar o giro na faixa da largada perfeita; depois, pé no fundo
      querGas = a.largou || fracGiro(motorDe(eng), eng.rpm) < 0.58
      fatos.transito = Math.max(fatos.transito, eng.traffic.length)
      fatos.desvio = Math.max(fatos.desvio, Math.abs(eng.playerX - ARRANCADA.faixaJogador))
      if (eng.state !== "racing" || a.fim) { fatos.fim = a.fim; fatos.tempo = a.tempo ?? 0; fatos.trocas = a.trocas; fatos.perfeitas = a.perfeitas; return }
      if (!a.largou && a.t > 0.15) apertar = true
      else if (a.largou && eng.gear >= 1 && eng.shiftT <= 0 && eng.rpm >= giroIdeal(eng, eng.gear) - 40) apertar = true
    })
    expect(fatos.fim).toBe("venceu")
    expect(fatos.tempo).toBeGreaterThan(5)
    expect(fatos.trocas).toBeGreaterThan(1)
    expect(fatos.perfeitas).toBe(fatos.trocas)
    expect(fatos.transito).toBe(0)
    expect(fatos.desvio).toBeLessThan(0.01)
  }, 120_000)

  it("só segurando o acelerador o carro larga e troca sozinho: anda, mas perde", async () => {
    const f = { fim: null as string | null, reacao: 0, trocas: 0, perfeitas: 0, largada: 0 }
    await runScenario(1400, 5, (i, api) => {
      if (i === 2) api.tap("a")
      if (i === 24) api.tap("Enter")
      if (i === 30) api.down("w")
    }, (_i, eng) => {
      const a = eng.arrancada
      if (!a) return
      if (a.largou && !f.largada) f.largada = eng.speed
      f.fim = a.fim; f.reacao = a.reacao ?? 0; f.trocas = a.trocas; f.perfeitas = a.perfeitas
    })
    expect(f.reacao).toBeGreaterThanOrEqual(ARRANCADA.autoLargada)
    expect(f.largada, "o controle de largada prende o giro no ponto").toBeGreaterThan(45)
    expect(f.trocas).toBeGreaterThan(1)
    expect(f.perfeitas).toBe(0)
    expect(f.fim).toBe("perdeu")
  }, 120_000)

  it("segurando o acelerador e apertando [E] no verde sai a largada perfeita; scroll em rajada não pula marcha", async () => {
    let apertar = 0, maior = 0, saida = 0
    await runScenario(420, 5, (i, api) => {
      if (i === 2) api.tap("a")
      if (i === 24) api.tap("Enter")
      if (i === 30) api.down("w")
      // quatro apertos seguidos, um por quadro, como uma roda de scroll solta
      if (apertar > 0) { apertar--; api.tap("e") }
    }, (_i, eng) => {
      const a = eng.arrancada
      if (!a) return
      if (eng.state === "racing" && !a.largou && !saida && apertar === 0) { apertar = 4; saida = -1 }
      if (a.largou && saida <= 0) saida = eng.speed
      // só o primeiro meio segundo: depois a troca automática de quem segura o pé entra
      if (!a.largou || a.t - a.reacao < 0.5) maior = Math.max(maior, eng.gear)
    })
    expect(saida).toBeGreaterThan(45)
    expect(maior).toBe(1)
  }, 60_000)

  it("apertar [E] antes do verde queima a largada", async () => {
    let fim: string | null = null, velocidade = 0
    await runScenario(260, 5, (i, api) => {
      if (i === 2) api.tap("a")
      if (i === 24) api.tap("Enter")
      if (i === 30) api.down("w")
      if (i === 150) api.tap("e") // partida (1,3 s) já acabou; o verde vem depois de 3 s
    }, (_i, eng) => {
      if (eng.arrancada) { fim = eng.arrancada.fim; velocidade = Math.max(velocidade, eng.speed) }
    })
    expect(fim).toBe("queimou")
    expect(velocidade).toBe(0)
  }, 60_000)
})
