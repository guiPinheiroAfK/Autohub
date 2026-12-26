// Bot avaliador, parte 4 (estudo 22, frente 10): a resistência na corrida do jogo, 8 voltas, dano
// ligado, com rivais. O exemplo do dono: com o freio Original o carro não perde freio que se sinta
// (mais de 95% da força a prova toda); com o "Leve de corrida" perde. O bot freia antes conforme o
// freio enfraquece, como quem sente o pedal.
import { afterAll, describe, expect, it } from "vitest"
import { abrirJogo, ambienteDoAvaliador, carroSao, escreverParte, jogar, pilotoDoBot, tabela } from "./apoio-avaliador"
import { EU } from "../corrida"
import { DE_FABRICA, fatorDaPastilha, fatorDoFreio } from "../dano"
import { MEDALHAS } from "../medalhas"
import { FREIOS_PREP, PREPARACAO_ORIGINAL } from "../preparacao"
import { RIVAIS } from "../rivais"
import { FATORES, RITMO } from "../ritmo"

ambienteDoAvaliador()

const CASOS = [{ carro: "kitsune", pista: "serra-longa" }, { carro: "carcara", pista: "planalto" }] as const
const VOLTAS = 8, LEVE = 3

const linhas: (string | number)[][] = []

function correr(carro: string, pista: string, freio: number) {
  const nomes: string[] = RIVAIS.slice(0, 3).map((r) => r.nome)
  const volta = RITMO[pista][carro][FATORES.indexOf(0.88)], ouro = MEDALHAS[pista][carro].ouro
  const jg = abrirJogo({ prova: { modo: "corrida", titulo: "avaliador", linha: "", pista, carro, voltas: VOLTAS, quantos: 3, nivel: "pareo", rivais: "educados", grade: [...nomes, EU], semente: 1, folgaRivais: volta / ouro - 1, prep: { ...PREPARACAO_ORIGINAL, freio } } }, 1)
  jg.autopiloto = pilotoDoBot(jg, 0.86, true)
  let minimo = 1, discoMax = 0, nan = false, ini: number | null = null
  const voltas: number[] = []
  jogar(jg, volta * VOLTAS * 1.6 + 60, () => {
    const w = jg.mundo, d = w.carro.dano
    nan ||= !carroSao(w.carro)
    if (w.voltaIni !== ini) { if (ini !== null && w.ultima !== null) voltas.push(w.ultima); ini = w.voltaIni }
    if (d && jg.corrida!.fase === "corrida") {
      minimo = Math.min(minimo, fatorDoFreio(d, w.carro.def.durabilidade ?? DE_FABRICA))
      discoMax = Math.max(discoMax, d.disco ?? 0)
    }
    return jg.corrida!.fase === "fim"
  })
  const w = jg.mundo, d = w.carro.dano
  const r = { nan, fim: jg.corrida!.chegada.has(EU), minimo, discoMax, pastilha: d?.pastilha ?? 0, noFim: d ? fatorDaPastilha(d) : 0, voltas, muros: w.toquesMuro, cortes: w.cortes }
  jg.destruir()
  linhas.push([`${carro} / ${pista}`, FREIOS_PREP[freio].nome, `${(r.minimo * 100).toFixed(1)}%`, `${(r.noFim * 100).toFixed(1)}%`, `${(r.pastilha * 100).toFixed(0)}%`, `${r.discoMax.toFixed(0)} °C`, r.voltas.map((t) => t.toFixed(1)).join(" "), `${r.muros} / ${r.cortes}`, r.fim ? "sim" : "NÃO"])
  return r
}

describe("avaliador: resistência numa corrida de 8 voltas", () => {
  afterAll(() => escreverParte("resistencia", [
    "## 4. Resistência (8 voltas, dano ligado, 3 rivais)",
    "",
    "Força do freio = pastilha gasta x disco quente (mínimo da corrida e, no fim, só a pastilha).",
    "",
    "Para o dono julgar: com este bot o freio Leve quase não muda o tempo de volta (nem ganha nas primeiras, nem",
    "perde mais que ~1,5 s na última), apesar de chegar a ~50% da força. O bot anda a 86% e freia cedo, então esconde",
    "diferença: não prova que um jogador no limite não sinta. O exemplo do dono falava em 30 km/h a menos nas curvas.",
    "",
    tabela(["carro / pista", "freio", "força mínima", "pastilha no fim (força)", "vida da pastilha", "disco máx", "voltas (s)", "muro / cortes", "chegou"], linhas),
    "",
  ].join("\n")))

  for (const { carro, pista } of CASOS) {
    it(`${carro} em ${pista}: o Original não perde freio que se sinta`, () => {
      const r = correr(carro, pista, 0)
      expect(r.nan).toBe(false)
      expect(r.fim).toBe(true)
      expect(r.voltas.length).toBeGreaterThanOrEqual(VOLTAS - 1)
      expect(r.minimo).toBeGreaterThan(0.95)
    }, 120_000)

    it(`${carro} em ${pista}: o Leve de corrida acaba a prova com o freio fraco`, () => {
      const r = correr(carro, pista, LEVE)
      expect(r.nan).toBe(false)
      expect(r.fim).toBe(true)
      expect(r.minimo).toBeLessThan(0.75)
    }, 120_000)
  }
})
