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
  /**
   * s (m) de cada marco: entrada abre, linha do limitador, box, fim do limitador, fim do muro da
   * faixa de aceleração (`funde`: daí até `sai` o carro volta para a pista) e saída fecha.
   */
  entra: number; limita: number; box: number; libera: number; funde: number; sai: number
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
// 22 m por garagem (a F1 tem ~14–16 m de um ponto de parada ao outro, com uma vaga por equipe;
// aqui são duas vagas, e quem sai da de trás desvia do carro da da frente e do vizinho)
// `vao`: m livres entre uma garagem e a outra, se a reta deixar (dono, 09/12: "a distância entre os
// boxes de times diferentes deveria ser um pouco maior")
export const GARAGENS = { equipes: [0, 1, 2, -1, 3, 4, 5] as readonly number[], frente: 22, minima: 12, vao: 8, reservas: [6, 7] as readonly number[] }

/**
 * A equipe que um rival mostra (carro e garagem): a dele, menos quando o jogador pinta o carro
 * com ela; aí a dupla vira uma equipe reserva (dono, 09/12: "não poderia ter duas vezes a mesma
 * coisa"). A vaga continua a da garagem de sempre: só as cores mudam.
 */
export function equipeVisivel(equipe: number, doJogador: number): number {
  if (equipe < 0 || equipe !== doJogador) return equipe
  return GARAGENS.reservas.find((r) => r !== doJogador) ?? equipe
}
export const JOGADOR_GARAGEM = GARAGENS.equipes.indexOf(-1)

export const PIT = {
  /** km/h do limitador. */
  limite: 80,
  /**
   * m da entrada da pit lane até a linha do limitador, e da que o libera até a saída. Era 70: no
   * Autódromo de Teste (reta curta) não sobrava fila para o vão entre as garagens (22 → 28 m de
   * uma vaga de equipe à outra com 55). 7 rivais parando juntos, nas 4 pistas: nenhum muro.
   */
  limitador: 55,
  /** s de parada (troca dos quatro pneus). */
  troca: 2.6,
  /** m de cada lado de cada uma das duas vagas da garagem em que o carro pode parar para trocar. */
  folgaBox: 3,
  /** m entre o meio da garagem e cada uma das duas vagas. */
  vaga: 4.5,
  /**
   * m das bordas da pit lane até o centro do carro: a faixa de passagem (perto da mureta, a
   * "fast lane" da F1, que tem até 3,5 m) e a de trabalho (na porta da garagem). Entre as duas
   * sobram ~4 m de asfalto livre para quem sai da vaga.
   */
  passagem: 1.8, trabalho: 1.8,
  /** m/s abaixo dos quais o carro conta como parado no box. */
  parado: 1.2,
  /** Meia espessura da mureta (m). */
  meiaMureta: 0.25,
  /**
   * O recuo das garagens (dono, 09/12: "os boxes são muito apertados"): no trecho delas o muro
   * do lado da pit lane recua `recuo` m (as portas e a faixa de trabalho ficam ali dentro), com
   * `recuoFolga` m a mais nas pontas e `rampa` m de muro em diagonal até o muro de sempre. Com
   * isso a pit lane, na frente dos boxes, passa de ~6,4 m para ~10 m (na F1: a faixa rápida
   * tem até 3,5 m, e a de trabalho fica na porta das garagens).
   */
  recuo: 4, recuoFolga: 8, rampa: 10,
  /** Grama mínima (m) para caber a pit lane. */
  gramaMin: 8,
  /**
   * A faixa de aceleração depois do limitador (dono, 16/12: "imagina na vida real alguém saindo a
   * 80 km/h na mesma pista que tem gente a 270, papo de ser desintegrado"). Como nos autódromos de
   * verdade: passada a linha do limitador o carro acelera livre por `acelera` m, com o muro entre
   * ele e a pista (de 80 a ~170 km/h a 0,6 g), e volta para ela em `funde` m, terminando pelo menos
   * `antesDaCurva` m antes do fim da reta (lá o pelotão já está freando). Onde a reta não dá, fica
   * como era.
   */
  acelera: 200, funde: 60, antesDaCurva: 200,
}

/** m de reta (curvatura abaixo de 1/600 m) a partir da linha de largada. */
function retaDaLargada(p: Pista): number {
  const passo = p.comprimento / p.n
  let i = 0
  while (i < p.n / 2 && Math.abs(p.k[i]) < 1 / 600) i++
  return i * passo
}

