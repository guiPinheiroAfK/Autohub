// Pacote 3, frente 3: acessibilidade (câmera calma, contorno, cores para daltônico, legendas).
import { describe, expect, it } from "vitest"
import { COR, LEGENDAS, Legendas, PALETA_DALTONICO, PALETA_PADRAO, contornoNoHud, ladoDoSom, usarPaleta } from "../acessivel"

describe("cores para daltônico", () => {
  it("troca a paleta inteira e volta à de sempre", () => {
    usarPaleta(true)
    expect(COR).toEqual(PALETA_DALTONICO)
    expect(COR.bom).not.toBe(PALETA_PADRAO.bom)
    usarPaleta(false)
    expect(COR).toEqual(PALETA_PADRAO)
  })
})

describe("legendas dos sons", () => {
  it("desligadas, nada; ligadas, aparecem, somem e não repetem logo", () => {
    const l = new Legendas()
    l.dizer("ganhou", 0)
    expect(l.textos(0)).toEqual([])
    l.ligadas = true
    l.dizer("ganhou", 1)
    l.dizer("ganhou", 2) // repetido antes de `repete` s: ignora
    l.dizer("buzina", 2, ladoDoSom(1))
    expect(l.textos(2)).toEqual(["▲ ganhou uma posição", "📯 buzina (à esquerda)"])
    expect(l.textos(2 + LEGENDAS.dura + 0.1)).toEqual([])
  })
  it("cabem no máximo três de uma vez, os mais velhos saem", () => {
    const l = new Legendas(); l.ligadas = true
    for (const [k, t] of (["ganhou", "ultima", "corte", "box"] as const).entries()) l.dizer(t, k * 0.1)
    expect(l.textos(0.5)).toHaveLength(LEGENDAS.max)
    expect(l.textos(0.5)[0]).toContain("última")
  })
})

describe("letras com contorno", () => {
  it("cada texto ganha um traço escuro antes; desligar volta ao normal", () => {
    const feitos: string[] = []
    class Ctx { font = "bold 20px x"; lineWidth = 1; strokeStyle = "#fff"; lineJoin = "miter"; strokeText() { feitos.push(`traço ${this.lineWidth}`) } fillText() { feitos.push("letra") } }
    const x = new Ctx() as unknown as CanvasRenderingContext2D
    contornoNoHud(x, true)
    x.fillText("oi", 0, 0)
    expect(feitos).toEqual(["traço 4", "letra"])
    expect(x.lineWidth).toBe(1)
    contornoNoHud(x, false)
    feitos.length = 0
    x.fillText("oi", 0, 0)
    expect(feitos).toEqual(["letra"])
  })
})
