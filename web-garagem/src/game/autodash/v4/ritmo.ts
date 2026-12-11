// AutoDash V4 — ritmo: quanto o piloto automático faz de volta em cada fator, por pista e
// carro, e o tempo que cada rival pede (estudo 08-npcs.md, passo 4; linha C1 da V5).
//
// O rival é pedido em **tempo de volta**, não em fração da aderência: a tabela abaixo
// converte um no outro. Ela é gerada pelo piloto (`tempoDoPiloto`) e conferida no teste
// `ritmo.test.ts`, que imprime a linha certa se o piloto, a pista ou o carro mudar. As
// medalhas (medalhas.ts) saem da mesma tabela.
//
// Sem rubber band: o tempo pedido sai do nível escolhido e do recorde do jogador antes da
// corrida; durante a corrida nada do rival olha para onde o jogador está.
import { type CarroDef, HZ, velocidade } from "./carro"
import { linhaGuardada, perfil } from "./linha"
import { novoMundo, passoMundo, resgatar } from "./mundo"
import { comandar } from "./piloto"
import { type Pista } from "./pista"
import { VENTO_PADRAO } from "./vento"

/** Os fatores da tabela (fração da aderência), do mais lento ao mais rápido. */
export const FATORES = [0.6, 0.7, 0.8, 0.84, 0.88, 0.92, 0.96, 1] as const

/**
 * Tempo de volta (s) do piloto em cada fator de `FATORES`: pista → id do carro (carros.ts).
 * Com o vento do jogo, média das duas primeiras voltas lançadas, no acerto de cada carro
 * (o CARCARÁ no acerto padrão). Gerado em 05/12 pelo piloto da C1; a TORMENTA de novo em
 * 06/12, na classe GT, e os cinco da classe Rua no mesmo dia; o FAÍSCA, o TROPEIRO, o SUÇUARANA, o BRASA, o CANGACEIRO e o ESTRELA em 11/12.
 */
