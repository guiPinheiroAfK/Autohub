// AutoDash V4 — o Campeonato (dono, 12/12: "várias pistas, pontos por posição, tabela, troféu").
// Uma copa é uma lista de etapas (pista, voltas e tempo); em cada uma os mesmos rivais correm com
// o jogador, a posição vale pontos e a tabela decide o troféu. Tudo aqui é conta pura sobre um
// objeto que vira JSON: a corrida é a de sempre (corrida.ts), só que marcada de fora (prova.ts).
import type { Tempo } from "./clima"
import { CARROS } from "./carros"
import { EU } from "./corrida"
import { hashSemente } from "./disputa"
import { PISTAS } from "./pista"
import type { Preparacao } from "./preparacao"
import type { Prova } from "./prova"
import { NIVEIS, type Nivel } from "./ritmo"
import { QUANTOS_RIVAIS, RIVAIS, type QuantosRivais } from "./rivais"
import { ler, gravar } from "./salvos"

export interface Etapa { pista: string; voltas: 5 | 8; tempo: Tempo }
export interface Copa { id: string; nome: string; resumo: string; etapas: readonly Etapa[] }

// 5 voltas por etapa (dono, 23/12: "poderia ter mais voltas na corrida"; antes eram 3)
const etapa = (pista: string, tempo: Tempo = "seco", voltas: 5 | 8 = 5): Etapa => ({ pista, voltas, tempo })

export const COPAS: readonly Copa[] = [
  { id: "estreia", nome: "Copa Estreia", resumo: "três pistas, tempo firme", etapas: [etapa("proto-1"), etapa("litoral-longo"), etapa("planalto")] },
  { id: "chuvas", nome: "Copa das Águas", resumo: "quatro pistas, duas na chuva", etapas: [etapa("litoral-longo", "nublado"), etapa("porto", "chuva"), etapa("serra-longa", "chuva"), etapa("internacional")] },
  { id: "brasil", nome: "Grande Prêmio", resumo: "as sete pistas, a última com 8 voltas", etapas: [etapa("proto-1"), etapa("porto"), etapa("litoral-longo"), etapa("sertao"), etapa("serra-longa", "nublado"), etapa("planalto", "chuva"), etapa("internacional", "seco", 8)] },
  // as pistas novas (dono, 24/12: "tracks mais diversas, tipo cidade ou quartos"; estudo 19, frente 1)
  { id: "urbana", nome: "Copa Asfalto Urbano", resumo: "rua, estacionamento e de volta à rua", etapas: [etapa("centro"), etapa("subsolo"), etapa("centro", "chuva")] },
  { id: "miniatura", nome: "Copa Miniatura", resumo: "o autorama do quarto, de dia e de noite", etapas: [etapa("quarto"), etapa("quarto", "nublado"), etapa("subsolo")] },
]

/**
 * Na carreira, quanto mais lentos os rivais andam em cada copa (fração do tempo de referência):
 * sem recorde do jogador a referência é o ouro, e o páreo já pedia o ouro na Copa Estreia (dono,
 * 23/12: "a primeira copa é MUITO difícil"). 3% são ~2 s numa volta de 70 s.
 */
export const FOLGA_CARREIRA: Record<string, number> = { estreia: 0.03, chuvas: 0.015, brasil: 0, urbana: 0.01, miniatura: 0.02 }

/** Pontos por posição; daí para trás, zero. Quem abandona não pontua. */
export const PONTOS: readonly number[] = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1]

export interface ResultadoEtapa { ordem: { nome: string; fora: boolean }[] }

export interface Campeonato {
  copa: string
  carro: string
  acerto: string
  nivel: Nivel
  quantos: QuantosRivais
  /** Com classificação (a melhor volta decide a grade) ou com a grade invertida da tabela. */
  classificacao: boolean
  semente: number
  resultados: ResultadoEtapa[]
  /** Copa da carreira (carreira.ts): paga por etapa e usa as peças compradas lá. */
  carreira?: boolean
  /** O evento do calendário da carreira que esta copa é (carreira-temporada.ts): no fim, ele fecha. */
  evento?: string
  /** A folga dos rivais desta copa na carreira (a temporada sobe a dificuldade); sem ela, `FOLGA_CARREIRA`. */
  folga?: number
  /** Multiplicador do prêmio da carreira (temporada e classe do carro). */
  premio?: number
  /** O nitro comprado na carreira vale nas etapas desta copa. */
  nitro?: boolean
}

export const copaDe = (c: Campeonato): Copa => COPAS.find((x) => x.id === c.copa) ?? COPAS[0]
export const acabou = (c: Campeonato) => c.resultados.length >= copaDe(c).etapas.length
export const pilotos = (c: Campeonato): string[] => [EU, ...RIVAIS.slice(0, c.quantos).map((r) => r.nome)]

export function novoCampeonato(o: Omit<Campeonato, "resultados">): Campeonato {
  return { ...o, resultados: [] }
}

export interface LinhaTabela { nome: string; eu: boolean; pontos: number; vitorias: number; podios: number; ultima: number | null }

const pontosDe = (x: { fora: boolean }, posicao: number) => (x.fora ? 0 : PONTOS[posicao] ?? 0)

/** A classificação do campeonato: pontos, depois vitórias, pódios e a melhor posição na última etapa. */
export function tabela(c: Campeonato): LinhaTabela[] {
  const linhas = new Map(pilotos(c).map((nome): [string, LinhaTabela] => [nome, { nome, eu: nome === EU, pontos: 0, vitorias: 0, podios: 0, ultima: null }]))
  c.resultados.forEach((r) => r.ordem.forEach((x, i) => {
    const l = linhas.get(x.nome)
    if (!l) return
    l.pontos += pontosDe(x, i); l.ultima = i + 1
    if (x.fora) return
    if (i === 0) l.vitorias++
    if (i < 3) l.podios++
  }))
  return [...linhas.values()].sort((a, b) => b.pontos - a.pontos || b.vitorias - a.vitorias || b.podios - a.podios || (a.ultima ?? 99) - (b.ultima ?? 99))
}

