// AutoDash V4 — o contra o relógio da carreira (estudo 20, frente B): o fantasma do tempo-alvo e
// as voltas pedidas. O fantasma não é gravado por ninguém: sai da linha de corrida (linha.ts) com
// a velocidade do perfil do piloto automático (o mesmo que os rivais seguem), esticada ou encolhida
// para fechar a volta exatamente no alvo (o ouro da pista). Fica no formato do fantasma de sempre
// (mundo.ts Fantasma), então o desenho translúcido do modo Relógio serve sem mudar nada.
// Sem desenho e sem Three: roda igual no teste e no jogo.
import type { CarroDef } from "./carro"
import { linhaGuardada, perfilGuardado } from "./linha"
import { FANTASMA_HZ, type Fantasma } from "./mundo"
import type { Medalha } from "./medalhas"
import type { Pista } from "./pista"

/** A velocidade mínima (m/s) do perfil na conta do tempo: nenhum trecho fica parado. */
const V_MIN = 5

/**
 * O fantasma que faz a volta em `alvo` s pela linha de corrida. `fator` escolhe o perfil (onde
 * freia e acelera); o tempo total é sempre o alvo. Calculado uma vez por prova.
 */
export function fantasmaDoAlvo(p: Pista, def: CarroDef, alvo: number, fator = 0.92): Fantasma {
  const t = linhaGuardada(p), v = perfilGuardado(t, def, fator), N = t.x.length
  // o tempo do perfil até cada amostra (a última fecha a volta de novo na primeira)
  const tc = new Float64Array(N + 1)
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N, d = Math.hypot(t.x[j] - t.x[i], t.y[j] - t.y[i])
    tc[i + 1] = tc[i] + d / Math.max(V_MIN, (v[i] + v[j]) / 2)
  }
  const escala = tc[N] / alvo, ds = p.comprimento / p.n
  const f: Fantasma = { tempo: alvo, x: [], y: [], psi: [], s: [] }
  let i = 0
  for (let q = 0; q <= Math.ceil(alvo * FANTASMA_HZ); q++) {
    const tq = Math.min(tc[N], (q / FANTASMA_HZ) * escala)
    while (i < N - 1 && tc[i + 1] < tq) i++
    const u = tc[i + 1] > tc[i] ? (tq - tc[i]) / (tc[i + 1] - tc[i]) : 0, j = (i + 1) % N
    f.x.push(t.x[i] + (t.x[j] - t.x[i]) * u)
    f.y.push(t.y[i] + (t.y[j] - t.y[i]) * u)
    // o rumo pela corda de 4 amostras: liso nas curvas, sem o serrilhado dos pontos
    const a = (i - 2 + N) % N, b = (i + 2) % N
    f.psi.push(Math.atan2(t.y[b] - t.y[a], t.x[b] - t.x[a]))
    f.s.push(Math.min(p.comprimento, (i + u) * ds))
  }
  return f
}

/** O contra o relógio da carreira: quantas voltas, o alvo e o que já foi feito. */
export interface ProvaRelogio {
  /** O tempo-alvo (s): o ouro da pista no carro, ou null sem medalha (só as voltas). */
  alvo: number | null
  voltas: number
  /** O tempo de cada volta fechada (null: inválida, cortou ou bateu). */
  feitas: (number | null)[]
  fim: boolean
  fantasma: Fantasma | null
}

export const novaProvaRelogio = (alvo: number | null, voltas: number, fantasma: Fantasma | null): ProvaRelogio =>
  ({ alvo, voltas: Math.max(1, voltas), feitas: [], fim: false, fantasma })

/** Uma volta fechou (válida ou não). Devolve true se foi a última pedida. */
export function contarVolta(r: ProvaRelogio, tempo: number, valida: boolean): boolean {
  if (r.fim) return false
  r.feitas.push(valida ? tempo : null)
  if (r.feitas.length >= r.voltas) r.fim = true
  return r.fim
}

/** A melhor volta válida da prova, ou null. */
export function melhorDoRelogio(r: ProvaRelogio): number | null {
  let m: number | null = null
  for (const t of r.feitas) if (t !== null && (m === null || t < m)) m = t
  return m
}

/** Bateu o alvo: uma volta válida no tempo dele ou abaixo. */
export const bateuOAlvo = (r: ProvaRelogio) => { const m = melhorDoRelogio(r); return m !== null && r.alvo !== null && m <= r.alvo }

/** A volta em andamento (1..voltas). */
export const voltaDoRelogio = (r: ProvaRelogio) => Math.min(r.voltas, r.feitas.length + 1)

/**
 * Quanto você está atrás do fantasma (s, > 0 = atrás) no mesmo ponto da pista, como mundo.ts
 * deltaFantasma, mas para um fantasma qualquer. Sem objeto novo (roda por quadro).
 */
export function deltaPara(f: Fantasma, tv: number | null, s: number): number | null {
  if (tv === null || tv < 1) return null
  let lo = 0, hi = f.s.length - 1
  if (hi < 1 || f.s[hi] < s) return null
  while (lo < hi) { const m = (lo + hi) >> 1; if (f.s[m] < s) lo = m + 1; else hi = m }
  return tv - lo / FANTASMA_HZ
}

const ORDEM_MEDALHA = { sem: 0, bronze: 1, prata: 2, ouro: 3 } as const

/** A melhor de duas medalhas ("sem" = volta válida sem medalha; null = nenhuma volta). */
export function melhorMedalha(a: Medalha | "sem" | null, b: Medalha | "sem" | null): Medalha | "sem" | null {
  if (a === null) return b
  if (b === null) return a
  return ORDEM_MEDALHA[b] > ORDEM_MEDALHA[a] ? b : a
}
