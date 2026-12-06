// AutoDash V4 — telemetria: o que o carro fez em cada metro da volta.
//
// Para estudar a pilotagem (e para os playtests: em vez de adivinhar pelo vídeo onde
// a freada foi cedo ou o gás entrou tarde, o gráfico mostra). Grava por distância, não
// por tempo: assim duas voltas se comparam ponto a ponto, no mesmo lugar da pista.
// A melhor volta válida fica salva no navegador ao lado do fantasma.

/** Uma amostra a cada `PASSO_TELEMETRIA` metros. */
export const PASSO_TELEMETRIA = 5

export interface Volta {
  tempo: number
  valida: boolean
  v: number[]       // km/h
  gas: number[]     // 0..1
  freio: number[]   // 0..1
  marcha: number[]
  deriva: number[]  // graus, sem sinal
  // o que a mão pediu e o que o pneu fez (laboratório de acertos; voltas antigas não têm)
  volante?: number[] // -1..1, > 0 à esquerda
  roda?: number[]    // fração da curva no limite (1 = no limite)
  usoF?: number[]    // fração da aderência da frente em uso (> 1 = saturado)
  usoR?: number[]
  t?: number[]       // s desde o início da volta (tempo ganho ou perdido em cada trecho)
  lado?: number[]    // m do centro da pista, > 0 à esquerda (a rota que o carro fez)
  chao?: number[]    // 0 asfalto, 1 zebra, 2 grama, 3 brita
}

export interface Telemetria {
  atual: Volta
  ultima: Volta | null
  melhor: Volta | null
  /** Índice da última amostra gravada na volta atual (-1 = nenhuma). */
  idx: number
}

const voltaVazia = (): Volta => ({ tempo: 0, valida: true, v: [], gas: [], freio: [], marcha: [], deriva: [], volante: [], roda: [], usoF: [], usoR: [], t: [], lado: [], chao: [] })

export const novaTelemetria = (melhor: Volta | null = null): Telemetria => ({ atual: voltaVazia(), ultima: null, melhor, idx: -1 })

export interface Amostra { s: number; kmh: number; gas: number; freio: number; marcha: number; derivaGraus: number; volante?: number; roda?: number; usoF?: number; usoR?: number; t?: number; lado?: number; chao?: number }

/**
 * Grava o passo em `s` metros da volta. Preenche os buracos (passo de física maior que
 * o de gravação, ou um resgate) repetindo a amostra, para o índice continuar sendo a
 * distância.
 */
export function gravar(t: Telemetria, a: Amostra) {
  const i = Math.floor(a.s / PASSO_TELEMETRIA)
  if (i <= t.idx) return // ainda no mesmo trecho, ou andou para trás
  const vt = t.atual
  for (let k = t.idx + 1; k <= i; k++) {
    vt.v[k] = a.kmh; vt.gas[k] = a.gas; vt.freio[k] = a.freio; vt.marcha[k] = a.marcha; vt.deriva[k] = a.derivaGraus
    if (vt.volante) vt.volante[k] = a.volante ?? 0
    if (vt.roda) vt.roda[k] = a.roda ?? 0
    if (vt.usoF) vt.usoF[k] = a.usoF ?? 0
    if (vt.usoR) vt.usoR[k] = a.usoR ?? 0
    if (vt.t) vt.t[k] = a.t ?? 0
    if (vt.lado) vt.lado[k] = a.lado ?? 0
    if (vt.chao) vt.chao[k] = a.chao ?? 0
  }
  t.idx = i
}

/** Fecha a volta (cruzou a linha). Devolve true se ela virou a melhor. */
export function fecharVolta(t: Telemetria, tempo: number, valida: boolean): boolean {
  const v = t.atual
  v.tempo = tempo; v.valida = valida
  t.ultima = v
  t.atual = voltaVazia(); t.idx = -1
  if (valida && v.v.length > 10 && (!t.melhor || tempo < t.melhor.tempo)) { t.melhor = v; return true }
  return false
}

/** Começa de novo sem fechar (recomeçou do grid, resgatou antes da linha). */
export function descartarVolta(t: Telemetria) { t.atual = voltaVazia(); t.idx = -1 }

/** Lê uma volta salva, conferindo a forma (dado de navegador pode estar velho ou torto). */
export function lerVolta(txt: string | null): Volta | null {
  try {
    const v = JSON.parse(txt ?? "null") as Volta | null
    if (!v || !(v.tempo > 0) || !Array.isArray(v.v) || v.v.length < 10) return null
    const n = v.v.length
    return [v.gas, v.freio, v.marcha, v.deriva].every((l) => Array.isArray(l) && l.length === n) ? v : null
  } catch { return null }
}

/**
 * Onde a volta perdeu ou ganhou contra a outra: diferença de tempo acumulada por
 * trecho (s, > 0 = mais lenta), pela velocidade média de cada trecho. Serve para dizer
 * "perdeu 0,4 s na Chicane" sem precisar do fantasma.
 */
export function perdaPorTrecho(a: Volta, b: Volta): number[] {
  const n = Math.min(a.v.length, b.v.length), out: number[] = []
  let acc = 0
  for (let i = 0; i < n; i++) {
    const va = Math.max(a.v[i], 5) / 3.6, vb = Math.max(b.v[i], 5) / 3.6
    acc += PASSO_TELEMETRIA / va - PASSO_TELEMETRIA / vb
    out.push(acc)
  }
  return out
}
