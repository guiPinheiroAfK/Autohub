// AutoDash V4 — uma prova marcada de fora do lobby: a etapa do campeonato (campeonato.ts) e o
// desafio do dia (desafio-do-dia.ts). Ela manda no modo, na pista e no carro só nesta corrida (nada
// disso é gravado como escolha do lobby) e trava as teclas que trocariam essas coisas no meio.
// E `Feito`: o que aconteceu numa prova, contado uma vez, para quem dá conquista ou cobra meta.
import type { Estacao, Tempo } from "./clima"
import type { VoltasCorrida } from "./corrida"
import type { Medalha } from "./medalhas"
import type { Nivel } from "./ritmo"
import type { QuantosRivais } from "./rivais"
import type { ViaTransito } from "./salvos"
import type { Preparacao } from "./preparacao"

export type ModoProva = "corrida" | "relogio" | "drift" | "transito" | "arrancada"

export interface Prova {
  modo: ModoProva
  /** O que aparece na largada e na pausa ("Copa Litorânea · etapa 2 de 3"). */
  titulo: string
  linha: string
  carro: string
  /** O acerto (asa) do carro; sem ele, o de fábrica. */
  acerto?: string
  /** Pista de PISTAS; o trânsito, a arrancada e o Parque têm a deles. */
  pista?: string
  clima?: { estacao: Estacao; tempo: Tempo }
  nivel?: Nivel
  voltas?: VoltasCorrida
  quantos?: QuantosRivais
  /** A grade pronta, da pole para trás (nomes; o jogador é EU): sem classificação. */
  grade?: readonly string[]
  /** Muda os rivais mais rápidos de uma etapa para a outra. */
  semente?: number
  via?: ViaTransito
  /** A etapa vale pontos: o resultado trava na bandeirada e Enter segue para a tabela. */
  campeonato?: boolean
  /** A preparação deste carro nesta prova (a da carreira); sem ela, a da Garagem. */
  prep?: Preparacao
  /** Fração do tempo de referência somada ao dos rivais (a carreira começa mais calma). */
  folgaRivais?: number
}

/** Um feito do jogador. Só provas limpas: o piloto de teste dirigindo não conta. */
export type Feito =
  | { tipo: "volta"; pista: string; carro: string; tempo: number; medalha: Medalha | null; molhado: boolean }
  | { tipo: "corrida"; pista: string; pos: number; de: number; largou: number; voltas: number; penal: number; molhado: boolean; abandonou: boolean }
  | { tipo: "drift"; pontos: number; maior: number; giros: number; perdidas: number }
  | { tipo: "transito"; pontos: number; combo: number; km: number }
  | { tipo: "arrancada"; ganhou: boolean; reacao: number | null; et: number | null; v: number | null }
  | { tipo: "fuga"; estrelas: number }
  | { tipo: "multa" }
  | { tipo: "preso" }
  | { tipo: "cones"; n: number }
  | { tipo: "guincho" }
  | { tipo: "tutorial" }
  | { tipo: "foto" }
  | { tipo: "sala" }
  | { tipo: "campeonato"; copa: string; pos: number }
  | { tipo: "desafio"; seguidos: number }
