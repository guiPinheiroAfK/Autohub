// Playtest 01/12: "diferenças de altura" e cenário mais completo nos circuitos.
import { describe, expect, it } from "vitest"
import { SEG_LEN } from "../data"
import { CIRCUITS, montarCircuito, RELEVO } from "../world/circuits"
import { RELEVO_PISTA } from "../world/track"
import { runScenario } from "./harness"

const amplitude = (def: (typeof CIRCUITS)[number]) => {
  const ys = montarCircuito(def).segments.map((s) => s.y1)
  return Math.max(...ys) - Math.min(...ys)
}

describe("relevo dos circuitos", () => {
  it("todos sobem e descem bem mais do que antes, e o Pico do Dragão é a montanha", () => {
    const sem = (def: (typeof CIRCUITS)[number]) => amplitude({ ...def, relevo: 1 })
    // (a Serpente Neon, do drift, e a Estrada do Vale, do rally, têm o relevo suave de propósito)
    for (const def of CIRCUITS.filter((c) => c.id !== "pico-do-dragao" && c.id !== "serpente-neon" && c.id !== "estrada-do-vale")) expect(amplitude(def) / sem(def), def.id).toBeCloseTo(RELEVO, 1)
    const pico = CIRCUITS.find((c) => c.id === "pico-do-dragao")!
    expect(amplitude(pico)).toBeGreaterThan(8000)
    expect(amplitude(pico)).toBeGreaterThan(2 * Math.max(...CIRCUITS.filter((c) => c !== pico).map(amplitude)) / 1.5)
  })

  it("os morros da pista aleatória: mais altos na corrida que no solo", () => {
    expect(RELEVO_PISTA.corrida).toBeGreaterThan(RELEVO_PISTA.solo)
    expect(RELEVO_PISTA.solo).toBeGreaterThan(1)
  })
})

describe("Pico do Dragão no engine real", () => {
  it("o túnel e a ponte são fixos, a volta passa por eles e não acaba em batida", async () => {
    const { update } = await import("../sim/update")
    const { correrComBots } = await import("../modes/race")
    const f = { zonas: 0, zonasFixas: 0, noTunel: 0, naBordaTunel: 0, depois: 0, final: "", sinalNoTunel: 0, paredao: 0 }
    await runScenario(5, 51, () => {}, (i, eng) => {
      if (i !== 4) return
      eng.cfg.carIdx = 0; eng.cfg.nivelCorrida = 0
      eng.raceVoltas = 2; eng.raceBots = 1; eng.racePista = CIRCUITS.findIndex((c) => c.id === "pico-do-dragao") + 1
      correrComBots(eng)
      const tunel = () => eng.zones.find((z: any) => z.type === "tunnel")
      f.zonas = eng.zones.length; f.zonasFixas = eng.zones.filter((z: any) => z.fixo).length
      const t0 = tunel()
      for (let q = 0; q < 60 * 160 && eng.state !== "raceresult"; q++) {
        eng.immuneT = 10
        eng.keys.clear()
        if (eng.state === "racing" && !eng.raceFinished) {
          const idx = Math.floor(eng.position / SEG_LEN)
          let curva = 0
          for (let n = 5; n < 45; n++) curva = Math.max(curva, Math.abs(eng.segments[(idx + n) % eng.segments.length].curve))
          eng.keys.add(curva >= 4.5 && eng.speed > 150 ? "s" : "w")
          if (eng.playerX > 0.1) eng.keys.add("a"); else if (eng.playerX < -0.1) eng.keys.add("d")
          if (eng.dentroTunel) { f.noTunel++; if (Math.abs(eng.playerX) > 0.99) f.naBordaTunel++ }
        }
        update(eng, 1 / 60)
        if (eng.race.lap >= 1 && eng.dentroTunel) f.depois++ // de novo na segunda volta
        if (eng.state === "gameover") break
      }
      f.final = eng.state
      f.zonas = Math.min(f.zonas, eng.zones.length)
      f.sinalNoTunel = eng.segments.slice(Math.floor(t0.z / SEG_LEN), Math.floor(t0.end / SEG_LEN)).filter((s: any) => s.sign).length
      f.paredao = eng.cenario.filter((c: any) => c.tipo === "serraMeio").length
    })
    expect(f.zonasFixas).toBe(2)
    expect(f.zonas).toBe(2) // nenhuma foi podada
    expect(f.noTunel).toBeGreaterThan(100)
    expect(f.depois).toBeGreaterThan(100)
    expect(f.sinalNoTunel).toBe(0)
    expect(f.paredao).toBeGreaterThan(0)
    expect(f.final).not.toBe("gameover")
  }, 120_000)
})
