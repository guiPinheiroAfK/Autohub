// A carroceria por seções (carroceria.ts, 14/12): o arco abre em volta da roda, o para-lama
// salta sem passar da roda, o tamanho é o da extrusão e o capô fica fundo (ou sobe, no domo).
import { describe, expect, it } from "vitest"
import type { BufferGeometry } from "three"
import { CARROS } from "../carros"
import { carroceriaPorSecoes, pontoNoOmbro, quinaDaPonta, valeDoCapo } from "../carroceria"
import { feicao } from "../feicao"
import { CORES, FORMAS, FORMA_DO_CARRO, KITS, corpoDoCarro } from "../visual"

const comSecoes = CARROS.filter((c) => FORMAS.find((f) => f.id === FORMA_DO_CARRO[c.id])?.secoes)

function montar(id: string, alarga = 0) {
  const c = CARROS.find((x) => x.id === id)!, def = c.def
  const forma = FORMAS.find((f) => f.id === FORMA_DO_CARRO[id])!
  const { L, desloca } = corpoDoCarro(forma, def)
  const W = def.largura, Wc = W * forma.larguraCorpo, R = forma.roda.raio
  const rArco = R + forma.paraLama.folga + alarga * 0.5
  const g = carroceriaPorSecoes(forma, forma.secoes!, L, desloca, Wc, [def.a, -def.b].map((x) => ({ x, y: R + 0.02, r: rArco })), alarga)
  return { c, def, forma, L, desloca, W, Wc, R, g }
}

const pontos = (g: BufferGeometry) => {
  const p = g.getAttribute("position"), out: [number, number, number][] = []
  for (let i = 0; i < p.count; i++) out.push([p.getX(i), p.getY(i), p.getZ(i)])
  return out
}
/** Meia largura da lataria na seção mais perto de `x` (o maior |z| dela). */
const meiaEm = (ps: [number, number, number][], x: number) => {
  const perto = ps.reduce((m, p) => (Math.abs(p[0] - x) < Math.abs(m - x) ? p[0] : m), Infinity)
  return Math.max(...ps.filter((p) => Math.abs(p[0] - perto) < 1e-6).map((p) => Math.abs(p[2])))
}

