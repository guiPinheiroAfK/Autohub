// A sanfona (dono, 06/12: "os rivais freiam em bloco nas retas"; medida e corrigida em 21/12):
// quanto cada rival freia na reta mais de 20 m antes de onde frearia sozinho, só por causa do
// carro da frente ou por ter saído da linha para atacar.
import { describe, expect, it } from "vitest"
import { HZ } from "../carro"
import { DISPUTA } from "../disputa"
import { PISTA_PORTO, PISTA_SERRA, type PistaDef, montarPista } from "../pista"
import { jogadorQueOlha, montarCorrida, passoDoJogo } from "./apoio-corrida"

function sanfona(def: PistaDef, semente: number, segundos = 120) {
  const p = montarPista(def), { rs, w } = montarCorrida(p, 7, "pareo", semente)
  const cmd = jogadorQueOlha(p, 0.92, () => rs), longe: number[] = []
  let passos = 0, cedo = 0, bloco = 0
  for (let q = 0; q < segundos * HZ; q++) {
    passoDoJogo(w, rs, p, cmd(w), longe)
    if (q < 15 * HZ) continue // o bolo da largada
    let juntos = 0
    for (const { mente: m, carro: c, proj } of rs) {
      passos++
      if (Math.abs(m.kap[proj.i]) > DISPUTA.retaK || c.ax > -3) continue
      let d = 0
      while (d <= 20 && m.v[(proj.i + d) % m.v.length] * m.pneu > c.vx) d++
      if (d > 20) { cedo++; juntos++ }
    }
    if (juntos >= 3) bloco++
  }
  return { cedo: cedo / passos, bloco: bloco / HZ }
}

describe("sanfona: a fila não freia inteira antes da hora", () => {
  it("7 rivais na Serra e no Porto: pouca freada antecipada e quase nunca em bloco", () => {
    const rs = [sanfona(PISTA_SERRA, 1), sanfona(PISTA_SERRA, 2), sanfona(PISTA_PORTO, 1), sanfona(PISTA_PORTO, 2)]
    const cedo = rs.reduce((a, r) => a + r.cedo, 0) / rs.length, bloco = rs.reduce((a, r) => a + r.bloco, 0) / rs.length
    if (process.env.MOSTRAR) console.log("SANFONA", (100 * cedo).toFixed(2), bloco.toFixed(2), JSON.stringify(rs))
    expect(cedo).toBeLessThan(0.045)
    expect(bloco).toBeLessThan(3)
  }, 120_000)
})
