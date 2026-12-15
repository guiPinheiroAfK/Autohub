// AutoDash V4 — o som da plateia (dono, 15/12: "palmas e o som da torcida").
//
// A arquibancada já se mexe (torcida3d.ts): levanta quando um carro passa perto e comemora
// depois da bandeirada. Agora ela também se ouve, de onde a câmera está:
// - **murmúrio:** o burburinho de muita gente, um ruído na faixa da voz que oscila devagar.
//   Baixo, só perto da arquibancada;
// - **vibração:** o "uuuh" que cresce quando um carro passa na frente dela (o mesmo `animo`
//   que levanta a torcida no desenho);
// - **palmas:** depois da bandeirada e no pódio, muitas palmas soltas, cada uma um estalo
//   curto em hora sorteada (como gente batendo palma, sem ritmo junto).
//
// Volume pela distância da câmera até o lugar ocupado mais perto: perto da arquibancada é
// cheio, e longe vai sumindo (6 dB a cada dobro, como os motores de fora).
import { TORCIDA } from "./torcida3d"

export const PLATEIA = {
  /** m da arquibancada até onde o volume é cheio; daí cai pela metade a cada dobro, e some em `some`. */
  perto: 15, some: 260,
  /** Palmas por segundo com a festa toda (a arquibancada inteira, ouvida de perto). */
  palmas: 38,
  /** Volumes (antes do volume de efeitos das opções). */
  murmurio: 0.05, vibracao: 0.2, palma: 0.16,
}

/** Volume (0..1) pela distância da câmera à arquibancada. */
export function pertoDaPlateia(d: number): number {
  if (d >= PLATEIA.some) return 0
  const g = d <= PLATEIA.perto ? 1 : PLATEIA.perto / d
  // nos últimos 30% do alcance some aos poucos, sem degrau
  const borda = Math.min(1, (PLATEIA.some - d) / (PLATEIA.some * 0.3))
  return g * borda
}

/** Quanto a arquibancada em `sLugar` (m na pista) vibra com os carros em `sCarros`: 1 perto (como a torcida levanta), 0 longe. */
export function animoDaPlateia(sLugar: number, sCarros: readonly number[], comprimento: number): number {
  let a = 0
  for (const s of sCarros) {
    let d = Math.abs(s - sLugar) % comprimento
    d = Math.min(d, comprimento - d)
    a = Math.max(a, Math.min(1, Math.max(0, (TORCIDA.longe - d) / (TORCIDA.longe - TORCIDA.perto))))
  }
  return a
}

/** O que o som precisa saber da plateia neste quadro. */
export interface OuvirPlateia {
  /** Volume pela distância (pertoDaPlateia). */
  perto: number
  /** 0..1: carro passando na frente dela. */
  animo: number
  /** 0..1: depois da bandeirada e no pódio. */
  festa: number
}

/**
 * A plateia no Web Audio: o murmúrio e a vibração são laços de ruído filtrado (nascem uma vez);
 * as palmas são estalos curtos pré-gravados, tocados em horas sorteadas.
 */
export class SomDaPlateia {
  private ctx: AudioContext
  private saida: AudioNode
  private murmurio: GainNode
  private vibracao: GainNode
  private vibraBanda: BiquadFilterNode
  private estalos: AudioBuffer[]
  private devendo = 0

  constructor(ctx: AudioContext, saida: AudioNode, ruido: AudioBuffer) {
    this.ctx = ctx; this.saida = saida
    const laco = () => { const s = ctx.createBufferSource(); s.buffer = ruido; s.loop = true; s.start(0, Math.random() * ruido.duration); return s }
    // murmúrio: banda da voz (500 Hz–2 kHz) com um tremor lento no volume (gente conversando)
    const mb = ctx.createBiquadFilter(); mb.type = "bandpass"; mb.frequency.value = 900; mb.Q.value = 0.6
    const tremor = ctx.createGain(); tremor.gain.value = 0.75
    const lfo = ctx.createOscillator(), lfoG = ctx.createGain(); lfo.frequency.value = 0.7; lfoG.gain.value = 0.25
    lfo.connect(lfoG).connect(tremor.gain); lfo.start()
    this.murmurio = ctx.createGain(); this.murmurio.gain.value = 0
    laco().connect(mb).connect(tremor).connect(this.murmurio).connect(saida)
    // vibração: o "uuuh", mais grave e cheio, que abre (a banda sobe) com o ânimo
    this.vibraBanda = ctx.createBiquadFilter(); this.vibraBanda.type = "bandpass"; this.vibraBanda.frequency.value = 550; this.vibraBanda.Q.value = 1.1
    this.vibracao = ctx.createGain(); this.vibracao.gain.value = 0
    laco().connect(this.vibraBanda).connect(this.vibracao).connect(saida)
    // palmas: 6 estalos de ~40 ms (ruído com ataque seco e queda rápida, banda de 1 a 2,5 kHz)
    const sr = ctx.sampleRate
    this.estalos = [0, 1, 2, 3, 4, 5].map((k) => {
      const len = Math.floor(sr * 0.045), b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0)
      const f = 1000 + k * 280, r = Math.exp(-2 * Math.PI * 220 / sr)
      // ressonador de 2 polos na frequência da mão (o "ploc" de cada palma)
      let y1 = 0, y2 = 0, pico = 0
      const c = 2 * r * Math.cos(2 * Math.PI * f / sr)
      for (let i = 0; i < len; i++) {
        const t = i / sr, x = (Math.random() * 2 - 1) * Math.exp(-t / (0.006 + 0.002 * (k % 3)))
        const y = x + c * y1 - r * r * y2
        y2 = y1; y1 = y; d[i] = y; pico = Math.max(pico, Math.abs(y))
      }
      for (let i = 0; i < len; i++) d[i] /= pico || 1
      return b
    })
  }

  /** Um quadro. `null` (ou `mudo`): tudo cala. */
  quadro(o: OuvirPlateia | null, dt: number, mudo: boolean) {
    const t = this.ctx.currentTime, P = PLATEIA
    const perto = o && !mudo ? o.perto : 0, animo = o ? Math.max(o.animo, o.festa * 0.8) : 0
    this.murmurio.gain.setTargetAtTime(P.murmurio * perto * (1 - 0.5 * animo), t, 0.3)
    this.vibracao.gain.setTargetAtTime(P.vibracao * perto * animo * animo, t, animo > 0.1 ? 0.25 : 0.6)
    this.vibraBanda.frequency.setTargetAtTime(450 + 350 * animo, t, 0.4)
    // palmas: o número delas neste quadro é sorteado pela taxa (com a sobra para o próximo)
    if (!o || mudo || o.festa < 0.05 || perto < 0.01) { this.devendo = 0; return }
    this.devendo += P.palmas * o.festa * Math.min(1, 0.4 + perto) * Math.min(dt, 0.1)
    let n = Math.floor(this.devendo)
    this.devendo -= n
    n = Math.min(n, 8)
    for (let k = 0; k < n; k++) {
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain()
      s.buffer = this.estalos[Math.floor(Math.random() * this.estalos.length)]
      s.playbackRate.value = 0.85 + Math.random() * 0.35
      // umas palmas mais perto (fortes), a maioria longe (fracas)
      g.gain.value = P.palma * perto * (0.25 + 0.75 * Math.random() ** 2)
      s.connect(g).connect(this.saida)
      s.start(t + Math.random() * Math.min(dt, 0.1))
    }
  }
}
