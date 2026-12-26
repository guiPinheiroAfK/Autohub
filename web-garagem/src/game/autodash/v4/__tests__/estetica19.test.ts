// Estudo 19, frente 3: a estética de outro nível (rodas, kits, pinturas, envelope, neon, fumaça,
// ponteiras e placa). O que se prova aqui: a receita velha lê igual e monta o carro de hoje; com
// tudo ligado, nenhum carro da garagem passa de 15 chamadas e 5 mil triângulos; o rival sorteado
// fica nas 7 chamadas; e a física não sabe de nada disso.
import { beforeAll, describe, expect, it } from "vitest"
import { type BufferGeometry, type Group, type InstancedMesh, Matrix4, type Mesh, type MeshPhongMaterial, type Object3D, Scene, Vector3 } from "three"
import { CARRO_TESTE, novoCarro } from "../carro"
import { Particulas } from "../particulas3d"
import { PISTA_TESTE, montarPista } from "../pista"
import { GARAGEM } from "../carros"
import { montarCarro, posarRodas } from "../modelo"
import {
  ACABAMENTOS, ADESIVOS, ALARGADORES, AROS, ASAS, CAPOS, CHAVE_VISUAL, DIFUSORES, ENVELOPES, ESTETICA19_PADRAO, FAROIS, FUMACAS, KITS, LETRAS_PNEU, NEONS, PAINEIS,
  PARABRISAS, PARACHOQUES, PINTURAS, PLACA_MAX, PONTEIRAS, PRONTOS, SAIAS, SPLITTERS, TAMANHOS_ARO, VIDROS, VISUAL_PADRAO, type VisualCarro, CORES_PINCA, ALTURAS,
  estetica19, esteticaSorteada, kitDe, lerVisual, limparPlaca, normalizarVisual, salvarVisual, visualDeFabrica,
} from "../visual"

// a sombra, os adesivos, a placa e o envelope pintam num canvas: no Node basta um de mentira
beforeAll(() => {
  const base = { createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }), putImageData() {}, createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), measureText: () => ({ width: 10 }) }
  const ctx = new Proxy(base as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : () => {}), set: () => true })
  ;(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})

function armazem(inicial: Record<string, string> = {}) {
  const m = new Map(Object.entries(inicial))
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m }
}

/** Chamadas de desenho e triângulos do que está visível (como o renderer.info conta). */
function contar(raiz: Object3D) {
  let chamadas = 0, triangulos = 0
  const visivel = (o: Object3D | null): boolean => !o || (o.visible && visivel(o.parent))
  raiz.traverse((o) => {
    const m = o as Mesh
    if (!m.isMesh || !visivel(o)) return
    const geo = m.geometry as BufferGeometry
    const n = geo.index ? geo.index.count : geo.getAttribute("position").count
    chamadas += Array.isArray(m.material) ? geo.groups.length : 1
    triangulos += (n / 3) * ((m as InstancedMesh).isInstancedMesh ? (m as InstancedMesh).count : 1)
  })
  return { chamadas, triangulos }
}

/** Tudo ligado: as peças, os efeitos, a placa, o número no teto e os extras todos. */
const TUDO: Partial<VisualCarro> = {
  kit: 3, parachoque: 4, saias: 3, alargador: 4, splitter: 2, difusor: 3, capo: 2, adesivo: 5, numero: 88, painel: 5, parabrisa: 1, farol: 1, extras: 63,
  altura: 2, letraPneu: 1, vidro: 3, asa: 5, aro: 5, tamanhoAro: 3, corPinca: 1, neon: 2, ponteiras: 3, placa: "ABC1D23", envelope: 3, pinturaTeto: 4,
  corEnvelope: 6, acabamento: "flocos", fumaca: 2,
}
/** Os campos que mudam a geometria, com quantas opções cada um tem (a busca do pior caso anda por eles). */
const CAMPOS: [keyof VisualCarro, number][] = [
  ["aro", AROS.length], ["asa", ASAS.length], ["capo", CAPOS.length], ["kit", KITS.length], ["parachoque", PARACHOQUES.length], ["saias", SAIAS.length],
  ["alargador", ALARGADORES.length], ["splitter", SPLITTERS.length], ["difusor", DIFUSORES.length], ["adesivo", ADESIVOS.length], ["painel", PAINEIS.length],
  ["parabrisa", PARABRISAS.length], ["letraPneu", LETRAS_PNEU.length], ["ponteiras", PONTEIRAS.length], ["altura", ALTURAS.length], ["farol", FAROIS.length],
]

