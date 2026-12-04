// Queixas do playtest de 04/12 viradas em números (no teclado, com as ajudas de
// fábrica). Não provam que ficou bom de dirigir: só que não volta a ficar como estava.
import { describe, expect, it } from "vitest"
import { ASFALTO, CARRO_TESTE, HZ, type Carro, deriva, novoCarro, passoCarro, velocidade } from "../carro"
import { AJUDAS_PADRAO, lerTeclas, novoControle, type Teclas } from "../controle"

const T = (o: Partial<Teclas>): Teclas => ({ esq: false, dir: false, gas: false, freio: false, mao: false, ...o })
const em = (kmh: number) => { const c = novoCarro(CARRO_TESTE); c.vx = kmh / 3.6; return c }

function dirigir(c: Carro, teclas: (t: number) => Teclas, dur: number) {
  const ct = novoControle(), psi0 = c.psi
  let dist = 0, betaMax = 0, maxMarcha = 1, marchaEm1 = 0
  for (let i = 0; i < dur * HZ; i++) {
    const t = i / HZ, v = velocidade(c)
    passoCarro(c, lerTeclas(ct, teclas(t), c, AJUDAS_PADRAO, 1 / HZ), ASFALTO)
    dist += v / HZ
    betaMax = Math.max(betaMax, Math.abs(deriva(c)))
    maxMarcha = Math.max(maxMarcha, c.cambio.marcha)
    if (c.cambio.marcha === 1) marchaEm1 = Math.max(marchaEm1, velocidade(c) * 3.6)
    if (teclas(t).freio && velocidade(c) < 0.3) break
  }
  return { dist, betaMax, giro: Math.abs(c.psi - psi0), kmh: velocidade(c) * 3.6, maxMarcha, marchaEm1 }
}

describe("sensação (playtest de 04/12)", () => {
  it("freia forte: de 100 a 0 em menos de 33 m, reto", () => {
    const r = dirigir(em(100), () => T({ freio: true }), 6)
    expect(r.dist).toBeLessThan(33)
    expect(r.betaMax).toBeLessThan(0.02)
  })

  it("vira freando: o ABS deixa aderência para o volante", () => {
    const r = dirigir(em(100), () => T({ freio: true, esq: true }), 1.5)
    expect(r.giro).toBeGreaterThan((25 * Math.PI) / 180)
    expect(r.betaMax).toBeLessThan(0.2)
  })

  it("tirar o pé no meio da curva rápida mexe a traseira, mas não roda", () => {
    const r = dirigir(em(150), () => T({ esq: true }), 1.5)
    expect(r.betaMax).toBeLessThan(0.25)
  })

  it("obedece o volante: a 120 km/h o giro sobe e fica, sem mergulhar e endireitar (rodada 2)", () => {
    const c = em(120), ct = novoControle()
    const giros: number[] = []
    let derivaFrente = 0
    for (let i = 0; i < 1.5 * HZ; i++) {
      const cmd = lerTeclas(ct, T({ esq: true }), c, AJUDAS_PADRAO, 1 / HZ)
      cmd.gas = velocidade(c) < 120 / 3.6 ? 0.6 : 0
      passoCarro(c, cmd, ASFALTO)
      giros.push(c.r)
      if (i > 0.4 * HZ) derivaFrente = Math.max(derivaFrente, Math.abs(c.alfaF))
    }
    const final = giros[giros.length - 1]
    const pico = Math.max(...giros)
    const depoisDoPico = Math.min(...giros.slice(giros.indexOf(pico)))
    expect(final).toBeGreaterThan(0.3)                 // ~1,2 g a 120 km/h
    expect(pico / final).toBeLessThan(1.3)              // sem passar muito do ponto...
    expect(depoisDoPico / final).toBeGreaterThan(0.85)  // ...e sem cair depois (era 38 → 9 → 26 °/s)
    expect(derivaFrente).toBeLessThan(0.15 * 1.1)       // pneu da frente no pico, não além
    expect(giros[Math.round(0.4 * HZ)] / final).toBeGreaterThan(0.8) // e responde rápido
  })

  it("freio de mão junto com o freio não trava a frente quando o ABS está ligado (vídeo do playtest, 1:36)", () => {
    const c = em(60), ct = novoControle()
    let travou = false
    for (let i = 0; i < 1 * HZ; i++) {
      passoCarro(c, lerTeclas(ct, T({ esq: true, freio: true, mao: true }), c, AJUDAS_PADRAO, 1 / HZ), ASFALTO)
      travou ||= c.travouF
    }
    expect(travou).toBe(false)
  })

  it("tem marchas: sobe até a 6ª, não fica na 1ª acima de 75 km/h, e 0 a 100 em 3 a 5 s", () => {
    const c = novoCarro(CARRO_TESTE), ct = novoControle()
    let t = 0, t100 = 0
    for (; t < 40; t += 1 / HZ) {
      passoCarro(c, lerTeclas(ct, T({ gas: true }), c, AJUDAS_PADRAO, 1 / HZ), ASFALTO)
      if (!t100 && velocidade(c) >= 100 / 3.6) t100 = t
    }
    expect(t100).toBeGreaterThan(3)
    expect(t100).toBeLessThan(5)
    expect(c.cambio.marcha).toBe(6)
    const r = dirigir(novoCarro(CARRO_TESTE), () => T({ gas: true }), 12)
    expect(r.marchaEm1).toBeLessThan(75)
  })
})