describe("carroceria por seções", () => {
  it("vale pelo menos para o KITSUNE, o CARCARÁ e o TAIFU", () => {
    expect(comSecoes.map((c) => c.id)).toEqual(expect.arrayContaining(["kitsune", "carcara", "taifu"]))
  })

  describe.each(comSecoes.map((c) => [c.nome, c.id] as const))("%s", (_n, id) => {
    it("tem o comprimento da extrusão: de −L/2 − chanfro a L/2 + chanfro", () => {
      const { g, L, desloca, forma } = montar(id)
      g.computeBoundingBox()
      const b = g.boundingBox!
      expect(b.max.x).toBeCloseTo(desloca + L / 2 + forma.chanfro, 1)
      expect(b.min.x).toBeCloseTo(desloca - L / 2 - forma.chanfro, 1)
    })

    it("o para-lama salta sobre as rodas e não passa da roda (nem com o widebody)", () => {
      for (const k of KITS) {
        const { g, def, W, Wc } = montar(id, k.alarga), ps = pontos(g)
        const meio = meiaEm(ps, (def.a - def.b) / 2), tras = meiaEm(ps, -def.b), frente = meiaEm(ps, def.a)
        expect(meio).toBeCloseTo(Wc / 2, 2)
        expect(tras).toBeGreaterThan(meio + 0.04)
        expect(frente).toBeGreaterThan(meio + 0.03)
        expect(Math.max(tras, frente)).toBeLessThanOrEqual(W / 2 + k.alarga + 0.005)
      }
    })

    it("o arco abre em volta da roda: nenhum vértice da lataria cobre o pneu por fora", () => {
      const { g, def, W, R, forma } = montar(id), ps = pontos(g)
      const zDentro = W / 2 - forma.roda.largura
      for (const xr of [def.a, -def.b]) {
        const cobre = ps.filter(([x, y, z]) => Math.abs(z) > zDentro && (x - xr) ** 2 + (y - R) ** 2 < R * R)
        expect(cobre).toEqual([])
      }
    })

    it("a malha é fechada nas pontas e olha para fora", () => {
      const { g, desloca } = montar(id)
      g.computeVertexNormals()
      const p = g.getAttribute("position"), n = g.getAttribute("normal")
      let fora = 0, total = 0
      for (let i = 0; i < p.count; i++) {
        const r = [p.getX(i) - desloca, p.getY(i) - 0.6, p.getZ(i)], d = r[0] * n.getX(i) + r[1] * n.getY(i) + r[2] * n.getZ(i)
        total++; if (d > 0) fora++
      }
      // quase todas as normais apontam para longe do meio do carro (a saia embaixo entra um pouco)
      expect(fora / total).toBeGreaterThan(0.9)
    })
  })

  it("o capô do KITSUNE afunda entre os para-lamas e o do CARCARÁ sobe no meio (o domo)", () => {
    const k = FORMAS.find((f) => f.id === FORMA_DO_CARRO.kitsune)!, c = FORMAS.find((f) => f.id === FORMA_DO_CARRO.carcara)!
    const topo = (f: typeof k, xn: number) => Math.max(...f.perfilCorpo.filter((p) => Math.abs(p[0] - xn) < 0.06).map((p) => p[1])) + f.chanfro
    expect(valeDoCapo(k, 0.3, topo(k, 0.3), 0)).toBeGreaterThan(0.015)
    expect(valeDoCapo(k, 0.3, topo(k, 0.3), 0.9)).toBe(0) // o para-lama fica no alto
    expect(valeDoCapo(c, 0.3, topo(c, 0.3), 0)).toBeLessThan(-0.01)
    expect(valeDoCapo(k, 0, topo(k, 0), 0)).toBe(0) // atrás do para-brisa, a cabine pousa
    expect(valeDoCapo(k, 0.3, 0.3, 0)).toBe(0) // embaixo, no para-choque, nada muda
  })

  it("o farol do KITSUNE fica deitado no para-lama: na frente, rente à lataria e dentro dela", () => {
    const { forma, L, desloca, Wc, def, R } = montar("kitsune")
    const arcos = [def.a, -def.b].map((x) => ({ x, y: R + 0.02, r: R + forma.paraLama.folga }))
    const fe = feicao(forma, L, desloca, Wc, CORES, true, { arcos, alarga: 0 })
    const ps = fe.farois.flatMap(pontos), frente = desloca + L / 2
    expect(ps.length).toBeGreaterThan(0)
    for (const [x, y, z] of ps) {
      expect(x).toBeGreaterThan(frente - 0.65); expect(x).toBeLessThanOrEqual(frente + 1e-6)
      // o ponto da lataria com o mesmo |z| (a meia largura muda com o para-lama)
      let sup = { y: 0, z: Infinity }
      for (let u = 0; u <= 1; u += 0.002) { const p = pontoNoOmbro(forma, forma.secoes!, L, desloca, Wc, arcos, 0, x, u)!; if (Math.abs(p.z - Math.abs(z)) < Math.abs(sup.z - Math.abs(z))) sup = p }
      expect(y - sup.y).toBeGreaterThan(0)
      // rente: o farol fica 1,4 cm acima e um pouco para fora; na borda do ombro a lataria cai rápido
      expect(y - sup.y).toBeLessThan(0.04)
    }
    // dos dois lados, e sem passar da largura dos para-lamas
    expect(Math.min(...ps.map((p) => p[2]))).toBeLessThan(-0.3)
    expect(Math.max(...ps.map((p) => Math.abs(p[2])))).toBeLessThan(Wc / 2 + forma.secoes!.paraLama[0] + 0.02)
  })

  it("as quinas arredondam só nas pontas, e quem não tem seções fica como era", () => {
    const k = FORMAS.find((f) => f.id === FORMA_DO_CARRO.kitsune)!, L = 4, fim = L / 2 + k.chanfro
    expect(quinaDaPonta(k, L, 0, 0.8)).toBe(1)
    expect(quinaDaPonta(k, L, fim, 0.8)).toBeCloseTo(1 - k.secoes!.quina[0] / 0.8, 5)
    expect(quinaDaPonta(k, L, -fim, 0.8)).toBeCloseTo(1 - k.secoes!.quina[1] / 0.8, 5)
    const semSecoes = FORMAS.find((f) => !f.secoes)!
    expect(quinaDaPonta(semSecoes, L, fim, 0.8)).toBe(1)
    expect(valeDoCapo(semSecoes, 0.3, 1, 0)).toBe(0)
  })
})