/** Os pontos que a etapa `k` deu a cada um. */
export const pontosDaEtapa = (c: Campeonato, k: number): Map<string, number> =>
  new Map(c.resultados[k]?.ordem.map((x, i): [string, number] => [x.nome, pontosDe(x, i)]) ?? [])

/** A posição final do jogador (1 = campeão), ou null com a copa em andamento. */
export const posicaoFinal = (c: Campeonato): number | null => (acabou(c) ? tabela(c).findIndex((l) => l.eu) + 1 : null)

/** Soma a etapa que acabou (a mais na conta não entra: o resultado chega uma vez só). */
export function somarEtapa(c: Campeonato, etapaDe: number, ordem: ResultadoEtapa["ordem"]): Campeonato {
  return acabou(c) || etapaDe !== c.resultados.length ? c : { ...c, resultados: [...c.resultados, { ordem }] }
}

/** Sem classificação: a primeira etapa larga por sorteio; as outras, com o líder atrás de todos. */
export function gradeInvertida(c: Campeonato): string[] {
  if (c.resultados.length) return tabela(c).map((l) => l.nome).reverse()
  return pilotos(c).map((nome) => ({ nome, n: hashSemente(c.semente, nome, "grade") })).sort((a, b) => a.n - b.n).map((x) => x.nome)
}

/** A próxima etapa como prova para o jogo, ou null com a copa no fim. `prep`: a da carreira. */
export function proximaProva(c: Campeonato, prep?: Preparacao): Prova | null {
  const copa = copaDe(c), k = c.resultados.length, e = copa.etapas[k]
  if (!e) return null
  return {
    modo: "corrida", titulo: `${copa.nome} · etapa ${k + 1} de ${copa.etapas.length}`, linha: PISTAS.find((p) => p.id === e.pista)?.nome ?? e.pista,
    carro: c.carro, acerto: c.acerto, pista: e.pista, clima: { estacao: "pista", tempo: e.tempo }, nivel: c.nivel, voltas: e.voltas, quantos: c.quantos,
    grade: c.classificacao ? undefined : gradeInvertida(c), semente: hashSemente(c.semente, k), campeonato: true,
    ...(c.carreira ? {
      prep: prep ?? { motor: 0, cambio: 0, pneu: 0, peso: 0, freio: 0 }, folgaRivais: c.folga ?? FOLGA_CARREIRA[copa.id] ?? 0, titulo: `Carreira · ${copa.nome} · etapa ${k + 1} de ${copa.etapas.length}`,
      daCarreira: true, ...(c.nitro ? { nitro: true } : {}),
    } : {}),
  }
}

/**
 * Os tempos pedidos aos rivais nesta etapa: os mesmos, mas em outra ordem, com cada um andando
 * perto do lugar dele. Sem isto o mais rápido da lista ganhava todas e a tabela já nascia pronta.
 */
export function temposDaEtapa(tempos: readonly number[], semente: number): number[] {
  const forma = tempos.map((_, i) => ({ i, nota: i + (hashSemente(semente, i, "forma") % 1000) / 1000 * 3 })).sort((a, b) => a.nota - b.nota)
  const r = [...tempos]
  forma.forEach((f, lugar) => { r[f.i] = tempos[lugar] })
  return r
}

// ---------- no navegador ----------

export const CHAVE_CAMPEONATO = "autodash_v4_campeonato"
export const CHAVE_TROFEUS = "autodash_v4_trofeus"

function valido(v: unknown): v is Campeonato {
  const c = v as Partial<Campeonato> | null
  return !!c && COPAS.some((x) => x.id === c.copa) && CARROS.some((x) => x.id === c.carro) && typeof c.acerto === "string"
    && NIVEIS.includes(c.nivel as Nivel) && QUANTOS_RIVAIS.includes(c.quantos as QuantosRivais) && typeof c.semente === "number" && Array.isArray(c.resultados)
    && c.resultados.every((r) => Array.isArray(r?.ordem) && r.ordem.every((x) => typeof x?.nome === "string"))
}
export function lerCampeonato(): Campeonato | null {
  try { const c: unknown = JSON.parse(ler(CHAVE_CAMPEONATO) ?? "null"); return valido(c) ? c : null } catch { return null }
}
export const gravarCampeonato = (c: Campeonato | null) => gravar(CHAVE_CAMPEONATO, JSON.stringify(c))

/** A melhor posição final em cada copa e nível ("estreia:pareo" → 1). */
export type Trofeus = Record<string, number>
export const chaveTrofeu = (copa: string, nivel: Nivel) => `${copa}:${nivel}`
export function lerTrofeus(): Trofeus {
  try {
    const t = JSON.parse(ler(CHAVE_TROFEUS) ?? "{}") as unknown
    return t && typeof t === "object" && !Array.isArray(t) ? Object.fromEntries(Object.entries(t).filter(([, v]) => typeof v === "number")) : {}
  } catch { return {} }
}
/** Guarda o resultado final se for o melhor nesta copa e nível. */
export function guardarTrofeu(c: Campeonato): Trofeus {
  const t = lerTrofeus(), pos = posicaoFinal(c), k = chaveTrofeu(c.copa, c.nivel)
  if (pos !== null && (!t[k] || pos < t[k])) { t[k] = pos; gravar(CHAVE_TROFEUS, JSON.stringify(t)) }
  return t
}
