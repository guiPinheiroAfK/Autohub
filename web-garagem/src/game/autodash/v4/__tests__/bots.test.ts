// Bots (estudo 12-bots.md): largada justa, grade variada, rivais que enxergam o jogador como
// enxergam os outros, traçado com personalidade, freada sem susto e até 7 rivais.
import { describe, expect, it } from "vitest"
import { type Comando, HZ, velocidade } from "../carro"
import { CARROS } from "../carros"
import { difS, tocou } from "../disputa"
import { linhaGuardada, perfilGuardado } from "../linha"
import { MEDALHAS } from "../medalhas"
import { type Mundo, novoMundo, passoMundo } from "../mundo"
import { comandar } from "../piloto"
import { PASSO, PISTA_SERRA, type Pista, montarPista, projetar } from "../pista"
import { type Nivel, fatorPara, temposDosRivais } from "../ritmo"
import { type PosicaoLargada, RIVAIS, type Rival, casaDaGrade, casaDoJogador, colisoes, naGrade, novosRivais, passoRivais } from "../rivais"
import { VENTO_PADRAO } from "../vento"

const def = CARROS[0].def
const dt = 1 / HZ
const serra = montarPista(PISTA_SERRA)

/** Os rivais e o jogador como o jogo monta (jogo.ts criarRivais): grade parada, jogador na casa dele. */
export function montarCorrida(p: Pista, n: number, nivel: Nivel, semente: number, pos: PosicaoLargada = "sorteio", ref = MEDALHAS[p.def.id].carcara.ouro) {
  const quais = temposDosRivais(nivel, ref, n).map((T, k) => ({ ...RIVAIS[k], fator: fatorPara(p.def.id, "carcara", T) ?? RIVAIS[k].fator }))
  const casa = casaDoJogador(pos, n + 1, semente)
  const rs = novosRivais(p, def, naGrade(quais, casa), semente, true)
  const w = novoMundo(p, def); w.vento = VENTO_PADRAO
  const g = casaDaGrade(casa), i = ((Math.round(g.s / PASSO) % p.n) + p.n) % p.n, h = p.rumo[i]
  w.carro.x = p.x[i] - Math.sin(h) * g.lado; w.carro.y = p.y[i] + Math.cos(h) * g.lado; w.carro.psi = h
  w.proj = projetar(p, w.carro.x, w.carro.y, i)
  return { rs, w, casa }
}

/** Um jogador de teste: piloto a `fator`, que segue quem vai na frente sem bater (como uma pessoa). */
export function jogadorQueOlha(p: Pista, fator: number, rs: () => readonly Rival[]) {
  const t = linhaGuardada(p), v = perfilGuardado(t, def, fator), L = p.comprimento
  let teto = Infinity
  const pil = { trajeto: t, alvo: (_: unknown, i: number) => Math.min(v[i], teto) }
  return (w: Mundo): Comando => {
    teto = Infinity
    for (const r of rs()) {
      const ds = difS(r.proj.s - w.proj.s, L)
      if (ds > 0 && ds < 80 && Math.abs(r.proj.lado - w.proj.lado) < 2.1) teto = Math.min(teto, Math.sqrt(velocidade(r.carro) ** 2 + 2 * 8 * Math.max(0, ds - 7)))
    }
    return comandar(w, pil)
  }
}

/** Passos do jogo: jogador, rivais (vendo o jogador), colisões; devolve os toques do jogador. */
export function passoDoJogo(w: Mundo, rs: Rival[], p: Pista, cmd: Comando, longe: number[]) {
  passoMundo(w, cmd)
  passoRivais(rs, p, w.ar, dt, [w])
  const toques = []
  for (const c of colisoes([w.carro, ...rs.map((r) => r.carro)], longe, dt)) {
    if (c.novo) for (const k of [c.a, c.b]) if (k > 0 && c.tipo !== "raspao") tocou(rs[k - 1].mente)
    if (c.novo && c.a === 0) toques.push(c)
  }
  return toques
}

describe("bots: largada justa e grade variada", () => {
  it("todos largam parados; nenhum rival anda antes da reação dele (0,15–0,35 s depois do verde)", () => {
    const { rs } = montarCorrida(serra, 3, "pareo", 4)
    const ini = rs.map((r) => ({ x: r.carro.x, y: r.carro.y }))
    for (const r of rs) {
      expect(velocidade(r.carro)).toBe(0)
      expect(r.espera).toBeGreaterThanOrEqual(0.15); expect(r.espera).toBeLessThanOrEqual(0.35)
    }
    for (let q = 0; q < 0.14 * HZ; q++) passoRivais(rs, serra, null, dt)
    rs.forEach((r, k) => expect(Math.hypot(r.carro.x - ini[k].x, r.carro.y - ini[k].y)).toBeLessThan(0.01))
    for (let q = 0; q < 0.6 * HZ; q++) passoRivais(rs, serra, null, dt)
    for (const r of rs) expect(velocidade(r.carro)).toBeGreaterThan(1)
  })

  it("a grade sai da semente: a mesma semente dá as mesmas casas; sementes diferentes põem o jogador em casas diferentes", () => {
    expect(casaDoJogador("sorteio", 8, 11)).toBe(casaDoJogador("sorteio", 8, 11))
    const casas = new Set(Array.from({ length: 40 }, (_, s) => casaDoJogador("sorteio", 8, s)))
    expect(casas.size).toBeGreaterThanOrEqual(6)
    expect(casaDoJogador("pole", 8, 3)).toBe(0); expect(casaDoJogador("ultimo", 8, 3)).toBe(7); expect(casaDoJogador("meio", 8, 3)).toBe(3)
    // ninguém em cima de ninguém: casas diferentes, todas antes da linha
    const { rs, w } = montarCorrida(serra, 7, "pareo", 5)
    const cs = [w.carro, ...rs.map((r) => r.carro)]
    for (let a = 0; a < cs.length; a++) for (let b = a + 1; b < cs.length; b++) expect(Math.hypot(cs[a].x - cs[b].x, cs[a].y - cs[b].y)).toBeGreaterThan(4)
  })

  it("largando do meio da grade, nenhum rival chega a 500 m da linha 1,5 s antes do jogador", () => {
    const { rs, w } = montarCorrida(serra, 3, "pareo", 1, "meio")
    const cmd = jogadorQueOlha(serra, 0.92, () => rs), longe: number[] = [], L = serra.comprimento
    const cruza = new Map<string, number>()
    const total = [w, ...rs].map((o) => o.proj.s - L), ult = [w, ...rs].map((o) => o.proj.s)
    for (let q = 0; q < 40 * HZ && cruza.size < 4; q++) {
      passoDoJogo(w, rs, serra, cmd(w), longe)
      ;[w, ...rs].forEach((o, k) => {
        let d = o.proj.s - ult[k]; if (d < -L / 2) d += L; if (d > L / 2) d -= L
        total[k] += d; ult[k] = o.proj.s
        const nome = k ? rs[k - 1].nome : "jogador"
        if (total[k] >= 500 && !cruza.has(nome)) cruza.set(nome, q / HZ)
      })
    }
    const tj = cruza.get("jogador")!
    for (const r of rs) expect(tj - cruza.get(r.nome)!).toBeLessThan(1.5)
  })
})
