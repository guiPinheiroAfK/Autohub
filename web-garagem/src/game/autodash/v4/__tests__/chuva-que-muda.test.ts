// "Vai chover" (clima.ts): a prova larga seca, a chuva do roteiro chega no meio, a pista molha
// aos poucos e seca devagar; o pneu sente a água na mesma medida (pneus.ts) e os rivais vão ao
// box buscar o pneu certo, cada um no seu ponto (boxRival.ts).
import { describe, expect, it } from "vitest"
import { ASFALTO } from "../carro"
import { pneuQueAPistaPede, querBox } from "../boxRival"
import { TEMPO_FISICA, chuvaDoRoteiro, climaDe, novoTempo, passoDaChuva, roteiroDaChuva, superficieNoTempo } from "../clima"
import { aderenciaDoPneu, novoPneu } from "../pneus"
import { PISTA_TESTE, montarPista } from "../pista"

const M = TEMPO_FISICA.muda

/** Anda a prova de `de` a `ate` (fração) em `s` segundos, passo de 1/60 s. */
function andar(w: NonNullable<ReturnType<typeof novoTempo>>, de: number, ate: number, s: number, t0 = 0) {
  const n = Math.round(s * 60)
  for (let k = 0; k < n; k++) passoDaChuva(w, de + (ate - de) * (k / n), t0 + k / 60, 1 / 60)
}

describe("Vai chover", () => {
  it("vira o céu nublado com a chuva por conta da pista", () => {
    expect(climaDe("pista", "instavel")).toEqual({ estacao: "verao", tempo: "nublado", muda: true })
  })

  it("o roteiro é repetível e a chuva chega entre um quarto e metade da prova", () => {
    expect(roteiroDaChuva(7)).toEqual(roteiroDaChuva(7))
    let paraAlgumas = 0
    for (let s = 1; s <= 60; s++) {
      const r = roteiroDaChuva(s)
      expect(r.comeca).toBeGreaterThanOrEqual(M.comeca[0]); expect(r.comeca).toBeLessThanOrEqual(M.comeca[1])
      if (r.para !== null) { paraAlgumas++; expect(r.para).toBeGreaterThan(r.comeca + 0.2) }
      expect(chuvaDoRoteiro(r, r.comeca - 0.01, 0)).toBe(0)
      expect(chuvaDoRoteiro(r, r.comeca + M.rampa + 0.01, 0)).toBeGreaterThan(0.4)
    }
    expect(paraAlgumas).toBeGreaterThan(10); expect(paraAlgumas).toBeLessThan(50) // às vezes para, às vezes não
  })

  it("larga seca: aderência e pneu do seco, sem poça", () => {
    const p = montarPista(PISTA_TESTE), w = novoTempo(p, "nublado", true, 3)!
    expect(w.asfalto.mu).toBe(ASFALTO.mu); expect(w.asfalto.agua).toBeUndefined()
    expect(w.cai).toBe(0); expect(w.planejada).toBe(1)
    const i = w.pocaLado.findIndex((v) => !Number.isNaN(v))
    expect(superficieNoTempo(w, i, w.pocaLado[i], false, 0)).toBe(w.asfalto) // a poça ainda não existe
    const slick = novoPneu("macio")
    expect(aderenciaDoPneu(slick, w.asfalto)).toBeCloseTo(aderenciaDoPneu(slick, ASFALTO), 6)
  })

  it("molha em menos de um minuto de chuva e seca devagar depois que ela para", () => {
    const p = montarPista(PISTA_TESTE), w = novoTempo(p, "nublado", true, 3)!
    w.roteiro = { comeca: 0.2, para: 0.6, pico: 1 }
    andar(w, 0, 0.19, 60)
    expect(w.molhada).toBe(0)
    andar(w, 0.2, 0.3, 50, 60)
    expect(w.molhada).toBeGreaterThan(0.9)
    expect(w.asfalto.mu).toBeLessThan(TEMPO_FISICA.chuva.garoa)
    expect(w.planejada).toBeLessThan(0.8)
    const i = w.pocaLado.findIndex((v) => !Number.isNaN(v))
    expect(superficieNoTempo(w, i, w.pocaLado[i], false, 0)).toBe(w.poca)
    expect(w.poca.mu).toBeLessThan(w.asfalto.mu)
    // parou: um minuto depois ainda está molhada, e uns dois minutos e meio depois, seca
    andar(w, 0.7, 0.8, 60, 200)
    expect(w.forca).toBe(0); expect(w.cai).toBe(0)
    expect(w.molhada).toBeGreaterThan(0.3)
    andar(w, 0.8, 0.95, 90, 260)
    expect(w.molhada).toBe(0)
    expect(w.asfalto.mu).toBe(ASFALTO.mu)
  })

  it("o pneu sente a água na medida da pista: o de chuva passa o de seco no meio do caminho", () => {
    const p = montarPista(PISTA_TESTE), w = novoTempo(p, "nublado", true, 3)!
    w.roteiro = { comeca: 0, para: null, pico: 1 }
    const slick = novoPneu("medio"), chuva = novoPneu("chuva")
    const ganho: number[] = []
    for (let k = 0; k < 12; k++) {
      andar(w, 0.1, 0.1, 5, k * 5)
      ganho.push(aderenciaDoPneu(chuva, w.asfalto) - aderenciaDoPneu(slick, w.asfalto))
    }
    expect(ganho[0]).toBeLessThan(0) // pouco molhado: o de seco ainda pega mais
    expect(ganho.at(-1)!).toBeGreaterThan(0.1) // encharcada: o de chuva, bem mais
    for (let k = 1; k < ganho.length; k++) expect(ganho[k]).toBeGreaterThanOrEqual(ganho[k - 1] - 1e-9) // sem salto para trás
  })

  it("os rivais trocam para o de chuva cada um no seu ponto, e de volta quando seca", () => {
    expect(pneuQueAPistaPede("medio", 0.3, 0.4, "medio")).toBeNull()
    expect(pneuQueAPistaPede("medio", 0.45, 0.4, "medio")).toBe("chuva")
    expect(pneuQueAPistaPede("medio", 0.45, 0.6, "medio")).toBeNull() // este espera mais
    expect(pneuQueAPistaPede("chuva", 0.5, 0.4, "medio")).toBeNull()
    expect(pneuQueAPistaPede("chuva", 0.1, 0.4, "duro")).toBe("duro")
    const c = { pneu: novoPneu("medio") } as never
    expect(querBox(c, 3, 5, 1, "chuva")).toBe("tempo") // mesmo já tendo parado
    expect(querBox(c, 5, 5, 0, "chuva")).toBeNull() // na última volta não compensa
    expect(querBox(c, 3, 5, 0, "medio")).toBeNull() // já está com o certo
  })
})
