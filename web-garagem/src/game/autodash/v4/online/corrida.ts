// AutoDash V4 — a corrida ao vivo dentro do jogo (E2). A ponte entre a sala (sala.ts) e o laço
// do jogo, sem Three.js, para rodar igual no teste: segura o carro até a largada da sala,
// conta as voltas, mede a chegada no relógio da sala (aba que engasga não ganha tempo), manda
// o estado a 30 Hz e entrega os carros remotos para o desenho.
import { ACERTO_PADRAO } from "../acertos"
import { type Carro, type Comando, novoCarro } from "../carro"
import { formatar } from "../hud"
import { novaLargada } from "../largada"
import type { Mundo } from "../mundo"
import { PASSO, type Pista, projetar } from "../pista"
import type { Pacote } from "./protocolo"
import { type Sessao, ehArrancada } from "./sala"

export const CORRIDA = { hz: 30 }

/**
 * A grade da sala: os quatro lado a lado no ponto da pista 40 m antes da linha, todos à
 * mesma distância dela (ninguém larga atrás). 2,3 m entre eles: na pista mais estreita
 * (10 m) o de fora fica a ~0,5 m da borda. O ponto é o da pista (não o prolongamento da
 * reta, como em `novoMundo`): em pista cuja linha sai de uma curva, o prolongamento cai
 * fora do eixo e o carro de fora ficaria na grama.
 */
export const GRADE = { atras: 40, lados: [1.15, -1.15, 3.45, -3.45] }

export function posicaoNoGrid(p: Pista, id: number) {
  const i = (((p.n - Math.round(GRADE.atras / PASSO)) % p.n) + p.n) % p.n
  const r = p.rumo[i], lado = GRADE.lados[id] ?? 0
  return { x: p.x[i] - Math.sin(r) * lado, y: p.y[i] + Math.cos(r) * lado, psi: r }
}

