// Os rivais com a asa móvel (jogo.ts passoDRSRivais; dono, 24/12): mais rápidos no fim da reta,
// eles ainda freiam a tempo. Pior caso: regra livre, a asa abre em toda volta, sem esperar o
// carro da frente.
import { describe, expect, it } from "vitest"
import { jogadorQueOlha, montarCorrida, passoDoJogo } from "./apoio-corrida"
import { HZ } from "../carro"
import { linhaDoDRS, retaDoDRS } from "../drs3d"
import { novoDRS, passoDRS } from "../efeitos-carro"
import { PISTAS, montarPista } from "../pista"

const comZona = PISTAS.map((d) => montarPista(d)).filter((p) => linhaDoDRS(p) !== null && p.def.id !== "teste")

function correr(p: ReturnType<typeof montarPista>, drs: boolean, voltas: number) {
  const { rs, w } = montarCorrida(p, 5, "pareo", 3)
  const zona = { linha: linhaDoDRS(p)!, fim: retaDoDRS(p)!.fim % p.n }
  const jogador = jogadorQueOlha(p, 0.9, () => rs), longe: number[] = []
  let abriu = 0
  for (let q = 0; q < voltas * 75 * HZ; q++) {
    if (drs) for (const r of rs) {
      const e = (r.drs ??= novoDRS())
      if (passoDRS(e, r.proj.i, p.n, zona, r.carro.ax < -4 ? 1 : 0) === "abre") abriu++
      r.carro.drs = e.aberta
    }
    passoDoJogo(w, rs, p, jogador(w), longe)
  }
  return { muros: rs.reduce((n, r) => n + r.muros, 0), resgates: rs.reduce((n, r) => n + r.resgates, 0), abriu }
}

describe("rivais de asa aberta", () => {
  for (const p of comZona) {
    it(`${p.def.nome}: abrem a asa e não batem mais no muro que sem ela`, () => {
      const sem = correr(p, false, 2), com = correr(p, true, 2)
      expect(com.abriu).toBeGreaterThan(4)
      expect(com.muros).toBeLessThanOrEqual(sem.muros + 1)
      expect(com.resgates).toBeLessThanOrEqual(sem.resgates)
    }, 120_000)
  }
})
