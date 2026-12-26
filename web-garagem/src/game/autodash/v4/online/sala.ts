// AutoDash V4 — a sala ao vivo em estrela (E2; ADR 0017; 06-online-host.md, seções 4, 5 e 7).
// O host é o centro: repassa os estados (quando chegam, sem depender do quadro do jogo, que
// para com a aba escondida; juntos, no máximo uma mensagem a cada `SALA.juntar` ms por
// convidado, para caber no upload), marca a largada no relógio dele e fecha o resultado. Cada jogador simula o próprio
// carro. O convidado acerta o relógio com o do host (pings; fica a troca de menor ida e volta).
//
// A sala tem uma espera (dono, 08/12: "quando criasse sala ficasse num lobby padrão… cada um
// escolher a estética e acerto do carro que o dono escolheu… quando todo mundo tiver pronto
// poder iniciar"): o dono escolhe o carro de todos, os bots e a classificação; cada um escolhe
// o acerto e a pintura e marca pronto. Até 12 carros, gente e bots somados. Os bots são
// rivais do computador que o dono simula e repassa como se fossem jogadores.
import { ACERTO_PADRAO } from "../acertos"
import { PISTA_ARRANCADA } from "../arrancada"
import { type CarroDef } from "../carro"
import { CARRO_PADRAO, GARAGEM } from "../carros"
import { RIVAIS, VISUAIS_RIVAIS } from "../rivais"
import { PISTA_RODOVIA } from "../trafego"
import { temposDosRivais } from "../ritmo"
import { VISUAL_PADRAO, type VisualCarro, formaDoCarro } from "../visual"
import type { VisualPiloto } from "../traje"
import { defDe } from "../salvos"
import { carroDaFisica } from "./fantasma-amigo"
import { type JeitoDosRivais } from "../disputa"
import { type Preparacao, preparar } from "../preparacao"
import { limparPrep, orcamentoDo } from "./oficina"
import { CFG_PADRAO, type CfgSala, type ClasseSorteio, type EstadoSorteio, type Evento, type Jogador, MAX_JOGADORES, type Pacote, type PistaDaSala, type PlacarSala, VERSAO_PROTOCOLO, escreverPacote, juntarPacotes, lerPacote, lerPacotes } from "./protocolo"
import { REMOTO, Remoto } from "./remoto"
import { ehTransito } from "./transito-sala"
import type { Agenda, Canal } from "./transporte"

/** Quem eu sou na sala (vai no "ola"). */
export interface EuNaSala { nome: string; idFisica: string; carro: string; pintura: number; visual: VisualCarro; piloto?: VisualPiloto }
/** `rivais`: o jeito dos bots que a sala começa (o do lobby); sem dizer, o padrão. */
export interface ConfigSala { pista: string; voltas: number; fisica: number; rivais?: JeitoDosRivais }
/** O meu carro na espera: o acerto (no idFisica), a estética, a preparação (só no sorteio) e se estou pronto. */
export interface Perfil { idFisica: string; carro: string; visual: VisualCarro; pronto: boolean; prep?: Preparacao }

export const SALA = {
  /** Da ordem de largar até o semáforo começar (ms): dá tempo de todos trocarem de tela. */
  antecedencia: 4000,
  /** Pings para acertar o relógio, e o intervalo entre eles (ms). */
  pings: 8, entrePings: 150,
  /** Depois de acertado, um ping a cada (ms), só para mostrar a latência. */
  pingLento: 2000,
  /** Sem notícia do host por isto (ms): ele saiu. */
  hostSumiu: 6000,
  /** O host manda no máximo uma mensagem de estado a cada isto (ms) para cada convidado; com muita gente, `juntarCheia`. */
  juntar: 30,
  juntarCheia: 50,
  /** Depois do fim da classificação, espera as voltas chegarem (ms) e larga. */
  fechaClassif: 2500,
}

/**
 * A pista de uma sala de sorteio antes de sortear (vai na API e no "ola"): quem entra ainda não
 * sabe a pista; o dono sorteia depois da votação e manda no evento da sala (online/sorteio.ts).
 */
export const PISTA_SORTEIO = "sorteio"
export const ehSorteio = (pista: string) => pista === PISTA_SORTEIO

export type Ordem = { id: number; tempo: number | null }[]

