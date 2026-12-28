import { describe, it, expect, beforeAll, vi } from "vitest"
import { type Color, type Mesh, MeshLambertMaterial, type Points, ShaderLib, type ShaderMaterial } from "three"

const cubo = vi.hoisted(() => ({ atual: null as null | { tex: unknown; flip: 1 | -1 } }))
vi.mock("../reflexo-capturado", () => ({ reflexoDaCena: () => cubo.atual }))

import { CARROS } from "../carros"
import { FACHO_VIVO, FAROL, atualizarFarois, farois } from "../farois3d"
import { MOLHADO_ONDE, molharAsfalto, refletirAgua } from "../molhado3d"

beforeAll(() => {
  const ctx = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {}, set fillStyle(_v: unknown) {} }
  vi.stubGlobal("document", { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) })
})

const def = CARROS[0].def
const dia = { escuro: false, nevoa: false, coberto: 0, chuva: false, vivo: false }
const uni = (g: ReturnType<typeof farois>) => ((g.children[0] as Mesh).material as ShaderMaterial)

describe("o facho vivo", () => {
  it("de dia some; no túnel acende aos poucos e apaga aos poucos", () => {
    const g = farois(def)
    atualizarFarois(g, dia, 1 / 60)
    expect(g.visible).toBe(false)
    atualizarFarois(g, { ...dia, coberto: 1 }, FACHO_VIVO.sobe / 2)
    expect(g.visible).toBe(true)
    expect(uni(g).uniforms.uCone.value).toBeCloseTo(FAROL.cone.forca * 0.5)
    atualizarFarois(g, { ...dia, coberto: 1 }, 1)
    expect(uni(g).uniforms.uCone.value).toBeCloseTo(FAROL.cone.forca * FACHO_VIVO.tunel)
    atualizarFarois(g, dia, FACHO_VIVO.sobe / 4)
    expect(g.visible).toBe(true)
    atualizarFarois(g, dia, 1)
    expect(g.visible).toBe(false)
  })

  it("na névoa o cone cresce e a poça diminui; o brilho das lentes acompanha a força", () => {
    const g = farois(def)
    atualizarFarois(g, { ...dia, nevoa: true }, 1 / 60)
    const u = uni(g).uniforms
    expect(u.uCone.value).toBeCloseTo(FAROL.cone.forca * FACHO_VIVO.nevoa * FACHO_VIVO.coneNaNevoa)
    expect(u.uPoca.value).toBeCloseTo(FAROL.poca.forca * FACHO_VIVO.nevoa * FACHO_VIVO.pocaNaNevoa)
    const lente = (g.children[1] as Points).material as ShaderMaterial
    expect((lente.uniforms.uCor.value as Color).r).toBeCloseTo(FAROL.brilho.forca * FACHO_VIVO.nevoa)
  })

  it("a poeira é um define que entra e sai com o nível, sem chamada a mais", () => {
    const g = farois(def), mat = uni(g), v = mat.version
    atualizarFarois(g, { ...dia, escuro: true, vivo: true }, 0.1)
    expect(mat.defines.FAROL_VIVO).toBeDefined()
    expect(mat.version).toBe(v + 1)
    atualizarFarois(g, { ...dia, escuro: true, vivo: true }, 0.1)
    expect(mat.version).toBe(v + 1)
    expect(mat.uniforms.uT.value).toBeCloseTo(0.2)
    atualizarFarois(g, { ...dia, escuro: true }, 0.1)
    expect(mat.defines.FAROL_VIVO).toBeUndefined()
    expect(g.children).toHaveLength(2)
    expect(() => atualizarFarois(null, dia, 0.1)).not.toThrow()
  })
})

const compilar = (mat: MeshLambertMaterial) => {
  const sh = { vertexShader: ShaderLib.lambert.vertexShader, fragmentShader: ShaderLib.lambert.fragmentShader, uniforms: {} as Record<string, { value: unknown }> }
  mat.onBeforeCompile(sh as never, {} as never)
  return sh
}

describe("o reflexo do cubo na água e no asfalto", () => {
  it("sem cubo (Baixo) nada muda", () => {
    cubo.atual = null
    const mat = new MeshLambertMaterial()
    expect(refletirAgua(mat, 0.6)).toBeNull()
    expect(compilar(mat).fragmentShader).toBe(ShaderLib.lambert.fragmentShader)
    molharAsfalto(mat, true, { zenite: 0, horizonte: 0 }, false)
    expect(mat.defines?.MOLHADO_ENV).toBeUndefined()
  })

  it("com cubo a água ganha as marolas e o asfalto o define (menos no leve)", () => {
    cubo.atual = { tex: {}, flip: 1 }
    const agua = new MeshLambertMaterial()
    expect(refletirAgua(agua, 0.7)).not.toBeNull()
    const sh = compilar(agua)
    expect(sh.fragmentShader).toContain("textureCube(uEnvAgua")
    expect(sh.fragmentShader.indexOf("textureCube(uEnvAgua")).toBeLessThan(sh.fragmentShader.indexOf(MOLHADO_ONDE.saida))
    expect(sh.vertexShader).toContain("vMundoA = (modelMatrix")
    expect(sh.uniforms.uForcaAgua.value).toBe(0.7)
    const a = new MeshLambertMaterial(), b = new MeshLambertMaterial()
    molharAsfalto(a, true, { zenite: 0, horizonte: 0 }, false); molharAsfalto(b, true, { zenite: 0, horizonte: 0 }, true)
    expect(a.defines).toHaveProperty("MOLHADO_ENV")
    expect(a.customProgramCacheKey()).toContain("-cubo")
    expect(b.defines?.MOLHADO_ENV).toBeUndefined()
  })
})
