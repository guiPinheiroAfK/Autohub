// Telemetria: grava por metro, fecha a volta, guarda a melhor válida e compara.
import { describe, expect, it } from "vitest"
import { PASSO_TELEMETRIA, descartarVolta, fecharVolta, gravar, lerVolta, novaTelemetria, perdaPorTrecho } from "../telemetria"

const amostra = (s: number, kmh: number) => ({ s, kmh, gas: 1, freio: 0, marcha: 3, derivaGraus: 0 })

function volta(kmh: number, metros = 500) {
  const t = novaTelemetria()
  for (let s = 0; s < metros; s += 0.7) gravar(t, amostra(s, kmh))
  return t
}

describe("telemetria", () => {
  it("grava uma amostra por trecho e preenche os buracos", () => {
    const t = novaTelemetria()
    gravar(t, amostra(0, 100))
    gravar(t, amostra(PASSO_TELEMETRIA * 3 + 1, 120)) // pulou dois trechos
    expect(t.atual.v).toEqual([100, 120, 120, 120])
    gravar(t, amostra(2, 50)) // para trás: ignora
    expect(t.atual.v.length).toBe(4)
  })

  it("grava o que a mão pediu e o que o pneu fez (laboratório de acertos)", () => {
    const t = novaTelemetria()
    gravar(t, { ...amostra(0, 100), volante: 0.5, roda: 0.9, usoF: 0.97, usoR: 0.74 })
    gravar(t, { ...amostra(PASSO_TELEMETRIA, 100), volante: -1, roda: -1.1, usoF: 1.1, usoR: 0.8 })
    expect(t.atual.volante).toEqual([0.5, -1])
    expect(t.atual.roda).toEqual([0.9, -1.1])
    expect(t.atual.usoF).toEqual([0.97, 1.1])
    expect(t.atual.usoR).toEqual([0.74, 0.8])
  })

  it("a melhor é a volta válida mais rápida; a inválida não conta", () => {
    const t = volta(150)
    expect(fecharVolta(t, 60, true)).toBe(true)
    for (let s = 0; s < 500; s += 1) gravar(t, amostra(s, 200))
    expect(fecharVolta(t, 50, false)).toBe(false) // mais rápida, mas inválida
    expect(t.melhor!.tempo).toBe(60)
    expect(t.ultima!.tempo).toBe(50)
    for (let s = 0; s < 500; s += 1) gravar(t, amostra(s, 180))
    expect(fecharVolta(t, 55, true)).toBe(true)
    expect(t.melhor!.tempo).toBe(55)
  })

  it("descartar recomeça a volta sem mexer na melhor", () => {
    const t = volta(150); fecharVolta(t, 60, true)
    gravar(t, amostra(0, 10)); descartarVolta(t)
    expect(t.atual.v.length).toBe(0); expect(t.melhor!.tempo).toBe(60)
  })

  it("a perda por trecho acumula a diferença de tempo", () => {
    const lenta = volta(90).atual, rapida = volta(180).atual
    const p = perdaPorTrecho(lenta, rapida)
    // 500 m a 90 contra 180 km/h: 20 s contra 10 s
    expect(p[p.length - 1]).toBeCloseTo(10, 0)
    expect(perdaPorTrecho(rapida, rapida).every((x) => x === 0)).toBe(true)
  })

  it("só lê volta salva com a forma certa", () => {
    const t = volta(150); fecharVolta(t, 60, true)
    expect(lerVolta(JSON.stringify(t.melhor))?.tempo).toBe(60)
    expect(lerVolta("lixo")).toBeNull()
    expect(lerVolta(JSON.stringify({ ...t.melhor, gas: [1] }))).toBeNull()
    expect(lerVolta(null)).toBeNull()
  })
})
