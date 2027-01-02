// Progresso na conta (pacote 3, 20/12): quem entrou com a conta leva o progresso da V4 para outro
// aparelho. O servidor (api, rotas /api/autodash/v4/progresso, migração v11) só guarda um pacote
// com as chaves do armazenamento; quem junta é daqui, pelo melhor de cada coisa:
//   conquistas (o maior valor e a primeira data de cada uma), troféus (a melhor posição), escola
//   (a maior nota), recordes de drift e trânsito (mais pontos) e de arrancada (menor tempo), o
//   desafio do dia (a sequência maior), o campeonato em andamento (o mais adiantado) e o
//   histórico de voltas (os dois juntos, sem repetir, os mais novos).
// Os fantasmas e a telemetria das voltas ficam só no navegador: grandes demais para a conta.
//
// Conta ligada ao jogo (01/01): vão também a carreira, a garagem (as receitas de cada carro), o
// traje do piloto, o carro escolhido e o nome do piloto. Estas não têm "melhor": vale quem mudou
// desde a última vez que os dois se falaram (a base, guardada no navegador). Se os dois mudaram,
// a carreira fica com a mais adiantada e as outras com o que foi feito neste aparelho; a garagem
// junta carro por carro. Controles e opções ficam no aparelho: dependem do teclado e da placa.

import { CHAVE_CAMPEONATO, CHAVE_TROFEUS } from "./campeonato"
import { CHAVE_CONQUISTAS } from "./conquistas"
import { CHAVE_DESAFIO_DIA } from "./desafio-do-dia"
import { CHAVE_HISTORICO } from "./salvos"

export interface Pacote { v: 1; chaves: Record<string, string> }

/** Quantas voltas do histórico vão para a conta (o navegador guarda até 3000; a conta, as mais novas). */
export const HISTORICO_NA_CONTA = 600

const CHAVE_ESCOLA = "autodash_v4_escola"
// as mesmas de carreira.ts, visual.ts, traje.ts, salvos.ts e online/fantasma-amigo.ts (aqui em
// texto para não puxar o jogo inteiro para o lobby)
export const CHAVE_CARREIRA_CONTA = "autodash_v4_carreira"
export const CHAVE_VISUAL_CONTA = "autodash_v4_visual"
/** As que valem por quem mudou por último (ver o alto do arquivo). */
export const DA_VEZ = [CHAVE_CARREIRA_CONTA, CHAVE_VISUAL_CONTA, "autodash_v4_piloto", "autodash_v4_carro", "autodash_v4_nome"]
/** O que os dois tinham na última sincronização (só das DA_VEZ). Não vai para a conta. */
export const CHAVE_BASE = "autodash_v4_conta_base"
const FIXAS = [CHAVE_CONQUISTAS, CHAVE_TROFEUS, CHAVE_CAMPEONATO, CHAVE_DESAFIO_DIA, CHAVE_HISTORICO, CHAVE_ESCOLA, ...DA_VEZ]
const PREFIXOS = ["autodash_v4_drift_recorde:", "autodash_v4_transito_recorde:", "autodash_v4_arrancada_recorde:"]
/** A chave entra no pacote? */
export const vaiParaConta = (k: string) => FIXAS.includes(k) || PREFIXOS.some((p) => k.startsWith(p))

/** Os limites do servidor (api, PROGRESSO): um valor maior derruba o pacote inteiro. */
const MAX_VALOR = 100_000, MAX_PACOTE = 190_000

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
    const valor = k === CHAVE_HISTORICO ? cortarHistorico(v) : v
    if (valor.length <= MAX_VALOR) chaves[k] = valor
  }
  return caber({ v: 1, chaves })
}

function cortarHistorico(t: string, n = HISTORICO_NA_CONTA): string {
  const l = json(t)
  return Array.isArray(l) && l.length > n ? JSON.stringify(l.slice(-n)) : t
}

/** Se o pacote passa do limite, o histórico de voltas encolhe (as mais novas ficam). */
function caber(p: Pacote): Pacote {
  let n = HISTORICO_NA_CONTA
  while (JSON.stringify(p).length > MAX_PACOTE && p.chaves[CHAVE_HISTORICO] && n > 10) {
    n = Math.floor(n / 2)
    p.chaves[CHAVE_HISTORICO] = cortarHistorico(p.chaves[CHAVE_HISTORICO], n)
  }
  return p
}

