// AutoDash V4 — pit lane (dono, 08/12: "uma saída da pista, igual a F1 tem para quando vão
// trocar pneus, aquele corredor que diminui velocidade e é menor").
//
// A pista não tem espaço para um corredor por trás do muro (o muro, a arquibancada e os boxes
// já estão lá), então a pit lane ocupa a faixa de grama da reta dos boxes, do lado deles
// (direita), entre a pista e o muro. A largada fica no começo da reta em todas as pistas: a
// entrada vem logo depois da linha, o box no meio e a saída antes da 1ª curva. Uma mureta baixa
// separa a pit lane da pista entre as duas linhas do limitador; na entrada e na saída o asfalto
// é aberto (o carro atravessa em diagonal).
//
// Dentro, entre as linhas, o limitador segura o carro em 80 km/h. Parado no box, o carro troca
// o pneu (pneus.ts). Uma parada custa ~12 s: o bastante para não valer em corrida curta e valer
// quando o pneu já caiu.

import type { Pista, Projecao } from "./pista"

export interface Pit {
  /** Lado da pit lane (-1 = direita, o dos boxes). */
  lado: -1 | 1
  /** s (m) de cada marco: entrada abre, linha do limitador, box, fim do limitador, saída fecha. */
  entra: number; limita: number; box: number; libera: number; sai: number
  /** Afastamento lateral (m, sem sinal): borda de dentro da pit lane e o eixo da mureta. */
  dentro: number; mureta: number
  /** Centro da pit lane (m, com sinal), onde o carro anda e para. */
  eixo: number
  /** s (m) do meio de cada garagem (GARAGENS), na ordem em que ficam na pit lane. */
  garagens: number[]
  /** m de frente de cada garagem. */
  largura: number
}

/**
 * As garagens (lote 4, dono 09/12: "não é um box propriamente dito, é só um pit lane, tinha
 * que ter um box ali dentro"): uma por equipe dos rivais (EQUIPES 0 a 5, em dupla como na F1) e
 * a do jogador no meio. Cada uma tem duas vagas, uma atrás da outra.
 */
export const GARAGENS = { equipes: [0, 1, 2, -1, 3, 4, 5] as readonly number[], frente: 14, minima: 9 }
export const JOGADOR_GARAGEM = GARAGENS.equipes.indexOf(-1)

export const PIT = {
  /** km/h do limitador. */
  limite: 80,
  /** s de parada (troca dos quatro pneus). */
  troca: 2.6,
  /** m de cada lado da vaga em que o carro pode parar para trocar. */
  folgaBox: 4.5,
  /** m entre o meio da garagem e cada uma das duas vagas. */
  vaga: 3.3,
  /** m das bordas da pit lane até o centro do carro: a faixa de passagem (perto da mureta)
   * e a de trabalho (na porta da garagem). */
  passagem: 1.4, trabalho: 1.5,
  /** m/s abaixo dos quais o carro conta como parado no box. */
  parado: 1.2,
  /** Meia espessura da mureta (m). */
  meiaMureta: 0.25,
  /** Grama mínima (m) para caber a pit lane. */
  gramaMin: 8,
}

/** Monta a pit lane da pista, ou null (sem boxes ou sem espaço). */
export function pitDa(p: Pista, comBoxes: boolean): Pit | null {
  const grama = p.muro - p.meia
  if (!comBoxes || grama < PIT.gramaMin) return null
  // a reta precisa ir até a saída: as pistas com boxes têm ~500 m ou mais depois da linha
  const reta = Math.min(500, p.comprimento * 0.2)
  const sai = reta - 40
  const dentro = p.meia + 2.2, mureta = p.meia + 1.1
  const limita = 70, libera = sai - 70, n = GARAGENS.equipes.length
  // as garagens ocupam o trecho do limitador, com folga para entrar e sair da faixa de trabalho
  const largura = Math.max(GARAGENS.minima, Math.min(GARAGENS.frente, (libera - limita - 30) / n))
  const meio = (limita + libera) / 2, garagens = Array.from({ length: n }, (_, k) => Math.round(meio + (k - (n - 1) / 2) * largura))
  return {
    lado: -1, entra: 12, limita, box: garagens[JOGADOR_GARAGEM], libera, sai,
    dentro, mureta, eixo: -(dentro + (p.muro - 0.4 - dentro) / 2), garagens, largura,
  }
}

/** A vaga (s) do carro: a garagem da equipe dele, a 1ª ou a 2ª vaga. */
export function vagaDe(pit: Pit, equipe: number, segundo: boolean): number {
  const k = Math.max(0, GARAGENS.equipes.indexOf(equipe))
  return pit.garagens[k] + (segundo ? PIT.vaga : -PIT.vaga)
}

/**
 * Na frente das garagens (o trecho delas, do lado da pit lane, com `folga` m a mais nas
 * pontas): ali não há muro, placa nem torcida, só as portas.
 */
export function naFrenteDasGaragens(pit: Pit | null, s: number, lado: number, folga = 2): boolean {
  if (!pit || Math.sign(lado) !== pit.lado) return false
  const g = pit.garagens, meia = pit.largura / 2 + folga
  return s > g[0] - meia && s < g[g.length - 1] + meia
}

/** Lado (m, com sinal) da faixa de passagem e da de trabalho da pit lane. */
export const faixaPassagem = (pit: Pit) => pit.lado * (pit.dentro + PIT.passagem)
export const faixaTrabalho = (p: Pista, pit: Pit) => pit.lado * (p.muro - 0.4 - PIT.trabalho)

/** s dentro do trecho [a, b] (m desde a linha; sem volta, a pit lane não cruza a linha). */
export const entre = (s: number, a: number, b: number) => s >= a && s <= b

/** O carro está com o corpo na pit lane (do lado dela, além da borda de dentro, no trecho)? */
export function naPitLane(pit: Pit, s: number, lado: number): boolean {
  return entre(s, pit.entra, pit.sai) && lado * pit.lado > pit.dentro - 1.2
}

/**
 * O carro (meia largura `meia`) inteiro fora do asfalto, em (s, lado): a grama da física. A
 * pit lane é asfalto. Um lugar só para o jogador e os rivais perguntarem.
 */
export function foraDoAsfalto(p: Pista, s: number, lado: number, meia: number): boolean {
  return Math.abs(lado) > p.meia + meia && !(p.pit && naPitLane(p.pit, s, lado))
}

/** No trecho do limitador e do lado da pit lane (passou a linha branca). */
export function noLimitador(pit: Pit, proj: Projecao): boolean {
  return entre(proj.s, pit.limita, pit.libera) && proj.lado * pit.lado > pit.mureta
}

/** No box (para trocar): no trecho dele e do lado da pit lane. */
export function noBox(pit: Pit, proj: Projecao): boolean {
  return Math.abs(proj.s - pit.box) < PIT.folgaBox && proj.lado * pit.lado > pit.mureta
}

/** Onde há mureta (s), para a física e o desenho. */
export const temMureta = (pit: Pit, s: number) => entre(s, pit.limita, pit.libera)
