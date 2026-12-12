// AutoDash V4 — conquistas (dono, 12/12): marcos guardados neste navegador, contados dos feitos que
// as provas contam (prova.ts). Cada uma soma, guarda o maior valor ou junta coisas diferentes.
import { CARROS } from "./carros"
import { PISTAS } from "./pista"
import type { Feito } from "./prova"
import { gravar, ler } from "./salvos"
import { COMBO_MAXIMO } from "./trafego"

export type Grupo = "Pista" | "Corrida" | "Campeonato" | "Drift" | "Trânsito" | "Arrancada" | "Jogo"

interface Base { id: string; nome: string; como: string; grupo: Grupo; alvo: number }
/** `soma` acumula; `maior` guarda o melhor; `junta` conta coisas diferentes (pistas, carros). */
export type Conquista = Base & (
  | { soma: (f: Feito) => number }
  | { maior: (f: Feito) => number }
  | { junta: (f: Feito) => string | null }
)

const vez = (sim: boolean) => (sim ? 1 : 0)
const venceu = (f: Feito) => f.tipo === "corrida" && f.pos === 1 && f.de > 1

export const CONQUISTAS: readonly Conquista[] = [
  { id: "bronze", grupo: "Pista", nome: "Primeiro metal", como: "Ganhe uma medalha em qualquer pista.", alvo: 1, soma: (f) => vez(f.tipo === "volta" && !!f.medalha) },
  { id: "ouro", grupo: "Pista", nome: "Mais rápido que o piloto", como: "Ganhe uma medalha de ouro.", alvo: 1, soma: (f) => vez(f.tipo === "volta" && f.medalha === "ouro") },
  { id: "todas-pistas", grupo: "Pista", nome: "Turnê", como: "Feche uma volta limpa em todas as pistas.", alvo: PISTAS.length, junta: (f) => (f.tipo === "volta" && PISTAS.some((p) => p.id === f.pista) ? f.pista : null) },
  { id: "dez-carros", grupo: "Pista", nome: "Garagem cheia", como: "Feche uma volta limpa com dez carros diferentes.", alvo: Math.min(10, CARROS.length), junta: (f) => (f.tipo === "volta" ? f.carro : null) },
  { id: "cem-voltas", grupo: "Pista", nome: "Cem voltas", como: "Feche cem voltas limpas.", alvo: 100, soma: (f) => vez(f.tipo === "volta") },

  { id: "vitoria", grupo: "Corrida", nome: "Bandeirada", como: "Vença uma corrida com voltas.", alvo: 1, soma: (f) => vez(venceu(f)) },
  { id: "dez-vitorias", grupo: "Corrida", nome: "Dez vezes", como: "Vença dez corridas.", alvo: 10, soma: (f) => vez(venceu(f)) },
  { id: "ultimo-primeiro", grupo: "Corrida", nome: "De trás para a frente", como: "Largue em último contra 5 ou mais rivais e vença.", alvo: 1, soma: (f) => vez(f.tipo === "corrida" && f.pos === 1 && f.de >= 6 && f.largou === f.de) },
  { id: "limpa", grupo: "Corrida", nome: "Sem cortar caminho", como: "Vença sem nenhuma penalidade.", alvo: 1, soma: (f) => vez(venceu(f) && f.tipo === "corrida" && f.penal === 0) },
  { id: "chuva", grupo: "Corrida", nome: "Dança na chuva", como: "Vença uma corrida com chuva ou neve.", alvo: 1, soma: (f) => vez(venceu(f) && f.tipo === "corrida" && f.molhado) },

  { id: "etapa", grupo: "Campeonato", nome: "Campeão", como: "Vença uma copa.", alvo: 1, soma: (f) => vez(f.tipo === "campeonato" && f.pos === 1) },
  { id: "copas", grupo: "Campeonato", nome: "Estante cheia", como: "Vença as três copas.", alvo: 3, junta: (f) => (f.tipo === "campeonato" && f.pos === 1 ? f.copa : null) },

  { id: "drift-10", grupo: "Drift", nome: "Fumaça", como: "Faça uma sequência de 10.000 pontos.", alvo: 10000, maior: (f) => (f.tipo === "drift" ? f.maior : 0) },
  { id: "drift-50", grupo: "Drift", nome: "Pneu para que te quero", como: "Some 50.000 pontos numa prova de drift.", alvo: 50000, maior: (f) => (f.tipo === "drift" ? f.pontos : 0) },
  { id: "giro", grupo: "Drift", nome: "360", como: "Dê uma volta inteira de lado sem perder a sequência.", alvo: 1, maior: (f) => (f.tipo === "drift" ? f.giros : 0) },
  { id: "tutorial", grupo: "Drift", nome: "Formado no Pátio", como: "Termine o tutorial de drift.", alvo: 1, soma: (f) => vez(f.tipo === "tutorial") },

  { id: "transito-10", grupo: "Trânsito", nome: "Costureiro", como: "Faça 10.000 pontos numa rodada.", alvo: 10000, maior: (f) => (f.tipo === "transito" ? f.pontos : 0) },
  { id: "transito-50", grupo: "Trânsito", nome: "Sem piscar", como: "Faça 50.000 pontos numa rodada.", alvo: 50000, maior: (f) => (f.tipo === "transito" ? f.pontos : 0) },
  { id: "combo", grupo: "Trânsito", nome: "Por um triz", como: `Chegue ao combo x${COMBO_MAXIMO}, o maior que há.`, alvo: COMBO_MAXIMO, maior: (f) => (f.tipo === "transito" ? f.combo : 0) },
  { id: "fuga", grupo: "Trânsito", nome: "Sumiu no horizonte", como: "Escape da polícia.", alvo: 1, soma: (f) => vez(f.tipo === "fuga") },
  { id: "fuga-4", grupo: "Trânsito", nome: "Quatro estrelas", como: "Escape da polícia com quatro estrelas ou mais.", alvo: 4, maior: (f) => (f.tipo === "fuga" ? f.estrelas : 0) },
  { id: "multas", grupo: "Trânsito", nome: "Cliente do radar", como: "Leve dez multas.", alvo: 10, soma: (f) => vez(f.tipo === "multa") },
  { id: "cones", grupo: "Trânsito", nome: "Strike", como: "Derrube cinquenta cones.", alvo: 50, soma: (f) => (f.tipo === "cones" ? f.n : 0) },

  { id: "arrancada", grupo: "Arrancada", nome: "Verde!", como: "Vença uma arrancada.", alvo: 1, soma: (f) => vez(f.tipo === "arrancada" && f.ganhou) },
  { id: "reacao", grupo: "Arrancada", nome: "Reflexo de gato", como: "Vença com reação abaixo de 0,150 s.", alvo: 1, soma: (f) => vez(f.tipo === "arrancada" && f.ganhou && f.reacao !== null && f.reacao < 0.15) },
  { id: "passada", grupo: "Arrancada", nome: "Passou voando", como: "Cruze os 402 m a 250 km/h.", alvo: 250, maior: (f) => (f.tipo === "arrancada" && f.v !== null ? Math.floor(f.v) : 0) },

  { id: "desafio", grupo: "Jogo", nome: "Missão dada", como: "Cumpra um desafio do dia.", alvo: 1, soma: (f) => vez(f.tipo === "desafio") },
  { id: "semana", grupo: "Jogo", nome: "Sete dias", como: "Cumpra o desafio do dia por sete dias seguidos.", alvo: 7, maior: (f) => (f.tipo === "desafio" ? f.seguidos : 0) },
  { id: "foto", grupo: "Jogo", nome: "Sorria", como: "Tire uma foto no modo foto.", alvo: 1, soma: (f) => vez(f.tipo === "foto") },
  { id: "guincho", grupo: "Jogo", nome: "Perda total", como: "Saia de uma prova no guincho.", alvo: 1, soma: (f) => vez(f.tipo === "guincho") },
  { id: "sala", grupo: "Jogo", nome: "Bem acompanhado", como: "Termine uma prova numa sala ao vivo.", alvo: 1, soma: (f) => vez(f.tipo === "sala") },
]

