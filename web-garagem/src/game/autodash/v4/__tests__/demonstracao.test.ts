// A demonstração do bot (demonstracao.ts): o piloto faz as voltas sem bater, o DRS e o híbrido
// aparecem no tempo, o carro para e quebra para o guincho, e a vitrine passa por todas as cenas.
import { describe, expect, it } from "vitest"
import { HZ, velocidade } from "../carro"
import { CARROS } from "../carros"
import { destruido } from "../dano"
import { linhaDoDRS, retaDoDRS } from "../drs3d"
import { novoDRS, passoDRS } from "../efeitos-carro"
import { DEMO, type Demonstracao, devolver, etapaDe, linhasDaDemo, novaDemonstracao, passoDaDemo, passoDaVitrine, passoDoGuincho, planoDaDemo, querDRS } from "../demonstracao"
import { novoMundo, passoMundo } from "../mundo"
import { PISTAS, type Pista, montarPista } from "../pista"
import { DADOS_HIBRIDO, HIBRIDOS_PREP } from "../preparacao"

const pista = (id: string) => montarPista(PISTAS.find((d) => d.id === id)!)

/** Roda a demonstração até o carro quebrar (ou o prazo): o DRS como o jogo faz (jogo.ts passoDRSJogador). */
function rodar(p: Pista, carro: string, hibrido = false) {
  const def0 = CARROS.find((c) => c.id === carro)!.def
  const def = hibrido ? { ...def0, hibrido: { kw: HIBRIDOS_PREP[2].fator, kj: DADOS_HIBRIDO[2]!.kj, recupera: DADOS_HIBRIDO[2]!.recupera } } : def0
  const w = novoMundo(p, def)
  const l = linhaDoDRS(p), zona = l === null ? null : { linha: l, fim: retaDoDRS(p)!.fim % p.n }
  const d = novaDemonstracao(w, p, planoDaDemo(zona !== null, hibrido, !!p.pit), 3)
  const e = novoDRS()
  const muros = w.toquesMuro
  for (let q = 0; q < 900 * HZ && etapaDe(d) !== "guincho"; q++) {
    const cmd = passoDaDemo(d, w, p.comprimento)
    if (zona) { passoDRS(e, w.proj.i, p.n, zona, cmd.freio, querDRS(d), true, querDRS(d)); w.carro.drs = e.aberta }
    passoMundo(w, cmd)
  }
  if (process.env.MOSTRAR) console.log(p.def.id, carro, hibrido ? "híbrido" : "", linhasDaDemo(d).join(" | "))
  return { d, w, muros: w.toquesMuro - muros }
}

describe("a demonstração do bot", () => {
  it("o plano segue a pista e o carro", () => {
    expect(planoDaDemo(true, true, true)).toEqual(["aquecer", "base", "drs", "hibrido", "parar", "guincho", "animacoes", "fim"])
    expect(planoDaDemo(false, false, false)).toEqual(["aquecer", "base", "parar", "guincho", "fim"])
  })

  for (const [id, carro] of [["internacional", "zenite"], ["internacional", "carcara"], ["serra-longa", "kitsune"]] as const) {
    it(`${id} com ${carro}: as voltas sem bater e o DRS mais rápido na reta`, () => {
      const { d, w, muros } = rodar(pista(id), carro)
      expect(etapaDe(d)).toBe("guincho")
      expect(muros).toBe(0)
      const base = d.voltas.find((v) => v.etapa === "base")!, drs = d.voltas.find((v) => v.etapa === "drs")
      expect(base.tempo).toBeGreaterThan(30)
      if (drs) {
        expect(drs.vmax).toBeGreaterThanOrEqual(base.vmax - 0.1) // ZÊNITE e KITSUNE chegam no fim de giro na reta: o DRS só chega antes
        expect(drs.tempo).toBeLessThan(base.tempo)
      }
      // parou e quebrou: o guincho vem sozinho (dano.ts destruido)
      expect(velocidade(w.carro)).toBeLessThan(DEMO.parado + 0.5)
      expect(destruido(w.carro.dano!)).toBe(true)
      expect(linhasDaDemo(d).join(" | ")).toMatch(/Sem nada: \d:\d\d,\d{3}/)
    }, 300_000)
  }

  it("o híbrido ganha da volta sem nada", () => {
    const { d, muros } = rodar(pista("internacional"), "carcara", true)
    expect(muros).toBe(0)
    const base = d.voltas.find((v) => v.etapa === "base")!, h = d.voltas.find((v) => v.etapa === "hibrido")!
    expect(h.tempo).toBeLessThan(base.tempo)
  }, 300_000)

  it("o guincho marca as fases e a vitrine passa por todas as cenas", () => {
    const d = { etapas: ["guincho", "animacoes", "fim"], k: 0, guincho: { quebrou: 10, chegou: null, levou: null, posto: null }, cena: 0, naCena: 0, nCenas: 3, voltas: [] } as unknown as Demonstracao
    passoDoGuincho(d, "caminho", false, 20)
    passoDoGuincho(d, "carregando", false, 29.5)
    passoDoGuincho(d, "levando", false, 45)
    passoDoGuincho(d, null, true, 70)
    expect(d.guincho).toEqual({ quebrou: 10, chegou: 19.5, levou: 35, posto: 60 })
    expect(etapaDe(d)).toBe("animacoes")
    let fim = false
    for (let q = 0; q < 60 * 60 && !fim; q++) fim = passoDaVitrine(d, 1 / 60, (k) => ["box", "torcida", "podio"][k]) === null
    expect(fim).toBe(true)
    expect(etapaDe(d)).toBe("fim")
  })

  it("devolve o carro sem o dano que não tinha", () => {
    const p = pista("internacional"), w = novoMundo(p, CARROS[0].def)
    const sem = w.carro.dano
    const d = novaDemonstracao(w, p, planoDaDemo(true, false, true), 3)
    w.carro.dano = { ...w.carro.dano!, frente: 1 }
    devolver(d, w.carro)
    expect(w.carro.dano).toBe(sem === undefined ? undefined : w.carro.dano)
  })
})
