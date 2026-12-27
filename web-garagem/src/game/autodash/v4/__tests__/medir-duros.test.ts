// A tabela do estudo 22 (frente 1), só com MEDIR=1: os três níveis em várias pistas.
import { describe, it } from "vitest"
import { type Medida, linha, medirCorrida, somar } from "./apoio-duros"
import { PISTA_LITORAL, PISTA_PORTO, PISTA_SERRA, PISTA_TESTE, montarPista } from "../pista"

const PISTAS = [PISTA_SERRA, PISTA_TESTE, PISTA_PORTO, PISTA_LITORAL].map(montarPista)
const NIVEIS = (process.env.NIVEIS ?? "educados,duros,sujos").split(",") as ("educados" | "duros" | "sujos")[]
const N = Number(process.env.RIVAIS ?? 7)
const SEMENTES = (process.env.SEMENTES ?? "1,2,3").split(",").map(Number)

describe.runIf(process.env.MEDIR)("medir os rivais", () => {
  for (const nivel of NIVEIS) {
    it(`nível ${nivel}`, () => {
      const geral: Medida[] = []
      for (const p of PISTAS) {
        const ms = SEMENTES.map((s) => medirCorrida(p, N, nivel, s))
        geral.push(...ms)
        console.log(linha(`${nivel} ${p.def.id}`, somar(ms)))
      }
      console.log(linha(`${nivel} TODAS`, somar(geral)))
    }, 900_000)
  }
})
