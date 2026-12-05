// AutoDash V4 — o engenheiro: lê a telemetria de duas voltas e diz, curva por curva, o
// que mudou. Funções puras, sem estado do jogo: o relatório das voltas do dono
// (__tests__/analisar-voltas.test.ts) e o HUD usam as mesmas medidas.
import { PASSO_TELEMETRIA, type Volta } from "./telemetria"

const f1 = (x: number) => x.toFixed(1).replace(".", ",")

/** Uma curva em metros: entrada, saída e o lado (+1 esquerda, -1 direita). */
export interface Trecho { nome: string; ini: number; fim: number; lado: number }

export interface Medida {
  tempo: number; vEntra: number; vMin: number; ondeMin: number; vSai: number; freada: number | null
  volante: number; roda: number; usoF: number; usoR: number; deriva: number; fora: number; ladoApice: number
  frenteM: number; trasM: number
}

/** O que a volta fez num trecho: de 60 m antes da entrada até 40 m depois da saída. */
export function medir(v: Volta, tr: Trecho, N: number): Medida | null {
  const P = PASSO_TELEMETRIA, b = (s: number) => Math.max(0, Math.min(N - 1, Math.floor(s / P)))
  const a = b(tr.ini - 60), z = b(tr.fim + 40), e = b(tr.ini), sa = b(tr.fim), ap = b((tr.ini + tr.fim) / 2)
  if (!v.t || z <= a || !v.v[z]) return null
  let vMin = Infinity, ondeMin = 0, volante = 0, roda = 0, usoF = 0, usoR = 0, der = 0, fora = 0, frenteM = 0, trasM = 0
  for (let k = a; k <= z; k++) {
    if (v.v[k] < vMin) { vMin = v.v[k]; ondeMin = k * P - tr.ini }
    volante = Math.max(volante, Math.abs(v.volante?.[k] ?? 0))
    roda = Math.max(roda, Math.abs(v.roda?.[k] ?? 0))
    usoF = Math.max(usoF, v.usoF?.[k] ?? 0); usoR = Math.max(usoR, v.usoR?.[k] ?? 0)
    der = Math.max(der, v.deriva[k])
    if ((v.chao?.[k] ?? 0) >= 2) fora += P
    // frente no limite com a traseira folgada: a curva que "não vira"
    if ((v.usoF?.[k] ?? 0) >= 0.98 && (v.usoR?.[k] ?? 0) < 0.9) frenteM += P
    if (v.deriva[k] > 8) trasM += P
  }
  let freada: number | null = null
  for (let k = b(tr.ini - 200); k <= sa; k++) if (v.freio[k] > 0.2) { freada = tr.ini - k * P; break }
  return {
    tempo: v.t[z] - v.t[a], vEntra: v.v[e], vMin, ondeMin, vSai: v.v[z], freada,
    volante, roda, usoF, usoR, deriva: der, fora, ladoApice: (v.lado?.[ap] ?? 0) * Math.sign(tr.lado), frenteM, trasM,
  }
}

export function diagnostico(m: Medida, r: Medida): string[] {
  const d: string[] = []
  if (m.fora > 0) d.push(`roda na grama ou brita por ${m.fora} m`)
  if (m.frenteM >= 10) d.push(`frente no limite e traseira folgada por ${m.frenteM} m (saiu de frente)`)
  if (m.trasM >= 10) d.push(`traseira escorregando >8° por ${m.trasM} m`)
  if (m.freada !== null && r.freada !== null) {
    if (m.freada > r.freada + 20) d.push(`freou ${Math.round(m.freada - r.freada)} m antes do piloto`)
    if (m.freada < r.freada - 15) d.push(`freou ${Math.round(r.freada - m.freada)} m depois do piloto`)
  }
  if (m.vEntra > r.vEntra + 8 && m.vMin < r.vMin - 3) d.push(`entrou ${Math.round(m.vEntra - r.vEntra)} km/h mais rápido e a mínima caiu (passou do limite na entrada)`)
  else if (m.vMin < r.vMin - 8) d.push(`mínima ${Math.round(r.vMin - m.vMin)} km/h abaixo do piloto (contornou devagar)`)
  if (m.vSai < r.vSai - 8) d.push(`saiu ${Math.round(r.vSai - m.vSai)} km/h mais lento (gás tarde ou carro torto na saída)`)
  if (m.ladoApice < r.ladoApice - 2.5) d.push(`longe da tangência (${f1(r.ladoApice - m.ladoApice)} m mais para fora)`)
  if (m.volante > 0.95 && m.roda < 0.8) d.push("volante no fundo com a roda longe do limite (pedindo mais do que dava?)")
  return d
}
