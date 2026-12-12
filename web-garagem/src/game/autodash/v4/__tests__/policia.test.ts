import { describe, expect, it } from "vitest"
import { HZ, novoCarro, velocidade } from "../carro"
import { CARROS } from "../carros"
import { RADARES } from "../marcos-rodovia"
import { montarPista, pontoLateral, projetar } from "../pista"
import { colisoes } from "../rivais"
import { ESTRELAS, POLICIA, encerrar, esquentar, estrelasDe, novaPolicia, passoPolicia } from "../policia"
import { PISTA_RODOVIA, novoTransito, passoTransito } from "../trafego"

const rod = montarPista(PISTA_RODOVIA), L = rod.comprimento, dt = 1 / HZ

/** O jogador num trilho (faixa `lado`, velocidade por tempo) com a polícia de verdade atrás. */
function cena(kmh: (t: number) => number, s0: number, segundos: number, o: { calor?: number; transito?: boolean; lado?: number } = {}) {
  const c = novoCarro(CARROS[0].def), lado = o.lado ?? -1.75
  let s = s0
  const por = () => { const i = Math.floor(s / L * rod.n) % rod.n, q = pontoLateral(rod, i, lado); c.x = q.x; c.y = q.y; c.psi = rod.rumo[i]; e.proj = projetar(rod, q.x, q.y, i) }
  const e = { carro: c, proj: { i: 0, s: 0, lado: 0, rumo: 0 } }
  por()
  const tr = novoTransito(rod, 4, e, 0.3, "expressa"), pol = novaPolicia()
  if (!o.transito) for (const k of tr.carros) k.ativo = false
  if (o.calor) esquentar(pol, o.calor, 0)
  const longe: number[] = []
  const r = { pol, pontos: 0, preso: 0, perto: Infinity, vMax: 0, batidos: 0, despisteEm: 0, vistoT: 0 }
  for (let k = 0; k < segundos * HZ; k++) {
    const t = k * dt, v = kmh(t) / 3.6
    s = (s + v * dt) % L; c.vx = v; por()
    if (o.transito) passoTransito(tr, rod, null, dt, [e, ...pol.viaturas.filter((x) => x.ativa)])
    const x = passoPolicia(pol, tr, rod, e, 270, null, dt, t)
    r.pontos += x.pontos
    if (x.pontos && !r.despisteEm) r.despisteEm = t
    if (x.preso) { r.preso = t; break }
    if (pol.visto) r.vistoT += dt
    for (const q of pol.viaturas) {
      if (!q.ativa) continue
      r.perto = Math.min(r.perto, Math.hypot(q.carro.x - c.x, q.carro.y - c.y)); r.vMax = Math.max(r.vMax, velocidade(q.carro) * 3.6)
    }
    // sem o jogador (ele anda num trilho e atravessaria todo mundo)
    if (o.transito) for (const q of colisoes([...pol.viaturas, ...tr.carros].map((x) => x.carro), longe, dt)) if (q.novo && q.a < 4 && q.vn > 4) r.batidos++
  }
  return r
}

describe("polícia na rodovia", () => {
  it("o radar multa acima do limite e perdoa quem passa devagar", () => {
    const rapido = cena(() => 160, RADARES[0] - 60, 3), manso = cena(() => 115, RADARES[0] - 60, 3)
    expect(rapido.pol.multas).toBe(1)
    expect(estrelasDe(rapido.pol.calor)).toBe(1)
    expect(manso.pol.multas).toBe(0)
    expect(manso.pol.calor).toBe(0)
  })

  it("a viatura chega perto de quem anda a 140 e ser visto sobe a estrela", () => {
    const r = cena(() => 140, 300, 45, { calor: 1 })
    expect(r.perto).toBeLessThan(12)
    expect(estrelasDe(r.pol.calor)).toBeGreaterThanOrEqual(2)
    expect(r.preso).toBe(0)
  })

  it("quem anda mais que o teto dela despista, ganha os pontos e o calor esfria", () => {
    const r = cena(() => 250, 1500, 35, { calor: 1 })
    expect(r.vMax).toBeLessThan(ESTRELAS[0].teto + 5)
    expect(r.pontos).toBeGreaterThanOrEqual(POLICIA.bonus)
    expect(r.pol.calor).toBe(0)
    expect(r.pol.viaturas.every((v) => !v.ativa)).toBe(true)
  })

  it("parado e cercado, está preso, e todo mundo vai embora", () => {
    const r = cena((t) => Math.max(0, 120 - 30 * t), 300, 40, { calor: 2 })
    expect(r.preso).toBeGreaterThan(POLICIA.presoS)
    expect(r.pol.calor).toBe(0)
    expect(r.pol.viaturas.every((v) => !v.ativa)).toBe(true)
  })

  it("no trânsito as viaturas desviam: 60 s de caçada poucas batidas", () => {
    const r = cena(() => 130, 300, 60, { calor: 4, transito: true })
    expect(r.perto).toBeLessThan(15)
    expect(r.batidos).toBeLessThan(16)
  }, 60_000)

  it("encerrar zera tudo", () => {
    const p = novaPolicia()
    esquentar(p, 3.2, 0); encerrar(p)
    expect(p.calor).toBe(0); expect(p.cacando).toBe(false)
  })
})
