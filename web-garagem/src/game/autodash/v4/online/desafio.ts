// AutoDash V4 — o desafio dentro do jogo: o fantasma do amigo fica aqui, separado de
// `mundo.fantasma` (que é o seu recorde e é gravado; 03-lobby.md, "Armadilhas"). Daqui saem a
// pose do amigo, o delta contra ele e as frases no HUD. Nada daqui grava recorde, medalha
// nem histórico.
import { formatar } from "../hud"
import { FANTASMA_HZ, type Fantasma, type Mundo, poseDoFantasma, tempoDaVolta } from "../mundo"
import type { Desafio } from "./fantasma-amigo"

/** Diferença para o fantasma `f` no mesmo ponto da pista (s, > 0 = você está atrás). */
export function deltaContra(f: Fantasma, w: Mundo): number | null {
  const tv = tempoDaVolta(w)
  if (tv === null || tv < 1) return null
  const s = w.proj.s
  let lo = 0, hi = f.s.length - 1
  if (hi < 1 || f.s[hi] < s) return null
  while (lo < hi) { const m = (lo + hi) >> 1; if (f.s[m] < s) lo = m + 1; else hi = m }
  return tv - lo / FANTASMA_HZ
}

export class DesafioNoJogo {
  readonly d: Desafio
  /** Resultado da última volta válida contra o amigo (fica uns segundos na tela). */
  private fim: { dif: number; t: number } | null = null
  /** Melhor diferença (s) desta visita: < 0 = já bateu. */
  melhorDif: number | null = null

  constructor(d: Desafio) { this.d = d }

  pose(w: Mundo) {
    const tv = tempoDaVolta(w)
    return tv === null ? null : poseDoFantasma(this.d.fantasma, tv)
  }

  /** Chamado quando uma volta fecha. */
  fechouVolta(w: Mundo) {
    if (w.ultima === null || !w.ultimaValida) return
    const dif = w.ultima - this.d.tempo
    this.fim = { dif, t: w.t }
    if (this.melhorDif === null || dif < this.melhorDif) this.melhorDif = dif
  }

  /** Faixa do desafio por cima do HUD (mesma escala do HUD: 960×540). */
  desenhar(x: CanvasRenderingContext2D, W: number, H: number, w: Mundo, ligado: boolean) {
    const s = H / 540, L = W / s
    x.save(); x.scale(s, s)
    x.textAlign = "center"; x.shadowColor = "rgba(0,0,0,.7)"; x.shadowBlur = 6
    x.font = "bold 13px system-ui"; x.fillStyle = "#c4b5fd"
    x.fillText(`DESAFIO · ${this.d.nome.toUpperCase()} · ${formatar(this.d.tempo)}${this.melhorDif !== null && this.melhorDif < 0 ? " · BATIDO" : ""}`, L / 2, 20)
    const dl = ligado ? deltaContra(this.d.fantasma, w) : null
    if (dl !== null) {
      x.font = "bold 26px ui-monospace, monospace"; x.fillStyle = dl <= 0 ? "#4ade80" : "#f87171"
      x.fillText(`${dl > 0 ? "+" : "−"}${Math.abs(dl).toFixed(2).replace(".", ",")}`, L / 2, 48)
      x.font = "bold 11px system-ui"; x.fillStyle = "#e5e7eb"; x.fillText(`vs ${this.d.nome}`, L / 2, 62)
    }
    if (this.fim && w.t - this.fim.t < 4) {
      const { dif } = this.fim, n = Math.abs(dif).toFixed(2).replace(".", ",")
      x.font = "bold 24px system-ui"; x.fillStyle = dif < 0 ? "#4ade80" : "#fbbf24"
      x.fillText(dif < 0 ? `Bateu o ${this.d.nome} por ${n} s!` : `Faltou ${n} s para o ${this.d.nome}`, L / 2, 388)
      if (dif < 0) { x.font = "bold 13px system-ui"; x.fillStyle = "#e5e7eb"; x.fillText("Aperte 2 para devolver o desafio", L / 2, 410) }
    }
    x.restore()
  }
}
