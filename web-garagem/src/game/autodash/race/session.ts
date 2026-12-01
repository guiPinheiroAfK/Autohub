// AutoDash — sessão do MODO CORRIDA.
//
// Orquestra tudo que é "corrida" num lugar só: config da sala, rivais (de rede
// OU bots), contagem de voltas do jogador e placar. O engine só chama
// `update()` e lê `rivais`/`grid()` — assim o modo corrida não derrama mais
// centenas de linhas dentro de engine.ts, que já é grande demais.

import { BotRacer, type PistaInfo } from "./bots"
import { RITMO_ONLINE, type RitmoBot } from "./niveis"
import { codificarSeed, regraDaSeed, type RegraOnline } from "../world/circuits"
import { RaceNet, criarSala, entrarSala, darLargada, meuPlayerId, verLobby } from "./net"
import { ordenarGrid, type GridRow, type RaceConfig, type RacePhase, type Rival, type RaceTelemetry, type Regra } from "./types"

export class RaceSession {
  phase: RacePhase = "lobby"
  cfg: RaceConfig
  erro: string | null = null
  /** ms até o verde; null enquanto o dono não largou. */
  startInMs: number | null = null

  private net: RaceNet | null = null
  private bots: BotRacer[] = []
  /** Só-bots: corrida local, sem rede (é o modo de teste sozinho). */
  readonly offline: boolean

  // estado do jogador nesta corrida
  lap = 0
  dist = 0
  finished = false
  finishT: number | undefined
  /** Cronômetro da corrida (s) e tempo de cada volta fechada — pro pódio. */
  raceClock = 0
  lapTimes: number[] = []
  ultimaVoltaEm = 0
  private zAnterior = 0
  private meuNome: string
  regra: Regra = "voltas"
  /** Carros no trânsito desta corrida (o nível dos bots decide). */
  transito = 5
  /** Eliminação: a rodada em que VOCÊ saiu, e quantos já saíram. */
  fora: number | undefined
  eliminados = 0

  constructor(cfg: RaceConfig, meuNome: string, offline: boolean) {
    this.cfg = cfg
    this.meuNome = meuNome
    this.offline = offline
    if (!offline) this.net = new RaceNet(cfg.code, cfg.meuId)
  }

  // ── criação ────────────────────────────────────────────────────────────────

  /** Corrida local contra bots — não toca na rede. */
  static soloComBots(nome: string, voltas: number, qtdBots: number, nivel: RitmoBot = RITMO_ONLINE, pista = 0): RaceSession {
    const seed = codificarSeed(Math.floor(Math.random() * 2 ** 31), pista)
    const s = new RaceSession(
      { code: "BOTS", seed, voltas, souDono: true, meuId: meuPlayerId() }, nome, true,
    )
    s.bots = BotRacer.gerar(qtdBots, nivel, [nome.toUpperCase()])
    s.transito = nivel.transito
    s.startInMs = 3000
    s.phase = "countdown"
    return s
  }

  /** Sala online. O modo vai na seed; no sprint a pista é a aleatória (pista 0). */
  static async hospedar(nome: string, voltas: number, car: number, paint: number, pista = 0, regra: RegraOnline = "voltas"): Promise<RaceSession> {
    const id = meuPlayerId()
    const seed = codificarSeed(Math.floor(Math.random() * 2 ** 31), regra === "sprint" ? 0 : pista, regra)
    const r = await criarSala(nome, id, voltas, car, paint, seed)
    const s = new RaceSession({ code: r.code, seed: r.seed, voltas: regra === "sprint" ? 1 : r.voltas, souDono: true, meuId: id }, nome, false)
    s.regra = regra
    return s
  }

  static async entrar(code: string, nome: string, car: number, paint: number): Promise<RaceSession> {
    const id = meuPlayerId()
    const r = await entrarSala(code, nome, id, car, paint)
    const regra = regraDaSeed(r.seed)
    const s = new RaceSession({ code: code.toUpperCase(), seed: r.seed, voltas: regra === "sprint" ? 1 : r.voltas, souDono: r.owner, meuId: id }, nome, false)
    s.regra = regra
    return s
  }

  /**
   * O sinal verde: a prova começa AGORA para todos. Quem chama é o engine, no
   * quadro em que o semáforo abre (playtest 01/12: o relógio daqui corria
   * separado, começava ~3 s depois e o placar saía errado a prova inteira).
   */
  verde(meuZ: number) {
    if (this.phase === "racing" || this.phase === "finished") return
    this.startInMs = 0
    this.phase = "racing"
    this.zAnterior = meuZ
  }