/** O pior caso de um carro: parte de tudo ligado e troca campo a campo pelo valor que mais pesa (duas voltas). */
function piorCaso(def: typeof CARRO_TESTE, fabrica: VisualCarro) {
  let v = normalizarVisual({ ...fabrica, ...TUDO })
  let pior = contar(montarCarro(def, v))
  for (let volta = 0; volta < 2; volta++) for (const [campo, n] of CAMPOS) for (let i = 0; i < n; i++) {
    const w = normalizarVisual({ ...v, [campo]: i }), c = contar(montarCarro(def, w))
    if (c.triangulos > pior.triangulos || c.chamadas > pior.chamadas) { v = w; pior = { chamadas: Math.max(c.chamadas, pior.chamadas), triangulos: Math.max(c.triangulos, pior.triangulos) } }
  }
  return { ...pior, v }
}

describe("a receita velha (estudo 19)", () => {
  it("lê igual: os campos novos não aparecem e valem o de fábrica", () => {
    // uma receita salva antes do estudo 19, como está no armazém de quem já jogava
    const velha = { forma: "cupe", pintura: 3, detalhe: 2, acabamento: "metalico", aro: 2, corAro: 1, asa: 1, kit: 2, capo: 1, adesivo: 3, numero: 12, equipe: -1, painel: 2, parabrisa: 1, farol: 0, extras: 5, altura: 1, letraPneu: 1, vidro: 2 }
    const a = armazem({ [CHAVE_VISUAL]: JSON.stringify({ v: 1, carros: { [GARAGEM[0].id]: velha } }) })
    const lida = lerVisual(GARAGEM[0].id, a)
    expect(normalizarVisual(lida)).toEqual(normalizarVisual({ ...velha, forma: lida.forma }))
    for (const k of Object.keys(ESTETICA19_PADRAO)) expect(normalizarVisual(lida)).not.toHaveProperty(k)
    expect(estetica19(lida)).toEqual(ESTETICA19_PADRAO)
    // e o de fábrica, escrito por extenso, normaliza para a mesma receita (salva sem os campos novos)
    expect(normalizarVisual({ ...velha, ...ESTETICA19_PADRAO })).toEqual(normalizarVisual(velha))
    salvarVisual(GARAGEM[0].id, { ...lida, ...ESTETICA19_PADRAO }, a)
    expect(JSON.parse(a.m.get(CHAVE_VISUAL)!).carros[GARAGEM[0].id]).toEqual(normalizarVisual(velha))
  })

  it("monta o carro de hoje: nada novo na cena, a tinta de sempre, a fumaça branca", () => {
    for (const c of GARAGEM) {
      const v = visualDeFabrica(c.id), g = montarCarro(c.def, v), extenso = montarCarro(c.def, { ...v, ...ESTETICA19_PADRAO })
      expect(contar(extenso)).toEqual(contar(g))
      expect(g.userData.pincas).toBeUndefined()
      expect(g.userData.neon).toBeUndefined()
      expect(g.userData.corFumaca).toBeNull()
      const tinta = (g.userData.pintura as { tinta: MeshPhongMaterial }).tinta
      expect(tinta.userData.pinta).toBeUndefined() // sem envelope, teto, perolizado, flocos nem adesivo: o shader de antes
    }
  })

  it("o kit de cada peça 'Do kit' é o do bodykit, como era", () => {
    for (let k = 0; k < KITS.length; k++) {
      const kit = kitDe({ ...VISUAL_PADRAO, kit: k }), K = KITS[k]
      expect(kit).toEqual({ labio: K.labio, canard: K.canard, saia: K.saia ? 1 : 0, alarga: K.alarga, difusor: K.difusor ? 1 : 0 })
    }
    // cada peça avulsa vence o kit
    expect(kitDe({ ...VISUAL_PADRAO, kit: 3, parachoque: 1, saias: 1, alargador: 1, difusor: 1 })).toEqual({ labio: 0, canard: false, saia: 0, alarga: 0, difusor: 0 })
  })

  it("os prontos novos são válidos e o de fábrica sobrepõe o que eles não têm", () => {
    for (const p of PRONTOS) expect(normalizarVisual({ ...VISUAL_PADRAO, ...ESTETICA19_PADRAO, ...p.visual })).toEqual(normalizarVisual({ ...VISUAL_PADRAO, ...p.visual }))
    expect(PRONTOS.some((p) => (p.visual as Partial<VisualCarro>).placa)).toBe(true)
  })
})

