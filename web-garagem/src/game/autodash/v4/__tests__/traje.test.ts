// Dono, 15/12: escolher a cor do macacão e a cor da pele do piloto; a pele clara é o padrão.
import { Color, Mesh, MeshLambertMaterial } from "three"
import { beforeAll, describe, expect, it } from "vitest"
import { montarPiloto, montarPodio } from "../podio"
import { CAPACETE_CLARO, CHAVE_PILOTO, PELES, PILOTO_PADRAO, coresDoPiloto, lerPiloto, normalizarPiloto, salvarPiloto } from "../traje"
import { CARROS } from "../carros"
import { PINTURAS, VISUAL_PADRAO } from "../visual"

const memoria = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m } }
/** As cores foscas do piloto: as dos materiais e as pintadas nos vértices (as peças fundidas). */
const cores = (g: ReturnType<typeof montarPiloto>) => {
  const s = new Set<number>(), c = new Color()
  g.traverse((o) => {
    if (!(o instanceof Mesh) || !(o.material instanceof MeshLambertMaterial)) return
    const cor = o.geometry.getAttribute("color")
    if (!cor) { s.add(o.material.color.getHex()); return }
    for (let i = 0; i < cor.count; i++) s.add(c.setRGB(cor.getX(i), cor.getY(i), cor.getZ(i)).getHex())
  })
  return s
}

// a placa do pódio pinta num canvas: no Node basta um de mentira (como em podio.test.ts)
beforeAll(() => {
  const base = { createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }), putImageData() {}, createLinearGradient: () => ({ addColorStop() {} }) }
  const ctx = new Proxy(base as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : () => {}), set: () => true })
  ;(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})

describe("o traje do piloto", () => {
  it("de fábrica: pele clara e o macacão na cor do carro", () => {
    expect(PILOTO_PADRAO).toEqual({ macacao: -1, pele: 0 })
    expect(PELES[0].nome).toBe("Clara")
    expect(coresDoPiloto(PILOTO_PADRAO, { corpo: 0x123456, detalhe: 0xabcdef })).toEqual({ terno: 0x123456, capacete: 0xabcdef, pele: PELES[0].cor })
    expect(coresDoPiloto({ macacao: 2, pele: 4 }, { corpo: 1, detalhe: 0xffcc00 })).toEqual({ terno: PINTURAS[2].corpo, capacete: 0xffcc00, pele: PELES[4].cor })
    // detalhe escuro: capacete claro, para aparecer atrás do vidro
    expect(coresDoPiloto(PILOTO_PADRAO, { corpo: 1, detalhe: 0x1b1b1b }).capacete).toBe(CAPACETE_CLARO)
  })
  it("o que vier estragado volta ao padrão, e salvar e ler devolve o mesmo", () => {
    expect(normalizarPiloto({ macacao: 99, pele: -1 })).toEqual(PILOTO_PADRAO)
    expect(normalizarPiloto("lixo")).toEqual(PILOTO_PADRAO)
    const a = memoria()
    expect(lerPiloto(a)).toEqual(PILOTO_PADRAO)
    salvarPiloto({ macacao: 5, pele: 3 }, a)
    expect(lerPiloto(a)).toEqual({ macacao: 5, pele: 3 })
    a.m.set(CHAVE_PILOTO, "{quebrado")
    expect(lerPiloto(a)).toEqual(PILOTO_PADRAO)
  })
  it("na Garagem ele segura o capacete na mão", () => {
    const g = montarPiloto(0x111111, 0x00ff00, "parado", { pele: PELES[0].cor, capaceteNaMao: true })
    let phong = 0
    g.traverse((x) => { if (x instanceof Mesh && !(x.material instanceof MeshLambertMaterial)) phong++ })
    expect(phong).toBeGreaterThan(0) // o capacete (Phong) está na mão
  })
  it("com pele, o piloto está sem capacete: rosto na pele e boné na cor do detalhe", () => {
    const g = montarPiloto(0x111111, 0x00ff00, "parado", { pele: PELES[3].cor })
    expect(cores(g).has(PELES[3].cor)).toBe(true)
    expect(cores(g).has(0x00ff00)).toBe(true)
    // sem pele, o de sempre: capacete (Phong) e nada da pele
    expect(cores(montarPiloto(0x111111, 0x00ff00)).has(PELES[3].cor)).toBe(false)
  })
  it("no pódio, o jogador sobe com o traje dele e os rivais com o padrão", () => {
    const def = CARROS[0].def, visual = { ...VISUAL_PADRAO }
    const g = montarPodio([{ nome: "VOCÊ", def, visual, piloto: { macacao: 11, pele: 5 } }, { nome: "B", def, visual }])
    const [eu, outro] = g.userData.pilotos as ReturnType<typeof montarPiloto>[]
    expect(cores(eu).has(PELES[5].cor)).toBe(true)
    expect(cores(eu).has(PINTURAS[11].corpo)).toBe(true)
    expect(cores(outro).has(PELES[0].cor)).toBe(true)
  })
})
