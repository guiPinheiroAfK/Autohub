// AutoDash — modes/contrarrelogio.ts. Contrarrelógio com fantasma (Fase 15).
//
// Circuito fixo, sem trânsito e com tempo limpo. A primeira volta é de
// aquecimento (sai parado); as seguintes valem. A melhor volta de cada pista e
// carro fica salva no aparelho como amostras (posição e faixa a 10 Hz) e corre
// ao seu lado como fantasma. Volta e cronômetro vêm da sessão (race/session.ts).
import { type AutoDashEngine, H } from "../engine"
import { CARS } from "../data"
import { type CircuitDef } from "../world/circuits"

export const TEMPO = {
  passo: 0.1,     // s entre amostras do fantasma
  nitro: 50,      // carga de nitro no começo de cada volta (igual para todos)
  // medalhas como fração da volta de referência do circuito: o ouro pede nitro e
  // linha melhor que a do piloto automático; a prata é o ritmo dele
  medalhas: [["OURO", 0.96], ["PRATA", 1.005], ["BRONZE", 1.08]] as const,
  // quanto a máxima do carro pesa na volta (medido nos 3 circuitos: tempo ∝ máxima^-0,45)
  expoente: 0.45,
}

export interface Fantasma {
  tempo: number
  z: number[]     // distância dentro da volta (unidades de mundo), uma a cada TEMPO.passo
  x: number[]     // faixa
}

export interface Contrarrelogio {
  pista: string
  fantasma: Fantasma | null  // a melhor volta salva (a que você persegue)
  gravando: { z: number[]; x: number[] }
  voltaT: number             // s da volta em andamento
  voltas: number             // voltas já fechadas (inclui o aquecimento)
  delta: number | null       // s em relação ao fantasma neste ponto (+ é atrás)
  tempos: number[]           // voltas que valeram nesta saída
  recorde: boolean           // bateu o melhor tempo nesta saída
  busca: number              // índice da amostra do fantasma usada no delta
}

// v2: as amostras passaram a ser a distância dentro da volta (a mesma régua do placar)
const chave = (pista: string, carIdx: number) => `autodash_tempo_v2:${pista}:${CARS[carIdx].id}`

export function lerFantasma(pista: string, carIdx: number): Fantasma | null {
  try {
    const f = JSON.parse(localStorage.getItem(chave(pista, carIdx)) ?? "null") as Fantasma | null
    return f && f.tempo > 0 && Array.isArray(f.z) && f.z.length === f.x?.length && f.z.length > 1 ? f : null
  } catch { return null }
}

function salvarFantasma(pista: string, carIdx: number, f: Fantasma) {
  try { localStorage.setItem(chave(pista, carIdx), JSON.stringify(f)) } catch { /* sem armazenamento: vale só nesta saída */ }
}

/** Tempo (s) de cada medalha para este circuito e carro, do ouro ao bronze. */
export function temposDeMedalha(def: CircuitDef, carIdx: number): { nome: string; tempo: number }[] {
  const base = def.referencia * (CARS[0].topSpeed / CARS[carIdx].topSpeed) ** TEMPO.expoente
  return TEMPO.medalhas.map(([nome, fracao]) => ({ nome, tempo: base * fracao }))
}

export const medalhaDe = (def: CircuitDef, carIdx: number, tempo: number) =>
  temposDeMedalha(def, carIdx).find((m) => tempo <= m.tempo)?.nome ?? null

export const formatarVolta = (s: number | null | undefined) =>
  s === null || s === undefined || !isFinite(s) ? "—" : `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, "0").replace(".", ",")}`

export function novoContrarrelogio(pista: string, carIdx: number): Contrarrelogio {
  return { pista, fantasma: lerFantasma(pista, carIdx), gravando: { z: [], x: [] }, voltaT: 0, voltas: 0, delta: null, tempos: [], recorde: false, busca: 0 }
}

/** Posição do fantasma (distância na volta, faixa) no instante `t` da volta; null depois que ele chegou. */
export function posicaoDoFantasma(f: Fantasma, t: number): { z: number; x: number } | null {
  const i = t / TEMPO.passo, a = Math.floor(i)
  if (a < 0 || a >= f.z.length - 1) return null
  const k = i - a
  return { z: f.z[a] + (f.z[a + 1] - f.z[a]) * k, x: f.x[a] + (f.x[a + 1] - f.x[a]) * k }
}

/** Um quadro correndo: grava a volta, fecha voltas e atualiza o delta. */
export function passoContrarrelogio(eng: AutoDashEngine, dt: number) {
  const c = eng.contrarrelogio, r = eng.race
  if (!c || !r || r.phase === "lobby" || r.phase === "countdown" || c.voltas >= r.cfg.voltas) return
  c.voltaT += dt
  const z = r.dist - r.lap * eng.trackLen // quanto da volta atual já foi

  if (r.lapTimes.length > c.voltas) { // cruzou a linha
    const tempo = r.lapTimes[c.voltas]
    const valeu = c.voltas > 0 // a primeira é o aquecimento
    c.voltas++
    if (valeu) {
      c.tempos.push(tempo)
      const melhor = !c.fantasma || tempo < c.fantasma.tempo
      if (melhor && c.gravando.z.length > 1) {
        c.fantasma = { tempo, z: c.gravando.z, x: c.gravando.x }
        c.recorde = true
        salvarFantasma(c.pista, eng.cfg.carIdx, c.fantasma)
      }
      eng.floaters.push({ text: `${formatarVolta(tempo)}${melhor ? "  NOVO RECORDE!" : ""}`, color: melhor ? "#4ade80" : "#f8fafc", y: H * 0.44, life: 2.4, big: false })
    }
    c.gravando = { z: [], x: [] }
    c.voltaT = 0; c.busca = 0; c.delta = null
    eng.nitroMeter = TEMPO.nitro
    if (c.voltas >= r.cfg.voltas) return
  }

  // amostras a 10 Hz (a posição da primeira volta não é gravada)
  if (c.voltas > 0) {
    while (c.gravando.z.length * TEMPO.passo <= c.voltaT) { c.gravando.z.push(Math.round(z)); c.gravando.x.push(Math.round(eng.playerX * 1000) / 1000) }
  }

  // delta: quando o fantasma passou por onde você está agora
  const f = c.fantasma
  if (!f || c.voltas === 0 || c.voltaT < 1) { c.delta = null; return }
  while (c.busca < f.z.length - 1 && f.z[c.busca] < z) c.busca++
  c.delta = f.z[c.busca] >= z ? c.voltaT - c.busca * TEMPO.passo : null
}
