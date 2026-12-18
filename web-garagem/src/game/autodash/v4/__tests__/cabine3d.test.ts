// A cabine de cada carro (dono, 18/12: "um cockpit especial para cada")
import { describe, expect, it } from "vitest"
import { Mesh, type Object3D } from "three"
import { CABINES, cabineDe, montarCabine } from "../cabine3d"
import { GARAGEM } from "../carros"

const malhas = (g: Object3D) => { let n = 0; g.traverse((o) => { if (o instanceof Mesh) n++ }); return n }
const triangulos = (g: Object3D) => { let n = 0; g.traverse((o) => { if (o instanceof Mesh) n += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 }); return n }

describe("cabines", () => {
  it("todo carro da garagem tem a sua, no estilo da classe", () => {
    for (const c of GARAGEM) {
      expect(CABINES[c.id], c.id).toBeDefined()
      expect(cabineDe(c.def).estilo).toBe(c.classe)
      for (const a of c.acertos) expect(cabineDe(a.def).estilo, `${c.id} ${a.id}`).toBe(c.classe)
    }
  })

  it("nenhuma é igual a outra (acabamento e instrumentos)", () => {
    const chaves = GARAGEM.map((c) => JSON.stringify(CABINES[c.id]))
    expect(new Set(chaves).size).toBe(chaves.length)
  })

  it("cada uma cabe em 12 desenhos e 2 mil triângulos, com volante, olho e instrumentos", () => {
    for (const c of GARAGEM) {
      const g = montarCabine(c.def)
      expect(malhas(g), c.id).toBeLessThanOrEqual(12)
      expect(triangulos(g), c.id).toBeLessThan(2000)
      expect(g.userData.volante, c.id).toBeDefined()
      expect(g.userData.olho, c.id).toBeDefined()
      expect(g.userData.painel, c.id).toBeDefined()
    }
  })

  it("o ZÊNITE é aberto: sem o forro do teto em cima da cabeça", () => {
    const acima = (id: string) => {
      const c = GARAGEM.find((x) => x.id === id)!, g = montarCabine(c.def), olho = g.userData.olho
      let tem = false
      // algum ponto da cabine a mais de 8 cm acima do olho (o teto fica a ~12 cm)
      g.traverse((o) => {
        if (!(o instanceof Mesh) || o.parent !== g) return
        const pos = o.geometry.attributes.position
        for (let i = 0; i < pos.count; i++) if (pos.getY(i) > olho.y + 0.08) tem = true
      })
      return tem
    }
    expect(acima("zenite")).toBe(false)
    expect(acima("estrela")).toBe(true)
  })
})
