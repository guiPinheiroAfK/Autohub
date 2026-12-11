// Turbo com atraso (motor.ts, passoTurbo; dono, 11/12): a pressão sobe atrasada depois de
// pisar (mais devagar com o giro baixo, nada abaixo de `entra`), cai rápido sem gás, a válvula
// alivia quando o pé sai com pressão alta, e o aspirado não tem nada disso.
import { describe, expect, it } from "vitest"
import { CARROS } from "../carros"
import { type MotorDef, TURBO_RUA, novoCambio, passoTurbo } from "../motor"

const def = (id: string) => CARROS.find((c) => c.id === id)!.def
const dt = 1 / 240

function encher(m: MotorDef, rpm: number, s: number) {
  const cb = novoCambio(false, m.rpmLenta)
  cb.rpm = rpm; cb.pressao = 0
  let mult = 0
  for (let k = 0; k < s / dt; k++) mult = passoTurbo(m, cb, 1, dt)
  return { cb, mult }
}

describe("turbo", () => {
  it("os carros turbo têm turbo; os aspirados não", () => {
    for (const id of ["raijin", "hayate", "taifu", "oni", "estrela"]) expect(def(id).motor.turbo).toBeDefined()
    for (const id of ["carcara", "zenite", "kitsune", "tropeiro", "faisca"]) expect(def(id).motor.turbo).toBeUndefined()
  })

  it("pisou: a pressão leva o atraso para encher, e com giro alto enche mais rápido", () => {
    const m = def("raijin").motor
    const alto = encher(m, 6000, TURBO_RUA.atraso / 2), cheio = encher(m, 6000, TURBO_RUA.atraso + 0.05)
    expect(alto.cb.pressao).toBeGreaterThan(0.4); expect(alto.cb.pressao).toBeLessThan(0.6)
    expect(cheio.cb.pressao).toBe(1); expect(cheio.mult).toBe(1)
    const medio = encher(m, TURBO_RUA.entra + 750, TURBO_RUA.atraso / 2)
    expect(medio.cb.pressao).toBeLessThan(alto.cb.pressao)
    // abaixo de `entra` não enche: o motor entrega só o mínimo
    const baixo = encher(m, TURBO_RUA.entra - 200, 3)
    expect(baixo.cb.pressao).toBe(0); expect(baixo.mult).toBeCloseTo(TURBO_RUA.minimo)
  })

  it("tirou o pé com pressão: a válvula alivia uma vez e a pressão cai rápido", () => {
    const m = def("taifu").motor, { cb } = encher(m, 6000, 1)
    passoTurbo(m, cb, 0, dt)
    expect(cb.alivios).toBe(1)
    for (let k = 0; k < 0.3 / dt; k++) passoTurbo(m, cb, 0, dt)
    expect(cb.alivios).toBe(1)
    expect(cb.pressao).toBe(0)
  })

  it("aspirado: sempre o torque inteiro", () => {
    const m = def("carcara").motor, cb = novoCambio(false, m.rpmLenta)
    expect(passoTurbo(m, cb, 0, dt)).toBe(1); expect(passoTurbo(m, cb, 1, dt)).toBe(1)
  })
})
