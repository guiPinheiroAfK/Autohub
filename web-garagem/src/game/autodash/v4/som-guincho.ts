// AutoDash V4 — o som do guincho (dono, 24/12: "o guincho tem que seguir a vida real"). Tudo
// sintetizado, como o abastecimento do som-do-box.ts (sem gravação baixada):
// - o diesel: duas serras desafinadas no giro do motor (4 cilindros: 2 explosões por volta),
//   num filtro grave que abre com o pé no gás, e um pouco de ruído de escape;
// - o bipe de ré: 1 kHz, meio segundo ligado e meio desligado, enquanto ele anda de ré;
// - o guincho elétrico: o zumbido do motor (serra a ~140 Hz num filtro de banda) puxando o cabo;
// - a hidráulica da plataforma: ruído grave de bomba, filtrado;
// - corrente e catraca (as cintas, o gancho, o portão de enrolar): estalos curtos e metálicos.
//
// Cada caminhão tem a sua voz, criada quando ele aparece e solta quando some. O volume cai com a
// distância até a câmera (como o box) e o som vai para o lado de onde vem.
import type { SomDoGuincho } from "./resgate3d"
import type { Ouvido } from "./som-do-box"

export const SOM_GUINCHO = {
  /** m até onde o volume é cheio, e a partir de onde já não se ouve. */
  perto: 8, alcance: 220,
  volume: { diesel: 0.2, escape: 0.06, bipe: 0.12, guincho: 0.1, hidraulica: 0.08, porta: 0.07, batida: 0.22 },
  /** Hz do bipe e o ritmo dele (vezes por segundo). */
  bipe: { hz: 1040, ritmo: 1.1 },
  /** Hz do zumbido do guincho elétrico e da bomba hidráulica. */
  guincho: 140, hidraulica: 95,
}

/** Volume (0..1) pela distância (m) do caminhão até a câmera. */
export const volumeDoGuincho = (d: number) => (d >= SOM_GUINCHO.alcance ? 0 : d <= SOM_GUINCHO.perto ? 1 : Math.min(1, (SOM_GUINCHO.perto / d) * (1 - d / SOM_GUINCHO.alcance) * 1.1))

/** Hz da explosão do diesel no giro (rpm): 4 cilindros, duas por volta. */
export const hzDoDiesel = (rpm: number) => (Math.max(500, rpm) / 60) * 2

interface Voz {
  ganho: GainNode; pan: StereoPannerNode
  diesel: OscillatorNode; diesel2: OscillatorNode; filtro: BiquadFilterNode; dieselG: GainNode; escapeG: GainNode
  bipe: OscillatorNode; bipeG: GainNode
  guincho: OscillatorNode; guinchoG: GainNode
  hidraulicaG: GainNode; portaG: GainNode
  fontes: AudioScheduledSourceNode[]
  visto: boolean
}

export class SomDosGuinchos {
  private ctx: AudioContext
  private saida: AudioNode
  private vozes = new Map<number, Voz>()
  /** 2 s de ruído branco, feito uma vez: escape, hidráulica, porta e estalos saem dele. */
  private ruido: AudioBuffer

