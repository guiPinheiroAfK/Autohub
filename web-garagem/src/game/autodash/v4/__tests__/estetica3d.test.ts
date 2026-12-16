// A estética por disciplina (estudo 14-estetica.md, 16/12): as peças acham o lugar na geometria
// do próprio carro, cabem no orçamento e a receita velha continua valendo.
import { beforeAll, describe, expect, it } from "vitest"
import { BoxGeometry, type Group, type InstancedMesh, type Mesh, type Object3D } from "three"
import { GARAGEM } from "../carros"
import { faixaNoVidro, tetoDe } from "../estetica3d"
import { montarCarro, posarRodas, superficieDaMalha } from "../modelo"
import { pecasDaMalha } from "../malha"
import { ALTURAS, CAPOS, EXTRAS, KITS, PRONTOS, VISUAL_PADRAO, formaDoCarro, normalizarVisual, temExtra, visualDeFabrica } from "../visual"

beforeAll(() => {
  const base = { createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }), putImageData() {}, createLinearGradient: () => ({ addColorStop() {} }), measureText: () => ({ width: 10 }) }
  const ctx = new Proxy(base as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : () => {}), set: () => true })
  ;(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})

function triangulos(g: Object3D) {
  let n = 0
  g.traverse((o) => {
    const m = o as Mesh
    if (!m.isMesh) return
    const p = m.geometry.getAttribute("position").count, i = m.geometry.index?.count
    n += ((i ?? p) / 3) * ((m as InstancedMesh).isInstancedMesh ? (m as InstancedMesh).count : 1)
  })
  return n
}

