// Diferencial (carro.ts, CarroDef.diferencial; 11/12): o aberto leva ao eixo só o que a roda de
// dentro aguenta. De reta é igual ao autoblocante; acelerando forte numa curva, empurra menos.
// O acerto de drift fecha o diferencial.
import { describe, expect, it } from "vitest"
import { ASFALTO, type CarroDef, HZ, novoCarro, passoCarro } from "../carro"
import { FAISCA } from "../carros"
import { defDrift } from "../drift"

/** Aceleração para a frente (m/s²) num passo, a 60 km/h, com `ay` de curva e o pé no fundo. */
function empurra(def: CarroDef, ay: number, marcha = 2) {
  const c = novoCarro(def)
  c.vx = 60 / 3.6; c.ay = ay; c.cambio.marcha = marcha; c.cambio.rpm = 5000
  passoCarro(c, { volante: 0, gas: 1, freio: 0, mao: false, tc: false }, ASFALTO, 1 / HZ)
  return c.ax
}

describe("diferencial", () => {
  const bloqueado: CarroDef = { ...FAISCA, diferencial: "autoblocante" }
  it("o FAÍSCA vem com o aberto; o acerto de drift o fecha", () => {
    expect(FAISCA.diferencial).toBe("aberto")
    expect(defDrift(FAISCA, "media").diferencial).toBe("autoblocante")
  })
  it("de reta, aberto e autoblocante empurram igual", () => {
    // (em 3ª: desde a força extra da Rua, a 2ª a 60 km/h já patina, e aí o diferencial conta)
    expect(empurra(FAISCA, 0, 3)).toBeCloseTo(empurra(bloqueado, 0, 3), 6)
  })
  it("numa curva forte o aberto empurra menos", () => {
    expect(empurra(FAISCA, 12)).toBeLessThan(empurra(bloqueado, 12) * 0.8)
  })
})