  /** Só o dono; em sala offline larga na hora. */
  async largar() {
    if (!this.cfg.souDono) return
    if (this.offline) { this.startInMs = 3000; this.phase = "countdown"; return }
    try {
      const r = await darLargada(this.cfg.code, this.cfg.meuId)
      this.startInMs = r.startInMs
      // depois do start ninguém mais entra: a lista final de pilotos (na eliminação, quantas rodadas)
      await this.puxarLobby()
      this.startInMs = r.startInMs
      this.phase = "countdown"
    } catch (e) { this.erro = (e as Error)?.message ?? "não consegui dar a largada" }
  }

  /** Completa a sala com bots (só faz sentido pro dono, antes de largar). */
  preencherComBots(ate: number, nivel: RitmoBot = RITMO_ONLINE) {
    const faltam = ate - (1 + this.rivais.length)
    if (faltam > 0) this.bots.push(...BotRacer.gerar(faltam, nivel, [this.meuNome.toUpperCase()]))
  }

  // ── lobby ──────────────────────────────────────────────────────────────────

  private lobbyT = 0
  /** Enquanto no lobby, busca a lista de pilotos periodicamente. */
  private async puxarLobby() {
    try {
      const l = await verLobby(this.cfg.code)
      this.lobbyNomes = l.pilotos.map(p => p.nome)
      if (l.startInMs !== null) {
        this.startInMs = l.startInMs
        this.phase = "countdown"
        // eliminação: uma rodada por rival, com a lista que valeu na largada (igual para todos)
        if (this.regra === "eliminacao") this.cfg.voltas = Math.max(1, l.pilotos.length - 1)
      }
      this.erro = null
    } catch (e) { this.erro = (e as Error)?.message ?? "sem conexão" }
  }
  lobbyNomes: string[] = []

  // ── loop ───────────────────────────────────────────────────────────────────

  /** Lista unificada: rivais de rede + bots, sem o engine saber a diferença. */
  get rivais(): Rival[] {
    const netos = this.net ? [...this.net.rivais.values()] : []
    return [...netos, ...this.bots.map(b => b.rival)]
  }

  /**
   * Um tick da sessão.
   * `meuZ` é a posição do jogador na volta e `meuV` a velocidade em km/h.
   */
  update(dt: number, meuZ: number, meuV: number, meuX: number, bateu: boolean, trackLen: number, pista?: PistaInfo) {
    if (this.phase === "lobby") {
      this.lobbyT -= dt
      if (this.lobbyT <= 0 && !this.offline) { this.lobbyT = 1.2; void this.puxarLobby() }
      return
    }

    if (this.phase === "countdown") {
      if (this.startInMs !== null) {
        this.startInMs -= dt * 1000
        if (this.startInMs <= 0) this.verde(meuZ)
      }
    }

    // distância e voltas: a MESMA régua de todo mundo (bots e rede). A volta é
    // quantas vezes a distância cabe na pista, a partir da linha de largada.
    if (this.phase === "racing" && !this.finished) {
      this.raceClock += dt
      let avanco = meuZ - this.zAnterior
      if (avanco < -trackLen / 2) avanco += trackLen // o z deu a volta no traçado
      else if (avanco < 0) avanco = 0
      this.dist += avanco
      this.zAnterior = meuZ
      while (this.lap < Math.floor(this.dist / trackLen)) {
        this.lap++
        this.lapTimes.push(this.raceClock - this.ultimaVoltaEm)
        this.ultimaVoltaEm = this.raceClock
      }
      if (this.lap >= this.cfg.voltas) { this.finished = true; this.finishT = performance.now(); this.phase = "finished" }
    }

    // bots só andam depois do verde
    if (this.phase === "racing" || this.phase === "finished") {
      for (const b of this.bots) b.update(dt, trackLen, this.cfg.voltas, pista)
      if (this.regra === "eliminacao") this.eliminar()
    }

    if (this.net) {
      this.net.update(dt, trackLen, (): RaceTelemetry => ({
        d: this.dist, z: meuZ, v: meuV, x: meuX,
        // quem saiu da eliminação conta uma volta a menos: assim os outros sabem que foi eliminado
        lap: this.fora !== undefined ? this.fora - 1 : this.lap,
        c: bateu, fin: this.finished, lt: this.ultimaVoltaEm,
      }))
      if (this.net.startInMs !== null && this.phase === "countdown") this.startInMs = this.net.startInMs
    }

    // todo mundo terminou? encerra
    if (this.phase === "racing" && this.rivais.length > 0 &&
        this.finished && this.rivais.every(r => r.finished)) this.phase = "finished"
  }

