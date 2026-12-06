// Fase 11: perfis de motorista (traffic/perfis.ts).
import { describe, expect, it } from "vitest"
import { cruzeiroDoPerfil, PARADAS, passoPerfil, sortearPerfil } from "../traffic/perfis"
import { type Traffic, type WorldView } from "../traffic/types"

const carro = (extra: Partial<Traffic> = {}): Traffic => ({
  z: 50000, offset: 0.75, targetOffset: 0.75, speed: 100, kind: "car", role: "civilian", color: "#fff", blinkT: 0, prevD: 1, perfil: "taxi", ...extra,
})
const mundo = (extra: Partial<WorldView> = {}): WorldView => ({
  traffic: [], playerX: -0.25, playerZ: 0, playerSpeed: 150, trackLen: 800000, demo: false, wrapDz: (a, b) => a - b, ...extra,
})
const rodar = (t: Traffic, w: WorldView, segundos: number) => {
  let parou = 0, menor = t.speed
  for (let i = 0; i < segundos * 60; i++) {
    const antes = t.alerta
    passoPerfil(t, w, 1 / 60)
    if (!antes && t.alerta) parou++
    menor = Math.min(menor, t.speed)
  }
  return { parou, menor }
}

describe("sorteio de perfil", () => {
  it("cada região tem a sua mistura e a maioria segue comum", () => {
    for (const bioma of ["cidade", "costa", "serra", "rodovia"]) {
      const n = 2000
      const perfis = Array.from({ length: n }, (_, i) => sortearPerfil("car", bioma, i / n))
      expect(perfis.filter((p) => !p).length / n).toBeGreaterThan(0.5)
      expect(new Set(perfis).size).toBeGreaterThan(2)
    }
    const taxis = (b: string) => Array.from({ length: 1000 }, (_, i) => sortearPerfil("car", b, i / 1000)).filter((p) => p === "taxi").length
    expect(taxis("cidade")).toBeGreaterThan(taxis("costa") * 3)
    expect(sortearPerfil("moto", "cidade", 0)).toBeUndefined()
    expect(sortearPerfil("bus", "cidade", 0)).toBe("onibus")
  })

  it("o kei anda devagar e o carro de crew anda rápido", () => {
    expect(cruzeiroDoPerfil("kei", 100, 0.5)).toBeLessThan(100)
    expect(cruzeiroDoPerfil("crew", 90, 0.5)).toBeGreaterThan(110)
    expect(cruzeiroDoPerfil(undefined, 100, 0.5)).toBe(100)
  })
})

describe("paradas de táxi e ônibus", () => {
  it("longe de você o táxi para, liga o pisca e depois volta ao cruzeiro", () => {
    const t = carro()
    const r = rodar(t, mundo(), 40)
    expect(r.parou).toBeGreaterThanOrEqual(1)
    expect(r.menor).toBe(PARADAS.taxi.ate)
    rodar(t, mundo({ playerZ: t.z - 100, playerX: 0.75 }), PARADAS.taxi.dura + 1)
    expect(t.speed).toBe(100)
    expect(t.alerta).toBe(false)
  })

  it("nunca para na sua cara: na sua faixa e perto à frente, segue andando", () => {
    const t = carro()
    expect(rodar(t, mundo({ playerZ: t.z - 4000, playerX: 0.75 }), 60).parou).toBe(0)
  })

  it("não encosta com outro carro ao lado, na mão dupla ou com racha na pista", () => {
    const t = carro(), vizinho = carro({ z: t.z + 1000, offset: 0.25, targetOffset: 0.25, perfil: undefined })
    expect(rodar(t, mundo({ traffic: [t, vizinho] }), 60).parou).toBe(0)
    expect(rodar(carro(), mundo({ maoDupla: () => true }), 60).parou).toBe(0)
    expect(rodar(carro(), mundo({ traffic: [carro({ z: 400000, role: "racha" })] }), 60).parou).toBe(0)
  })

  it("no meio da pista, no menu ou depois de batido não há parada", () => {
    expect(rodar(carro({ offset: 0.25, targetOffset: 0.25 }), mundo(), 60).parou).toBe(0)
    expect(rodar(carro(), mundo({ demo: true }), 60).parou).toBe(0)
    expect(rodar(carro({ batido: true }), mundo(), 60).parou).toBe(0)
  })
})
