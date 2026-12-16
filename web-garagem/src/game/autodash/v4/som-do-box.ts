// AutoDash V4 — o som da equipe no box (dono, 15/12: "nem tem som quando os mecânicos fazem
// algo"). Gravações de verdade (CC0, BigSoundBank, public/autodash/som/CREDITOS.md): a pistola
// pneumática das rodas e o martelo. O macaco fica mudo (não há gravação boa, e sintetizado
// soava falso).
//
// A equipe avisa o que faz (equipe3d.ts, SomDaEquipe) e o som toca do lugar do carro, ouvido da
// câmera: perto é cheio, e cai pela metade a cada vez que a distância dobra.
import { type Camera, Vector3 } from "three"
import type { SomDaEquipe } from "./equipe3d"

export const SOM_BOX = {
  /** m até onde o volume é cheio, e a partir de onde já não se ouve. */
  perto: 6, alcance: 120,
  volume: { parafusa: 0.55, martela: 0.5 },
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
      }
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
