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
import { ventoDaPista } from "./vento"

/** Os fatores da tabela (fração da aderência), do mais lento ao mais rápido. */
export const FATORES = [0.6, 0.7, 0.8, 0.84, 0.88, 0.92, 0.96, 1] as const

/**
 * Tempo de volta (s) do piloto em cada fator de `FATORES`: pista → id do carro (carros.ts).
 * Com o vento do jogo, média das duas primeiras voltas lançadas, no acerto de cada carro
 * (o CARCARÁ no acerto padrão). Gerado em 05/12 pelo piloto da C1; a TORMENTA de novo em
 * 06/12, na classe GT, e os cinco da classe Rua no mesmo dia; o FAÍSCA, o TROPEIRO, o SUÇUARANA, o BRASA, o CANGACEIRO e o ESTRELA em 11/12; a classe Rua
 * de novo em 14/12, com a força extra (carros.ts, FORCA_RUA). A classe Rua de novo em 24/12,
 * com a 6ª longa e o limitador de velocidade (carros.ts, SEXTA_LONGA).
 */
export const RITMO: Record<string, Record<string, readonly number[]>> = {
  // TABELA_RITMO=1 npx vitest run ritmo imprime estas linhas de novo
  "serra-longa": {
    carcara: [74.40, 70.65, 68.52, 67.49, 66.56, 65.68, 65.04, 64.49],
    tormenta: [74.35, 71.21, 68.18, 67.16, 66.17, 65.28, 64.62, 64.14],
    sucuarana: [74.05, 70.96, 68.00, 67.06, 66.12, 65.26, 64.52, 63.89],
    brasa: [74.39, 70.82, 68.43, 67.39, 66.42, 65.57, 64.91, 64.32],
    cangaceiro: [74.32, 71.28, 68.17, 67.24, 66.28, 65.42, 64.64, 63.99],
    zenite: [64.73, 61.23, 58.73, 57.63, 56.66, 55.92, 55.50, 55.15],
    estrela: [65.28, 61.60, 58.89, 58.04, 57.12, 56.25, 55.45, 54.89],
    raijin: [82.40, 78.43, 75.36, 74.29, 73.39, 72.61, 71.95, 71.36],
    hayate: [82.53, 78.46, 75.35, 74.32, 73.47, 72.85, 72.21, 71.61],
    kitsune: [82.18, 78.36, 75.32, 74.28, 73.39, 72.61, 71.98, 71.51],
    taifu: [82.73, 78.55, 75.25, 74.20, 73.55, 72.72, 72.23, 71.56],
    oni: [81.82, 78.14, 75.44, 74.84, 73.88, 73.01, 72.23, 71.58],
    faisca: [81.26, 77.61, 75.05, 74.41, 73.51, 72.68, 71.94, 71.30],
    tropeiro: [82.42, 78.39, 75.41, 74.32, 73.37, 72.57, 71.93, 71.38],
  },
  "proto-1": {
    carcara: [48.76, 46.24, 44.45, 43.89, 43.37, 42.92, 42.49, 42.09],
    tormenta: [48.58, 46.18, 44.53, 43.98, 43.48, 43.09, 42.67, 42.29],
    sucuarana: [48.50, 46.08, 44.36, 43.83, 43.34, 42.94, 42.53, 42.14],
    brasa: [48.77, 46.28, 44.52, 43.93, 43.43, 42.96, 42.54, 42.15],
    cangaceiro: [48.84, 46.32, 44.54, 43.97, 43.46, 43.09, 42.65, 42.22],
    zenite: [43.88, 41.17, 39.28, 38.70, 38.19, 37.73, 37.30, 36.92],
    estrela: [44.30, 41.52, 39.48, 38.87, 38.37, 37.91, 37.48, 37.11],
    raijin: [53.76, 50.82, 48.87, 48.25, 47.68, 47.17, 46.69, 46.26],
    hayate: [53.94, 51.03, 49.05, 48.39, 47.79, 47.26, 46.77, 46.26],
    kitsune: [53.39, 50.59, 48.73, 48.13, 47.57, 47.06, 46.59, 46.13],
    taifu: [54.16, 51.14, 49.08, 48.41, 47.82, 47.25, 46.75, 46.30],
    oni: [52.97, 50.36, 48.50, 47.91, 47.39, 46.94, 46.50, 46.12],
    faisca: [53.53, 50.95, 48.92, 48.16, 47.51, 46.92, 46.36, 45.91],
    tropeiro: [53.76, 50.81, 48.83, 48.20, 47.63, 47.11, 46.65, 46.20],
  },
  // Rua do Porto (D3, 05/12), gerada pelo mesmo piloto
  "porto": {
    carcara: [43.46, 40.86, 39.17, 38.59, 38.08, 37.65, 37.24, 36.87],
    tormenta: [43.08, 40.65, 38.97, 38.42, 37.91, 37.46, 37.06, 36.69],
    sucuarana: [43.14, 40.68, 38.97, 38.41, 37.89, 37.43, 37.03, 36.66],
    brasa: [43.47, 40.89, 39.20, 38.65, 38.14, 37.69, 37.28, 36.91],
    cangaceiro: [43.66, 41.18, 39.39, 38.80, 38.25, 37.76, 37.34, 36.97],
    zenite: [41.15, 38.20, 36.13, 35.52, 34.98, 34.49, 34.07, 33.70],
    estrela: [41.46, 38.48, 36.38, 35.76, 35.22, 34.73, 34.31, 33.93],
    raijin: [47.91, 44.89, 42.96, 42.34, 41.79, 41.30, 40.85, 40.44],
    hayate: [48.33, 45.33, 43.36, 42.70, 42.11, 41.60, 41.14, 40.73],
    kitsune: [47.32, 44.51, 42.64, 42.03, 41.48, 40.99, 40.54, 40.15],
    taifu: [48.46, 45.34, 43.38, 42.76, 42.21, 41.70, 41.24, 40.85],
    oni: [46.71, 44.04, 42.25, 41.64, 41.12, 40.65, 40.23, 39.84],
    faisca: [48.80, 46.30, 44.31, 43.61, 42.95, 42.36, 41.85, 41.45],
    tropeiro: [47.91, 44.88, 42.91, 42.28, 41.72, 41.21, 40.77, 40.38],
  },
  // Circuito do Planalto (estudo 11, 05/12), gerado pelo mesmo piloto
  "planalto": {
    carcara: [107.84, 103.07, 99.37, 98.24, 97.29, 96.47, 95.96, 95.31],
    tormenta: [107.87, 103.04, 99.78, 99.00, 98.24, 97.56, 96.89, 96.45],
    sucuarana: [107.69, 102.97, 99.44, 98.65, 97.90, 97.23, 96.52, 95.93],
    brasa: [107.74, 103.09, 99.36, 98.18, 97.29, 96.55, 96.01, 95.41],
    cangaceiro: [107.92, 103.12, 99.71, 98.48, 97.70, 96.97, 96.30, 95.64],
    zenite: [94.43, 89.75, 86.48, 85.58, 85.02, 84.50, 84.05, 83.55],
    estrela: [95.26, 90.00, 86.38, 85.44, 84.64, 83.88, 83.22, 82.75],
    raijin: [120.17, 114.18, 110.13, 108.87, 107.79, 106.79, 106.15, 105.34],
    hayate: [120.70, 115.02, 110.96, 109.71, 108.55, 107.59, 106.73, 105.95],
    kitsune: [119.85, 114.17, 110.31, 109.09, 107.99, 107.19, 106.30, 105.58],
    taifu: [120.35, 114.17, 109.95, 108.50, 107.12, 106.35, 105.47, 104.68],
    oni: [119.40, 114.49, 110.64, 109.42, 108.43, 107.67, 106.99, 106.39],
    faisca: [119.03, 114.32, 110.38, 109.06, 107.89, 106.90, 106.02, 105.30],
    tropeiro: [120.41, 114.55, 110.17, 108.81, 107.70, 106.72, 106.06, 105.31],
  },
  // Circuito do Litoral (estudo 01, passo 4, 06/12), gerado pelo mesmo piloto; de novo em
  // 18/12 com o traçado de 3,3 km
  "litoral-longo": {
    carcara: [74.45, 70.86, 68.14, 67.24, 66.54, 65.81, 65.22, 64.68],
    tormenta: [74.33, 70.72, 68.09, 67.26, 66.57, 66.02, 65.44, 64.95],
    sucuarana: [74.22, 70.64, 68.04, 67.13, 66.30, 65.73, 65.17, 64.65],
    brasa: [74.49, 70.89, 68.16, 67.35, 66.50, 65.74, 65.23, 64.68],
    cangaceiro: [74.55, 70.93, 68.31, 67.38, 66.54, 65.80, 65.22, 64.67],
    zenite: [65.54, 61.67, 58.78, 58.00, 57.36, 56.76, 56.23, 55.73],
    estrela: [66.22, 62.28, 59.40, 58.52, 57.64, 56.86, 56.31, 55.80],
    raijin: [82.39, 78.42, 75.47, 74.50, 73.58, 72.81, 72.11, 71.53],
    hayate: [82.58, 78.46, 75.53, 74.62, 73.77, 73.01, 72.33, 71.73],
    kitsune: [82.13, 78.29, 75.40, 74.41, 73.54, 72.75, 72.11, 71.50],
    taifu: [82.63, 78.43, 75.49, 74.53, 73.66, 72.91, 72.29, 71.75],
    oni: [81.68, 77.90, 75.12, 74.17, 73.35, 72.61, 72.03, 71.53],
    faisca: [81.59, 78.00, 75.34, 74.24, 73.27, 72.42, 71.68, 71.02],
    tropeiro: [82.42, 78.38, 75.49, 74.49, 73.61, 72.80, 72.09, 71.51],
  },
  internacional: {
    carcara: [124.02, 118.95, 114.55, 113.06, 111.77, 110.81, 109.74, 108.85],
    tormenta: [124.42, 118.90, 114.49, 113.04, 111.85, 111.14, 110.91, 110.59],
    sucuarana: [124.42, 119.03, 114.86, 113.32, 112.00, 111.05, 110.28, 109.88],
    brasa: [124.12, 118.91, 114.49, 113.01, 111.67, 110.57, 109.53, 108.65],
    cangaceiro: [124.50, 119.02, 114.91, 113.36, 112.00, 110.81, 109.95, 109.08],
    zenite: [109.10, 104.13, 100.91, 100.13, 99.68, 99.32, 98.99, 98.70],
    estrela: [109.90, 104.62, 101.01, 99.86, 99.01, 98.33, 97.86, 97.56],
    raijin: [137.20, 132.14, 127.95, 126.77, 125.45, 124.28, 123.38, 122.41],
    hayate: [139.43, 134.46, 130.70, 129.49, 128.30, 127.20, 126.27, 125.45],
    kitsune: [137.56, 132.61, 128.80, 127.37, 126.08, 125.04, 124.02, 123.14],
    taifu: [135.69, 130.27, 126.00, 124.98, 123.63, 122.32, 121.19, 120.20],
    faisca: [139.55, 135.00, 131.33, 130.10, 128.96, 127.95, 127.04, 126.25],
    tropeiro: [137.02, 131.93, 127.78, 126.41, 125.45, 124.26, 123.36, 122.40],
    oni: [139.96, 134.97, 131.13, 129.91, 128.81, 127.87, 127.16, 126.59],
  },
  // Circuito do Sertão (estudo 15, 19/12), gerado pelo mesmo piloto
  sertao: {
    carcara: [90.20, 85.97, 82.58, 81.58, 80.75, 80.12, 79.82, 79.24],
    tormenta: [90.21, 85.93, 83.10, 82.17, 81.37, 80.71, 80.33, 79.83],
    sucuarana: [89.96, 85.72, 82.74, 81.87, 81.10, 80.44, 80.01, 79.51],
    brasa: [90.24, 86.03, 82.64, 81.62, 80.85, 80.41, 79.84, 79.37],
    cangaceiro: [90.29, 85.99, 82.87, 81.83, 81.16, 80.47, 79.88, 79.56],
    zenite: [79.52, 74.74, 71.75, 70.84, 69.98, 69.26, 68.82, 68.23],
    estrela: [80.17, 75.38, 71.96, 70.95, 70.13, 69.45, 68.86, 68.34],
    raijin: [99.54, 94.75, 91.43, 90.36, 89.42, 88.69, 87.97, 87.42],
    hayate: [99.68, 94.83, 91.56, 90.44, 89.45, 88.60, 87.95, 87.34],
    kitsune: [99.24, 94.64, 91.43, 90.38, 89.47, 88.64, 88.00, 87.50],
    taifu: [99.71, 94.62, 91.21, 90.11, 89.13, 88.26, 87.61, 87.02],
    faisca: [98.13, 94.13, 90.82, 89.67, 88.63, 87.77, 87.07, 86.49],
    tropeiro: [99.52, 94.71, 91.32, 90.25, 89.30, 88.53, 87.86, 87.29],
    oni: [99.00, 94.60, 91.33, 90.33, 89.57, 88.93, 88.37, 87.89],
  },
  // Circuito do Centro, Autorama do Quarto e Garagem do Subsolo (estudo 19, frente 1, 24/12),
  // gerados pelo mesmo piloto
  centro: {
    carcara: [58.56, 55.59, 53.48, 52.79, 52.17, 51.64, 51.13, 50.72],
    tormenta: [58.56, 55.76, 53.67, 52.97, 52.36, 51.79, 51.29, 50.86],
    sucuarana: [58.37, 55.48, 53.42, 52.74, 52.12, 51.54, 51.05, 50.61],
    brasa: [58.59, 55.67, 53.58, 52.91, 52.33, 51.74, 51.23, 50.79],
    cangaceiro: [58.78, 55.82, 53.71, 52.98, 52.35, 51.74, 51.22, 50.77],
    zenite: [53.77, 50.45, 48.04, 47.32, 46.65, 46.04, 45.54, 45.07],
    estrela: [54.06, 50.64, 48.22, 47.48, 46.82, 46.18, 45.63, 45.15],
    raijin: [64.14, 60.69, 58.39, 57.67, 57.00, 56.40, 55.84, 55.35],
    hayate: [64.42, 60.94, 58.65, 57.86, 57.13, 56.48, 55.90, 55.39],
    kitsune: [63.63, 60.42, 58.20, 57.47, 56.81, 56.19, 55.65, 55.17],
    taifu: [64.57, 61.07, 58.72, 57.96, 57.25, 56.60, 56.01, 55.52],
    faisca: [64.76, 61.69, 59.25, 58.38, 57.58, 56.82, 56.14, 55.56],
    tropeiro: [64.08, 60.58, 58.26, 57.51, 56.84, 56.21, 55.67, 55.21],
    oni: [63.22, 60.24, 58.12, 57.43, 56.78, 56.16, 55.64, 55.12],
  },
  quarto: {
    carcara: [49.56, 46.63, 44.63, 44.01, 43.45, 42.93, 42.47, 42.07],
    tormenta: [49.22, 46.40, 44.46, 43.86, 43.29, 42.79, 42.41, 42.01],
    sucuarana: [49.21, 46.39, 44.50, 43.86, 43.28, 42.78, 42.37, 41.98],
    brasa: [49.60, 46.70, 44.70, 44.07, 43.50, 42.97, 42.51, 42.10],
    cangaceiro: [49.74, 46.90, 44.92, 44.24, 43.64, 43.12, 42.72, 42.30],
    zenite: [46.46, 43.21, 40.91, 40.19, 39.57, 38.99, 38.50, 38.07],
    estrela: [46.81, 43.49, 41.15, 40.46, 39.81, 39.26, 38.74, 38.31],
    raijin: [54.73, 51.41, 49.21, 48.50, 47.87, 47.26, 46.75, 46.31],
    hayate: [55.12, 51.80, 49.51, 48.72, 48.05, 47.46, 46.90, 46.44],
    kitsune: [54.12, 50.98, 48.88, 48.20, 47.55, 46.98, 46.48, 46.01],
    taifu: [55.15, 51.81, 49.60, 48.87, 48.22, 47.61, 47.10, 46.65],
    faisca: [55.40, 52.51, 50.22, 49.40, 48.63, 47.96, 47.34, 46.90],
    tropeiro: [54.72, 51.37, 49.16, 48.45, 47.79, 47.21, 46.69, 46.24],
    oni: [53.52, 50.43, 48.32, 47.66, 47.01, 46.47, 45.95, 45.53],
  },
  subsolo: {
    carcara: [51.12, 48.40, 46.69, 46.13, 45.61, 45.12, 44.70, 44.34],
    tormenta: [50.96, 48.47, 46.81, 46.21, 45.70, 45.24, 44.83, 44.48],
    sucuarana: [50.90, 48.37, 46.58, 46.01, 45.50, 45.03, 44.62, 44.26],
    brasa: [51.14, 48.46, 46.72, 46.16, 45.65, 45.20, 44.77, 44.40],
    cangaceiro: [51.41, 48.83, 46.95, 46.35, 45.79, 45.29, 44.86, 44.50],
    zenite: [47.92, 44.79, 42.60, 41.98, 41.41, 40.91, 40.46, 40.08],
    estrela: [48.15, 44.96, 42.74, 42.10, 41.53, 41.02, 40.57, 40.17],
    raijin: [56.11, 52.85, 50.78, 50.09, 49.50, 48.97, 48.49, 48.07],
    hayate: [56.35, 53.21, 51.10, 50.39, 49.77, 49.20, 48.71, 48.29],
    kitsune: [55.56, 52.52, 50.51, 49.86, 49.29, 48.77, 48.30, 47.90],
    taifu: [56.70, 53.55, 51.29, 50.64, 50.04, 49.50, 49.01, 48.60],
    faisca: [57.27, 54.57, 52.38, 51.63, 50.95, 50.33, 49.76, 49.36],
    tropeiro: [55.97, 52.75, 50.65, 49.97, 49.38, 48.84, 48.36, 47.95],
    oni: [54.98, 52.16, 50.27, 49.67, 49.12, 48.63, 48.19, 47.82],
  },
  // o Circuito de Shibuya (estudo 22, frente 3), gerado em 26/12
  shibuya: {
    carcara: [61.05, 57.97, 55.75, 54.98, 54.29, 53.66, 53.10, 52.62],
    tormenta: [61.03, 58.10, 55.77, 55.00, 54.37, 53.73, 53.16, 52.76],
    sucuarana: [60.81, 57.83, 55.57, 54.82, 54.16, 53.52, 53.08, 52.59],
    brasa: [61.09, 58.05, 55.83, 55.07, 54.38, 53.74, 53.18, 52.74],
    cangaceiro: [61.20, 58.17, 55.87, 55.09, 54.38, 53.77, 53.20, 52.88],
    zenite: [55.60, 52.12, 49.64, 48.79, 48.08, 47.43, 46.86, 46.32],
    estrela: [56.01, 52.44, 49.89, 49.09, 48.37, 47.69, 47.12, 46.60],
    raijin: [67.01, 63.48, 61.10, 60.28, 59.58, 58.93, 58.34, 57.82],
    hayate: [67.29, 63.70, 61.21, 60.40, 59.65, 58.94, 58.27, 57.72],
    kitsune: [66.52, 63.21, 60.86, 60.09, 59.39, 58.74, 58.16, 57.64],
    taifu: [67.52, 63.80, 61.32, 60.57, 59.81, 59.14, 58.55, 58.03],
    faisca: [67.37, 64.11, 61.49, 60.56, 59.72, 58.95, 58.22, 57.63],
    tropeiro: [66.98, 63.41, 60.98, 60.17, 59.44, 58.78, 58.20, 57.69],
    oni: [66.14, 62.93, 60.58, 59.83, 59.17, 58.50, 57.93, 57.42],
  },
}

/**
 * Volta do piloto no `fator`: média das duas primeiras voltas lançadas com o vento do jogo.
 * Volta inválida ou resgate dá `NaN` (o fator não serve). ~0,1–0,2 s de CPU: só nos testes.
 */
export function tempoDoPiloto(p: Pista, def: CarroDef, fator: number): number {
  const t = linhaGuardada(p), v = perfil(t, def, { fator })
  const w = novoMundo(p, def); w.vento = ventoDaPista(p.def)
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
