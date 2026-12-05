// Medalhas: a meta certa para cada tempo, e o aviso só quando sobe de medalha.
import { describe, expect, it } from "vitest"
import { CARROS } from "../carros"
import { MEDALHAS, ganhou, metas } from "../medalhas"
import { PISTAS } from "../pista"

const m = MEDALHAS["proto-1"].carcara

describe("medalhas", () => {
  it("as metas ficam em ordem: ouro mais rápido que prata, prata que bronze", () => {
    for (const porCarro of Object.values(MEDALHAS)) for (const m of Object.values(porCarro)) { expect(m.ouro).toBeLessThan(m.prata); expect(m.prata).toBeLessThan(m.bronze) }
  })
  it("todo carro tem medalhas em toda pista", () => {
    for (const p of PISTAS) for (const c of CARROS) expect(MEDALHAS[p.id]?.[c.id]).toBeDefined()
  })
  it("cada carro e pista tem as suas: o mesmo tempo dá medalhas diferentes", () => {
    const t = MEDALHAS["proto-1"].tormenta.ouro
    expect(metas("proto-1", "tormenta", t).tem).toBe("ouro")
    expect(metas("proto-1", "carcara", t).tem).toBe("ouro")
    expect(metas("proto-1", "zenite", t).tem).not.toBe("ouro")
  })
  it("sem volta, a meta é o bronze", () => {
    expect(metas("proto-1", "carcara", null)).toEqual({ tem: null, proxima: "bronze", alvo: m.bronze, falta: null })
  })
  it("com prata, a meta é o ouro e diz quanto falta", () => {
    const r = metas("proto-1", "carcara", m.ouro + 0.7)
    expect(r.tem).toBe("prata"); expect(r.proxima).toBe("ouro"); expect(r.falta).toBeCloseTo(0.7)
    expect(m.ouro + 0.7).toBeLessThan(m.prata)
  })
  it("com ouro não há próxima", () => {
    expect(metas("proto-1", "carcara", m.ouro - 0.2).proxima).toBeNull()
  })
  it("avisa só quando sobe de medalha", () => {
    const bronze = m.bronze - 0.1
    expect(ganhou("proto-1", "carcara", null, bronze)).toBe("bronze")
    expect(ganhou("proto-1", "carcara", bronze, (bronze + m.prata) / 2)).toBeNull() // melhorou, mas segue bronze
    expect(ganhou("proto-1", "carcara", bronze, m.ouro - 0.1)).toBe("ouro")         // pulou a prata
    expect(ganhou("proto-1", "carcara", m.ouro - 0.1, m.prata)).toBeNull()          // volta pior não tira medalha
  })
  it("pista sem tabela não tem meta", () => {
    expect(metas("outra", "carcara", 40).proxima).toBeNull()
  })
})
