// Dono, 26/12: "as rodas do Taifu estão bugadas, o dourado só aparece num pedaço (de todos os
// carros tão assim, o preto tá sobrepondo as rodas)", "só tem pinça em um dos lados do carro?" e
// "o neon é só um retângulo colorido embaixo dos carros". O que se prova aqui, em todo carro da
// garagem com cada visual pronto: nada da cor do pneu fica por cima do aro, o aro fica por fora do
// flanco do pneu e os raios chegam no lábio; as quatro pinças ficam na face de fora e paradas; e a
// luz do neon é macia (zero na borda), passa da lataria e custa uma chamada.
import { beforeAll, describe, expect, it } from "vitest"
import { BufferGeometry, Color, type Group, type InstancedMesh, Matrix4, type Mesh, type MeshBasicMaterial, Vector3 } from "three"
import { GARAGEM } from "../carros"
import { montarCarro, posarRodas } from "../modelo"
import { NEON, QUEDA, quedaDoNeon } from "../neon3d"
import { CAMADAS_RODA, LABIO, PINCA, fracaoDoAro, geometriaDaRoda } from "../rodas3d"
import { AROS, CORES, CORES_ARO, FORMAS, PRONTOS, type VisualCarro, normalizarVisual, visualDeFabrica } from "../visual"

beforeAll(() => {
  const base = { createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }), putImageData() {}, createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), measureText: () => ({ width: 10 }) }
  const ctx = new Proxy(base as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : () => {}), set: () => true })
  ;(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})

const PNEU = new Color(CORES.pneu)
const ehPneu = (g: BufferGeometry, k: number) => {
  const c = g.getAttribute("color")
  return Math.abs(c.getX(k) - PNEU.r) < 1e-4 && Math.abs(c.getY(k) - PNEU.g) < 1e-4 && Math.abs(c.getZ(k) - PNEU.b) < 1e-4
}

/** Cada carro com o de fábrica e com cada visual pronto (a forma é a do carro). */
function casos(): { id: string; v: VisualCarro }[] {
  return GARAGEM.flatMap((c) => {
    const fab = visualDeFabrica(c.id)
    return [{ id: c.id, v: fab }, ...PRONTOS.map((p) => ({ id: `${c.id} · ${p.nome}`, v: normalizarVisual({ ...p.visual, forma: fab.forma }) }))]
  })
}

describe("as rodas: o aro inteiro à mostra", () => {
  it("em todo carro e visual pronto: nada do pneu na frente do aro, o aro por fora do flanco, os raios até o lábio", () => {
    let vistos = 0
    for (const { id, v } of casos()) {
      const forma = FORMAS.find((f) => f.id === v.forma)!
      const R = forma.roda.raio, w = forma.roda.largura, fr = fracaoDoAro(forma.roda.aro, v.tamanhoAro ?? 0), rA = R * fr
      const ar = AROS[v.aro]
      const g = geometriaDaRoda(R, w, fr, v.aro, CORES_ARO[v.corAro].cor, 0xf2c014).toNonIndexed()
      const p = g.getAttribute("position"), n = p.count
      let rimMinZ = Infinity, alcance = 0
      for (let t = 0; t < n; t += 3) {
        const cx = (p.getX(t) + p.getX(t + 1) + p.getX(t + 2)) / 3, cy = (p.getY(t) + p.getY(t + 1) + p.getY(t + 2)) / 3
        const zMin = Math.min(p.getZ(t), p.getZ(t + 1), p.getZ(t + 2)), r = Math.hypot(cx, cy)
        const pneu = ehPneu(g, t)
        // o pneu (a banda, o flanco) nunca fica na área do aro, de nenhum lado: é um anel
        if (pneu && r < rA * 0.97 && !ar.furos) throw new Error(`${id}: triângulo do pneu cobrindo o aro (r ${r.toFixed(3)} < ${rA.toFixed(3)})`)
        if (!pneu && r < rA * 0.97) { rimMinZ = Math.min(rimMinZ, zMin); for (let q = 0; q < 3; q++) alcance = Math.max(alcance, Math.hypot(p.getX(t + q), p.getY(t + q))) }
      }
      // tudo do aro por fora da face do pneu (o flanco fica em w / 2)
      expect(rimMinZ, id).toBeGreaterThanOrEqual(w / 2 + CAMADAS_RODA.disco - 1e-6)
      // e o aro vai até a borda dele (o fundo, o lábio e os raios)
      expect(alcance, id).toBeGreaterThan(rA * 0.95)
      vistos++
    }
    expect(vistos).toBeGreaterThan(GARAGEM.length * 10)
  })

  it("os raios saem do cubo e entram no lábio; o aro escuro tem o lábio usinado (não some contra o pneu)", () => {
    for (let aro = 0; aro < AROS.length; aro++) {
      const ar = AROS[aro]
      if (!ar.raios) continue
      const R = 0.33, w = 0.3, fr = 0.8, rA = R * fr, ouro = CORES_ARO.find((c) => c.nome === "Dourado")!.cor
      const g = geometriaDaRoda(R, w, fr, aro, ouro, null).toNonIndexed(), p = g.getAttribute("position"), c = g.getAttribute("color"), d = new Color(ouro)
      let rMax = 0
      for (let k = 0; k < p.count; k++) if (Math.abs(p.getZ(k) - (w / 2 + CAMADAS_RODA.raio)) < 1e-6 && Math.abs(c.getX(k) - d.r) < 1e-4) rMax = Math.max(rMax, Math.hypot(p.getX(k), p.getY(k)))
      expect(rMax, ar.id).toBeGreaterThan(rA * (ar.anel ? LABIO.malha : LABIO.comum))
    }
    // o preto: o lábio sai mais claro que o pneu
    const preto = CORES_ARO.find((c) => c.nome === "Preto")!.cor
    const g = geometriaDaRoda(0.33, 0.3, 0.8, 0, preto, null).toNonIndexed(), p = g.getAttribute("position"), c = g.getAttribute("color")
    let labio = 0
    for (let k = 0; k < p.count; k++) if (Math.abs(p.getZ(k) - (0.15 + CAMADAS_RODA.labio)) < 1e-6 && Math.hypot(p.getX(k), p.getY(k)) > 0.8 * 0.33 * 0.9) labio = Math.max(labio, c.getX(k))
    expect(labio).toBeGreaterThan(PNEU.r * 3)
  })
})

