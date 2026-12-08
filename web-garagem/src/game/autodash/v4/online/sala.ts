// AutoDash V4 — a sala ao vivo em estrela (E2; ADR 0017; 06-online-host.md, seções 4, 5 e 7).
// O host é o centro: repassa os estados (quando chegam, sem depender do quadro do jogo, que
// para com a aba escondida; juntos, no máximo uma mensagem a cada `SALA.juntar` ms por
// convidado, para caber no upload), marca a largada no relógio dele e fecha o resultado. Cada jogador simula o próprio
// carro. O convidado acerta o relógio com o do host (pings; fica a troca de menor ida e volta).
import { ACERTO_PADRAO } from "../acertos"
import { PISTA_ARRANCADA } from "../arrancada"
import { type CarroDef } from "../carro"
import type { VisualCarro } from "../visual"
import { defDe } from "../salvos"
import { carroDaFisica } from "./fantasma-amigo"
import { type Evento, type Jogador, MAX_JOGADORES, type Pacote, VERSAO_PROTOCOLO, escreverPacote, juntarPacotes, lerPacote, lerPacotes } from "./protocolo"
import { REMOTO, Remoto } from "./remoto"
import type { Agenda, Canal } from "./transporte"

/** Quem eu sou na sala (vai no "ola"). */
export interface EuNaSala { nome: string; idFisica: string; carro: string; pintura: number; visual: VisualCarro }
export interface ConfigSala { pista: string; voltas: number; fisica: number }

export const SALA = {
  /** Da ordem de largar até o semáforo começar (ms): dá tempo de todos trocarem de tela. */
  antecedencia: 4000,
  /** Pings para acertar o relógio, e o intervalo entre eles (ms). */
  pings: 8, entrePings: 150,
  /** Depois de acertado, um ping a cada (ms), só para mostrar a latência. */
  pingLento: 2000,
  /** Sem notícia do host por isto (ms): ele saiu. */
  hostSumiu: 6000,
  /** O host manda no máximo uma mensagem de estado a cada isto (ms) para cada convidado. */
  juntar: 30,
}

export type Ordem = { id: number; tempo: number | null }[]

/** Quantos cabem na sala: a arrancada é de dois (uma faixa para cada); a corrida, até 4. */
export const maxJogadores = (pista: string) => pista === PISTA_ARRANCADA.id ? 2 : MAX_JOGADORES
/** A sala é de arrancada (402 m lado a lado, arrancada.ts) e não de voltas. */
export const ehArrancada = (pista: string) => pista === PISTA_ARRANCADA.id

/** A física de um jogador pelo id (o carro do CARCARÁ leva o acerto no id). */
export function defDoJogador(idFisica: string): CarroDef | null {
  const q = carroDaFisica(idFisica)
  return q ? defDe(q.carro, q.acerto) : null
}

/** O que host e convidado têm em comum: quem está, os carros remotos, largada e resultado. */
export abstract class Sessao {
  readonly agenda: Agenda
  eu = 0
  jogadores: Jogador[] = []
  voltas: number
  pista: string
  largada: { em: number; sorte: number } | null = null
  resultado: { ordem: Ordem; final: boolean } | null = null
  readonly remotos = new Map<number, Remoto>()
  /** Nome de cada vaga, mesmo de quem já saiu (o resultado mostra todos que largaram). */
  readonly nomes = new Map<number, string>()
  /** O dono saiu (só no convidado): cada um termina sozinho. */
  hostSaiu = false
  /** Mensagem para mostrar (recusa, saída). */
  aviso: string | null = null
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
  abstract fechar(): void
  abstract get host(): boolean
  /** Ida e volta até o host (ms) de um jogador, quando se sabe. */
  abstract ping(id: number): number | null

  protected mudou() {
    for (const j of this.jogadores) this.nomes.set(j.id, j.nome)
    this.aoMudar?.()
  }

