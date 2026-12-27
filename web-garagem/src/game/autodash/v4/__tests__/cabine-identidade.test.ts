// A identidade de cada cabine (dono, 26/12: "todos parecem iguais, nem o símbolo da marca
// fictícia existe e muito menos uma identidade"): a fábrica, o jeito da cabine pela época, o
// emblema no volante e no painel, o atlas de desenhos, e tudo sem chamada a mais.
import { beforeAll, describe, expect, it } from "vitest"
import { type BufferAttribute, Mesh, MeshLambertMaterial, type Object3D } from "three"
import { ATLAS, IDENTIDADES, atlasDaCabine, corDaCostura, desenharAtlas, uvDe } from "../cabine-estilos"
import { type Cabine, cabineDe, montarCabine } from "../cabine3d"
import { CARROS, GARAGEM } from "../carros"
import { MARCAS, MARCA_DO_CARRO, desenharEmblema, marcaDe } from "../emblemas"
import { type LeituraPainel, desenharFundoDoPainel, desenharPainel } from "../painel3d"

/** Um canvas de mentira que guarda os textos escritos (no Node não há canvas). */
const escritos: string[] = []
function ctxFalso() {
  const base: Record<string, unknown> = {
    fillText: (t: string) => { escritos.push(t) },
    measureText: (t: string) => ({ width: t.length * 8 }),
    createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }),
    arc() {},
  }
  return new Proxy(base, { get: (o, k) => (k in o ? o[k as string] : () => {}), set: () => true }) as unknown as CanvasRenderingContext2D
}

beforeAll(() => {
  ;(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctxFalso() }) }
})

const malhas = (g: Object3D) => { const m: Mesh[] = []; g.traverse((o) => { if (o instanceof Mesh) m.push(o) }); return m }

describe("as marcas", () => {
  it("todo carro é de uma fábrica inventada, e cada fábrica tem emblema próprio", () => {
    for (const c of GARAGEM) expect(MARCAS[MARCA_DO_CARRO[c.id]], c.id).toBeDefined()
    const emblemas = Object.values(MARCAS).map((m) => [m.forma, m.enfeite, m.letra, m.fundo, m.cor].join())
    expect(new Set(emblemas).size).toBe(emblemas.length)
    const nomes = Object.values(MARCAS).map((m) => m.nome)
    expect(new Set(nomes).size).toBe(nomes.length)
    // as famílias: os de rali, os muscle, os protótipos e os GTs de giro alto da mesma casa
    expect(marcaDe("hayate")).toBe(marcaDe("oni"))
    expect(marcaDe("carcara")).toBe(marcaDe("tormenta"))
    expect(marcaDe("zenite")).toBe(marcaDe("estrela"))
    expect(marcaDe("taifu")).not.toBe(marcaDe("kitsune"))
  })

  it("o emblema escreve a letra da marca", () => {
    for (const m of Object.values(MARCAS)) {
      escritos.length = 0
      desenharEmblema(ctxFalso(), m, 64, 64, 58)
      expect(escritos, m.id).toContain(m.letra)
    }
  })
})

describe("o jeito de cada cabine", () => {
  it("cada carro tem o seu, pela época e pelo tipo", () => {
    for (const c of CARROS) expect(IDENTIDADES[c.id], c.id).toBeDefined()
    const jeito = (id: string) => IDENTIDADES[id].jeito
    for (const id of ["raijin", "hayate", "kitsune", "taifu", "oni", "faisca"]) expect(jeito(id), id).toBe("rua90")
    for (const id of ["carcara", "tormenta", "tropeiro", "vaqueiro"]) expect(jeito(id), id).toBe("muscle")
    for (const id of ["sucuarana", "brasa", "cangaceiro"]) expect(jeito(id), id).toBe("gt")
    for (const id of ["zenite", "estrela"]) expect(jeito(id), id).toBe("corrida")
    // os de drift têm o freio de mão hidráulico; o relógio do turbo só nos turbo
    expect(IDENTIDADES.taifu.freio).toBe("hidraulico")
    expect(IDENTIDADES.kitsune.freio).toBe("hidraulico")
    expect(IDENTIDADES.faisca.manometro).toBe(false)
  })

  it("o quadro de instrumentos combina com o jeito, e a cabine sabe a marca e o nome do carro", () => {
    const quadro = { rua90: "tres", muscle: "muscle", gt: "tft", corrida: "barra" } as const
    for (const c of GARAGEM) {
      const cab = cabineDe(c.def)
      expect(cab.instrumentos.estilo, c.id).toBe(quadro[cab.ident.jeito])
      expect(cab.marca, c.id).toBe(marcaDe(c.id))
      expect(cab.modelo, c.id).toBe(c.nome)
    }
  })

  it("nenhum par de carros da mesma marca tem a cabine igual", () => {
    const chave = (id: string) => { const c = cabineDe(GARAGEM.find((x) => x.id === id)!.def); return JSON.stringify([c.ident, c.instrumentos, c.banco, c.aro]) }
    const porMarca = new Map<string, string[]>()
    for (const c of GARAGEM) porMarca.set(MARCA_DO_CARRO[c.id], [...(porMarca.get(MARCA_DO_CARRO[c.id]) ?? []), chave(c.id)])
    for (const [m, ks] of porMarca) expect(new Set(ks).size, m).toBe(ks.length)
  })
})

