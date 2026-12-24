// AutoDash V4 — o som da equipe no box (dono, 15/12: "nem tem som quando os mecânicos fazem
// algo"). Gravações de verdade (CC0, BigSoundBank, public/autodash/som/CREDITOS.md): a pistola
// pneumática das rodas e o martelo. O macaco fica mudo (não há gravação boa, e sintetizado
// soava falso). O abastecimento (dono, 24/12) é sintetizado: o borbulhar da gasolina entrando
// (ruído grave, filtrado, que pulsa como bolha) e o clique duplo do engate quando o bico solta.
//
// A equipe avisa o que faz (equipe3d.ts, SomDaEquipe) e o som toca do lugar do carro, ouvido da
// câmera: perto é cheio, e cai pela metade a cada vez que a distância dobra.
import { type Camera, Vector3 } from "three"
import type { SomDaEquipe } from "./equipe3d"

export const SOM_BOX = {
  /** m até onde o volume é cheio, e a partir de onde já não se ouve. */
  perto: 6, alcance: 120,
  volume: { parafusa: 0.55, martela: 0.5, abastece: 0.32, solta: 0.5 },
  /**
   * O borbulhar: o ruído passa num filtro de banda grave (Hz) e o volume pulsa `bolhas` vezes por
   * segundo, um tanto sorteado; entra e sai em `rampa` s. O clique: dois estalos (o engate
   * abrindo e o bico saindo), `entre` s um do outro.
   */
  bomba: { hz: 420, q: 1.4, grave: 160, bolhas: 7, rampa: 0.25 },
  clique: { hz: 2300, entre: 0.09, dura: 0.035 },
  /** Trechos (s) de cada rajada da pistola e de cada martelada na gravação. */
  rajadas: [[0.1, 0.95], [2.25, 3.0], [4.05, 4.9], [6.15, 7.15], [8.25, 9.2]] as const,
  batidas: [0.0, 1.1, 2.1, 3.1, 4.2, 5.5] as const,
  /** s de cada martelada (o resto do toque da bigorna some antes da próxima). */
  batida: 0.7,
}

/** Volume (0..1) pela distância (m) do barulho até a câmera. */
export const volumeDoBox = (d: number) => (d >= SOM_BOX.alcance ? 0 : d <= SOM_BOX.perto ? 1 : SOM_BOX.perto / d)

/** O ouvido: a câmera do Three (posição e para onde olha, no chão). */
export interface Ouvido { x: number; z: number; fx: number; fz: number }

const _olha = new Vector3()
/** O ouvido na câmera deste quadro. */
export function ouvidoDaCamera(cam: Camera): Ouvido {
  cam.getWorldDirection(_olha)
  return { x: cam.position.x, z: cam.position.z, fx: _olha.x, fz: _olha.z }
}

export class SomDoBox {
  private ctx: AudioContext
  private saida: AudioNode
  private pistola: AudioBuffer | null = null
  private martelo: AudioBuffer | null = null
  /** 2 s de ruído branco, feito uma vez: a bomba e o clique saem dele. */
  private ruido: AudioBuffer | null = null

