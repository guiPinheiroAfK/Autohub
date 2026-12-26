// AutoDash V4 — a temporada da carreira (dono, 24/12: "suba o nível do carreira, suba mesmo"): a
// reputação em níveis, o calendário de cada ano e a dificuldade que sobe com ele, e a concessionária
// com estoque que muda de temporada para temporada. Conta pura, sem estado próprio: tudo sai do
// número da temporada e da carreira (carreira.ts).
// A Copa Estreia abre todo ano e fica mansa (dono, 23/12: "a primeira copa é MUITO difícil").
import type { Carreira } from "./carreira"
import { CARREIRA, CARROS_CARREIRA, anotar, precoDoCarro } from "./carreira"
import { COPAS } from "./campeonato"
import type { CarroV4, Classe } from "./carros"
import type { Tempo } from "./clima"
import { hashSemente } from "./disputa"
import { MEDALHAS } from "./medalhas"
import { PISTAS } from "./pista"
import type { GrupoPrep } from "./preparacao"
import type { Nivel } from "./ritmo"
import { RIVAIS } from "./rivais"
import { arquirrival } from "./carreira-rivais"
import { eventoDaHistoria } from "./carreira-historia"

// ---------- reputação ----------

/**
 * XP para chegar a cada nível (o índice + 1 é o nível). Medido na simulação do teste: vencendo
 * tudo o que abre, a primeira temporada termina no nível 5; o Grande Prêmio (nível 6) pede os
 * convites também, ou a segunda temporada.
 */
export const NIVEIS_XP: readonly number[] = [0, 300, 800, 1500, 2400, 3500, 4800, 6400, 8300, 10500]
export const NIVEL_MAX = NIVEIS_XP.length

export function nivelDe(xp: number): number {
  let n = 1
  while (n < NIVEL_MAX && xp >= NIVEIS_XP[n]) n++
  return n
}
/** Quanto do nível atual já foi (0 a 1) e o XP do próximo (null no máximo). */
export function progressoDoNivel(xp: number): { fracao: number; proximo: number | null } {
  const n = nivelDe(xp)
  if (n >= NIVEL_MAX) return { fracao: 1, proximo: null }
  const de = NIVEIS_XP[n - 1], ate = NIVEIS_XP[n]
  return { fracao: (xp - de) / (ate - de), proximo: ate }
}
export const NOME_NIVEL_CARREIRA: readonly string[] = ["Novato", "Promessa", "Piloto", "Piloto de equipe", "Veterano", "Estrela", "Campeão", "Lenda", "Ídolo", "Mito"]
export const tituloDoNivel = (n: number) => NOME_NIVEL_CARREIRA[Math.max(0, Math.min(NOME_NIVEL_CARREIRA.length - 1, n - 1))]

/** O nível que abre cada classe de carro na concessionária. */
export const NIVEL_CLASSE: Record<Classe, number> = { rua: 1, gt: 3, prototipo: 6 }

/**
 * O nível que abre cada peça na oficina: a de rua (1) sempre; as de corrida e as caras pedem
 * reputação (o nitro e o turbo grande, os sonhos da garagem, só no meio da carreira).
 */
export function nivelDaPeca(grupo: GrupoPrep, k: number): number {
  if (k <= 0) return 1
  const especial: Partial<Record<GrupoPrep, readonly number[]>> = {
    nitro: [1, 3, 5, 6], turbo: [1, 2, 4, 5], hibrido: [1, 4, 6], motor: [1, 1, 2, 4],
  }
  return especial[grupo]?.[k] ?? [1, 1, 2, 4][k] ?? 4
}

// ---------- o calendário ----------

export type TipoEvento = "copa" | "unica" | "eliminacao" | "relogio" | "duelo" | "arrancada" | "drift" | "resistencia" | "noite" | "aposta"

export const NOME_TIPO: Record<TipoEvento, string> = {
  copa: "Copa por pontos", unica: "Prova única", eliminacao: "Eliminação", relogio: "Contra o relógio", duelo: "Duelo 1×1",
  arrancada: "Arrancada", drift: "Drift", resistencia: "Resistência", noite: "Noite na cidade", aposta: "Aposta de carro",
}
/** Uma linha sobre o que vale em cada tipo (o cartão do calendário). */
export const REGRA_TIPO: Record<TipoEvento, string> = {
  copa: "Várias etapas, pontos por posição e troféu no fim.",
  unica: "Uma corrida, paga pela posição.",
  eliminacao: "A cada volta do líder, o último sai da prova.",
  relogio: "Três voltas sozinho contra o fantasma do ouro: a medalha decide o prêmio. Dá para tentar de novo.",
  duelo: "Você contra um rival, ninguém mais na pista.",
  arrancada: "402 m lado a lado. Ganhar paga; dá para tentar de novo.",
  drift: "Três voltas no Parque: os pontos decidem o prêmio. Dá para tentar de novo.",
  resistencia: "Prova longa com pneu e gasolina valendo: uma parada no box é obrigatória.",
  noite: "Circuito de rua no Centro, à noite, com nitro liberado.",
  aposta: "Duelo contra o arquirrival valendo carro: quem ganha leva o do outro.",
}

