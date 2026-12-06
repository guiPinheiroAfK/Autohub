// Balanceamento por classe (carros.ts, `CLASSES`): na mesma classe, o piloto automático a
// 100% faz em média o mesmo tempo que o carro de referência nas cinco pistas (±0,5%), e
// nenhuma pista passa de ±3% (o caráter aparece: o carro da reta ganha no Planalto e perde
// no Porto). BALANCO=1 imprime a tabela.
import { describe, expect, it } from "vitest"
import { CARROS, CLASSES } from "../carros"
import { PISTA_LITORAL, PISTA_PLANALTO, PISTA_PORTO, PISTA_SERRA, PISTA_TESTE, montarPista } from "../pista"
import { tempoDoPiloto } from "../ritmo"

const PISTAS_ = [PISTA_SERRA, PISTA_TESTE, PISTA_PORTO, PISTA_PLANALTO, PISTA_LITORAL].map(montarPista)
const tempos = new Map<string, number[]>()
const de = (id: string) => {
  if (!tempos.has(id)) tempos.set(id, PISTAS_.map((p) => tempoDoPiloto(p, CARROS.find((c) => c.id === id)!.def, 1)))
  return tempos.get(id)!
}

describe("balanceamento por classe", () => {
  it("toda classe tem a referência nela mesma", () => {
    for (const [k, c] of Object.entries(CLASSES)) expect(CARROS.find((x) => x.id === c.referencia)?.classe).toBe(k)
  })

  const outros = CARROS.filter((c) => CLASSES[c.classe].referencia !== c.id)
  it.each(outros.map((c) => [c.nome, c.id] as const))("%s empata com a referência da classe", (_n, id) => {
    const c = CARROS.find((x) => x.id === id)!, ref = de(CLASSES[c.classe].referencia), t = de(id)
    const rel = t.map((x, i) => (x / ref[i] - 1) * 100), media = rel.reduce((a, b) => a + b) / rel.length
    if (process.env.BALANCO) console.log(`${c.nome}: ${rel.map((r) => r.toFixed(1)).join(" ")} · média ${media.toFixed(2)}%`)
    for (const x of t) expect(Number.isFinite(x)).toBe(true)
    expect(Math.abs(media)).toBeLessThan(0.5)
    for (const r of rel) expect(Math.abs(r)).toBeLessThan(3)
  })
})
