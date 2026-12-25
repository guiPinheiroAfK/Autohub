// AutoDash V4 — o desafio do dia (dono, 12/12): uma prova por dia, a mesma para todo mundo (sai da
// data, sem servidor), com uma meta só. Cumprir em dias seguidos soma a sequência.
import { CARROS, type CarroV4 } from "./carros"
import { EU, tempoCorrida } from "./corrida"
import { hashSemente } from "./disputa"
import { MEDALHAS, type Medalha } from "./medalhas"
import { INTERIORES, PISTAS, type PistaDef } from "./pista"
import type { Feito, ModoProva, Prova } from "./prova"
import { RIVAIS } from "./rivais"
import { gravar, ler } from "./salvos"
import { COMBO_MAXIMO } from "./trafego"

export interface DesafioDoDia {
  dia: string
  modo: ModoProva
  titulo: string
  /** A meta numa frase, para o lobby e o começo da prova. */
  meta: string
  prova: Prova
  cumpriu: (f: Feito) => boolean
}

/** O dia no relógio do aparelho: 2026-12-12. */
export function diaDe(d = new Date()): string {
  const dois = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`
}
/** O dia anterior, pelo calendário (meio-dia: o horário de verão não pula um dia). */
export function vespera(dia: string): string {
  const [a, m, d] = dia.split("-").map(Number)
  return diaDe(new Date(a, m - 1, d - 1, 12))
}

const MODOS: readonly ModoProva[] = ["relogio", "drift", "corrida", "transito", "arrancada"]
const pontos = (n: number) => n.toLocaleString("pt-BR")
/** O modo do dia: um depois do outro, então nunca repete o da véspera; o resto sai do sorteio da data. */
function modoDoDia(dia: string): ModoProva {
  const [a, m, d] = dia.split("-").map(Number)
  return MODOS[Math.round(Date.UTC(a, m - 1, d) / 864e5) % MODOS.length]
}

/**
 * O dia em que o Centro, o Quarto e o Subsolo (estudo 19) entram no sorteio. Antes dele, o sorteio
 * é o das 7 pistas de antes: o desafio de um dia não troca no meio dele (o deploy é antes desta
 * data) e os dias passados continuam os mesmos. Se o deploy passar dela, mova a data junto.
 */
export const DIA_DAS_PISTAS_NOVAS = "2027-01-01"
const PISTAS_ANTES = PISTAS.slice(0, 7) // as de antes do estudo 19, na ordem (a lista só cresce no fim)
/** As pistas do sorteio do dia (o "aaaa-mm-dd" compara como texto). */
export const pistasDoDia = (dia: string): readonly PistaDef[] => (dia < DIA_DAS_PISTAS_NOVAS ? PISTAS_ANTES : PISTAS)

export function desafioDe(dia: string): DesafioDoDia {
  const sorte = (nome: string, n: number) => hashSemente(dia, nome) % n
  const um = <T>(nome: string, lista: readonly T[]): T => lista[sorte(nome, lista.length)]
  const modo = modoDoDia(dia), pista = um("pista", pistasDoDia(dia)), carro: CarroV4 = um("carro", CARROS)
  const base = { dia, modo }
  const prova = (titulo: string, linha: string, resto: Partial<Prova> = {}): Prova => ({ modo, titulo: `Desafio do dia · ${titulo}`, linha, carro: carro.id, clima: { estacao: "pista", tempo: "seco" }, semente: hashSemente(dia), ...resto })

  if (modo === "relogio") {
    const alvo: Medalha = um("medalha", ["bronze", "prata", "prata"] as const)
    const t = MEDALHAS[pista.id][carro.id][alvo], titulo = `volta de ${alvo}`
    const meta = `Uma volta limpa abaixo de ${tempoCorrida(t)} no ${pista.nome}, de ${carro.nome}.`
    return { ...base, titulo: `Volta de ${alvo}`, meta, prova: prova(titulo, meta, { pista: pista.id }), cumpriu: (f) => f.tipo === "volta" && f.pista === pista.id && f.carro === carro.id && f.tempo <= t }
  }
  if (modo === "corrida") {
    // em casa (o Quarto, o Subsolo) não chove
    const alvo = 1 + sorte("posicao", 3), molhado = sorte("chuva", 3) === 0 && !INTERIORES.has(pista.ambiente ?? "dia"), rivais = RIVAIS.slice(0, 5).map((r) => r.nome)
    const meta = `${alvo === 1 ? "Vença" : `Chegue entre os ${alvo} primeiros`} em 3 voltas no ${pista.nome}${molhado ? ", na chuva" : ""}, largando em último, de ${carro.nome}.`
    return {
      ...base, titulo: "De trás para a frente", meta,
      prova: prova("de trás para a frente", meta, { pista: pista.id, nivel: "pareo", voltas: 3, quantos: 5, grade: [...rivais, EU], clima: { estacao: "pista", tempo: molhado ? "chuva" : "seco" } }),
      cumpriu: (f) => f.tipo === "corrida" && !f.abandonou && f.pos <= alvo,
    }
  }
  if (modo === "drift") {
    const umaSo = sorte("jeito", 2) === 0, alvo = umaSo ? um("pontos", [8000, 12000, 16000]) : um("pontos", [25000, 35000, 45000])
    const meta = umaSo ? `Uma sequência de ${pontos(alvo)} pontos no Parque de Drift, de ${carro.nome}.` : `${pontos(alvo)} pontos em 3 voltas no Parque de Drift, de ${carro.nome}.`
    return { ...base, titulo: umaSo ? "Uma sequência só" : "Fumaça", meta, prova: prova(umaSo ? "uma sequência só" : "fumaça", meta), cumpriu: (f) => f.tipo === "drift" && (umaSo ? f.maior : f.pontos) >= alvo }
  }
  if (modo === "transito") {
    const combo = sorte("jeito", 2) === 0, alvo = combo ? um("combo", [COMBO_MAXIMO - 2, COMBO_MAXIMO - 1, COMBO_MAXIMO]) : um("pontos", [8000, 12000, 16000])
    const meta = combo ? `Combo de x${alvo} na expressa, de ${carro.nome}.` : `${pontos(alvo)} pontos numa rodada na expressa, de ${carro.nome}.`
    return { ...base, titulo: combo ? "Costura fina" : "Sem bater", meta, prova: prova(combo ? "costura fina" : "sem bater", meta, { via: "expressa" }), cumpriu: (f) => f.tipo === "transito" && (combo ? f.combo : f.pontos) >= alvo }
  }
  const r = um("reacao", [0.25, 0.3, 0.35]), meta = `Vença a arrancada com reação abaixo de ${r.toFixed(2).replace(".", ",")} s, de ${carro.nome}.`
  return { ...base, titulo: "Na verde", meta, prova: prova("na verde", meta), cumpriu: (f) => f.tipo === "arrancada" && f.ganhou && f.reacao !== null && f.reacao <= r }
}

// ---------- no navegador ----------

export const CHAVE_DESAFIO_DIA = "autodash_v4_desafio_dia"
/** O último dia cumprido, quantos seguidos até ele, o recorde de seguidos e o total. */
export interface Sequencia { ultimo: string | null; seguidos: number; melhor: number; total: number }

export function lerSequencia(): Sequencia {
  const zero: Sequencia = { ultimo: null, seguidos: 0, melhor: 0, total: 0 }
  try {
    const s = JSON.parse(ler(CHAVE_DESAFIO_DIA) ?? "null") as Partial<Sequencia> | null
    if (!s || typeof s.ultimo !== "string") return zero
    const n = (v: unknown) => (typeof v === "number" && v > 0 ? Math.floor(v) : 0)
    return { ultimo: s.ultimo, seguidos: n(s.seguidos), melhor: n(s.melhor), total: n(s.total) }
  } catch { return zero }
}
/** A sequência que vale hoje: um dia pulado zera. */
export const seguidosAgora = (s: Sequencia, hoje: string) => (s.ultimo === hoje || s.ultimo === vespera(hoje) ? s.seguidos : 0)

export function somarDia(s: Sequencia, dia: string): Sequencia {
  if (s.ultimo === dia) return s
  const seguidos = seguidosAgora(s, dia) + 1
  return { ultimo: dia, seguidos, melhor: Math.max(s.melhor, seguidos), total: s.total + 1 }
}
export const gravarSequencia = (s: Sequencia) => gravar(CHAVE_DESAFIO_DIA, JSON.stringify(s))
