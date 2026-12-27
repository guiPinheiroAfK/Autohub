// O painel de instrumentos da cabine (dono, 16/12: "por dentro do carro, acho que é bom deixar
// como um carro de verdade: RPM, velocidade, etc"). Uma tela atrás do volante, iluminada como um
// painel de verdade: o conta-giros em arco com a faixa vermelha antes do corte, a velocidade
// digital, a marcha, as luzes de troca (acendem do verde ao vermelho e piscam no corte) e as
// luzes do ABS e do controle de tração (acendem quando cortam). Tudo vem do próprio carro;
// redesenha só com a cabine à vista e no máximo 30 vezes por segundo.
//
// Cada jeito de cabine tem o seu quadro (dono, 26/12: "todos parecem iguais"; cabine-estilos.ts):
// - "tres": o japonês dos anos 90, três relógios de ponteiro (o conta-giros grande no meio), a
//   luz de troca e a marcha num visor pequeno;
// - "muscle": dois relógios grandes de aro cromado, velocímetro e conta-giros, a marcha no meio;
// - "tft": a tela do GT de hoje, o giro num anel que acende, a marcha e a velocidade no meio;
// - "barra": a tela de corrida, o giro numa barra de segmentos;
// - "arco": o de antes (um arco só, a marcha e a velocidade digitais).
// O emblema e o nome da marca (emblemas.ts) ficam no mostrador. O que não se mexe (mostradores,
// números, letreiro) é desenhado uma vez num canvas de fundo; por quadro só os ponteiros e os números.

import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from "three"
import { type Carro, velocidade } from "./carro"
import { type Marca, desenharEmblema } from "./emblemas"

export const PAINEL = {
  /** px da tela e m do painel no carro. */
  w: 512, h: 224, largura: 0.26,
  /** s entre redesenhos. */
  passo: 1 / 30,
  /** Luzes de troca: quantas e a fração do corte em que a primeira acende. */
  luzes: 10, luzDe: 0.72,
}

export type EstiloPainel = "arco" | "barra" | "tres" | "muscle" | "tft"

/**
 * O jeito dos instrumentos de cada carro (cabine3d.ts): o estilo do quadro, a cor da luz
 * (ponteiro, barra e a marcha) e, nos de ponteiro, a cor do mostrador e dos números.
 */
export interface TemaPainel { estilo: EstiloPainel; luz: string; fundo?: string; numeros?: string }
export const TEMA_PADRAO: TemaPainel = { estilo: "arco", luz: "#f97316" }

/** A marca no mostrador: a fábrica e o nome do carro. */
export interface MarcaNoPainel { marca: Marca; modelo: string }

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

/** O corte que o fundo desenha (a faixa vermelha): o dos carros de rua, até o carro dizer o seu. */
const CORTE_FUNDO = 7000

export class PainelDeBordo {
  readonly malha: Mesh
  private ctx: CanvasRenderingContext2D | null = null
  private tex: CanvasTexture | null = null
  private fundo: HTMLCanvasElement | null = null
  private corteDoFundo = 0
  private espera = 0
  private antes = ""

  private readonly tema: TemaPainel
  private readonly marca: MarcaNoPainel | null