export const RITMO: Record<string, Record<string, readonly number[]>> = {
  // TABELA_RITMO=1 npx vitest run ritmo imprime estas linhas de novo
  "serra-longa": {
    carcara: [74.40, 70.65, 68.52, 67.49, 66.56, 65.68, 65.04, 64.49],
    tormenta: [74.35, 71.21, 68.18, 67.16, 66.17, 65.28, 64.62, 64.14],
    sucuarana: [74.05, 70.96, 68.00, 67.06, 66.12, 65.26, 64.52, 63.89],
    brasa: [74.39, 70.82, 68.43, 67.39, 66.42, 65.57, 64.91, 64.32],
    cangaceiro: [74.32, 71.28, 68.17, 67.24, 66.28, 65.42, 64.64, 63.99],
    zenite: [64.74, 61.23, 58.74, 57.64, 56.67, 55.93, 55.51, 55.16],
    estrela: [65.27, 61.59, 58.88, 58.03, 57.11, 56.23, 55.44, 54.88],
    raijin: [83.89, 79.91, 76.95, 75.87, 74.93, 74.12, 73.43, 72.82],
    hayate: [83.83, 79.79, 76.65, 75.62, 74.75, 73.99, 73.34, 72.73],
    kitsune: [83.77, 79.93, 77.00, 75.97, 75.04, 74.24, 73.55, 73.02],
    taifu: [84.09, 79.88, 76.58, 75.52, 74.90, 74.03, 73.59, 72.91],
    oni: [83.51, 79.83, 77.20, 76.20, 75.28, 74.41, 73.66, 73.02],
    faisca: [83.84, 79.56, 76.64, 76.29, 75.50, 74.53, 73.71, 73.03],
    tropeiro: [83.87, 79.88, 77.02, 75.92, 74.96, 74.14, 73.45, 72.87],
  },
  "proto-1": {
    carcara: [48.76, 46.24, 44.45, 43.89, 43.37, 42.92, 42.49, 42.09],
    tormenta: [48.58, 46.18, 44.53, 43.98, 43.48, 43.09, 42.67, 42.29],
    sucuarana: [48.50, 46.08, 44.36, 43.83, 43.34, 42.94, 42.53, 42.14],
    brasa: [48.77, 46.28, 44.52, 43.93, 43.43, 42.96, 42.54, 42.15],
    cangaceiro: [48.84, 46.32, 44.54, 43.97, 43.46, 43.09, 42.65, 42.22],
    zenite: [43.88, 41.18, 39.29, 38.70, 38.19, 37.73, 37.30, 36.92],
    estrela: [44.29, 41.51, 39.47, 38.86, 38.36, 37.90, 37.47, 37.12],
    raijin: [54.44, 51.60, 49.65, 49.03, 48.46, 47.94, 47.50, 47.11],
    hayate: [54.57, 51.69, 49.72, 49.08, 48.48, 47.95, 47.47, 47.00],
    kitsune: [54.17, 51.44, 49.56, 48.95, 48.40, 47.91, 47.49, 47.05],
    taifu: [54.80, 51.86, 49.81, 49.15, 48.55, 48.00, 47.51, 47.07],
    oni: [53.79, 51.27, 49.43, 48.85, 48.34, 47.88, 47.45, 47.06],
    faisca: [54.08, 51.47, 49.65, 49.04, 48.43, 47.87, 47.49, 47.07],
    tropeiro: [54.46, 51.60, 49.63, 49.01, 48.44, 47.93, 47.49, 47.06],
  },
  // Rua do Porto (D3, 05/12), gerada pelo mesmo piloto
  "porto": {
    carcara: [43.46, 40.86, 39.17, 38.59, 38.08, 37.65, 37.24, 36.87],
    tormenta: [43.08, 40.65, 38.97, 38.42, 37.91, 37.46, 37.06, 36.69],
    sucuarana: [43.14, 40.68, 38.97, 38.41, 37.89, 37.43, 37.03, 36.66],
    brasa: [43.47, 40.89, 39.20, 38.65, 38.14, 37.69, 37.28, 36.91],
    cangaceiro: [43.66, 41.18, 39.39, 38.80, 38.25, 37.76, 37.34, 36.97],
    zenite: [41.15, 38.20, 36.14, 35.52, 34.98, 34.49, 34.08, 33.70],
    estrela: [41.46, 38.48, 36.36, 35.75, 35.20, 34.71, 34.29, 33.91],
    raijin: [48.18, 45.34, 43.37, 42.73, 42.17, 41.68, 41.23, 40.85],
    hayate: [48.55, 45.59, 43.60, 42.95, 42.36, 41.85, 41.40, 41.02],
    kitsune: [47.70, 44.99, 43.15, 42.55, 42.01, 41.52, 41.06, 40.67],
    taifu: [48.71, 45.69, 43.74, 43.11, 42.55, 42.03, 41.58, 41.19],
    oni: [47.15, 44.53, 42.74, 42.14, 41.60, 41.12, 40.69, 40.32],
    faisca: [48.31, 45.62, 43.67, 43.04, 42.45, 41.94, 41.49, 41.12],
    tropeiro: [48.19, 45.33, 43.41, 42.79, 42.23, 41.71, 41.27, 40.88],
  },
  // Circuito do Planalto (estudo 11, 05/12), gerado pelo mesmo piloto
  "planalto": {
    carcara: [107.84, 103.07, 99.37, 98.24, 97.29, 96.47, 95.96, 95.31],
    tormenta: [107.87, 103.04, 99.78, 99.00, 98.24, 97.56, 96.89, 96.45],
    sucuarana: [107.69, 102.97, 99.44, 98.65, 97.90, 97.23, 96.52, 95.93],
    brasa: [107.74, 103.09, 99.36, 98.18, 97.29, 96.55, 96.01, 95.41],
    cangaceiro: [107.92, 103.12, 99.71, 98.48, 97.70, 96.97, 96.30, 95.64],
    zenite: [94.44, 89.76, 86.49, 85.59, 85.03, 84.51, 84.06, 83.56],
    estrela: [95.24, 89.99, 86.37, 85.44, 84.63, 83.87, 83.21, 82.74],
    raijin: [122.00, 116.16, 112.24, 110.98, 109.85, 108.83, 108.07, 107.32],
    hayate: [122.33, 116.60, 112.54, 111.22, 110.04, 109.05, 108.18, 107.47],
    kitsune: [121.82, 116.26, 112.49, 111.26, 110.16, 109.19, 108.41, 107.65],
    taifu: [122.10, 115.96, 111.61, 110.18, 108.98, 107.94, 107.04, 106.25],
    oni: [121.80, 116.80, 112.94, 111.78, 110.92, 110.14, 109.42, 108.76],
    faisca: [121.55, 116.57, 112.46, 111.15, 110.00, 109.01, 108.15, 107.47],
    tropeiro: [122.14, 116.33, 112.04, 110.78, 109.69, 108.69, 107.87, 107.17],
  },
  // Circuito do Litoral (estudo 01, passo 4, 06/12), gerado pelo mesmo piloto
  "litoral": {
    carcara: [51.76, 49.02, 46.97, 46.30, 45.79, 45.33, 44.96, 44.62],
    tormenta: [51.43, 48.66, 46.92, 46.44, 45.93, 45.54, 45.14, 44.94],
    sucuarana: [51.40, 48.66, 46.79, 46.29, 45.78, 45.36, 44.92, 44.68],
    brasa: [51.74, 49.00, 46.94, 46.31, 45.80, 45.34, 45.02, 44.62],
    cangaceiro: [51.78, 49.03, 46.98, 46.39, 45.93, 45.50, 45.05, 44.65],
    zenite: [45.75, 42.76, 40.75, 40.21, 39.67, 39.20, 38.80, 38.45],
    estrela: [46.43, 43.37, 41.08, 40.44, 39.92, 39.43, 38.99, 38.59],
    raijin: [58.21, 55.19, 52.98, 52.28, 51.61, 51.07, 50.63, 50.25],
    hayate: [58.36, 55.31, 52.96, 52.25, 51.60, 51.03, 50.56, 50.16],
    kitsune: [57.95, 55.01, 52.87, 52.16, 51.53, 51.07, 50.64, 50.23],
    taifu: [58.51, 55.34, 53.14, 52.40, 51.75, 51.19, 50.68, 50.31],
    oni: [57.42, 54.47, 52.50, 51.95, 51.44, 50.97, 50.55, 50.17],
    faisca: [57.76, 54.78, 52.67, 51.95, 51.28, 50.77, 50.31, 49.89],
    tropeiro: [58.30, 55.25, 53.03, 52.32, 51.68, 51.11, 50.65, 50.26],
  },
}

