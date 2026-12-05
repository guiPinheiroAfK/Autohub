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

/** O que pode ter custado tempo num trecho, contra a referência, com o tamanho (m, km/h). */
export type Causa =
  | { tipo: "fora"; n: number } | { tipo: "frente"; n: number } | { tipo: "traseira"; n: number }
  | { tipo: "freouAntes"; n: number } | { tipo: "freouDepois"; n: number } | { tipo: "entrouRapido"; n: number }
  | { tipo: "minima"; n: number } | { tipo: "saida"; n: number } | { tipo: "tangencia"; n: number } | { tipo: "volante"; n: number }

/** As causas na ordem do relatório (as mesmas regras e limites de sempre). */
export function causas(m: Medida, r: Medida): Causa[] {
  const d: Causa[] = []
  if (m.fora > 0) d.push({ tipo: "fora", n: m.fora })
  if (m.frenteM >= 10) d.push({ tipo: "frente", n: m.frenteM })
  if (m.trasM >= 10) d.push({ tipo: "traseira", n: m.trasM })
  if (m.freada !== null && r.freada !== null) {
    if (m.freada > r.freada + 20) d.push({ tipo: "freouAntes", n: m.freada - r.freada })
    if (m.freada < r.freada - 15) d.push({ tipo: "freouDepois", n: r.freada - m.freada })
  }
  if (m.vEntra > r.vEntra + 8 && m.vMin < r.vMin - 3) d.push({ tipo: "entrouRapido", n: m.vEntra - r.vEntra })
  else if (m.vMin < r.vMin - 8) d.push({ tipo: "minima", n: r.vMin - m.vMin })
  if (m.vSai < r.vSai - 8) d.push({ tipo: "saida", n: r.vSai - m.vSai })
  if (m.ladoApice < r.ladoApice - 2.5) d.push({ tipo: "tangencia", n: r.ladoApice - m.ladoApice })
  if (m.volante > 0.95 && m.roda < 0.8) d.push({ tipo: "volante", n: 0 })
  return d
}

/** As causas por extenso, contra o piloto automático (o relatório). */
export function diagnostico(m: Medida, r: Medida): string[] {
  const R = Math.round
  return causas(m, r).map((c) => {
    switch (c.tipo) {
      case "fora": return `roda na grama ou brita por ${c.n} m`
      case "frente": return `frente no limite e traseira folgada por ${c.n} m (saiu de frente)`
      case "traseira": return `traseira escorregando >8° por ${c.n} m`
      case "freouAntes": return `freou ${R(c.n)} m antes do piloto`
      case "freouDepois": return `freou ${R(c.n)} m depois do piloto`
      case "entrouRapido": return `entrou ${R(c.n)} km/h mais rápido e a mínima caiu (passou do limite na entrada)`
      case "minima": return `mínima ${R(c.n)} km/h abaixo do piloto (contornou devagar)`
      case "saida": return `saiu ${R(c.n)} km/h mais lento (gás tarde ou carro torto na saída)`
      case "tangencia": return `longe da tangência (${f1(c.n)} m mais para fora)`
      case "volante": return "volante no fundo com a roda longe do limite (pedindo mais do que dava?)"
    }
  })
}

/** Frase curta da causa, para o HUD (`ref`: contra quem, "o seu melhor"). */
function causaCurta(c: Causa, ref: string): string {
  const R = Math.round
  switch (c.tipo) {
    case "fora": return `Roda fora da pista por ${c.n} m.`
    case "frente": return "Saiu de frente: menos volante, mais paciência."
    case "traseira": return "Traseira escorregou: gás mais suave."
    case "freouAntes": return `Freou ${R(c.n)} m antes do ${ref}.`
    case "freouDepois": return `Freou ${R(c.n)} m depois do ${ref} e passou.`
    case "entrouRapido": return `Entrou ${R(c.n)} km/h mais rápido e perdeu a mínima.`
    case "minima": return `Mínima ${R(c.n)} km/h abaixo do ${ref}.`
    case "saida": return `Saiu ${R(c.n)} km/h mais lento: gás mais cedo.`
    case "tangencia": return `Longe da tangência, ${f1(c.n)} m para fora.`
    case "volante": return "Volante no fundo e a roda longe do limite."
  }
}

