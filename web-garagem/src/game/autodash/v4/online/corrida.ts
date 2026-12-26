// AutoDash V4 — a corrida ao vivo dentro do jogo (E2). A ponte entre a sala (sala.ts) e o laço
// do jogo, sem Three.js, para rodar igual no teste: segura o carro até a largada da sala,
// conta as voltas, mede a chegada no relógio da sala (aba que engasga não ganha tempo), manda
// o estado a 30 Hz e entrega os carros remotos para o desenho.
import { ACERTO_PADRAO } from "../acertos"
import { type Carro, type Comando, novoCarro } from "../carro"
import { ativo, destruido, totalAtivo } from "../dano"
import { formatar } from "../hud"
import { novaLargada } from "../largada"
import type { Mundo } from "../mundo"
import { PASSO, type Pista, type Projecao, projetar } from "../pista"
import { COMPOSTOS } from "../pneus"
import { casaDaGrade } from "../rivais"
import { difS } from "../disputa"
import type { PilotoNaPista } from "../espectador"
import { type Sinais, sinaisDosBits } from "../sinais"
import { TRANSITO, type Transito } from "../trafego"
import type { EstadoCarro, Pacote, PistaDaSala, PlacarSala } from "./protocolo"
import { SalaHost, type Sessao, ehArrancada, ehRodovia } from "./sala"
import { TRANSITO_SALA, TransitoRecebido, escreverTransito } from "./transito-sala"

export const CORRIDA = { hz: 30 }
/** Sala de trânsito: a fila da saída (m do primeiro e entre um e outro) e o ms entre dois placares. */
const FILA = { primeiro: 130, entre: 14, placar: 500 }
const pontos = (n: number) => Math.round(n).toLocaleString("pt-BR")
/** ms sem estado de alguém da sala para o painel avisar "sem sinal". */
const SEM_SINAL = 1500

/**
 * A grade da sala: a mesma da corrida contra os rivais (rivais.ts casaDaGrade), casas
 * alternadas da pole para trás. Era de quatro lado a lado; com até 12 carros (gente e bots)
 * e classificação, a ordem passou a valer. O ponto é o da pista (não o prolongamento da
 * reta): em pista cuja linha sai de uma curva, o prolongamento cairia fora do eixo.
 */
export function posicaoNoGrid(p: Pista, casa: number) {
  // na rodovia não há grade pintada: a fila sai nas duas faixas da direita, com o trânsito à frente
  const g = ehRodovia(p.def.id) ? { s: FILA.primeiro - casa * FILA.entre, lado: TRANSITO.faixas[casa % 2] } : casaDaGrade(casa)
  const i = ((Math.round(g.s / PASSO) % p.n) + p.n) % p.n
  const r = p.rumo[i]
  return { x: p.x[i] - Math.sin(r) * g.lado, y: p.y[i] + Math.cos(r) * g.lado, psi: r, i }
}

/** Põe o carro parado na casa da grade. */
export function irParaGrid(w: Mundo, casa: number) {
  const g = posicaoNoGrid(w.pista, casa), c = w.carro
  c.x = g.x; c.y = g.y; c.psi = g.psi
  c.vx = 0; c.vy = 0; c.r = 0; c.delta = 0
  w.proj = projetar(w.pista, c.x, c.y)
  // a volta que estava aberta (na classificação) não fecha com o teleporte: a próxima abre na linha
  w.voltaIni = null; w.invalida = false
}

/** O dano e o pneu do carro para os outros verem (undefined sem nenhum dos dois). */
export function estadoDoCarro(c: Carro): EstadoCarro | undefined {
  const d = c.dano
  if (!d && !c.pneu) return undefined
  return {
    zonas: d ? [ativo(d, "frente"), ativo(d, "traseira"), ativo(d, "esquerda"), ativo(d, "direita")] : [0, 0, 0, 0],
    rodas: d?.rodas ?? [0, 0, 0, 0], furos: d?.furos ?? [false, false, false, false], destruido: !!d && destruido(d),
    composto: c.pneu?.composto ?? null, desgaste: c.pneu?.desgaste ?? 0,
  }
}

