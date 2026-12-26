// AutoDash V4 — a sala de sorteio (estudo 22, frente 5). Dono, 26/12: "um lobby aleatório pra
// track [...] que sorteia carro, track especifica e te dá um tanto de dinheiro X para modificar o
// básico daquele carro [...] e aí começa uma corrida a 2 com ou sem classificação (quem estiver
// na partida pode votar na hora, mesma coisa pra classe de carro)". E a decisão: "sem ninguém em
// 30 s, completa com bots".
//
// O dono da sala conduz: espera (até 30 s), votação (15 s), sorteio, oficina (60 s ou todos
// prontos) e larga. O sorteio sai de uma semente que vai no estado da sala: quem recebe pode
// refazer a conta e chega ao mesmo resultado (o teste confere), mas quem decide é o dono.
import { CARROS, type CarroV4, type Classe } from "../carros"
import { PISTAS } from "../pista"
import type { ClasseSorteio, EstadoSorteio, Voto } from "./protocolo"
import { CLASSES_SORTEIO, MAX_JOGADORES } from "./protocolo"
import { ORCAMENTO_SORTEIO } from "./oficina"
import type { SalaHost } from "./sala"
import { sorteio as aleatorio } from "./transporte"

export const SORTEIO = {
  /** ms esperando gente antes da votação. */
  espera: 30_000,
  votacao: 15_000,
  oficina: 60_000,
  /** Voltas da prova sorteada. */
  voltas: 3,
  /** Minutos de classificação quando ela ganha a votação. */
  classif: 2,
  /** Sozinho depois da espera: bots até a grade ter tantos carros. */
  carrosComBots: 4,
  /** De quanto em quanto (ms) o dono confere se todos votaram ou ficaram prontos. */
  confere: 500,
}

export const NOME_CLASSE_SORTEIO: Record<ClasseSorteio, string> = { rua: "Rua", gt: "GT", prototipo: "Proto", qualquer: "Qualquer" }
const CLASSES: readonly Classe[] = ["rua", "gt", "prototipo"]

/** As pistas que saem no sorteio: as de voltas (a reta da arrancada e a rodovia não estão em PISTAS). */
export const PISTAS_DO_SORTEIO = PISTAS.map((p) => p.id)
/** Os carros de uma classe (sem a picape da arrancada). */
export const carrosDaClasse = (c: Classe): CarroV4[] => CARROS.filter((x) => x.classe === c && !x.so)

/** Uma semente nova para a sala (o dono sorteia uma vez, ao criar). */
export const novaSemente = () => (Math.random() * 0x100000000) >>> 0

/** A opção mais votada; empate, sai no sorteio entre as empatadas; ninguém votou, entre todas. */
export function maisVotada<T>(votos: readonly T[], opcoes: readonly T[], r: () => number): T {
  const conta = opcoes.map((o) => votos.filter((v) => v === o).length)
  const max = Math.max(...conta)
  const empatadas = opcoes.filter((_, k) => conta[k] === max)
  return empatadas[Math.min(empatadas.length - 1, Math.floor(r() * empatadas.length))]
}

