import { describe, expect, it } from "vitest"
import { ASFALTO, CARRO_TESTE, type Carro, type Comando, escorrega, novoCarro, passoCarro, velocidade } from "../carro"
import { cantoDoPneu, pneuNoChao } from "../som-pneu"

const carro = (estado: Partial<Carro>) => Object.assign(novoCarro(CARRO_TESTE), estado)

describe("quando o pneu soa", () => {
  it("parado e reto na reta, calado", () => {
    expect(cantoDoPneu(carro({}))).toBe(0)
    expect(cantoDoPneu(carro({ vx: 60 }))).toBe(0)
  })
  it("curva normal, calado", () => {
    expect(cantoDoPneu(carro({ vx: 40, vy: 0.6, usoF: 0.7, usoR: 0.7 }))).toBeLessThan(0.1)
  })
  it("girando no lugar, soa (o meio do carro quase não anda)", () => {
    expect(cantoDoPneu(carro({ vx: 1, r: 3 }))).toBeGreaterThan(0.6)
  })
  it("patinando quase parado e derrapando de lado, soa", () => {
    expect(cantoDoPneu(carro({ vx: 0.5, patinouR: true }))).toBeGreaterThan(0.6)
    expect(cantoDoPneu(carro({ vx: 25, vy: -8 }))).toBeGreaterThan(0.8)
  })
})

// a mesma conta da fumaça (render3d.ts, soltarFumaca), no asfalto
const fumaca = (c: Carro) =>
  velocidade(c) < 3 ? 0 : Math.min(1, Math.max(0, Math.abs(escorrega(c)) - 0.07) * 5 + (c.patinouR ? 0.7 : 0) + (c.travouF ? 0.4 : 0))

describe("dirigindo de verdade, a fumaça nunca sai calada", () => {
  const livre = { tc: false, abs: false, estabilidade: false }
  const manobras: [string, (t: number) => Comando][] = [
    ["zerinho", () => ({ volante: 1, gas: 1, freio: 0, mao: false, ...livre })],
    ["freio de mão na curva", (t) => ({ volante: t > 3 ? 1 : 0, gas: t > 3 && t < 4 ? 0 : 1, freio: 0, mao: t > 3 && t < 4, ...livre })],
    ["vai e volta de drift", (t) => ({ volante: t < 3 ? 0 : Math.sin(t * 1.8), gas: 1, freio: 0, mao: t > 3 && t < 3.6, ...livre })],
    ["freada travando", (t) => ({ volante: t > 4 ? 0.6 : 0, gas: t < 4 ? 1 : 0, freio: t < 4 ? 0 : 1, mao: false, ...livre })],
  ]
  it.each(manobras)("%s", (_, cmd) => {
    const c = novoCarro(CARRO_TESTE)
    let comFumaca = 0, calados = 0
    for (let i = 0; i < 12 * 120; i++) {
      passoCarro(c, cmd(i / 120), ASFALTO, 1 / 120)
      if (fumaca(c) < 0.2) continue
      comFumaca++
      if (cantoDoPneu(c) < 0.15) calados++
    }
    expect(comFumaca).toBeGreaterThan(0)
    expect(calados / comFumaca).toBeLessThan(0.03)
  })
})

describe("o som segue a roda (carro.ts RODA)", () => {
  it("a roda que escapa pouco chia; a do burnout grita", () => {
    const leve = cantoDoPneu(carro({ vx: 10, patinouR: true, girando: true, vRoda: 10.8, vRolou: 10 }))
    const burnout = cantoDoPneu(carro({ vx: 1, patinouR: true, girando: true, vRoda: 20, vRolou: 1 }))
    expect(leve).toBeGreaterThan(0.15)
    expect(leve).toBeLessThan(0.6)
    expect(burnout).toBeGreaterThan(0.95)
  })
  it("no replay, sem o giro da roda gravado, a patinada canta como antes", () => {
    expect(cantoDoPneu(carro({ vx: 0.5, patinouR: true }))).toBe(0.85)
  })
  it("a traseira travada raspa com a velocidade do carro", () => {
    expect(cantoDoPneu(carro({ vx: 0.5, travouR: true, patinouR: true }))).toBeLessThan(0.1)
    expect(cantoDoPneu(carro({ vx: 15, travouR: true, patinouR: true }))).toBeGreaterThan(0.85)
  })
  it("o tom sobe com a borracha arrastando mais rápido", () => {
    const deslizaLeve = pneuNoChao(carro({ vx: 10, patinouR: true, girando: true, vRoda: 11, vRolou: 10 })).desliza
    const deslizaForte = pneuNoChao(carro({ vx: 2, patinouR: true, girando: true, vRoda: 15, vRolou: 2 })).desliza
    expect(deslizaForte).toBeGreaterThan(deslizaLeve * 5)
  })
  it("o freio de mão puxado em movimento marca a trava, e ela vai e volta com a alavanca", () => {
    const c = novoCarro(CARRO_TESTE)
    const livre = { tc: false, abs: false, estabilidade: false }
    for (let i = 0; i < 4 * 120; i++) passoCarro(c, { volante: 0, gas: 1, freio: 0, mao: false, ...livre }, ASFALTO, 1 / 120)
    passoCarro(c, { volante: 0, gas: 0, freio: 0, mao: true, ...livre }, ASFALTO, 1 / 120)
    expect(c.travouR).toBe(true)
    expect(cantoDoPneu(c)).toBeGreaterThan(0.8)
    passoCarro(c, { volante: 0, gas: 0, freio: 0, mao: false, ...livre }, ASFALTO, 1 / 120)
    expect(c.travouR).toBe(false)
  })
})
