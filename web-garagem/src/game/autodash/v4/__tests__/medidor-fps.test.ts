import { afterEach, describe, expect, it, vi } from "vitest"
import { MEDIDOR, MedidorFps, type AlvoDoMedidor } from "../medidor-fps"
import type { Cena3D } from "../render3d"

// dono, 30/12: "eu to no serviço né, ent quando minha chefe vem eu tenho q trocar de guia":
// o medidor (F4) pausa com a guia fora da tela e refaz só a medida que foi cortada

function montar() {
  let ouvinte: (() => void) | null = null
  const elemento = () => ({ style: {}, textContent: "", id: "", append() {}, remove() {}, onclick: null })
  const doc = {
    hidden: false, body: { appendChild() {} }, createElement: elemento, getElementById: () => null,
    addEventListener: (_: string, f: () => void) => { ouvinte = f }, removeEventListener: () => { ouvinte = null },
  }
  vi.stubGlobal("document", doc)
  vi.stubGlobal("window", { devicePixelRatio: 1 })
  let agora = 0
  vi.spyOn(performance, "now").mockImplementation(() => agora)
  const cena = { escala: 1, renderer: { getContext: () => ({ getExtension: () => null }), getDrawingBufferSize: (v: { set(x: number, y: number): unknown }) => { v.set(800, 450); return v } } } as unknown as Cena3D
  const alvo: AlvoDoMedidor = { cena, toque: false, nivel: () => "alto", trocarNivel() {}, ajustar() {}, semHud() {}, semDesenho() {}, buracos: () => null }
  let ligado = false
  const m = new MedidorFps(alvo, [{ nome: "caso", liga: () => { ligado = true }, desliga: () => { ligado = false } }])
  // um quadro a cada 10 ms: a base custa 10 ms em fila, o caso 6
  const quadro = () => { agora += 10; return m.quadro(ligado ? 3 : 5, ligado ? 6 : 10, 100) }
  const guia = (escondida: boolean) => { doc.hidden = escondida; ouvinte?.() }
  return { m, quadro, guia, avancar: (ms: number) => { agora += ms } }
}

describe("o medidor de FPS pausa quando a guia sai da tela", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

  it("sem pausa, mede o caso contra as bases", () => {
    const { m, quadro } = montar()
    while (quadro()) { /* roda até o fim */ }
    expect(m.linhas?.[0]).toMatchObject({ nome: "caso", total: 6, ganho: 4 })
  })

  it("com a guia fora no meio do caso, espera e refaz a medida cortada inteira", () => {
    const { m, quadro, guia, avancar } = montar()
    const bloco = (MEDIDOR.aquece + MEDIDOR.mede) / 10
    for (let i = 0; i < bloco + 20; i++) quadro() // a base e o começo do caso
    guia(true)
    avancar(60_000) // a chefe passou
    for (let i = 0; i < 5; i++) expect(quadro()).toBe(true) // pausado: nada conta
    guia(false)
    let n = 0
    while (quadro()) n++
    // o caso recomeçou do zero (aquecimento e medida), mais a base final e as rodadas que faltavam
    expect(n).toBeGreaterThanOrEqual(bloco * (2 * MEDIDOR.rodadas) - 2)
    expect(m.linhas?.[0]).toMatchObject({ total: 6, ganho: 4 })
    expect(m.texto()).toContain("a guia saiu da tela 1×")
  })
})
