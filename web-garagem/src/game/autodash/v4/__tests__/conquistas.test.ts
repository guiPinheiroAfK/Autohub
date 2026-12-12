import { describe, expect, it } from "vitest"
import { CONQUISTAS, andou, contar, semProgresso } from "../conquistas"
import { PISTAS } from "../pista"
import type { Feito } from "../prova"
import { COMBO_MAXIMO } from "../trafego"

const volta = (pista: string, carro = "carcara"): Feito => ({ tipo: "volta", pista, carro, tempo: 90, medalha: null, molhado: false })
const c = (id: string) => CONQUISTAS.find((x) => x.id === id)!

describe("conquistas", () => {
  it("ids sem repetir e metas possíveis", () => {
    expect(new Set(CONQUISTAS.map((x) => x.id)).size).toBe(CONQUISTAS.length)
    for (const x of CONQUISTAS) expect(x.alvo, x.id).toBeGreaterThan(0)
  })

  it("o combo máximo do trânsito e a passada do carro mais rápido (280 km/h) bastam", () => {
    const p = semProgresso()
    expect(contar(p, { tipo: "transito", pontos: 0, combo: COMBO_MAXIMO, km: 1 }, "h").novas.map((x) => x.id)).toContain("combo")
    expect(contar(p, { tipo: "arrancada", ganhou: true, reacao: 0.2, et: 8.6, v: 280 }, "h").novas.map((x) => x.id)).toContain("passada")
  })

  it("junta pistas diferentes: a mesma duas vezes não conta, e a última ganha uma vez só", () => {
    const p = semProgresso()
    contar(p, volta(PISTAS[0].id), "hoje"); contar(p, volta(PISTAS[0].id), "hoje")
    expect(andou(p, c("todas-pistas"))).toBe(1)
    const novas = PISTAS.slice(1).flatMap((x) => contar(p, volta(x.id), "hoje").novas.map((n) => n.id))
    expect(novas).toEqual(["todas-pistas"])
    expect(contar(p, volta(PISTAS[0].id), "hoje").novas).toEqual([])
    expect(p.ganhas["todas-pistas"]).toBe("hoje")
  })

  it("guarda o maior, não a soma, nas que pedem uma prova só", () => {
    const p = semProgresso(), drift = (maior: number): Feito => ({ tipo: "drift", pontos: maior, maior, giros: 0, perdidas: 0 })
    contar(p, drift(6000), "h"); contar(p, drift(5000), "h")
    expect(andou(p, c("drift-10"))).toBe(6000)
    expect(contar(p, drift(10000), "h").novas.map((x) => x.id)).toContain("drift-10")
  })

  it("um feito que não anda nada não pede para gravar", () => {
    const p = semProgresso()
    expect(contar(p, { tipo: "preso" }, "h")).toEqual({ novas: [], mudou: false })
  })

  it("largar em último e vencer: só com 5 rivais ou mais", () => {
    const corrida = (de: number): Feito => ({ tipo: "corrida", pista: "x", pos: 1, de, largou: de, voltas: 3, penal: 0, molhado: false, abandonou: false })
    const p = semProgresso()
    expect(contar(p, corrida(4), "h").novas.map((x) => x.id)).not.toContain("ultimo-primeiro")
    expect(contar(p, corrida(6), "h").novas.map((x) => x.id)).toContain("ultimo-primeiro")
  })
})