/** Quanto já andou (número, ou a lista do que juntou) e quando foi ganha (ISO). */
export interface Progresso { valor: Record<string, number | string[]>; ganhas: Record<string, string> }
export const semProgresso = (): Progresso => ({ valor: {}, ganhas: {} })

/** Quanto falta para uma conquista, como número (0..alvo). */
export function andou(p: Progresso, c: Conquista): number {
  const v = p.valor[c.id]
  return Math.min(c.alvo, Array.isArray(v) ? v.length : v ?? 0)
}

/** Conta um feito. Muda `p` e devolve as conquistas que ele completou e se alguma coisa andou. */
export function contar(p: Progresso, f: Feito, quando: string): { novas: Conquista[]; mudou: boolean } {
  const novas: Conquista[] = []
  let mudou = false
  for (const c of CONQUISTAS) {
    if (p.ganhas[c.id]) continue
    const antes = p.valor[c.id]
    if ("junta" in c) {
      const item = c.junta(f), lista = Array.isArray(antes) ? antes : []
      if (item === null || lista.includes(item)) continue
      p.valor[c.id] = [...lista, item]
    } else {
      const tem = typeof antes === "number" ? antes : 0, n = "soma" in c ? tem + c.soma(f) : Math.max(tem, c.maior(f))
      if (n === tem) continue
      p.valor[c.id] = n
    }
    mudou = true
    if (andou(p, c) >= c.alvo) { p.ganhas[c.id] = quando; novas.push(c) }
  }
  return { novas, mudou }
}

// ---------- no navegador ----------

export const CHAVE_CONQUISTAS = "autodash_v4_conquistas"
export function lerProgresso(): Progresso {
  try {
    const p = JSON.parse(ler(CHAVE_CONQUISTAS) ?? "null") as Partial<Progresso> | null
    const objeto = (v: unknown) => !!v && typeof v === "object" && !Array.isArray(v)
    if (!p || !objeto(p.valor) || !objeto(p.ganhas)) return semProgresso()
    return { valor: p.valor!, ganhas: p.ganhas! }
  } catch { return semProgresso() }
}
export const gravarProgresso = (p: Progresso) => gravar(CHAVE_CONQUISTAS, JSON.stringify(p))
