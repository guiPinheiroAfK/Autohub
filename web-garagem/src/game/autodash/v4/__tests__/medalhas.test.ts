// Medalhas: a meta certa para cada tempo, e o aviso só quando sobe de medalha.
import { describe, expect, it } from "vitest"
import { MEDALHAS, ganhou, metas } from "../medalhas"

const m = MEDALHAS["proto-1"]

describe("medalhas", () => {
  it("as metas ficam em ordem: ouro mais rápido que prata, prata que bronze", () => {
    for (const m of Object.values(MEDALHAS)) { expect(m.ouro).toBeLessThan(m.prata); expect(m.prata).toBeLessThan(m.bronze) }
  })
  it("sem volta, a meta é o bronze", () => {
    expect(metas("proto-1", null)).toEqual({ tem: null, proxima: "bronze", alvo: m.bronze, falta: null })
  })
  it("com prata, a meta é o ouro e diz quanto falta", () => {
    const r = metas("proto-1", m.ouro + 0.7)
    expect(r.tem).toBe("prata"); expect(r.proxima).toBe("ouro"); expect(r.falta).toBeCloseTo(0.7)
    expect(m.ouro + 0.7).toBeLessThan(m.prata)
  })
  it("com ouro não há próxima", () => {
    expect(metas("proto-1", m.ouro - 0.2).proxima).toBeNull()
  })
  it("avisa só quando sobe de medalha", () => {
    const bronze = m.bronze - 0.1
    expect(ganhou("proto-1", null, bronze)).toBe("bronze")
    expect(ganhou("proto-1", bronze, (bronze + m.prata) / 2)).toBeNull() // melhorou, mas segue bronze
    expect(ganhou("proto-1", bronze, m.ouro - 0.1)).toBe("ouro")         // pulou a prata
    expect(ganhou("proto-1", m.ouro - 0.1, m.prata)).toBeNull()          // volta pior não tira medalha
  })
  it("pista sem tabela não tem meta", () => {
    expect(metas("outra", 40).proxima).toBeNull()
  })
})
