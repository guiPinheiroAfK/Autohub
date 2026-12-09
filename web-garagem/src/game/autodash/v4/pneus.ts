// AutoDash V4 — pneus: compostos e desgaste (dono, 08/12: "em partidas com tipo 11 voltas nós
// termos física de gasto de pneus, possível chuva ou alguma condição climática que possa exigir
// do jogador pneu diferente").
//
// Cada composto tem uma aderência no seco, na chuva e na neve e um ritmo de desgaste. O pneu
// gasta com o quanto ele trabalha (o uso do círculo de atrito) e com a distância; escorregando
// gasta muito mais. Gasto, ele perde aderência devagar até ~75% e depois cai de vez (o
// "penhasco"). O médio novo no seco é o carro calibrado de sempre (fator 1).
//
// Só a corrida com voltas usa pneus (jogo.ts): o contra o relógio, o drift e os outros modos
// seguem sem eles, para os recordes continuarem comparáveis.

import type { Superficie } from "./carro"
import type { Tempo } from "./clima"

export type Composto = "macio" | "medio" | "duro" | "chuva" | "neve"

export interface DadosComposto {
  nome: string
  /** Letra curta no HUD. */
  letra: string
  cor: string
  /** Aderência no seco, na chuva e na neve (multiplica a da superfície). */
  seco: number; chuva: number; neve: number
  /** Desgaste no seco e no molhado (1 = o médio no seco). */
  gastaSeco: number; gastaMolhado: number
  dica: string
}

export const COMPOSTOS: Record<Composto, DadosComposto> = {
  macio: { nome: "Macio", letra: "M", cor: "#ef4444", seco: 1.035, chuva: 0.9, neve: 0.84, gastaSeco: 1.7, gastaMolhado: 1.2, dica: "Mais aderência, gasta rápido: corrida curta ou com parada." },
  medio: { nome: "Médio", letra: "M", cor: "#facc15", seco: 1, chuva: 0.9, neve: 0.84, gastaSeco: 1, gastaMolhado: 0.8, dica: "O equilíbrio: aguenta umas 10 voltas." },
  duro: { nome: "Duro", letra: "D", cor: "#f1f5f9", seco: 0.97, chuva: 0.88, neve: 0.82, gastaSeco: 0.55, gastaMolhado: 0.45, dica: "Menos aderência, quase não gasta: corrida longa sem parar." },
  chuva: { nome: "Chuva", letra: "C", cor: "#3b82f6", seco: 0.93, chuva: 1.09, neve: 0.95, gastaSeco: 2.8, gastaMolhado: 0.7, dica: "Sulcos que tiram a água. No seco esquenta e se desmancha." },
  neve: { nome: "Cravos", letra: "N", cor: "#a5f3fc", seco: 0.88, chuva: 1, neve: 1.26, gastaSeco: 3.2, gastaMolhado: 0.6, dica: "Cravos que mordem a neve. No asfalto seco escorrega e gasta." },
}
export const LISTA_COMPOSTOS: readonly Composto[] = ["macio", "medio", "duro", "chuva", "neve"]
/** Letra do HUD sem repetir (o macio e o médio dividem o M). */
export const SIGLA: Record<Composto, string> = { macio: "MAC", medio: "MED", duro: "DUR", chuva: "CHV", neve: "NEV" }

export const PNEU_GASTO = {
  /** Desgaste por metro do médio no seco, num uso médio de volta rápida (~0,065 por 4 km). */
  porMetro: 0.065 / 4000,
  /** Peso do trabalho: (base + uso² · trabalho); o uso de uma volta normal dá ~1. */
  base: 0.5, trabalho: 0.9,
  /** Escorregando (eixo saturado) gasta esta vez mais. */
  escorrega: 2.5,
  /** Perda de aderência: linear até o penhasco, e depois mais forte. */
  perde: 0.1, penhasco: 0.75, cai: 0.3,
}

export interface Pneu { composto: Composto; desgaste: number }

export const novoPneu = (composto: Composto): Pneu => ({ composto, desgaste: 0 })

/** Quanto da aderência o desgaste deixa (1 novo, ~0,83 acabado). */
export function fatorDoDesgaste(d: number): number {
  const g = PNEU_GASTO
  return 1 - g.perde * d - g.cai * Math.max(0, d - g.penhasco)
}

/** O multiplicador da aderência do pneu nesta superfície. */
export function aderenciaDoPneu(p: Pneu, sup: Superficie): number {
  const c = COMPOSTOS[p.composto]
  const base = sup.agua === "neve" ? c.neve : sup.agua === "chuva" ? c.chuva : c.seco
  return base * fatorDoDesgaste(p.desgaste)
}

/**
 * Um passo de desgaste. `andou` em m, `uso` o maior uso dos dois eixos (carro.ts usoF/usoR,
 * > 1 saturado). Na grama e na brita o pneu quase não trabalha: gasta só pela distância.
 */
export function gastar(p: Pneu, sup: Superficie, andou: number, uso: number) {
  const c = COMPOSTOS[p.composto], g = PNEU_GASTO
  const u = Math.min(uso, 1.2)
  const trabalho = g.base + g.trabalho * u * u * (uso > 1 ? g.escorrega : 1)
  const ritmo = sup.agua ? c.gastaMolhado : c.gastaSeco
  p.desgaste = Math.min(1, p.desgaste + g.porMetro * andou * trabalho * ritmo)
}

/** O composto que o engenheiro põe para o tempo da pista. */
export function compostoDoTempo(t: Tempo, voltas = 5): Composto {
  if (t === "chuva") return "chuva"
  if (t === "neve") return "neve"
  return voltas <= 4 ? "macio" : voltas >= 12 ? "duro" : "medio"
}

/** O próximo da lista (a troca no box, tecla Z). */
export const proximoComposto = (c: Composto) => LISTA_COMPOSTOS[(LISTA_COMPOSTOS.indexOf(c) + 1) % LISTA_COMPOSTOS.length]