/** Monta a pit lane da pista, ou null (sem boxes ou sem espaço). */
export function pitDa(p: Pista, comBoxes: boolean): Pit | null {
  const grama = p.muro - p.meia
  if (!comBoxes || grama < PIT.gramaMin) return null
  // a reta precisa ir até a saída: as pistas com boxes têm ~500 m ou mais depois da linha
  const reta = Math.min(500, p.comprimento * 0.2)
  const sai0 = reta - 40
  const dentro = p.meia + 1.6, mureta = p.meia + 0.8
  const limita = PIT.limitador, libera = sai0 - PIT.limitador, n = GARAGENS.equipes.length
  // a faixa de aceleração, se a reta deixar; senão a saída de sempre, logo depois do limitador
  const longe = Math.min(libera + PIT.acelera + PIT.funde, retaDaLargada(p) - PIT.antesDaCurva)
  const sai = Math.max(sai0, longe), funde = Math.max(libera, sai - PIT.funde)
  // as garagens ocupam o trecho do limitador, com folga para entrar e sair da faixa de trabalho
  // (e um vão entre elas, se sobrar espaço)
  const espaco = libera - limita - 30
  const largura = Math.max(GARAGENS.minima, Math.min(GARAGENS.frente, (espaco - (n - 1) * GARAGENS.vao) / n))
  const vao = Math.max(0, Math.min(GARAGENS.vao, (espaco - n * largura) / (n - 1)))
  const meio = (limita + libera) / 2, garagens = Array.from({ length: n }, (_, k) => Math.round(meio + (k - (n - 1) / 2) * (largura + vao)))
  return {
    lado: -1, entra: 12, limita, box: garagens[JOGADOR_GARAGEM], libera, funde, sai,
    dentro, mureta, eixo: -(dentro + (p.muro - 0.4 - dentro) / 2), garagens, largura,
  }
}

/** A vaga (s) do carro: a garagem da equipe dele, a 1ª ou a 2ª vaga. */
export function vagaDe(pit: Pit, equipe: number, segundo: boolean): number {
  const k = Math.max(0, GARAGENS.equipes.indexOf(equipe))
  return pit.garagens[k] + (segundo ? PIT.vaga : -PIT.vaga)
}

/**
 * Na frente das garagens (o trecho delas e do recuo, do lado da pit lane, com `folga` m a mais
 * nas pontas): ali não há o muro de sempre, placa nem torcida, só as portas.
 */
export function naFrenteDasGaragens(pit: Pit | null, s: number, lado: number, folga = 2): boolean {
  if (!pit || Math.sign(lado) !== pit.lado) return false
  const g = pit.garagens, meia = pit.largura / 2 + PIT.recuoFolga + PIT.rampa + folga
  return s > g[0] - meia && s < g[g.length - 1] + meia
}

/** Quanto o muro do lado da pit lane recua em `s` (0 fora do trecho das garagens, `PIT.recuo` na frente delas). */
export function recuoDo(pit: Pit, s: number): number {
  const g = pit.garagens, meia = pit.largura / 2 + PIT.recuoFolga
  const a = g[0] - meia, b = g[g.length - 1] + meia
  if (s >= a && s <= b) return PIT.recuo
  const fora = s < a ? a - s : s - b
  return fora >= PIT.rampa ? 0 : PIT.recuo * (1 - fora / PIT.rampa)
}

/** O muro de um lado (`sinal` ±1) em `s`: o de sempre, recuado no trecho das garagens. */
export const muroDoLado = (p: Pista, s: number, sinal: number) => (p.pit && sinal === p.pit.lado ? p.muro + recuoDo(p.pit, s) : p.muro)

/** `s` está na frente da boca de alguma garagem (nos vãos entre elas não)? */
export const naGaragem = (pit: Pit, s: number) => pit.garagens.some((g) => Math.abs(s - g) < pit.largura / 2)

/** Afastamento (m, sem sinal) das portas das garagens. */
export const portaDasGaragens = (p: Pista) => p.muro + PIT.recuo

/** Lado (m, com sinal) da faixa de passagem e da de trabalho da pit lane. */
export const faixaPassagem = (pit: Pit) => pit.lado * (pit.dentro + PIT.passagem)
export const faixaTrabalho = (p: Pista, pit: Pit) => pit.lado * (portaDasGaragens(p) - 0.4 - PIT.trabalho)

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

/**
 * No box (para trocar): numa das duas vagas da garagem do jogador e do lado da pit lane. Antes
 * contava do meio da garagem, e com as vagas a 4,5 m dele parar no contorno amarelo não trocava
 * (dono, 09/12: "paro no amarelo e não faz nada").
 */
export function noBox(pit: Pit, proj: Projecao): boolean {
  const ate = Math.min(Math.abs(proj.s - (pit.box - PIT.vaga)), Math.abs(proj.s - (pit.box + PIT.vaga)))
  return ate < PIT.folgaBox && proj.lado * pit.lado > pit.mureta
}

/** Onde há mureta (s), para a física e o desenho: do limitador até o fim da faixa de aceleração. */
export const temMureta = (pit: Pit, s: number) => entre(s, pit.limita, pit.funde)