/** A sala é de arrancada (402 m lado a lado, arrancada.ts) e não de voltas. */
export const ehArrancada = (pista: string) => pista === PISTA_ARRANCADA.id
/** A sala é de trânsito: todos soltos na rodovia, no mesmo trânsito, somando pontos (sem bots nem voltas). */
export const ehRodovia = (pista: string) => pista === PISTA_RODOVIA.id
/** Corrida de voltas (as outras duas salas têm as regras delas). */
export const temVoltas = (pista: string) => !ehArrancada(pista) && !ehRodovia(pista)
/**
 * Quantos cabem na sala: a arrancada é de dois (uma faixa para cada); a corrida, até 12; no
 * trânsito, até 8, porque cada convidado recebe também os veículos (o upload é do dono).
 */
export const maxJogadores = (pista: string) => ehArrancada(pista) ? 2 : ehRodovia(pista) ? 8 : MAX_JOGADORES

/** A física de um jogador pelo id (o carro do CARCARÁ leva o acerto no id), com a preparação da oficina do sorteio. */
export function defDoJogador(idFisica: string, prep?: Preparacao | null): CarroDef | null {
  const q = carroDaFisica(idFisica)
  return q ? preparar(defDe(q.carro, q.acerto), prep) : null
}

/** A física de cada jogador, guardada (a preparação refaz o carro inteiro); quem muda o jogador apaga. */
const defs = new WeakMap<Jogador, CarroDef | null>()
export function defDeJogador(j: Jogador): CarroDef | null {
  if (!defs.has(j)) defs.set(j, defDoJogador(j.idFisica, j.prep))
  return defs.get(j) ?? null
}

/** Este carro corre nesta sala? A picape só na arrancada. */
function carroServe(idFisica: string, pista: string): boolean {
  const q = carroDaFisica(idFisica)
  return !!q && (!q.carro.so || ehArrancada(pista))
}

/** O bot k da sala: um rival (nome, número, equipe) no carro dado (o da sala ou o sorteado), na asa de fábrica. */
export function botDaSala(k: number, id: number, carro: string): Jogador {
  const c = GARAGEM.find((x) => x.id === carro) ?? CARRO_PADRAO, q = RIVAIS[k % RIVAIS.length], estilo = VISUAIS_RIVAIS[k % VISUAIS_RIVAIS.length] ?? {}
  const visual: VisualCarro = { ...VISUAL_PADRAO, ...estilo, forma: formaDoCarro(c.id), pintura: q.pintura, numero: q.numero ?? 0 }
  return { id, nome: q.nome, idFisica: defDe(c, c.acertos[0]).id, carro: c.id, pintura: q.pintura, visual, pronto: true, bot: true }
}

/** O que host e convidado têm em comum: quem está, os carros remotos, largada e resultado. */
export abstract class Sessao {
  readonly agenda: Agenda
  eu = 0
  jogadores: Jogador[] = []
  voltas: number
  pista: string
  cfg: CfgSala = { ...CFG_PADRAO }
  /** A classificação (relógio da sala, ms), quando a sala tem uma. */
  classif: { em: number; ate: number } | null = null
  largada: { em: number; sorte: number; grade: number[] } | null = null
  /** Na classificação: marcada e a largada ainda não veio. */
  get emClassificacao() { return !!this.classif && !this.largada }
  resultado: { ordem: Ordem; final: boolean } | null = null
  readonly remotos = new Map<number, Remoto>()
  /** Nome de cada vaga, mesmo de quem já saiu (o resultado mostra todos que largaram). */
  readonly nomes = new Map<number, string>()
  /** O dono saiu (só no convidado): cada um termina sozinho. */
  hostSaiu = false
  /** Mensagem para mostrar (recusa, saída). */
  aviso: string | null = null
  /** Sala de trânsito: o placar de cada um, e quem recebe o trânsito do dono (só no convidado). */
  readonly placares = new Map<number, PlacarSala>()
  aoTransito: ((b: ArrayBuffer) => void) | null = null
  /** A chuva e o safety car que o dono mandou por último (só no convidado), e quando chegou (relógio da sala). */
  pistaRecebida: { pista: PistaDaSala; chegou: number } | null = null
  /** Algo mudou (lista, largada, resultado): a tela redesenha. */
  aoMudar: (() => void) | null = null
  protected desligar: (() => void)[] = []

  constructor(agenda: Agenda, cfg: { pista: string; voltas: number }) {
    this.agenda = agenda
    this.pista = cfg.pista
    this.voltas = cfg.voltas
  }