/** Ordem em que o engenheiro escolhe a causa: o que mais custa e mais se corrige primeiro. */
const PRIORIDADE: Causa["tipo"][] = ["fora", "freouAntes", "freouDepois", "entrouRapido", "minima", "saida", "traseira", "tangencia", "volante"]

/** Perda total abaixo disto: a volta foi igual, o engenheiro fica quieto. */
export const DICA_MIN = 0.15
/** Tamanho máximo da frase no HUD. */
export const DICA_MAX = 90

export interface Dica { curva: string; perda: number; frase: string; ganhou: boolean; chave: string }

const s2 = (x: number) => `${x > 0 ? "+" : "−"}${Math.abs(x).toFixed(2).replace(".", ",")}`

/** As curvas da pista em metros, para o `medir`. */
export function trechosDe(curvas: { nome: string; ini: number; fim: number; lado: number }[], passo: number): Trecho[] {
  return curvas.map((c) => ({ nome: c.nome, ini: c.ini * passo, fim: c.fim * passo, lado: c.lado }))
}

/**
 * A dica de uma volta contra a referência (a melhor volta do jogador antes desta):
 * uma curva e uma causa. Se a volta foi mais rápida, elogia a curva onde mais ganhou.
 * `recentes`: as chaves das últimas dicas, para não repetir a mesma três voltas seguidas.
 * Roda uma vez por volta (alguns trechos × duas voltas de ~700 amostras).
 */
export function dica(atual: Volta, ref: Volta, trechos: Trecho[], recentes: string[] = [], nomeRef = "seu melhor"): Dica | null {
  const total = atual.tempo - ref.tempo
  const N = Math.min(atual.v.length, ref.v.length)
  const medidas: { tr: Trecho; m: Medida; r: Medida; perda: number }[] = []
  for (const tr of trechos) {
    const m = medir(atual, tr, N), r = medir(ref, tr, N)
    if (m && r) medidas.push({ tr, m, r, perda: m.tempo - r.tempo })
  }
  if (!medidas.length) return null
  const repetida = (k: string) => recentes.length >= 2 && recentes[recentes.length - 1] === k && recentes[recentes.length - 2] === k
  const caber = (f: string) => (f.length <= DICA_MAX ? f : f.slice(0, DICA_MAX - 1) + "…")

  if (total < 0) {
    // volta melhor: a curva onde mais ganhou
    const g = medidas.reduce((a, b) => (b.perda < a.perda ? b : a))
    if (g.perda > -0.05) return null
    const chave = `ganho:${g.tr.nome}`
    if (repetida(chave)) return null
    return { curva: g.tr.nome, perda: g.perda, ganhou: true, chave, frase: caber(`${g.tr.nome}: ${s2(g.perda)} s. Foi aí que a volta melhorou.`) }
  }
  if (total < DICA_MIN) return null
  // a curva que mais perdeu (que não seja a mesma dica pela terceira vez)
  for (const x of [...medidas].sort((a, b) => b.perda - a.perda)) {
    if (x.perda < 0.05) break
    const cs = causas(x.m, x.r)
    // nenhuma regra forte: a diferença que mais aparece, mínima ou saída (≥ 2 km/h)
    const fraca: Causa | null = x.r.vMin - x.m.vMin >= 2 ? { tipo: "minima", n: x.r.vMin - x.m.vMin }
      : x.r.vSai - x.m.vSai >= 2 ? { tipo: "saida", n: x.r.vSai - x.m.vSai } : null
    const c = PRIORIDADE.map((t) => cs.find((q) => q.tipo === t)).find((q) => q) ?? (cs.length === 1 ? cs[0] : fraca)
    const chave = `${x.tr.nome}:${c?.tipo ?? "-"}`
    if (repetida(chave)) continue
    const porque = c ? causaCurta(c, nomeRef) : "Perdeu tempo no trecho todo."
    return { curva: x.tr.nome, perda: x.perda, ganhou: false, chave, frase: caber(`${x.tr.nome}: ${s2(x.perda)} s. ${porque}`) }
  }
  return null
}