describe("o atlas e a cabine montada", () => {
  it("cada carro monta com o atlas dele no material das peças, o emblema no volante e no letreiro, em 10 malhas", () => {
    for (const c of GARAGEM) {
      const g = montarCabine(c.def), cab = g.userData.cabine as Cabine
      expect(g.userData.atlas, c.id).toBeTruthy()
      const ms = malhas(g)
      expect(ms.length, c.id).toBeLessThanOrEqual(10)
      const fixa = ms[0], mat = fixa.material as MeshLambertMaterial
      expect(mat.map, c.id).toBe(g.userData.atlas.mapa)
      expect(mat.emissiveMap, c.id).toBe(g.userData.atlas.brilho)
      // o miolo do volante lê a região do emblema; o painel, a do letreiro
      const lê = (m: Mesh, r: Parameters<typeof uvDe>[0]) => {
        const [u0, v0, u1, v1] = uvDe(r), uv = m.geometry.getAttribute("uv") as BufferAttribute
        for (let k = 0; k < uv.count; k++) if (uv.getX(k) >= u0 && uv.getX(k) <= u1 && uv.getY(k) >= v0 && uv.getY(k) <= v1) return true
        return false
      }
      const volante = g.userData.volante as Object3D, doVolante = volante.children.find((o): o is Mesh => o instanceof Mesh)!
      expect(lê(doVolante, "emblema"), c.id).toBe(true)
      expect(lê(fixa, "letreiro"), c.id).toBe(true)
      if (cab.ident.pingente) expect(lê(fixa, "pingente"), c.id).toBe(true)
      // todo UV dentro do atlas
      for (const m of ms) {
        const uv = m.geometry.getAttribute("uv") as BufferAttribute | undefined
        if (!uv || m.material !== mat) continue
        for (let k = 0; k < uv.count; k++) { expect(uv.getX(k)).toBeGreaterThanOrEqual(0); expect(uv.getX(k)).toBeLessThanOrEqual(1) }
      }
    }
  })

  it("um atlas por carro (o mesmo carro, a mesma cor: o mesmo atlas)", () => {
    const a = montarCabine(GARAGEM.find((c) => c.id === "taifu")!.def).userData.atlas
    const b = montarCabine(GARAGEM.find((c) => c.id === "taifu")!.def).userData.atlas
    const k = montarCabine(GARAGEM.find((c) => c.id === "kitsune")!.def).userData.atlas
    expect(a).toBe(b)
    expect(a).not.toBe(k)
  })

  it("o atlas escreve a marca, o carro, os adesivos e a grade do câmbio (H com a ré, ou + e − no sequencial)", () => {
    const dados = (id: string, sequencial: boolean, marchas: number) => {
      const c = GARAGEM.find((x) => x.id === id)!, cab = cabineDe(c.def)
      return { marca: cab.marca, modelo: cab.modelo, ident: cab.ident, banco: cab.banco, forro: cab.forro, destaque: cab.destaque, aro: cab.aro, faixa: cab.faixa, corpo: 0xd11a2a, luz: cab.instrumentos.luz, marchas, sequencial }
    }
    escritos.length = 0
    desenharAtlas(ctxFalso(), ctxFalso(), dados("raijin", false, 6))
    expect(escritos).toEqual(expect.arrayContaining(["KAGURA", "RAIJIN", "BITURBO", "K", "1", "6", "R", "TURBO"]))
    escritos.length = 0
    desenharAtlas(ctxFalso(), ctxFalso(), dados("sucuarana", true, 7))
    expect(escritos).toEqual(expect.arrayContaining(["ÍGNEA", "SUÇUARANA", "+", "−", "N"]))
    expect(escritos).not.toContain("R")
    expect(ATLAS.lado).toBe(512)
    expect(atlasDaCabine("x", dados("oni", false, 5))).toBeTruthy()
  })

  it("a costura pega a cor da lataria, menos quando ela some no banco", () => {
    expect(corDaCostura({ corpo: 0xf2c014, banco: 0x111111, destaque: 0x9ca3af })).toBe(0xf2c014)
    expect(corDaCostura({ corpo: 0x161616, banco: 0x111111, destaque: 0x9ca3af })).toBe(0x9ca3af)
  })
})

describe("os quadros de instrumentos", () => {
  const l: LeituraPainel = { rpm: 6500, corte: 7500, kmh: 142, marcha: "4", abs: false, tc: true, pisca: false }
  it("cada estilo desenha a marca no fundo e a marcha e a velocidade por cima", () => {
    const marca = { marca: MARCAS.takane, modelo: "TAIFU" }
    for (const estilo of ["tres", "muscle", "tft", "barra", "arco"] as const) {
      escritos.length = 0
      const tema = { estilo, luz: "#fbbf24", fundo: "#0b0b0d", numeros: "#fde68a" }
      desenharFundoDoPainel(ctxFalso(), tema, marca, l.corte)
      expect(escritos, estilo).toContain("TAKANE")
      escritos.length = 0
      desenharPainel(ctxFalso(), l, tema, marca, {} as CanvasImageSource)
      expect(escritos, estilo).toEqual(expect.arrayContaining(["4", "142"]))
    }
  })
})

describe("o carro preparado na garagem", () => {
  it("o ZÊNITE com peças (id `-prep…`) e com asa de acerto ainda ganha a cabine e a marca dele (dono, 27/12)", async () => {
    const { carroDaFisica, GARAGEM } = await import("../carros")
    const { cabineDe } = await import("../cabine3d")
    const z = GARAGEM.find((g) => g.id === "zenite")!
    for (const def of [z.def, ...z.acertos.map((a) => a.def)]) {
      const prep = { ...def, id: `${def.id}-prep11111` }
      expect(carroDaFisica(prep)?.id).toBe("zenite")
      const cab = cabineDe(prep)
      expect(cab.estilo).toBe("prototipo")
      expect(cab.marca.id).toBe("celere")
    }
  })
})
