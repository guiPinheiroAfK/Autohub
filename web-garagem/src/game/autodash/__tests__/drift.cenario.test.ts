// Modo drift (Fase 17): corrente, zona, batida e medalhas no engine real.
import { describe, expect, it } from "vitest"
import { SEG_LEN } from "../data"
import { MODOS } from "../modes/registro"
import { CIRCUITS, circuitById, montarCircuito, validarCircuito } from "../world/circuits"
import { DRIFTMODO, PISTA_DRIFT, bancarDrift, medalhaDrift, metasDrift, multDaCorrente, novoDrift, quebrarCadeia } from "../modes/drift"
import { runScenario } from "./harness"

/** Piloto automático que derrapa: freio de mão e volante para dentro nas curvas. */
async function derrapar(voltas: number, preparar: (eng: any) => void, passo: (eng: any, t: number) => boolean | void, derrapa = true) {
  const { update } = await import("../sim/update")
  const { modoById } = await import("../modes/registro")
  await runScenario(5, 31, () => {}, (i, eng) => {
    if (i !== 4) return
    eng.cfg.carIdx = 0; eng.modoCorrida = "drift"; eng.raceVoltas = voltas
    preparar(eng)
    modoById("drift").iniciar(eng)
    let t = 0
    for (let q = 0; q < 60 * 400; q++) {
      eng.immuneT = 10
      eng.keys.clear()
      if (eng.state === "racing") {
        t += 1 / 60
        const idx = Math.floor(eng.position / SEG_LEN)
        const aqui = eng.segments[(idx + 6) % eng.segments.length].curve
        let adiante = 0
        for (let n = 5; n < 45; n++) adiante = Math.max(adiante, Math.abs(eng.segments[(idx + n) % eng.segments.length].curve))
        const curvando = Math.abs(aqui) >= 2.2
        eng.keys.add(curvando && eng.speed > 150 ? "s" : "w")
        if (derrapa && curvando && eng.speed > 90 && Math.abs(eng.playerX) < 0.8) {
          eng.keys.add("shift")
          eng.keys.add(aqui > 0 ? "d" : "a")
        } else if (eng.playerX > -0.1) eng.keys.add("a")
        else if (eng.playerX < 0.1) eng.keys.add("d")
      }
      update(eng, 1 / 60)
      if (passo(eng, t) === false || eng.state === "raceresult") break
    }
  })
}

describe("circuito do drift", () => {
  it("é válido, sem atalho, com as três zonas dentro da volta", () => {
    const def = circuitById(PISTA_DRIFT)!
    expect(def).toBeTruthy()
    expect(validarCircuito(def)).toEqual([])
    const m = montarCircuito(def)
    expect(m.zonas).toHaveLength(3)
    for (const z of m.zonas) { expect(z.ini).toBeGreaterThan(60); expect(z.fim).toBeLessThan(m.segments.length - 60) }
    expect(def.ramais).toHaveLength(0)
    expect(CIRCUITS.indexOf(def) + 1).toBeLessThan(8) // cabe nos 3 bits da pista na seed
  })
  it("está no registro, fora das salas online", () => {
    const m = MODOS.find((x) => x.id === "drift")!
    expect(m.online).toBe(false)
    expect(m.bots).toBe(false)
  })
})

describe("placar do drift (regras puras)", () => {
  const eng = () => ({ driftModo: novoDrift(PISTA_DRIFT, 0, 1), floaters: [] as unknown[] }) as any
  it("a corrente sobe o multiplicador até ×5 e cada drift vale ganho × mult", () => {
    const e = eng()
    const ganhos = [0, 1, 2, 3, 4, 5].map(() => bancarDrift(e, 100))
    expect(ganhos.map((g) => g.mult)).toEqual([1, 2, 3, 4, 5, 5])
    expect(ganhos.map((g) => g.ganho)).toEqual([100, 200, 300, 400, 500, 500])
    expect(e.driftModo.total).toBe(2000)
    expect(multDaCorrente(e.driftModo)).toBe(5)
  })
  it("zona vale em dobro só para a parte feita dentro dela", () => {
    const e = eng()
    e.driftModo.zonaPts = 100 // 100 dos 300 pontos foram na zona
    expect(bancarDrift(e, 300).ganho).toBe(400)
    e.driftModo.cadeia = 0; e.driftModo.zonaPts = 0
    expect(bancarDrift(e, 300).ganho).toBe(300)
  })
  it("bater zera a corrente mas não o total", () => {
    const e = eng()
    bancarDrift(e, 100); bancarDrift(e, 100); bancarDrift(e, 100)
    const total = e.driftModo.total
    quebrarCadeia(e)
    expect(e.driftModo.cadeia).toBe(0)
    expect(e.driftModo.quebras).toBe(1)
    expect(e.driftModo.total).toBe(total)
    expect(bancarDrift(e, 100).mult).toBe(1)
  })
  it("medalhas escalam com as voltas", () => {
    const [ouro, , bronze] = metasDrift(2)
    expect(medalhaDrift(ouro.pontos, 2)).toBe("OURO")
    expect(medalhaDrift(bronze.pontos, 2)).toBe("BRONZE")
    expect(medalhaDrift(bronze.pontos - 1, 2)).toBeNull()
    expect(ouro.pontos).toBe(DRIFTMODO.medalhas[0][1] * 2)
  })
})

describe("drift no engine real", () => {
  it("derrapando as curvas soma pontos, pinta zona e fecha a prova sem trânsito", async () => {
    const f = { total: 0, melhor: 0, mult: 0, transito: 0, estado: "", clima: "", zona: false, voltas: 0, anterior: -1, recorde: false }
    await derrapar(1, () => {}, (eng) => {
      const d = eng.driftModo
      f.total = d.total; f.melhor = d.melhor; f.mult = Math.max(f.mult, d.multMaximo)
      f.transito = Math.max(f.transito, eng.traffic.length)
      f.estado = eng.state; f.clima = eng.clima; f.zona = f.zona || d.naZona
      f.recorde = d.recorde
    })
    if (process.env.MEDIDAS) console.log("drift 1 volta:", f)
    expect(f.transito).toBe(0)
    expect(f.clima).toBe("limpo")
    expect(f.estado).toBe("raceresult")
    expect(f.zona).toBe(true)
    // o piloto automático leva o bronze, mas não a prata (medalha exige habilidade)
    expect(medalhaDrift(f.total, 1)).toBe("BRONZE")
    expect(f.mult).toBeGreaterThanOrEqual(2)
    expect(f.recorde).toBe(true)
  }, 120_000)

  it("sem derrapar quase não pontua", async () => {
    const f = { total: 0, volta: 0 }
    await derrapar(1, () => {}, (eng, t) => { f.total = eng.driftModo.total; f.volta = t }, false)
    if (process.env.MEDIDAS) console.log("volta limpa sem derrapar:", f.volta.toFixed(2))
    expect(f.total).toBe(0)
  }, 120_000)
})
