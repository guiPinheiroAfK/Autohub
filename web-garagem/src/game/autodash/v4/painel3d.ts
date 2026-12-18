// O painel de instrumentos da cabine (dono, 16/12: "por dentro do carro, acho que é bom deixar
// como um carro de verdade: RPM, velocidade, etc"). Uma tela atrás do volante, iluminada como um
// painel de verdade: o conta-giros em arco com a faixa vermelha antes do corte, a velocidade
// digital, a marcha, as luzes de troca (acendem do verde ao vermelho e piscam no corte) e as
// luzes do ABS e do controle de tração (acendem quando cortam). Tudo vem do próprio carro;
// redesenha só com a cabine à vista e no máximo 30 vezes por segundo.

import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from "three"
import { type Carro, velocidade } from "./carro"

export const PAINEL = {
  /** px da tela e m do painel no carro. */
  w: 512, h: 224, largura: 0.26,
  /** s entre redesenhos. */
  passo: 1 / 30,
  /** Luzes de troca: quantas e a fração do corte em que a primeira acende. */
  luzes: 10, luzDe: 0.72,
}

/**
 * O jeito dos instrumentos de cada carro (cabine3d.ts): o conta-giros de ponteiro em arco ou a
 * barra digital de corrida, e a cor da luz (ponteiro, barra e a marcha).
 */
export interface TemaPainel { estilo: "arco" | "barra"; luz: string }
export const TEMA_PADRAO: TemaPainel = { estilo: "arco", luz: "#f97316" }

/** O que o painel mostra (o que mudou desde o último desenho decide se redesenha). */
export interface LeituraPainel { rpm: number; corte: number; kmh: number; marcha: string; abs: boolean; tc: boolean; pisca: boolean }

export function lerPainel(c: Carro, t: number): LeituraPainel {
  const cb = c.cambio, m = c.def.motor
  const marcha = cb.re ? "R" : cb.embreagem && velocidade(c) < 0.5 ? "N" : String(cb.marcha)
  const freando = c.ax < -2
  return {
    rpm: cb.rpm, corte: m.rpmCorte, kmh: Math.round(velocidade(c) * 3.6), marcha,
    abs: c.ajudou && freando, tc: c.ajudou && !freando,
    pisca: cb.rpm > m.rpmCorte * 0.985 && Math.floor(t * 8) % 2 === 0,
  }
}

/** Quantas luzes de troca acendem no giro `rpm` (0 a `PAINEL.luzes`). */
export function luzesAcesas(rpm: number, corte: number): number {
  const f = (rpm / corte - PAINEL.luzDe) / (0.97 - PAINEL.luzDe)
  return Math.max(0, Math.min(PAINEL.luzes, Math.ceil(f * PAINEL.luzes)))
}

export class PainelDeBordo {
  readonly malha: Mesh
  private ctx: CanvasRenderingContext2D | null = null
  private tex: CanvasTexture | null = null
  private espera = 0
  private antes = ""

  private readonly tema: TemaPainel

  constructor(tema: TemaPainel = TEMA_PADRAO) {
    this.tema = tema
    const g = new PlaneGeometry(PAINEL.largura, (PAINEL.largura * PAINEL.h) / PAINEL.w)
    const mat = new MeshBasicMaterial({ color: 0x111317 })
    if (typeof document !== "undefined") {
      const cv = document.createElement("canvas"); cv.width = PAINEL.w; cv.height = PAINEL.h
      this.ctx = cv.getContext?.("2d") ?? null
      if (this.ctx && typeof this.ctx.arc === "function") {
        this.tex = new CanvasTexture(cv); this.tex.colorSpace = SRGBColorSpace
        mat.map = this.tex; mat.color.set(0xffffff)
      } else this.ctx = null
    }
    this.malha = new Mesh(g, mat)
  }

  /** O passo do desenho: redesenha se passou o `PAINEL.passo` e algo mudou. */
  atualizar(c: Carro, t: number, dt: number) {
    if (!this.ctx || !this.tex) return
    this.espera -= dt
    if (this.espera > 0) return
    this.espera = PAINEL.passo
    const l = lerPainel(c, t), chave = [Math.round(l.rpm / 25), l.kmh, l.marcha, l.abs, l.tc, l.pisca].join()
    if (chave === this.antes) return
    this.antes = chave
    desenharPainel(this.ctx, l, this.tema)
    this.tex.needsUpdate = true
  }
}