  abstract agoraSala(): number
  abstract enviarEstado(p: Pacote): void
  /** Terminei a prova em `tempo` s; null: fora (queimou ou desclassificado na arrancada). */
  abstract chegada(tempo: number | null): void
  /** Mudei o carro (acerto, estética) ou marquei pronto, na espera. */
  abstract perfil(p: Perfil): void
  /** A minha melhor volta da classificação (null: nenhuma valeu). */
  abstract enviarVolta(tempo: number | null): void
  /** O meu placar no trânsito. */
  abstract enviarPlacar(p: PlacarSala): void
  /** O meu voto na sala de sorteio. */
  abstract votar(classe: ClasseSorteio, classif: boolean): void
  abstract fechar(): void
  abstract get host(): boolean
  /** Ida e volta até o host (ms) de um jogador, quando se sabe. */
  abstract ping(id: number): number | null

  /** Gente (sem os bots). */
  get humanos() { return this.jogadores.filter((j) => !j.bot) }
  get euJogador() { return this.jogadores.find((j) => j.id === this.eu) ?? null }

  /** A casa de largada de um id: a ordem da grade da largada, ou a ordem da sala antes dela. */
  casa(id: number): number {
    const g = this.largada?.grade ?? ordemDaSala(this.jogadores)
    const k = g.indexOf(id)
    return k < 0 ? g.length : k
  }

  protected mudou() {
    for (const j of this.jogadores) this.nomes.set(j.id, j.nome)
    this.aoMudar?.()
  }

  protected receberPacote(p: Pacote) {
    if (p.id === this.eu) return
    const j = this.jogadores.find((x) => x.id === p.id)
    if (!j) return
    let r = this.remotos.get(p.id)
    const def = defDeJogador(j) ?? ACERTO_PADRAO.def
    if (!r || r.def.id !== def.id) {
      r = new Remoto(def)
      this.remotos.set(p.id, r)
    }
    r.receber(p, this.agenda.agora())
  }

  /** Leva os carros remotos até agora; quem sumiu por 6 s sai da pista. */
  atualizarRemotos(dt: number) {
    const agora = this.agoraSala(), local = this.agenda.agora()
    for (const [id, r] of this.remotos) {
      if (local - r.vistoEm > REMOTO.sumiu) { this.remotos.delete(id); this.mudou(); continue }
      r.atualizar(agora, dt)
    }
  }
}

/** A grade sem classificação: a gente na ordem em que entrou, os bots atrás. */
export const ordemDaSala = (js: readonly Jogador[]) => [...js.filter((j) => !j.bot), ...js.filter((j) => j.bot)].map((j) => j.id)

/**
 * A grade pela classificação: o mais rápido na pole; quem não marcou volta vai atrás (a gente
 * antes dos bots). Os bots, que não andam na classificação, ganham tempos do nível deles
 * contra a melhor volta da gente (ritmo.ts), como os rivais da corrida.
 */
export function gradeDaClassif(js: readonly Jogador[], voltas: ReadonlyMap<number, number | null>, cfg: CfgSala): number[] {
  const gente = js.filter((j) => !j.bot), bots = js.filter((j) => j.bot)
  const tempos = gente.map((j) => voltas.get(j.id) ?? null).filter((t): t is number => t !== null)
  const ref = tempos.length ? Math.min(...tempos) : null
  const dosBots = ref === null ? bots.map(() => null) : temposDosRivais(cfg.nivel, ref, bots.length)
  const lista = [
    ...gente.map((j, k) => ({ id: j.id, t: voltas.get(j.id) ?? null, ordem: k })),
    ...bots.map((j, k) => ({ id: j.id, t: dosBots[k], ordem: gente.length + k })),
  ]
  return lista.sort((a, b) => (a.t ?? Infinity) - (b.t ?? Infinity) || a.ordem - b.ordem).map((x) => x.id)
}

// ── host ──────────────────────────────────────────────────────────────────────

interface Convidado {
  canal: Canal; jogador: Jogador | null; vistoEm: number; rtt: number | null
  /** Estados esperando a próxima mensagem para este convidado (o mais novo de cada jogador). */
  fila: Map<number, ArrayBuffer>; enviouEm: number
}

export class SalaHost extends Sessao {
  readonly fisica: number
  private convidados: Convidado[] = []
  private chegadas = new Map<number, number | null>()
  /** As melhores voltas da classificação, por id. */
  readonly voltasClassif = new Map<number, number | null>()
  /** Quem largou: fica no resultado mesmo se sair depois (sem tempo, se não chegou). */
  private grid: number[] = []