describe("as opções novas", () => {
  it("tabelas com o de fábrica no índice 0 (ou -1) e o cromado com nome de cromado", () => {
    expect(TAMANHOS_ARO[0].cresce).toBe(0)
    expect(CORES_PINCA[0].cor).toBeNull()
    expect(NEONS[0].cor).toBeNull()
    expect(FUMACAS[0].cor).toBeNull()
    expect(PONTEIRAS[0].saidas).toBe(0)
    expect(ENVELOPES[0].id).toBe("nenhum")
    expect(AROS).toHaveLength(8)
    expect(ASAS.length).toBeGreaterThanOrEqual(8)
    expect(ACABAMENTOS.map((a) => a.id)).toEqual(expect.arrayContaining(["perolizado", "cromo", "flocos", "fosco"]))
    expect(VIDROS.length).toBeGreaterThanOrEqual(6)
  })

  it("a placa: maiúsculas, letras e números, até 7", () => {
    expect(limparPlaca("abc-1d23")).toBe("ABC1D23")
    expect(limparPlaca("ab c!!12345678")).toBe("ABC12345678".slice(0, PLACA_MAX))
    expect(limparPlaca(42)).toBe("")
    expect(normalizarVisual({ ...VISUAL_PADRAO, placa: "  " })).not.toHaveProperty("placa")
    expect(normalizarVisual({ ...VISUAL_PADRAO, placa: "dsh2412" }).placa).toBe("DSH2412")
  })

  it("fora da faixa volta ao de fábrica, sem erro", () => {
    const v = normalizarVisual({ ...VISUAL_PADRAO, tamanhoAro: 99, corPinca: -3, neon: 1.5, fumaca: NaN, ponteiras: "4", envelope: ENVELOPES.length, pinturaTeto: -2 } as unknown as VisualCarro)
    expect(estetica19(v)).toEqual(ESTETICA19_PADRAO)
  })

  it("a cor da fumaça vai no carro montado (particulas3d.ts lê dela)", () => {
    for (let k = 1; k < FUMACAS.length; k++) expect(montarCarro(CARRO_TESTE, { ...VISUAL_PADRAO, fumaca: k }).userData.corFumaca).toEqual(FUMACAS[k].cor)
    expect(montarCarro(CARRO_TESTE, { ...VISUAL_PADRAO, fumaca: 3 }, "fantasma").userData.corFumaca).toBeNull()
  })

  it("a fumaça do burnout sai na cor da receita (o render passa o carro montado a cada quadro)", () => {
    const pt = new Particulas(new Scene(), montarPista(PISTA_TESTE), null, 0x111111), c = novoCarro(CARRO_TESTE)
    const priv = pt as unknown as { fumacaVida: Float32Array; fumacaTom: Float32Array }
    const tons = () => [...priv.fumacaVida].flatMap((v, k) => (v > 0 ? [[...priv.fumacaTom.slice(k * 3, k * 3 + 3)]] : []))
    pt.vaporDoEscape(c, montarCarro(CARRO_TESTE, { ...VISUAL_PADRAO, fumaca: 4 }), 1 / 60)
    c.girando = true; c.vRoda = 14; c.vx = 0
    pt.soltarFumaca(c, 1 / 60, 0)
    expect(tons().length).toBeGreaterThan(0)
    for (const t of tons()) t.forEach((x, k) => expect(x).toBeCloseTo(FUMACAS[4].cor![k], 5))
    // de volta à branca de sempre
    pt.tingirFumaca(c, null)
    for (let n = 0; n < 400; n++) pt.soltarFumaca({ ...c, girando: false } as typeof c, 1 / 60, 0)
    pt.soltarFumaca(c, 1 / 60, 0)
    expect(tons().some((t) => t[0] > 0.9 && t[1] > 0.9)).toBe(true)
  })

  it("a pintura nova liga o shader da tinta; o neon, a pinça e a placa entram na cena", () => {
    for (const v of [{ envelope: 2 }, { pinturaTeto: 3 }, { acabamento: "perolizado" }, { acabamento: "flocos" }] as Partial<VisualCarro>[]) {
      const g = montarCarro(CARRO_TESTE, { ...VISUAL_PADRAO, ...v })
      expect((g.userData.pintura as { tinta: MeshPhongMaterial }).tinta.userData.pinta).toBeDefined()
    }
    const g = montarCarro(CARRO_TESTE, { ...VISUAL_PADRAO, neon: 3, corPinca: 2, placa: "AUTO1" })
    expect(g.userData.neon).toBeDefined()
    expect(g.userData.pincas).toBeDefined()
    let placa = false
    g.traverse((o) => { if (o.userData.decalques) placa = true })
    expect(placa).toBe(true)
  })

  it("a roda só tem desenho na face de fora: as da esquerda vão viradas e a pinça fica parada no cubo", () => {
    const g = montarCarro(CARRO_TESTE, { ...VISUAL_PADRAO, corPinca: 1 }) as Group
    const malha = g.userData.malhaRodas as InstancedMesh, pincas = g.userData.pincas as InstancedMesh, m = new Matrix4(), fora = new Vector3()
    for (const giro of [0, 1.3, 4]) {
      posarRodas(g, 0, giro)
      for (let i = 0; i < 4; i++) {
        malha.getMatrixAt(i, m); fora.set(0, 0, 1).transformDirection(m)
        expect(Math.sign(fora.z)).toBe(i % 2 ? 1 : -1) // a face +z da roda aponta para fora do carro
        pincas.getMatrixAt(i, m); fora.set(1, 0, 0).transformDirection(m)
        expect(fora.x).toBeCloseTo(1, 5) // a pinça não gira com a roda
      }
    }
    // as duas do mesmo eixo rolam para o mesmo lado: um ponto no alto da roda anda igual nas duas
    posarRodas(g, 0, 0.2)
    const topo = (i: number) => { malha.getMatrixAt(i, m); return new Vector3(0, 0.3, 0).applyMatrix4(m).x - new Vector3().setFromMatrixPosition(m).x }
    expect(topo(0)).toBeCloseTo(topo(1), 6)
  })
})

