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
}

export const PIT = {
  /** km/h do limitador. */
  limite: 80,
  /** s de parada (troca dos quatro pneus). */
  troca: 2.6,
  /** s a mais para desamassar o carro destruído (proporcional ao dano médio, dano.ts). */
  conserto: 8,
  /** m de cada lado do box em que o carro pode parar para trocar. */
  folgaBox: 9,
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
  return {
    lado: -1, entra: 12, limita: 70, box: Math.round(sai * 0.5), libera: sai - 70, sai,
    dentro, mureta, eixo: -(dentro + (p.muro - 0.4 - dentro) / 2),
  }
}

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
