// Hora do dia e névoa (estudo 01-cenarios.md, passo 3): só céu, luz e névoa mudam; a
// paisagem é a da pista, a Rua do Porto é sempre noite e "Da pista" não muda nada.
import { describe, expect, it } from "vitest"
import { AMBIENTES, ambienteDe } from "../ambiente"
import { HORAS, LUZES, misturar } from "../hora"
import { PISTAS, montarPista } from "../pista"

const pista = (id: string) => montarPista(PISTAS.find((p) => p.id === id)!)

describe("hora do dia", () => {
  it("'Da pista' e a hora em que a pista foi desenhada devolvem o ambiente dela, igual", () => {
    for (const id of ["proto-1", "serra-longa", "porto", "planalto"]) {
      const p = pista(id), base = AMBIENTES[p.def.ambiente ?? "dia"]
      expect(ambienteDe(p)).toBe(base)
      expect(ambienteDe(p, base.hora)).toBe(base)
    }
  })

  it("troca céu e luz, mantém morro, árvores, chão e peças da pista", () => {
    const p = pista("serra-longa"), base = AMBIENTES.serra
    for (const h of HORAS) {
      if (h.id === "pista") continue
      const a = ambienteDe(p, h.id)
      expect(a.sol).toEqual(LUZES[h.id].sol)
      expect([a.arvores, a.copa, a.chao, a.aspero, a.extras, a.vales]).toEqual([base.arvores, base.copa, base.chao, base.aspero, base.extras, base.vales])
    }
    expect(ambienteDe(p, "noite")).toMatchObject({ escuro: true, estrelas: true })
    expect(ambienteDe(p, "manha").escuro).toBe(false)
    expect(ambienteDe(p, "noite").nuvens).toBeLessThan(base.nuvens)
  })

  it("a Rua do Porto é sempre noite (só a névoa vale lá)", () => {
    const p = pista("porto")
    expect(ambienteDe(p, "manha")).toBe(AMBIENTES.porto)
    expect(ambienteDe(p, "manha", true).sol.pos).toEqual(AMBIENTES.porto.sol.pos)
  })

  it("névoa leve: começa perto, fecha antes, o céu e o morro somem no cinza", () => {
    const p = pista("proto-1"), a = ambienteDe(p, "pista", true), b = AMBIENTES.dia
    expect(a.neblina[0]).toBeLessThan(b.neblina[0])
    expect(a.neblina[1]).toBeLessThan(b.neblina[1])
    expect(a.neblina[1]).toBeGreaterThanOrEqual(300) // leve: a placa e a curva seguem à vista
    expect(a.sol.forca).toBeLessThan(b.sol.forca)
    expect(a.estrelas).toBe(false)
  })

  it("misturar cores", () => {
    expect(misturar(0x000000, 0xffffff, 0.5)).toBe(0x808080)
    expect(misturar(0x123456, 0xabcdef, 0)).toBe(0x123456)
    expect(misturar(0x123456, 0xabcdef, 1)).toBe(0xabcdef)
  })
})
