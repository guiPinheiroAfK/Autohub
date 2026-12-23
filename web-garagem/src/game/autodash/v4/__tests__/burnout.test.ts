// Burnout da arrancada (dono, 23/12): freio e gás juntos antes do estágio travam a frente e giram
// a traseira; a roda girando esquenta o pneu, e o pneu quente larga melhor que o frio.
import { describe, expect, it } from "vitest"
import { ASFALTO, type Comando, HZ, novoCarro, passoCarro, velocidade } from "../carro"
import { CARROS, CARRO_PADRAO } from "../carros"
import { BURNOUT, burnoutNaArrancada, esquentarPneu, novaArrancada, preparado } from "../arrancada"
import { AJUDAS_PADRAO, lerTeclas, novoControle, temBurnout } from "../controle"

const dt = 1 / HZ
const TRAVA: Comando = { volante: 0, gas: 1, freio: 1, mao: false, tc: false, travaLinha: true }
const SOLTA: Comando = { volante: 0, gas: 1, freio: 0, mao: false, tc: false }

/** Larga do parado com o pneu `quente` (0..1) e devolve o tempo até 60 m. */
function ate60(def = preparado(CARRO_PADRAO.def), quente = 0) {
  const c = novoCarro(def, 0, 0, 0)
  c.quente = quente * BURNOUT.tira
  let t = 0
  while (c.x < 60 && t < 20) { passoCarro(c, SOLTA, ASFALTO, dt); t += dt }
  return t
}

describe("burnout", () => {
  it("a trava de linha gira a traseira sem o carro sair do lugar", () => {
    for (const d of CARROS.filter((x) => temBurnout(x.def))) {
      const c = novoCarro(preparado(d.def), 0, 0, 0)
      for (let k = 0; k < 2 * HZ; k++) passoCarro(c, TRAVA, ASFALTO, dt)
      expect(c.patinouR, d.nome).toBe(true)
      expect((c.vRoda ?? 0) - c.vx, d.nome).toBeGreaterThan(BURNOUT.patina)
      expect(Math.abs(c.x), d.nome).toBeLessThan(1.5)
    }
  })

  it("a roda girando esquenta o pneu, e parado ele esfria devagar", () => {
    const c = novoCarro(preparado(CARRO_PADRAO.def), 0, 0, 0)
    let calor = 0
    for (let k = 0; k < 3 * HZ; k++) { passoCarro(c, TRAVA, ASFALTO, dt); calor = esquentarPneu(c, dt) }
    expect(calor).toBeGreaterThan(0.95)
    for (let k = 0; k < 5 * HZ; k++) { passoCarro(c, { ...SOLTA, gas: 0, freio: 1 }, ASFALTO, dt); calor = esquentarPneu(c, dt) }
    expect(calor).toBeGreaterThan(0.8)
  })

  it("o pneu quente larga melhor que o frio, e sem burnout nada muda", () => {
    const frio = ate60(), quente = ate60(undefined, 1)
    expect(quente).toBeLessThan(frio - 0.03)
    // o pneu frio de sempre: `quente` 0 e sem o campo dão o mesmo tempo
    const c = novoCarro(preparado(CARRO_PADRAO.def), 0, 0, 0)
    let t = 0
    while (c.x < 60 && t < 20) { passoCarro(c, SOLTA, ASFALTO, dt); t += dt }
    expect(t).toBe(frio)
    expect(velocidade(c)).toBeGreaterThan(0)
  })

  it("antes do estágio o freio e o gás juntos são o burnout; no estágio, o controle de largada", () => {
    const a = novaArrancada(0.5, 0.5, 0.5, true)
    expect(burnoutNaArrancada(a)).toBe(true)
    const ct = novoControle(), c = novoCarro(preparado(CARRO_PADRAO.def), 0, 0, 0)
    ct.linha = true
    let cmd = lerTeclas(ct, { esq: false, dir: false, gas: true, freio: true, mao: false }, c, AJUDAS_PADRAO, 1)
    expect(cmd.travaLinha).toBe(true)
    expect(cmd.lancar).toBe(false)
    a.estagio!.stage = true
    expect(burnoutNaArrancada(a)).toBe(false)
    ct.linha = false
    cmd = lerTeclas(ct, { esq: false, dir: false, gas: true, freio: true, mao: false }, c, AJUDAS_PADRAO, 1)
    expect(cmd.travaLinha).toBeFalsy()
    expect(cmd.lancar).toBe(true)
  })

  it("4×4 e tração na frente não fazem burnout", () => {
    const outros = CARROS.filter((x) => !temBurnout(x.def))
    expect(outros.length).toBeGreaterThan(0)
    const ct = novoControle(), c = novoCarro(preparado(outros[0].def), 0, 0, 0)
    ct.linha = true
    expect(lerTeclas(ct, { esq: false, dir: false, gas: true, freio: true, mao: false }, c, AJUDAS_PADRAO, 1).travaLinha).toBeFalsy()
  })

  it("no automático, o burnout não engata a ré (soltar o gás antes do freio, ou o freio antes do gás)", () => {
    const c = novoCarro(preparado(CARRO_PADRAO.def), 0, 0, 0), ct = novoControle()
    ct.linha = true
    const passo = (gas: boolean, freio: boolean, s: number) => {
      for (let k = 0; k < s * HZ; k++) passoCarro(c, lerTeclas(ct, { esq: false, dir: false, gas, freio, mao: false }, c, AJUDAS_PADRAO, dt), ASFALTO, dt)
    }
    passo(false, true, 0.3) // o S um instante antes do W
    passo(true, true, 2)    // o burnout
    passo(false, true, 2)   // solta o W e segura o S
    expect(c.cambio.re).toBe(false)
    passo(false, false, 0.5)
    passo(false, true, 1)   // soltou o freio: segurar de novo engata a ré (passou do estágio)
    expect(c.cambio.re).toBe(true)
  })
})