  constructor(ctx: AudioContext, saida: AudioNode, base: string) {
    this.ctx = ctx; this.saida = saida
    // baixa quando o jogo abre o som; sem a gravação (rede, navegador antigo) fica mudo
    const carregar = (arq: string) => fetch(base + arq).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).catch(() => null)
    void carregar("box-parafusadeira.mp3").then((b) => { this.pistola = b })
    void carregar("box-martelo.mp3").then((b) => { this.martelo = b })
  }

  /** Toca os barulhos da equipe deste quadro, de onde cada um vem para a câmera. */
  tocar(sons: readonly SomDaEquipe[], ouvido: Ouvido, mudo: boolean) {
    if (mudo) return
    for (const s of sons) {
      // física (x, y) é Three (x, -z)
      const dx = s.x - ouvido.x, dz = -s.y - ouvido.z, d = Math.hypot(dx, dz)
      const v = volumeDoBox(d)
      if (v < 0.01) continue
      // a direita da câmera no chão é (-fz, fx)
      const n = Math.hypot(ouvido.fx, ouvido.fz) || 1, lado = d > 1 ? (dx * -ouvido.fz + dz * ouvido.fx) / (n * d) : 0
      if (s.tipo === "parafusa" && this.pistola) {
        // as quatro pistolas juntas: duas rajadas sorteadas, uma um tico depois da outra
        for (const atraso of [0, 0.06 + Math.random() * 0.08]) {
          const [a, b] = SOM_BOX.rajadas[Math.floor(Math.random() * SOM_BOX.rajadas.length)]
          this.trecho(this.pistola, a, b - a, SOM_BOX.volume.parafusa * v * (atraso ? 0.7 : 1), lado, atraso, 0.95 + Math.random() * 0.1)
        }
      } else if (s.tipo === "martela" && this.martelo) {
        const a = SOM_BOX.batidas[Math.floor(Math.random() * SOM_BOX.batidas.length)]
        this.trecho(this.martelo, a, SOM_BOX.batida, SOM_BOX.volume.martela * v, lado, 0, 0.92 + Math.random() * 0.16)
      } else if (s.tipo === "abastece" && s.dur && s.dur > 0.05) this.borbulhar(s.dur, SOM_BOX.volume.abastece * v, lado)
      else if (s.tipo === "solta") this.clicar(SOM_BOX.volume.solta * v, lado)
    }
  }

  /** O ruído branco (feito na primeira vez que a bomba ou o clique tocam). */
  private ruidoBranco(): AudioBuffer {
    if (this.ruido) return this.ruido
    const c = this.ctx, b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0)
    for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1
    return (this.ruido = b)
  }

  /**
   * A gasolina entrando por `dur` s: o ruído numa banda grave, mais um ronco ainda mais baixo
   * (o fluxo no tubo), e o volume pulsando em bolhas (um oscilador lento soma ao ganho, com o
   * ritmo um tanto sorteado para não soar máquina). Os nós somem sozinhos quando o som acaba.
   */
  private borbulhar(dur: number, vol: number, lado: number) {
    const c = this.ctx, B = SOM_BOX.bomba, t = c.currentTime, fim = t + dur
    const src = c.createBufferSource(); src.buffer = this.ruidoBranco(); src.loop = true
    const banda = c.createBiquadFilter(); banda.type = "bandpass"; banda.frequency.value = B.hz * (0.9 + Math.random() * 0.2); banda.Q.value = B.q
    const ronco = c.createBiquadFilter(); ronco.type = "lowpass"; ronco.frequency.value = B.grave
    const bolha = c.createGain(); bolha.gain.value = 0.6
    const lfo = c.createOscillator(), fundo = c.createGain(); lfo.type = "triangle"; lfo.frequency.value = B.bolhas * (0.85 + Math.random() * 0.3); fundo.gain.value = 0.4
    lfo.connect(fundo).connect(bolha.gain)
    const env = c.createGain(), p = c.createStereoPanner()
    p.pan.value = Math.max(-0.9, Math.min(0.9, lado))
    const r = Math.min(B.rampa, dur / 3)
    env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(vol, t + r)
    env.gain.setValueAtTime(vol, fim - r); env.gain.linearRampToValueAtTime(0, fim)
    src.connect(banda).connect(bolha)
    src.connect(ronco).connect(bolha)
    bolha.connect(env).connect(p).connect(this.saida)
    src.start(t, Math.random() * 1.5); src.stop(fim + 0.05)
    lfo.start(t); lfo.stop(fim + 0.05)
  }

  /** O clique do engate: dois estalos curtos e agudos (ruído num filtro de banda alta). */
  private clicar(vol: number, lado: number) {
    const c = this.ctx, K = SOM_BOX.clique, p = c.createStereoPanner()
    p.pan.value = Math.max(-0.9, Math.min(0.9, lado))
    p.connect(this.saida)
    for (const [atraso, forca, tom] of [[0, 1, 1], [K.entre, 0.7, 0.8]] as const) {
      const t = c.currentTime + atraso
      const src = c.createBufferSource(); src.buffer = this.ruidoBranco()
      const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = K.hz * tom; f.Q.value = 3
      const g = c.createGain()
      g.gain.setValueAtTime(vol * forca, t); g.gain.exponentialRampToValueAtTime(0.001, t + K.dura)
      src.connect(f).connect(g).connect(p)
      src.start(t, Math.random()); src.stop(t + K.dura + 0.01)
    }
  }

  private trecho(buf: AudioBuffer, ini: number, dur: number, vol: number, lado: number, atraso: number, tom: number) {
    const c = this.ctx, t = c.currentTime + atraso
    const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner()
    s.buffer = buf; s.playbackRate.value = tom
    p.pan.value = Math.max(-0.9, Math.min(0.9, lado))
    const real = dur / tom
    g.gain.setValueAtTime(vol, t); g.gain.setValueAtTime(vol, t + real * 0.85); g.gain.linearRampToValueAtTime(0, t + real)
    s.connect(g).connect(p).connect(this.saida)
    s.start(t, ini, dur)
  }
}