/** " · M 45% · dano 30%": o pneu (letra do composto e o que resta) e o dano, na lista da sala. */
export function resumoDoCarro(c: Carro | undefined): string {
  if (!c) return ""
  const pneu = c.pneu ? ` · ${COMPOSTOS[c.pneu.composto].letra} ${Math.round(100 * (1 - c.pneu.desgaste))}%` : ""
  const dano = c.dano ? (destruido(c.dano) ? " · quebrou" : totalAtivo(c.dano) >= 0.05 ? ` · dano ${Math.round(100 * totalAtivo(c.dano))}%` : "") : ""
  return pneu + dano
}

export class CorridaOnline {
  readonly sessao: Sessao
  readonly pista: Pista
  /** Já começou o semáforo aqui (relógio da sala em que começou). */
  largouEm: number | null = null
  /** Luzes apagadas, no relógio da sala (igual para todos: vem da sorte do host). */
  apagaEm: number | null = null
  linhas = 0
  voltasFeitas = 0
  /** Tempo da prova (s, relógio da sala), quando terminei. */
  meuTempo: number | null = null
  /** Fora da prova sem tempo (queimou ou foi desclassificado na arrancada). */
  fora = false
  /** s de penalidade (ultrapassagem sob o safety car), somados ao tempo da prova na chegada. */
  penalidade = 0
  /** Quando o dono manda a pista de novo (relógio da sala), e a última que o convidado já aplicou. */
  private proxPista = 0
  private pistaAplicada = -Infinity
  /** Sala de arrancada: a prova é a do jogo (arrancada.ts), não as voltas daqui. */
  readonly arrancada: boolean
  /** Sala de trânsito (a rodovia): sem voltas nem chegada; o placar de cada um vale. */
  readonly rodovia: boolean
  /** O trânsito que o dono manda (só no convidado; nasce em `receberTransito`). */
  recebido: TransitoRecebido | null = null
  /** Os veículos que buzinaram desde o último pacote (só no dono). */
  readonly buzinas = new Set<number>()
  /** O meu placar, que o jogo atualiza. */
  placar: PlacarSala | null = null
  private proxPlacar = 0
  /** Quando notei que o dono saiu (relógio local). */
  private saiuEm: number | null = null
  private proxTransito = 0
  private seqTransito = 0
  private simChegada: number | null = null
  private ultimaIni: number | null = null
  private seq = 0
  private proxEnvio = 0
  private dicas = new Map<number, number>()
  private cmd: Comando | null = null
  /** Os sinais do meu carro em bits (sinais.ts), que o jogo atualiza a cada quadro. */
  sinais = 0
  /** Muda quando alguém entra ou sai (o jogo monta os carros de novo). */
  versao = 0
  private quantos = -1
  /** Classificação: correndo agora, a minha melhor volta e se já mandei a volta à sala. */
  classificando = false
  melhorClassif: number | null = null
  private mandouVolta = false
  private iniVolta: number | null = null
  /**
   * Os bots (só no dono, que os simula): o carro, a projeção, o pé no gás e as voltas de cada
   * um, pelo id da sala. O jogo atualiza; aqui eles viram pacotes e chegadas.
   */
  readonly bots = new Map<number, { carro: Carro; proj: Projecao; gas: number; linhas: number; sAnt: number; chegou: boolean }>()

  constructor(sessao: Sessao, pista: Pista) {
    this.sessao = sessao
    this.pista = pista
    this.arrancada = ehArrancada(pista.def.id)
    this.rodovia = ehRodovia(pista.def.id)
  }

  /** A minha preparação da oficina do sorteio (o jogo monta o carro com ela); fora do sorteio, null. */
  get prep() { return this.sessao.euJogador?.prep ?? null }

  /** Já terminei (com tempo ou fora): o carro sai das mãos do jogador. */
  get terminou() { return this.meuTempo !== null || this.fora }

  /** Arrancada: o jogo mede a prova e avisa aqui (reação + ET + punição, ou null se ficou fora). */
  chegarArrancada(tempo: number | null) {
    if (this.terminou) return
    if (tempo === null) this.fora = true
    else this.meuTempo = tempo
    this.sessao.chegada(tempo)
  }

  /** O dono simula o trânsito; o convidado recebe. Se o dono saiu, o convidado simula o que tinha. */
  get recebeTransito() { return this.recebido !== null && !this.sessao.hostSaiu }