  constructor(agenda: Agenda, eu: EuNaSala, cfg: ConfigSala) {
    super(agenda, cfg)
    this.fisica = cfg.fisica
    this.cfg = { ...CFG_PADRAO, carro: eu.carro, rivais: cfg.rivais ?? CFG_PADRAO.rivais }
    this.jogadores = [{ id: 0, ...eu, pronto: !ehSorteio(cfg.pista), bot: false }]
    this.nomes.set(0, eu.nome)
    this.vigiar()
  }

  get host() { return true }
  /** Conexões abertas (inclui quem ainda não mandou o "ola"): para não convidar além da vaga. */
  get conexoes() { return this.convidados.length }
  /** Cabe mais alguém (gente tem prioridade sobre os bots, que saem para dar lugar). */
  get cabeMais() { return 1 + this.conexoes < maxJogadores(this.pista) && !this.cfg.iniciou }
  agoraSala() { return this.agenda.agora() }
  ping(id: number) { return id === 0 ? 0 : this.convidados.find((c) => c.jogador?.id === id)?.rtt ?? null }

  /** Bytes que o host mandou (dados), somando os canais: para medir o upload. */
  get bytesEnviados() { return this.convidados.reduce((n, c) => n + c.canal.bytes, 0) + this.saidos }
  get pacotesEnviados() { return this.convidados.reduce((n, c) => n + c.canal.pacotes, 0) + this.saidosPacotes }
  private saidos = 0
  private saidosPacotes = 0

  /** Uma conexão nova: espera o "ola" e decide se entra. */
  adicionar(canal: Canal) {
    const c: Convidado = { canal, jogador: null, vistoEm: this.agenda.agora(), rtt: null, fila: new Map(), enviouEm: -Infinity }
    this.convidados.push(c)
    canal.aoEvento = (e) => this.evento(c, e)
    canal.aoEstado = (b) => {
      const p = lerPacote(b)
      if (!p || !c.jogador || p.id !== c.jogador.id) return // sem nome trocado
      c.vistoEm = this.agenda.agora()
      for (const o of this.convidados) if (o !== c && o.jogador) this.repassar(o, p.id, b)
      this.receberPacote(p)
    }
    canal.aoFechar = () => this.tirar(c)
  }

  private recusar(c: Convidado, motivo: string) {
    c.canal.enviarEvento({ t: "recusa", motivo })
    this.agenda.depois(500, () => c.canal.fechar())
  }

  private evento(c: Convidado, e: Evento) {
    c.vistoEm = this.agenda.agora()
    if (e.t === "ola") {
      if (c.jogador) return
      if (e.v !== VERSAO_PROTOCOLO || e.fisica !== this.fisica) return this.recusar(c, "Vocês estão em versões diferentes do jogo: os dois precisam recarregar a página.")
      if (this.cfg.sorteio && this.cfg.sorteio.fase !== "espera") return this.recusar(c, "O sorteio desta sala já começou: procure outra.")
      if (e.pista !== this.pista) return this.recusar(c, "A sala está em outra pista.")
      if (!carroServe(e.idFisica, this.pista)) return this.recusar(c, "Carro desconhecido: recarregue a página.")
      if (this.largada || this.cfg.iniciou) return this.recusar(c, "A corrida já começou.")
      const max = maxJogadores(this.pista), humanos = this.humanos
      const livre = Array.from({ length: max - 1 }, (_, k) => k + 1).find((id) => !humanos.some((j) => j.id === id))
      if (livre === undefined || humanos.length >= max) return this.recusar(c, max === 2 ? "Sala cheia: a arrancada é de dois." : `Sala cheia (${max} jogadores).`)
      c.jogador = { id: livre, nome: e.nome, idFisica: e.idFisica, carro: e.carro, pintura: e.pintura, visual: e.visual, pronto: false, bot: false, ...(e.piloto ? { piloto: e.piloto } : {}) }
      this.jogadores = [...humanos, c.jogador]
      this.montarBots()
      this.anunciarSala()
    } else if (e.t === "perfil" && c.jogador) {
      if (this.cfg.iniciou || !carroServe(e.idFisica, this.pista)) return
      if (!this.aplicarPerfil(c.jogador, e)) return
      this.anunciarSala()
    } else if (e.t === "voto" && c.jogador) {
      this.registrarVoto(c.jogador.id, e.classe, e.classif)
    } else if (e.t === "ping") {
      c.canal.enviarEvento({ t: "pong", a: e.a, h: this.agoraSala() })
    } else if (e.t === "pong") {
      c.rtt = this.agoraSala() - e.a
    } else if (e.t === "chegada" && c.jogador) {
      this.registrar(c.jogador.id, e.tempo)
    } else if (e.t === "volta" && c.jogador && this.emClassificacao) {
      this.voltasClassif.set(c.jogador.id, e.tempo)
    } else if (e.t === "placar" && c.jogador) {
      this.placares.set(c.jogador.id, { pontos: e.pontos, melhor: e.melhor, combo: e.combo })
    }
  }

