// O canto do pneu se ouve (dono, 26/12, na segunda gravação do filme: "não tem som de pneu mesmo"):
// a voz nova (som-pneus.ts) medida contra a antiga, com os mesmos filtros do Web Audio (o passa-banda
// do BiquadFilterNode é o do livro de receitas do RBJ, de pico 0 dB) sobre ruído branco, e a escolha
// de quem canta entre os carros de fora.
import { describe, expect, it } from "vitest"
import { MIXAGEM } from "../som"
import { VOZES, VOZ_DO_PNEU, vozesDeFora } from "../som-pneus"

const SR = 48000

/** O passa-banda do Web Audio (RBJ, pico 0 dB) sobre `x`. */
function passaBanda(x: Float64Array, f: number, q: number): Float64Array {
  const w = 2 * Math.PI * f / SR, a = Math.sin(w) / (2 * q), a0 = 1 + a
  const b0 = a / a0, b2 = -a / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - a) / a0
  const y = new Float64Array(x.length)
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i] + b2 * x2 - a1 * y1 - a2 * y2
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v
  }
  return y
}
const db = (x: Float64Array) => { let s = 0; for (const v of x) s += v * v; return 10 * Math.log10(s / x.length) }

describe("o canto do pneu", () => {
  // o mesmo ruído do som.ts (uniforme em -1..1), 2 s, com semente
  let k = 7
  const ruido = Float64Array.from({ length: 2 * SR }, () => ((k = (k * 16807) % 2147483647) / 2147483647) * 2 - 1)

  it("a voz nova canta uns 6–10 dB acima da antiga, no mesmo carro de lado (dono, 26/12: a de +10 dB ficou \"MUITO alta\")", () => {
    // a antiga: 1100 Hz Q 9 + 2300 Hz Q 7, a 0,3 da mixagem
    const a1 = passaBanda(ruido, 1100, 9), a2 = passaBanda(ruido, 2300, 7)
    const antiga = Float64Array.from(a1, (v, i) => 0.3 * (v + a2[i]))
    // a nova: as duas bandas largas e o fio de tom (triângulo, sem o vibrato: não muda a energia)
    const V = VOZ_DO_PNEU, f = V.base + Math.min(V.sobeAte, 10 * V.sobe)
    const b1 = passaBanda(ruido, f, V.q[0]), b2 = passaBanda(ruido, f * V.harmonico, V.q[1])
    const tri = (i: number) => { const p = (i * f / SR) % 1; return 4 * Math.abs(p - 0.5) - 1 }
    // e o trêmulo em média (1 - fundo/2)
    const nova = Float64Array.from(b1, (v, i) => MIXAGEM.pneu * (1 - V.tremulo.fundo / 2) * (v + V.segunda * b2[i] + V.tom.ganho * tri(i)))
    const ganho = db(nova) - db(antiga)
    console.log(`pneu de lado: antiga ${db(antiga).toFixed(1)} dBFS, nova ${db(nova).toFixed(1)} dBFS (+${ganho.toFixed(1)} dB; no filme, × o realce)`)
    expect(ganho).toBeGreaterThan(6)
    expect(ganho).toBeLessThan(10)
    // e não estoura (o limitador da saída fica de folga)
    expect(db(nova)).toBeLessThan(-12)
  })

  it("os outros carros: cai com a distância, do lado deles, e no máximo VOZES cantam", () => {
    const perto = vozesDeFora([{ canta: 1, desliza: 8, dist: 5, lado: -1 }], 1)[0]
    const longe = vozesDeFora([{ canta: 1, desliza: 8, dist: 40, lado: 1 }], 1)[0]
    expect(perto.nivel).toBeCloseTo(1, 6)
    expect(longe.nivel).toBeCloseTo(0.25, 6) // 10 m / 40 m
    expect(longe.agudos).toBeLessThan(perto.agudos)
    expect(perto.lado).toBe(-1)
    // a ordem da lista é a das vozes (a voz de um carro não pula para outro)
    const tres = vozesDeFora([0, 1, 2].map((q) => ({ canta: 1, desliza: 0, dist: 10 + q * 10, lado: 0 })), 1)
    expect(tres.map((v) => v.nivel)).toEqual([1, 0.5, 10 / 30])
    // mais carros que vozes: só os mais altos cantam
    const muitos = vozesDeFora([60, 5, 30, 8, 12].map((d) => ({ canta: 1, desliza: 0, dist: d, lado: 0 })), 1)
    expect(muitos).toHaveLength(VOZES)
    expect(muitos.filter((v) => v.nivel > 0)).toHaveLength(VOZES)
    expect(Math.min(...muitos.map((v) => v.nivel))).toBeCloseTo(10 / 12, 6)
  })
})
