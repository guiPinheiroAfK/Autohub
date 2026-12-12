// Rebobinar (12/12): voltar no tempo devolve o mundo inteiro ao que era, nos mesmos objetos, e a
// física dali para a frente é a mesma que seria.
import { describe, expect, it } from "vitest"
import { CARRO_PADRAO } from "../carros"
import { HZ } from "../carro"
import { novoDano } from "../dano"
import { linhaDeCorrida, perfil } from "../linha"
import { novoMundo, passoMundo } from "../mundo"
import { type Piloto, comandar } from "../piloto"
import { PISTA_TESTE, montarPista } from "../pista"
import { REBOBINAR, Rebobinador, devolverEstado, fotografarEstado } from "../rebobinar"
import { RIVAIS, novosRivais, passoRivais } from "../rivais"

const pista = montarPista(PISTA_TESTE), def = CARRO_PADRAO.def
const linha = linhaDeCorrida(pista), v = perfil(linha, def, { fator: 0.85 })
const piloto: Piloto = { trajeto: linha, alvo: (_w, i) => v[i] }

function cena() {
  const w = novoMundo(pista, def), rivais = novosRivais(pista, def, RIVAIS.slice(0, 4), 3, true)
  w.carro.dano = novoDano()
  const passo = () => { passoMundo(w, comandar(w, piloto)); passoRivais(rivais, pista, null, 1 / HZ, [w]) }
  const onde = () => [w.carro, ...rivais.map((r) => r.carro)].flatMap((c) => [c.x, c.y, c.psi, c.vx, c.cambio.rpm])
  return { w, rivais, passo, onde }
}

describe("rebobinar", () => {
  it("volta 5 s e, dali, tudo acontece igual (jogador e rivais)", () => {
    const { w, rivais, passo, onde } = cena(), r = new Rebobinador(), mente = rivais[1].mente
    const raizes = () => [w, rivais]
    const passado: { t: number; p: number[] }[] = []
    for (let k = 0; k < HZ * 20; k++) { passo(); r.passo(w.t, raizes); if (k % 60 === 59) passado.push({ t: w.t, p: onde() }) }
    const antes = w.t, fim = onde()
    w.carro.dano!.frente = 0.7
    const voltou = r.voltar(w.t)!
    expect(voltou).toBeGreaterThanOrEqual(REBOBINAR.volta)
    expect(voltou).toBeLessThan(REBOBINAR.volta + 2 * REBOBINAR.passo)
    expect(w.t).toBeCloseTo(antes - voltou, 6)
    expect(w.carro.dano!.frente).toBeLessThan(0.7)
    expect(rivais[1].mente).toBe(mente) // os mesmos objetos: quem apontava continua certo
    const perto = passado.reduce((a, b) => (Math.abs(b.t - w.t) < Math.abs(a.t - w.t) ? b : a))
    expect(Math.hypot(perto.p[0] - w.carro.x, perto.p[1] - w.carro.y)).toBeLessThan(15)
    while (w.t < antes - 1e-9) passo()
    onde().forEach((x, k) => expect(x).toBeCloseTo(fim[k], 5))
  }, 60_000)

  it("volta de novo mais para trás, até acabar a fita; mundo novo recomeça a conta", () => {
    const { w, rivais, passo } = cena(), r = new Rebobinador(), raizes = () => [w, rivais]
    expect(r.pode(w.t)).toBe(false)
    for (let k = 0; k < HZ * 14; k++) { passo(); r.passo(w.t, raizes) }
    let n = 0
    while (r.voltar(w.t) !== null) n++
    expect(n).toBeGreaterThanOrEqual(2)
    expect(r.usos).toBe(n)
    const outro = novoMundo(pista, def)
    for (let k = 0; k < 40; k++) passoMundo(outro, comandar(outro, piloto))
    outro.t = 0; r.passo(outro.t, () => [outro])
    expect(r.usos).toBe(0)
  }, 60_000)

  it("guarda mapas, conjuntos, listas e campos que apareceram depois; não entra no que é fixo", () => {
    const m = new Map([["a", { n: 1 }]]), def = { massa: 1 }
    const o: Record<string, unknown> = { def, m, s: new Set([1]), l: [{ k: 1 }], x: 1 }
    const f = fotografarEstado([o])
    m.get("a")!.n = 9; m.set("b", { n: 2 }); (o.s as Set<number>).add(2); (o.l as unknown[]).push(3); o.novo = true; o.x = 5; def.massa = 7
    devolverEstado(f)
    expect(m.size).toBe(1); expect(m.get("a")!.n).toBe(1)
    expect((o.s as Set<number>).size).toBe(1); expect(o.l).toHaveLength(1)
    expect("novo" in o).toBe(false); expect(o.x).toBe(1); expect(def.massa).toBe(7)
  })
})