  /** O carro de cada bot na sala de sorteio (vazio: todos no carro da sala). */
  private carrosBots: readonly string[] = []

  /** Os bots: até `cfg.bots`, no que sobra das vagas (ids de cima para baixo), no carro da sala ou no sorteado. */
  private montarBots() {
    const max = maxJogadores(this.pista), humanos = this.humanos
    const n = !temVoltas(this.pista) ? 0 : Math.max(0, Math.min(this.cfg.bots, max - humanos.length))
    const livres = Array.from({ length: max }, (_, k) => max - 1 - k).filter((id) => !humanos.some((j) => j.id === id))
    this.jogadores = [...humanos, ...livres.slice(0, n).map((id, k) => botDaSala(k, id, this.carrosBots[k] ?? this.cfg.carro))]
  }

  /** O dono muda a sala na espera: carro de todos, voltas, bots, nível, classificação. */
  ajustar(c: Partial<Omit<CfgSala, "iniciou">>, voltas?: number) {
    if (this.cfg.iniciou) return
    const trocouCarro = c.carro !== undefined && c.carro !== this.cfg.carro
    this.cfg = { ...this.cfg, ...c }
    // 0: voltas livres (a prova não acaba; cada um sai quando quiser)
    if (voltas !== undefined) this.voltas = voltas === 0 ? 0 : Math.max(1, Math.min(9, Math.round(voltas)))
    // outro carro: cada um escolhe de novo o acerto e a estética dele
    if (trocouCarro) for (const j of this.humanos) if (j.id !== 0) j.pronto = false
    this.montarBots()
    this.anunciarSala()
  }

  /** Todos (a gente; o dono larga por todos, menos no sorteio, onde ele também marca) prontos para começar. */
  get todosProntos() { return this.humanos.every((j) => (j.id === 0 && !this.cfg.sorteio) || j.pronto) }

  perfil(p: Perfil) {
    const eu = this.jogadores[0]
    if (this.cfg.iniciou) return
    if (!this.aplicarPerfil(eu, { ...p, pronto: this.cfg.sorteio ? p.pronto : true })) return
    this.anunciarSala()
  }

  /**
   * O perfil de um jogador. No sorteio: só na oficina, só no carro que saiu para ele e com a
   * preparação dentro do orçamento (oficina.ts); fora do sorteio, sem preparação (o carro original).
   */
  private aplicarPerfil(j: Jogador, p: Perfil): boolean {
    const s = this.cfg.sorteio
    if (s && (s.fase !== "oficina" || p.carro !== j.carro)) return false
    const carro = GARAGEM.find((c) => c.id === p.carro)
    const prep = s && carro ? limparPrep(carro, p.prep, orcamentoDo(carro, s.orcamento)) : undefined
    Object.assign(j, { idFisica: p.idFisica, carro: p.carro, visual: p.visual, pintura: p.visual.pintura, pronto: p.pronto, prep })
    if (!prep) delete j.prep
    defs.delete(j)
    return true
  }

  /** O voto de um jogador (só na votação; votar de novo troca o voto). */
  private registrarVoto(id: number, classe: ClasseSorteio, classif: boolean) {
    const s = this.cfg.sorteio
    if (!s || s.fase !== "votacao" || this.cfg.iniciou) return
    this.cfg = { ...this.cfg, sorteio: { ...s, votos: [...s.votos.filter((v) => v.id !== id), { id, classe, classif }] } }
    this.anunciarSala()
  }
  votar(classe: ClasseSorteio, classif: boolean) { this.registrarVoto(0, classe, classif) }

  /** O estado do sorteio (online/sorteio.ts conduz). */
  mudarSorteio(s: EstadoSorteio) { if (!this.cfg.iniciou) { this.cfg = { ...this.cfg, sorteio: s }; this.anunciarSala() } }

