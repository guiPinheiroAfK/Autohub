import { beforeAll, describe, expect, it } from "vitest"
import type { BufferGeometry, InstancedMesh, Mesh, MeshLambertMaterial, Points, Scene } from "three"
import { Vector3 } from "three"
import type { Mancha } from "../cenario-pecas"
import { cenarioRodovia, trechosDaRodovia } from "../cenario-rodovia"
import { montarPista } from "../pista"
import { PISTA_RODOVIA } from "../trafego"

// sem navegador: um canvas de mentira (as placas e texturas só desenham nele)
beforeAll(() => {
  const ctx = new Proxy({}, { get: (_t, k) => (k === "measureText" ? () => ({ width: 100 }) : k === "createRadialGradient" ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true })
  ;(globalThis as unknown as { document: unknown }).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) }
})

const p = montarPista(PISTA_RODOVIA)

describe("cenário da rodovia (como no AutoDash 2D)", () => {
  it("os trechos cobrem a estrada toda, começam na cidade e têm os quatro tipos", () => {
    const t = trechosDaRodovia(p)
    expect(t[0]).toMatchObject({ a: 0, tipo: "cidade" })
    expect(t[t.length - 1].b).toBe(p.n)
    for (let k = 1; k < t.length; k++) expect(t[k].a).toBe(t[k - 1].b)
    expect(new Set(t.map((x) => x.tipo))).toEqual(new Set(["cidade", "suburbio", "campo", "mata"]))
  })

  it("monta o cenário e nada fica na altura do carro em cima da estrada", () => {
    const malhas: (Mesh | InstancedMesh)[] = []
    const s = { add: (...m: (Mesh | InstancedMesh)[]) => malhas.push(...m) } as unknown as Scene
    const evitar = cenarioRodovia(s, p, () => 0, [])
    expect(malhas.length).toBeGreaterThanOrEqual(5)
    // só as peças soltas (as instanciadas são estacas da cerca e vacas, longe por construção)
    const v = new Vector3()
    let perto = 0, total = 0
    for (const m of malhas) {
      if ((m as InstancedMesh).isInstancedMesh) continue
      const pos = (m.geometry as BufferGeometry).getAttribute("position")
      for (let k = 0; k < pos.count; k += 3) {
        v.fromBufferAttribute(pos, k); total++
        if (v.y > 6 || v.y < 0.05) continue // o pórtico e o braço do poste passam por cima; o chão da ponte e do túnel, por baixo
        const x = v.x, y = -v.z
        let d = Infinity
        for (let i = 0; i < p.n; i += 3) d = Math.min(d, (p.x[i] - x) ** 2 + (p.y[i] - y) ** 2)
        if (Math.sqrt(d) < p.muro - 0.5) perto++
      }
    }
    expect(total).toBeGreaterThan(1000)
    expect(perto).toBe(0)
    // as árvores não nascem em cima do que foi construído e quase não nascem no campo
    expect(evitar.length).toBe(2)
  }, 60_000)

  it("as estacas da cerca ficam fora da estrada", () => {
    const malhas: InstancedMesh[] = []
    const s = { add: (...m: InstancedMesh[]) => malhas.push(...m) } as unknown as Scene
    cenarioRodovia(s, p, () => 0, [])
    const estacas = malhas.find((m) => m.isInstancedMesh && m.count > 200)!
    const e = new Vector3()
    for (let k = 0; k < estacas.count; k += 7) {
      // a posição (Three) está nos elementos 12 e 14 da matriz de cada instância
      e.set(estacas.instanceMatrix.array[16 * k + 12], 0, estacas.instanceMatrix.array[16 * k + 14])
      let d = Infinity
      for (let i = 0; i < p.n; i += 3) d = Math.min(d, (p.x[i] - e.x) ** 2 + (p.y[i] + e.z) ** 2)
      expect(Math.sqrt(d)).toBeGreaterThan(p.muro + 2)
    }
  }, 60_000)

  it("de noite acende (janelas, postes, posto) sem mudar o cenário de lugar; de dia não monta luz nenhuma", () => {
    const montar = (escuro: boolean) => {
      const malhas: Mesh[] = [], manchas: Mancha[] = []
      cenarioRodovia({ add: (...m: Mesh[]) => malhas.push(...m) } as unknown as Scene, p, () => 0, manchas, escuro)
      return { malhas, manchas }
    }
    const dia = montar(false), noite = montar(true)
    const janelas = (l: Mesh[]) => l.filter((m) => (m.material as MeshLambertMaterial).emissiveMap).length
    const pontos = (l: Mesh[]) => l.filter((m) => (m as unknown as Points).isPoints)
    expect([janelas(dia.malhas), pontos(dia.malhas).length]).toEqual([0, 0])
    expect([janelas(noite.malhas), pontos(noite.malhas).length]).toEqual([1, 1])
    expect(pontos(noite.malhas)[0].geometry.getAttribute("position").count).toBeGreaterThan(50)
    // as janelas acesas, as manchas no chão, os halos e o facho dos postes (refletores3d.ts)
    expect(noite.malhas.length - dia.malhas.length).toBe(4)
    expect(noite.malhas.filter((m) => m.userData.facho).length).toBe(1)
    expect(noite.manchas).toEqual(dia.manchas)
  }, 60_000)
})
