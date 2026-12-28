// O reflexo capturado da cena e o Fresnel da lataria (reflexo-capturado.ts, modelo.ts).
import { beforeAll, describe, expect, it } from "vitest"
import { Fog, type Mesh, type MeshBasicMaterial, type MeshPhongMaterial, Mesh as Malha, MeshBasicMaterial as Basico, PlaneGeometry, Scene, ShaderChunk, SphereGeometry, Vector3, type WebGLRenderer } from "three"
import type { Ambiente } from "../ambiente"
import { GARAGEM } from "../carros"
import { FRESNEL, envmapComFresnel, montarCarro, pintar } from "../modelo"
import { definirReflexo, reflexoAtual, usarReflexo } from "../reflexo"
import { REFLEXO_DA_POCA, capturarReflexo, reflexoDaCena, soltarReflexo } from "../reflexo-capturado"
import { VISUAL_PADRAO } from "../visual"

beforeAll(() => {
  const base = { createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }), putImageData() {}, createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), measureText: () => ({ width: 10 }) }
  const ctx = new Proxy(base as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : () => {}), set: () => true })
  ;(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})

/** O mínimo que a CubeCamera pede; `aoDesenhar` espia a cena durante a foto. */
function falso(aoDesenhar: (cena: Scene) => void = () => {}) {
  return {
    coordinateSystem: 2000, xr: { enabled: false }, autoClear: true, state: { buffers: { depth: { getReversed: () => false } } },
    getRenderTarget: () => null, getActiveCubeFace: () => 0, getActiveMipmapLevel: () => 0, setRenderTarget() {}, clear() {}, render: aoDesenhar,
  } as unknown as WebGLRenderer
}

const AMB = { morro: 0x335533, interior: false } as Ambiente

function cena() {
  const s = new Scene()
  s.fog = new Fog(0x000000, 100, 900)
  const chao = new Malha(new PlaneGeometry(10, 10), new Basico()); chao.name = "chao"
  const poca = new Malha(new PlaneGeometry(2, 2), new Basico()); poca.name = "pocas"; poca.userData.gelo = true
  const ceu = new Malha(new SphereGeometry(2200, 8, 4), new Basico())
  s.add(chao, poca, ceu)
  return { s, chao, poca, ceu }
}

describe("o Fresnel da lataria", () => {
  it("acha no Three os dois pontos que troca", () => {
    const t = envmapComFresnel()
    expect(ShaderChunk.envmap_fragment).toContain("vec4 envColor = textureCube(")
    expect(t).toContain("envColor.rgb *= mix(0.3, 1.0")
    expect(t).toContain("float refF = reflectivity *")
    // fora da linha que o define, ninguém mais usa a força crua
    expect(t.match(/\breflectivity\b/g)).toHaveLength(1)
    expect(t.match(/\brefF\b/g)!.length).toBeGreaterThanOrEqual(4)
  })

  it("só entra na tinta com o cubo capturado, e encadeia com o avesso e o envelope", () => {
    soltarReflexo()
    definirReflexo()
    const def = GARAGEM[0]
    const antes = montarCarro(def, VISUAL_PADRAO, "jogador").userData.pintura as { tinta: MeshPhongMaterial }
    expect(antes.tinta.userData.f0).toBeUndefined()

    capturarReflexo(falso(), new Scene(), new Vector3(), AMB, 16)
    const g = montarCarro(def, VISUAL_PADRAO, "jogador")
    const { tinta, detalhe } = g.userData.pintura as { tinta: MeshPhongMaterial; detalhe: MeshPhongMaterial }
    expect(tinta.envMap).toBe(reflexoDaCena()!.tex)
    expect(tinta.userData.f0).toEqual({ value: FRESNEL.tinta })
    expect(detalhe.userData.f0).toEqual({ value: FRESNEL.detalhe })
    expect(tinta.customProgramCacheKey()).toContain("|fresnel")
    const shader = { uniforms: {} as Record<string, unknown>, vertexShader: "void main() {}", fragmentShader: "void main() {\n#include <envmap_fragment>\n}" }
    tinta.onBeforeCompile(shader as never, falso())
    expect(shader.fragmentShader).toContain("uniform float uF0;")
    expect(shader.fragmentShader).toContain("refF")
    // trocar a pintura não encadeia de novo
    const chave = tinta.customProgramCacheKey()
    pintar(g, 2)
    expect(tinta.customProgramCacheKey()).toBe(chave)
    soltarReflexo()
  })
})

describe("o cubo capturado", () => {
  it("fotografa sem o chão e sem a névoa, e devolve a cena como estava", () => {
    const { s, chao, poca, ceu } = cena()
    let durante: unknown
    capturarReflexo(falso((c) => { durante = [chao.visible, poca.visible, (c.fog as Fog).near > 1e5, ceu.position.x, c.children.length] }), s, new Vector3(50, 3, 0), AMB, 16)
    expect(durante).toEqual([false, false, true, 50, 4])
    expect([chao.visible, poca.visible, (s.fog as Fog).near, ceu.position.x, s.children.length]).toEqual([true, true, 100, 0, 3])
    const m = (poca as Mesh).material as MeshBasicMaterial
    expect(m.envMap).toBe(reflexoDaCena()!.tex)
    expect(m.reflectivity).toBe(REFLEXO_DA_POCA.gelo)
    expect(reflexoDaCena()!.flip).toBe(1)
    soltarReflexo()
  })

  it("na rua de neon o carro segue no pintado, e a foto fica para o chão", () => {
    const pintado = definirReflexo({ neon: [0xff00aa] })
    const { s, poca } = cena()
    capturarReflexo(falso(), s, new Vector3(), { ...AMB, neonNoReflexo: [0xff00aa] }, 16)
    expect(reflexoAtual()).toBe(pintado)
    expect(((poca as Mesh).material as MeshBasicMaterial).envMap).toBe(reflexoDaCena()!.tex)
    soltarReflexo()
  })

  it("solto, volta ao pintado; e o definirReflexo do lobby não devolve o da corrida", () => {
    const pintado = definirReflexo()
    capturarReflexo(falso(), cena().s, new Vector3(), AMB, 16)
    const foto = reflexoDaCena()!.tex
    expect(reflexoAtual()).toBe(foto)
    expect(definirReflexo()).not.toBe(foto)
    soltarReflexo()
    expect(reflexoDaCena()).toBeNull()
    expect(reflexoAtual()).not.toBe(foto)
    expect(reflexoAtual()).not.toBe(pintado)
  })

  it("soltar não derruba o cubo pintado que o lobby já pôs em uso", () => {
    capturarReflexo(falso(), cena().s, new Vector3(), AMB, 16)
    const lobby = definirReflexo()
    soltarReflexo()
    expect(reflexoAtual()).toBe(lobby)
  })

  it("se a foto falha, nada muda", () => {
    const { s, chao } = cena()
    expect(() => capturarReflexo(falso(() => { throw new Error("sem WebGL") }), s, new Vector3(), AMB, 16)).toThrow()
    expect(chao.visible).toBe(true)
    expect((s.fog as Fog).near).toBe(100)
    expect(reflexoDaCena()).toBeNull()
    usarReflexo(definirReflexo()!)
  })
})