  /**
   * Depois do sorteio: a pista e o carro de cada um (no acerto de fábrica, sem preparação e sem
   * pronto). A estética de cada um segue, na forma do carro novo, até ele mandar a dele.
   */
  sortear(pista: string, carros: ReadonlyMap<number, string>, carrosBots: readonly string[] = []) {
    if (this.cfg.iniciou) return
    this.pista = pista
    this.carrosBots = carrosBots
    for (const j of this.humanos) {
      const c = GARAGEM.find((x) => x.id === carros.get(j.id))
      if (!c) continue
      Object.assign(j, { carro: c.id, idFisica: defDe(c, c.acertos[0]).id, visual: { ...j.visual, forma: formaDoCarro(c.id) }, pronto: false })
      delete j.prep
      defs.delete(j)
    }
    this.montarBots()
    this.anunciarSala()
  }

  enviarVolta(tempo: number | null) { if (this.emClassificacao) this.voltasClassif.set(0, tempo) }

  private anunciarSala() {
    for (const c of this.convidados) if (c.jogador) c.canal.enviarEvento({ t: "sala", voce: c.jogador.id, voltas: this.voltas, pista: this.pista, jogadores: this.jogadores, cfg: this.cfg })
    this.mudou()
  }

  private tirar(c: Convidado) {
    const i = this.convidados.indexOf(c)
    if (i < 0) return
    this.saidos += c.canal.bytes; this.saidosPacotes += c.canal.pacotes
    this.convidados.splice(i, 1)
    if (c.jogador) {
      const id = c.jogador.id
      this.jogadores = this.jogadores.filter((j) => j.id !== id)
      this.remotos.delete(id); this.placares.delete(id)
      for (const o of this.convidados) if (o.jogador) o.canal.enviarEvento({ t: "saiu", id })
      if (!this.cfg.iniciou) { this.montarBots(); this.anunciarSala() } else this.publicarResultado()
    }
    this.mudou()
  }

  /** Convidado mudo por 6 s sai (a prova segue); também mede a latência de cada um. */
  private vigiar() {
    const volta = () => {
      const agora = this.agenda.agora()
      for (const c of [...this.convidados]) {
        if (agora - c.vistoEm > REMOTO.sumiu) { c.canal.fechar(); this.tirar(c) }
        else c.canal.enviarEvento({ t: "ping", a: this.agoraSala() })
      }
      this.desligar.push(this.agenda.depois(1000, volta))
    }
    this.desligar.push(this.agenda.depois(1000, volta))
  }

  /**
   * O dono começa: todos saem da espera para a pista. Com classificação, ela vai de daqui a
   * `antecedencia` até `classif` minutos depois; no fim (mais `fechaClassif`, para as voltas
   * chegarem) a grade sai pelos tempos e larga. Sem ela, larga já na ordem da sala.
   */
  iniciar(sorte = Math.random()) {
    if (this.cfg.iniciou) return
    this.cfg = { ...this.cfg, iniciou: true }
    this.anunciarSala()
    if (this.cfg.classif > 0 && temVoltas(this.pista)) {
      const em = this.agoraSala() + SALA.antecedencia
      this.classif = { em, ate: em + this.cfg.classif * 60_000 }
      for (const c of this.convidados) if (c.jogador) c.canal.enviarEvento({ t: "classif", ...this.classif })
      this.mudou()
      this.desligar.push(this.agenda.depois(this.classif.ate - this.agoraSala() + SALA.fechaClassif, () => this.largar(sorte, gradeDaClassif(this.jogadores, this.voltasClassif, this.cfg))))
    } else this.largar(sorte)
  }

  /** Só o host larga: o semáforo começa daqui a `SALA.antecedencia` ms, com a mesma sorte para todos. */
  largar(sorte = Math.random(), grade = ordemDaSala(this.jogadores)) {
    if (this.largada) return
    if (!this.cfg.iniciou) this.cfg = { ...this.cfg, iniciou: true }
    this.largada = { em: this.agoraSala() + SALA.antecedencia, sorte, grade }
    this.grid = [...grade]
    for (const c of this.convidados) if (c.jogador) c.canal.enviarEvento({ t: "largada", ...this.largada })
    this.mudou()
  }

  enviarEstado(p: Pacote) {
    const b = escreverPacote(p)
    for (const c of this.convidados) if (c.jogador) this.repassar(c, p.id, b)
  }

