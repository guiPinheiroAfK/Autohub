// Validação do lote de pontos GPS (só o esquema: não toca no banco).
import { describe, expect, test } from "bun:test"
import { pontosSchema } from "./tracks.ts"

describe("pontos de uma corrida", () => {
  test("aceita o lote que o RunPage manda (campo ts a mais é ignorado)", () => {
    const r = pontosSchema.safeParse({ pontos: [{ lat: -25.5, lng: -54.6, velocidade_kmh: 42.3, ts: 1, offset_ms: 1200.4 }] })
    expect(r.success).toBe(true)
    if (r.success) expect(r.data.pontos[0]).toEqual({ lat: -25.5, lng: -54.6, velocidade_kmh: 42.3, offset_ms: 1200 })
  })

  test("velocidade negativa ou ausente vira null sem derrubar o lote", () => {
    const r = pontosSchema.safeParse({ pontos: [{ lat: 0, lng: 0, offset_ms: 0, velocidade_kmh: -1 }, { lat: 1, lng: 1, offset_ms: 5 }] })
    expect(r.success).toBe(true)
    if (r.success) expect(r.data.pontos.map((p) => p.velocidade_kmh)).toEqual([null, null])
  })

  test("recusa corpo vazio, coordenada fora do mapa e texto no lugar de número", () => {
    expect(pontosSchema.safeParse(null).success).toBe(false)
    expect(pontosSchema.safeParse({ pontos: [{ lat: 91, lng: 0, offset_ms: 0 }] }).success).toBe(false)
    expect(pontosSchema.safeParse({ pontos: [{ lat: "x", lng: 0, offset_ms: 0 }] }).success).toBe(false)
  })
})