export interface EventoCarreira {
  id: string
  tipo: TipoEvento
  nome: string
  /** A semana do calendário (1 a 12) e a data que ela mostra. */
  semana: number
  /** Nível de reputação para entrar. */
  nivelMin: number
  /** Copa de COPAS (tipo copa). */
  copa?: string
  pista?: string
  tempo: Tempo
  voltas: 3 | 5 | 8
  /** Nível dos rivais e quantos (o duelo e a aposta: só o rival nomeado). */
  nivel: Nivel
  quantos: 3 | 5 | 7
  rival?: string
  /** O nitro comprado vale aqui. */
  nitro: boolean
  /** R$ do prêmio cheio (vencer, ouro), antes da classe do carro. */
  premio: number
  /** R$ para se inscrever (0: de graça). */
  inscricao: number
  /** Fração do tempo de referência somada aos rivais (mais calma no começo da carreira). */
  folga: number
  /** Convite: não conta para fechar a temporada (a aposta, o duelo com o arquirrival). */
  opcional?: boolean
  /** A prova-chave do capítulo `historia` da história (estudo 22, carreira-historia.ts). */
  historia?: number
}

/** O ano de cada temporada (a carreira começa no ano que vem). */
export const anoDa = (t: number) => 2026 + t

/** A data da semana `s` da temporada `t`: a temporada começa em março, uma prova por semana (ou mais). */
export function dataDaSemana(t: number, s: number): string {
  const d = new Date(anoDa(t), 2, 1 + Math.round((s - 1) * 7), 12)
  return d.toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", "")
}

/**
 * A dificuldade da temporada: o nível dos rivais, a folga e o quanto o prêmio sobe. A primeira
 * temporada começa mansa; da terceira em diante, os rivais andam no limite.
 */
export function dificuldade(t: number): { nivel: Nivel; folga: number; premio: number } {
  if (t <= 1) return { nivel: "pareo", folga: 0.02, premio: 1 }
  if (t === 2) return { nivel: "pareo", folga: 0.008, premio: 1.3 }
  return { nivel: "dificeis", folga: 0, premio: Math.min(2.2, 1.3 + 0.3 * (t - 2)) }
}

/** Pistas com box (a resistência pede parada) e as que têm medalha (o relógio pede o tempo-alvo). */
const COM_BOX = PISTAS.filter((p) => p.pit).map((p) => p.id)
const DE_CORRIDA = ["proto-1", "litoral-longo", "planalto", "porto", "sertao", "serra-longa", "internacional", "quarto", "subsolo"].filter((id) => PISTAS.some((p) => p.id === id))
const COM_MEDALHA = PISTAS.filter((p) => MEDALHAS[p.id]).map((p) => p.id)

const um = <T>(t: number, nome: string, lista: readonly T[]): T => lista[hashSemente(t, nome) % lista.length]

/**
 * O calendário da temporada `t`: doze semanas de eventos, os mesmos tipos todo ano com as pistas
 * mudando. A Copa Estreia abre todo ano, mansa; o Grande Prêmio fecha o ano e pede reputação.
 */
