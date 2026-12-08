// Embreagem (motor.ts, EMBREAGEM): apertada, o motor gira solto e nada chega à roda; solta com
// o giro alto, o giro que cai vira um tranco na roda (clutch kick) que quebra a traseira no
// acerto de drift. No Manual com embreagem, E/Q só trocam com ela apertada.
import { describe, expect, it } from "vitest"
import { ASFALTO, CARRO_TESTE, type Comando, HZ, novoCarro, passoCarro } from "../carro"
import { CARRO_PADRAO } from "../carros"
import { defDrift } from "../drift"
import { EMBREAGEM, novoCambio, passoMotor } from "../motor"

const dt = 1 / HZ
const m = CARRO_TESTE.motor

describe("embreagem", () => {
  it("apertada: o gás sobe o giro até o corte e nada chega à roda", () => {
    const cb = novoCambio(false, m.rpmLenta)
    let f = 0
    for (let i = 0; i < 1 * HZ; i++) f += Math.abs(passoMotor(m, cb, 0, 1, dt, false, true))
    expect(f).toBe(0)
    expect(cb.rpm).toBeGreaterThan(m.rpmCorte - 400)
    expect(cb.embreagem).toBe(true)
  })

  it("solta com giro alto: o primeiro instante empurra bem mais que o gás sozinho (clutch kick)", () => {
    const v = 40 / 3.6
    const normal = novoCambio(true, m.rpmLenta); normal.marcha = 2
    for (let i = 0; i < HZ; i++) passoMotor(m, normal, v, 1, dt)
    const fGas = passoMotor(m, normal, v, 1, dt)
    const kick = novoCambio(true, m.rpmLenta); kick.marcha = 2
    for (let i = 0; i < HZ / 2; i++) passoMotor(m, kick, v, 1, dt, false, true)
    const fKick = passoMotor(m, kick, v, 1, dt)
    expect(fKick).toBeGreaterThan(2 * fGas)
    // e passa: depois da janela, de volta ao normal
    for (let i = 0; i < EMBREAGEM.janela * HZ + 2; i++) passoMotor(m, kick, v, 1, dt)
    expect(kick.kick).toBe(0)
    for (let i = 0; i < HZ / 2; i++) passoMotor(m, kick, v, 1, dt)
    expect(Math.abs(passoMotor(m, kick, v, 1, dt) / fGas - 1)).toBeLessThan(0.02)
  })

  it("no acerto de drift, o clutch kick numa curva a 60 km/h põe o carro bem mais de lado que só o gás", () => {
    const ang = (kick: boolean) => {
      const c = novoCarro(defDrift(CARRO_PADRAO.def, "media")); c.vx = 60 / 3.6; c.cambio.marcha = 2; c.cambio.manual = true
      let max = 0
      for (let i = 0; i < 2.5 * HZ; i++) {
        const cmd: Comando = { volante: 0.35, gas: 1, freio: 0, mao: false, tc: false, embreagem: kick && i < 0.5 * HZ }
        passoCarro(c, cmd, ASFALTO, dt)
        max = Math.max(max, Math.abs(Math.atan2(c.vy, Math.abs(c.vx))))
      }
      return max
    }
    const so = ang(false), comKick = ang(true)
    expect(comKick).toBeGreaterThan(so + 0.35) // ~34° → ~72°
  })

  it("Manual com embreagem: E/Q sem a embreagem não troca (e avisa); com ela, troca na hora", () => {
    const c = novoCarro(CARRO_TESTE)
    c.cambio.manual = true; c.cambio.comEmbreagem = true
    c.vx = 50 / 3.6
    const gas: Comando = { volante: 0, angulo: 0, gas: 1, freio: 0, mao: false }
    for (let i = 0; i < HZ / 2; i++) passoCarro(c, gas, ASFALTO, dt)
    c.cambio.pedido = 1
    passoCarro(c, gas, ASFALTO, dt)
    expect(c.cambio.marcha).toBe(1); expect(c.cambio.semEmbreagem).toBeGreaterThan(0)
    c.cambio.pedido = 1
    passoCarro(c, { ...gas, embreagem: true }, ASFALTO, dt)
    expect(c.cambio.marcha).toBe(2); expect(c.cambio.trocando).toBe(0)
  })

  it("no grid, preso no freio: com a embreagem o gás sobe o giro, e soltar na verde larga no tranco", () => {
    const larga = (kick: boolean) => {
      const c = novoCarro(defDrift(CARRO_PADRAO.def, "media"))
      for (let i = 0; i < HZ; i++) passoCarro(c, { volante: 0, angulo: 0, gas: 1, freio: 1, mao: false, tc: false, embreagem: kick }, ASFALTO, dt)
      const rpm = c.cambio.rpm
      for (let i = 0; i < HZ / 2; i++) passoCarro(c, { volante: 0, angulo: 0, gas: 1, freio: 0, mao: false, tc: false }, ASFALTO, dt)
      return { rpm, v: c.vx, patinou: c.patinouR }
    }
    const preso = larga(false), comKick = larga(true)
    expect(preso.rpm).toBeLessThan(CARRO_PADRAO.def.motor.rpmLenta + 100)
    expect(comKick.rpm).toBeGreaterThan(CARRO_PADRAO.def.motor.rpmCorte - 600)
    expect(comKick.v).toBeGreaterThan(0)
  })

  it("no sequencial e no automático a troca segue sem embreagem", () => {
    const c = novoCarro(CARRO_TESTE)
    c.cambio.manual = true; c.vx = 50 / 3.6
    c.cambio.pedido = 1
    passoCarro(c, { volante: 0, angulo: 0, gas: 1, freio: 0, mao: false }, ASFALTO, dt)
    expect(c.cambio.marcha).toBe(2)
  })
})
