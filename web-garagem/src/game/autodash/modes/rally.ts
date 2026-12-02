// AutoDash — modes/rally.ts. Modo RALLY (Fase 18 do PROMPT-V3).
//
// Uma etapa cronometrada numa estrada de terra, sozinho e sem reset:
//  - ADERÊNCIA: a terra segura menos que o asfalto e os trechos de lama menos ainda.
//  - NAVEGADOR: canta a próxima curva ("DIREITA 4"; 1 é o grampo, 6 é quase reta).
//  - PARCIAIS: cada trecho nomeado fecha uma parcial, comparada com a melhor sua.
//  - PENALIDADE: sair da pista e estourar o tempo de um trecho somam segundos ao
//    final. Nada reinicia: a prova só cobra no relógio.
// O resultado é tempo + penalidades, com as medalhas do contrarrelógio
// (`referencia` do circuito). Funções puras sobre `eng.rally`, testadas sem canvas.
import { type AutoDashEngine, H } from "../engine"
import { CARS, CAM_DEPTH, CAM_HEIGHT, SEG_LEN } from "../data"
import { circuitById, montarCircuito } from "../world/circuits"

/** O modo rally corre só neste circuito (world/circuits.ts). */
export const PISTA_RALLY = "estrada-do-vale"

export const RALLY = {
  gripTerra: 0.82,   // multiplica a aderência fora do asfalto
  gripLama: 0.58,    // e dentro dos trechos de lama
  penFora: 1.5,      // s somados cada vez que sai da pista
  foraEsperaS: 1.2,  // s entre duas penalidades de saída
  estouro: 0.5,      // s de penalidade por s acima do tempo-base do trecho
  chamadaMin: 8,     // segmentos à frente em que o navegador começa a olhar
  chamadaMax: 110,   // ... e até onde enxerga
  curvaMin: 1.6,     // curvatura que o navegador considera curva
}

export interface Parcial { nome: string; tempo: number; base: number; estouro: number }

export interface Rally {
  pista: string
  trechos: { ini: number; fim: number; nome: string }[]
  lamas: [number, number][]
  t: number                  // s de prova
  penal: number              // s somados em penalidades
  saidas: number             // vezes que saiu da pista
  parciais: Parcial[]        // trechos já fechados
  secaoT: number             // s dentro do trecho atual
  delta: number | null       // s em relação à melhor parcial sua (+ é atrás)
  melhores: number[] | null  // parciais da melhor prova salva
  esperaFora: number
  naBordaAntes: boolean      // guard-rail no quadro anterior (a batida conta uma vez)
  naLama: boolean
  chamada: Chamada | null
  final: number | null       // tempo + penalidades, fechado na chegada
  recorde: boolean
  anterior: number           // melhor tempo de antes desta saída (0 = nenhum)
  fim: boolean
}

export interface Chamada { lado: -1 | 1; grau: number; dist: number }

interface Salvo { tempo: number; parciais: number[] }
const chave = (pista: string, carIdx: number) => `autodash_rally_v1:${pista}:${CARS[carIdx].id}`

export function lerRally(pista: string, carIdx: number): Salvo | null {
  try {
    const s = JSON.parse(localStorage.getItem(chave(pista, carIdx)) ?? "null") as Salvo | null
    return s && s.tempo > 0 && Array.isArray(s.parciais) ? s : null
  } catch { return null }
}

function salvarRally(pista: string, carIdx: number, s: Salvo) {
  try { localStorage.setItem(chave(pista, carIdx), JSON.stringify(s)) } catch { /* sem armazenamento: vale só nesta saída */ }
}

export function novoRally(pista: string, carIdx: number): Rally {
  const def = circuitById(pista)
  const m = def ? montarCircuito(def) : null
  const salvo = lerRally(pista, carIdx)
  return {
    pista, trechos: m?.trechos ?? [], lamas: (m?.lamas ?? []).map((z) => [z.ini, z.fim] as [number, number]),
    t: 0, penal: 0, saidas: 0, parciais: [], secaoT: 0, delta: null, melhores: salvo?.parciais ?? null,
    esperaFora: 0, naBordaAntes: false, naLama: false, chamada: null, final: null, recorde: false, anterior: salvo?.tempo ?? 0, fim: false,
  }
}

/** Multiplicador de aderência da terra (1 fora do rally). */
export function aderenciaRally(eng: AutoDashEngine): number {
  const r = eng.rally
  return !r ? 1 : r.naLama ? RALLY.gripLama : RALLY.gripTerra
}

/** Tempo-base de um trecho: o que o piloto de referência leva mais uma folga (dados do circuito). */
export const baseDoTrecho = (pista: string, i: number) => circuitById(pista)?.par?.[i] ?? Infinity