  /** Põe o estado na fila do convidado e manda a fila se já passou `SALA.juntar` ms da última. */
  private repassar(c: Convidado, id: number, b: ArrayBuffer) {
    c.fila.set(id, b)
    const agora = this.agenda.agora()
    if (agora - c.enviouEm < (this.jogadores.length > 4 ? SALA.juntarCheia : SALA.juntar)) return
    c.canal.enviarEstado(juntarPacotes([...c.fila.values()]))
    c.fila.clear()
    c.enviouEm = agora
  }

  /** A chuva e o safety car, que só o dono decide, para todos os convidados. */
  enviarPista(p: PistaDaSala) { for (const c of this.convidados) if (c.jogador) c.canal.enviarEvento({ t: "pista", ...p }) }

  /** O trânsito, que o dono simula, para todos os convidados (transito-sala.ts). */
  enviarTransito(b: ArrayBuffer) { for (const c of this.convidados) if (c.jogador) c.canal.enviarEstado(b) }

  /** O meu placar; de volta, o de todos para cada convidado. */
  enviarPlacar(p: PlacarSala) {
    this.placares.set(0, p)
    const lista = this.humanos.flatMap((j) => { const q = this.placares.get(j.id); return q ? [{ id: j.id, ...q }] : [] })
    for (const c of this.convidados) if (c.jogador) c.canal.enviarEvento({ t: "placares", lista })
  }

  chegada(tempo: number | null) { this.registrar(0, tempo) }
  /** Um bot (que o dono simula) cruzou a chegada. */
  chegadaBot(id: number, tempo: number | null) { if (this.jogadores.some((j) => j.id === id && j.bot)) this.registrar(id, tempo) }

  private registrar(id: number, tempo: number | null) {
    if (this.chegadas.has(id) || !this.grid.includes(id)) return
    this.chegadas.set(id, tempo)
    this.publicarResultado()
  }

  private publicarResultado() {
    if (!this.largada) return
    const ordem: Ordem = this.grid
      .map((id) => ({ id, tempo: this.chegadas.get(id) ?? null }))
      .sort((a, b) => (a.tempo ?? Infinity) - (b.tempo ?? Infinity) || a.id - b.id)
    // fecha quando toda a gente que ainda está na sala chegou (quem saiu fica sem tempo; bot
    // que não chegou até lá fica sem tempo)
    const final = this.humanos.every((j) => this.chegadas.has(j.id))
    this.resultado = { ordem, final }
    for (const c of this.convidados) if (c.jogador) c.canal.enviarEvento({ t: "resultado", ordem, final })
    this.mudou()
  }

  fechar() {
    for (const d of this.desligar) d()
    this.desligar = []
    for (const c of [...this.convidados]) { c.canal.enviarEvento({ t: "fim" }); c.canal.aoFechar = null; c.canal.fechar() }
    this.convidados = []
  }
}

// ── convidado ─────────────────────────────────────────────────────────────────

export class SalaConvidado extends Sessao {
  private canal: Canal
  private desvio = 0
  private melhorIdaVolta = Infinity
  private rtt: number | null = null
  private pingsFeitos = 0
  private vistoHost: number
  private readonly ola: Evento
  /** O host já respondeu ao "ola" (com a sala ou com recusa). */
  private entrou = false
  /** O relógio já foi acertado com pelo menos `SALA.pings / 2` trocas. */
  get sincronizado() { return this.pingsFeitos >= SALA.pings / 2 }

  constructor(agenda: Agenda, canal: Canal, eu: EuNaSala, cfg: ConfigSala) {
    super(agenda, { pista: cfg.pista, voltas: 1 })
    this.canal = canal
    this.vistoHost = agenda.agora()
    canal.aoEvento = (e) => this.evento(e)
    canal.aoEstado = (b) => { this.vistoHost = this.agenda.agora(); if (ehTransito(b)) { this.aoTransito?.(b); return } for (const p of lerPacotes(b)) this.receberPacote(p) }
    canal.aoFechar = () => this.perdeuHost()
    this.ola = { t: "ola", v: VERSAO_PROTOCOLO, fisica: cfg.fisica, pista: cfg.pista, ...eu }
    canal.enviarEvento(this.ola)
    this.pingar()
    const vigia = () => {
      if (this.agenda.agora() - this.vistoHost > SALA.hostSumiu) { this.perdeuHost(); return }
      // o primeiro "ola" pode chegar antes de o host ligar o canal: repete até ele responder
      if (!this.entrou) this.canal.enviarEvento(this.ola)
      this.desligar.push(this.agenda.depois(1000, vigia))
    }
    this.desligar.push(this.agenda.depois(1000, vigia))
  }

