// Estação e tempo (clima.ts): na chuva e na neve o asfalto pega menos, as poças menos ainda,
// a chuva aperta e alivia, e os rivais, que planejam com o pneu do tempo, dão voltas sem rodar.
import { describe, expect, it } from "vitest"
import { ASFALTO, CARRO_TESTE, GRAMA, HZ } from "../carro"
import { TEMPO_FISICA, atualizarTempo, climaDe, intensidade, novoTempo, pocasDa } from "../clima"
import { superficie } from "../mundo"
import { PISTAS, PISTA_TESTE, montarPista, projetar } from "../pista"
import { RIVAIS, novosRivais, passoRivais } from "../rivais"

describe("clima", () => {
  it("neve leva o inverno; 'da pista' é verão; seco e nublado não mudam a física", () => {
    expect(climaDe("primavera", "neve")).toEqual({ estacao: "inverno", tempo: "neve" })
    expect(climaDe("pista", "seco").estacao).toBe("verao")
    const p = montarPista(PISTA_TESTE)
    expect(novoTempo(p, "seco")).toBeNull()
    expect(novoTempo(p, "nublado")).toBeNull()
    expect(superficie(p, projetar(p, p.x[10], p.y[10]), false)).toBe(ASFALTO)
  })

  it("a chuva aperta e alivia entre garoa e pancada; o asfalto segue", () => {
    const vs = Array.from({ length: 600 }, (_, k) => intensidade(k))
    expect(Math.min(...vs)).toBeGreaterThanOrEqual(0); expect(Math.max(...vs)).toBeLessThanOrEqual(1)
    expect(Math.max(...vs) - Math.min(...vs)).toBeGreaterThan(0.5) // de verdade muda
    const p = montarPista(PISTA_TESTE), w = novoTempo(p, "chuva")!
    const mus = [0, 60, 120, 240].map((t) => { atualizarTempo(w, t); return w.asfalto.mu })
    for (const m of mus) { expect(m).toBeLessThanOrEqual(TEMPO_FISICA.chuva.garoa); expect(m).toBeGreaterThanOrEqual(TEMPO_FISICA.chuva.pancada) }
    expect(w.planejada).toBe(TEMPO_FISICA.chuva.pancada)
  })

  it("poças: na beira, pegam menos que o asfalto molhado; a grama molhada, menos que a seca", () => {
    for (const def of PISTAS) {
      const p = montarPista(def), pocas = pocasDa(p)
      expect(pocas.length).toBeGreaterThanOrEqual(4)
      for (const q of pocas) expect(Math.abs(q.lado)).toBeLessThan(p.meia)
    }
    const p = montarPista(PISTA_TESTE)
    p.tempo = novoTempo(p, "chuva")
    const q = pocasDa(p)[0], r = p.rumo[q.i], x = p.x[q.i] - Math.sin(r) * q.lado, y = p.y[q.i] + Math.cos(r) * q.lado
    const naPoca = superficie(p, projetar(p, x, y), false)
    expect(naPoca.mu).toBe(TEMPO_FISICA.chuva.poca)
    expect(naPoca.mu).toBeLessThan(p.tempo!.asfalto.mu)
    expect(superficie(p, projetar(p, x, y), true).mu).toBeLessThan(GRAMA.mu)
  })

  for (const tempo of ["chuva", "neve"] as const) {
    it(`na ${tempo}, os rivais dão voltas sem resgate e mais devagar que no seco`, () => {
      const volta = (comTempo: boolean) => {
        const p = montarPista(PISTA_TESTE)
        if (comTempo) p.tempo = novoTempo(p, tempo)
        const rs = novosRivais(p, CARRO_TESTE, RIVAIS.slice(0, 3))
        const andou = rs.map(() => 0), resgates = rs.map(() => 0)
        for (let q = 0; q < 120 * HZ; q++) {
          if (p.tempo && q % 60 === 0) atualizarTempo(p.tempo, q / HZ)
          const antes = rs.map((r) => ({ x: r.carro.x, y: r.carro.y }))
          passoRivais(rs, p, null, 1 / HZ)
          rs.forEach((r, k) => { const d = Math.hypot(r.carro.x - antes[k].x, r.carro.y - antes[k].y); if (d > 5) resgates[k]++; else andou[k] += d })
        }
        return { andou, resgates }
      }
      const seco = volta(false), molhado = volta(true)
      expect(molhado.resgates).toEqual([0, 0, 0])
      for (const [k, d] of molhado.andou.entries()) {
        expect(d).toBeGreaterThan(1.3 * 1830) // passam de uma volta e um terço em 2 min
        expect(d).toBeLessThan(seco.andou[k])
      }
    }, 30000)
  }
})
