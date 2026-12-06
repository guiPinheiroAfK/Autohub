// AutoDash — race/niveis.ts. Nível dos bots da corrida com bots.
//
// O ritmo é uma fração da máxima do SEU carro, fixado na largada: nada de
// elástico (o bot não olha para onde você está). Playtest 01/12: "falta a corrida
// ficar mais difícil" — o ritmo antigo era ~183 km/h para qualquer carro.
import { type CarSpec } from "../data"

export const NIVEIS_CORRIDA = [
  { nome: "FÁCIL", fracao: 0.76, erro: 0.26, arranque: 0.8, nitro: 0, fecha: 0, transito: 5 },
  { nome: "MÉDIO", fracao: 0.80, erro: 0.1, arranque: 0.87, nitro: 16, fecha: 0, transito: 6 },
  { nome: "DIFÍCIL", fracao: 0.84, erro: 0.04, arranque: 0.9, nitro: 11, fecha: 0.5, transito: 8 },
  { nome: "INSANO", fracao: 0.875, erro: 0.01, arranque: 0.95, nitro: 9, fecha: 1, transito: 10 },
] as const

/**
 * Como um bot pilota. `ritmo`: cruzeiro em pista limpa (km/h). `erro` 0..1: chance
 * de errar. `arranque`: fator da aceleração. `nitro`: s entre rajadas (0 = sem).
 * `fecha` 0..1: vontade de fechar a porta. `transito`: carros na pista.
 * Nada olha para a sua posição para andar mais ou menos (sem elástico).
 */
export interface RitmoBot { ritmo: number; erro: number; arranque: number; nitro: number; fecha: number; transito: number }

export const ritmoDoNivel = (nivel: (typeof NIVEIS_CORRIDA)[number] | Omit<RitmoBot, "ritmo"> & { fracao: number }, carro: CarSpec): RitmoBot =>
  ({ ritmo: carro.topSpeed * nivel.fracao, erro: nivel.erro, arranque: nivel.arranque, nitro: nivel.nitro, fecha: nivel.fecha, transito: nivel.transito })

/** Sala online completada com bots: o ritmo de antes, igual para qualquer carro. */
export const RITMO_ONLINE: RitmoBot = { ritmo: 185, erro: 0.26, arranque: 0.8, nitro: 0, fecha: 0, transito: 5 }

/** Rajada de nitro de um bot: quanto dura e quanto sobe o teto e a aceleração. */
export const NITRO_BOT = { dura: 2.2, teto: 1.12, forca: 1.8 }
/** Fechar a porta: janela atrás do bot (u), atraso para reagir e descanso (s). */
export const FECHADA = { de: 450, ate: 3600, reage: 0.5, descanso: 4.5 }

/**
 * Quanto um bot acelera (km/h por s) nesta velocidade, antes do fator do nível.
 * Cai com a velocidade como a de um carro, mas fica ACIMA da do jogador de
 * propósito: o bot é segurado pelo trânsito, erra e não usa nitro.
 */
export const aceleracaoBot = (v: number) => (v < 100 ? 28 : v < 180 ? 28 - (v - 100) * 0.23 : Math.max(5, 9.6 - (v - 180) * 0.07))