describe("orçamento (estudo 19)", () => {
  it("o pior caso de cada carro da garagem, com tudo ligado: ≤ 15 chamadas e ≤ 5 mil triângulos", () => {
    const antes = JSON.stringify(CARRO_TESTE)
    const medidas: string[] = []
    for (const c of GARAGEM) {
      const p = piorCaso(c.def, visualDeFabrica(c.id))
      medidas.push(`${c.id} ${p.chamadas}/${p.triangulos}`)
      expect(p.chamadas, c.id).toBeLessThanOrEqual(15)
      expect(p.triangulos, c.id).toBeLessThanOrEqual(5000)
    }
    if (process.env.MOSTRAR) console.log("pior caso (chamadas/triângulos):", medidas.join(", "))
    expect(JSON.stringify(CARRO_TESTE)).toBe(antes) // a física não sabe da estética
  }, 240_000)

  it("o rival com a estética sorteada: ≤ 7 chamadas, a mesma semente dá o mesmo carro", () => {
    for (let k = 0; k < 40; k++) {
      const e = esteticaSorteada(k)
      expect(esteticaSorteada(k)).toEqual(e)
      expect(normalizarVisual(e as VisualCarro)).toEqual(e)
      const c = GARAGEM[k % GARAGEM.length]
      for (const extra of [{}, { painel: 5, numero: 33 }, { adesivo: 5, numero: 9 }] as Partial<VisualCarro>[]) {
        const v = { ...visualDeFabrica(c.id), ...e, ...extra, forma: visualDeFabrica(c.id).forma }
        expect(contar(montarCarro(c.def, v, "rival")).chamadas, `${c.id} ${k}`).toBeLessThanOrEqual(7)
      }
    }
    // variado de verdade: aros, acabamentos e neon diferentes entre os 40
    const sorteios = Array.from({ length: 40 }, (_, k) => esteticaSorteada(k))
    expect(new Set(sorteios.map((e) => e.aro)).size).toBeGreaterThan(4)
    expect(new Set(sorteios.map((e) => e.acabamento)).size).toBeGreaterThan(3)
    expect(sorteios.some((e) => e.neon)).toBe(true)
  })

  it("mesmo com tudo ligado no rival (sem placa nem pinça), ≤ 7 chamadas", () => {
    for (const c of GARAGEM) {
      const v = normalizarVisual({ ...visualDeFabrica(c.id), ...TUDO, painel: 0 })
      expect(contar(montarCarro(c.def, v, "rival")).chamadas, c.id).toBeLessThanOrEqual(7)
    }
  })

  it("a pintura e as cores não mudam a geometria", () => {
    const base = contar(montarCarro(CARRO_TESTE, VISUAL_PADRAO))
    for (let p = 0; p < PINTURAS.length; p += 3) for (const ac of ACABAMENTOS) {
      const v = { ...VISUAL_PADRAO, pintura: p, acabamento: ac.id, corAro: p % 9, fumaca: p % FUMACAS.length }
      expect(contar(montarCarro(CARRO_TESTE, v)).triangulos).toBe(base.triangulos)
    }
  })
})