  /**
   * Eliminação: na rodada N, quando todos menos um já fecharam a volta N, o que
   * ficou para trás sai. Sobrando um, ele vence. Ninguém é teleportado.
   */
  private eliminar() {
    if (!this.offline) { this.eliminarOnline(); return }
    const rodada = this.eliminados + 1
    const vivos: { eu: boolean; lap: number; d: number; r?: Rival }[] = this.rivais
      .filter((r) => r.fora === undefined)
      .map((r) => ({ eu: false, lap: r.lap, d: r.d, r }))
    if (this.fora === undefined) vivos.push({ eu: true, lap: this.lap, d: this.dist })
    if (vivos.length <= 1) return
    const passaram = vivos.filter((v) => v.lap >= rodada).length
    if (passaram < vivos.length - 1) return
    // o último: quem não fechou a volta; se todos fecharam no mesmo quadro, o de menor distância
    const ultimo = [...vivos].sort((a, b) => (a.lap - b.lap) || (a.d - b.d))[0]
    this.eliminados++
    if (ultimo.eu) { this.fora = rodada; this.finished = true }
    else { ultimo.r!.fora = rodada; ultimo.r!.finished = true; ultimo.r!.v = 0 }
    if (vivos.length === 2) { // sobrou o vencedor
      const campeao = vivos.find((v) => v !== ultimo)!
      if (campeao.eu) { if (!this.finished) this.finishT = performance.now(); this.finished = true; this.phase = "finished" }
      else if (!campeao.r!.finished) { campeao.r!.finished = true; campeao.r!.finishT = performance.now(); campeao.r!.v = 0 }
    }
  }

  /**
   * Eliminação online: cada cliente decide só a SUA saída, com o que a rede traz
   * (voltas e o relógio da prova de cada um, `lt`), então ninguém discorda.
   * Quem sai manda fin=true com uma volta a menos que a rodada: é assim que os
   * outros sabem que foi eliminado e não que terminou.
   */
  private eliminarOnline() {
    const voltas = this.cfg.voltas
    for (const r of this.rivais) {
      if (r.finished && r.lap < voltas && r.fora === undefined) r.fora = r.lap + 1
    }
    this.eliminados = this.rivais.filter((r) => r.fora !== undefined).length
    if (this.fora !== undefined || this.finished) return
    const vivos = this.rivais.filter((r) => r.fora === undefined)
    if (vivos.length === 0) { // todos os outros saíram: venci
      if (this.rivais.length > 0) { this.finished = true; this.finishT = performance.now(); this.phase = "finished" }
      return
    }
    const rodada = this.eliminados + 1
    const todosPassaram = vivos.every((r) => r.lap >= rodada)
    if (!todosPassaram) return
    // ainda não fechei a volta desta rodada e todos os outros já fecharam: sou o último
    if (this.lap < rodada) { this.sair(rodada); return }
    // fechamos todos: sai quem fechou por último no relógio da prova (precisa de `lt` de todos)
    if (this.lap > rodada) return
    const meu = this.ultimaVoltaEm
    const antes = vivos.every((r) => r.lap > rodada || (r.lap === rodada && (r.lt ?? 0) > 0 && (r.lt as number) < meu))
    if (antes) this.sair(rodada)
  }

  private sair(rodada: number) {
    this.fora = rodada
    this.finished = true
    this.finishT = performance.now()
  }

  /** Placar ao vivo, já ordenado. */
  grid(): GridRow[] {
    const rows: GridRow[] = [{
      id: this.cfg.meuId, nome: this.meuNome || "VOCÊ", lap: this.lap, d: this.dist,
      eu: true, bot: false, crashed: false, finished: this.finished, finishT: this.finishT, fora: this.fora,
    }]
    for (const r of this.rivais) {
      rows.push({
        id: r.id, nome: r.nome, lap: r.lap, d: r.d, eu: false, bot: r.bot,
        crashed: r.crashed, finished: r.finished, finishT: r.finishT, cor: r.cor, fora: r.fora,
      })
    }
    return ordenarGrid(rows)
  }

  /** Sua colocação (1 = liderando). */
  minhaPosicao(): number {
    return this.grid().findIndex(r => r.eu) + 1
  }

  /**
   * Empurrão entre carros: cada cliente manda no PRÓPRIO carro. Se um rival
   * está em cima de você, VOCÊ se afasta — o cliente dele faz o mesmo. Sem
   * arbitragem, e tolerante à defasagem do polling justamente por não ser
   * batida letal. Devolve o empurrão lateral a aplicar (0 = ninguém encostou).
   */
  empurrao(meuZ: number, meuX: number, larguraSoma: number, trackLen: number): number {
    for (const r of this.rivais) {
      if (r.finished) continue
      let dz = r.z - meuZ
      if (dz > trackLen / 2) dz -= trackLen
      if (dz < -trackLen / 2) dz += trackLen
      if (Math.abs(dz) > 170) continue
      const dx = meuX - r.x
      if (Math.abs(dx) > larguraSoma) continue
      return (dx === 0 ? (Math.random() < 0.5 ? -1 : 1) : Math.sign(dx)) * 0.14
    }
    return 0
  }
}