describe("estética por disciplina", () => {
  it("a receita velha (sem os campos novos) lê com tudo de fábrica", () => {
    const velha = { forma: "cupe", pintura: 2, detalhe: -1, acabamento: "fosco", aro: 1, corAro: 0, asa: 0, kit: 0, capo: 0, adesivo: 0, numero: 7, equipe: -1 }
    expect(normalizarVisual(velha)).toEqual({ ...velha, painel: 0, parabrisa: 0, farol: 0, extras: 0, altura: 0, letraPneu: 0, vidro: 0 })
    expect(normalizarVisual({ ...velha, extras: 999, painel: 40 })).toMatchObject({ extras: 0, painel: 0 })
  })

  it("os extras somam bits e cada um é lido sozinho", () => {
    const v = { ...VISUAL_PADRAO, extras: 1 | 8 }
    expect(temExtra(v, "lameiros")).toBe(true)
    expect(temExtra(v, "barbatana")).toBe(true)
    expect(temExtra(v, "faroletes")).toBe(false)
    expect(new Set(EXTRAS.map((e) => e.bit)).size).toBe(EXTRAS.length)
  })

  it("a faixa do para-brisa fica só no alto do vidro da frente", () => {
    // um para-brisa inclinado de 1 m de altura e um vidro de lado (que não entra)
    const frente = new BoxGeometry(0.02, 1, 1.2).rotateZ(-0.6).translate(1, 1, 0)
    const f = faixaNoVidro(frente, 0xffffff, 0.25)!
    expect(f).not.toBeNull()
    f.computeBoundingBox(); frente.computeBoundingBox()
    const alto = frente.boundingBox!.max.y, baixo = frente.boundingBox!.min.y
    expect(f.boundingBox!.min.y).toBeGreaterThan(alto - (alto - baixo) * 0.26)
    expect(faixaNoVidro(new BoxGeometry(0.5, 0.01, 0.5), 0xffffff)).toBeNull() // vidro deitado não é para-brisa
  })

  it("o teto é o alto do carro, perto do meio", () => {
    const t = tetoDe([new BoxGeometry(4, 1, 1.8).translate(0, 0.5, 0), new BoxGeometry(1.6, 0.4, 1.2).translate(-0.2, 1.2, 0)])!
    expect(t.y).toBeCloseTo(1.4, 5)
    expect(t.x).toBeCloseTo(-0.2, 5)
  })

  it("as peças novas, todas juntas, custam pouco e o carro de fábrica com elas fica em 5000 triângulos", () => {
    for (const c of GARAGEM) {
      const f = visualDeFabrica(c.id), base = triangulos(montarCarro(c.def, f))
      const tudo = triangulos(montarCarro(c.def, { ...f, parabrisa: 1, farol: 1, extras: 31, altura: 2, letraPneu: 1, vidro: 3 }))
      expect(tudo - base, c.id).toBeLessThan(650)
      expect(tudo, c.id).toBeLessThan(5000)
      // e todo estilo monta (sem erro) em todo carro
      for (const p of PRONTOS.filter((x) => x.disciplina)) expect(montarCarro(c.def, { ...p.visual, forma: formaDoCarro(c.id) }).children.length).toBeGreaterThan(0)
    }
  })

  it("a altura move só o desenho do chassi, e o stance tomba as rodas para dentro", () => {
    const def = GARAGEM[0].def, base = visualDeFabrica(GARAGEM[0].id)
    const stance = montarCarro(def, { ...base, altura: 2 }) as Group, rali = montarCarro(def, { ...base, altura: 3 }) as Group
    expect((stance.userData.chassi as Group).position.y).toBeCloseTo(ALTURAS[2].dy, 5)
    expect((rali.userData.chassi as Group).position.y).toBeGreaterThan(0)
    posarRodas(stance, 0, 0)
    const pivos = stance.userData.pivos as Object3D[]
    // esquerda (-z) e direita tombam para lados opostos, com a cambagem do stance
    expect(Math.abs(pivos[0].rotation.x)).toBeCloseTo(ALTURAS[2].cambagem, 5)
    expect(Math.sign(pivos[0].rotation.x)).toBe(-Math.sign(pivos[1].rotation.x))
  })

  it("De fábrica é a cor do carro com tudo padrão", () => {
    const v = visualDeFabrica("tormenta")
    expect(v).toMatchObject({ forma: formaDoCarro("tormenta"), painel: 0, extras: 0, altura: 0, equipe: -1 })
  })

  it("nos carros de malha, o lábio, o capô e as faixas assentam na lataria do modelo (dono 16/12)", () => {
    const tempo = KITS.findIndex((k) => k.id === "ataque"), tomada = CAPOS.findIndex((c) => c.id === "tomada")
    for (const c of GARAGEM) {
      const f = formaDoCarro(c.id)
      if (!f.malha) continue
      const ml = pecasDaMalha(f.malha, c.def.a, c.def.b, c.def.largura)
      let frente = -Infinity, tras = Infinity
      const p = ml.tinta!.getAttribute("position")
      for (let k = 0; k < p.count; k++) { frente = Math.max(frente, p.getX(k)); tras = Math.min(tras, p.getX(k)) }
      const sup = superficieDaMalha(ml, frente, tras)
      // o capô fica na frente, antes do para-brisa, e a fita colada nele
      expect(sup.capo[0], c.id).toBeGreaterThan(sup.capo[1])
      const fita = sup.fita(sup.capo[0], sup.capo[1], -0.1, 0.1)
      const fp = fita.getAttribute("position")
      expect(fp.count, c.id).toBeGreaterThan(0)
      for (let k = 0; k < fp.count; k += 7) expect(Math.abs(fp.getY(k) - 0.012 - sup.topo(fp.getX(k), fp.getZ(k))!), c.id).toBeLessThan(0.03)
      // o carro com o kit e a tomada não cresce para a frente mais que o lábio do kit
      const g = montarCarro(c.def, normalizarVisual({ ...visualDeFabrica(c.id), kit: tempo, capo: tomada }))
      let x = -Infinity
      g.userData.chassi.traverse((o: Object3D) => {
        const m = o as Mesh
        if (!m.isMesh || (m as unknown as InstancedMesh).isInstancedMesh) return
        const q = m.geometry.getAttribute("position")
        for (let k = 0; k < q.count; k++) x = Math.max(x, q.getX(k))
      })
      expect(x - frente, c.id).toBeLessThan(KITS[tempo].labio * 0.5 + 0.13)
    }
  })
})