  /**
   * Só no dono: manda a chuva e o safety car a todos, 4 vezes por segundo (10 com o safety car na
   * pista, que anda: o convidado o adianta pelo atraso). O canal de eventos é confiável e em ordem.
   */
  mandarPista(chuva: PistaDaSala["chuva"], sc: PistaDaSala["sc"]) {
    const s = this.sessao
    if (!(s instanceof SalaHost)) return
    const agora = s.agoraSala()
    if (agora < this.proxPista) return
    this.proxPista = agora + (sc && sc.fase !== "fora" ? 100 : 250)
    s.enviarPista({ em: agora, chuva, sc })
  }

  /**
   * Só no convidado: a pista que o dono mandou e ainda não foi aplicada (uma vez cada), com o
   * atraso (s) desde que ele mandou; null sem nada novo, ou depois que o dono saiu.
   */
  pistaNova(): { pista: PistaDaSala; atraso: number } | null {
    const s = this.sessao, r = s.pistaRecebida
    if (s.host || s.hostSaiu || !r || r.pista.em <= this.pistaAplicada) return null
    this.pistaAplicada = r.pista.em
    return { pista: r.pista, atraso: Math.max(0, Math.min(1, (s.agoraSala() - r.pista.em) / 1000)) }
  }

  /**
   * Os outros que correm, para a chuva, o safety car e a fila: m desde a largada pelas linhas
   * cruzadas (a sala conta igual em todo lugar; a grade fica 40 m antes da linha, com 0 linhas).
   * No convidado vêm também os bots (eles chegam como jogadores).
   */
  outrosNaProva(): { id: number; nome: string; carro: Carro; s: number; m: number; v: number; terminou: boolean; destruido: boolean }[] {
    const L = this.pista.comprimento, lista = []
    for (const j of this.outros()) {
      const r = this.sessao.remotos.get(j.id), u = r?.ultimo
      if (!r || !u) continue
      lista.push({ id: j.id, nome: j.nome, carro: r.carro, s: u.s, m: (u.volta - 1) * L + u.s, v: Math.hypot(r.carro.vx, r.carro.vy), terminou: u.terminou, destruido: !!u.estado?.destruido })
    }
    return lista
  }

  /** O convidado liga o trânsito do jogo ao que chega da sala. */
  receberTransito(tr: Transito) {
    const r = this.recebido = new TransitoRecebido(tr, this.pista)
    this.sessao.aoTransito = (b) => r.receber(b)
  }

  /** A cada quadro: o dono manda os veículos (a `TRANSITO_SALA.hz`), o convidado acerta os dele, e cada um manda o placar. */
  quadroTransito(tr: Transito, andando: boolean) {
    const s = this.sessao, agora = s.agoraSala()
    if (this.recebeTransito) { this.recebido!.quadro(agora); if (!andando) this.recebido!.passo(0, agora) }
    else if (s instanceof SalaHost && agora >= this.proxTransito) {
      this.proxTransito = agora + 1000 / TRANSITO_SALA.hz - 4
      s.enviarTransito(escreverTransito(tr, this.seqTransito++, agora, andando, this.buzinas))
      this.buzinas.clear()
    }
    if (this.placar && agora >= this.proxPlacar) { this.proxPlacar = agora + FILA.placar; s.enviarPlacar(this.placar) }
  }

  /** O amigo mais perto na pista (para o R da sala de trânsito), ou null sem ninguém. */
  amigoMaisPerto(sEu: number): { nome: string; carro: Carro; proj: Projecao } | null {
    let m: { nome: string; carro: Carro; proj: Projecao } | null = null, d = Infinity
    for (const c of this.remotosComoCorredores()) {
      const x = Math.abs(difS(c.proj.s - sEu, this.pista.comprimento))
      if (x < d) { d = x; m = c }
    }
    return m
  }

  /** Antes do semáforo da sala começar, o carro fica preso no grid (menos na classificação). */
  get preso() { return this.largouEm === null && !this.classificando }

  /** A vaga do carro agora: muda quando sai a grade da largada (o jogo põe o carro nela de novo). */
  get vaga() { return this.sessao.casa(this.sessao.eu) + (this.sessao.largada ? 100 : 0) }

