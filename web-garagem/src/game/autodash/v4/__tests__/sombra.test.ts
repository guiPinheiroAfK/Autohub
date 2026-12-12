// Sombra do carro em duas camadas (estudo 05, passo 1): a projetada cai para longe do sol,
// com comprimento limitado, do tamanho do carro, nas duas pistas e em quatro rumos.
import { beforeAll, describe, expect, it } from "vitest"
import { Group, type Mesh, Vector3 } from "three"
import { AMBIENTES } from "../ambiente"
import { CARROS } from "../carros"
import { CARRO_TESTE } from "../carro"
import { SOMBRA, cantosDaSombra, montarCarro, orientarSombra, rumoDaSombra } from "../modelo"
import { PISTAS, montarPista, pontoLateral } from "../pista"
import { alturaNaPista } from "../fitas-da-pista"

beforeAll(() => {
  const ctx = { createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }), putImageData() {} }
  ;(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})

/** Do referencial do carro (Three: rotação `psi` em y) para o mundo, no chão (x, z). */
const paraMundo = (v: { x: number; z: number }, psi: number) => ({ x: v.x * Math.cos(psi) + v.z * Math.sin(psi), z: -v.x * Math.sin(psi) + v.z * Math.cos(psi) })

describe("rumoDaSombra", () => {
  for (const [nome, amb] of Object.entries(AMBIENTES)) {
    for (const psi of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      it(`${nome}, rumo ${psi.toFixed(2)}: aponta para longe do sol`, () => {
        const d = paraMundo(rumoDaSombra(amb.sol.pos, psi), psi), [sx, , sz] = amb.sol.pos
        const n = Math.hypot(d.x, d.z)
        expect(n).toBeGreaterThan(0.3)
        // no mundo, oposta ao sol no chão (cosseno ≈ -1)
        expect((d.x * sx + d.z * sz) / (n * Math.hypot(sx, sz))).toBeCloseTo(-1, 6)
      })
    }
  }

  it("comprimento: altura × cotangente do sol, limitado pelo alcance", () => {
    const [x, y, z] = AMBIENTES.dia.sol.pos
    const dia = rumoDaSombra(AMBIENTES.dia.sol.pos, 0.7)
    expect(Math.hypot(dia.x, dia.z)).toBeCloseTo((SOMBRA.altura * Math.hypot(x, z)) / y, 6) // ~0,83 m: sol alto
    const serra = rumoDaSombra(AMBIENTES.serra.sol.pos, 0.7)
    expect(Math.hypot(serra.x, serra.z)).toBeCloseTo(SOMBRA.alcance, 6) // sol baixo: daria 3,3 m
    expect(rumoDaSombra([0, 100, 0], 1)).toEqual({ x: 0, z: 0 }) // sol a pino: só o contato
  })
})

describe("cantosDaSombra", () => {
  it("sem sol de lado é o retângulo do carro", () => {
    expect(cantosDaSombra(4, 2, { x: 0, z: 0 })).toEqual([[-2, -1], [2, -1], [2, 1], [-2, 1]])
  })
  it("sol de frente: a traseira estica, o nariz fica no pé", () => {
    const c = cantosDaSombra(4, 2, { x: -2, z: 0 })
    expect(c).toEqual([[-4, -1], [2, -1], [2, 1], [-4, 1]])
  })
  it("sol na diagonal: o canto oposto ao sol vai inteiro, o do sol fica", () => {
    const c = cantosDaSombra(4, 2, { x: 1, z: 1 })
    expect(c[0]).toEqual([-2, -1]) // trás-esquerda: do lado do sol
    expect(c[2]).toEqual([3, 2]) // frente-direita: a mais longe
  })
})

describe("sombra montada no carro", () => {
  it("jogador e rival têm sombra do tamanho de cada carro; o fantasma não", () => {
    for (const { def } of CARROS) {
      for (const papel of ["jogador", "rival"] as const) {
        const g = montarCarro(def, undefined, papel), m = g.userData.sombra as Mesh
        m.geometry.computeBoundingBox()
        const b = m.geometry.boundingBox!
        // contato: L × 1,2 por W × 1,25, sem sol ainda
        expect(b.max.x - b.min.x).toBeCloseTo(def.comprimento * SOMBRA.contato.comprimento, 5)
        expect(b.max.z - b.min.z).toBeCloseTo(def.largura * SOMBRA.contato.largura, 5)
        expect(b.min.y).toBeCloseTo(SOMBRA.y, 5)
      }
    }
    expect(montarCarro(CARRO_TESTE, undefined, "fantasma").userData.sombra).toBeUndefined()
  })

  it("orientarSombra estica a projetada e cabe na esfera de recorte", () => {
    const g = montarCarro(CARRO_TESTE), m = g.userData.sombra as Mesh
    g.rotation.y = 1.1
    orientarSombra(g, AMBIENTES.serra.sol.pos)
    const a = m.geometry.getAttribute("position")
    let longe = 0
    for (let k = 0; k < a.count; k++) longe = Math.max(longe, Math.hypot(a.getX(k), a.getZ(k)))
    expect(longe).toBeGreaterThan(CARRO_TESTE.comprimento / 2 + 1)
    expect(longe).toBeLessThan(m.geometry.boundingSphere!.radius)
  })
})

describe("alturaNaPista (o chão da faixa)", () => {
  const p = montarPista(PISTAS.find((d) => d.ambiente === "serra")!)
  it("bate com os vértices e o meio das faixas até o muro, também por dentro dos grampos", () => {
    let pior = 0
    for (let i = 0; i < p.n; i += 3) for (const lado of [-p.muro, -p.meia, 0, 4, p.meia, p.muro]) {
      const a = pontoLateral(p, i, lado), b = pontoLateral(p, i + 1, lado), j = (i + 1) % p.n
      pior = Math.max(pior, Math.abs(alturaNaPista(p, a.x, a.y, i) - p.z[i]))
      pior = Math.max(pior, Math.abs(alturaNaPista(p, (a.x + b.x) / 2, (a.y + b.y) / 2, i) - (p.z[i] + p.z[j]) / 2))
    }
    expect(pior).toBeLessThan(0.01)
  })
})

describe("sombra assentada no chão", () => {
  it("cada vértice fica SOMBRA.y acima do chão, mesmo com o carro inclinado", () => {
    const cena = new Group(), g = montarCarro(CARRO_TESTE); cena.add(g)
    g.rotation.order = "YZX"; g.position.set(10, 3, -5); g.rotation.set(0.05, 0.8, -0.1)
    const chao = (x: number, z: number) => 2.9 + 0.1 * x - 0.05 * z // rampa torta
    orientarSombra(g, AMBIENTES.serra.sol.pos, (v) => { v.y = chao(v.x, v.z) })
    const m = g.userData.sombra as Mesh, a = m.geometry.getAttribute("position"), v = new Vector3()
    g.updateMatrixWorld(true)
    for (let k = 0; k < a.count; k++) {
      v.fromBufferAttribute(a, k).applyMatrix4(m.matrixWorld)
      expect(v.y - chao(v.x, v.z)).toBeCloseTo(SOMBRA.y, 4)
    }
  })
})
