// Bot avaliador, parte 1 (estudo 22, frente 10): todas as pistas de voltas com um carro de cada
// classe. O bot joga a sessão livre do jogo: uma volta para esquentar e duas limpas, sem sair da
// pista, sem bater, sem NaN, sem ficar preso, no tempo da referência (±8%) e com o fantasma gravado.
import { afterAll, describe, expect, it } from "vitest"
import { abrirJogo, ambienteDoAvaliador, carroSao, escreverParte, jogar, pilotoDoBot, salvo, tabela } from "./apoio-avaliador"
import { velocidade } from "../carro"
import { MEDALHAS } from "../medalhas"
import { PISTAS } from "../pista"
import { FATORES, RITMO } from "../ritmo"

ambienteDoAvaliador()

const CARROS_DO_TESTE = ["kitsune", "carcara", "zenite"] as const // Rua, GT, Proto
const FATOR = 0.92, TOLERA = 0.08

const linhas: (string | number)[][] = []

describe("avaliador: 2 voltas limpas em todas as pistas", () => {
  afterAll(() => escreverParte("voltas", [
    "## 1. Voltas sozinho (todas as pistas x Rua, GT e Proto)",
    "",
    `Piloto a ${FATOR * 100}% da aderência, sessão livre do jogo. Diferença contra a tabela de ritmo (mesmo fator) e contra o ouro.`,
    "",
    tabela(["pista", "carro", "volta 2 (s)", "volta 3 (s)", "vs ritmo", "vs ouro", "saídas/batidas", "fantasma", "resultado"], linhas),
    "",
  ].join("\n")))

  for (const pista of PISTAS) {
    it(`${pista.id}: ${CARROS_DO_TESTE.join(", ")}`, () => {
      const falhas: string[] = []
      for (const carro of CARROS_DO_TESTE) {
        const jg = abrirJogo({ prova: { modo: "relogio", titulo: "avaliador", linha: "", pista: pista.id, carro } })
        jg.autopiloto = pilotoDoBot(jg, FATOR)
        const ref = RITMO[pista.id][carro][FATORES.indexOf(FATOR)], ouro = MEDALHAS[pista.id][carro].ouro
        let nan = false, preso = 0, presoMax = 0, fora = 0
        const seg = jogar(jg, ref * 4 + 30, (t) => {
          const w = jg.mundo
          if (!carroSao(w.carro)) nan = true
          if (w.naGrama) fora++
          preso = t > 8 && velocidade(w.carro) < 1.5 ? preso + 0.1 : 0
          presoMax = Math.max(presoMax, preso)
          return nan || presoMax > 5 || w.voltas.length >= 3
        })
        const w = jg.mundo, v = w.voltas.slice(1, 3), media = v.reduce((a, b) => a + b, 0) / (v.length || 1)
        const eventos = w.eventos.map((e) => `${e.erro} aos ${e.t.toFixed(1)} s (s=${e.s.toFixed(0)} m)`)
        const fantasma = !!w.fantasma && w.fantasma.tempo === w.melhor && w.fantasma.x.length > w.fantasma.tempo * 19 && [...w.fantasma.x, ...w.fantasma.y, ...w.fantasma.s].every(Number.isFinite) && salvo(jg.chave) !== null
        const erros: string[] = []
        if (nan) erros.push("NaN")
        if (v.length < 2) erros.push(`só ${w.voltas.length} voltas válidas em ${seg.toFixed(0)} s`)
        if (presoMax > 1.5) erros.push(`preso ${presoMax.toFixed(1)} s`)
        if (eventos.length || fora || w.cortes || w.toquesMuro) erros.push(`saiu/bateu: ${eventos.join("; ") || `fora ${fora}, cortes ${w.cortes}, muro ${w.toquesMuro}`}`)
        if (v.some((t) => Math.abs(t / ref - 1) > TOLERA || Math.abs(t / ouro - 1) > TOLERA)) erros.push(`tempo fora de ±8%: ${v.map((t) => t.toFixed(2)).join("/")} (ritmo ${ref}, ouro ${ouro})`)
        if (!fantasma) erros.push("fantasma não gravado")
        jg.destruir()
        const pct = (r: number) => (v.length ? `${((media / r - 1) * 100).toFixed(1)}%` : "-")
        linhas.push([pista.id, carro, v[0]?.toFixed(2) ?? "-", v[1]?.toFixed(2) ?? "-", pct(ref), pct(ouro), w.toquesMuro + eventos.length, fantasma ? "gravado" : "NÃO", erros.length ? erros.join(" / ") : "ok"])
        if (erros.length) falhas.push(`${pista.id} ${carro}: ${erros.join(" / ")}`)
      }
      expect(falhas).toEqual([])
    }, 120_000)
  }
})