  /** A cada passo de física, depois de `passoMundo`: voltas e chegada. */
  passo(w: Mundo, cmd: Comando) {
    this.cmd = cmd
    if (this.arrancada || this.rodovia) return // a rodovia não tem volta que valha, e a reta da arrancada não tem volta: quem mede é a prova
    // classificação: a melhor volta válida fechada nela (o `melhor` do mundo traz o fantasma salvo)
    if (this.classificando && w.voltaIni !== this.iniVolta) {
      if (this.iniVolta !== null && w.ultima !== null && w.ultimaValida && (this.melhorClassif === null || w.ultima < this.melhorClassif)) this.melhorClassif = w.ultima
      this.iniVolta = w.voltaIni
    }
    if (this.largouEm === null) return // as voltas da prova contam só depois da largada
    if (w.voltaIni !== this.ultimaIni && w.voltaIni !== null) {
      this.ultimaIni = w.voltaIni
      this.linhas++
      // a primeira linha (saindo do grid, 40 m antes) abre a volta 1
      this.voltasFeitas = Math.max(0, this.linhas - 1)
      if (this.sessao.voltas > 0 && this.voltasFeitas >= this.sessao.voltas && this.simChegada === null && this.apagaEm !== null) this.simChegada = w.t
    }
  }

  /**
   * A cada quadro, depois dos passos. Devolve a sorte do semáforo quando é hora de começá-lo
   * (o jogo chama `novaLargada(sorte)`), senão null.
   */
  quadro(w: Mundo, dt: number): number | null {
    const s = this.sessao, agora = s.agoraSala()
    let largar: number | null = null
    // a classificação: anda solto de `em` a `ate`; no fim manda a melhor volta à sala
    this.classificando = s.emClassificacao && agora >= s.classif!.em && agora < s.classif!.ate
    if (s.classif && !this.mandouVolta && (agora >= s.classif.ate || s.largada)) { this.mandouVolta = true; s.enviarVolta(this.melhorClassif) }
    if (s.largada && this.largouEm === null && agora >= s.largada.em) {
      this.largouEm = agora
      // as linhas cruzadas na classificação não contam: a volta 1 abre na primeira depois da grade
      this.linhas = 0; this.voltasFeitas = 0; this.ultimaIni = w.voltaIni
      this.apagaEm = s.largada.em + novaLargada(s.largada.sorte).apaga * 1000
      largar = s.largada.sorte
    }
    if (this.simChegada !== null && this.meuTempo === null && this.apagaEm !== null) {
      // a linha foi cruzada (w.t - simChegada) s de simulação atrás deste quadro
      this.meuTempo = Math.max(0, (agora - (w.t - this.simChegada) * 1000 - this.apagaEm) / 1000) + this.penalidade
      s.chegada(this.meuTempo)
    }
    if (agora >= this.proxEnvio) {
      this.proxEnvio = Math.max(this.proxEnvio + 1000 / CORRIDA.hz, agora - 1000 / CORRIDA.hz)
      s.enviarEstado(this.pacote(w, agora))
      if (!s.classif || s.largada) for (const [id, b] of this.bots) s.enviarEstado(this.pacoteBot(id, b, agora))
    }
    if (s.host && this.apagaEm !== null) this.contarBots(agora)
    s.atualizarRemotos(dt)
    const n = s.jogadores.length
    if (n !== this.quantos) { this.quantos = n; this.versao++ }
    return largar
  }

  pacote(w: Mundo, agora: number): Pacote {
    const c = w.carro, cmd = this.cmd
    return {
      id: this.sessao.eu, seq: this.seq++, tempo: agora,
      x: c.x, y: c.y, psi: c.psi, vx: c.vx, vy: c.vy, r: c.r, delta: c.delta, s: w.proj.s,
      gas: cmd?.gas ?? 0, freio: cmd?.freio ?? 0, mao: cmd?.mao ?? false,
      marcha: c.cambio.re ? -1 : c.cambio.marcha, rpm: c.cambio.rpm,
      volta: this.linhas, terminou: this.terminou, sinais: this.sinais, estado: estadoDoCarro(c),
    }
  }

