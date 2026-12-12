import { describe, expect, it } from "vitest"
import { BLOQUEIO, firmar, passoBloqueios, proximoBloqueio, solidosDo } from "../bloqueios"
import { HZ, deriva, novoCarro, velocidade } from "../carro"
import { CARROS } from "../carros"
import { difS } from "../disputa"
import { MARCOS, RADARES } from "../marcos-rodovia"
import { montarPista, pontoLateral, projetar } from "../pista"
import { contato } from "../rivais"
import { PISTA_RODOVIA, TRANSITO, VIAS, novoTransito, passoTransito, sortear } from "../trafego"

const rod = montarPista(PISTA_RODOVIA), L = rod.comprimento

/** O jogador de carona no acostamento a `kmh`, vendo o trânsito passar pelos bloqueios. */
function carona(via: "dupla" | "expressa", semente: number, segundos: number, kmh: number, intensidade: number) {
  const c = novoCarro(CARROS[0].def), e = { carro: c, proj: projetar(rod, pontoLateral(rod, 30, 9.6).x, pontoLateral(rod, 30, 9.6).y, 30) }
  const tr = novoTransito(rod, semente, e, intensidade, via, true), b = tr.bloqueios!
  const r = { tr, batidos: 0, rodados: 0, dentro: 0, espera: 0, mudou: 0 }
  const versoes = b.lista.map((o) => o.versao)
  let s = 30
  for (let k = 0; k < segundos * HZ; k++) {
    s = (s + kmh / 3.6 / HZ) % L
    const i = Math.floor(s / L * rod.n) % rod.n, q = pontoLateral(rod, i, 9.6)
    c.x = q.x; c.y = q.y; c.psi = rod.rumo[i]; c.vx = kmh / 3.6
    e.proj = projetar(rod, c.x, c.y, i)
    passoTransito(tr, rod, null, 1 / HZ, [e])
    passoBloqueios(b, rod, e, VIAS[via].mao, TRANSITO.faixas, () => sortear(tr), 1 / HZ)
    if (k % 8) continue
    for (const v of tr.carros) {
      if (!v.ativo) continue
      if (b.solidos.some((x) => Math.hypot(x.x - v.carro.x, x.y - v.carro.y) < 15 && contato(novoCarroEm(x), novoCarroEm(v.carro)))) r.batidos++
      if (Math.abs(deriva(v.carro)) > 0.6) r.rodados++
      if (b.lista.some((o) => { const d = difS(v.proj.s - o.de, L); return d > 2 && d < o.ate - o.de && Math.abs(v.proj.lado - TRANSITO.faixas[o.faixa]) < 1.4 })) r.dentro++
      if (velocidade(v.carro) < 1 && v.proj) r.espera = Math.max(r.espera, v.parado)
    }
  }
  firmar(b)
  r.mudou = b.lista.filter((o, k) => o.versao !== versoes[k]).length
  return r
}
/** Cópia para medir o contato sem empurrar ninguém. */
const novoCarroEm = (c: ReturnType<typeof novoCarro>) => ({ ...c })

describe("obras e acidentes na rodovia", () => {
  it("nascem três, longe uns dos outros, do túnel, da ponte, do viaduto e dos radares", () => {
    for (const via of ["dupla", "expressa"] as const) for (let k = 1; k <= 12; k++) {
      const c = novoCarro(CARROS[0].def), e = { carro: c, proj: projetar(rod, rod.x[30], rod.y[30], 30) }
      const tr = novoTransito(rod, k, e, 0, via, true), b = tr.bloqueios!
      expect(b.lista.length).toBe(BLOQUEIO.quantos)
      expect(b.solidos.length).toBe(2 * BLOQUEIO.quantos)
      for (const o of b.lista) {
        expect(VIAS[via].mao as readonly number[]).toContain(o.faixa)
        for (const r of RADARES) expect(Math.abs(difS(o.de - r, L))).toBeGreaterThan(200)
        for (const [de, ate] of [[MARCOS.ponte.de, MARCOS.ponte.ate], [MARCOS.tunel.de, MARCOS.tunel.ate], [MARCOS.viaduto.em, MARCOS.viaduto.em]]) expect(o.ate < de || o.de > ate).toBe(true)
        // as placas também não caem no túnel nem na ponte
        for (const p of BLOQUEIO.placas) for (const t of [MARCOS.ponte, MARCOS.tunel]) expect(o.de - p < t.de - 5 || o.de - p > t.ate).toBe(true)
        for (const q of b.lista) if (q !== o) expect(Math.abs(difS(o.de - q.de, L))).toBeGreaterThanOrEqual(BLOQUEIO.espaco)
      }
    }
  })

  it.each([["dupla", 1, 0.2], ["dupla", 2, 1], ["expressa", 3, 0.3], ["expressa", 4, 1], ["expressa", 6, 1], ["expressa", 7, 0.7]] as const)("%s, semente %i, intensidade %f: o trânsito sai da faixa fechada e não bate nem roda", (via, semente, x) => {
    const r = carona(via, semente, 150, 95, x)
    expect(r.batidos).toBe(0)
    expect(r.rodados).toBe(0)
    expect(r.dentro).toBe(0)
    expect(r.mudou).toBeGreaterThan(0)
  }, 120_000)

  it("o jogador derruba o cone, e o HUD avisa antes", () => {
    const c = novoCarro(CARROS[0].def), e = { carro: c, proj: projetar(rod, rod.x[30], rod.y[30], 30) }
    const tr = novoTransito(rod, 5, e, 0, "expressa", true), b = tr.bloqueios!, o = b.lista[0], x = o.cones[8]
    const i = Math.round(x.s / L * rod.n), q = pontoLateral(rod, i, x.lado)
    c.x = q.x; c.y = q.y; c.psi = rod.rumo[i]; c.vx = 30
    e.proj = projetar(rod, c.x, c.y, i)
    expect(passoBloqueios(b, rod, e, VIAS.expressa.mao, TRANSITO.faixas, () => 0.5, 1 / HZ)).toBe(1)
    expect(x.caiu).not.toBeNull()
    expect(passoBloqueios(b, rod, e, VIAS.expressa.mao, TRANSITO.faixas, () => 0.5, 1 / HZ)).toBe(0)
    expect(proximoBloqueio(b, L, o.de - 300)?.m).toBeCloseTo(300)
    expect(solidosDo("obra").length).toBe(2)
  })
})
