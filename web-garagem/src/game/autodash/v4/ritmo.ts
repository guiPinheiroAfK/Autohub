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
 * 06/12, na classe GT, e os cinco da classe Rua no mesmo dia; o FAÍSCA, o TROPEIRO, o SUÇUARANA, o BRASA, o CANGACEIRO e o ESTRELA em 11/12; a classe Rua
 * de novo em 14/12, com a força extra (carros.ts, FORCA_RUA).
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
    raijin: [82.36, 78.37, 75.30, 74.24, 73.34, 72.55, 71.89, 71.30],
    hayate: [82.52, 78.44, 75.33, 74.30, 73.44, 72.71, 72.09, 71.51],
    kitsune: [82.14, 78.31, 75.26, 74.22, 73.33, 72.55, 71.92, 71.43],
    taifu: [82.65, 78.45, 75.14, 74.08, 73.43, 72.59, 72.10, 71.43],
    oni: [81.79, 78.10, 75.33, 74.39, 73.48, 72.70, 72.00, 71.40],
    faisca: [81.10, 77.44, 74.62, 73.72, 72.90, 72.13, 71.45, 70.86],
    tropeiro: [82.37, 78.32, 75.33, 74.24, 73.29, 72.49, 71.84, 71.29],
  },
  "proto-1": {
    carcara: [48.76, 46.24, 44.45, 43.89, 43.37, 42.92, 42.49, 42.09],
    tormenta: [48.58, 46.18, 44.53, 43.98, 43.48, 43.09, 42.67, 42.29],
    sucuarana: [48.50, 46.08, 44.36, 43.83, 43.34, 42.94, 42.53, 42.14],
    brasa: [48.77, 46.28, 44.52, 43.93, 43.43, 42.96, 42.54, 42.15],
    cangaceiro: [48.84, 46.32, 44.54, 43.97, 43.46, 43.09, 42.65, 42.22],
    zenite: [43.88, 41.17, 39.28, 38.70, 38.19, 37.73, 37.30, 36.92],
    estrela: [44.30, 41.52, 39.48, 38.87, 38.37, 37.91, 37.48, 37.11],
    raijin: [53.76, 50.82, 48.87, 48.24, 47.68, 47.16, 46.68, 46.25],
    hayate: [53.93, 51.01, 49.04, 48.38, 47.78, 47.24, 46.75, 46.25],
    kitsune: [53.39, 50.58, 48.73, 48.12, 47.57, 47.05, 46.59, 46.12],
    taifu: [54.16, 51.14, 49.08, 48.41, 47.82, 47.25, 46.75, 46.30],
    oni: [52.95, 50.34, 48.48, 47.88, 47.37, 46.91, 46.47, 46.09],
    faisca: [53.45, 50.86, 48.83, 48.08, 47.43, 46.83, 46.28, 45.83],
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
    faisca: [48.80, 46.30, 44.31, 43.61, 42.95, 42.35, 41.84, 41.45],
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
    raijin: [119.98, 114.09, 109.96, 108.71, 107.64, 106.64, 105.81, 105.03],
    hayate: [120.64, 114.92, 110.89, 109.53, 108.40, 107.46, 106.62, 105.86],
    kitsune: [119.71, 114.02, 110.15, 108.94, 107.85, 106.86, 105.98, 105.29],
    taifu: [120.19, 113.96, 109.70, 108.19, 106.81, 105.88, 105.01, 104.23],
    oni: [119.27, 114.23, 110.49, 109.29, 108.32, 107.58, 106.92, 106.32],
    faisca: [118.65, 113.75, 109.97, 108.69, 107.58, 106.63, 105.77, 105.08],
    tropeiro: [120.16, 114.29, 109.98, 108.60, 107.49, 106.51, 105.66, 104.93],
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
    raijin: [82.35, 78.38, 75.42, 74.45, 73.54, 72.76, 72.07, 71.49],
    hayate: [82.57, 78.44, 75.52, 74.61, 73.76, 73.00, 72.31, 71.70],
    kitsune: [82.09, 78.25, 75.35, 74.37, 73.50, 72.70, 72.06, 71.45],
    taifu: [82.59, 78.36, 75.40, 74.44, 73.56, 72.81, 72.18, 71.64],
    oni: [81.65, 77.87, 75.09, 74.14, 73.32, 72.57, 72.00, 71.49],
    faisca: [81.50, 77.90, 75.04, 73.97, 73.02, 72.18, 71.45, 70.80],
    tropeiro: [82.37, 78.32, 75.42, 74.42, 73.54, 72.73, 72.02, 71.43],
  },
  internacional: {
    carcara: [124.02, 118.95, 114.55, 113.06, 111.77, 110.81, 109.74, 108.85],
    tormenta: [124.42, 118.90, 114.49, 113.04, 111.85, 111.14, 110.91, 110.59],
    sucuarana: [124.42, 119.03, 114.86, 113.32, 112.00, 111.05, 110.28, 109.88],
    brasa: [124.12, 118.91, 114.49, 113.01, 111.67, 110.57, 109.53, 108.65],
    cangaceiro: [124.50, 119.02, 114.91, 113.36, 112.00, 110.81, 109.95, 109.08],
    zenite: [109.10, 104.13, 100.91, 100.13, 99.68, 99.32, 98.99, 98.70],
    estrela: [109.90, 104.62, 101.01, 99.86, 99.01, 98.33, 97.86, 97.56],
    raijin: [137.09, 131.88, 127.74, 126.37, 125.11, 123.99, 123.01, 122.06],
    hayate: [139.41, 134.36, 130.57, 129.32, 128.17, 127.10, 126.20, 125.41],
    kitsune: [137.45, 132.37, 128.40, 127.04, 125.80, 124.71, 123.71, 122.86],
    taifu: [135.28, 129.85, 125.56, 124.28, 122.98, 121.68, 120.58, 119.58],
    faisca: [138.92, 134.45, 130.97, 129.80, 128.72, 127.73, 126.86, 126.09],
    tropeiro: [136.85, 131.62, 127.50, 126.15, 125.02, 123.88, 122.92, 122.01],
    oni: [139.64, 134.73, 130.96, 129.79, 128.71, 127.78, 127.09, 126.51],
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
    raijin: [99.50, 94.69, 91.36, 90.29, 89.35, 88.61, 87.88, 87.34],
    hayate: [99.65, 94.78, 91.51, 90.40, 89.40, 88.55, 87.91, 87.29],
    kitsune: [99.20, 94.58, 91.35, 90.31, 89.39, 88.55, 87.91, 87.40],
    taifu: [99.67, 94.56, 91.13, 90.02, 89.04, 88.16, 87.51, 86.91],
    faisca: [97.94, 93.83, 90.51, 89.38, 88.36, 87.50, 86.79, 86.23],
    tropeiro: [99.47, 94.64, 91.23, 90.16, 89.20, 88.43, 87.75, 87.18],
    oni: [98.93, 94.52, 91.24, 90.24, 89.48, 88.83, 88.27, 87.79],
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