  /** O estado de um bot, como o de um jogador (os convidados o desenham igual). */
  private pacoteBot(id: number, b: CorridaOnline["bots"] extends Map<number, infer V> ? V : never, agora: number): Pacote {
    const c = b.carro
    return {
      id, seq: this.seq++, tempo: agora,
      x: c.x, y: c.y, psi: c.psi, vx: c.vx, vy: c.vy, r: c.r, delta: c.delta, s: b.proj.s,
      gas: b.gas, freio: 0, mao: false, marcha: c.cambio.marcha, rpm: c.cambio.rpm, volta: b.linhas, terminou: b.chegou, estado: estadoDoCarro(c),
    }
  }

  /** As voltas dos bots e a chegada deles. */
  private contarBots(agora: number) {
    const L = this.pista.comprimento
    for (const [id, b] of this.bots) {
      const s = b.proj.s
      // o metro da volta deu a volta (um salto para trás de mais de meia volta): cruzou a linha
      // (vale também com quadros espaçados, aba no fundo, em que o bot anda dezenas de metros)
      if (b.sAnt - s > L / 2) b.linhas++
      b.sAnt = s
      if (!b.chegou && this.sessao.voltas > 0 && b.linhas - 1 >= this.sessao.voltas) {
        b.chegou = true
        ;(this.sessao as SalaHost).chegadaBot(id, Math.max(0, (agora - this.apagaEm!) / 1000))
      }
    }
  }

  /** Os carros da gente que chega pela sala, como corredores (os bots do dono os enxergam). */
  remotosComoCorredores(): { nome: string; carro: Carro; proj: Projecao; sinais: Sinais }[] {
    const lista: { nome: string; carro: Carro; proj: Projecao; sinais: Sinais }[] = []
    for (const j of this.outros()) {
      if (j.bot) continue
      const r = this.sessao.remotos.get(j.id)
      if (!r?.ultimo) continue
      const proj = projetar(this.pista, r.carro.x, r.carro.y, this.dicas.get(j.id) ?? -1)
      lista.push({ nome: j.nome, carro: r.carro, proj, sinais: sinaisDosBits(r.ultimo.sinais ?? 0) })
    }
    return lista
  }

  /** Na classificação os bots ficam fora da pista (não andam nela, só na corrida). */
  escondido(id: number) {
    const s = this.sessao
    return s.emClassificacao && !!s.jogadores.find((j) => j.id === id)?.bot
  }

  /** Os outros jogadores, na ordem da sala (o desenho monta um carro para cada). */
  outros() {
    return this.sessao.jogadores.filter((j) => j.id !== this.sessao.eu)
  }

  /** Carros para desenhar, alinhados com `outros()`; quem ainda não mandou nada fica longe. */
  carros(): { carros: Carro[]; is: number[] } {
    const carros: Carro[] = [], is: number[] = []
    for (const j of this.outros()) {
      if (this.escondido(j.id)) { carros.push(LONGE); is.push(0); continue }
      const b = this.bots.get(j.id)
      if (b) { carros.push(b.carro); is.push(b.proj.i); continue }
      const r = this.sessao.remotos.get(j.id)
      if (!r || !r.ultimo) { carros.push(LONGE); is.push(0); continue }
      const p = projetar(this.pista, r.carro.x, r.carro.y, this.dicas.get(j.id) ?? -1)
      this.dicas.set(j.id, p.i)
      carros.push(r.carro); is.push(p.i)
    }
    return { carros, is }
  }

  /** Posição na prova: voltas e metros (minha e dos outros). */
  ordemAoVivo(w: Mundo) {
    const L = this.pista.comprimento
    // metros desde a primeira linha: antes dela (no grid) fica negativo
    const lista = [{ id: this.sessao.eu, d: this.terminou ? Infinity : (this.linhas - 1) * L + w.proj.s }]
    for (const j of this.outros()) {
      const b = this.bots.get(j.id)
      if (b) { lista.push({ id: j.id, d: b.chegou ? Infinity : (b.linhas - 1) * L + b.proj.s }); continue }
      const u = this.sessao.remotos.get(j.id)?.ultimo
      if (u) lista.push({ id: j.id, d: u.terminou ? Infinity : (u.volta - 1) * L + u.s })
    }
    return lista.sort((a, b) => b.d - a.d)
  }

