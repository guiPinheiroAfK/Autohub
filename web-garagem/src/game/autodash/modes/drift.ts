// AutoDash — modes/drift.ts. Modo DRIFT (Fase 17 do ciclo v3).
//
// Circuito só de curva, sem trânsito nem rivais. O drift em si é o de sempre
// (world/drift.ts: [Shift] com o volante virado); aqui entra o placar:
//  - CORRENTE: cada drift fechado dentro de DRIFTMODO.janela segundos do anterior
//    sobe o multiplicador (×1 até ×5). Passar da janela reto, ou bater/sair da
//    pista, zera a corrente. O total já somado nunca se perde.
//  - ZONA: nos trechos marcados no circuito (pintados de rosa) os pontos valem em dobro.
//  - MEDALHA: o total da prova contra metas por volta do circuito.
// As regras são funções puras sobre `eng.driftModo`, testadas sem canvas.
import { type AutoDashEngine, H } from "../engine"
import { CARS, CAM_DEPTH, CAM_HEIGHT, SEG_LEN } from "../data"
import { circuitById, montarCircuito } from "../world/circuits"
import { fecharDrift } from "../world/drift"

/** O modo drift corre só neste circuito (world/circuits.ts). */
export const PISTA_DRIFT = "serpente-neon"

export const DRIFTMODO = {
  janela: 2.5,       // s sem drift até a corrente cair
  multMax: 5,
  zonaK: 2,          // pontos em dobro dentro da zona
  minimo: 30,        // igual a DRIFT.minPontos (world/drift.ts)
  // metas de medalha em pontos POR VOLTA (do ouro ao bronze). O piloto automático
  // dos testes (freio de mão fixo em toda curva) faz ~1.400 numa volta: leva o
  // bronze; prata e ouro pedem escolher onde derrapar e manter a corrente em ×4–×5
  medalhas: [["OURO", 3000], ["PRATA", 1900], ["BRONZE", 1000]] as const,
}

export interface DriftModo {
  pista: string
  total: number               // pontos já somados
  cadeia: number              // drifts seguidos na corrente
  janela: number              // s que faltam para a corrente cair
  melhor: number              // maior drift (pontos, já com multiplicador)
  ultimo: number              // último drift somado
  ultimoMult: number
  multMaximo: number          // maior multiplicador que a corrente alcançou
  quebras: number             // vezes que a corrente caiu por batida
  zonas: [number, number][]   // segmentos [ini, fim] com pontos em dobro
  naZona: boolean
  zonaPts: number             // parte do drift em andamento que foi feita na zona
  vistoPts: number            // driftPts do quadro anterior
  recorde: boolean
  anterior: number            // recorde de antes desta saída
  fim: boolean                // já fechou a prova
}

const chave = (pista: string, carIdx: number, voltas: number) => `autodash_drift_v1:${pista}:${CARS[carIdx].id}:${voltas}`

export function lerRecordeDrift(pista: string, carIdx: number, voltas: number): number {
  try { return Math.max(0, Number(localStorage.getItem(chave(pista, carIdx, voltas))) || 0) } catch { return 0 }
}

function salvarRecorde(pista: string, carIdx: number, voltas: number, pts: number) {
  try { localStorage.setItem(chave(pista, carIdx, voltas), String(pts)) } catch { /* sem armazenamento: vale só nesta saída */ }
}

/** Metas de medalha (pontos) para a prova de `voltas` voltas. */
export const metasDrift = (voltas: number) => DRIFTMODO.medalhas.map(([nome, porVolta]) => ({ nome, pontos: porVolta * voltas }))

export const medalhaDrift = (total: number, voltas: number) => metasDrift(voltas).find((m) => total >= m.pontos)?.nome ?? null

export function novoDrift(pista: string, carIdx: number, voltas: number): DriftModo {
  const def = circuitById(pista)
  return {
    pista, total: 0, cadeia: 0, janela: 0, melhor: 0, ultimo: 0, ultimoMult: 1, multMaximo: 1, quebras: 0,
    zonas: def ? montarCircuito(def).zonas.map((z) => [z.ini, z.fim] as [number, number]) : [],
    naZona: false, zonaPts: 0, vistoPts: 0, recorde: false, anterior: lerRecordeDrift(pista, carIdx, voltas), fim: false,
  }
}

/** Multiplicador que o drift em andamento vai ganhar ao fechar. */
export const multDaCorrente = (d: DriftModo) => Math.min(DRIFTMODO.multMax, d.cadeia + 1)

export const emZonaDeDrift = (zonas: [number, number][], idx: number) => zonas.some(([a, b]) => idx >= a && idx <= b)

/** Fecha um drift de `pts` pontos: aplica zona e corrente. Devolve o que entrou no total. */
export function bancarDrift(eng: AutoDashEngine, pts: number): { ganho: number; mult: number; zona: boolean } {
  const d = eng.driftModo
  if (!d) return { ganho: pts, mult: 1, zona: false }
  const zona = d.zonaPts > pts * 0.3
  const base = pts + d.zonaPts * (DRIFTMODO.zonaK - 1)
  const mult = multDaCorrente(d)
  const ganho = Math.round(base * mult)
  d.total += ganho
  d.ultimo = ganho; d.ultimoMult = mult; d.multMaximo = Math.max(d.multMaximo, mult)
  d.melhor = Math.max(d.melhor, ganho)
  d.cadeia++
  d.janela = DRIFTMODO.janela
  d.zonaPts = 0
  return { ganho, mult, zona }
}

/** Batida ou grama: a corrente cai (o total fica). */
export function quebrarCadeia(eng: AutoDashEngine) {
  const d = eng.driftModo
  if (!d) return
  d.zonaPts = 0
  if (d.cadeia >= 2) {
    d.quebras++
    eng.floaters.push({ text: "CORRENTE PERDIDA", color: "#f87171", y: H * 0.4, life: 1.4, big: false })
  }
  d.cadeia = 0; d.janela = 0
}

/** Um quadro: zona, janela da corrente e fim da prova. */
export function passoDriftModo(eng: AutoDashEngine, dt: number) {
  const d = eng.driftModo, r = eng.race
  if (!d || !r || r.phase === "lobby" || r.phase === "countdown") return
  if (r.finished) {
    if (!d.fim) {
      d.fim = true
      fecharDrift(eng) // o que estava em andamento na linha de chegada vale
      if (d.total > d.anterior) { d.recorde = true; salvarRecorde(d.pista, eng.cfg.carIdx, r.cfg.voltas, d.total) }
    }
    return
  }
  const idx = Math.floor((eng.position + CAM_HEIGHT * CAM_DEPTH) / SEG_LEN) % eng.segments.length
  d.naZona = emZonaDeDrift(d.zonas, idx)
  const subiu = eng.driftPts - d.vistoPts
  if (subiu > 0 && d.naZona) d.zonaPts += subiu
  d.vistoPts = eng.driftPts
  if (eng.driftPts > 0) d.janela = DRIFTMODO.janela
  else if (d.janela > 0) { d.janela -= dt; if (d.janela <= 0) d.cadeia = 0 }
}