  constructor(tema: TemaPainel = TEMA_PADRAO, marca: MarcaNoPainel | null = null) {
    this.tema = tema; this.marca = marca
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

  /** O fundo (o que não se mexe), desenhado uma vez para o corte do carro. */
  private fundoPara(corte: number): HTMLCanvasElement | null {
    if (this.fundo && this.corteDoFundo === corte) return this.fundo
    const cv = this.fundo ?? document.createElement("canvas"); cv.width = PAINEL.w; cv.height = PAINEL.h
    const x = cv.getContext?.("2d")
    if (!x) return null
    desenharFundoDoPainel(x, this.tema, this.marca, corte)
    this.fundo = cv; this.corteDoFundo = corte
    return cv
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
    desenharPainel(this.ctx, l, this.tema, this.marca, this.fundoPara(l.corte))
    this.tex.needsUpdate = true
  }
}

const CORES_LUZES = (k: number) => (k < 4 ? "#22c55e" : k < 7 ? "#f59e0b" : k < 9 ? "#ef4444" : "#3b82f6")
const topoDe = (corte: number) => Math.ceil(corte / 1000) * 1000
/** O ângulo dos relógios de ponteiro: 240°, de baixo à esquerda a baixo à direita. */
const A0 = Math.PI * 0.75, A1 = Math.PI * 2.25

/** A face de um relógio de ponteiro: o fundo, os traços, os números e a faixa vermelha. */
function mostrador(x: CanvasRenderingContext2D, cx: number, cy: number, r: number, max: number, passo: number, cadaNumero: number, tema: TemaPainel, vermelhoDe: number | null, cromo: boolean) {
  const fundo = tema.fundo ?? "#0c0d10", num = tema.numeros ?? "#e2e8f0"
  const grad = x.createRadialGradient?.(cx, cy - r * 0.3, r * 0.1, cx, cy, r)
  if (grad) { grad.addColorStop(0, fundo); grad.addColorStop(1, misturar(fundo, "#000000", 0.35)) }
  x.fillStyle = grad ?? fundo; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill()
  // o aro: cromado no muscle, um anel fino escuro nos outros
  if (cromo) {
    const c = x.createLinearGradient?.(cx - r, cy - r, cx + r, cy + r)
    if (c) { c.addColorStop(0, "#f8fafc"); c.addColorStop(0.4, "#6b7280"); c.addColorStop(0.6, "#e5e7eb"); c.addColorStop(1, "#4b5563") }
    x.strokeStyle = c ?? "#d1d5db"; x.lineWidth = 9
  } else { x.strokeStyle = "#2a2d33"; x.lineWidth = 3 }
  x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.stroke()
  const ang = (v: number) => A0 + (A1 - A0) * Math.min(1, v / max)
  if (vermelhoDe !== null) { x.strokeStyle = "#dc2626"; x.lineWidth = r * 0.07; x.beginPath(); x.arc(cx, cy, r * 0.86, ang(vermelhoDe), ang(max)); x.stroke() }
  x.strokeStyle = num; x.fillStyle = num; x.textAlign = "center"; x.textBaseline = "middle"
  x.font = `bold ${Math.round(r * 0.17)}px sans-serif`
  for (let v = 0, k = 0; v <= max + 1e-6; v += passo, k++) {
    const a = ang(v), c = Math.cos(a), s = Math.sin(a), grande = Math.abs(v / cadaNumero - Math.round(v / cadaNumero)) < 1e-6
    x.lineWidth = grande ? 2.5 : 1.2
    const r0 = grande ? r * 0.8 : r * 0.86
    x.beginPath(); x.moveTo(cx + c * r0, cy + s * r0); x.lineTo(cx + c * r * 0.93, cy + s * r * 0.93); x.stroke()
    if (grande && max > 1) x.fillText(String(Math.round(v / (max > 999 ? 1000 : 1))), cx + c * r * 0.64, cy + s * r * 0.64)
  }
}

/** O ponteiro de um relógio, com o miolo. */
function ponteiro(x: CanvasRenderingContext2D, cx: number, cy: number, r: number, frac: number, cor: string) {
  const a = A0 + (A1 - A0) * Math.min(1.02, Math.max(0, frac))
  x.strokeStyle = cor; x.lineWidth = Math.max(2.5, r * 0.045); x.lineCap = "round"
  x.beginPath(); x.moveTo(cx - Math.cos(a) * r * 0.12, cy - Math.sin(a) * r * 0.12); x.lineTo(cx + Math.cos(a) * r * 0.84, cy + Math.sin(a) * r * 0.84); x.stroke()
  x.lineCap = "butt"
  x.fillStyle = "#1f2228"; x.beginPath(); x.arc(cx, cy, Math.max(5, r * 0.09), 0, Math.PI * 2); x.fill()
}

/** Mistura duas cores #rrggbb (f = quanto da segunda). */
function misturar(a: string, b: string, f: number): string {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) || 0)
  const A = p(a.length === 7 ? a : "#000000"), B = p(b)
  return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * f).toString(16).padStart(2, "0")).join("")
}