/** Põe o carro parado na vaga da grade. */
export function irParaGrid(w: Mundo, id: number) {
  const g = posicaoNoGrid(w.pista, id), c = w.carro
  c.x = g.x; c.y = g.y; c.psi = g.psi
  c.vx = 0; c.vy = 0; c.r = 0; c.delta = 0
  w.proj = projetar(w.pista, c.x, c.y)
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
  /** Sala de arrancada: a prova é a do jogo (arrancada.ts), não as voltas daqui. */
  readonly arrancada: boolean
  private simChegada: number | null = null
  private ultimaIni: number | null = null
  private seq = 0
  private proxEnvio = 0
  private dicas = new Map<number, number>()
  private cmd: Comando | null = null
  /** Muda quando alguém entra ou sai (o jogo monta os carros de novo). */
  versao = 0
  private quantos = -1

  constructor(sessao: Sessao, pista: Pista) {
    this.sessao = sessao
    this.pista = pista
    this.arrancada = ehArrancada(pista.def.id)
  }

  /** Já terminei (com tempo ou fora): o carro sai das mãos do jogador. */
  get terminou() { return this.meuTempo !== null || this.fora }

  /** Arrancada: o jogo mede a prova e avisa aqui (reação + ET + punição, ou null se ficou fora). */
  chegarArrancada(tempo: number | null) {
    if (this.terminou) return
    if (tempo === null) this.fora = true
    else this.meuTempo = tempo
    this.sessao.chegada(tempo)
  }

  /** Antes do semáforo da sala começar, o carro fica preso no grid. */
  get preso() { return this.largouEm === null }

  /** A cada passo de física, depois de `passoMundo`: voltas e chegada. */
  passo(w: Mundo, cmd: Comando) {
    this.cmd = cmd
    if (this.arrancada) return // a reta da arrancada não tem volta: quem mede é a prova
    if (w.voltaIni !== this.ultimaIni && w.voltaIni !== null) {
      this.ultimaIni = w.voltaIni
      this.linhas++
      // a primeira linha (saindo do grid, 40 m antes) abre a volta 1
      this.voltasFeitas = Math.max(0, this.linhas - 1)
      if (this.voltasFeitas >= this.sessao.voltas && this.simChegada === null && this.apagaEm !== null) this.simChegada = w.t
    }
  }

  /**
   * A cada quadro, depois dos passos. Devolve a sorte do semáforo quando é hora de começá-lo
   * (o jogo chama `novaLargada(sorte)`), senão null.
   */
  quadro(w: Mundo, dt: number): number | null {
    const s = this.sessao, agora = s.agoraSala()
    let largar: number | null = null
    if (s.largada && this.largouEm === null && agora >= s.largada.em) {
      this.largouEm = agora
      this.apagaEm = s.largada.em + novaLargada(s.largada.sorte).apaga * 1000
      largar = s.largada.sorte
    }
    if (this.simChegada !== null && this.meuTempo === null && this.apagaEm !== null) {
      // a linha foi cruzada (w.t - simChegada) s de simulação atrás deste quadro
      this.meuTempo = Math.max(0, (agora - (w.t - this.simChegada) * 1000 - this.apagaEm) / 1000)
      s.chegada(this.meuTempo)
    }
    if (agora >= this.proxEnvio) {
      this.proxEnvio = Math.max(this.proxEnvio + 1000 / CORRIDA.hz, agora - 1000 / CORRIDA.hz)
      s.enviarEstado(this.pacote(w, agora))
    }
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
      volta: this.linhas, terminou: this.terminou,
    }
  }

  /** Os outros jogadores, na ordem da sala (o desenho monta um carro para cada). */
  outros() {
    return this.sessao.jogadores.filter((j) => j.id !== this.sessao.eu)
  }

  /** Carros para desenhar, alinhados com `outros()`; quem ainda não mandou nada fica longe. */
  carros(): { carros: Carro[]; is: number[] } {
    const carros: Carro[] = [], is: number[] = []
    for (const j of this.outros()) {
      const r = this.sessao.remotos.get(j.id)
      if (!r || !r.ultimo) { carros.push(LONGE); is.push(0); continue }
      const p = projetar(this.pista, r.carro.x, r.carro.y, this.dicas.get(j.id) ?? -1)
      this.dicas.set(j.id, p.i)
      carros.push(r.carro); is.push(p.i)
    }
    return { carros, is }
  }

  /** Posição na prova: voltas e metros (minha e dos outros). */
  private ordemAoVivo(w: Mundo) {
    const L = this.pista.comprimento
    // metros desde a primeira linha: antes dela (no grid) fica negativo
    const lista = [{ id: this.sessao.eu, d: this.terminou ? Infinity : (this.linhas - 1) * L + w.proj.s }]
    for (const j of this.outros()) {
      const u = this.sessao.remotos.get(j.id)?.ultimo
      if (u) lista.push({ id: j.id, d: u.terminou ? Infinity : (u.volta - 1) * L + u.s })
    }
    return lista.sort((a, b) => b.d - a.d)
  }

  /** Painel da sala por cima do HUD (escala 960×540, como o HUD). */
  desenharHud(x: CanvasRenderingContext2D, W: number, H: number, w: Mundo) {
    const s = this.sessao, esc = H / 540, L = W / esc
    const nome = (id: number) => s.nomes.get(id) ?? "?"
    x.save(); x.scale(esc, esc)
    x.shadowColor = "rgba(0,0,0,.7)"; x.shadowBlur = 6
    // posições ao vivo (na arrancada, só quem está na outra faixa: o placar é o do jogo)
    x.textAlign = "left"; x.font = "bold 13px system-ui"
    const ordem = this.arrancada ? [] : this.ordemAoVivo(w)
    let y = 196
    x.fillStyle = "#c4b5fd"
    if (this.arrancada) {
      const outro = this.outros()[0], p = s.ping(s.eu)
      x.fillText(`AO VIVO · ARRANCADA${outro ? ` CONTRA ${outro.nome}` : ""}${!s.host && p !== null ? ` · ${Math.round(p)} ms` : ""}`, 24, y)
    } else x.fillText(`AO VIVO · VOLTA ${Math.min(this.voltasFeitas + 1, s.voltas)}/${s.voltas}`, 24, y)
    for (const [k, o] of ordem.entries()) {
      y += 17
      const p = s.ping(o.id)
      x.fillStyle = o.id === s.eu ? "#facc15" : "#e5e7eb"
      x.fillText(`${k + 1}º ${nome(o.id)}${o.id === s.eu && !s.host && p !== null ? ` · ${Math.round(p)} ms` : ""}`, 24, y)
    }
    // avisos no meio
    x.textAlign = "center"
    const agora = s.agoraSala()
    if (s.largada && this.largouEm === null) {
      x.font = "bold 22px system-ui"; x.fillStyle = "#fff"
      x.fillText(`Largada em ${Math.max(0, Math.ceil((s.largada.em - agora) / 1000))}`, L / 2, 250)
    } else if (!s.largada && !s.hostSaiu) {
      x.font = "bold 20px system-ui"; x.fillStyle = "#e5e7eb"; x.fillText(s.host ? "Largue pelo painel da sala" : "Esperando o dono da sala largar", L / 2, 250)
    }
    if (s.hostSaiu) {
      x.font = "bold 18px system-ui"; x.fillStyle = "#fbbf24"
      x.fillText(`${s.aviso ?? "O dono da sala saiu."} Termine a volta sozinho.`, L / 2, 228)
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