  constructor(ctx: AudioContext, saida: AudioNode) {
    this.ctx = ctx; this.saida = saida
    const n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0)
    for (let k = 0; k < n; k++) d[k] = Math.random() * 2 - 1
    this.ruido = b
  }

  /** Toca os caminhões deste quadro, de onde cada um está para a câmera. */
  tocar(sons: readonly SomDoGuincho[], ouvido: Ouvido, mudo: boolean) {
    const t = this.ctx.currentTime, V = SOM_GUINCHO.volume
    for (const v of this.vozes.values()) v.visto = false
    for (const s of sons) {
      const v = this.vozes.get(s.id) ?? this.criar(s.id)
      v.visto = true
      // a física (x, y) no Three é (x, -y); a câmera olha para (fx, fz)
      const dx = s.x - ouvido.x, dz = -s.y - ouvido.z, d = Math.hypot(dx, dz)
      const vol = mudo ? 0 : volumeDoGuincho(d)
      const l = Math.hypot(ouvido.fx, ouvido.fz) || 1, dir = d > 0.5 ? (ouvido.fx * dz - ouvido.fz * dx) / (l * d) : 0
      v.ganho.gain.setTargetAtTime(vol, t, 0.08)
      v.pan.pan.setTargetAtTime(Math.max(-0.85, Math.min(0.85, dir)), t, 0.08)
      const ligado = s.rpm > 0
      const hz = hzDoDiesel(s.rpm)
      v.diesel.frequency.setTargetAtTime(hz, t, 0.05)
      v.diesel2.frequency.setTargetAtTime(hz * 1.503, t, 0.05)
      v.filtro.frequency.setTargetAtTime(220 + 700 * s.carga + hz * 2, t, 0.08)
      v.dieselG.gain.setTargetAtTime(ligado ? V.diesel * (0.55 + 0.45 * s.carga) : 0, t, 0.15)
      v.escapeG.gain.setTargetAtTime(ligado ? V.escape * (0.4 + s.carga) : 0, t, 0.15)
      // o bipe: liga e desliga no ritmo, só de ré andando
      const bipa = s.re && Math.floor(t * SOM_GUINCHO.bipe.ritmo * 2) % 2 === 0
      v.bipeG.gain.setTargetAtTime(bipa ? V.bipe : 0, t, 0.01)
      v.guinchoG.gain.setTargetAtTime(s.guincho ? V.guincho : 0, t, 0.12)
      v.guincho.frequency.setTargetAtTime(s.guincho ? SOM_GUINCHO.guincho * 1.15 : SOM_GUINCHO.guincho * 0.7, t, 0.4)
      v.hidraulicaG.gain.setTargetAtTime(s.hidraulica ? V.hidraulica : 0, t, 0.15)
      v.portaG.gain.setTargetAtTime(s.porta ? V.porta : 0, t, 0.1)
      for (let k = 0; k < Math.min(3, s.batidas); k++) this.estalo(v, t + k * 0.07)
    }
    // quem sumiu (foi para o galpão, corrida nova): a voz se apaga e é solta
    for (const [id, v] of this.vozes) if (!v.visto) { this.soltar(v); this.vozes.delete(id) }
  }

  /** Para tudo (corrida nova, jogo fechado). */
  calar() { for (const v of this.vozes.values()) this.soltar(v); this.vozes.clear() }

  private criar(id: number): Voz {
    const c = this.ctx, ganho = c.createGain(), pan = c.createStereoPanner()
    ganho.gain.value = 0
    ganho.connect(pan).connect(this.saida)
    const fontes: AudioScheduledSourceNode[] = []
    const osc = (tipo: OscillatorType, hz: number, destino: AudioNode) => { const o = c.createOscillator(); o.type = tipo; o.frequency.value = hz; o.connect(destino); o.start(); fontes.push(o); return o }
    const ruido = (tipo: BiquadFilterType, hz: number, q: number, destino: AudioNode) => {
      const r = c.createBufferSource(); r.buffer = this.ruido; r.loop = true; r.loopStart = Math.random()
      const f = c.createBiquadFilter(); f.type = tipo; f.frequency.value = hz; f.Q.value = q
      r.connect(f).connect(destino); r.start(); fontes.push(r)
    }
    const g = () => { const n = c.createGain(); n.gain.value = 0; n.connect(ganho); return n }
    const dieselG = g(), filtro = c.createBiquadFilter()
    filtro.type = "lowpass"; filtro.Q.value = 2.2; filtro.connect(dieselG)
    const diesel = osc("sawtooth", 46, filtro), diesel2 = osc("square", 69, filtro)
    const escapeG = g(); ruido("lowpass", 260, 0.8, escapeG)
    const bipeG = g(), bipe = osc("square", SOM_GUINCHO.bipe.hz, bipeG)
    const guinchoG = g(), bp = c.createBiquadFilter()
    bp.type = "bandpass"; bp.frequency.value = SOM_GUINCHO.guincho * 3; bp.Q.value = 1.5; bp.connect(guinchoG)
    const guincho = osc("sawtooth", SOM_GUINCHO.guincho, bp)
    const hidraulicaG = g(); ruido("bandpass", SOM_GUINCHO.hidraulica * 4, 3, hidraulicaG); osc("triangle", SOM_GUINCHO.hidraulica, hidraulicaG)
    const portaG = g(); ruido("bandpass", 520, 1.2, portaG)
    const v: Voz = { ganho, pan, diesel, diesel2, filtro, dieselG, escapeG, bipe, bipeG, guincho, guinchoG, hidraulicaG, portaG, fontes, visto: true }
    this.vozes.set(id, v)
    return v
  }

  /** Um estalo de corrente ou de catraca: ruído agudo em 40 ms, com um "tim" metálico. */
  private estalo(v: Voz, t: number) {
    const c = this.ctx, r = c.createBufferSource(), f = c.createBiquadFilter(), e = c.createGain()
    r.buffer = this.ruido
    f.type = "bandpass"; f.frequency.value = 2600 + Math.random() * 1800; f.Q.value = 6
    e.gain.setValueAtTime(SOM_GUINCHO.volume.batida, t)
    e.gain.exponentialRampToValueAtTime(0.001, t + 0.05 + Math.random() * 0.04)
    r.connect(f).connect(e).connect(v.ganho)
    r.start(t, Math.random() * 1.5, 0.12)
  }

  private soltar(v: Voz) {
    const t = this.ctx.currentTime
    v.ganho.gain.setTargetAtTime(0, t, 0.1)
    for (const f of v.fontes) { try { f.stop(t + 0.5) } catch { /* já parou */ } }
    setTimeout(() => v.ganho.disconnect(), 700)
  }
}
