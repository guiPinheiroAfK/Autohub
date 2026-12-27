// AutoDash V4 — os sons do fim de corrida (estudo 22, frente 7): a rolha, o jato de champanhe e a
// torcida. Não há gravação de rolha nem de jato em public/autodash/som (CREDITOS.md), então os dois
// saem do ruído branco que o SomMotor já tem, contidos (dono: odeia sintetizado feio): a rolha é um
// estalo curto e abafado (ruído numa banda de ~1,5 kHz, 2 ms de ataque e ~45 ms de queda) com um
// "tum" grave e baixinho por baixo; o jato é só um chiado fino (a banda alta do ruído) que perde
// força junto com a pressão da garrafa. A torcida é a de sempre (SomMotor.evento("chegada")).
// Tudo cai com a distância da câmera, como os sons do box.
import type { SomDoFim } from "./fim-de-corrida"
import type { SomMotor } from "./som"

export const SOM_CHAMPANHE = {
  /** m até onde o volume é cheio, e a partir de onde já não se ouve. */
  perto: 6, alcance: 90,
  estouro: { volume: 0.4, hz: 1500, q: 0.9, queda: 0.045, tum: { hz: 150, ate: 85, volume: 0.25, queda: 0.06 } },
  jato: { volume: 0.09, hz: 5200, q: 0.7, entra: 0.08, acaba: 1.1 },
}

/** O que o SomMotor guarda por dentro e os sons daqui usam (o mesmo contexto, a saída de efeitos e o ruído). */
interface PorDentro { ctx?: AudioContext; efeitos?: AudioNode; ruido?: AudioBuffer; mudo?: boolean; emPausa?: boolean }

/** Volume (0..1) pela distância (m) até a câmera. */
export const volumeDoFim = (d: number) => (d >= SOM_CHAMPANHE.alcance ? 0 : d <= SOM_CHAMPANHE.perto ? 1 : SOM_CHAMPANHE.perto / d)

/** Toca um som da cerimônia ouvido de (cx, cz), a câmera no chão do Three. */
export function tocarDoFim(som: SomMotor, s: SomDoFim, cx: number, cz: number) {
  if (s.tipo === "plateia") { som.evento("chegada"); return }
  const d = som as unknown as PorDentro, c = d.ctx, saida = d.efeitos, ruido = d.ruido
  if (!c || !saida || !ruido || d.mudo || d.emPausa) return
  const v = volumeDoFim(Math.hypot(s.x - cx, s.z - cz)) * s.forca
  if (v <= 0.01) return
  const t = c.currentTime, S = SOM_CHAMPANHE
  if (s.tipo === "estouro") {
    const E = S.estouro
    const r = c.createBufferSource(); r.buffer = ruido
    const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = E.hz; f.Q.value = E.q
    const g = c.createGain()
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(E.volume * v, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0005, t + E.queda * 3)
    r.connect(f).connect(g).connect(saida); r.start(t, Math.random()); r.stop(t + E.queda * 3 + 0.02)
    const o = c.createOscillator(), og = c.createGain()
    o.type = "sine"; o.frequency.setValueAtTime(E.tum.hz, t); o.frequency.exponentialRampToValueAtTime(E.tum.ate, t + E.tum.queda)
    og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(E.tum.volume * v, t + 0.004); og.gain.exponentialRampToValueAtTime(0.0005, t + E.tum.queda * 2)
    o.connect(og).connect(saida); o.start(t); o.stop(t + E.tum.queda * 2 + 0.02)
    return
  }
  // o jato: chiado fino que entra rápido e some com a pressão
  const J = S.jato, dur = Math.max(0.3, s.dur)
  const r = c.createBufferSource(); r.buffer = ruido; r.loop = true
  const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = J.hz; f.Q.value = J.q
  const g = c.createGain()
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(J.volume * v, t + J.entra); g.gain.setTargetAtTime(0, t + J.entra, J.acaba)
  r.connect(f).connect(g).connect(saida); r.start(t, Math.random()); r.stop(t + dur)
}
