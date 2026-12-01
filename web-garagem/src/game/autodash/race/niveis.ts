// AutoDash — race/niveis.ts. Nível dos bots da corrida com bots.
//
// O ritmo é uma fração da máxima do SEU carro, fixado na largada: nada de
// elástico (o bot não olha para onde você está). Playtest 01/12: "falta a corrida
// ficar mais difícil" — o ritmo antigo era ~183 km/h para qualquer carro.
import { type CarSpec } from "../data"

export const NIVEIS_CORRIDA = [
  { nome: "FÁCIL", fracao: 0.76, erro: 0.26, arranque: 0.8 },
  { nome: "MÉDIO", fracao: 0.87, erro: 0.1, arranque: 1.12 },
  { nome: "DIFÍCIL", fracao: 0.93, erro: 0.03, arranque: 1.22 },
] as const

/** Como um bot pilota: cruzeiro em pista limpa (km/h) e chance de errar (0..1). */
export interface RitmoBot { ritmo: number; erro: number; arranque: number }

export const ritmoDoNivel = (nivel: { fracao: number; erro: number; arranque: number }, carro: CarSpec): RitmoBot =>
  ({ ritmo: carro.topSpeed * nivel.fracao, erro: nivel.erro, arranque: nivel.arranque })

/** Sala online completada com bots: o ritmo de antes, igual para qualquer carro. */
export const RITMO_ONLINE: RitmoBot = { ritmo: 185, erro: 0.26, arranque: 0.8 }

/**
 * Quanto um bot acelera (km/h por s) nesta velocidade, antes do fator do nível.
 * Cai com a velocidade como a de um carro, mas fica ACIMA da do jogador de
 * propósito: o bot é segurado pelo trânsito, erra e não usa nitro.
 */
export const aceleracaoBot = (v: number) => (v < 100 ? 28 : v < 180 ? 28 - (v - 100) * 0.23 : Math.max(5, 9.6 - (v - 180) * 0.07))
