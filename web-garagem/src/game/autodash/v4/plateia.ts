// AutoDash V4 — o som da plateia (dono, 15/12: "palmas e o som da torcida").
//
// A arquibancada já se mexe (torcida3d.ts): levanta quando um carro passa perto e comemora
// depois da bandeirada. Agora ela também se ouve, de onde a câmera está, com gravações de
// verdade (CC0, BigSoundBank, public/autodash/som/CREDITOS.md). O primeiro som era sintetizado
// e o dono ouviu "vento" no murmúrio e "um monte de peido" nas palmas:
// - **palmas:** o aplauso de 150 pessoas em laço. Baixo quando um carro passa na frente da
//   arquibancada (o mesmo `animo` que a levanta no desenho), cheio na festa (bandeirada, pódio);
// - **aplauso:** na hora da bandeirada, um aplauso forte por cima, que cresce e acaba sozinho.
// Parada e sem carro passando, a arquibancada fica quieta (não há gravação boa de murmúrio).
//
// Volume pela distância da câmera até o lugar ocupado mais perto: perto da arquibancada é
// cheio, e longe vai sumindo (6 dB a cada dobro, como os motores de fora).
import { TORCIDA } from "./torcida3d"

export const PLATEIA = {
  /** m da arquibancada até onde o volume é cheio; daí cai pela metade a cada dobro, e some em `some`. */
  perto: 15, some: 260,
  /** Volumes (antes do volume de efeitos das opções): as palmas com um carro passando e na festa, e o aplauso da bandeirada. */
  passa: 0.16, festa: 0.42, aplauso: 0.5,
  /** s que uma volta do laço cruza com a seguinte (a emenda não se ouve). */
  cruza: 1.2,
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

/** Quanto das palmas tocar (0..1, antes do volume pela distância): baixo com carro passando, cheio na festa. */
export function nivelDasPalmas(o: OuvirPlateia): number {
  const passa = PLATEIA.passa * o.animo * o.animo, festa = PLATEIA.festa * o.festa
  return Math.max(passa, festa)
}

/**
 * A plateia no Web Audio: as palmas em laço (duas cópias que se revezam, cruzando na emenda) e
 * o aplauso da bandeirada. As gravações baixam quando o som abre; sem elas, a plateia fica muda.
 */
export class SomDaPlateia {
  private ctx: AudioContext
  private saida: AudioNode
  private nivel: GainNode
  private palmas: AudioBuffer | null = null
  private aplauso: AudioBuffer | null = null
  /** Quando (ctx.currentTime) a volta seguinte do laço começa. */
  private proxima = 0
  private festaAntes = 0

  constructor(ctx: AudioContext, saida: AudioNode, base: string) {
    this.ctx = ctx; this.saida = saida
    this.nivel = ctx.createGain(); this.nivel.gain.value = 0
    this.nivel.connect(saida)
    const carregar = (arq: string) => fetch(base + arq).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).catch(() => null)
    void carregar("plateia-palmas.mp3").then((b) => { this.palmas = b })
    void carregar("plateia-aplauso.mp3").then((b) => { this.aplauso = b })
  }

  /** Um quadro. `null` (ou `mudo`): tudo cala. */
  quadro(o: OuvirPlateia | null, mudo: boolean) {
    const t = this.ctx.currentTime
    const alvo = o && !mudo ? o.perto * nivelDasPalmas(o) : 0
    this.nivel.gain.setTargetAtTime(alvo, t, alvo > this.nivel.gain.value ? 0.35 : 0.8)
    // o laço: só roda enquanto alguém pode ouvir; cada volta entra antes da outra acabar
    if (this.palmas && alvo > 0.002 && t >= this.proxima - PLATEIA.cruza - 0.1) this.volta(t)
    // a bandeirada: o aplauso forte uma vez, quando a festa começa
    const festa = o?.festa ?? 0
    if (festa > 0.5 && this.festaAntes <= 0.5 && this.aplauso && o && !mudo && o.perto > 0.01) {
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain()
      s.buffer = this.aplauso; g.gain.value = PLATEIA.aplauso * o.perto
      s.connect(g).connect(this.saida); s.start(t)
    }
    this.festaAntes = festa
  }

  /** Uma volta do laço de palmas, de um ponto sorteado, com entrada e saída suaves. */
  private volta(t: number) {
    const b = this.palmas!, C = PLATEIA.cruza, dur = Math.min(b.duration - 0.2, 12)
    const ini = Math.random() * Math.max(0, b.duration - dur - 0.1)
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain()
    s.buffer = b
    const t0 = Math.max(t, this.proxima - C)
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(1, t0 + C)
    g.gain.setValueAtTime(1, t0 + dur - C); g.gain.linearRampToValueAtTime(0, t0 + dur)
    s.connect(g).connect(this.nivel)
    s.start(t0, ini, dur)
    this.proxima = t0 + dur
  }
}
