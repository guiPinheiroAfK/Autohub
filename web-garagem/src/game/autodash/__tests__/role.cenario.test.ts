// Modo rolê (Fase 19): cruzeiro sem fim e câmera livre do modo foto.
import { describe, expect, it } from "vitest"
import { MODOS } from "../modes/registro"
import { ROLE, deslocamentoDoCarro, novaFoto } from "../modes/role"
import { regraSolo } from "../race/types"
import { runScenario } from "./harness"

describe("rolê", () => {
  it("está no registro, local, com pista escolhida e sem rivais", () => {
    const m = MODOS.find((x) => x.id === "role")!
    expect(m.online).toBe(false); expect(m.bots).toBe(false); expect(m.pista).toBe(true)
    expect(regraSolo("role")).toBe(true)
  })
  it("o deslocamento do carro é o contrário da câmera", () => {
    const f = { ...novaFoto(), x: 1000, h: 500 }
    const d = deslocamentoDoCarro(f)
    expect(d.dx).toBeLessThan(0); expect(d.dy).toBeGreaterThan(0)
    expect(deslocamentoDoCarro(novaFoto())).toEqual({ dx: -0, dy: 0 })
  })

  it("anda sem trânsito nem fim, e o modo foto congela o jogo e move só a câmera", async () => {
    const { update } = await import("../sim/update")
    const { modoById } = await import("../modes/registro")
    const { abrirFoto, fecharFoto } = await import("../modes/role")
    const f = { trans: 0, estado: "", clima: "", pos0: 0, pos1: 0, x: 0, h: 0, depois: "", ate: 0, voltou: false }
    await runScenario(5, 31, () => {}, (i, eng) => {
      if (i !== 4) return
      eng.cfg.carIdx = 0; eng.modoCorrida = "role"; eng.racePista = 1
      modoById("role").iniciar(eng)
      for (let q = 0; q < 60 * 30; q++) {
        eng.immuneT = 10; eng.keys.clear()
        if (eng.state === "racing") eng.keys.add("w")
        update(eng, 1 / 60)
        f.trans = Math.max(f.trans, eng.traffic.length)
        if (eng.state === "racing" && eng.speed > 80 && !f.pos0 && q > 60 * 12) {
          abrirFoto(eng)
          f.estado = eng.state; f.pos0 = eng.position
          eng.keys.add("d"); eng.keys.add("w")
          for (let n = 0; n < 60; n++) update(eng, 1 / 60)
          f.pos1 = eng.position; f.x = eng.foto!.x; f.h = eng.foto!.h
          eng.keys.clear()
          fecharFoto(eng)
          f.depois = eng.state; f.voltou = eng.foto === null
        }
      }
      f.clima = eng.clima; f.ate = eng.race!.lap
    })
    expect(f.trans).toBe(0)
    expect(f.clima).toBe("limpo")
    expect(f.estado).toBe("paused")
    expect(f.pos1).toBe(f.pos0) // congelado
    expect(f.x).toBeCloseTo(ROLE.vel * 1, 0)
    expect(f.h).toBeGreaterThan(0)
    expect(f.depois).toBe("racing")
    expect(f.voltou).toBe(true)
  }, 120_000)
})
