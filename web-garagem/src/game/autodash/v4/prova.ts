// AutoDash V4 — uma prova marcada de fora do lobby: a etapa do campeonato (campeonato.ts), o evento
// da carreira (carreira-eventos.ts) e o desafio do dia (desafio-do-dia.ts). Ela manda no modo, na
// pista e no carro só nesta corrida (nada disso é gravado como escolha do lobby) e trava as teclas
// que trocariam essas coisas no meio.
// E `Feito`: o que aconteceu numa prova, contado uma vez, para quem dá conquista ou cobra meta.
import type { Estacao, Tempo } from "./clima"
import type { VoltasCorrida } from "./corrida"
import type { JeitoDosRivais } from "./disputa"
import { MEDALHAS, type Medalha } from "./medalhas"
import type { Nivel } from "./ritmo"
import type { QuantosRivais } from "./rivais"
import type { ViaTransito } from "./salvos"
import type { Preparacao } from "./preparacao"

// o nível dos rivais (estudo 22): o tipo, as opções com rótulo e o padrão moram em disputa.ts, que
// usa; daqui o lobby e a carreira os pegam junto com a Prova
export { type JeitoDosRivais, JEITOS_DOS_RIVAIS, JEITO_DOS_RIVAIS_PADRAO } from "./disputa"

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
  /** Contra o relógio da carreira: quanto cada medalha paga agora (R$; 0 = já recebido). */
  premioRelogio?: Readonly<Record<"ouro" | "prata" | "bronze" | "sem", number>>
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
  /**
   * O nível dos rivais (estudo 22): "educados" (o bot de antes), "duros" ou "sujos" (até freada de
   * teste). Sem dizer, `JEITO_DOS_RIVAIS_PADRAO` ("duros"); a carreira começa educada se quiser.
   */
  rivais?: JeitoDosRivais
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

// ---------- o fim da prova (estudo 20, frente B) ----------

/** Voltas do contra o relógio da carreira quando o evento não diz (a melhor delas vale). */
export const VOLTAS_RELOGIO = 3

/** O contra o relógio da carreira: as voltas pedidas e o alvo (o ouro, que paga tudo). Outras provas: null. */
export function relogioDaCarreira(p: Prova | undefined): { voltas: number; alvo: number | null } | null {
  if (!p?.daCarreira || p.modo !== "relogio") return null
  return { voltas: p.voltas || VOLTAS_RELOGIO, alvo: (p.pista ? MEDALHAS[p.pista]?.[p.carro]?.ouro : undefined) ?? null }
}

/** O que diz se a prova acabou para o jogador, em cada modo (jogo.ts `acabou`). */
export interface EstadoDoFim {
  corrida?: { fase: string } | null
  drift?: { fim: unknown } | null
  /** O do trânsito: `fim` é o motivo (texto) ou null. */
  placar?: { fim: unknown } | null
  arrancada?: { fase: string } | null
  relogio?: { fim: boolean } | null
  online?: { terminou: boolean } | null
}

/**
 * A prova acabou para o jogador: a bandeirada da corrida (e da sala ao vivo), a 3ª volta do drift
 * e do trânsito, os 402 m da arrancada e as voltas do contra o relógio da carreira. A sessão
 * livre não acaba.
 */
export const acabouAProva = (e: EstadoDoFim) =>
  e.corrida?.fase === "fim" || !!e.drift?.fim || !!e.placar?.fim || e.arrancada?.fase === "fim" || !!e.relogio?.fim || !!e.online?.terminou

/**
 * Enter (ou o botão) no fim: a etapa do campeonato segue para a tabela e toda prova da carreira
 * volta para o hub dela (a de corrida, o relógio, o drift e a arrancada), em vez de correr de novo.
 */
export const seguirNoFim = (p: Prova | undefined, acabou: boolean, corridaNoFim: boolean) =>
  (!!p?.campeonato && corridaNoFim) || (!!p?.daCarreira && acabou)
