// Progresso na conta (pacote 3, 20/12): quem entrou com a conta leva o progresso da V4 para outro
// aparelho. O servidor (api, rotas /api/autodash/v4/progresso, migração v11) só guarda um pacote
// com as chaves do armazenamento; quem junta é daqui, pelo melhor de cada coisa:
//   conquistas (o maior valor e a primeira data de cada uma), troféus (a melhor posição), escola
//   (a maior nota), recordes de drift e trânsito (mais pontos) e de arrancada (menor tempo), o
//   desafio do dia (a sequência maior), o campeonato em andamento (o mais adiantado) e o
//   histórico de voltas (os dois juntos, sem repetir, os mais novos).
// Os fantasmas e a telemetria das voltas ficam só no navegador: grandes demais para a conta.

import { CHAVE_CAMPEONATO, CHAVE_TROFEUS } from "./campeonato"
import { CHAVE_CONQUISTAS } from "./conquistas"
import { CHAVE_DESAFIO_DIA } from "./desafio-do-dia"
import { CHAVE_HISTORICO } from "./salvos"

export interface Pacote { v: 1; chaves: Record<string, string> }

/** Quantas voltas do histórico vão para a conta (o navegador guarda até 3000; a conta, as mais novas). */
export const HISTORICO_NA_CONTA = 600

const CHAVE_ESCOLA = "autodash_v4_escola"
const FIXAS = [CHAVE_CONQUISTAS, CHAVE_TROFEUS, CHAVE_CAMPEONATO, CHAVE_DESAFIO_DIA, CHAVE_HISTORICO, CHAVE_ESCOLA]
const PREFIXOS = ["autodash_v4_drift_recorde:", "autodash_v4_transito_recorde:", "autodash_v4_arrancada_recorde:"]
/** A chave entra no pacote? */
export const vaiParaConta = (k: string) => FIXAS.includes(k) || PREFIXOS.some((p) => k.startsWith(p))

interface Armazem { readonly length: number; key(i: number): string | null; getItem(k: string): string | null; setItem(k: string, v: string): void }

const json = (t: string | undefined): unknown => { try { return t === undefined ? undefined : JSON.parse(t) } catch { return undefined } }
const objeto = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v)
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null)

/** O pacote do navegador agora. */
export function coletar(a: Armazem): Pacote {
  const chaves: Record<string, string> = {}
  for (let i = 0; i < a.length; i++) {
    const k = a.key(i)
    if (!k || !vaiParaConta(k)) continue
    const v = a.getItem(k)
    if (v === null || v === "null") continue
    chaves[k] = k === CHAVE_HISTORICO ? cortarHistorico(v) : v
  }
  return { v: 1, chaves }
}

function cortarHistorico(t: string): string {
  const l = json(t)
  return Array.isArray(l) && l.length > HISTORICO_NA_CONTA ? JSON.stringify(l.slice(-HISTORICO_NA_CONTA)) : t
}

/** Junta dois valores da mesma chave pelo melhor de cada um (`a` é o do navegador). */
export function juntarChave(k: string, a: string | undefined, b: string | undefined): string | undefined {
  if (a === undefined) return b
  if (b === undefined || a === b) return a
  const ja = json(a), jb = json(b)
  if (ja === undefined) return b
  if (jb === undefined) return a
  if (k === CHAVE_CONQUISTAS && objeto(ja) && objeto(jb)) {
    const va = objeto(ja.valor) ? ja.valor : {}, vb = objeto(jb.valor) ? jb.valor : {}
    const ga = objeto(ja.ganhas) ? ja.ganhas : {}, gb = objeto(jb.ganhas) ? jb.ganhas : {}
    const valor: Record<string, unknown> = { ...vb, ...va }
    for (const [id, x] of Object.entries(vb)) { const n = num(x), m = num(va[id]); if (n !== null && (m === null || n > m)) valor[id] = n }
    const ganhas: Record<string, unknown> = { ...gb, ...ga }
    for (const [id, x] of Object.entries(gb)) if (typeof x === "string" && (typeof ga[id] !== "string" || x < (ga[id] as string))) ganhas[id] = x
    return JSON.stringify({ valor, ganhas })
  }
  if ((k === CHAVE_TROFEUS || k === CHAVE_ESCOLA) && objeto(ja) && objeto(jb)) {
    // troféu: a melhor posição é a menor; escola: a melhor nota é a maior
    const melhor = k === CHAVE_TROFEUS ? Math.min : Math.max
    const r: Record<string, unknown> = { ...jb, ...ja }
    for (const [id, x] of Object.entries(jb)) { const n = num(x), m = num(ja[id]); if (n !== null) r[id] = m === null ? n : melhor(n, m) }
    return JSON.stringify(r)
  }
  if (k === CHAVE_HISTORICO && Array.isArray(ja) && Array.isArray(jb)) {
    const id = (v: unknown) => (objeto(v) ? `${v.quando}|${v.sessao}|${v.ordem}` : JSON.stringify(v))
    const visto = new Set<string>(), todos: unknown[] = []
    for (const v of [...jb, ...ja]) { const i = id(v); if (!visto.has(i)) { visto.add(i); todos.push(v) } }
    todos.sort((x, y) => String(objeto(x) ? x.quando : "").localeCompare(String(objeto(y) ? y.quando : "")))
    return JSON.stringify(todos.slice(-HISTORICO_NA_CONTA))
  }
  if (k === CHAVE_CAMPEONATO) {
    // o campeonato em andamento: o que tem mais etapas corridas; sem um dos lados, o outro
    const n = (c: unknown) => (objeto(c) && Array.isArray(c.resultados) ? c.resultados.length : -1)
    return n(jb) > n(ja) ? b : a
  }
  if (k === CHAVE_DESAFIO_DIA && objeto(ja) && objeto(jb)) {
    const base = (num(jb.total) ?? 0) > (num(ja.total) ?? 0) ? jb : ja
    return JSON.stringify({ ...base, melhor: Math.max(num(ja.melhor) ?? 0, num(jb.melhor) ?? 0) })
  }
  if (objeto(ja) && objeto(jb)) {
    if (k.startsWith("autodash_v4_arrancada_recorde:")) return (num(jb.et) ?? Infinity) < (num(ja.et) ?? Infinity) ? b : a
    if (k.startsWith("autodash_v4_drift_recorde:") || k.startsWith("autodash_v4_transito_recorde:")) return (num(jb.pontos) ?? -Infinity) > (num(ja.pontos) ?? -Infinity) ? b : a
  }
  return a
}

