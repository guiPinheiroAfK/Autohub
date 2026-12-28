// O carro que se despedaça (pedacos3d.ts; dono, 28/12): a asa voa com a traseira muito batida e
// volta quando o box conserta; no carro destruído uma roda sai (e some do carro) uma vez só.
import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Vector3 } from "three"
import { describe, expect, it } from "vitest"
import type { Dano } from "../dano"
import { PEDACOS, Pedacos } from "../pedacos3d"

const zero = { frente: 0, traseira: 0, esquerda: 0, direita: 0 }
const dano = (o: Partial<Dano>): Dano => ({ ...zero, resto: { ...zero }, rodas: [0, 0, 0, 0], furos: [false, false, false, false], brita: 0, ...o } as Dano)

function carro() {
  const g = new Group(), asa = new Group()
  asa.add(new Mesh(new BoxGeometry(1, 0.1, 0.3), new MeshBasicMaterial()))
  g.add(asa)
  const rodas = new InstancedMesh(new BoxGeometry(0.6, 0.6, 0.2), new MeshBasicMaterial(), 4)
  for (let i = 0; i < 4; i++) rodas.setMatrixAt(i, new Matrix4().makeTranslation(i < 2 ? 1.3 : -1.3, 0.3, i % 2 ? 0.8 : -0.8))
  g.add(rodas)
  g.userData.asa = asa; g.userData.malhaRodas = rodas; g.userData.raioRoda = 0.3
  return { g, asa, rodas }
}

describe("o carro que se despedaça", () => {
  it("a asa voa com a traseira muito batida e volta no conserto", () => {
    const p = new Pedacos(), { g, asa } = carro()
    p.carro(g, dano({ traseira: 0.2 }), 20, 0)
    expect(asa.visible).toBe(true)
    expect(p.grupo.children.length).toBe(0)
    p.carro(g, dano({ traseira: PEDACOS.asa ** 2 + 0.01 }), 20, 0)
    expect(asa.visible).toBe(false)
    expect(p.grupo.children.length).toBe(1)
    p.carro(g, dano({ traseira: 0.9 }), 20, 0) // não solta duas vezes
    expect(p.grupo.children.length).toBe(1)
    p.carro(g, dano({}), 0, 0) // o box consertou
    expect(asa.visible).toBe(true)
  })

  it("destruído: a roda mais torta sai uma vez e some do carro", () => {
    const p = new Pedacos(), { g, rodas } = carro()
    const morto = dano({ frente: 1, traseira: 0.2, rodas: [0.1, 0.2, 0.9, 0], capotado: true })
    expect(p.carro(g, morto, 10, 0)).toBe(true)
    expect(p.carro(g, morto, 10, 0)).toBe(false)
    const m = new Matrix4(), s = new Vector3()
    rodas.getMatrixAt(2, m); s.setFromMatrixScale(m)
    expect(s.length()).toBe(0)
    rodas.getMatrixAt(0, m); s.setFromMatrixScale(m)
    expect(s.length()).toBeGreaterThan(0)
  })

  it("a peça cai, quica, para no chão e some depois de um tempo", () => {
    const p = new Pedacos(), { g } = carro()
    p.carro(g, dano({ traseira: 1 }), 15, 0)
    const o = p.grupo.children[0]
    for (let k = 0; k < 600; k++) p.quadro(1 / 60, () => 0)
    expect(o.position.y).toBeGreaterThanOrEqual(0)
    expect(o.position.y).toBeLessThan(1)
    for (let k = 0; k < PEDACOS.fica * 60; k++) p.quadro(1 / 60, () => 0)
    expect(p.grupo.children.length).toBe(0)
  })
})
