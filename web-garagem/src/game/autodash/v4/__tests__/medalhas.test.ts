// Medalhas: a meta certa para cada tempo, e o aviso só quando sobe de medalha.
import { describe, expect, it } from "vitest"
import { MEDALHAS, ganhou, metas } from "../medalhas"

describe("medalhas", () => {
  it("as metas ficam em ordem: ouro mais rápido que prata, prata que bronze", () => {
    for (const m of Object.values(MEDALHAS)) { expect(m.ouro).toBeLessThan(m.prata); expect(m.prata).toBeLessThan(m.bronze) }
  })
  it("sem volta, a meta é o bronze", () => {
    expect(metas("proto-1", null)).toEqual({ tem: null, proxima: "bronze", alvo: 51.6, falta: null })
  })
  it("com prata, a meta é o ouro e diz quanto falta", () => {
    const r = metas("proto-1", 49.3)
    expect(r.tem).toBe("prata"); expect(r.proxima).toBe("ouro"); expect(r.falta).toBeCloseTo(0.7)
  })
  it("com ouro não há próxima", () => {
    expect(metas("proto-1", 48.4).proxima).toBeNull()
  })
  it("avisa só quando sobe de medalha", () => {
    expect(ganhou("proto-1", null, 51.3)).toBe("bronze")
    expect(ganhou("proto-1", 51.3, 51.0)).toBeNull()   // melhorou, mas segue bronze
    expect(ganhou("proto-1", 51.3, 48.5)).toBe("ouro") // pulou a prata
    expect(ganhou("proto-1", 48.5, 50.0)).toBeNull()   // volta pior não tira medalha
  })
  it("pista sem tabela não tem meta", () => {
    expect(metas("outra", 40).proxima).toBeNull()
  })
})