/** Embaralha uma cópia com o sorteio dado (Fisher-Yates). */
function embaralhar<T>(l: readonly T[], r: () => number): T[] {
  const a = [...l]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

export interface Resultado {
  classe: Classe; classif: boolean; pista: string
  /** O carro de cada jogador (gente), pelo id da sala. */
  carros: Map<number, string>
  /** O carro de cada bot, na ordem deles na sala (há um para cada vaga que sobra). */
  carrosBots: string[]
}

/**
 * A apuração e o sorteio, tudo da mesma semente e na mesma ordem: classe, classificação, a
 * classe de "qualquer", a pista e os carros (um diferente para cada um enquanto houver, a gente
 * pelos ids em ordem crescente e depois os bots; acabou a classe, repete). Quem tem a semente, os votos e os ids chega ao mesmo resultado.
 */
export function sortear(semente: number, votos: readonly Voto[], ids: readonly number[]): Resultado {
  const r = aleatorio(semente)
  const escolhida = maisVotada(votos.map((v) => v.classe), CLASSES_SORTEIO, r)
  const classif = maisVotada(votos.map((v) => v.classif), [false, true], r)
  const classe = escolhida === "qualquer" ? CLASSES[Math.floor(r() * CLASSES.length)] : escolhida
  const pista = PISTAS_DO_SORTEIO[Math.floor(r() * PISTAS_DO_SORTEIO.length)]
  const fila = embaralhar(carrosDaClasse(classe), r)
  const carros = new Map<number, string>()
  const ordem = [...ids].sort((a, b) => a - b)
  ordem.forEach((id, k) => carros.set(id, fila[k % fila.length].id))
  const carrosBots = Array.from({ length: Math.max(0, MAX_JOGADORES - ordem.length) }, (_, k) => fila[(ordem.length + k) % fila.length].id)
  return { classe, classif, pista, carros, carrosBots }
}

/** O estado da sala de sorteio quando ela nasce. */
export const sorteioNovo = (agora: number, semente = novaSemente()): EstadoSorteio =>
  ({ fase: "espera", ate: agora + SORTEIO.espera, semente, votos: [], classe: null, classif: null, orcamento: ORCAMENTO_SORTEIO })

/** Quanto falta (s, para cima) para a fase acabar, no relógio da sala. */
export const faltam = (s: EstadoSorteio, agoraSala: number) => Math.max(0, Math.ceil((s.ate - agoraSala) / 1000))

/**
 * O dono conduz a sala de sorteio. `fecharEntrada`: a votação começou, ninguém mais entra (a
 * página fecha a sala na API). `sorte`: a da largada (injetável no teste).
 */
export class ConduzSorteio {
  private readonly host: SalaHost
  private readonly fecharEntrada: () => void
  private readonly sorte: () => number
  private cancelar: (() => void) | null = null
  private parado = false
  /** O que saiu (para a tela e o teste). */
  resultado: Resultado | null = null

  constructor(host: SalaHost, fecharEntrada: () => void = () => {}, sorte: () => number = Math.random) {
    this.host = host
    this.fecharEntrada = fecharEntrada
    this.sorte = sorte
    if (!host.cfg.sorteio) host.mudarSorteio(sorteioNovo(host.agoraSala()))
    host.ajustar({}, SORTEIO.voltas)
    this.vigiar()
  }

  private get estado() { return this.host.cfg.sorteio! }

  /** A cada `SORTEIO.confere`: acabou o tempo (ou todos votaram / ficaram prontos), passa de fase. */
  private vigiar() {
    if (this.parado || this.host.cfg.iniciou) return
    const s = this.estado, agora = this.host.agoraSala(), acabou = agora >= s.ate
    const humanos = this.host.humanos
    if (s.fase === "espera" && acabou) this.abrirVotacao()
    else if (s.fase === "votacao" && (acabou || humanos.every((j) => s.votos.some((v) => v.id === j.id)))) this.abrirOficina()
    else if (s.fase === "oficina" && (acabou || this.host.todosProntos)) { this.largar(); return }
    this.cancelar = this.host.agenda.depois(SORTEIO.confere, () => this.vigiar())
  }

  /** O dono não quer esperar os 30 s (já tem gente): vai para a votação. */
  comecarJa() { if (this.estado.fase === "espera" && this.host.humanos.length >= 2) this.abrirVotacao() }

  private abrirVotacao() {
    this.fecharEntrada()
    // sozinho: os bots completam a grade (dono: "sem ninguém em 30 s, completa com bots")
    const gente = this.host.humanos.length
    if (gente < 2) this.host.ajustar({ bots: Math.max(0, SORTEIO.carrosComBots - gente) })
    this.host.mudarSorteio({ ...this.estado, fase: "votacao", ate: this.host.agoraSala() + SORTEIO.votacao })
  }

  private abrirOficina() {
    const s = this.estado
    const res = sortear(s.semente, s.votos, this.host.humanos.map((j) => j.id))
    this.resultado = res
    this.host.ajustar({ carro: res.carrosBots[0], classif: res.classif ? SORTEIO.classif : 0 })
    // primeiro os carros e a pista, depois a fase: quem recebe já abre a oficina no carro certo
    this.host.sortear(res.pista, res.carros, res.carrosBots)
    this.host.mudarSorteio({ ...s, fase: "oficina", ate: this.host.agoraSala() + SORTEIO.oficina, classe: res.classe, classif: res.classif })
  }

  private largar() {
    this.parar()
    this.host.iniciar(this.sorte())
  }

  parar() {
    this.parado = true
    this.cancelar?.()
    this.cancelar = null
  }
}