/** Grau de 1 (grampo) a 6 (quase reta) para uma curvatura. */
export const grauDaCurva = (curva: number) => Math.min(6, Math.max(1, Math.round(7.2 - Math.abs(curva) * 1.05)))

/** O que o navegador vê à frente de `idx`: a próxima curva e o maior aperto dela. */
export function chamadaDaCurva(segs: { curve: number }[], idx: number): Chamada | null {
  const n = segs.length
  for (let k = RALLY.chamadaMin; k < RALLY.chamadaMax; k++) {
    const c = segs[(idx + k) % n].curve
    if (Math.abs(c) < RALLY.curvaMin) continue
    let pico = c
    for (let j = 1; j < 40; j++) {
      const d = segs[(idx + k + j) % n].curve
      if (Math.sign(d) !== Math.sign(c) || Math.abs(d) < RALLY.curvaMin) break
      if (Math.abs(d) > Math.abs(pico)) pico = d
    }
    return { lado: c > 0 ? 1 : -1, grau: grauDaCurva(pico), dist: k }
  }
  return null
}

const dentro = (zonas: [number, number][], idx: number) => zonas.some(([a, b]) => idx >= a && idx <= b)
export const emLama = (zonas: [number, number][], idx: number) => dentro(zonas, idx)

export const formatarRally = (s: number | null | undefined) =>
  s === null || s === undefined || !isFinite(s) ? "—" : `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, "0").replace(".", ",")}`

const sinal = (s: number) => `${s > 0 ? "+" : "−"}${Math.abs(s).toFixed(2).replace(".", ",")}`
export { sinal as sinalDeTempo }

/** Um quadro: relógio, aderência, saída da pista, parciais e chamada do navegador. */
export function passoRally(eng: AutoDashEngine, dt: number) {
  const d = eng.rally, r = eng.race
  if (!d || !r || r.phase === "lobby" || r.phase === "countdown") return
  if (r.finished) {
    if (!d.fim) concluir(eng, d, r.lapTimes[0] ?? d.t)
    return
  }
  const idx = Math.floor((eng.position + CAM_HEIGHT * CAM_DEPTH) / SEG_LEN) % eng.segments.length
  d.t += dt
  d.secaoT += dt
  d.naLama = dentro(d.lamas, idx)
  d.chamada = chamadaDaCurva(eng.segments, idx)

  // saiu da pista: penalidade, uma por saída
  if (d.esperaFora > 0) d.esperaFora -= dt
  // (com guard-rail a borda segura o carro: a primeira raspada conta como saída)
  const bateu = eng.naBorda && !d.naBordaAntes
  d.naBordaAntes = eng.naBorda
  if ((eng.offroadT > 0 || bateu) && d.esperaFora <= 0) {
    d.penal += RALLY.penFora; d.saidas++; d.esperaFora = RALLY.foraEsperaS
    eng.floaters.push({ text: `${bateu ? "BATIDA" : "FORA DA PISTA"}  +${RALLY.penFora.toFixed(1).replace(".", ",")} s`, color: "#f87171", y: H * 0.4, life: 1.4, big: false })
  }

  // fechou um trecho nomeado: parcial, delta e estouro
  const i = d.parciais.length
  const trecho = d.trechos[i]
  if (trecho && idx > trecho.fim) {
    const base = baseDoTrecho(d.pista, i)
    const estouro = Math.max(0, d.secaoT - base) * RALLY.estouro
    d.penal += estouro
    d.parciais.push({ nome: trecho.nome, tempo: d.secaoT, base, estouro })
    const melhor = d.melhores?.[i]
    d.delta = melhor !== undefined ? d.secaoT - melhor : null
    const txt = `${trecho.nome.toUpperCase()}  ${formatarRally(d.secaoT)}${d.delta !== null ? `  ${sinal(d.delta)}` : ""}`
    eng.floaters.push({ text: txt, color: d.delta === null || d.delta <= 0 ? "#4ade80" : "#f8fafc", y: H * 0.44, life: 2, big: false })
    if (estouro > 0) eng.floaters.push({ text: `TEMPO ESTOURADO  +${estouro.toFixed(1).replace(".", ",")} s`, color: "#fb923c", y: H * 0.5, life: 1.6, big: false })
    d.secaoT = 0
  }
}

function concluir(eng: AutoDashEngine, d: Rally, tempo: number) {
  d.fim = true
  d.t = tempo
  d.final = tempo + d.penal
  if (d.anterior === 0 || d.final < d.anterior) {
    d.recorde = true
    salvarRally(d.pista, eng.cfg.carIdx, { tempo: d.final, parciais: d.parciais.map((p) => p.tempo) })
  }
}