/** Desenha o painel no canvas (PAINEL.w × PAINEL.h). */
export function desenharPainel(x: CanvasRenderingContext2D, l: LeituraPainel, tema: TemaPainel = TEMA_PADRAO) {
  const W = PAINEL.w, H = PAINEL.h
  x.fillStyle = "#07080a"; x.fillRect(0, 0, W, H)
  if (tema.estilo === "barra") { desenharBarra(x, l, tema.luz); return }
  // as luzes de troca, em cima
  const n = luzesAcesas(l.rpm, l.corte), lw = 34, x0 = (W - PAINEL.luzes * (lw + 6)) / 2
  for (let k = 0; k < PAINEL.luzes; k++) {
    const cor = k < 4 ? "#22c55e" : k < 7 ? "#f59e0b" : k < 9 ? "#ef4444" : "#3b82f6"
    const acesa = l.pisca ? true : k < n
    x.fillStyle = acesa ? (l.pisca ? "#3b82f6" : cor) : "#1a1c20"
    x.fillRect(x0 + k * (lw + 6), 8, lw, 12)
  }
  // o conta-giros: arco de 240° à esquerda, de mil em mil, vermelho nos últimos 12%
  const cx = 118, cy = 132, r = 82, a0 = Math.PI * 0.75, a1 = Math.PI * 2.25
  const topo = Math.ceil(l.corte / 1000) * 1000, ang = (rpm: number) => a0 + (a1 - a0) * Math.min(1.02, rpm / topo)
  x.lineWidth = 8
  x.strokeStyle = "#2a2d33"; x.beginPath(); x.arc(cx, cy, r, a0, a1); x.stroke()
  x.strokeStyle = "#dc2626"; x.beginPath(); x.arc(cx, cy, r, ang(l.corte * 0.88), ang(topo)); x.stroke()
  x.fillStyle = "#cbd5e1"; x.font = "bold 15px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"
  x.strokeStyle = "#cbd5e1"; x.lineWidth = 2
  for (let k = 0; k <= topo / 1000; k++) {
    const a = ang(k * 1000), c = Math.cos(a), s = Math.sin(a)
    x.beginPath(); x.moveTo(cx + c * (r - 14), cy + s * (r - 14)); x.lineTo(cx + c * (r - 4), cy + s * (r - 4)); x.stroke()
    x.fillText(String(k), cx + c * (r - 27), cy + s * (r - 27))
  }
  const a = ang(l.rpm)
  x.strokeStyle = tema.luz; x.lineWidth = 4
  x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8)); x.stroke()
  x.fillStyle = "#1f2228"; x.beginPath(); x.arc(cx, cy, 10, 0, Math.PI * 2); x.fill()
  x.fillStyle = "#94a3b8"; x.font = "12px sans-serif"; x.fillText("x1000 rpm", cx, cy + 40)
  // a marcha, no meio, e a velocidade à direita
  x.fillStyle = l.marcha === "R" ? "#f87171" : "#f8fafc"; x.font = "bold 88px sans-serif"
  x.fillText(l.marcha, 282, 128)
  x.fillStyle = "#f8fafc"; x.font = "bold 64px monospace"; x.textAlign = "right"
  x.fillText(String(l.kmh), 488, 116)
  x.fillStyle = "#94a3b8"; x.font = "16px sans-serif"; x.fillText("km/h", 488, 160)
  // as luzes do ABS e do controle de tração, embaixo
  x.font = "bold 16px sans-serif"; x.textAlign = "center"
  const luz = (txt: string, on: boolean, px: number) => { x.fillStyle = on ? "#fbbf24" : "#2a2d33"; x.fillText(txt, px, 200) }
  luz("ABS", l.abs, 360); luz("TC", l.tc, 430)
}

/**
 * A tela digital de corrida: as luzes de troca em cima, o giro numa barra de segmentos que
 * enche da esquerda (na cor do carro, vermelha no fim), a marcha grande no meio e a velocidade.
 */
function desenharBarra(x: CanvasRenderingContext2D, l: LeituraPainel, luz: string) {
  const W = PAINEL.w
  const n = luzesAcesas(l.rpm, l.corte), lw = 34, x0 = (W - PAINEL.luzes * (lw + 6)) / 2
  for (let k = 0; k < PAINEL.luzes; k++) {
    const cor = k < 4 ? "#22c55e" : k < 7 ? "#f59e0b" : k < 9 ? "#ef4444" : "#3b82f6"
    x.fillStyle = l.pisca ? "#3b82f6" : k < n ? cor : "#1a1c20"
    x.fillRect(x0 + k * (lw + 6), 8, lw, 12)
  }
  const seg = 40, sx = 24, sw = (W - 2 * sx) / seg, topo = Math.ceil(l.corte / 1000) * 1000
  const cheio = Math.min(seg, Math.round((l.rpm / topo) * seg)), vermelho = Math.round((l.corte * 0.88 / topo) * seg)
  for (let k = 0; k < seg; k++) {
    x.fillStyle = k < cheio ? (k >= vermelho ? "#ef4444" : luz) : k >= vermelho ? "#3a1416" : "#1c1f24"
    x.fillRect(sx + k * sw + 1, 34, sw - 3, 30)
  }
  x.fillStyle = "#64748b"; x.font = "12px sans-serif"; x.textAlign = "left"; x.textBaseline = "middle"
  x.fillText("rpm", sx, 76)
  x.textAlign = "right"; x.fillText(`${Math.round(l.rpm / 100) * 100}`, W - sx, 76)
  x.textAlign = "center"
  x.fillStyle = l.marcha === "R" ? "#f87171" : luz; x.font = "bold 104px sans-serif"
  x.fillText(l.marcha, W / 2, 150)
  x.fillStyle = "#f8fafc"; x.font = "bold 48px monospace"; x.textAlign = "left"
  x.fillText(String(l.kmh), 30, 140)
  x.fillStyle = "#94a3b8"; x.font = "14px sans-serif"; x.fillText("km/h", 30, 176)
  x.font = "bold 16px sans-serif"; x.textAlign = "center"
  const luzDe = (txt: string, on: boolean, px: number) => { x.fillStyle = on ? "#fbbf24" : "#2a2d33"; x.fillText(txt, px, 200) }
  luzDe("ABS", l.abs, 400); luzDe("TC", l.tc, 460)
}
