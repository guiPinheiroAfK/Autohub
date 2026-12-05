// Receita do desenho (visual.ts) e carro montado por ela (modelo.ts): o que fica salvo,
// a leitura tolerante, a física intocada e as chamadas de desenho por carro (estudo 04,
// passo 4: jogador ≤ 15 e 5 mil triângulos, rival ≤ 8 contando o nome que o render3d põe).
import { beforeAll, describe, expect, it } from "vitest"
import { type BufferGeometry, Color, type Group, type InstancedMesh, Matrix4, type Mesh, type Object3D } from "three"
import { CARRO_TESTE } from "../carro"
import { acenderFreio, montarCarro, pintar, posarRodas } from "../modelo"
import {
  CHAVE_PINTURA_ANTIGA, CHAVE_VISUAL, CORES, CUPE, ID_CARRO_PADRAO, PINTURAS, VISUAL_PADRAO, formaDe, lerVisual, normalizarVisual, salvarVisual,
} from "../visual"

// a sombra do carro pinta as manchas num canvas: no Node basta um canvas de mentira
beforeAll(() => {
  const ctx = { createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }), putImageData() {} }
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

describe("receita do visual", () => {
  it("o padrão é o cupê de hoje com a primeira pintura", () => {
    expect(VISUAL_PADRAO).toEqual({ forma: "cupe", pintura: 0 })
    expect(formaDe(VISUAL_PADRAO)).toBe(CUPE)
    expect(lerVisual(ID_CARRO_PADRAO, armazem())).toEqual(VISUAL_PADRAO)
  })

  it("salva na chave nova, por carro, sem mexer nos outros carros", () => {
    const a = armazem()
    salvarVisual("carcara", { forma: "cupe", pintura: 3 }, a)
    salvarVisual("tormenta", { forma: "cupe", pintura: 5 }, a)
    expect(JSON.parse(a.m.get(CHAVE_VISUAL)!)).toEqual({ v: 1, carros: { carcara: { forma: "cupe", pintura: 3 }, tormenta: { forma: "cupe", pintura: 5 } } })
    expect(lerVisual("carcara", a).pintura).toBe(3)
    expect(lerVisual("tormenta", a).pintura).toBe(5)
    expect(a.m.has(CHAVE_PINTURA_ANTIGA)).toBe(false)
  })

  it("traz a pintura da chave antiga enquanto não houver a nova", () => {
    expect(lerVisual("carcara", armazem({ [CHAVE_PINTURA_ANTIGA]: "4" })).pintura).toBe(4)
    const a = armazem({ [CHAVE_PINTURA_ANTIGA]: "4" })
    salvarVisual("carcara", { forma: "cupe", pintura: 6 }, a)
    expect(lerVisual("carcara", a).pintura).toBe(6)
  })

  it("dado ausente, corrompido ou fora da faixa carrega o padrão sem erro", () => {
    for (const bruto of ["{", "null", "42", '{"v":1,"carros":7}', '{"v":1,"carros":{"carcara":{"forma":"nave","pintura":99}}}', '{"v":1,"carros":{"carcara":{"pintura":-1}}}', '{"v":1,"carros":{"carcara":{"pintura":1.5}}}'])
      expect(lerVisual("carcara", armazem({ [CHAVE_VISUAL]: bruto }))).toEqual(VISUAL_PADRAO)
    for (const antiga of ["x", "-2", "8", "2.5", ""]) expect(lerVisual("carcara", armazem({ [CHAVE_PINTURA_ANTIGA]: antiga }))).toEqual(VISUAL_PADRAO)
    expect(normalizarVisual({ forma: "cupe", pintura: PINTURAS.length - 1, sobra: 1 })).toEqual({ forma: "cupe", pintura: PINTURAS.length - 1 })
    const quebrado = { getItem: () => { throw new Error("bloqueado") }, setItem: () => { throw new Error("cheio") } }
    expect(lerVisual("carcara", quebrado)).toEqual(VISUAL_PADRAO)
    expect(() => salvarVisual("carcara", VISUAL_PADRAO, quebrado)).not.toThrow()
  })
})

