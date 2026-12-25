// Mais coisas em volta da pista (dono, 15/12): paddock, estacionamentos, torres de TV, telões,
// roda-gigante e helicóptero. Tudo fora da pista e sem uma coisa em cima da outra.
import { type InstancedMesh, Matrix4, Scene, Vector3 } from "three"
import { beforeAll, describe, expect, it } from "vitest"
import { ambienteDe } from "../ambiente"
import { type Area, ENTORNO, Entorno, TELA, areaAoLado, naArea, noMapa } from "../entorno3d"
import { INTERIORES, PISTAS, montarPista } from "../pista"

beforeAll(() => {
  const base = { createLinearGradient: () => ({ addColorStop() {} }), measureText: () => ({ width: 200 }) }
  const ctx = new Proxy(base as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : () => {}), set: () => true })
  ;(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})

/** Distância (m) do ponto até o retângulo da área (0 dentro dele). */
const ateArea = (a: Area, x: number, y: number) => {
  const dx = x - a.x, dy = y - a.y, c = Math.cos(a.eixo), s = Math.sin(a.eixo)
  return Math.hypot(Math.max(0, Math.abs(dx * c + dy * s) - a.meioC), Math.max(0, Math.abs(-dx * s + dy * c) - a.meioF))
}

const montar = (k: number) => {
  const p = montarPista(PISTAS[k])
  return { p, e: new Entorno(new Scene(), p, ambienteDe(p), () => 0, () => false) }
}

describe("entorno da pista", () => {
  it("área ao lado: começa na distância pedida e cresce para longe da pista", () => {
    const p = montarPista(PISTAS[0]), a = areaAoLado(p, 0, 1, 20, 10, 5)
    expect(Math.hypot(a.x - p.x[0], a.y - p.y[0])).toBeCloseTo(25, 5)
    expect(naArea(a, a.x, a.y)).toBe(true)
    expect(naArea(a, p.x[0], p.y[0])).toBe(false)
  })

  PISTAS.forEach((def, k) => {
    it(`${def.nome}: nada em cima da pista nem uma coisa em cima da outra`, () => {
      const { p, e } = montar(k)
      // no Quarto e no Subsolo (estudo 19) não há torre, telão nem estacionamento: nada a conferir
      if (INTERIORES.has(def.ambiente ?? "dia")) { expect(e.areas).toHaveLength(0); return }
      expect(e.areas.length).toBeGreaterThan(3)
      for (const a of e.areas) {
        // além do muro de todo trecho da pista
        let perto = Infinity
        for (let j = 0; j < p.n; j++) perto = Math.min(perto, ateArea(a, p.x[j], p.y[j]))
        expect(perto).toBeGreaterThan(p.muro)
        for (const b of e.areas) if (a !== b) expect(naArea(b, a.x, a.y)).toBe(false)
      }
    })
  })

  it("com pit lane, cada equipe tem o paddock dela atrás da garagem", () => {
    const { e } = montar(0)
    expect(e.areas.filter((a) => a.meioF === 9).length).toBe(7)
  })

  it("no Autódromo de Teste: estacionamento, roda-gigante, telões e torres de TV", () => {
    const { e } = montar(0)
    expect(e.areas.some((a) => a.meioC === ENTORNO.estacionamento[0])).toBe(true)
    expect(e.areas.some((a) => a.meioC === 11)).toBe(true)
    expect(e.areas.filter((a) => a.meioC === 5.2).length).toBeGreaterThanOrEqual(2)
    expect(e.areas.filter((a) => a.meioC === 1.8).length).toBeGreaterThanOrEqual(2)
  })

  it("a roda gira com as cabines de pé, e o helicóptero dá a volta por cima da pista", () => {
    const { e } = montar(0)
    const priv = e as unknown as { roda: { cabines: InstancedMesh }; heli: { g: { position: Vector3 } } }
    const cabine = (n: number) => { const m = new Matrix4(); priv.roda.cabines.getMatrixAt(n, m); return m }
    e.quadro(0, 0, 0)
    const a0 = new Vector3().setFromMatrixPosition(cabine(0)), h0 = priv.heli.g.position.clone()
    e.quadro(10, 0, 0)
    const m1 = cabine(0), a1 = new Vector3().setFromMatrixPosition(m1), h1 = priv.heli.g.position.clone()
    expect(a1.distanceTo(a0)).toBeGreaterThan(5) // andou ~0,8 rad num raio de 14 m
    // de pé: o "para cima" da cabine continua o do mundo
    expect(new Vector3(0, 1, 0).transformDirection(m1).y).toBeCloseTo(1, 5)
    expect(h1.distanceTo(h0)).toBeGreaterThan(100)
    expect(h1.y).toBeCloseTo(ENTORNO.heli.altura, 5)
  })

  it("o mapa do telão cabe na tela, com a pista inteira dentro da moldura", () => {
    const p = montarPista(PISTAS[0]), mapa = noMapa(p)
    for (let i = 0; i < p.n; i += 7) {
      const [u, v] = mapa(p.x[i], p.y[i])
      expect(Math.abs(u)).toBeLessThanOrEqual(TELA.larg / 2)
      expect(Math.abs(v)).toBeLessThanOrEqual(TELA.alto / 2)
    }
  })
})