describe("as pinças: as quatro na face de fora, paradas", () => {
  it("em todo carro: a pinça de cada roda fica por fora do cubo, atrás dele, e não gira", () => {
    const m = new Matrix4(), a = new Vector3(), cubo = new Vector3()
    for (const c of GARAGEM) {
      const v = { ...visualDeFabrica(c.id), corPinca: 1 }
      const g = montarCarro(c.def, v) as Group
      const pincas = g.userData.pincas as InstancedMesh, pivos = g.userData.pivos as { position: Vector3 }[]
      const forma = FORMAS.find((f) => f.id === v.forma)!
      // o meio do arco da pinça, na geometria (na face +z)
      pincas.geometry.computeBoundingBox()
      const bb = pincas.geometry.boundingBox!, meio = new Vector3((bb.min.x + bb.max.x) / 2, 0, bb.max.z)
      expect(meio.z).toBeCloseTo(forma.roda.largura / 2 + CAMADAS_RODA.pinca, 6)
      const poses: number[][] = []
      for (const giro of [0, 1.7]) {
        posarRodas(g, 0, giro)
        const pose: number[] = []
        for (let i = 0; i < 4; i++) {
          pincas.getMatrixAt(i, m); a.copy(meio).applyMatrix4(m)
          cubo.copy(pivos[i].position)
          const lado = i % 2 ? 1 : -1
          // por fora da roda (o lado de fora de cada uma) e atrás do cubo, dos dois lados
          expect(Math.sign(a.z - cubo.z), `${c.id} roda ${i}`).toBe(lado)
          expect(Math.abs(a.z - cubo.z), `${c.id} roda ${i}`).toBeGreaterThan(forma.roda.largura / 2 * 0.95)
          expect(a.x - cubo.x, `${c.id} roda ${i}`).toBeLessThan(0)
          pose.push(...m.elements)
        }
        poses.push(pose)
      }
      // o giro da roda não mexe na pinça
      poses[0].forEach((e, k) => expect(e).toBeCloseTo(poses[1][k], 9))
    }
    expect(PINCA.inicio + PINCA.abre / 2).toBeCloseTo(Math.PI, 6) // o arco centrado atrás do cubo
  })
})

describe("o neon: luz macia, não um retângulo", () => {
  it("a queda: cheia no meio, zero na borda e fora, e lisa (sem degrau)", () => {
    expect(quedaDoNeon(0.5, 0.5)).toBe(1)
    for (const [u, v] of [[0, 0.5], [1, 0.5], [0.5, 0], [0.5, 1], [0, 0], [1, 1]]) expect(quedaDoNeon(u, v)).toBe(0)
    expect(quedaDoNeon(0.01, 0.5)).toBeLessThan(0.01)
    // descendo do meio para a borda: nunca sobe, e nenhum passo de 1/64 cai mais de 8%
    let antes = 1
    for (let k = 0; k <= QUEDA.lado / 2; k++) {
      const f = quedaDoNeon(0.5 + k / QUEDA.lado, 0.5)
      expect(f).toBeLessThanOrEqual(antes + 1e-9)
      expect(antes - f).toBeLessThan(0.08)
      antes = f
    }
  })

  it("no carro: uma chamada, poucos triângulos, a poça passa ~0,6 m da lataria e acompanha a sombra", () => {
    for (const c of GARAGEM) {
      const g = montarCarro(c.def, { ...visualDeFabrica(c.id), neon: 6 }) as Group
      const n = g.userData.neon as Mesh
      expect(Array.isArray(n.material)).toBe(false)
      const mat = n.material as MeshBasicMaterial
      expect(mat.map).not.toBeNull()
      expect(mat.depthWrite).toBe(false)
      const geo = n.geometry as BufferGeometry, tri = geo.index!.count / 3
      expect(tri, c.id).toBeLessThanOrEqual(12)
      // a poça (os 9 primeiros vértices) vai além da lataria dos lados e das pontas
      const p = geo.getAttribute("position")
      let mx = 0, mz = 0
      for (let k = 0; k < 9; k++) { mx = Math.max(mx, Math.abs(p.getX(k))); mz = Math.max(mz, Math.abs(p.getZ(k))) }
      expect(mz, c.id).toBeGreaterThanOrEqual(c.def.largura / 2 + NEON.alemLado - 0.25)
      expect(mx, c.id).toBeGreaterThanOrEqual(c.def.comprimento / 2 + NEON.alemPonta - 0.05)
      // a borda da poça (uv 0 ou 1) cai no zero da textura
      const uv = geo.getAttribute("uv")
      for (let k = 0; k < 9; k++) if (uv.getX(k) === 0 || uv.getX(k) === 1 || uv.getY(k) === 0 || uv.getY(k) === 1) expect(quedaDoNeon(uv.getX(k), uv.getY(k))).toBe(0)
    }
  })
})
