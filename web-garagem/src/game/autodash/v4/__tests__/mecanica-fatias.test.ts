// A aba Mecânica sem medir no clique (estudo 20, frente D): a tela pede, a conta roda em fatias
// curtas nos intervalos do navegador e o resultado é o mesmo da medida direta. E o texto dos
// freios diz o que eles fazem, medido.
import { afterAll, describe, expect, it } from "vitest"
import { ASFALTO, HZ, novoCarro, passoCarro, velocidade } from "../carro"
import { CARROS } from "../carros"
import { assinarMedidas, efeitoDaPeca, efeitoGuardado, medindo, medirRapido, medirVolta, pedirMedidas, rapidaGuardada, soComAPeca, todasAsPecas, voltaGuardada } from "../medir-pecas"
import { FREIOS_PREP, GRUPOS_PREP, type Preparacao, PREPARACAO_ORIGINAL, fichaDoCarro, preparar } from "../preparacao"

const def = (id: string) => CARROS.find((c) => c.id === id)!.def
const TUDO = Object.fromEntries(GRUPOS_PREP.map((g) => [g.chave, g.pecas.length - 1])) as unknown as Preparacao

// um requestIdleCallback de mentira: guarda os pedidos e mede quanto cada rodada leva
type Ocioso = (d: { timeRemaining(): number }) => void
const pedidos: Ocioso[] = []
const g = globalThis as { requestIdleCallback?: unknown }
const antes = g.requestIdleCallback
g.requestIdleCallback = (f: Ocioso) => { pedidos.push(f); return pedidos.length }
afterAll(() => { g.requestIdleCallback = antes })

/** Roda os intervalos até a fila acabar; devolve quanto cada rodada levou (ms), da menor à maior. */
function esvaziar() {
  const ds: number[] = []
  while (pedidos.length) {
    const f = pedidos.shift()!, t0 = performance.now()
    f({ timeRemaining: () => 8 })
    ds.push(performance.now() - t0)
  }
  return ds.sort((a, b) => a - b)
}

describe("a medida da aba Mecânica em fatias", () => {
  it("pedir não mede nada na hora; as fatias são curtas e o número é o da medida direta", () => {
    // o carro todo trocado (o pior caso do clique: ~0,5 s de uma vez antes)
    const base = def("kitsune"), pecas = GRUPOS_PREP.map((gr) => soComAPeca(base, gr.chave, gr.pecas.length - 1))
    let avisos = 0
    const parar = assinarMedidas(() => { avisos++ })
    const t0 = performance.now()
    pedirMedidas(base, pecas, true, todasAsPecas(base))
    const clique = performance.now() - t0
    expect(rapidaGuardada(base)).toBeUndefined()
    expect(medindo()).toBe(true)
    const ds = esvaziar(), em = (q: number) => ds[Math.floor(q * (ds.length - 1))]
    parar()
    console.log(`clique ${clique.toFixed(2)} ms; ${ds.length} rodadas: mediana ${em(0.5).toFixed(1)} ms, 90% ${em(0.9).toFixed(1)} ms, a maior ${ds[ds.length - 1].toFixed(1)} ms; ${avisos} avisos`)
    expect(clique).toBeLessThan(15)
    // a rodada é ~8 ms (o que o navegador diz que sobra, até 10); folga para a máquina ocupada.
    // A maior é a primeira volta: montar o Autódromo de Teste e a linha do piloto vão inteiros (~20–60 ms, uma vez)
    expect(em(0.5)).toBeLessThan(12)
    expect(em(0.9)).toBeLessThan(20)
    expect(ds.filter((d) => d > 25).length).toBeLessThanOrEqual(2)
    expect(medindo()).toBe(false)
    expect(avisos).toBeGreaterThan(10)
    for (const [i, gr] of GRUPOS_PREP.entries()) {
      const e = efeitoGuardado(base, pecas[i])!
      expect(e).toEqual(efeitoDaPeca(base, gr.chave, gr.pecas.length - 1)) // já guardado: não mede de novo
      expect(voltaGuardada(pecas[i])).toBe(medirVolta(pecas[i]))
    }
    // as outras peças ficaram medidas de fundo
    for (const c of todasAsPecas(base)) expect(rapidaGuardada(c)).toBeDefined()
  }, 60000)

  it("a ficha das fatias é a de fichaDoCarro; a máxima, a de 70 s no pé no fundo", () => {
    for (const d of [def("carcara"), preparar(def("zenite"), TUDO), preparar(def("faisca"), { ...PREPARACAO_ORIGINAL, freio: 2 })]) {
      const m = medirRapido(d), f = fichaDoCarro(d)
      expect([m.zeroCem, m.zeroDuzentos, m.freio]).toEqual([f.zeroCem, f.zeroDuzentos, f.freio])
      const c = novoCarro(d)
      for (let i = 0; i < 70 * HZ; i++) passoCarro(c, { volante: 0, gas: 1, freio: 0, mao: false, ers: true }, ASFALTO)
      expect(m.maxima).toBe(velocidade(c) * 3.6)
    }
  }, 60000)
})

/** m de `de` a `ate` km/h no freio todo, numa reta (com o ABS, como no jogo). */
function frenagem(d: ReturnType<typeof def>, de: number, ate: number) {
  const c = novoCarro(d)
  c.vx = de / 3.6
  let x = 0
  for (let k = 0; k < 20 * HZ && velocidade(c) * 3.6 > Math.max(ate, 1.08); k++) { const x0 = c.x; passoCarro(c, { volante: 0, gas: 0, freio: 1, mao: false }, ASFALTO); x += c.x - x0 }
  return x
}

describe("o texto dos freios é o medido", () => {
  it("de 100 a 0 nenhum encurta; de 200 a 80 o Esportivo até 3,5%, o Corrida até 5% e no máximo ~1 m além do Esportivo", () => {
    expect(FREIOS_PREP[2].resumo).toMatch(/quase nada além do Esportivo/)
    expect(FREIOS_PREP[2].resumo).toMatch(/até 5%/)
    expect(FREIOS_PREP[1].resumo).toMatch(/até 3,5%/)
    let maiorE = 0, maiorC = 0
    for (const c of CARROS) {
      const [o, e, r] = [0, 1, 2].map((k) => preparar(c.def, { ...PREPARACAO_ORIGINAL, freio: k }))
      expect(Math.abs(frenagem(r, 100, 0) - frenagem(o, 100, 0))).toBeLessThan(0.15)
      const a0 = frenagem(o, 200, 80), a1 = frenagem(e, 200, 80), a2 = frenagem(r, 200, 80)
      expect(a2).toBeLessThanOrEqual(a1 + 0.01)
      expect(a1 - a2).toBeLessThan(1.1) // o Corrida quase nada além do Esportivo (o ONI, o que mais ganha: 1,07 m)
      maiorE = Math.max(maiorE, 1 - a1 / a0); maiorC = Math.max(maiorC, 1 - a2 / a0)
    }
    expect(maiorE).toBeLessThanOrEqual(0.035); expect(maiorE).toBeGreaterThan(0.025)
    expect(maiorC).toBeLessThanOrEqual(0.05); expect(maiorC).toBeGreaterThan(0.04)
  }, 60000)
})
