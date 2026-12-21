// AutoDash V4 — carro de outro jogador (E2; 06-online-host.md, seção 5). Cada pacote traz o
// estado do carro dele e o comando. Daqui até o "agora" o carro é extrapolado com a mesma
// física (`passoCarro`, barato: ~1 µs por passo) e, quando chega pacote novo, a diferença
// entre o que se mostrava e a nova previsão vira um erro que some aos poucos: o carro não
// teletransporta. Sem pacote por mais de `REMOTO.teto` ms, ele para de ser previsto.
import { ASFALTO, type Carro, type CarroDef, HZ, novoCarro, passoCarro } from "../carro"
import { novoDano } from "../dano"
import { pneuGasto } from "../pneus"
import type { EstadoCarro, Pacote } from "./protocolo"

export const REMOTO = {
  /** Previsão máxima à frente do último pacote (ms). */
  teto: 250,
  /** Tempo para o erro de posição cair a ~37% (s). */
  tau: 0.12,
  /** Erro acima disto não se esconde: vai direto (resgate, volta ao grid). */
  pulo: 12,
  /** Sem notícia por isto (ms), o jogador sai da pista (mesma regra do 2D). */
  sumiu: 6000,
}

const dtFisica = 1000 / HZ

export class Remoto {
  readonly def: CarroDef
  /** O carro como se mostra (o desenho e o minimapa leem este). */
  readonly carro: Carro
  /** A previsão: o último pacote andando com a física. */
  private sim: Carro
  private simT = 0      // relógio da sala da previsão (ms)
  private pacoteT = 0   // relógio da sala do último pacote
  private seq = -1
  private erro = { x: 0, y: 0, psi: 0 }
  private cmd = { volante: 0, angulo: 0, gas: 0, freio: 0, mao: false }
  ultimo: Pacote | null = null
  /** Relógio local (ms) da última notícia, para a regra dos 6 s. */
  vistoEm = 0

  constructor(def: CarroDef) {
    this.def = def
    this.carro = novoCarro(def)
    this.sim = novoCarro(def)
  }

  /** Atrasado: sem pacote além do teto da previsão (o desenho pode avisar). */
  atrasado(agoraSala: number) { return this.ultimo !== null && agoraSala - this.pacoteT > REMOTO.teto }

  receber(p: Pacote, agoraLocal: number) {
    this.vistoEm = agoraLocal
    if (p.seq <= this.seq) return // velho (o canal não garante ordem)
    this.seq = p.seq
    this.ultimo = p
    this.novo = p
  }

  /** Pacote que chegou e ainda não entrou na previsão (entra no próximo `atualizar`). */
  private novo: Pacote | null = null
  private iniciado = false

  private andar(ate: number) {
    while (this.simT + dtFisica <= ate) { passoCarro(this.sim, this.cmd, ASFALTO); this.simT += dtFisica }
  }

  /** Leva a previsão até `agoraSala` e monta o carro mostrado. */
  atualizar(agoraSala: number, dt: number) {
    if (!this.ultimo) return
    // 1) a previsão antiga até agora e onde o carro estaria sendo mostrado
    const k = Math.exp(-dt / REMOTO.tau)
    this.erro.x *= k; this.erro.y *= k; this.erro.psi *= k
    if (this.iniciado) this.andar(Math.min(agoraSala, this.pacoteT + REMOTO.teto))
    const mostrado = { x: this.sim.x + this.erro.x, y: this.sim.y + this.erro.y, psi: this.sim.psi + this.erro.psi }
    // 2) pacote novo: previsão nova até o mesmo instante; a diferença vira erro que some aos poucos
    const p = this.novo
    if (p) {
      this.novo = null
      if (p.estado) this.vestir(p.estado)
      const s = this.sim
      s.x = p.x; s.y = p.y; s.psi = p.psi; s.vx = p.vx; s.vy = p.vy; s.r = p.r; s.delta = p.delta
      s.cambio.re = p.marcha < 0
      if (p.marcha > 0) s.cambio.marcha = p.marcha
      s.cambio.rpm = p.rpm
      s.cambio.manual = true // a marcha vem no pacote; a previsão não troca sozinha
      this.cmd = { volante: 0, angulo: p.delta, gas: p.gas, freio: p.freio, mao: p.mao }
      this.simT = this.pacoteT = p.tempo
      this.andar(Math.min(agoraSala, this.pacoteT + REMOTO.teto))
      if (!this.iniciado) { this.iniciado = true; this.erro = { x: 0, y: 0, psi: 0 } }
      else {
        let dpsi = mostrado.psi - s.psi
        dpsi = Math.atan2(Math.sin(dpsi), Math.cos(dpsi))
        this.erro = { x: mostrado.x - s.x, y: mostrado.y - s.y, psi: dpsi }
        if (Math.hypot(this.erro.x, this.erro.y) > REMOTO.pulo) this.erro = { x: 0, y: 0, psi: 0 }
      }
    }
    this.copiar()
  }

  /**
   * O dano e o pneu dele, só no carro que se mostra (amassado, fumaça, guincho, HUD). A previsão
   * segue sem eles: o ângulo das rodas que chega já tem o puxão do dano, e somá-lo de novo
   * entortaria a trajetória nos ms entre dois pacotes.
   */
  private vestir(e: EstadoCarro) {
    const c = this.carro
    if (c.dano || e.destruido || e.zonas.some((z) => z > 0) || e.furos.some((f) => f) || e.rodas.some((r) => r > 0)) {
      const d = (c.dano ??= novoDano())
      ;[d.frente, d.traseira, d.esquerda, d.direita] = e.zonas
      d.rodas = e.rodas; d.furos = e.furos; d.capotado = e.destruido
    }
    if (!e.composto) delete c.pneu
    else if (c.pneu?.composto !== e.composto || c.pneu.desgaste !== e.desgaste) c.pneu = pneuGasto(e.composto, e.desgaste)
  }

  private copiar() {
    const c = this.carro, s = this.sim
    c.x = s.x + this.erro.x; c.y = s.y + this.erro.y; c.psi = s.psi + this.erro.psi
    c.vx = s.vx; c.vy = s.vy; c.r = s.r; c.delta = s.delta; c.ay = s.ay; c.ax = s.ax
    c.cambio.marcha = s.cambio.marcha; c.cambio.rpm = s.cambio.rpm; c.cambio.re = s.cambio.re
  }
}