/**
 * Volta do piloto no `fator`: média das duas primeiras voltas lançadas com o vento do jogo.
 * Volta inválida ou resgate dá `NaN` (o fator não serve). ~0,1–0,2 s de CPU: só nos testes.
 */
export function tempoDoPiloto(p: Pista, def: CarroDef, fator: number): number {
  const t = linhaGuardada(p), v = perfil(t, def, { fator })
  const w = novoMundo(p, def); w.vento = VENTO_PADRAO
  const pil = { trajeto: t, alvo: (_: unknown, i: number) => v[i] }
  const tempos: number[] = []
  let linhas = 0, parado = 0
  for (let q = 0; q < 400 * HZ && tempos.length < 2; q++) {
    const antes = w.voltaIni
    passoMundo(w, comandar(w, pil))
    parado = velocidade(w.carro) < 1.5 ? parado + 1 / HZ : 0
    if (parado > 1.5) { resgatar(w); return NaN }
    if (w.voltaIni !== antes && ++linhas >= 3) {
      if (!w.ultimaValida) return NaN
      tempos.push(w.ultima!)
    }
  }
  return tempos.length === 2 ? (tempos[0] + tempos[1]) / 2 : NaN
}

/** Os tempos da tabela para a pista e o carro, ou null se não houver. */
export function ritmoDe(pista: string, carro: string): readonly number[] | null {
  return RITMO[pista]?.[carro] ?? null
}

/**
 * O fator que faz a volta em `tempo` s (interpolando a tabela). Abaixo do tempo a 100% dá 1
 * (o piloto não anda mais que isso); acima do tempo a 60% dá 0,6. Sem tabela, null.
 */
export function fatorPara(pista: string, carro: string, tempo: number): number | null {
  const r = ritmoDe(pista, carro)
  if (!r) return null
  const n = FATORES.length
  if (tempo <= r[n - 1]) return FATORES[n - 1]
  if (tempo >= r[0]) return FATORES[0]
  for (let k = 0; k < n - 1; k++) {
    if (tempo <= r[k] && tempo >= r[k + 1]) {
      const f = FATORES[k] + (FATORES[k + 1] - FATORES[k]) * (r[k] - tempo) / (r[k] - r[k + 1])
      return Math.round(f * 1000) / 1000 // poucos valores diferentes: o perfil fica guardado por fator
    }
  }
  return null
}

export type Nivel = "tranquilos" | "pareo" | "dificeis"
export const NIVEIS: readonly Nivel[] = ["tranquilos", "pareo", "dificeis"]
export const NOME_NIVEL: Record<Nivel, string> = { tranquilos: "tranquilos", pareo: "páreo", dificeis: "difíceis" }

/**
 * Quanto o rival mais rápido do grupo fica do tempo de referência (s): tranquilos +2,0,
 * páreo no próprio tempo (o grupo fica entre ele e +0,8), difíceis −0,5. Os outros vêm
 * `ESPACO` s atrás um do outro.
 */
export const FOLGA: Record<Nivel, number> = { tranquilos: 2, pareo: 0, dificeis: -0.5 }
export const ESPACO = 0.4

/**
 * Tempo pedido a cada um dos `n` rivais. A referência é o recorde do jogador naquela pista e
 * carro, ou o ouro se ele ainda não tiver recorde.
 */
export function temposDosRivais(nivel: Nivel, referencia: number, n = 3): number[] {
  // com mais de 3 o espaço encolhe (0,3 s): 7 rivais ficam em 1,8 s, e não em 2,4 s; com 11, 0,2 s (2 s do primeiro ao último)
  const e = n > 7 ? 0.2 : n > 3 ? 0.3 : ESPACO
  return Array.from({ length: n }, (_, k) => referencia + FOLGA[nivel] + k * e)
}
