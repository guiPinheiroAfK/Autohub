// Rivais: dão voltas sozinhos e a colisão separa, troca velocidade e faz girar.
import { describe, expect, it } from "vitest"
import { CARRO_TESTE, HZ, novoCarro, velocidade } from "../carro"
import { PISTA_TESTE, montarPista } from "../pista"
import { colidir, novosRivais, passoRivais } from "../rivais"
import { VENTO_PADRAO, ventoEm } from "../vento"

const p = montarPista(PISTA_TESTE)

describe("rivais", () => {
  it("dão voltas sozinhos, com vento, sem ficar presos", () => {
    const rs = novosRivais(p, CARRO_TESTE)
    const andou = rs.map(() => 0), resgates = rs.map(() => 0)
    for (let q = 0; q < 160 * HZ; q++) {
      const antes = rs.map((r) => ({ x: r.carro.x, y: r.carro.y, parado: r.parado }))
      passoRivais(rs, p, ventoEm(VENTO_PADRAO, q / HZ), 1 / HZ)
      rs.forEach((r, k) => {
        const d = Math.hypot(r.carro.x - antes[k].x, r.carro.y - antes[k].y)
        if (d > 5) resgates[k]++ // pulo = resgate
        else andou[k] += d
      })
    }
    // 160 s a ~52–56 s por volta: quase três voltas cada
    for (const d of andou) expect(d).toBeGreaterThan(2.5 * p.comprimento)
    expect(resgates).toEqual(rs.map(() => 0)) // os 7
  }, 30_000) // leva ~3 s sozinho; com a suíte inteira em paralelo passava dos 5 s

  it("batida por trás: quem bate perde velocidade, quem leva ganha, e os dois se separam", () => {
    const a = novoCarro(CARRO_TESTE, 0, 0, 0), b = novoCarro(CARRO_TESTE, 3.5, 0, 0)
    a.vx = 30; b.vx = 20
    const vn = colidir(a, b)
    expect(vn).toBeCloseTo(10, 0)
    expect(a.vx).toBeLessThan(30); expect(b.vx).toBeGreaterThan(20)
    expect(a.vx + b.vx).toBeCloseTo(50, 1) // massas iguais: o momento se conserva
    expect(b.x - a.x).toBeGreaterThanOrEqual(3.5)
    expect(colidir(a, b)).toBe(0) // já separados e se afastando
  })

  it("toque de lado na traseira faz o outro girar", () => {
    const a = novoCarro(CARRO_TESTE, 0, 0, 0), b = novoCarro(CARRO_TESTE, -1.2, 1.5, 0)
    a.vx = 25; b.vx = 25; b.vy = -3 // b fecha a porta na traseira de a
    expect(colidir(a, b)).toBeGreaterThan(0)
    expect(Math.abs(a.r)).toBeGreaterThan(0.05)
  })

  it("longe não encosta", () => {
    const a = novoCarro(CARRO_TESTE, 0, 0, 0), b = novoCarro(CARRO_TESTE, 20, 0, 0)
    a.vx = 30
    expect(colidir(a, b)).toBe(0)
    expect(velocidade(a)).toBe(30)
  })
})
