// AutoDash — render/pessoas.ts. Gente desenhada por atlas (Fase 10).
//
// Cada combinação de corpo, pose e quadro é pintada UMA vez num sprite pequeno;
// na pista, uma pessoa custa um drawImage. À noite há uma versão escurecida
// (a tela do celular continua acesa). Onde e como reagem: world/pessoas.ts.
import { type AutoDashEngine } from "../engine"
import { ENF } from "../world/cenario"
import { type Reacao } from "../world/pessoas"
import { shade } from "../math"

export type Pose = "andar" | "parado" | "acenar" | "torcer" | "filmar"

const LARG = 64, ALT = 112, PE = 108 // sprite de uma pessoa: pés em (32, 108)

// corpo: roupa de cima, de baixo, cabelo, pele e o que carrega
interface Corpo { cima: string; baixo: string; cabelo: string; pele: string; saia?: boolean; casaco?: boolean; mochila?: string; bone?: string; alto: number }
const CORPOS: Corpo[] = [
  { cima: "#1f2937", baixo: "#111827", cabelo: "#161616", pele: "#e2b48c", casaco: true, alto: 1 },       // terno
  { cima: "#f8fafc", baixo: "#1e3a8a", cabelo: "#2b1b12", pele: "#f0c9a4", saia: true, mochila: "#be185d", alto: 0.92 }, // estudante
  { cima: "#dc2626", baixo: "#334155", cabelo: "#161616", pele: "#c68b5f", bone: "#111827", alto: 1.02 },
  { cima: "#fbbf24", baixo: "#3f3f46", cabelo: "#6b3d1e", pele: "#f0c9a4", mochila: "#1f2937", alto: 0.97 },
  { cima: "#7c3aed", baixo: "#0f172a", cabelo: "#d946ef", pele: "#e2b48c", saia: true, alto: 0.9 },
  { cima: "#0ea5e9", baixo: "#d6c7a1", cabelo: "#2b1b12", pele: "#8d5a3b", bone: "#f8fafc", alto: 1.05 },
  { cima: "#10b981", baixo: "#1f2937", cabelo: "#9ca3af", pele: "#e2b48c", casaco: true, alto: 0.94 },
  { cima: "#f472b6", baixo: "#e5e7eb", cabelo: "#161616", pele: "#c68b5f", saia: true, alto: 0.9 },
]

const caches = new WeakMap<CanvasRenderingContext2D, Map<string, HTMLCanvasElement>>()

function sprite(ctx: CanvasRenderingContext2D, chave: string, w: number, h: number,
  pintar: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  let mapa = caches.get(ctx)
  if (!mapa) { mapa = new Map(); caches.set(ctx, mapa) }
  let cv = mapa.get(chave)
  if (!cv) {
    cv = document.createElement("canvas")
    cv.width = w; cv.height = h
    pintar(cv.getContext("2d")!)
    mapa.set(chave, cv)
  }
  return cv
}

function membro(c: CanvasRenderingContext2D, cor: string, grossura: number, pts: number[]) {
  c.strokeStyle = cor; c.lineWidth = grossura; c.lineCap = "round"; c.lineJoin = "round"
  c.beginPath(); c.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1])
  c.stroke()
}

