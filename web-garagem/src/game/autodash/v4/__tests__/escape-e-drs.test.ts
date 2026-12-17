import { describe, expect, it } from "vitest"
import { ASFALTO, GRAMA } from "../carro"
import { linhaDoDRS } from "../drs3d"
import { naAreaDeEscape, superficie } from "../mundo"
import { PISTAS, type Projecao, montarPista } from "../pista"

// dono, 17/12: área de escape asfaltada e a zona de DRS (comparando com F1)
describe("área de escape", () => {
  const proj = (i: number, lado: number) => ({ i, lado }) as Projecao
  for (const def of PISTAS) {
    const p = montarPista(def)
    it(`${def.id}: nunca em cima da brita; asfalto por fora da curva, grama do outro lado`, () => {
      const tem = p.escape.some((e) => e !== 0)
      expect(tem).toBe(!!def.escapes)
      for (let i = 0; i < p.n; i++) {
        if (!p.escape[i]) continue
        expect(p.brita[i]).toBe(0)
        const fora = p.escape[i] * (p.meia + 3)
        expect(naAreaDeEscape(p, proj(i, fora))).toBe(true)
        expect(superficie(p, proj(i, fora), true)).toBe(ASFALTO)
        expect(superficie(p, proj(i, -fora), true)).toBe(GRAMA)
      }
    })
  }
  it("o porto (rua com calçada) não tem", () => {
    expect(montarPista(PISTAS.find((d) => d.id === "porto")!).escape.some((e) => e !== 0)).toBe(false)
  })
})

describe("zona de DRS", () => {
  for (const def of PISTAS.filter((d) => d.escapes)) {
    it(`${def.id}: a linha cai numa reta, fora da grade de largada`, () => {
      const p = montarPista(def), i = linhaDoDRS(p)
      expect(i).not.toBeNull()
      expect(Math.abs(p.k[i!])).toBeLessThan(1 / 400)
      expect(i! >= 5 && i! <= p.n - 110).toBe(true)
    })
  }
})