describe("carro montado pela receita", () => {
  it("a física não muda com o visual", () => {
    const antes = JSON.stringify(CARRO_TESTE)
    for (let p = 0; p < PINTURAS.length; p++) montarCarro(CARRO_TESTE, { forma: "cupe", pintura: p })
    montarCarro(CARRO_TESTE, VISUAL_PADRAO, "rival"); montarCarro(CARRO_TESTE, VISUAL_PADRAO, "fantasma")
    expect(JSON.stringify(CARRO_TESTE)).toBe(antes)
  })

  it("jogador: ≤ 15 chamadas e ≤ 5 mil triângulos, com a chama acesa ou não; mesmos triângulos de antes da junção", () => {
    const g = montarCarro(CARRO_TESTE, VISUAL_PADRAO, "jogador")
    const apagada = contar(g)
    expect(apagada.chamadas).toBe(8)
    expect(apagada.triangulos).toBe(1364) // o carro de 30 malhas tinha 1.350 triângulos à vista; a sombra em duas camadas de 2 × 2 células (B3) tem 14 a mais
    for (const m of g.userData.chamas as Mesh[]) m.visible = true
    const acesa = contar(g)
    expect(acesa.chamadas).toBeLessThanOrEqual(15)
    expect(acesa.triangulos).toBeLessThanOrEqual(5000)
  })

  it("rival: ≤ 7 chamadas (+ o nome = 8); fantasma: 2", () => {
    expect(contar(montarCarro(CARRO_TESTE, { forma: "cupe", pintura: 2 }, "rival")).chamadas).toBeLessThanOrEqual(7)
    expect(contar(montarCarro(CARRO_TESTE, VISUAL_PADRAO, "fantasma")).chamadas).toBe(2)
  })

  it("câmera de dentro: some a carroceria, ficam os retrovisores", () => {
    const g = montarCarro(CARRO_TESTE)
    const chassi = g.userData.chassi as Group, carroceria = g.userData.carroceria as Object3D[]
    const retro = chassi.children.filter((o) => o.userData.retrovisor)
    expect(retro).toHaveLength(1)
    expect(carroceria).not.toContain(retro[0])
    expect(carroceria).not.toContain((g.userData.chamas as Mesh[])[0])
    expect(carroceria.length).toBe(chassi.children.length - 2)
  })

  it("rodas: a malha instanciada segue o pivô (esterço) e a roda (giro)", () => {
    const g = montarCarro(CARRO_TESTE)
    posarRodas(g, 0.3, 1.7)
    const pivos = g.userData.pivos as Object3D[], rodas = g.userData.rodas as Object3D[], malha = g.userData.malhaRodas as InstancedMesh
    expect(pivos[0].rotation.y).toBe(0.3); expect(pivos[2].rotation.y).toBe(0)
    const m = new Matrix4(), esperado = new Matrix4()
    for (let i = 0; i < 4; i++) {
      malha.getMatrixAt(i, m)
      esperado.multiplyMatrices(pivos[i].matrix, rodas[i].matrix)
      m.elements.forEach((v, k) => expect(v).toBeCloseTo(esperado.elements[k], 6)) // a matriz da instância é float32
      expect(rodas[i].rotation.z).toBe(1.7)
    }
    expect(g.userData.raioRoda).toBe(CUPE.roda.raio)
  })

  it("luz de freio acende e apaga só as lanternas; a pintura troca sem remontar", () => {
    const g = montarCarro(CARRO_TESTE)
    const l = g.userData.luz as { geo: BufferGeometry; ini: number; fim: number }
    const cor = l.geo.getAttribute("color"), c = new Color()
    const em = (i: number) => c.setRGB(cor.getX(i), cor.getY(i), cor.getZ(i)).getHex()
    expect(em(l.ini)).toBe(CORES.lanterna); expect(em(0)).toBe(CORES.farol)
    acenderFreio(g, true)
    expect(em(l.ini)).toBe(CORES.lanternaAcesa); expect(em(l.fim - 1)).toBe(CORES.lanternaAcesa); expect(em(l.ini - 1)).toBe(CORES.farol)
    acenderFreio(g, false)
    expect(em(l.fim - 1)).toBe(CORES.lanterna)
    pintar(g, 3)
    const p = g.userData.pintura as { tinta: { color: Color }; detalhe: { color: Color } }
    expect(p.tinta.color.getHex()).toBe(PINTURAS[3].corpo)
    expect(p.detalhe.color.getHex()).toBe(PINTURAS[3].detalhe)
  })
})