/** Pinta uma pessoa com os pés em (x, PE) no contexto de um sprite. */
function pintarPessoa(c: CanvasRenderingContext2D, corpo: Corpo, pose: Pose, quadro: number, luz: number, x: number, base: number, guarda: boolean) {
  const cor = (h: string) => shade(h, luz)
  const a = corpo.alto
  const quadril = base - 40 * a, ombro = base - 70 * a, cabeca = base - 82 * a
  // pernas: no passo, abrem e fecham em quatro quadros
  const passo = pose === "andar" ? [0, 8, 0, -8][quadro % 4] : 3
  const sobe = pose === "torcer" && quadro % 2 ? 5 : 0
  membro(c, cor(corpo.baixo), 7, [x - 3, quadril - sobe, x - 3 + passo * 0.4, base - 20 - sobe, x - 4 + passo, base - 3 - sobe])
  membro(c, cor(corpo.baixo), 7, [x + 3, quadril - sobe, x + 3 - passo * 0.4, base - 20 - sobe, x + 4 - passo, base - 3 - sobe])
  const y = sobe
  if (corpo.saia) {
    c.fillStyle = cor(corpo.baixo)
    c.beginPath(); c.moveTo(x - 8, quadril - 8 - y); c.lineTo(x + 8, quadril - 8 - y); c.lineTo(x + 12, quadril + 10 - y); c.lineTo(x - 12, quadril + 10 - y); c.closePath(); c.fill()
  }
  // tronco (casaco desce mais)
  c.fillStyle = cor(corpo.cima)
  c.beginPath(); c.roundRect(x - 10, ombro - y, 20, (quadril - ombro) + (corpo.casaco ? 9 : 2), 7); c.fill()
  if (corpo.mochila) { c.fillStyle = cor(corpo.mochila); c.beginPath(); c.roundRect(x - 8, ombro + 5 - y, 16, 19, 5); c.fill() }
  // braços conforme a pose
  const braco = (lado: -1 | 1, cx: number, cy: number, mx: number, my: number) => {
    membro(c, cor(corpo.cima), 5.5, [x + lado * 9, ombro + 4 - y, cx, cy - y, mx, my - y])
    c.fillStyle = cor(corpo.pele); c.beginPath(); c.arc(mx, my - y, 2.8, 0, Math.PI * 2); c.fill()
  }
  const caido = (lado: -1 | 1) => braco(lado, x + lado * 13, ombro + 19, x + lado * (13 + (pose === "andar" ? passo * lado * 0.35 : 0)), quadril + 1)
  if (pose === "acenar") { caido(-1); braco(1, x + 17, ombro - 2, x + 14 + (quadro % 2) * 8, ombro - 18) }
  else if (pose === "torcer") { for (const l of [-1, 1] as const) braco(l, x + l * 16, ombro - 6, x + l * (quadro % 2 ? 12 : 20), ombro - 24) }
  else if (pose === "filmar") {
    braco(-1, x - 14, ombro + 12, x - 5, ombro - 6); braco(1, x + 14, ombro + 12, x + 5, ombro - 6)
  } else if (guarda) { caido(-1); braco(1, x + 14, ombro + 12, x + 8, ombro + 2) }
  else { caido(-1); caido(1) }
  // cabeça e cabelo
  c.fillStyle = cor(corpo.pele); c.beginPath(); c.arc(x, cabeca - y, 9, 0, Math.PI * 2); c.fill()
  c.fillStyle = cor(corpo.cabelo); c.beginPath(); c.arc(x, cabeca - 2 - y, 9.5, Math.PI * 0.92, Math.PI * 2.08); c.fill()
  if (corpo.saia) { c.fillRect(x - 10, cabeca - 3 - y, 4, 13); c.fillRect(x + 6, cabeca - 3 - y, 4, 13) } // cabelo comprido
  if (corpo.bone) { c.fillStyle = cor(corpo.bone); c.fillRect(x - 10, cabeca - 10 - y, 20, 5); c.fillRect(x + 4, cabeca - 7 - y, 11, 3) }
  if (pose === "filmar") { // a tela acesa não escurece à noite
    c.fillStyle = "#0f172a"; c.fillRect(x - 7, ombro - 15 - y, 14, 10)
    c.fillStyle = "#bfe9ff"; c.fillRect(x - 5.5, ombro - 13.5 - y, 11, 7)
  } else if (guarda) { // guarda-chuva transparente
    membro(c, cor("#64748b"), 2, [x + 8, ombro + 2 - y, x + 2, cabeca - 18 - y])
    c.fillStyle = "rgba(226,238,250,0.45)"
    c.beginPath(); c.ellipse(x + 1, cabeca - 13 - y, 29, 15, 0, Math.PI, 0); c.fill()
    c.strokeStyle = "rgba(244,247,255,0.8)"; c.lineWidth = 1.2
    c.beginPath(); c.ellipse(x + 1, cabeca - 13 - y, 29, 15, 0, Math.PI, 0); c.closePath(); c.stroke()
  }
}