/** O nome da marca e do carro, em letras pequenas, centrado em (cx, cy). */
function letreiroPequeno(x: CanvasRenderingContext2D, m: MarcaNoPainel | null, cx: number, cy: number, cor: string, tam = 13) {
  if (!m) return
  x.fillStyle = cor; x.textAlign = "center"; x.textBaseline = "middle"
  x.font = `${m.marca.pais === "jp" ? "italic " : ""}900 ${tam}px system-ui, sans-serif`
  x.fillText(m.marca.nome, cx, cy)
}

/**
 * O que não se mexe no quadro (o fundo, desenhado uma vez): os mostradores, os números, o
 * emblema e o nome da marca. `corte`: o do carro (a faixa vermelha).
 */
export function desenharFundoDoPainel(x: CanvasRenderingContext2D, tema: TemaPainel = TEMA_PADRAO, m: MarcaNoPainel | null = null, corte = CORTE_FUNDO) {
  const W = PAINEL.w, H = PAINEL.h, topo = topoDe(corte), num = tema.numeros ?? "#94a3b8"
  x.fillStyle = "#07080a"; x.fillRect(0, 0, W, H)
  switch (tema.estilo) {
    case "tres": {
      // à esquerda a temperatura e o combustível (ponteiros parados no meio), no meio o
      // conta-giros grande, à direita o velocímetro
      mostrador(x, 78, 132, 70, 1, 0.125, 0.5, tema, null, false)
      x.fillStyle = num; x.font = "bold 11px sans-serif"; x.textAlign = "center"; x.fillText("TEMP · COMB", 78, 176)
      ponteiro(x, 78, 132, 70, 0.48, tema.luz)
      mostrador(x, 256, 114, 104, topo, 500, 1000, tema, corte * 0.88, false)
      mostrador(x, 434, 132, 70, 280, 20, 40, tema, null, false)
      x.fillStyle = num; x.font = "bold 11px sans-serif"; x.fillText("km/h", 434, 178)
      x.font = "10px sans-serif"; x.fillText("x1000 r/min", 256, 150)
      if (m) desenharEmblema(x, m.marca, 256, 68, 14)
      letreiroPequeno(x, m, 256, 196, num, 12)
      // o visor da marcha e o da velocidade
      x.fillStyle = "#0e1a12"; x.fillRect(236, 160, 40, 26); x.fillRect(408, 188, 52, 22)
      break
    }
    case "muscle": {
      mostrador(x, 124, 112, 100, 260, 10, 40, tema, null, true)
      mostrador(x, 388, 112, 100, topo, 500, 1000, tema, corte * 0.88, true)
      const f = tema.numeros ?? "#e2e8f0"
      x.fillStyle = f; x.font = "bold 12px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"
      x.fillText("km/h", 124, 160); x.fillText("r/min x1000", 388, 160)
      if (m) desenharEmblema(x, m.marca, 256, 46, 22)
      letreiroPequeno(x, m, 256, 84, "#d1d5db", 13)
      x.fillStyle = "#111214"; x.fillRect(232, 118, 48, 56); x.strokeStyle = "#9ca3af"; x.lineWidth = 2; x.strokeRect(232, 118, 48, 56)
      break
    }
    case "tft": {
      const g = x.createLinearGradient?.(0, 0, 0, H)
      if (g) { g.addColorStop(0, "#0d1117"); g.addColorStop(1, "#030405") }
      x.fillStyle = g ?? "#0a0c10"; x.fillRect(0, 0, W, H)
      // o anel apagado e os números
      const cx = 256, cy = 120, r = 94
      x.strokeStyle = "#1b2028"; x.lineWidth = 14; x.beginPath(); x.arc(cx, cy, r, A0, A1); x.stroke()
      x.strokeStyle = "#3a1416"; x.beginPath(); x.arc(cx, cy, r, A0 + (A1 - A0) * ((corte * 0.88) / topo), A1); x.stroke()
      x.fillStyle = "#64748b"; x.font = "bold 13px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"
      for (let k = 0; k <= topo / 1000; k++) { const a = A0 + (A1 - A0) * ((k * 1000) / topo); x.fillText(String(k), cx + Math.cos(a) * (r - 22), cy + Math.sin(a) * (r - 22)) }
      // os painéis dos lados: o modo e o pneu à esquerda, a marca à direita
      x.fillStyle = "#11161d"; x.fillRect(14, 40, 120, 150); x.fillRect(378, 40, 120, 150)
      x.fillStyle = "#64748b"; x.font = "bold 11px sans-serif"; x.textAlign = "left"
      x.fillText("MODO", 26, 58); x.fillText("PNEUS", 26, 118)
      x.fillStyle = tema.luz; x.font = "bold 20px sans-serif"; x.fillText("PISTA", 26, 84)
      for (let k = 0; k < 4; k++) { x.fillStyle = "#16a34a"; x.fillRect(30 + (k % 2) * 46, 132 + Math.floor(k / 2) * 26, 36, 20) }
      if (m) { desenharEmblema(x, m.marca, 438, 92, 30); letreiroPequeno(x, m, 438, 146, "#e2e8f0", 15); x.fillStyle = "#64748b"; x.font = "11px sans-serif"; x.textAlign = "center"; x.fillText(m.modelo, 438, 166) }
      break
    }
    default:
      // arco e barra: o fundo preto e a marca no canto de baixo
      if (m) { desenharEmblema(x, m.marca, 22, 202, 12); x.fillStyle = "#475569"; x.font = "bold 12px sans-serif"; x.textAlign = "left"; x.textBaseline = "middle"; x.fillText(m.marca.nome, 40, 203) }
  }
}

