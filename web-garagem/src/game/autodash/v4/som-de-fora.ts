// AutoDash V4 — o som ouvido de onde a câmera está (dono, 15/12: "os carros tipo F1 antigo ou o
// próprio 787B da Mazda tinham um som que anunciava que estava chegando… o motor ter o som mais
// alto quando visto de fora"; e "o som dos NPCs fica clipando ou abelhudo, a distorção que devia
// acontecer não funciona 100%").
//
// O ouvido é a câmera, não o carro do jogador: de dentro ou atrás do carro nada muda (ele está
// a poucos metros), mas na câmera de TV, no replay e na vitrine (F8) o carro vem de longe, passa
// e vai embora como numa arquibancada:
// - o volume cai com a distância como no ar livre (6 dB a cada vez que a distância dobra), sem
//   o corte rápido de antes, então um carro a 200 m já se ouve chegando;
// - o ar come os agudos de longe (o ronco chega grave e abre quando ele se aproxima);
// - o efeito Doppler pela velocidade com que ele se aproxima da câmera: o tom alto chegando e o
//   que cai de uma vez quando ele passa;
// - o lado no estéreo, pela direita da câmera.
//
// Os rivais passam a usar o mesmo motor gravado do jogador (o AudioBus do motor antigo, com o
// perfil do carro de cada um), no lugar dos osciladores serrilhados que zumbiam.
import { type Camera, Vector3 } from "three"
import type { AudioBus } from "../audio"

const _frente = new Vector3()

/** Medidas do som de fora. */
export const DE_FORA = {
  /** m até onde o volume é o de perto (de dentro, atrás do carro). Daí cai 6 dB a cada dobro. */
  perto: 10,
  /** Hz do passa-baixa com o carro perto, e a distância (m) em que o ar já tirou metade disso. */
  agudos: 18000, ar: 45,
  /** m/s do som; o Doppler fica entre meia e o dobro do tom (passagem a 1.000 km/h não há). */
  som: 343,
  /** m até onde um rival ainda se ouve. */
  alcance: 400,
  /** s da média da velocidade da câmera (sem ela, o tremido do quadro virava Doppler). */
  suaveCamera: 0.5,
  /** m: até `semDoppler` o carro está colado na câmera (atrás, de dentro) e não há Doppler; ele volta todo em `comDoppler`. */
  semDoppler: 4, comDoppler: 10,
}

/** Volume (0..1) pela distância: 1 até `perto`, depois inverso da distância. */
export const ganhoDeFora = (d: number) => (d <= DE_FORA.perto ? 1 : DE_FORA.perto / d)

/** Corte dos agudos (Hz) pela distância: o ar abafa o que vem de longe. */
export const agudosDeFora = (d: number) => DE_FORA.agudos / (1 + Math.max(0, d - DE_FORA.perto) / DE_FORA.ar)

/** Quanto o tom sobe (> 1) ou desce pela velocidade (m/s) com que a fonte se aproxima do ouvido. */
export const doppler = (aproxima: number) => DE_FORA.som / (DE_FORA.som - Math.min(DE_FORA.som / 2, Math.max(-DE_FORA.som, aproxima)))

/** Onde um carro está para o ouvido: m de distância, m/s se aproximando e lado (-1 esquerda .. 1 direita). */
export interface Escuta { dist: number; aproxima: number; lado: number }

/** O que o ouvido precisa saber de um carro: posição e velocidade no mundo (física). */
interface Fonte { x: number; y: number; vx: number; vy: number; psi: number }

/**
 * O ouvido na câmera: a posição e para onde ela olha a cada quadro (física: x, y no chão),
 * com a velocidade dela tirada do quadro anterior (câmera que acompanha o carro: quase nada de
 * Doppler; câmera parada: todo).
 */
export class OuvidoDaCamera {
  x = 0; y = 0
  private vx = 0; private vy = 0
  /** Para onde a câmera olha, no chão. */
  private fx = 1; private fy = 0
  private pronto = false

