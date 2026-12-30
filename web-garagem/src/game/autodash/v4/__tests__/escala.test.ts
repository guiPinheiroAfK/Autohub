// Escala automática: decide pelo intervalo entre quadros, separa CPU de GPU, respeita o
// piso de 0,6 e não fica subindo e descendo.
import { describe, expect, it } from "vitest"
import { ESCALA, type Janela, decidirEscala, novaEscala } from "../escala"

const gpu = (intervalo: number): Janela => ({ intervalo, custo: 2, retrovisor: true, podeDesligarRetro: true })
const cpu = (intervalo: number, retrovisor = true, podeDesligarRetro = true): Janela => ({ intervalo, custo: intervalo * 0.8, retrovisor, podeDesligarRetro })

describe("escala automática", () => {
  it("presa na GPU baixa um degrau por janela e para em 0,6 de verdade", () => {
    const e = novaEscala()
    const vistas: number[] = []
    for (let k = 0; k < 8; k++) vistas.push(decidirEscala(e, gpu(30)).escala)
    expect(vistas).toEqual([0.9, 0.8, 0.7, 0.6, 0.6, 0.6, 0.6, 0.6])
    expect(e.escala).toBe(ESCALA.piso)
  })

  it("presa na CPU desliga o retrovisor em vez de baixar a resolução", () => {
    const e = novaEscala()
    expect(decidirEscala(e, cpu(25))).toEqual({ escala: 1, desligarRetro: true })
    // já sem retrovisor (ou já desligado uma vez): não mexe em nada
    expect(decidirEscala(e, cpu(25, false))).toEqual({ escala: 1, desligarRetro: false })
    expect(decidirEscala(e, cpu(25, true, false))).toEqual({ escala: 1, desligarRetro: false })
    expect(e.escala).toBe(1)
  })

  it("no limite de 60 Hz não é pesado, mesmo com a CPU ocupada", () => {
    const e = novaEscala()
    for (let k = 0; k < 10; k++) expect(decidirEscala(e, cpu(16.7))).toEqual({ escala: 1, desligarRetro: false })
    for (let k = 0; k < 10; k++) expect(decidirEscala(e, gpu(16.7)).escala).toBe(1)
  })

  it("sobe devagar com folga e demora mais para voltar ao degrau que pesou", () => {
    const e = novaEscala()
    decidirEscala(e, gpu(30)); decidirEscala(e, gpu(30)) // 1 → 0,9 → 0,8 (pesou em 1 e 0,9)
    expect(e.escala).toBe(0.8)
    let k = 0
    while (e.escala < 0.9) { decidirEscala(e, gpu(16.7)); k++ }
    expect(k).toBe(ESCALA.calmaNoTeto) // 0,9 já pesou: espera mais
    // uma janela pesada no meio zera a contagem
    const f = novaEscala()
    decidirEscala(f, gpu(30)); f.pesou = 1.01 // como se tivesse pesado há muito tempo
    for (let i = 0; i < ESCALA.calma - 1; i++) decidirEscala(f, gpu(16.7))
    decidirEscala(f, gpu(30))
    expect(f.escala).toBe(0.8)
  })

  it("sobe com o intervalo calmo mesmo com a CPU ocupada (144 Hz: um tranco na largada não deixa a corrida inteira em baixa)", () => {
    const e = novaEscala()
    decidirEscala(e, gpu(30)); e.pesou = 1.01
    for (let k = 0; k < ESCALA.calma; k++) decidirEscala(e, cpu(6.9))
    expect(e.escala).toBe(1)
  })
})

describe("o contador de FPS no preview", () => {
  it("liga só no deploy preview do Netlify", async () => {
    const { emPreview } = await import("../opcoes")
    expect(emPreview("deploy-preview-92--autohubbr.netlify.app")).toBe(true)
    expect(emPreview("autohubbr.netlify.app")).toBe(false)
    expect(emPreview("localhost")).toBe(false)
  })
})
