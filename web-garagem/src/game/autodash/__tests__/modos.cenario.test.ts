// Fases 15 e 16: contrarrelógio com fantasma, eliminação e sprint no engine real.
import { describe, expect, it } from "vitest"
import { SEG_LEN } from "../data"
import { ordenarGrid, SPRINT, type GridRow } from "../race/types"
import { MODOS, type ModoId } from "../modes/registro"
import { CIRCUITS } from "../world/circuits"
import { lerFantasma, posicaoDoFantasma, temposDeMedalha, TEMPO } from "../modes/contrarrelogio"
import { runScenario } from "./harness"

/**
 * Abre o jogo, inicia o modo pelo registro (como o [ENTER] do lobby) e avança só
 * a simulação com um piloto automático que segura a faixa e freia nas fechadas.
 * `passo` devolve false para parar; `atraso` deixa o piloto parado (segundos).
 */
async function jogar(modo: ModoId, preparar: (eng: any) => void, passo: (eng: any, t: number) => boolean | void, atraso = 0) {
  const { update } = await import("../sim/update")
  const { modoById } = await import("../modes/registro")
  await runScenario(5, 31, () => {}, (i, eng) => {
    if (i !== 4) return
    eng.cfg.carIdx = 0; eng.modoCorrida = modo
    preparar(eng)
    modoById(modo).iniciar(eng)
    let t = 0
    for (let q = 0; q < 60 * 400; q++) {
      eng.immuneT = 10
      eng.keys.clear()
      if (eng.state === "racing") {
        t += 1 / 60
        if (t >= atraso) {
          const idx = Math.floor(eng.position / SEG_LEN)
          let curva = 0
          for (let n = 5; n < 45; n++) curva = Math.max(curva, Math.abs(eng.segments[(idx + n) % eng.segments.length].curve))
          eng.keys.add(curva >= 5 && eng.speed > 190 ? "s" : "w")
          if (eng.playerX > -0.15) eng.keys.add("a"); else if (eng.playerX < -0.35) eng.keys.add("d")
        }
      }
      update(eng, 1 / 60)
      if (passo(eng, t) === false || eng.state === "raceresult") break
    }
  })
}

describe("registro de modos", () => {
  it("tem os oito modos, e só tempo, arrancada, drift, rally e rolê ficam fora das salas online", () => {
    expect(MODOS.map((m) => m.id)).toEqual(["voltas", "tempo", "eliminacao", "sprint", "arrancada", "drift", "rally", "role"])
    expect(MODOS.filter((m) => m.online).map((m) => m.id)).toEqual(["voltas", "eliminacao", "sprint"])
  })
})

describe("contrarrelógio", () => {
  it("aquece, grava a melhor volta, salva o fantasma e termina sem trânsito", async () => {
    const f = { transito: 0, tempos: [] as number[], fantasma: 0, salvo: 0, amostras: 0, erroZ: 0, delta: [] as number[], estado: "", clima: "" }
    await jogar("tempo", (eng) => { eng.raceVoltas = 2; eng.racePista = 1; eng.cfg.climaCorrida = "chuva" }, (eng) => {
      const c = eng.contrarrelogio
      f.transito = Math.max(f.transito, eng.traffic.length)
      f.clima = eng.clima
      if (c.delta !== null) f.delta.push(c.delta)
      // na segunda volta que vale, o fantasma (a primeira) anda perto de você
      if (c.fantasma && c.voltas === 2 && c.voltaT > 5 && c.voltaT < 10) {
        const p = posicaoDoFantasma(c.fantasma, c.voltaT)!
        const meu = (eng.position + 0) % eng.trackLen
        f.erroZ = Math.max(f.erroZ, Math.abs(p.z - meu))
      }
      f.tempos = [...c.tempos]; f.fantasma = c.fantasma?.tempo ?? 0; f.amostras = c.fantasma?.z.length ?? 0
      f.salvo = lerFantasma(CIRCUITS[0].id, 0)?.tempo ?? 0
      f.estado = eng.state
    })
    expect(f.transito).toBe(0)
    expect(f.clima).toBe("limpo")
    expect(f.tempos).toHaveLength(2)
    expect(f.fantasma).toBeCloseTo(Math.min(...f.tempos), 5)
    expect(f.salvo).toBeCloseTo(f.fantasma, 5)
    expect(Math.abs(f.amostras * TEMPO.passo - f.fantasma)).toBeLessThan(0.3)
    // o mesmo piloto contra si mesmo: fantasma perto (menos de 15 segmentos) e delta pequeno
    expect(f.erroZ).toBeLessThan(15 * SEG_LEN)
    expect(f.delta.length).toBeGreaterThan(100)
    expect(Math.max(...f.delta.map(Math.abs))).toBeLessThan(3)
    expect(f.estado).toBe("raceresult")
    // as medalhas são alcançáveis: o piloto automático, sem nitro, leva ao menos o bronze
    const metas = temposDeMedalha(CIRCUITS[0], 0)
    if (process.env.MEDIDAS) console.log("voltas", f.tempos.map((t) => t.toFixed(2)), metas.map((m) => `${m.nome} ${m.tempo.toFixed(2)}`))
    expect(Math.min(...f.tempos)).toBeLessThan(metas[2].tempo)
    expect(Math.min(...f.tempos)).toBeGreaterThan(metas[0].tempo)
  }, 120_000)
})

