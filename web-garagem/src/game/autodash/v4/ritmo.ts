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
    estrela: [65.28, 61.60, 58.89, 58.04, 57.12, 56.25, 55.45, 54.89],
    raijin: [83.96, 79.96, 77.02, 75.93, 75.00, 74.21, 73.51, 72.90],
    hayate: [83.85, 79.84, 76.71, 75.69, 74.81, 74.05, 73.41, 72.80],
    kitsune: [83.77, 79.93, 77.00, 75.97, 75.04, 74.24, 73.55, 73.02],
    taifu: [84.24, 80.02, 76.68, 75.64, 75.09, 74.22, 73.80, 73.09],
    oni: [83.56, 79.87, 77.19, 76.26, 75.35, 74.48, 73.73, 73.08],
    faisca: [83.25, 79.42, 76.67, 75.99, 75.15, 74.26, 73.49, 72.83],
    tropeiro: [83.87, 79.88, 77.02, 75.92, 74.96, 74.14, 73.47, 72.88],
  },
  "proto-1": {
    carcara: [48.76, 46.24, 44.45, 43.89, 43.37, 42.92, 42.49, 42.09],
    tormenta: [48.58, 46.18, 44.53, 43.98, 43.48, 43.09, 42.67, 42.29],
    sucuarana: [48.50, 46.08, 44.36, 43.83, 43.34, 42.94, 42.53, 42.14],
    brasa: [48.77, 46.28, 44.52, 43.93, 43.43, 42.96, 42.54, 42.15],
    cangaceiro: [48.84, 46.32, 44.54, 43.97, 43.46, 43.09, 42.65, 42.22],
    zenite: [43.88, 41.18, 39.29, 38.70, 38.19, 37.73, 37.30, 36.92],
    estrela: [44.30, 41.52, 39.48, 38.87, 38.37, 37.91, 37.48, 37.11],
    raijin: [54.49, 51.64, 49.66, 49.05, 48.49, 47.98, 47.54, 47.14],
    hayate: [54.59, 51.70, 49.75, 49.12, 48.53, 48.01, 47.53, 47.05],
    kitsune: [54.17, 51.44, 49.56, 48.95, 48.40, 47.91, 47.49, 47.05],
    taifu: [54.91, 51.98, 49.94, 49.27, 48.67, 48.08, 47.60, 47.15],
    oni: [53.81, 51.28, 49.45, 48.89, 48.37, 47.92, 47.49, 47.10],
    faisca: [54.41, 51.93, 49.99, 49.25, 48.60, 48.02, 47.54, 47.10],
    tropeiro: [54.47, 51.60, 49.62, 49.00, 48.44, 47.92, 47.48, 47.05],
  },
  // Rua do Porto (D3, 05/12), gerada pelo mesmo piloto
  "porto": {
    carcara: [43.46, 40.86, 39.17, 38.59, 38.08, 37.65, 37.24, 36.87],
    tormenta: [43.08, 40.65, 38.97, 38.42, 37.91, 37.46, 37.06, 36.69],
    sucuarana: [43.14, 40.68, 38.97, 38.41, 37.89, 37.43, 37.03, 36.66],
    brasa: [43.47, 40.89, 39.20, 38.65, 38.14, 37.69, 37.28, 36.91],
    cangaceiro: [43.66, 41.18, 39.39, 38.80, 38.25, 37.76, 37.34, 36.97],
    zenite: [41.15, 38.20, 36.14, 35.52, 34.98, 34.49, 34.08, 33.70],
    estrela: [41.46, 38.48, 36.38, 35.76, 35.22, 34.73, 34.31, 33.93],
    raijin: [48.21, 45.34, 43.41, 42.81, 42.27, 41.78, 41.35, 40.92],
    hayate: [48.56, 45.58, 43.64, 43.01, 42.44, 41.93, 41.48, 41.09],
    kitsune: [47.70, 44.99, 43.15, 42.55, 42.01, 41.52, 41.06, 40.67],
    taifu: [48.84, 45.85, 43.84, 43.22, 42.69, 42.19, 41.74, 41.36],
    oni: [47.17, 44.54, 42.73, 42.14, 41.64, 41.17, 40.76, 40.38],
    faisca: [49.04, 46.56, 44.60, 43.92, 43.27, 42.70, 42.21, 41.80],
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
    estrela: [95.26, 90.00, 86.38, 85.44, 84.64, 83.88, 83.22, 82.75],
    raijin: [122.05, 116.21, 112.28, 111.02, 109.92, 108.91, 108.16, 107.39],
    hayate: [122.36, 116.62, 112.58, 111.25, 110.09, 109.12, 108.25, 107.52],
    kitsune: [121.82, 116.26, 112.49, 111.26, 110.16, 109.19, 108.41, 107.65],
    taifu: [122.21, 116.07, 111.71, 110.26, 109.06, 108.06, 107.17, 106.35],
    oni: [121.84, 116.83, 112.97, 111.80, 110.96, 110.19, 109.46, 108.81],
    faisca: [121.33, 116.49, 112.49, 111.15, 109.96, 108.92, 108.02, 107.33],
    tropeiro: [122.14, 116.32, 112.04, 110.78, 109.69, 108.68, 107.88, 107.17],
  },
  // Circuito do Litoral (estudo 01, passo 4, 06/12), gerado pelo mesmo piloto
  "litoral": {
    carcara: [51.76, 49.02, 46.97, 46.30, 45.79, 45.33, 44.96, 44.62],
    tormenta: [51.43, 48.66, 46.92, 46.44, 45.93, 45.54, 45.14, 44.94],
    sucuarana: [51.40, 48.66, 46.79, 46.29, 45.78, 45.36, 44.92, 44.68],
    brasa: [51.74, 49.00, 46.94, 46.31, 45.80, 45.34, 45.02, 44.62],
    cangaceiro: [51.78, 49.03, 46.98, 46.39, 45.93, 45.50, 45.05, 44.65],
    zenite: [45.75, 42.76, 40.75, 40.21, 39.67, 39.20, 38.80, 38.45],
    estrela: [46.44, 43.38, 41.08, 40.45, 39.92, 39.44, 39.00, 38.61],
    raijin: [58.23, 55.22, 53.00, 52.29, 51.62, 51.11, 50.68, 50.29],
    hayate: [58.37, 55.31, 52.97, 52.27, 51.64, 51.07, 50.60, 50.18],
    kitsune: [57.95, 55.01, 52.87, 52.16, 51.53, 51.07, 50.64, 50.23],
    taifu: [58.53, 55.39, 53.17, 52.45, 51.80, 51.28, 50.78, 50.46],
    oni: [57.43, 54.49, 52.51, 51.95, 51.45, 51.00, 50.57, 50.20],
    faisca: [57.93, 55.18, 52.97, 52.22, 51.62, 51.08, 50.59, 50.15],
    tropeiro: [58.30, 55.25, 53.03, 52.32, 51.68, 51.10, 50.64, 50.26],
  },
  internacional: {
    carcara: [124.02, 118.95, 114.55, 113.06, 111.77, 110.81, 109.74, 108.85],
    tormenta: [124.42, 118.90, 114.49, 113.04, 111.85, 111.14, 110.91, 110.59],
    sucuarana: [124.42, 119.03, 114.86, 113.32, 112.00, 111.05, 110.28, 109.88],
    brasa: [124.12, 118.91, 114.49, 113.01, 111.67, 110.57, 109.53, 108.65],
    cangaceiro: [124.50, 119.02, 114.91, 113.36, 112.00, 110.81, 109.95, 109.08],
    zenite: [109.11, 104.14, 100.91, 100.14, 99.69, 99.33, 99.00, 98.70],
    estrela: [109.90, 104.62, 101.01, 99.86, 99.01, 98.33, 97.86, 97.56],
    raijin: [139.64, 134.45, 130.14, 128.71, 127.41, 126.17, 125.05, 124.10],
    hayate: [141.13, 136.07, 132.13, 130.86, 129.67, 128.55, 127.57, 126.70],
    kitsune: [139.96, 134.87, 130.73, 129.36, 128.04, 126.80, 125.74, 124.84],
    taifu: [138.17, 132.74, 128.31, 126.91, 125.50, 124.15, 123.01, 121.97],
    faisca: [141.56, 136.90, 133.04, 131.76, 130.60, 129.56, 128.63, 127.85],
    tropeiro: [139.22, 134.03, 129.78, 128.37, 127.10, 125.94, 124.93, 123.97],
    oni: [142.18, 137.05, 133.07, 131.77, 130.62, 129.77, 129.08, 128.53],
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
  // três voltas e pouco: no Internacional (6,9 km) o piloto de 60% da Rua passa de 400 s
  for (let q = 0; q < 600 * HZ && tempos.length < 2; q++) {
    const antes = w.voltaIni
    passoMundo(w, comandar(w, pil))
    parado = velocidade(w.carro) < 1.5 ? parado + 1 / HZ : 0
    if (parado > 1.5) { resgatar(w); return Number.NaN }
    if (w.voltaIni !== antes && ++linhas >= 3) {
      if (!w.ultimaValida) return Number.NaN
      tempos.push(w.ultima!)
    }
  }
  return tempos.length === 2 ? (tempos[0] + tempos[1]) / 2 : Number.NaN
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
