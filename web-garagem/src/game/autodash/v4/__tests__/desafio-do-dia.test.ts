import { describe, expect, it } from "vitest"
import { CARROS } from "../carros"
import { desafioDe, seguidosAgora, somarDia, vespera } from "../desafio-do-dia"
import { PISTAS } from "../pista"
import { COMBO_MAXIMO } from "../trafego"

const dias = (de: string, n: number) => { const r = [de]; while (r.length < n) r.push(vespera(r[r.length - 1])); return r.reverse() }

describe("desafio do dia", () => {
  it("é o mesmo para todo mundo no dia e não repete o modo da véspera", () => {
    const lista = dias("2027-03-01", 200).map(desafioDe)
    expect(JSON.stringify(desafioDe("2026-12-12"))).toBe(JSON.stringify(desafioDe("2026-12-12")))
    for (let i = 1; i < lista.length; i++) expect(lista[i].modo, lista[i].dia).not.toBe(lista[i - 1].modo)
    expect(new Set(lista.map((d) => d.modo)).size).toBe(5)
  })

  it("um ano inteiro sai com pista, carro e meta que existem", () => {
    for (const d of dias("2027-12-31", 400).map(desafioDe)) {
      expect(CARROS.some((c) => c.id === d.prova.carro)).toBe(true)
      if (d.prova.pista) expect(PISTAS.some((p) => p.id === d.prova.pista)).toBe(true)
      expect(d.meta).not.toMatch(/undefined|NaN|null/)
      // o placar do trânsito não passa de COMBO_MAXIMO: pedir mais seria um dia impossível
      if (d.meta.startsWith("Combo")) expect(d.cumpriu({ tipo: "transito", pontos: 0, combo: COMBO_MAXIMO, km: 1 }), d.meta).toBe(true)
    }
  })

  it("cada modo cumpre com o feito certo e não com o de outro", () => {
    const de = (modo: string) => dias("2027-03-01", 10).map(desafioDe).find((d) => d.modo === modo)!
    const v = de("relogio")
    expect(v.cumpriu({ tipo: "volta", pista: v.prova.pista!, carro: v.prova.carro, tempo: 1, medalha: "ouro", molhado: false })).toBe(true)
    expect(v.cumpriu({ tipo: "volta", pista: "outra", carro: v.prova.carro, tempo: 1, medalha: "ouro", molhado: false })).toBe(false)
    const c = de("corrida"), corrida = { tipo: "corrida", pista: "x", pos: 1, de: 6, largou: 6, voltas: 3, penal: 0, molhado: false, abandonou: false } as const
    expect(c.cumpriu(corrida)).toBe(true); expect(c.cumpriu({ ...corrida, pos: 6 })).toBe(false); expect(c.cumpriu({ ...corrida, abandonou: true })).toBe(false)
    expect(de("drift").cumpriu({ tipo: "drift", pontos: 1e6, maior: 1e6, giros: 0, perdidas: 0 })).toBe(true)
    expect(de("transito").cumpriu({ tipo: "transito", pontos: 1e6, combo: 99, km: 1 })).toBe(true)
    expect(de("arrancada").cumpriu({ tipo: "arrancada", ganhou: true, reacao: 0.1, et: 9, v: 250 })).toBe(true)
    expect(de("arrancada").cumpriu(corrida)).toBe(false)
  })

  it("a sequência soma dia após dia, não conta o mesmo dia duas vezes e zera num dia pulado", () => {
    let s = somarDia({ ultimo: null, seguidos: 0, melhor: 0, total: 0 }, "2026-02-28")
    expect(somarDia(s, "2026-02-28")).toBe(s)
    s = somarDia(s, "2026-03-01")
    expect(s).toEqual({ ultimo: "2026-03-01", seguidos: 2, melhor: 2, total: 2 })
    expect(seguidosAgora(s, "2026-03-02")).toBe(2)
    expect(seguidosAgora(s, "2026-03-03")).toBe(0)
    expect(somarDia(s, "2026-03-05")).toEqual({ ultimo: "2026-03-05", seguidos: 1, melhor: 2, total: 3 })
  })
})