describe("eliminação", () => {
  it("o grid põe quem segue na frente e os eliminados de trás para a frente", () => {
    const r = (id: string, extra: Partial<GridRow>): GridRow => ({ id, nome: id, lap: 0, d: 0, eu: false, bot: true, crashed: false, finished: false, ...extra })
    const g = ordenarGrid([r("saiu1", { fora: 1, finished: true, d: 900 }), r("vivo", { d: 10 }), r("saiu2", { fora: 2, finished: true }), r("lider", { d: 50 })])
    expect(g.map((x) => x.id)).toEqual(["lider", "vivo", "saiu2", "saiu1"])
  })

  it("um por volta sai, e quem sobra vence", async () => {
    const f = { saidas: [] as number[], posicao: 0, fora: 0 as number | undefined, vivos: 9, estado: "" }
    await jogar("eliminacao", (eng) => { eng.raceBots = 3; eng.racePista = 1; eng.cfg.nivelCorrida = 0 }, (eng) => {
      const r = eng.race
      if (r.eliminados !== f.saidas.length) f.saidas.push(r.eliminados)
      f.posicao = r.minhaPosicao(); f.fora = r.fora; f.estado = eng.state
      f.vivos = r.grid().filter((g: GridRow) => g.fora === undefined).length
    })
    expect(f.saidas).toEqual([1, 2, 3])
    expect(f.vivos).toBe(1)
    expect(f.fora).toBeUndefined()
    expect(f.posicao).toBe(1)
    expect(f.estado).toBe("raceresult")
  }, 120_000)

  it("quem fica parado é o primeiro a sair e passa a assistir", async () => {
    const f = { fora: undefined as number | undefined, assistiu: false, estado: "", posicao: 0 }
    await jogar("eliminacao", (eng) => { eng.raceBots = 3; eng.racePista = 1; eng.cfg.nivelCorrida = 1 }, (eng) => {
      const r = eng.race
      f.fora = r.fora; f.estado = eng.state; f.posicao = r.minhaPosicao()
      if (eng.espectando) f.assistiu = true
    }, 999)
    expect(f.fora).toBe(1)
    expect(f.posicao).toBe(4)
    expect(f.assistiu).toBe(true)
    expect(f.estado).toBe("raceresult")
  }, 120_000)
})

describe("sprint", () => {
  it("é um trecho longo com trânsito e uma chegada só", async () => {
    const f = { tamanho: 0, voltas: 0, transito: 0, chegada: false, tempo: 0, ramais: 9 }
    await jogar("sprint", (eng) => { eng.raceBots = 2 }, (eng, t) => {
      const r = eng.race
      f.tamanho = eng.segments.length; f.voltas = r.cfg.voltas; f.ramais = eng.ramais.length
      f.transito = Math.max(f.transito, eng.traffic.length)
      if (r.finished) { f.chegada = true; f.tempo = t; return false }
    })
    expect(f.tamanho).toBeGreaterThanOrEqual(SPRINT.segmentos)
    expect(f.voltas).toBe(1)
    expect(f.ramais).toBe(0)
    expect(f.transito).toBeGreaterThanOrEqual(SPRINT.transito - 2)
    expect(f.chegada).toBe(true)
    // ~3 km: entre 40 e 150 s para o piloto automático
    expect(f.tempo).toBeGreaterThan(40)
    expect(f.tempo).toBeLessThan(150)
  }, 120_000)
})