  get host() { return false }
  agoraSala() { return this.agenda.agora() + this.desvio }
  ping(id: number) { return id === this.eu ? this.rtt : id === 0 ? 0 : null }

  private pingar() {
    if (this.hostSaiu) return
    this.canal.enviarEvento({ t: "ping", a: this.agenda.agora() })
    this.desligar.push(this.agenda.depois(this.pingsFeitos < SALA.pings ? SALA.entrePings : SALA.pingLento, () => this.pingar()))
  }

  private evento(e: Evento) {
    this.vistoHost = this.agenda.agora()
    if (e.t === "pong") {
      const agora = this.agenda.agora(), idaVolta = agora - e.a
      this.rtt = idaVolta
      this.pingsFeitos++
      // fica a troca mais rápida: nela o meio do caminho é o melhor palpite
      if (idaVolta < this.melhorIdaVolta) { this.melhorIdaVolta = idaVolta; this.desvio = e.h + idaVolta / 2 - agora }
      this.mudou()
    } else if (e.t === "ping") {
      this.canal.enviarEvento({ t: "pong", a: e.a, h: 0 })
    } else if (e.t === "sala") {
      this.entrou = true
      this.eu = e.voce; this.jogadores = e.jogadores; this.voltas = e.voltas; this.pista = e.pista; this.cfg = e.cfg
      this.mudou()
    } else if (e.t === "recusa") {
      this.entrou = true
      this.aviso = e.motivo
      this.fechar()
      this.mudou()
    } else if (e.t === "classif") {
      this.classif = { em: e.em, ate: e.ate }
      this.mudou()
    } else if (e.t === "largada") {
      this.largada = { em: e.em, sorte: e.sorte, grade: e.grade }
      this.mudou()
    } else if (e.t === "resultado") {
      this.resultado = { ordem: e.ordem, final: e.final }
      this.mudou()
    } else if (e.t === "saiu") {
      this.jogadores = this.jogadores.filter((j) => j.id !== e.id)
      this.remotos.delete(e.id); this.placares.delete(e.id)
      this.mudou()
    } else if (e.t === "placares") {
      for (const { id, ...p } of e.lista) if (id !== this.eu) this.placares.set(id, p)
    } else if (e.t === "pista") {
      // o canal é em ordem, mas um mais velho que o guardado não vale
      const p = { em: e.em, chuva: e.chuva, sc: e.sc }
      if (!this.pistaRecebida || p.em >= this.pistaRecebida.pista.em) this.pistaRecebida = { pista: p, chegou: this.agoraSala() }
    } else if (e.t === "fim") {
      this.perdeuHost()
    }
  }

  private perdeuHost() {
    if (this.hostSaiu) return
    this.hostSaiu = true
    if (!this.aviso) this.aviso = "O dono da sala saiu."
    for (const d of this.desligar) d()
    this.desligar = []
    this.canal.aoFechar = null
    this.canal.fechar()
    // sem o centro da estrela, os outros carros param de chegar
    this.remotos.clear()
    this.jogadores = this.jogadores.filter((j) => j.id === this.eu)
    this.mudou()
  }

  perfil(p: Perfil) {
    if (this.hostSaiu || this.cfg.iniciou) return
    // já mostra aqui; a sala confirma
    const eu = this.euJogador
    if (eu) { Object.assign(eu, { idFisica: p.idFisica, carro: p.carro, visual: p.visual, pintura: p.visual.pintura, pronto: p.pronto, prep: p.prep }); if (!p.prep) delete eu.prep; defs.delete(eu) }
    this.canal.enviarEvento({ t: "perfil", ...p })
    this.mudou()
  }
  enviarVolta(tempo: number | null) { if (!this.hostSaiu) this.canal.enviarEvento({ t: "volta", tempo }) }
  enviarPlacar(p: PlacarSala) { this.placares.set(this.eu, p); if (!this.hostSaiu) this.canal.enviarEvento({ t: "placar", ...p }) }
  votar(classe: ClasseSorteio, classif: boolean) { if (!this.hostSaiu) this.canal.enviarEvento({ t: "voto", classe, classif }) }
  enviarEstado(p: Pacote) { if (!this.hostSaiu) this.canal.enviarEstado(escreverPacote(p)) }
  chegada(tempo: number | null) { if (!this.hostSaiu) this.canal.enviarEvento({ t: "chegada", tempo }) }

  fechar() {
    for (const d of this.desligar) d()
    this.desligar = []
    this.canal.aoFechar = null
    this.canal.fechar()
  }
}
