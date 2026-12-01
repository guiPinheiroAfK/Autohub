// Fase 10: onde há gente e como ela reage (world/pessoas.ts).
import { describe, expect, it } from "vitest"
import { ENF, gerarTrechos, TRECHOS_DO_BIOMA } from "../world/cenario"
import { CIRCUITS, montarCircuito } from "../world/circuits"
import { assustou, distanciaComRecuo, grupoNaRua, horaDe, PLATEIA, plateiaDaCorrida, REACAO, reacaoDaGente } from "../world/pessoas"

const olhar = { n: 10, velocidade: 200, drift: false, seed: 2, plateia: false }

describe("reação da gente", () => {
  it("só repara em quem está perto; rápido vira para filmar", () => {
    expect(reacaoDaGente({ ...olhar, n: REACAO.perto + 1 })).toBe("nada")
    expect(reacaoDaGente({ ...olhar, velocidade: 60 })).toBe("nada")
    expect(reacaoDaGente(olhar)).toBe("filmar")
  })

  it("drift arranca torcida", () => {
    expect(reacaoDaGente({ ...olhar, drift: true, velocidade: 100 })).toBe("torcer")
  })

  it("a plateia da corrida torce quando você chega", () => {
    expect(reacaoDaGente({ ...olhar, plateia: true, velocidade: 0 })).toBe("torcer")
    expect(reacaoDaGente({ ...olhar, plateia: true, n: 100 })).not.toBe("torcer")
  })
})

describe("gente nunca é atropelada", () => {
  it("quem está do lado para onde o carro saiu se afasta além do carro", () => {
    for (const x of [1.0, 1.24, 1.4, 1.6]) {
      for (const lado of [-1, 1] as const) {
        const d = distanciaComRecuo(1.24, lado, x * lado, 2)
        expect(d - x).toBeGreaterThanOrEqual(0.2)
      }
    }
  })

  it("do outro lado, longe ou com o carro na pista ninguém se mexe", () => {
    expect(distanciaComRecuo(1.24, -1, 1.4, 2)).toBe(1.24)
    expect(distanciaComRecuo(1.24, 1, 1.4, REACAO.susto)).toBe(1.24)
    expect(distanciaComRecuo(1.24, 1, 0.6, 2)).toBe(1.24)
  })
})

describe("susto na beira", () => {
  it("quem está do lado do carro que vem na beira se assusta e pula, longe o bastante para dar para ver", () => {
    expect(REACAO.susto).toBeGreaterThanOrEqual(30)
    expect(assustou(1, 0.75, 30, 150)).toBe(true)
    expect(distanciaComRecuo(1.24, 1, 0.75, 30)).toBeGreaterThanOrEqual(1.24 + REACAO.pulo)
  })

  it("não se assusta do outro lado, no meio da pista, devagar ou depois que o carro passou", () => {
    expect(assustou(-1, 0.75, 30, 150)).toBe(false)
    expect(assustou(1, 0.25, 30, 150)).toBe(false)
    expect(assustou(1, 0.75, 30, 20)).toBe(false)
    expect(assustou(1, 0.75, -2, 150)).toBe(false)
  })
})

describe("madrugada", () => {
  it("o relógio converte a fração do dia em hora (0 = 6h)", () => {
    expect(horaDe(0)).toBe(6)
    expect(horaDe(0.75)).toBe(0)
  })

  it("entre 2h e 5h some parte da calçada, não toda", () => {
    const seeds = Array.from({ length: 1000 }, (_, i) => i * 37)
    expect(seeds.every((s) => grupoNaRua(s, 0))).toBe(true)
    const naRua = seeds.filter((s) => grupoNaRua(s, 3)).length
    expect(naRua).toBeGreaterThan(200)
    expect(naRua).toBeLessThan(700)
  })
})

describe("público da corrida", () => {
  for (const def of CIRCUITS) {
    it(`${def.nome}: arquibancadas na largada, público em curvas e nunca sobre o asfalto`, () => {
      const m = montarCircuito(def)
      const N = m.segments.length
      let arquibancadas = 0, nasCurvas = 0, fotografos = 0
      for (let i = 0; i < N; i++) {
        const lista = plateiaDaCorrida(i, N, m.trechos, m.ramais, (k) => m.segments[k % N].curve)
        expect(lista.length).toBeLessThanOrEqual(3)
        for (const e of lista) {
          expect(e.dist).toBeGreaterThan(1.2)
          if (e.kind === ENF.arquibancada) arquibancadas++
          else if (e.kind === ENF.fotografo) fotografos++
          else if (Math.min(i, N - i) >= PLATEIA.largada) nasCurvas++
        }
      }
      expect(arquibancadas).toBeGreaterThanOrEqual(16)
      expect(nasCurvas).toBeGreaterThan(10)
      expect(fotografos).toBe(m.ramais.length * 2)
    })
  }

  it("o cenário da corrida na cidade não começa pela chegada no mato", () => {
    const t = gerarTrechos(3000, 11, "cidade", false)
    for (const x of t) expect(TRECHOS_DO_BIOMA.cidade).toContain(x.tipo)
  })
})