  /**
   * Quem está na pista para assistir (espectador.ts), na ordem da prova: quem chegou primeiro pela
   * chegada, depois quem corre pelos metros. Fora quem ainda não mandou o carro. `eu` também vem.
   */
  naPista(w: Mundo): PilotoNaPista[] {
    const s = this.sessao, res = s.resultado, chegou = new Map(res?.ordem.map((o, k) => [o.id, k]) ?? [])
    const { carros, is } = this.carros(), outros = this.outros()
    return this.ordemAoVivo(w).flatMap(({ id, d }): PilotoNaPista[] => {
      const j = s.nomes.get(id) ?? "?"
      if (id === s.eu) return [{ id: String(id), nome: j, carro: w.carro, i: w.proj.i, m: d, acabou: true, eu: true }]
      const k = outros.findIndex((o) => o.id === id)
      if (k < 0 || carros[k] === LONGE) return []
      return [{ id: String(id), nome: j, carro: carros[k], i: is[k], m: d, acabou: d === Infinity || !!res?.final }]
    }).sort((a, b) => (a.acabou && b.acabou ? (chegou.get(+a.id) ?? 99) - (chegou.get(+b.id) ?? 99) : Number(b.acabou) - Number(a.acabou) || b.m - a.m))
  }

  /** Sala de trânsito: cada um com a melhor rodada dele e a que distância está de mim (m, > 0 à frente). */
  private placarAoVivo(w: Mundo) {
    const s = this.sessao
    return s.humanos.map((j) => {
      const p = j.id === s.eu ? this.placar : s.placares.get(j.id), u = s.remotos.get(j.id)?.ultimo
      return { id: j.id, melhor: p?.melhor ?? 0, combo: p?.combo ?? 0, m: j.id !== s.eu && u ? difS(u.s - w.proj.s, this.pista.comprimento) : null }
    }).sort((a, b) => b.melhor - a.melhor || a.id - b.id)
  }

