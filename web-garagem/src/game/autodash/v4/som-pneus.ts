// AutoDash V4 — a voz do pneu cantando (o "quando" e o "quanto" saem de som-pneu.ts).
//
// Dono, 26/12, na segunda gravação do filme: "não tem som de pneu mesmo". Medido
// (som-pneus.test.ts): o canto antigo era ruído branco em dois passa-bandas muito estreitos (Q 9 e
// 7), a 0,3 da mixagem: -31 dBFS no carro de lado, uns 20 dB abaixo da trilha, e só o herói tinha
// pneu. A voz daqui é o mesmo ruído em bandas mais largas (a borracha raspando), com um fio de tom
// que treme (o grito: o canto do pneu é quase uma nota que oscila) e um trêmulo rápido (a borracha
// agarra e solta, o "uiiii-i-i"): ~10 dB mais forte no mesmo canto no jogo (MIXAGEM.pneu), e o
// filme sobe mais (realcePneu). Cada carro que vai de lado no filme ganha uma (até `VOZES`), com o
// lado, a distância e o ar comendo os agudos, como o motor de fora.
import { agudosDeFora, ganhoDeFora } from "./som-de-fora"

/**
 * O timbre: Hz da banda grave no canto mais baixo e quanto sobe com a borracha arrastando (Hz por
 * m/s, até `sobeAte`); a segunda banda a `harmonico` × a primeira; os Q das duas; o tom (a nota
 * que treme, ganho e vibrato em cents e Hz) e o trêmulo (Hz e fundura 0..1).
 */
export const VOZ_DO_PNEU = {
  base: 900, sobe: 40, sobeAte: 650, harmonico: 2.06, q: [2.4, 3.5] as const, segunda: 0.6,
  // dono, 26/12: "parece que tá falhando, como se fosse um ABS": o trêmulo quase some e a saída é mais lenta
  tom: { ganho: 0.1, cents: 18, hz: 5 }, tremulo: { hz: 7, fundo: 0.07 }, sobeS: 0.06, soltaS: 0.28,
}

/** Quantos carros de fora cantam ao mesmo tempo (os mais altos). */
export const VOZES = 3

/** Um carro cantando para o ouvido: quanto (0..1), a quantos m/s a borracha arrasta, e onde está. */
export interface PneuDeFora { canta: number; desliza: number; dist: number; lado: number }

/** Uma voz: ruído e tom → ganho do canto → trêmulo → passa-baixa do ar → pan → saída. */
export class VozDoPneu {
  private readonly b1: BiquadFilterNode
  private readonly b2: BiquadFilterNode
  private readonly tom: OscillatorNode
  private readonly canto: GainNode
  private readonly ar: BiquadFilterNode
  private readonly pan: StereoPannerNode | null
  private readonly nos: AudioNode[] = []
  private readonly fontes: AudioScheduledSourceNode[] = []

  private readonly ctx: BaseAudioContext

  constructor(ctx: BaseAudioContext, ruido: AudioBuffer, saida: AudioNode) {
    this.ctx = ctx
    const V = VOZ_DO_PNEU, g = (v: number) => { const x = ctx.createGain(); x.gain.value = v; this.nos.push(x); return x }
    const src = ctx.createBufferSource(); src.buffer = ruido; src.loop = true
    this.b1 = ctx.createBiquadFilter(); this.b1.type = "bandpass"; this.b1.Q.value = V.q[0]; this.b1.frequency.value = V.base
    this.b2 = ctx.createBiquadFilter(); this.b2.type = "bandpass"; this.b2.Q.value = V.q[1]; this.b2.frequency.value = V.base * V.harmonico
    this.canto = g(0)
    src.connect(this.b1).connect(this.canto)
    src.connect(this.b2).connect(g(V.segunda)).connect(this.canto)
    // o fio de tom, com vibrato
    this.tom = ctx.createOscillator(); this.tom.type = "triangle"; this.tom.frequency.value = V.base
    const vib = ctx.createOscillator(); vib.frequency.value = V.tom.hz
    vib.connect(g(V.tom.cents)).connect(this.tom.detune)
    this.tom.connect(g(V.tom.ganho)).connect(this.canto)
    // o trêmulo: o ganho oscila em volta de 1 - fundo/2
    const tremulo = g(1 - V.tremulo.fundo / 2), lfo = ctx.createOscillator(); lfo.frequency.value = V.tremulo.hz
    lfo.connect(g(V.tremulo.fundo / 2)).connect(tremulo.gain)
    this.ar = ctx.createBiquadFilter(); this.ar.type = "lowpass"; this.ar.frequency.value = 18000
    this.pan = typeof ctx.createStereoPanner === "function" ? ctx.createStereoPanner() : null
    this.canto.connect(tremulo).connect(this.ar)
    if (this.pan) this.ar.connect(this.pan).connect(saida)
    else this.ar.connect(saida)
    this.nos.push(this.b1, this.b2, this.ar, ...(this.pan ? [this.pan] : []))
    // começos sorteados: duas vozes juntas não batem em fase
    const t = ctx.currentTime
    src.start(t, Math.random() * Math.max(0.01, ruido.duration - 0.01)); this.tom.start(t); vib.start(t); lfo.start(t)
    this.fontes.push(src, this.tom, vib, lfo)
  }

  /**
   * O canto agora: `nivel` já com a mixagem e a distância (0 cala), `desliza` (m/s) o tom, `agudos`
   * (Hz) o ar, `lado` (-1 esquerda .. 1 direita). Sai rápido (a borracha agarra) e entra mais rápido.
   */
  soar(nivel: number, desliza: number, agudos = 18000, lado = 0) {
    const t = this.ctx.currentTime, V = VOZ_DO_PNEU, f = V.base + Math.min(V.sobeAte, desliza * V.sobe)
    this.canto.gain.setTargetAtTime(nivel, t, nivel > this.canto.gain.value ? V.sobeS : V.soltaS)
    this.b1.frequency.setTargetAtTime(f, t, 0.05)
    this.b2.frequency.setTargetAtTime(f * V.harmonico, t, 0.05)
    this.tom.frequency.setTargetAtTime(f, t, 0.05)
    this.ar.frequency.setTargetAtTime(agudos, t, 0.05)
    this.pan?.pan.setTargetAtTime(Math.max(-1, Math.min(1, lado)) * 0.85, t, 0.05)
  }

  fechar() {
    for (const s of this.fontes) { try { s.stop() } catch { /* já parou */ } s.disconnect() }
    for (const n of this.nos) n.disconnect()
  }
}

/**
 * O nível de cada carro de fora com a mixagem `mix`, na ordem da lista (a voz `k` é sempre do mesmo
 * carro: trocar de voz no meio do canto pularia o lado e o tom). Mais carros que `VOZES`: os mais
 * altos cantam e os outros calam (nível 0). Puro: o teste confere a queda com a distância.
 */
export function vozesDeFora(lista: readonly PneuDeFora[], mix: number): { nivel: number; desliza: number; agudos: number; lado: number }[] {
  const vs = lista.map((p) => ({ nivel: mix * p.canta * ganhoDeFora(p.dist), desliza: p.desliza, agudos: agudosDeFora(p.dist), lado: p.lado }))
  if (vs.length > VOZES) {
    const corte = [...vs].sort((a, b) => b.nivel - a.nivel)[VOZES - 1].nivel
    let sobram = VOZES
    for (const v of vs) { if (v.nivel >= corte && sobram > 0) sobram--; else v.nivel = 0 }
    return vs.filter((v) => v.nivel > 0).concat(vs.filter((v) => v.nivel === 0)).slice(0, VOZES)
  }
  return vs
}