/** Desenha uma pessoa de altura `h` px com os pés em (x, y). */
export function drawPessoa(ctx: CanvasRenderingContext2D, corpo: number, pose: Pose, quadro: number, x: number, y: number, h: number, noite: boolean, guarda = false) {
  if (h < 4) return
  const k = Math.abs(corpo) % CORPOS.length
  const q = pose === "andar" ? quadro % 4 : pose === "acenar" || pose === "torcer" ? quadro % 2 : 0
  const cv = sprite(ctx, `p:${k}:${pose}:${q}:${noite ? 1 : 0}:${guarda ? 1 : 0}`, LARG, ALT,
    (c) => pintarPessoa(c, CORPOS[k], pose, q, noite ? 0.62 : 1, LARG / 2, PE, guarda))
  const esc = h / 92 // um adulto mede ~92 px do pé ao alto da cabeça no sprite
  ctx.drawImage(cv, x - (LARG / 2) * esc, y - PE * esc, LARG * esc, ALT * esc)
}

const BANDEIRAS = ["#ef4444", "#38bdf8", "#fde047", "#a78bfa", "#4ade80"]

/** Arquibancada inteira num sprite (dois quadros de torcida). */
function arquibancada(ctx: CanvasRenderingContext2D, variante: number, quadro: number, noite: boolean): HTMLCanvasElement {
  return sprite(ctx, `a:${variante}:${quadro}:${noite ? 1 : 0}`, 480, 270, (c) => {
    const luz = noite ? 0.6 : 1
    c.fillStyle = shade("#334155", luz); c.fillRect(8, 60, 464, 210)
    for (let f = 0; f < 4; f++) { // quatro degraus, do fundo para a frente
      const base = 118 + f * 46
      for (let i = 0; i < 13; i++) {
        const n = variante * 31 + f * 13 + i
        const pose: Pose = (n * 7) % 3 === 0 ? "torcer" : (n * 5) % 4 === 0 ? "filmar" : "acenar"
        const escala = 0.62
        c.save(); c.translate(30 + i * 35 + (f % 2) * 10, base); c.scale(escala, escala)
        pintarPessoa(c, CORPOS[(n * 3) % CORPOS.length], pose, quadro + n, luz, 0, 0, false)
        c.restore()
      }
      c.fillStyle = shade(f % 2 ? "#475569" : "#64748b", luz); c.fillRect(8, base - 14, 464, 18) // mureta do degrau
    }
    // cobertura com refletores e bandeirinhas
    c.fillStyle = shade("#1e293b", luz); c.fillRect(0, 36, 480, 22)
    c.fillRect(14, 36, 8, 234); c.fillRect(458, 36, 8, 234)
    for (let i = 0; i < 8; i++) {
      c.fillStyle = noite ? "#fff7d6" : "#cbd5e1"; c.fillRect(42 + i * 56, 52, 24, 7)
      c.fillStyle = shade(BANDEIRAS[(i + variante) % BANDEIRAS.length], luz)
      const bx = 30 + i * 58, onda = (i + quadro) % 2 ? 5 : -3
      c.fillRect(bx, 6, 2.5, 30)
      c.beginPath(); c.moveTo(bx + 2, 7); c.lineTo(bx + 34, 12 + onda); c.lineTo(bx + 2, 22); c.closePath(); c.fill()
    }
  })
}

/** Grade de contenção na frente do público da corrida. */
function grade(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, luz: number) {
  ctx.fillStyle = shade("#cbd5e1", luz)
  ctx.fillRect(x - w / 2, y - h, w, Math.max(1, h * 0.12))
  ctx.fillRect(x - w / 2, y - h * 0.45, w, Math.max(1, h * 0.08))
  for (let k = 0; k <= 6; k++) ctx.fillRect(x - w / 2 + (w - Math.max(1, w * 0.012)) * k / 6, y - h, Math.max(1, w * 0.012), h)
}

/**
 * Desenha um enfeite de gente. `w` é a largura do enfeite na tela e (x, y) o pé
 * dele. Devolve false se o `kind` não é daqui.
 */