/** Junta o pacote do navegador (`a`) e o da conta (`b`). */
export function juntar(a: Pacote, b: Pacote | null): Pacote {
  if (!b) return a
  const chaves: Record<string, string> = {}
  for (const k of new Set([...Object.keys(a.chaves), ...Object.keys(b.chaves)])) {
    if (!vaiParaConta(k)) continue
    const v = juntarChave(k, a.chaves[k], b.chaves[k])
    if (v !== undefined) chaves[k] = v
  }
  return { v: 1, chaves }
}

/** Grava no navegador o que mudou. O histórico do navegador guarda mais: junta, sem cortar o dele. */
export function aplicar(a: Armazem, p: Pacote): number {
  let mudou = 0
  for (const [k, v] of Object.entries(p.chaves)) {
    const agora = a.getItem(k) ?? undefined
    const novo = k === CHAVE_HISTORICO ? juntarHistoricoLocal(agora, v) : v
    if (agora !== novo) { try { a.setItem(k, novo); mudou++ } catch { /* sem espaço: fica o que tinha */ } }
  }
  return mudou
}

function juntarHistoricoLocal(local: string | undefined, conta: string): string {
  const l = json(local), c = json(conta)
  if (!Array.isArray(l)) return conta
  if (!Array.isArray(c)) return local!
  const id = (v: unknown) => (objeto(v) ? `${v.quando}|${v.sessao}|${v.ordem}` : JSON.stringify(v))
  const tem = new Set(l.map(id)), novos = c.filter((v) => !tem.has(id(v)))
  if (!novos.length) return local!
  return JSON.stringify([...l, ...novos].sort((x, y) => String(objeto(x) ? x.quando : "").localeCompare(String(objeto(y) ? y.quando : ""))).slice(-3000))
}

const iguais = (a: Pacote, b: Pacote | null) => !!b && JSON.stringify(Object.entries(a.chaves).sort()) === JSON.stringify(Object.entries(b.chaves).sort())

export type ResultadoSinc = "sem-conta" | "igual" | "gravou" | "erro"

/**
 * Lê o da conta, junta com o do navegador, grava os dois. Sem login (sem o token do AutoHub),
 * não faz nada. Nunca joga erro: o progresso do navegador vale do mesmo jeito.
 */
export async function sincronizarProgresso(armazem: Armazem = localStorage, buscar: typeof fetch = fetch): Promise<{ r: ResultadoSinc; mudouAqui: number }> {
  let token: string | null = null
  try { token = armazem.getItem("autohub_token") } catch { /* sem armazenamento */ }
  if (!token) return { r: "sem-conta", mudouAqui: 0 }
  const h = { "Content-Type": "application/json", Authorization: `Bearer ${token}` }
  try {
    const res = await buscar("/api/autodash/v4/progresso", { headers: h })
    if (res.status === 401) return { r: "sem-conta", mudouAqui: 0 }
    if (!res.ok) return { r: "erro", mudouAqui: 0 }
    const conta = ((await res.json()) as { dados: Pacote | null }).dados
    const junto = juntar(coletar(armazem), conta?.v === 1 ? conta : null)
    const mudouAqui = aplicar(armazem, junto)
    if (iguais(junto, conta)) return { r: "igual", mudouAqui }
    const put = await buscar("/api/autodash/v4/progresso", { method: "PUT", headers: h, body: JSON.stringify({ dados: junto }) })
    return { r: put.ok ? "gravou" : "erro", mudouAqui }
  } catch { return { r: "erro", mudouAqui: 0 } }
}
