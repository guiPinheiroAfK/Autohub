// Vento: o ar relativo muda a reta, o de través empurra, e sem vento nada muda.
import { describe, expect, it } from "vitest"
import { type Ar, ASFALTO, CARRO_TESTE, type Comando, HZ, novoCarro, passoCarro } from "../carro"
import { novoMundo, passoMundo } from "../mundo"
import { PISTA_TESTE, montarPista } from "../pista"
import { VENTO_PADRAO, ventoEm } from "../vento"
import { comandar, linhaDeCorrida, perfil } from "./pilotos"

const reto: Comando = { volante: 0, angulo: 0, gas: 1, freio: 0, mao: false }

function acelerar(vento: Ar | null, s = 30) {
  const c = novoCarro(CARRO_TESTE)
  for (let i = 0; i < s * HZ; i++) passoCarro(c, reto, ASFALTO, 1 / HZ, vento)
  return c
}

describe("vento", () => {
  it("sem vento e com ar parado dão o mesmo carro", () => {
    const a = acelerar(null, 10), b = acelerar({ x: 0, y: 0 }, 10)
    expect(b.vx).toBe(a.vx)
    expect(b.x).toBe(a.x)
  })

  it("vento contra tira velocidade de reta, a favor dá", () => {
    const parado = acelerar(null).vx, contra = acelerar({ x: -8, y: 0 }).vx, favor = acelerar({ x: 8, y: 0 }).vx
    expect(contra).toBeLessThan(parado - 1)
    expect(favor).toBeGreaterThan(parado + 1)
  })

  it("vento de través empurra o carro e vira o nariz a favor do vento", () => {
    const c = novoCarro(CARRO_TESTE); c.vx = 100 / 3.6
    const solto: Comando = { volante: 0, angulo: 0, gas: 0.35, freio: 0, mao: false }
    for (let i = 0; i < 3 * HZ; i++) passoCarro(c, solto, ASFALTO, 1 / HZ, { x: 0, y: 10 }) // ar indo para +y (esquerda)
    expect(c.y).toBeGreaterThan(0.05)
    expect(c.psi).toBeGreaterThan(0)
    // mas é um empurrão, não uma parede: menos de meio metro em 3 s
    expect(c.y).toBeLessThan(0.5)
  })

  it("as rajadas ficam entre zero e média + rajada, e se repetem no mesmo instante", () => {
    let max = 0, min = Infinity
    for (let t = 0; t < 600; t += 0.1) {
      const a = ventoEm(VENTO_PADRAO, t), f = Math.hypot(a.x, a.y)
      max = Math.max(max, f); min = Math.min(min, f)
    }
    expect(max).toBeLessThanOrEqual(VENTO_PADRAO.media + VENTO_PADRAO.rajada + 1e-9)
    expect(min).toBeGreaterThanOrEqual(0)
    expect(max - min).toBeGreaterThan(VENTO_PADRAO.rajada) // varia de verdade
    expect(ventoEm(VENTO_PADRAO, 42.5)).toEqual(ventoEm(VENTO_PADRAO, 42.5))
  })

  it("com o vento do jogo, a linha de corrida (88% da aderência) fecha voltas limpas", () => {
    const p = montarPista(PISTA_TESTE), t = linhaDeCorrida(p), v = perfil(t, CARRO_TESTE, { fator: 0.88 })
    const w = novoMundo(p, CARRO_TESTE); w.vento = VENTO_PADRAO
    const pil = { trajeto: t, alvo: (_: unknown, i: number) => v[i] }
    let linhas = 0, voltas = 0, invalidas = 0
    for (let q = 0; q < 400 * HZ && voltas < 4; q++) {
      const antes = w.voltaIni
      passoMundo(w, comandar(w, pil))
      if (w.voltaIni !== antes && ++linhas >= 2) { voltas++; if (!w.ultimaValida) invalidas++ }
    }
    expect(voltas).toBe(4)
    expect(invalidas).toBe(0)
  })
})