/**
 * Desenha o painel no canvas (PAINEL.w × PAINEL.h). `fundo`: o que não se mexe já desenhado
 * (desenharFundoDoPainel); sem ele, desenha aqui mesmo.
 */
export function desenharPainel(x: CanvasRenderingContext2D, l: LeituraPainel, tema: TemaPainel = TEMA_PADRAO, m: MarcaNoPainel | null = null, fundo: CanvasImageSource | null = null) {
  if (fundo) x.drawImage(fundo, 0, 0)
  else desenharFundoDoPainel(x, tema, m, l.corte)
  switch (tema.estilo) {
    case "barra": desenharBarra(x, l, tema.luz); return
    case "tres": desenharTres(x, l, tema); return
    case "muscle": desenharMuscle(x, l, tema); return
    case "tft": desenharTft(x, l, tema); return
  }
  // as luzes de troca, em cima
  const W = PAINEL.w
  const n = luzesAcesas(l.rpm, l.corte), lw = 34, x0 = (W - PAINEL.luzes * (lw + 6)) / 2
  for (let k = 0; k < PAINEL.luzes; k++) {
    const acesa = l.pisca ? true : k < n
    x.fillStyle = acesa ? (l.pisca ? "#3b82f6" : CORES_LUZES(k)) : "#1a1c20"
    x.fillRect(x0 + k * (lw + 6), 8, lw, 12)
  }
  // o conta-giros: arco de 240° à esquerda, de mil em mil, vermelho nos últimos 12%
  const cx = 118, cy = 132, r = 82, a0 = Math.PI * 0.75, a1 = Math.PI * 2.25
  const topo = topoDe(l.corte), ang = (rpm: number) => a0 + (a1 - a0) * Math.min(1.02, rpm / topo)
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

/** As luzes do ABS e do TC (apagadas quase somem no fundo). */
function luzesDeAviso(x: CanvasRenderingContext2D, l: LeituraPainel, px: number, py: number, passo: number, tam = 13) {
  x.font = `bold ${tam}px sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"
  x.fillStyle = l.abs ? "#fbbf24" : "#24272c"; x.fillText("ABS", px, py)
  x.fillStyle = l.tc ? "#fbbf24" : "#24272c"; x.fillText("TC", px + passo, py)
}

/** O japonês dos anos 90: os ponteiros, a luz de troca, a marcha e a velocidade nos visores. */
function desenharTres(x: CanvasRenderingContext2D, l: LeituraPainel, tema: TemaPainel) {
  const topo = topoDe(l.corte), n = luzesAcesas(l.rpm, l.corte)
  ponteiro(x, 256, 114, 104, l.rpm / topo, tema.luz)
  ponteiro(x, 434, 132, 70, l.kmh / 280, tema.luz)
  // a luz de troca: uma lâmpada vermelha em cima do conta-giros (pisca no corte)
  const acesa = l.pisca || n >= PAINEL.luzes - 2
  x.fillStyle = acesa ? "#ff2d2d" : "#2a1010"; x.beginPath(); x.arc(360, 20, 9, 0, Math.PI * 2); x.fill()
  x.fillStyle = acesa ? "#fecaca" : "#3a2a2a"; x.font = "bold 10px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("SHIFT", 360, 38)
  x.fillStyle = l.marcha === "R" ? "#f87171" : "#86efac"; x.font = "bold 22px monospace"; x.fillText(l.marcha, 256, 174)
  x.fillStyle = "#86efac"; x.font = "bold 16px monospace"; x.textAlign = "right"; x.fillText(String(l.kmh), 456, 200)
  luzesDeAviso(x, l, 60, 208, 40, 12)
}

/** O muscle: os dois ponteiros grandes e a marcha no meio. */
function desenharMuscle(x: CanvasRenderingContext2D, l: LeituraPainel, tema: TemaPainel) {
  ponteiro(x, 124, 112, 100, l.kmh / 260, tema.luz)
  ponteiro(x, 388, 112, 100, l.rpm / topoDe(l.corte), tema.luz)
  const n = luzesAcesas(l.rpm, l.corte), acesa = l.pisca || n >= PAINEL.luzes - 2
  x.fillStyle = acesa ? "#ff2d2d" : "#2a1010"; x.beginPath(); x.arc(256, 104, 7, 0, Math.PI * 2); x.fill()
  x.fillStyle = l.marcha === "R" ? "#f87171" : "#fde68a"; x.font = "bold 44px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"
  x.fillText(l.marcha, 256, 148)
  x.fillStyle = "#e5e7eb"; x.font = "bold 15px monospace"; x.fillText(String(l.kmh), 256, 190)
  luzesDeAviso(x, l, 236, 210, 40, 11)
}

/** A tela do GT: o anel do giro acende até o ponteiro, a marcha grande e a velocidade embaixo. */
function desenharTft(x: CanvasRenderingContext2D, l: LeituraPainel, tema: TemaPainel) {
  const W = PAINEL.w, cx = 256, cy = 120, r = 94, topo = topoDe(l.corte), f = Math.min(1, l.rpm / topo)
  const n = luzesAcesas(l.rpm, l.corte), lw = 22, x0 = (W - PAINEL.luzes * (lw + 4)) / 2
  for (let k = 0; k < PAINEL.luzes; k++) { x.fillStyle = l.pisca ? "#3b82f6" : k < n ? CORES_LUZES(k) : "#14171c"; x.fillRect(x0 + k * (lw + 4), 4, lw, 8) }
  x.strokeStyle = l.rpm > l.corte * 0.88 ? "#ef4444" : tema.luz; x.lineWidth = 14
  x.beginPath(); x.arc(cx, cy, r, A0, A0 + (A1 - A0) * f); x.stroke()
  x.fillStyle = l.marcha === "R" ? "#f87171" : "#f8fafc"; x.font = "bold 78px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"
  x.fillText(l.marcha, cx, cy - 6)
  x.fillStyle = tema.luz; x.font = "bold 28px monospace"; x.fillText(String(l.kmh), cx, cy + 50)
  x.fillStyle = "#64748b"; x.font = "11px sans-serif"; x.fillText("km/h", cx, cy + 72)
  luzesDeAviso(x, l, 236, 214, 40, 12)
}

/**
 * A tela digital de corrida: as luzes de troca em cima, o giro numa barra de segmentos que
 * enche da esquerda (na cor do carro, vermelha no fim), a marcha grande no meio e a velocidade.
 */
function desenharBarra(x: CanvasRenderingContext2D, l: LeituraPainel, luz: string) {
  const W = PAINEL.w
  const n = luzesAcesas(l.rpm, l.corte), lw = 34, x0 = (W - PAINEL.luzes * (lw + 6)) / 2
  for (let k = 0; k < PAINEL.luzes; k++) {
    x.fillStyle = l.pisca ? "#3b82f6" : k < n ? CORES_LUZES(k) : "#1a1c20"
    x.fillRect(x0 + k * (lw + 6), 8, lw, 12)
  }
  const seg = 40, sx = 24, sw = (W - 2 * sx) / seg, topo = topoDe(l.corte)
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