export function drawGente(eng: AutoDashEngine, kind: number, seed: number, x: number, y: number, w: number, amb: number, reacao: Reacao): boolean {
  const ctx = eng.ctx
  const noite = amb < 0.62
  const t = performance.now() / 1000
  const s = Math.abs(seed)
  const chuva = eng.raining
  const susto = reacao === "susto"
  const quadroDe = (k: number) => Math.floor(t * (reacao === "torcer" || susto ? 7 : 3.2) + k * 1.7)
  const poseDe = (k: number, base: Pose): Pose => {
    if (reacao === "nada") return base
    if (reacao === "susto") return "torcer" // braços para o alto, no pulo
    // num grupo, um em cada três segue na sua
    return (s + k) % 3 === 2 && reacao !== "torcer" ? base : reacao
  }
  // o pulo de quem se assustou e o aviso em cima do grupo
  const salto = susto ? Math.abs(Math.sin(t * 11 + s)) * w * 0.12 : 0
  const avisar = (altura: number) => {
    if (!susto || w < 10) return
    const aw = Math.max(2, w * 0.07), topo = y - altura - salto
    ctx.fillStyle = "#fde047"
    ctx.fillRect(x - aw / 2, topo - aw * 4.4, aw, aw * 2.8)
    ctx.fillRect(x - aw / 2, topo - aw, aw, aw)
  }
  // clarão do celular de quem está filmando
  const clarao = (px: number, h: number, k: number) => {
    if (h < 14 || (Math.floor(t * 7) + s + k * 3) % 9 !== 0) return
    ctx.fillStyle = "rgba(255,255,255,0.92)"
    ctx.beginPath(); ctx.arc(px, y - h * 0.86, h * 0.13, 0, Math.PI * 2); ctx.fill()
  }
  switch (kind) {
    case ENF.pedestres: {
      if (w < 6) return true
      const n = 1 + (s % 3), sentido = s % 2 ? 1 : -1
      for (let k = 0; k < n; k++) {
        const desliza = (((t * 0.06 * sentido + k * 0.37 + (s % 97) / 97) % 1) + 1) % 1 - 0.5
        const pose = poseDe(k, "andar")
        const px = pose === "andar" ? x + desliza * w : x + (k / Math.max(1, n - 1) - 0.5) * w * 0.7
        const h = w * (0.66 + ((s >> k) % 4) * 0.03)
        drawPessoa(ctx, s + k * 5, pose, quadroDe(k), px, y - salto, h, noite, !susto && (chuva ? (s + k) % 5 !== 0 : (s + k) % 9 === 0))
        if (pose === "filmar") clarao(px, h, k)
      }
      avisar(w * 0.75)
      return true
    }
    case ENF.multidao: {
      if (w < 8) return true
      const n = 4 + (s % 3)
      for (let k = 0; k < n; k++) {
        const px = x - w / 2 + (k + 0.5) * (w / n)
        const pose = poseDe(k, "parado"), h = w * (0.56 + ((s >> k) % 5) * 0.03)
        drawPessoa(ctx, s + k * 3, pose, quadroDe(k), px, y - (k % 2) * w * 0.03 - salto, h, noite, !susto && (chuva || (s + k) % 4 === 0))
        if (pose === "filmar") clarao(px, h, k)
      }
      avisar(w * 0.66)
      return true
    }
    case ENF.plateia: {
      if (w < 7) return true
      const n = 5
      for (let k = 0; k < n; k++) {
        const px = x - w / 2 + (k + 0.5) * (w / n)
        const pose: Pose = reacao === "susto" ? "torcer" : (s + k) % 4 === 0 ? "filmar" : reacao === "nada" ? "parado" : reacao
        const h = w * (0.42 + ((s >> k) % 4) * 0.02)
        drawPessoa(ctx, s + k * 7, pose, quadroDe(k), px, y - w * 0.02 - salto, h, noite)
        if (pose === "filmar" && reacao !== "nada") clarao(px, h, k)
      }
      grade(ctx, x, y, w, w * 0.2, Math.max(0.45, amb))
      avisar(w * 0.5)
      return true
    }
    case ENF.fotografo: {
      if (w < 5) return true
      drawPessoa(ctx, s, "filmar", 0, x, y - salto, w * 0.95, noite)
      // flash de vez em quando, mais frequente quando você passa perto
      if ((Math.floor(t * 6) + s) % (reacao === "nada" ? 17 : 5) === 0) {
        ctx.fillStyle = "rgba(255,255,255,0.9)"
        ctx.beginPath(); ctx.arc(x, y - w * 0.74, w * 0.16, 0, Math.PI * 2); ctx.fill()
      }
      return true
    }
    case ENF.arquibancada: {
      if (w < 6) return true
      const quadro = reacao === "nada" ? Math.floor(t * 1.5 + s) % 2 : Math.floor(t * 6 + s) % 2
      const h = w * 0.5625
      ctx.drawImage(arquibancada(ctx, s % 3, quadro, noite), x - w / 2, y - h, w, h)
      return true
    }
  }
  return false
}