/** O quanto a carreira andou: provas, depois experiência, depois o extrato. */
function andou(c: unknown): number[] {
  if (!objeto(c)) return [-1]
  const n = objeto(c.numeros) ? c.numeros : {}
  return [num(n.provas) ?? 0, num(c.xp) ?? 0, Array.isArray(c.extrato) ? c.extrato.length : 0]
}
const maisAdiantada = (a: unknown, b: unknown) => {
  const x = andou(a), y = andou(b)
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((y[i] ?? 0) !== (x[i] ?? 0)) return (y[i] ?? 0) > (x[i] ?? 0) ? "b" : "a"
  return "a"
}

/**
 * As DA_VEZ: `a` é o do navegador, `b` o da conta e `base` o que os dois tinham na última vez.
 * Sem base (primeira vez neste aparelho) a conta vale mais; com os dois mudados, este aparelho.
 */
export function juntarDaVez(k: string, a: string | undefined, b: string | undefined, base: string | undefined): string | undefined {
  if (a === undefined) return b
  if (b === undefined || a === b) return a
  if (base !== undefined && a === base) return b // só a conta mudou
  if (base !== undefined && b === base) return a // só este aparelho mudou
  const contaVale = base === undefined
  if (k === CHAVE_CARREIRA_CONTA) {
    const ja = json(a), jb = json(b)
    if (!objeto(jb)) return a
    if (!objeto(ja)) return b
    return maisAdiantada(ja, jb) === "b" ? b : a
  }
  if (k === CHAVE_VISUAL_CONTA) {
    const ja = json(a), jb = json(b), jbase = json(base)
    const ca = objeto(ja) && objeto(ja.carros) ? ja.carros : null, cb = objeto(jb) && objeto(jb.carros) ? jb.carros : null
    if (!cb) return a
    if (!ca) return b
    const cbase = objeto(jbase) && objeto(jbase.carros) ? jbase.carros : {}
    const carros: Record<string, unknown> = {}
    for (const id of new Set([...Object.keys(ca), ...Object.keys(cb)])) {
      const va = ca[id], vb = cb[id]
      if (va === undefined || vb === undefined) { carros[id] = va ?? vb; continue }
      const sa = JSON.stringify(va), sb = JSON.stringify(vb), sbase = cbase[id] === undefined ? undefined : JSON.stringify(cbase[id])
      carros[id] = sa === sbase ? vb : sb === sbase ? va : contaVale ? vb : va
    }
    return JSON.stringify({ v: 1, carros })
  }
  return contaVale ? b : a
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

/** Junta o pacote do navegador (`a`) e o da conta (`b`); `base`, o das DA_VEZ na última vez. */
export function juntar(a: Pacote, b: Pacote | null, base: Record<string, string> = {}): Pacote {
  if (!b) return a
  const chaves: Record<string, string> = {}
  for (const k of new Set([...Object.keys(a.chaves), ...Object.keys(b.chaves)])) {
    if (!vaiParaConta(k)) continue
    const v = DA_VEZ.includes(k) ? juntarDaVez(k, a.chaves[k], b.chaves[k], base[k]) : juntarChave(k, a.chaves[k], b.chaves[k])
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

function lerBase(a: Armazem): Record<string, string> {
  try { const b = json(a.getItem(CHAVE_BASE) ?? undefined); return objeto(b) ? Object.fromEntries(Object.entries(b).filter(([, v]) => typeof v === "string")) as Record<string, string> : {} } catch { return {} }
}
function gravarBase(a: Armazem, p: Pacote) {
  const b: Record<string, string> = {}
  for (const k of DA_VEZ) if (p.chaves[k] !== undefined) b[k] = p.chaves[k]
  try { a.setItem(CHAVE_BASE, JSON.stringify(b)) } catch { /* sem espaço: na próxima a conta vale mais */ }
}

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
    const junto = caber(juntar(coletar(armazem), conta?.v === 1 ? conta : null, lerBase(armazem)))
    const mudouAqui = aplicar(armazem, junto)
    if (iguais(junto, conta)) { gravarBase(armazem, junto); return { r: "igual", mudouAqui } }
    const put = await buscar("/api/autodash/v4/progresso", { method: "PUT", headers: h, body: JSON.stringify({ dados: junto }) })
    if (put.ok) gravarBase(armazem, junto)
    return { r: put.ok ? "gravou" : "erro", mudouAqui }
  } catch { return { r: "erro", mudouAqui: 0 } }
}
