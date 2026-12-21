// O piloto sentado no carro (dono, 21/12: "não parecer ter algum motorista é meio estranho")
import { beforeAll, describe, expect, it } from "vitest"
import { Box3, type Group, Mesh, MeshPhongMaterial, Vector3 } from "three"
import { montarCabine } from "../cabine3d"
import { GARAGEM } from "../carros"
import { montarCarro, pintar } from "../modelo"
import { type PilotoNoCarro, mostrarPiloto, vestirPiloto } from "../piloto3d"
import { sumirPerto } from "../some-perto"
import { VIDROS, visualDeFabrica } from "../visual"

beforeAll(() => {
  const base = { createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }), putImageData() {}, createLinearGradient: () => ({ addColorStop() {} }), measureText: () => ({ width: 10 }) }
  const ctx = new Proxy(base as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : () => {}), set: () => true })
  ;(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})

const carro = (id: string, papel: "jogador" | "rival" | "fantasma" = "jogador", mais = {}) => {
  const c = GARAGEM.find((x) => x.id === id)!
  return montarCarro(c.def, { ...visualDeFabrica(id), ...mais }, papel)
}
const piloto = (g: Group) => g.userData.piloto as PilotoNoCarro
/** A caixa de um pedaço da malha do piloto. */
function caixa(g: Group, ini: number, fim: number) {
  const p = piloto(g).malha.geometry.getAttribute("position"), b = new Box3(), v = new Vector3()
  for (let i = ini; i < fim; i++) b.expandByPoint(v.fromBufferAttribute(p, i))
  return b
}
const vidroDe = (g: Group) => (g.userData.chassi as Group).children.find((o): o is Mesh => o instanceof Mesh && o.material instanceof MeshPhongMaterial && o.material.transparent)!
const cor = (g: Group, i: number) => { const c = piloto(g).malha.geometry.getAttribute("color"); return [c.getX(i), c.getY(i), c.getZ(i)] }

describe("piloto no carro", () => {
  it("todo carro da garagem tem um, do lado esquerdo, com a cabeça dentro do carro", () => {
    for (const c of GARAGEM) for (const papel of ["jogador", "rival"] as const) {
      const g = carro(c.id, papel), p = piloto(g), cabeca = caixa(g, p.capacete.ini, p.capacete.fim), meio = cabeca.getCenter(new Vector3())
      expect(meio.z, c.id).toBeLessThan(-0.1)
      const b = new Box3().setFromObject(g.userData.chassi as Group)
      expect(cabeca.max.y, c.id).toBeLessThan(b.max.y)
      if (c.id === "zenite") continue // aberto
      const v = new Box3().setFromBufferAttribute(vidroDe(g).geometry.getAttribute("position") as never)
      expect(meio.x, c.id).toBeGreaterThan(v.min.x)
      expect(meio.x, c.id).toBeLessThan(v.max.x)
      expect(meio.y, c.id).toBeGreaterThan(v.min.y)
      expect(meio.y, c.id).toBeLessThan(v.max.y)
    }
  })

  it("o fantasma não tem piloto", () => { expect(piloto(carro("carcara", "fantasma"))).toBeUndefined() })

  it("o vidro deixa ver por dentro, conforme o tom", () => {
    VIDROS.forEach((t, vidro) => { expect((vidroDe(carro("carcara", "jogador", { vidro })).material as MeshPhongMaterial).opacity).toBe(t.tapa) })
  })

  it("some da câmera de dentro sem levar as peças do carro junto", () => {
    const g = carro("zenite"), p = piloto(g), r = p.malha.geometry.drawRange
    mostrarPiloto(g, false)
    expect(r.count).toBe(p.ini)
    expect(p.ini).toBeGreaterThan(0)
    mostrarPiloto(g, true)
    expect(r.count).toBe(Infinity)
  })

  it("veste o traje e acompanha a pintura do carro", () => {
    const g = carro("carcara"), p = piloto(g), resto = cor(g, p.capacete.fim), antes = cor(g, p.terno.ini)
    vestirPiloto(g, { terno: 0xffffff, capacete: 0x000000 })
    expect(cor(g, p.terno.ini)).toEqual([1, 1, 1])
    expect(cor(g, p.capacete.ini)).toEqual([0, 0, 0])
    expect(cor(g, p.capacete.fim)).toEqual(resto)
    pintar(g, visualDeFabrica("carcara").pintura)
    expect(cor(g, p.terno.ini)).toEqual(antes)
  })

  it("no ZÊNITE o olho da câmera de dentro fica onde está a cabeça do piloto", () => {
    const c = GARAGEM.find((x) => x.id === "zenite")!, g = carro("zenite"), p = piloto(g)
    const olho = montarCabine(c.def).userData.olho as Vector3, cabeca = caixa(g, p.capacete.ini, p.capacete.fim)
    expect(cabeca.containsPoint(olho)).toBe(true)
  })
})

describe("quem cola atrás se desfaz (some-perto.ts)", () => {
  it("sem perder o que o material do rival já mudava, nem dividir o programa com o jogador", () => {
    const g = carro("carcara", "rival"), m = piloto(g).malha.material as MeshPhongMaterial, chave = m.customProgramCacheKey()
    sumirPerto(g)
    expect(m.customProgramCacheKey()).not.toBe(chave)
    const s = { uniforms: {}, vertexShader: "void main() {", fragmentShader: "void main() {\n#include <clipping_planes_fragment>\n#include <dithering_fragment>" }
    m.onBeforeCompile(s as never, null as never)
    expect(s.fragmentShader).toContain("gl_FrontFacing")
    expect(s.fragmentShader).toContain("somePerto")
  })
})
