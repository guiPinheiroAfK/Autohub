// Balanceamento por classe (carros.ts, `CLASSES`): na mesma classe, o piloto automático a
// 100% faz em média o mesmo tempo que o carro de referência nas cinco pistas (±0,6%), e
// nenhuma pista passa de ±3% (o caráter aparece: o carro da reta ganha no Planalto e perde
// no Porto). Vale para as três asas de cada carro. A asa baixa tem a maior máxima e a alta,
// a menor. BALANCO=1 imprime a tabela.
import { describe, expect, it } from "vitest"
import { ASFALTO, type CarroDef, HZ, novoCarro, passoCarro, velocidade } from "../carro"
import { CARROS, CLASSES } from "../carros"
import { AJUDAS_PADRAO, lerTeclas, novoControle } from "../controle"
import { PISTA_LITORAL, PISTA_PLANALTO, PISTA_PORTO, PISTA_SERRA, PISTA_TESTE, montarPista } from "../pista"
import { tempoDoPiloto } from "../ritmo"

const PISTAS_ = [PISTA_SERRA, PISTA_TESTE, PISTA_PORTO, PISTA_PLANALTO, PISTA_LITORAL].map(montarPista)
const tempos = new Map<string, number[]>()
const de = (def: CarroDef) => {
  if (!tempos.has(def.id)) tempos.set(def.id, PISTAS_.map((p) => tempoDoPiloto(p, def, 1)))
  return tempos.get(def.id)!
}
/** Velocidade máxima de pé no fundo em 60 s (km/h). */
function maxima(def: CarroDef) {
  const c = novoCarro(def), ct = novoControle()
  let v = 0
  for (let i = 0; i < 60 * HZ; i++) {
    passoCarro(c, lerTeclas(ct, { esq: false, dir: false, gas: true, freio: false, mao: false }, c, AJUDAS_PADRAO, 1 / HZ), ASFALTO)
    v = Math.max(v, velocidade(c) * 3.6)
  }
  return v
}

describe("balanceamento por classe", () => {
  it("toda classe tem a referência nela mesma", () => {
    for (const [k, c] of Object.entries(CLASSES)) expect(CARROS.find((x) => x.id === c.referencia)?.classe).toBe(k)
  })

  const ref = (id: string) => de(CARROS.find((x) => x.id === CLASSES[CARROS.find((c) => c.id === id)!.classe].referencia)!.def)
  const casos = CARROS.flatMap((c) => c.acertos.map((a) => [`${c.nome} · ${a.nome}`, c.id, a.id] as const))
    .filter(([, c, a]) => !(a === "media" && CLASSES[CARROS.find((x) => x.id === c)!.classe].referencia === c))
  it.each(casos)("%s empata com a referência da classe", (nome, cid, aid) => {
    const c = CARROS.find((x) => x.id === cid)!, t = de(c.acertos.find((a) => a.id === aid)!.def), r = ref(cid)
    const rel = t.map((x, i) => (x / r[i] - 1) * 100), media = rel.reduce((a, b) => a + b) / rel.length
    if (process.env.BALANCO) console.log(`${nome}: ${rel.map((x) => x.toFixed(1)).join(" ")} · média ${media.toFixed(2)}%`)
    for (const x of t) expect(Number.isFinite(x)).toBe(true)
    // ±0,6% desde o Litoral de 3,3 km (dono, 18/12: "aceita os 0,6%"): a Orla de quase 1 km deixa a
    // asa alta do HAYATE 0,59% atrás e a baixa do FAÍSCA 0,58% à frente (~0,4 s numa volta de 1:05)
    expect(Math.abs(media)).toBeLessThan(0.6)
    for (const x of rel) expect(Math.abs(x)).toBeLessThan(3)
  })

  it.each(CARROS.map((c) => [c.nome, c.id] as const))("%s: asa baixa > média > alta na máxima (+5 km/h cada)", (_n, cid) => {
    const [media, baixa, alta] = CARROS.find((x) => x.id === cid)!.acertos.map((a) => maxima(a.def))
    if (process.env.BALANCO) console.log(`${_n}: máxima baixa ${baixa.toFixed(0)} · média ${media.toFixed(0)} · alta ${alta.toFixed(0)} km/h`)
    expect(baixa).toBeGreaterThan(media + 5)
    expect(media).toBeGreaterThan(alta + 5)
  })
})