export function calendario(t: number): EventoCarreira[] {
  const d = dificuldade(t), id = (s: string) => `t${t}-${s}`
  const ev = (o: Omit<EventoCarreira, "tempo" | "voltas" | "nivel" | "quantos" | "nitro" | "inscricao" | "folga"> & Partial<EventoCarreira>): EventoCarreira => ({
    tempo: "seco", voltas: 5, nivel: d.nivel, quantos: 5, nitro: false, inscricao: 0, folga: d.folga, ...o, premio: Math.round(o.premio * d.premio),
  })
  const chuva = (nome: string): Tempo => (hashSemente(t, nome, "chuva") % 3 === 0 ? "chuva" : "seco")
  const pistaUnica = um(t, "unica", DE_CORRIDA), pistaElim = um(t, "elim", DE_CORRIDA.filter((p) => p !== pistaUnica))
  const rivalDuelo = RIVAIS[hashSemente(t, "duelo") % 6].nome
  return [
    // a primeira copa continua acessível: rivais tranquilos na primeira temporada e a folga antiga dela
    ev({ id: id("estreia"), tipo: "copa", nome: "Copa Estreia", semana: 1, nivelMin: 1, copa: "estreia", premio: 1, nivel: t <= 1 ? "tranquilos" : "pareo", folga: 0.03, quantos: 5 }),
    ev({ id: id("unica"), tipo: "unica", nome: "Prova da Semana", semana: 2, nivelMin: 1, pista: pistaUnica, tempo: chuva("unica"), premio: 5000 }),
    ev({ id: id("relogio"), tipo: "relogio", nome: "Desafio do Cronômetro", semana: 3, nivelMin: 1, pista: um(t, "relogio", COM_MEDALHA), premio: 3500 }),
    ev({ id: id("arrancada"), tipo: "arrancada", nome: "Arrancada na Reta", semana: 4, nivelMin: 1, premio: 3000, nitro: t > 1 }),
    ev({ id: id("duelo"), tipo: "duelo", nome: "Duelo marcado", semana: 5, nivelMin: 2, pista: um(t, "pduelo", DE_CORRIDA), rival: rivalDuelo, voltas: 3, premio: 4500 }),
    ev({ id: id("drift"), tipo: "drift", nome: "Fumaça no Parque", semana: 6, nivelMin: 2, premio: 4000, nitro: true }),
    ev({ id: id("eliminacao"), tipo: "eliminacao", nome: "Último Sai", semana: 7, nivelMin: 3, pista: pistaElim, premio: 6500, quantos: 5, inscricao: 1500 }),
    ev({ id: id("aguas"), tipo: "copa", nome: "Copa das Águas", semana: 8, nivelMin: 3, copa: "chuvas", premio: 1, inscricao: 3000, folga: Math.max(0, d.folga - 0.005) }),
    ev({ id: id("noite"), tipo: "noite", nome: "Noite no Centro", semana: 9, nivelMin: 4, pista: "centro", premio: 8000, nitro: true, inscricao: 2500 }),
    ev({ id: id("urbana"), tipo: "copa", nome: "Copa Asfalto Urbano", semana: 10, nivelMin: 4, copa: "urbana", premio: 1, inscricao: 4000 }),
    ev({ id: id("miniatura"), tipo: "copa", nome: "Copa Miniatura", semana: 10.5, nivelMin: 2, copa: "miniatura", premio: 1, inscricao: 1000, opcional: true }),
    ev({ id: id("resistencia"), tipo: "resistencia", nome: "Resistência das 8 Voltas", semana: 11, nivelMin: 5, pista: um(t, "resist", COM_BOX), voltas: 8, premio: 11000, inscricao: 5000 }),
    ev({ id: id("gp"), tipo: "copa", nome: "Grande Prêmio", semana: 12, nivelMin: 6, copa: "brasil", premio: 1, inscricao: 8000, quantos: 7 }),
  ].filter((e) => !e.copa || COPAS.some((x) => x.id === e.copa)).filter((e) => !e.pista || PISTAS.some((p) => p.id === e.pista))
}

/**
 * Os eventos da temporada da carreira: o calendário e os convites que dependem dela. Com um
 * arquirrival, ele chama para um duelo; e, com dois carros ou mais, para a aposta de carro no fim.
 */
export function eventosDaTemporada(c: Carreira): EventoCarreira[] {
  const t = c.temporada, lista = calendario(t), arqui = arquirrival(c), d = dificuldade(t)
  // a prova-chave do capítulo da história entra no ano em que você está (convite: não trava o fecho)
  const cap = eventoDaHistoria(c, d)
  if (cap) lista.push(cap)
  if (arqui) {
    lista.push({
      id: `t${t}-arqui`, tipo: "duelo", nome: "Duelo com o arquirrival", semana: 9.5, nivelMin: 1, pista: um(t, "parqui", DE_CORRIDA), tempo: "seco",
      voltas: 3, nivel: d.nivel, quantos: 3, rival: arqui, nitro: false, premio: Math.round(6000 * d.premio), inscricao: 0, folga: d.folga, opcional: true,
    })
    lista.push({
      id: `t${t}-aposta`, tipo: "aposta", nome: "Aposta de carro", semana: 12.5, nivelMin: 1, pista: um(t, "paposta", DE_CORRIDA), tempo: "seco",
      voltas: 5, nivel: d.nivel, quantos: 3, rival: arqui, nitro: false, premio: 0, inscricao: 0, folga: d.folga, opcional: true,
    })
  }
  return lista.sort((a, b) => a.semana - b.semana)
}

/** Os tipos em que dá para tentar de novo (o prêmio paga só o que melhorar). */
export const REPETE: ReadonlySet<TipoEvento> = new Set(["relogio", "arrancada", "drift"])

export const feito = (c: Carreira, ev: EventoCarreira) => c.feitos[ev.id] !== undefined
/** Já pagou tudo o que dava (a nota cheia), ou é corrida e já correu. */
export const fechado = (c: Carreira, ev: EventoCarreira) => feito(c, ev) && (!REPETE.has(ev.tipo) || c.feitos[ev.id].nota >= 1)