  protected receberPacote(p: Pacote) {
    if (p.id === this.eu) return
    const j = this.jogadores.find((x) => x.id === p.id)
    if (!j) return
    let r = this.remotos.get(p.id)
    if (!r) {
      const def = defDoJogador(j.idFisica) ?? ACERTO_PADRAO.def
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
  /** Quem largou: fica no resultado mesmo se sair depois (sem tempo, se não chegou). */
  private grid: number[] = []

  constructor(agenda: Agenda, eu: EuNaSala, cfg: ConfigSala) {
    super(agenda, cfg)
    this.fisica = cfg.fisica
    this.jogadores = [{ id: 0, ...eu }]
    this.nomes.set(0, eu.nome)
    this.vigiar()
  }

  get host() { return true }
  /** Conexões abertas (inclui quem ainda não mandou o "ola"): para não convidar além da vaga. */
  get conexoes() { return this.convidados.length }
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
      if (e.pista !== this.pista) return this.recusar(c, "A sala está em outra pista.")
      if (!defDoJogador(e.idFisica)) return this.recusar(c, "Carro desconhecido: recarregue a página.")
      if (this.largada) return this.recusar(c, "A corrida já começou.")
      const livre = [1, 2, 3].find((id) => !this.jogadores.some((j) => j.id === id))
      const max = maxJogadores(this.pista)
      if (livre === undefined || this.jogadores.length >= max) return this.recusar(c, max === 2 ? "Sala cheia: a arrancada é de dois." : "Sala cheia (4 jogadores).")
      c.jogador = { id: livre, nome: e.nome, idFisica: e.idFisica, carro: e.carro, pintura: e.pintura, visual: e.visual }
      this.jogadores.push(c.jogador)
      this.anunciarSala()
    } else if (e.t === "ping") {
      c.canal.enviarEvento({ t: "pong", a: e.a, h: this.agoraSala() })
    } else if (e.t === "pong") {
      c.rtt = this.agoraSala() - e.a
    } else if (e.t === "chegada" && c.jogador) {
      this.registrar(c.jogador.id, e.tempo)
    }
  }

  private anunciarSala() {
    for (const c of this.convidados) if (c.jogador) c.canal.enviarEvento({ t: "sala", voce: c.jogador.id, voltas: this.voltas, pista: this.pista, jogadores: this.jogadores })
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
      this.remotos.delete(id)
      for (const o of this.convidados) if (o.jogador) o.canal.enviarEvento({ t: "saiu", id })
      if (!this.largada) this.anunciarSala()
      else this.publicarResultado()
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

  /** Só o host larga: o semáforo começa daqui a `SALA.antecedencia` ms, com a mesma sorte para todos. */
  largar(sorte = Math.random()) {
    if (this.largada) return
    this.largada = { em: this.agoraSala() + SALA.antecedencia, sorte }
    this.grid = this.jogadores.map((j) => j.id)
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
    if (agora - c.enviouEm < SALA.juntar) return
    c.canal.enviarEstado(juntarPacotes([...c.fila.values()]))
    c.fila.clear()
    c.enviouEm = agora
  }

  chegada(tempo: number | null) { this.registrar(0, tempo) }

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
    // fecha quando todos que ainda estão na sala chegaram (quem saiu fica sem tempo)
    const final = this.jogadores.every((j) => this.chegadas.has(j.id))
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
    canal.aoEstado = (b) => { this.vistoHost = this.agenda.agora(); for (const p of lerPacotes(b)) this.receberPacote(p) }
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
      this.eu = e.voce; this.jogadores = e.jogadores; this.voltas = e.voltas; this.pista = e.pista
      this.mudou()
    } else if (e.t === "recusa") {
      this.entrou = true
      this.aviso = e.motivo
      this.fechar()
      this.mudou()
    } else if (e.t === "largada") {
      this.largada = { em: e.em, sorte: e.sorte }
      this.mudou()
    } else if (e.t === "resultado") {
      this.resultado = { ordem: e.ordem, final: e.final }
      this.mudou()
    } else if (e.t === "saiu") {
      this.jogadores = this.jogadores.filter((j) => j.id !== e.id)
      this.remotos.delete(e.id)
      this.mudou()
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

  enviarEstado(p: Pacote) { if (!this.hostSaiu) this.canal.enviarEstado(escreverPacote(p)) }
  chegada(tempo: number | null) { if (!this.hostSaiu) this.canal.enviarEvento({ t: "chegada", tempo }) }

  fechar() {
    for (const d of this.desligar) d()
    this.desligar = []
    this.canal.aoFechar = null
    this.canal.fechar()
  }
}
