// AutoDash V4 — uma prova marcada de fora do lobby: a etapa do campeonato (campeonato.ts), o evento
// da carreira (carreira-eventos.ts) e o desafio do dia (desafio-do-dia.ts). Ela manda no modo, na
// pista e no carro só nesta corrida (nada disso é gravado como escolha do lobby) e trava as teclas
// que trocariam essas coisas no meio.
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
  // a carreira de outro nível (dono, 24/12; carreira-eventos.ts): tudo opcional, sem dizer é a prova de sempre
  /** Prova da carreira (copa ou evento): no fim volta ao hub dela, e o feito leva dano e paradas. */
  daCarreira?: boolean
  /** Evento avulso da carreira (id do calendário): o resultado vai para ela, não para o campeonato. */
  evento?: string
  /** O nitro comprado na carreira vale nesta prova (só em evento que deixa). */
  nitro?: boolean
  /** Eliminação: a cada volta do líder, o último sai (carreira-provas.ts quemSai). */
  eliminacao?: boolean
  /** Resistência: sem ao menos uma parada no box, o resultado não vale (carreira-eventos.ts). */
  paradaObrigatoria?: boolean
  /** O combustível vale (ou não) nesta prova, por cima da opção do lobby. */
  combustivel?: boolean
  /** A equipe do engenheiro contratado: quantas vezes mais rápida que a de sempre (1 = igual). */
  equipe?: number
  /** Só estes rivais (nomes de RIVAIS), no lugar dos primeiros `quantos`: o duelo e a aposta. */
  quem?: readonly string[]
  /** O carro de cada rival nomeado, quando é da classe do jogador. */
  carrosRivais?: Readonly<Record<string, string>>
  /**
   * O adesivo do patrocinador da carreira (carreira-patrocinio.ts): o texto e as cores. O desenho
   * no carro é do visual (adesivos.ts); até lá, só o dado vem pronto.
   */
  adesivo?: { texto: string; cor: number; fundo: number }
}

/** Um feito do jogador. Só provas limpas: o piloto de teste dirigindo não conta. */
export type Feito =
  | { tipo: "volta"; pista: string; carro: string; tempo: number; medalha: Medalha | null; molhado: boolean }
  | {
    tipo: "corrida"; pista: string; pos: number; de: number; largou: number; voltas: number; penal: number; molhado: boolean; abandonou: boolean
    /** Só na prova da carreira (jogo.ts `fez`): o dano no fim (0 a 1), as paradas no box e a melhor volta. */
    dano?: number; paradas?: number; melhorVolta?: number | null
  }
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
