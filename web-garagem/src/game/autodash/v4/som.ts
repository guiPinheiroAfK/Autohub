// AutoDash V4 — som sintetizado (Web Audio, sem arquivo de áudio): motor pelo giro,
// pneu cantando no limite e o corte do limitador. Nasce no primeiro toque de tecla,
// porque o navegador só deixa tocar som depois de um gesto de quem joga.
import { type Carro, deriva, velocidade } from "./carro"

export class SomMotor {
  private ctx: AudioContext
  private mestre: GainNode
  private osc1: OscillatorNode
  private osc2: OscillatorNode
  private filtro: BiquadFilterNode
  private ganhoMotor: GainNode
  private ganhoPneu: GainNode
  mudo = false

  constructor() {
    const ctx = new AudioContext()
    this.ctx = ctx
    this.mestre = ctx.createGain(); this.mestre.gain.value = 0.5; this.mestre.connect(ctx.destination)

    // motor: dente de serra na frequência das explosões (4 cilindros: giro ÷ 30) e um
    // quadrado uma oitava abaixo, passando por um passa-baixa que abre com o gás
    this.filtro = ctx.createBiquadFilter(); this.filtro.type = "lowpass"; this.filtro.Q.value = 4
    this.ganhoMotor = ctx.createGain(); this.ganhoMotor.gain.value = 0
    this.osc1 = ctx.createOscillator(); this.osc1.type = "sawtooth"
    this.osc2 = ctx.createOscillator(); this.osc2.type = "square"
    const g2 = ctx.createGain(); g2.gain.value = 0.5
    this.osc1.connect(this.filtro); this.osc2.connect(g2).connect(this.filtro)
    this.filtro.connect(this.ganhoMotor).connect(this.mestre)
    this.osc1.start(); this.osc2.start()

    // pneu: ruído branco num passa-banda agudo
    const n = ctx.sampleRate
    const buf = ctx.createBuffer(1, n, n), d = buf.getChannelData(0)
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
    const ruido = ctx.createBufferSource(); ruido.buffer = buf; ruido.loop = true
    const banda = ctx.createBiquadFilter(); banda.type = "bandpass"; banda.frequency.value = 1700; banda.Q.value = 6
    this.ganhoPneu = ctx.createGain(); this.ganhoPneu.gain.value = 0
    ruido.connect(banda).connect(this.ganhoPneu).connect(this.mestre)
    ruido.start()
  }

  /** Chamado a cada quadro com o estado do carro e o gás pedido (0..1). */
  atualizar(c: Carro, gas: number) {
    const t = this.ctx.currentTime, cb = c.cambio
    const f = cb.rpm / 30
    this.osc1.frequency.setTargetAtTime(f, t, 0.015)
    this.osc2.frequency.setTargetAtTime(f / 2, t, 0.015)
    this.filtro.frequency.setTargetAtTime(300 + gas * 2400 + cb.rpm * 0.15, t, 0.03)
    // no limitador o som engasga; na troca cai um instante
    const base = cb.cortou ? 0.02 : cb.trocando > 0 ? 0.05 : 0.08 + gas * 0.1
    this.ganhoMotor.gain.setTargetAtTime(this.mudo ? 0 : base, t, 0.02)
    const lim = Math.max(c.usoF, c.usoR), b = Math.abs(deriva(c))
    const canta = velocidade(c) < 5 ? 0 : Math.min(1, Math.max(0, (lim - 0.92) * 4) + Math.max(0, b - 0.08) * 3)
    this.ganhoPneu.gain.setTargetAtTime(this.mudo ? 0 : canta * 0.12, t, 0.05)
  }

  alternar() { this.mudo = !this.mudo }

  fechar() { void this.ctx.close() }
}