/** Por que o evento não abre agora (null: abre). */
export function bloqueio(c: Carreira, ev: EventoCarreira): string | null {
  if (fechado(c, ev)) return "Já corrido"
  if (nivelDe(c.xp) < ev.nivelMin) return `Abre no nível ${ev.nivelMin}`
  if (!c.carros.length) return "Compre um carro primeiro"
  if (ev.tipo === "aposta" && c.carros.length < 2) return "Precisa de dois carros: um vai na mesa"
  if (ev.inscricao > c.dinheiro && !feito(c, ev)) return `Inscrição de ${ev.inscricao.toLocaleString("pt-BR")}`
  return null
}

/** A próxima prova: o primeiro evento do calendário que abre e não foi corrido (os convites por último). */
export function proximoEvento(c: Carreira): EventoCarreira | null {
  const lista = eventosDaTemporada(c)
  return lista.find((e) => !e.opcional && !feito(c, e) && !bloqueio(c, e)) ?? lista.find((e) => !feito(c, e) && !bloqueio(c, e)) ?? null
}

/**
 * A temporada pode fechar: todos os eventos do calendário que o seu nível abre já foram corridos
 * (os convites não contam), e ao menos um foi. Dá para fechar antes, de propósito, com metade feita.
 */
export function podeFechar(c: Carreira): { pronta: boolean; antes: boolean } {
  const lista = eventosDaTemporada(c).filter((e) => !e.opcional), n = nivelDe(c.xp)
  const feitos = lista.filter((e) => feito(c, e)).length
  const pronta = feitos > 0 && lista.every((e) => feito(c, e) || e.nivelMin > n)
  return { pronta, antes: !pronta && feitos * 2 >= lista.length }
}

// ---------- a concessionária ----------

/**
 * O estoque da temporada: cada carro tem ~60% de chance de estar na loja naquele ano (sai da
 * semente), o carro mais barato de rua está sempre (ninguém fica sem ter o que comprar) e há pelo
 * menos `ESTOQUE_MINIMO` que cabem no dinheiro do começo. Um carro
 * do estoque está em oferta, com desconto.
 */
export function estoque(t: number): { carros: CarroV4[]; oferta: string | null } {
  const barato = [...CARROS_CARREIRA].sort((a, b) => precoDoCarro(a) - precoDoCarro(b))[0]
  // pelo menos três que cabem no dinheiro do começo, todo ano (na 1ª temporada o sorteio deixava só
  // o FAÍSCA: o primeiro carro não era escolha); quais três também sai da semente
  const cabem = CARROS_CARREIRA.filter((c) => precoDoCarro(c) <= CARREIRA.inicial)
    .sort((a, b) => hashSemente(t, a.id, "cabe") - hashSemente(t, b.id, "cabe")).slice(0, ESTOQUE_MINIMO)
  const carros = CARROS_CARREIRA.filter((c) => c === barato || cabem.includes(c) || hashSemente(t, c.id, "estoque") % 10 < 6)
  const caros = carros.filter((c) => c !== barato)
  return { carros, oferta: caros.length ? caros[hashSemente(t, "oferta") % caros.length].id : null }
}
export const DESCONTO_OFERTA = 0.15
/** Quantos carros que cabem no dinheiro do começo a loja tem, no mínimo, em cada temporada. */
export const ESTOQUE_MINIMO = 3

export function precoNaLoja(t: number, carro: CarroV4): number {
  return Math.round(precoDoCarro(carro) * (estoque(t).oferta === carro.id ? 1 - DESCONTO_OFERTA : 1))
}

/** Por que o carro não sai da loja (null: pode comprar). */
export function bloqueioDoCarro(c: Carreira, carro: CarroV4): string | null {
  if (c.carros.includes(carro.id)) return "Na garagem"
  if (!estoque(c.temporada).carros.includes(carro)) return "Fora de estoque nesta temporada"
  if (nivelDe(c.xp) < NIVEL_CLASSE[carro.classe]) return `Abre no nível ${NIVEL_CLASSE[carro.classe]}`
  if (c.dinheiro < precoNaLoja(c.temporada, carro)) return "Falta dinheiro"
  return null
}

/** Compra na concessionária: o estoque, o nível e o preço do ano (com a oferta). null: não dá. */
export function comprarNaLoja(c: Carreira, carro: CarroV4): Carreira | null {
  if (bloqueioDoCarro(c, carro)) return null
  const preco = precoNaLoja(c.temporada, carro)
  return {
    ...c, dinheiro: c.dinheiro - preco, carros: [...c.carros, carro.id], atual: c.atual ?? carro.id,
    extrato: anotar(c, `Compra: ${carro.nome}`, -preco),
  }
}
