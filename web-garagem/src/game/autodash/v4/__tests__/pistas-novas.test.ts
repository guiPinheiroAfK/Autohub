// As pistas novas do estudo 19 (frente 1): Circuito do Centro, Autorama do Quarto e Garagem do
// Subsolo. A volta fecha, o piloto roda sem travar com um carro de cada classe, os rivais largam
// e andam sem se enroscar, nenhuma tem box, e o cenário cabe no orçamento do mais pesado de hoje.
import { InstancedMesh, Mesh, type Object3D, Points, Scene } from "three"
import { beforeAll, describe, expect, it } from "vitest"
import { jogadorQueOlha, montarCorrida, passoDoJogo } from "./apoio-corrida"
import { AMBIENTES, ambienteDe } from "../ambiente"
import { HZ } from "../carro"
import { CARROS } from "../carros"
import { montarCenario } from "../cenario"
import { PISTAS, montarPista } from "../pista"
import { tempoDoPiloto } from "../ritmo"

beforeAll(() => {
  const ctx = new Proxy({}, { get: (_t, k) => (k === "measureText" ? () => ({ width: 100 }) : k === "createRadialGradient" || k === "createLinearGradient" ? () => ({ addColorStop: () => {} }) : k === "createImageData" ? (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }) : () => {}), set: () => true })
  ;(globalThis as unknown as { document: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})

/** Chamadas de desenho e triângulos da cena (a InstancedMesh vazia não desenha). */
function contar(s: Object3D) {
  let chamadas = 0, tri = 0
  s.traverse((o) => {
    if (!(o instanceof Mesh || o instanceof Points) || !o.visible) return
    const g = o.geometry, n = o instanceof InstancedMesh ? o.count : 1
    if (n === 0) return
    chamadas += Array.isArray(o.material) ? o.material.length : 1
    if (o instanceof Mesh) tri += ((g.index ? g.index.count : g.getAttribute("position").count) / 3) * n
  })
  return { chamadas, tri }
}

const NOVAS = [["centro", "cidade"], ["quarto", "quarto"], ["subsolo", "subsolo"]] as const
const ANTIGAS = ["proto-1", "serra-longa", "porto", "planalto", "litoral-longo", "internacional", "sertao"]

describe("pistas novas: o traçado", () => {
  for (const [id, amb] of NOVAS) it(`${id}: existe, fecha a volta, ambiente ${amb}, sem box`, () => {
    const d = PISTAS.find((q) => q.id === id)
    expect(d).toBeDefined()
    expect(d!.ambiente).toBe(amb)
    expect(AMBIENTES[amb]).toBeDefined()
    const p = montarPista(d!) // montarPista já recusa volta aberta e trecho cruzando trecho
    const n = p.n - 1
    expect(Math.hypot(p.x[n] - p.x[0], p.y[n] - p.y[0])).toBeLessThan(2)
    expect(p.comprimento).toBeGreaterThan(1200)
    expect(p.pit).toBeFalsy()
  })
})

describe("pistas novas: o piloto roda sem travar", () => {
  // um carro de cada classe, do piloto mais lento ao de 100% (tempoDoPiloto: NaN se travou ou cortou)
  for (const [id] of NOVAS) for (const carro of ["carcara", "zenite", "faisca"]) it(`${id}, ${carro}: volta válida a 60% e a 100%`, () => {
    const p = montarPista(PISTAS.find((q) => q.id === id)!), def = CARROS.find((c) => c.id === carro)!.def
    for (const f of [0.6, 1]) expect(Number.isFinite(tempoDoPiloto(p, def, f)), `fator ${f}`).toBe(true)
  })
})

describe("pistas novas: largada e rivais", () => {
  for (const [id] of NOVAS) it(`${id}: grade de 8 sem ninguém em cima de ninguém, e em 60 s todos andam sem travar`, () => {
    const p = montarPista(PISTAS.find((q) => q.id === id)!)
    const { rs, w } = montarCorrida(p, 7, "pareo", 3)
    const cs = [w.carro, ...rs.map((r) => r.carro)]
    for (let a = 0; a < cs.length; a++) for (let b = a + 1; b < cs.length; b++) expect(Math.hypot(cs[a].x - cs[b].x, cs[a].y - cs[b].y)).toBeGreaterThan(4)
    const cmd = jogadorQueOlha(p, 0.92, () => rs), longe: number[] = [], L = p.comprimento
    const ult = rs.map((r) => r.proj.s), anda = rs.map(() => 0)
    for (let q = 0; q < 60 * HZ; q++) {
      passoDoJogo(w, rs, p, cmd(w), longe)
      rs.forEach((r, k) => { let d = r.proj.s - ult[k]; if (d < -L / 2) d += L; if (d > L / 2) d -= L; anda[k] += d; ult[k] = r.proj.s })
    }
    for (const r of rs) expect(Number.isFinite(r.carro.x) && Number.isFinite(r.carro.y)).toBe(true)
    // pista travada de curva fechada: uns 1,4 km em 60 s saindo parado é uma volta e pouco
    for (const d of anda) expect(d).toBeGreaterThan(1000)
    expect(rs.filter((r) => r.guinchado)).toHaveLength(0)
  })
})

describe("pistas novas: o cenário cabe no orçamento", () => {
  it("chamadas e triângulos de cada uma ≤ os do cenário mais pesado de hoje", () => {
    const medir = (id: string) => {
      const p = montarPista(PISTAS.find((q) => q.id === id)!), s = new Scene()
      montarCenario(s, p, () => 0, ambienteDe(p), 0x4f7a38)
      return contar(s)
    }
    let maxC = 0, maxT = 0
    for (const id of ANTIGAS) { const c = medir(id); maxC = Math.max(maxC, c.chamadas); maxT = Math.max(maxT, c.tri) }
    for (const [id] of NOVAS) {
      const c = medir(id)
      expect(c.chamadas, `${id} chamadas`).toBeLessThanOrEqual(maxC)
      expect(c.tri, `${id} triângulos`).toBeLessThanOrEqual(maxT)
    }
  })
})
