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
 * 06/12, na classe GT, e os cinco da classe Rua no mesmo dia.
 */
export const RITMO: Record<string, Record<string, readonly number[]>> = {
  // TABELA_RITMO=1 npx vitest run ritmo imprime estas linhas de novo
  "serra-longa": {
    carcara: [74.96, 71.14, 68.75, 67.91, 66.99, 66.11, 65.44, 64.89],
    tormenta: [74.59, 71.67, 68.66, 67.68, 66.69, 65.81, 65.06, 64.51],
    zenite: [64.74, 61.23, 58.74, 57.64, 56.67, 55.93, 55.51, 55.16],
    raijin: [83.89, 79.91, 76.95, 75.87, 74.93, 74.12, 73.43, 72.82],
    hayate: [83.83, 79.79, 76.65, 75.62, 74.75, 73.99, 73.34, 72.73],
    kitsune: [83.77, 79.93, 77.00, 75.97, 75.04, 74.24, 73.55, 73.02],
    taifu: [84.09, 79.88, 76.58, 75.52, 74.90, 74.03, 73.59, 72.91],
    oni: [83.51, 79.83, 77.20, 76.20, 75.28, 74.41, 73.66, 73.02],
  },
  "proto-1": {
    carcara: [49.07, 46.52, 44.74, 44.17, 43.64, 43.18, 42.76, 42.36],
    tormenta: [48.77, 46.37, 44.70, 44.15, 43.66, 43.27, 42.85, 42.47],
    zenite: [43.88, 41.18, 39.29, 38.70, 38.19, 37.73, 37.30, 36.92],
    raijin: [54.44, 51.60, 49.65, 49.03, 48.46, 47.94, 47.50, 47.11],
    hayate: [54.57, 51.69, 49.72, 49.08, 48.48, 47.95, 47.47, 47.00],
    kitsune: [54.17, 51.44, 49.56, 48.95, 48.40, 47.91, 47.49, 47.05],
    taifu: [54.80, 51.86, 49.81, 49.15, 48.55, 48.00, 47.51, 47.07],
    oni: [53.79, 51.27, 49.43, 48.85, 48.34, 47.88, 47.45, 47.06],
  },
  // Rua do Porto (D3, 05/12), gerada pelo mesmo piloto
  "porto": {
    carcara: [43.85, 41.19, 39.44, 38.90, 38.34, 37.88, 37.49, 37.13],
    tormenta: [43.18, 40.75, 39.05, 38.52, 38.02, 37.56, 37.16, 36.80],
    zenite: [41.15, 38.20, 36.14, 35.52, 34.98, 34.49, 34.08, 33.70],
    raijin: [48.18, 45.34, 43.37, 42.73, 42.17, 41.68, 41.23, 40.85],
    hayate: [48.55, 45.59, 43.60, 42.95, 42.36, 41.85, 41.40, 41.02],
    kitsune: [47.70, 44.99, 43.15, 42.55, 42.01, 41.52, 41.06, 40.67],
    taifu: [48.71, 45.69, 43.74, 43.11, 42.55, 42.03, 41.58, 41.19],
    oni: [47.15, 44.53, 42.74, 42.14, 41.60, 41.12, 40.69, 40.32],
  },
  // Circuito do Planalto (estudo 11, 05/12), gerado pelo mesmo piloto
  "planalto": {
    carcara: [108.66, 103.74, 100.00, 98.82, 97.87, 97.06, 96.36, 95.86],
    tormenta: [108.54, 103.73, 100.25, 99.50, 98.72, 97.96, 97.36, 96.84],
    zenite: [94.44, 89.76, 86.49, 85.59, 85.03, 84.51, 84.06, 83.56],
    raijin: [122.00, 116.16, 112.24, 110.98, 109.85, 108.83, 108.07, 107.32],
    hayate: [122.33, 116.60, 112.54, 111.22, 110.04, 109.05, 108.18, 107.47],
    kitsune: [121.82, 116.26, 112.49, 111.26, 110.16, 109.19, 108.41, 107.65],
    taifu: [122.10, 115.96, 111.61, 110.18, 108.98, 107.94, 107.04, 106.25],
    oni: [121.80, 116.80, 112.94, 111.78, 110.92, 110.14, 109.42, 108.76],
  },
  // Circuito do Litoral (estudo 01, passo 4, 06/12), gerado pelo mesmo piloto
  "litoral": {
    carcara: [52.19, 49.40, 47.32, 46.64, 46.10, 45.64, 45.24, 44.86],
    tormenta: [51.72, 48.96, 47.15, 46.64, 46.16, 45.78, 45.35, 45.00],
    zenite: [45.75, 42.76, 40.75, 40.21, 39.67, 39.20, 38.80, 38.45],
    raijin: [58.21, 55.19, 52.98, 52.28, 51.61, 51.07, 50.63, 50.25],
    hayate: [58.36, 55.31, 52.96, 52.25, 51.60, 51.03, 50.56, 50.16],
    kitsune: [57.95, 55.01, 52.87, 52.16, 51.53, 51.07, 50.64, 50.23],
    taifu: [58.51, 55.34, 53.14, 52.40, 51.75, 51.19, 50.68, 50.31],
    oni: [57.42, 54.47, 52.50, 51.95, 51.44, 50.97, 50.55, 50.17],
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