  /** Painel da sala por cima do HUD (escala 960×540, como o HUD). */
  desenharHud(x: CanvasRenderingContext2D, W: number, H: number, w: Mundo) {
    const s = this.sessao, esc = H / 540, L = W / esc
    const nome = (id: number) => s.nomes.get(id) ?? "?"
    x.save(); x.scale(esc, esc)
    x.shadowColor = "rgba(0,0,0,.7)"; x.shadowBlur = 6
    // posições ao vivo (na arrancada, só quem está na outra faixa: o placar é o do jogo)
    // na classificação a ordem não importa (cada um na sua volta): só o relógio e a melhor volta
    const ordem = this.arrancada || this.rodovia || s.emClassificacao ? [] : this.ordemAoVivo(w)
    const linhas: { texto: string; cor: string }[] = []
    const por = (texto: string, cor = "#c4b5fd") => { linhas.push({ texto, cor }) }
    if (this.arrancada) {
      const outro = this.outros()[0], p = s.ping(s.eu)
      por(`AO VIVO · ARRANCADA${outro ? ` CONTRA ${outro.nome}` : ""}${!s.host && p !== null ? ` · ${Math.round(p)} ms` : ""}`)
    } else if (this.rodovia) {
      const p = s.ping(s.eu)
      por(`AO VIVO · MELHOR RODADA${!s.host && p !== null ? ` · ${Math.round(p)} ms` : ""}`)
      for (const [k, o] of this.placarAoVivo(w).entries()) {
        const onde = o.m === null || Math.abs(o.m) < 15 ? "" : `  ${o.m > 0 ? "▲" : "▼"} ${Math.abs(o.m) < 1000 ? `${Math.round(Math.abs(o.m) / 10) * 10} m` : `${(Math.abs(o.m) / 1000).toFixed(1).replace(".", ",")} km`}`
        por(`${k + 1}º ${nome(o.id)}  ${pontos(o.melhor)}${o.combo > 0 ? ` · x${o.combo + 1}` : ""}${onde}`, o.id === s.eu ? "#facc15" : "#e5e7eb")
      }
    } else if (s.emClassificacao && s.classif) {
      const resta = Math.max(0, s.classif.ate - s.agoraSala()) / 1000
      por(`CLASSIFICAÇÃO · ${Math.floor(resta / 60)}:${String(Math.floor(resta % 60)).padStart(2, "0")}`)
      por(`sua melhor: ${this.melhorClassif === null ? "—" : formatar(this.melhorClassif)}`, "#facc15")
    } else por(s.voltas ? `AO VIVO · VOLTA ${Math.min(this.voltasFeitas + 1, s.voltas)}/${s.voltas}` : `AO VIVO · VOLTA ${this.voltasFeitas + 1} · LIVRE`)
    for (const [k, o] of ordem.entries()) {
      const p = s.ping(o.id)
      por(`${k + 1}º ${nome(o.id)}${o.id === s.eu && !s.host && p !== null ? ` · ${Math.round(p)} ms` : ""}${o.id === s.eu ? "" : resumoDoCarro(this.bots.get(o.id)?.carro ?? s.remotos.get(o.id)?.carro)}`, o.id === s.eu ? "#facc15" : "#e5e7eb")
    }
    // quem está na sala e não manda o carro: avisa (antes só não aparecia, e parecia outra partida)
    const local = s.agenda.agora()
    for (const j of this.outros()) {
      if (j.bot) continue
      const r = s.remotos.get(j.id)
      if (r?.ultimo && local - r.vistoEm < SEM_SINAL) continue
      por(`${j.nome} · sem sinal${r?.ultimo ? "" : " (ainda não chegou)"}`, "#fbbf24")
    }
    x.textAlign = "left"; x.font = "bold 13px system-ui"
    const larga = Math.max(...linhas.map((l) => x.measureText(l.texto).width))
    x.shadowBlur = 0; x.fillStyle = "rgba(8,10,16,.5)"
    x.beginPath(); x.roundRect(16, 180, larga + 18, linhas.length * 17 + 8, 8); x.fill()
    x.shadowBlur = 6
    linhas.forEach((l, k) => { x.fillStyle = l.cor; x.fillText(l.texto, 24, 196 + k * 17) })
    // avisos no meio
    x.textAlign = "center"
    const agora = s.agoraSala()
    if (s.largada && this.largouEm === null) {
      x.font = "bold 22px system-ui"; x.fillStyle = "#fff"
      x.fillText(`Largada em ${Math.max(0, Math.ceil((s.largada.em - agora) / 1000))}`, L / 2, 250)
    } else if (!s.largada && !s.hostSaiu && !this.classificando) {
      x.font = "bold 20px system-ui"; x.fillStyle = "#e5e7eb"
      const txt = s.classif ? (agora < s.classif.em ? `Classificação em ${Math.ceil((s.classif.em - agora) / 1000)}: a melhor volta faz a grade` : "Fim da classificação: montando a grade…")
        : s.host ? "Largue pelo painel da sala" : "Esperando o dono da sala largar"
      x.fillText(txt, L / 2, 250)
    }
    // na rodovia o aviso some depois de um tempo: a corrida não tem fim e ele ficaria no meio da tela
    if (s.hostSaiu) this.saiuEm ??= local
    if (s.hostSaiu && (!this.rodovia || local - this.saiuEm! < 8000)) {
      x.font = "bold 18px system-ui"; x.fillStyle = "#fbbf24"
      x.fillText(`${s.aviso ?? "O dono da sala saiu."} ${this.rodovia ? "O trânsito segue com você." : "Termine a volta sozinho."}`, L / 2, 228)
    }
    // resultado (na arrancada é o placar do jogo, que usa o resultado da sala)
    const res = s.resultado
    if (!this.arrancada && (this.meuTempo !== null || res?.final)) {
      const linhas = res?.ordem ?? [{ id: s.eu, tempo: this.meuTempo }]
      const alto = 40 + linhas.length * 22
      x.shadowBlur = 0; x.fillStyle = "rgba(0,0,0,.6)"; x.fillRect(L / 2 - 170, 280, 340, alto)
      x.font = "bold 15px system-ui"; x.fillStyle = "#c4b5fd"
      x.fillText(res?.final ? "RESULTADO" : "CHEGADA (esperando os outros)", L / 2, 302)
      x.font = "bold 16px ui-monospace, monospace"
      linhas.forEach((o, k) => {
        x.fillStyle = o.id === s.eu ? "#facc15" : "#fff"
        x.fillText(`${k + 1}º ${nome(o.id).padEnd(12)} ${o.tempo === null ? "   —    " : formatar(o.tempo)}`, L / 2, 326 + k * 22)
      })
    }
    x.restore()
  }
}

/** Carro fora de vista para quem ainda não mandou posição. */
const LONGE: Carro = novoCarro(ACERTO_PADRAO.def, 1e5, 1e5)
