// Playtest 01/12: "do nada eu passo todo mundo mas tô em última posição". O placar
// tem de dizer o mesmo que a pista: quem está fisicamente à frente aparece à frente.
import { describe, expect, it } from "vitest"
import { CAM_DEPTH, CAM_HEIGHT, SEG_LEN } from "../data"
import { runScenario } from "./harness"

const PLAYER_Z = CAM_HEIGHT * CAM_DEPTH

async function correr(pista: number, voltas: number) {
  const { update } = await import("../sim/update")
  const { correrComBots } = await import("../modes/race")
  const f = { erros: 0, quadros: 0, pior: 0, saidaDosBots: -1, chegada: 0, ordemFinal: true, voltasVistas: 0 }
  await runScenario(5, 41, () => {}, (i, eng) => {
    if (i !== 4) return
    eng.cfg.carIdx = 0; eng.cfg.nivelCorrida = 1
    eng.raceVoltas = voltas; eng.raceBots = 3; eng.racePista = pista
    correrComBots(eng)
    // distância física percorrida por cada um, desamarrada do placar
    let meu = 0, antes = 0, verde = -1
    const fisico = new Map<string, { z: number; total: number }>()
    for (let q = 0; q < 60 * 200 && eng.state !== "raceresult"; q++) {
      eng.immuneT = 10
      eng.keys.clear()
      if (eng.state === "racing" && !eng.raceFinished) {
        const idx = Math.floor(eng.position / SEG_LEN)
        let curva = 0
        for (let n = 5; n < 45; n++) curva = Math.max(curva, Math.abs(eng.segments[(idx + n) % eng.segments.length].curve))
        eng.keys.add(curva >= 5 && eng.speed > 190 ? "s" : "w")
        if (eng.playerX > 0.1) eng.keys.add("a"); else if (eng.playerX < -0.1) eng.keys.add("d")
      }
      update(eng, 1 / 60)
      if (eng.raceFinished) break
      if (eng.state !== "racing") continue
      if (verde < 0) verde = q // primeiro quadro correndo
      const len = eng.trackLen
      meu += ((eng.position - antes) % len + len) % len
      antes = eng.position
      for (const r of eng.race.rivais) {
        const a = fisico.get(r.id) ?? { z: r.z, total: ((r.z - PLAYER_Z) % len + len * 1.5) % len - len / 2 }
        let d = r.z - a.z
        if (d < -len / 2) d += len
        a.total += Math.max(0, d); a.z = r.z
        fisico.set(r.id, a)
        if (f.saidaDosBots < 0 && r.v > 1) f.saidaDosBots = (q - verde) / 60
      }
      const grid = eng.race.grid()
      const eu = grid.findIndex((g: any) => g.eu)
      for (const r of eng.race.rivais) {
        if (r.finished) continue
        const diff = fisico.get(r.id)!.total - meu // > 0: o rival está à frente na pista
        if (Math.abs(diff) < 600) continue // lado a lado: tanto faz
        f.quadros++
        const noPlacarNaFrente = grid.findIndex((g: any) => g.id === r.id) < eu
        if (noPlacarNaFrente !== diff > 0) { f.erros++; f.pior = Math.max(f.pior, Math.abs(diff)) }
      }
      f.voltasVistas = Math.max(f.voltasVistas, eng.race.lap)
    }
  })
  return f
}

describe("placar da corrida", () => {
  for (const [pista, voltas] of [[1, 2], [2, 1]] as const) {
    it(`pista ${pista}: o placar concorda com quem está à frente na pista, e os bots largam no verde`, async () => {
      const f = await correr(pista, voltas)
      expect(f.quadros).toBeGreaterThan(300)
      expect(f.erros, `pior erro ${Math.round(f.pior)} u em ${f.quadros} quadros`).toBe(0)
      expect(f.saidaDosBots).toBeGreaterThanOrEqual(0)
      expect(f.saidaDosBots).toBeLessThan(0.2)
    }, 120_000)
  }
})
