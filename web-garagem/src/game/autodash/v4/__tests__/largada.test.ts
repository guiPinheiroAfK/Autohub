// Controle de largada (controle.ts + carro.ts + motor.ts, LARGADA; dono, 11/12): parado, freio
// e gás juntos seguram o giro de largada sem andar e sem engatar a ré; no turbo a pressão enche;
// soltar o freio larga, e com o TC a largada não fica pior que só pisar.
import { describe, expect, it } from "vitest"
import { ASFALTO, HZ, novoCarro, passoCarro } from "../carro"
import { CARROS } from "../carros"
import { AJUDAS_PADRAO, type Teclas, lerTeclas, novoControle } from "../controle"
import { giroDeLargada } from "../motor"

const T = (t: Partial<Teclas>): Teclas => ({ esq: false, dir: false, gas: false, freio: false, mao: false, ...t })
const dt = 1 / HZ

/** Tempo até andar 60 m saindo parado: segurando a largada `segura` s antes (0: só pisa). */
function sair(id: string, segura: number) {
  const def = CARROS.find((c) => c.id === id)!.def, c = novoCarro(def), ct = novoControle()
  for (let k = 0; k < segura / dt; k++) passoCarro(c, lerTeclas(ct, T({ gas: true, freio: true }), c, AJUDAS_PADRAO, dt), ASFALTO, dt)
  const antes = { rpm: c.cambio.rpm, x: c.x, re: c.cambio.re, pressao: c.cambio.pressao }
  let t = 0
  const x0 = c.x
  while (c.x - x0 < 60 && t < 20) { passoCarro(c, lerTeclas(ct, T({ gas: true }), c, AJUDAS_PADRAO, dt), ASFALTO, dt); t += dt }
  return { t, antes, def }
}

describe("controle de largada", () => {
  it.each(["raijin", "carcara", "hayate"])("%s: segura o giro parado, sem ré, e larga", (id) => {
    const r = sair(id, 2)
    expect(r.antes.re).toBe(false)
    expect(Math.abs(r.antes.x)).toBeLessThan(0.05)
    expect(Math.abs(r.antes.rpm - giroDeLargada(r.def.motor))).toBeLessThan(150)
    if (r.def.motor.turbo) expect(r.antes.pressao).toBeGreaterThan(0.9)
    const sem = sair(id, 0)
    expect(r.t).toBeLessThan(sem.t + 0.02)
  })
})