  /** A câmera do Three neste quadro (`dt` s desde o anterior). Three: (x, altura, -y). */
  passo(pos: { x: number; z: number }, frente: { x: number; z: number }, dt: number) {
    const x = pos.x, y = -pos.z
    if (this.pronto && dt > 0) {
      // um corte de câmera (pulo grande) não é velocidade
      // (dono, 31/12 e 01/01: acima de 170 km/h o som "fica todo clipado bugado"): a câmera anda
      // aos saltos de passo da física (240 Hz) dentro de quadros de outro ritmo, então a diferença
      // de um quadro para o outro oscilava até ±40 m/s a 210 km/h, e o Doppler fazia o motor
      // desafinar 50 a 115 cents a cada quadro. A velocidade agora é a média dos últimos ~0,5 s (o balanço da câmera também sai)
      const vx = (x - this.x) / dt, vy = (y - this.y) / dt
      const k = 1 - Math.exp(-dt / DE_FORA.suaveCamera)
      if (Math.hypot(vx, vy) < 150) { this.vx += (vx - this.vx) * k; this.vy += (vy - this.vy) * k } else { this.vx = 0; this.vy = 0 }
    }
    this.x = x; this.y = y; this.pronto = true
    const n = Math.hypot(frente.x, frente.z)
    if (n > 1e-6) { this.fx = frente.x / n; this.fy = -frente.z / n }
  }

  /** A câmera do jogo neste quadro. */
  daCamera(cam: Camera, dt: number) {
    cam.getWorldDirection(_frente)
    this.passo(cam.position, _frente, dt)
  }

  /** Onde o carro está para o ouvido. */
  de(c: Fonte): Escuta {
    const dx = c.x - this.x, dy = c.y - this.y, d = Math.hypot(dx, dy) || 1e-3
    const ux = dx / d, uy = dy / d, cs = Math.cos(c.psi), sn = Math.sin(c.psi)
    const vx = c.vx * cs - c.vy * sn, vy = c.vx * sn + c.vy * cs
    // aproximando: a velocidade relativa contra a direção do ouvido até ele
    // colado na câmera (atrás do carro, de dentro) não há Doppler: o carro anda com ela
    const junto = Math.min(1, Math.max(0, (d - DE_FORA.semDoppler) / (DE_FORA.comDoppler - DE_FORA.semDoppler)))
    const aproxima = -((vx - this.vx) * ux + (vy - this.vy) * uy) * junto
    // a direita da câmera é (fy, -fx) no chão
    const lado = ux * this.fy - uy * this.fx
    return { dist: d, aproxima, lado }
  }
}

/**
 * A saída de um AudioBus (o motor gravado) passando por um passa-baixa, um volume e o lado no
 * estéreo, antes da caixa de som. O AudioBus é do motor antigo e não muda (só sabe ligar e
 * desligar): a saída dele (o ganho `master`, que som.ts já ajusta por fora) é religada aqui.
 */
export class SaidaDeFora {
  private ctx: AudioContext
  private filtro: BiquadFilterNode
  private ganho: GainNode
  private pan: StereoPannerNode

  /** null se o AudioBus não subiu (sem Web Audio). */
  static de(bus: AudioBus): SaidaDeFora | null {
    const b = bus as unknown as { ctx?: AudioContext | null; master?: GainNode | null }
    return b.ctx && b.master ? new SaidaDeFora(b.ctx, b.master) : null
  }

  private constructor(ctx: AudioContext, master: GainNode) {
    this.ctx = ctx
    this.filtro = ctx.createBiquadFilter(); this.filtro.type = "lowpass"; this.filtro.frequency.value = DE_FORA.agudos; this.filtro.Q.value = 0.5
    this.ganho = ctx.createGain()
    this.pan = ctx.createStereoPanner()
    // o limitador do AudioBus fica de fora com a religação: um igual, depois do volume
    const lim = ctx.createDynamicsCompressor()
    lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.12
    master.disconnect()
    master.connect(this.filtro).connect(this.ganho).connect(this.pan).connect(lim).connect(ctx.destination)
  }

  /** Põe a fonte em `e` (null: de perto, como sempre), com o volume extra `volume`. */
  posicionar(e: Escuta | null, volume = 1) {
    const t = this.ctx.currentTime
    const d = e?.dist ?? 0
    this.ganho.gain.setTargetAtTime(volume * ganhoDeFora(d), t, 0.04)
    this.filtro.frequency.setTargetAtTime(agudosDeFora(d), t, 0.05)
    this.pan.pan.setTargetAtTime(e && d > DE_FORA.perto ? Math.max(-1, Math.min(1, e.lado)) * 0.85 : 0, t, 0.05)
  }
}
