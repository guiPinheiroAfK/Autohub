// Os faróis (dono, 26/12, na segunda gravação do filme: "parece que é um ponto de luz forte fixo e
// não um farol iluminando que mexe junto com o carro"): o brilho sai da lente do modelo e só ofusca
// de frente, e o facho (a poça em leque e o cone) é uma malha só, filha do carro.
import { beforeAll, describe, expect, it } from "vitest"
import { type BufferGeometry, type Mesh, type Points, type ShaderMaterial } from "three"
import { CARROS } from "../carros"
import { BrilhoRivais, FAROL, LUZ_NA_CHUVA, LuzesNaChuva, TIPO_LUZ, farois, lenteDe, ondeFarol } from "../farois3d"
import { montarCarro } from "../modelo"

beforeAll(() => {
  const base = { createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }), putImageData() {}, createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) }
  const ctx = new Proxy(base as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : () => {}), set: () => true })
  ;(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})

const tris = (g: BufferGeometry) => (g.index ? g.index.count : g.getAttribute("position").count) / 3

describe("os faróis", () => {
  it("cada carro guarda a lente de verdade, na frente e dos lados dele", () => {
    for (const c of CARROS) {
      const L = lenteDe(montarCarro(c.def, undefined, "rival"))
      expect(L, c.id).not.toBeNull()
      expect(L!.x, c.id).toBeGreaterThan(c.def.comprimento / 2 - 0.6)
      expect(L!.x, c.id).toBeLessThan(c.def.comprimento / 2 + 0.35)
      expect(L!.z, c.id).toBeGreaterThan(0.3)
      expect(L!.z, c.id).toBeLessThan(c.def.largura / 2 + 0.05)
      expect(L!.y, c.id).toBeGreaterThan(0.3)
      expect(L!.y, c.id).toBeLessThan(1.1)
    }
  })

  it("o facho e o brilho saem da lente: 2 chamadas no jogador, 1 no rival, 10 triângulos de facho", () => {
    const def = CARROS[0].def, g = montarCarro(def), L = lenteDe(g)!
    const f = farois(def, true, true, L)
    const facho = f.children[0] as Mesh, brilho = f.children[1] as Points
    expect(f.children).toHaveLength(2)
    expect(tris(facho.geometry)).toBe(10) // a poça (2) e dois quadrados cruzados por farol (8); o círculo de antes tinha 24
    const p = brilho.geometry.getAttribute("position")
    expect([p.getX(0), p.getY(0), p.getZ(0)]).toEqual([L.x, L.y, L.z].map((v) => expect.closeTo(v, 5)))
    expect(p.getZ(1)).toBeCloseTo(-L.z, 5)
    // o brilho tem rumo (só ofusca de frente) e é menor que o ponto de antes (1,6 m)
    expect(brilho.geometry.getAttribute("aDir").getX(0)).toBe(1)
    expect(FAROL.brilho.tam).toBeLessThan(1.2)
    expect((brilho.material as ShaderMaterial).vertexShader).toContain("dot(d, v)")
    // o rival e a chuva: só o facho (na chuva, a poça sem cone: o cone é das LuzesNaChuva)
    expect(farois(def, false, true, L).children).toHaveLength(1)
    expect(tris((farois(def, false, false, L).children[0] as Mesh).geometry)).toBe(2)
    // sem lente, a média de antes
    expect(ondeFarol(def)).toEqual({ x: def.comprimento / 2, y: 0.62, z: def.largura / 2 - 0.35 })
  })

  it("o brilho dos rivais sai da lente de cada um, com o rumo do carro", () => {
    const def = CARROS[0].def, g = montarCarro(def, undefined, "rival"), L = lenteDe(g)!
    g.position.set(10, 0, -5); g.rotation.y = Math.PI / 2 // apontando para -z do Three (+y da física)
    const b = new BrilhoRivais(1)
    b.posar(0, g, def); b.pronto()
    const p = b.pontos.geometry.getAttribute("position"), d = b.pontos.geometry.getAttribute("aDir")
    expect(p.getX(0)).toBeCloseTo(10 + L.z, 5)
    expect(p.getZ(0)).toBeCloseTo(-5 - L.x, 5)
    expect(p.getY(0)).toBeCloseTo(L.y, 5)
    expect(d.getX(0)).toBeCloseTo(0, 5); expect(d.getZ(0)).toBeCloseTo(-1, 5)
  })

  it("na chuva, o halo do farol é o tipo que só ofusca de frente, na lente, e menor que antes", () => {
    const l = new LuzesNaChuva([], false), g = montarCarro(CARROS[0].def, undefined, "rival"), L = lenteDe(g)!
    l.comecar(); l.carro(g, CARROS[0].def, true, false, 0); l.pronto()
    const D = (l.malha.geometry.getAttribute("aDir").array as Float32Array), P = (l.malha.geometry.getAttribute("aPos").array as Float32Array)
    const halos = [0, 1, 2, 3].filter((k) => D[k * 4 + 3] === TIPO_LUZ.haloFarol)
    expect(halos).toHaveLength(2)
    expect(P[halos[0] * 4]).toBeCloseTo(L.x, 5)
    expect(P[halos[0] * 4 + 1]).toBeCloseTo(L.y, 5)
    expect(LUZ_NA_CHUVA.halo.farol).toBeLessThan(0.5)
    expect((l.malha.material as ShaderMaterial).vertexShader).toContain("tipo > 2.5")
  })
})
