// AutoDash V4 — a identidade da cabine de cada carro (dono, 26/12: "a interna dos carros parece
// simples demais... todos parecem iguais, nem o símbolo da marca fictícia existe e muito menos
// uma identidade"). Quatro jeitos, pela época e pelo tipo do carro, e o acabamento de cada um:
//
// - "rua90": o japonês de rua dos anos 90 (e o hatch nacional): três relógios de ponteiro,
//   bancos de tecido com desenho, volante de três raios de alumínio furado, o relógio do turbo na
//   coluna, adesivos no painel e o amuleto (omamori) ou o cheirinho pendurado no retrovisor;
// - "muscle": o V8 e o seis canecos: dois relógios grandes de aro cromado, o painel pintado na
//   cor do carro, volante de madeira (ou couro) e banco de tecido pregueado;
// - "gt": o GT de hoje: a tela digital, o aro de alcantara, o friso de carbono (ou madeira, ou
//   alumínio) e a luz ambiente no painel e nas portas;
// - "corrida": o protótipo: carbono por todo lado, gaiola, a tela de corrida no volante e o corta-corrente.
//
// Tudo o que é desenho (o emblema da marca, o letreiro, o tecido dos bancos, o aro, os adesivos,
// o amuleto, a grade do câmbio na manopla) vai num atlas só por carro (canvas, cacheado), lido
// pelo mesmo material das peças da cabine: nenhuma chamada a mais. As peças lisas leem o canto
// branco do atlas (a cor continua no vértice); o que tem desenho lê a sua região.

import { CanvasTexture, SRGBColorSpace } from "three"
import { type Marca, desenharEmblema, desenharLetreiro } from "./emblemas"

export type JeitoCabine = "rua90" | "muscle" | "gt" | "corrida"
export type Tecido = "degrade" | "xadrez" | "listras" | "favo" | "liso"
export type AroDe = "couro" | "madeira" | "alcantara"
export type Acabamento = "carbono" | "madeira" | "aluminio" | "pintado" | "plastico"
export type Pingente = "omamori" | "cheirinho" | "dado"

/** O acabamento de identidade de um carro (por cima das cores de CABINES, cabine3d.ts). */
export interface Identidade {
  jeito: JeitoCabine
  /** O desenho do tecido (ou couro) dos bancos e do miolo das portas. */
  tecido: Tecido
  aroDe: AroDe
  /** O friso que corre o painel de porta a porta. */
  acabamento: Acabamento
  /** O freio de mão: a alavanca de sempre ou a hidráulica alta de drift (só nas cabines de rua). */
  freio: "alavanca" | "hidraulico" | null
  /** O que fica pendurado no retrovisor. */
  pingente: Pingente | null
  /** O relógio do turbo na coluna do para-brisa. */
  manometro: boolean
  /** Cinto de quatro pontos no banco do passageiro. */
  cintos: boolean
  /** Os adesivos do painel: texto, fundo e letra (inventados). */
  adesivos: readonly (readonly [string, string, string])[]
}

export const IDENTIDADES: Record<string, Identidade> = {
  raijin: { jeito: "rua90", tecido: "degrade", aroDe: "couro", acabamento: "plastico", freio: "alavanca", pingente: "omamori", manometro: true, cintos: true, adesivos: [["BITURBO", "#111111", "#e11d2a"], ["CLUBE DA SERRA", "#f8fafc", "#111111"]] },
  hayate: { jeito: "rua90", tecido: "xadrez", aroDe: "couro", acabamento: "plastico", freio: "alavanca", pingente: "cheirinho", manometro: true, cintos: false, adesivos: [["SHIDEN RALLY", "#0b3a8c", "#facc15"], ["4X4 TURBO", "#facc15", "#111111"]] },
  kitsune: { jeito: "rua90", tecido: "listras", aroDe: "couro", acabamento: "aluminio", freio: "hidraulico", pingente: "omamori", manometro: false, cintos: false, adesivos: [["TOUGE", "#2e1065", "#f0abfc"], ["KAGURA SPORT", "#111111", "#f8fafc"]] },
  taifu: { jeito: "rua90", tecido: "degrade", aroDe: "couro", acabamento: "plastico", freio: "hidraulico", pingente: "cheirinho", manometro: true, cintos: false, adesivos: [["DRIFT NA SERRA", "#111111", "#fbbf24"], ["TWIN CAM 24V", "#1d4ed8", "#f8fafc"]] },
  oni: { jeito: "rua90", tecido: "xadrez", aroDe: "alcantara", acabamento: "carbono", freio: "alavanca", pingente: "omamori", manometro: true, cintos: true, adesivos: [["ONI RACING", "#991b1b", "#f8fafc"], ["SHIDEN", "#f97316", "#111111"]] },
  faisca: { jeito: "rua90", tecido: "listras", aroDe: "couro", acabamento: "plastico", freio: "alavanca", pingente: "cheirinho", manometro: false, cintos: false, adesivos: [["LUME 16V", "#15803d", "#f8fafc"], ["RONCO BOM", "#f8fafc", "#15803d"]] },
  tropeiro: { jeito: "muscle", tecido: "listras", aroDe: "madeira", acabamento: "madeira", freio: "alavanca", pingente: "dado", manometro: false, cintos: false, adesivos: [["SEIS CANECOS", "#713f12", "#fde68a"]] },
  vaqueiro: { jeito: "muscle", tecido: "liso", aroDe: "couro", acabamento: "pintado", freio: "alavanca", pingente: "cheirinho", manometro: true, cintos: true, adesivos: [["ARRANCADA 402", "#111111", "#93c5fd"], ["PIONEIRA", "#f8fafc", "#1f2937"]] },
  carcara: { jeito: "muscle", tecido: "listras", aroDe: "couro", acabamento: "pintado", freio: null, pingente: null, manometro: false, cintos: false, adesivos: [["BRAVIO V8", "#111111", "#dc2626"]] },
  tormenta: { jeito: "muscle", tecido: "favo", aroDe: "alcantara", acabamento: "carbono", freio: null, pingente: null, manometro: false, cintos: false, adesivos: [["TORMENTA", "#e5b81c", "#111111"]] },
  sucuarana: { jeito: "gt", tecido: "favo", aroDe: "alcantara", acabamento: "carbono", freio: null, pingente: null, manometro: false, cintos: false, adesivos: [] },
  brasa: { jeito: "gt", tecido: "favo", aroDe: "couro", acabamento: "madeira", freio: null, pingente: null, manometro: false, cintos: false, adesivos: [] },
  cangaceiro: { jeito: "gt", tecido: "xadrez", aroDe: "couro", acabamento: "aluminio", freio: null, pingente: null, manometro: false, cintos: false, adesivos: [] },
  zenite: { jeito: "corrida", tecido: "liso", aroDe: "alcantara", acabamento: "carbono", freio: null, pingente: null, manometro: false, cintos: false, adesivos: [] },
  estrela: { jeito: "corrida", tecido: "liso", aroDe: "alcantara", acabamento: "carbono", freio: null, pingente: null, manometro: false, cintos: false, adesivos: [] },
}

export const IDENTIDADE_PADRAO: Identidade = { jeito: "rua90", tecido: "liso", aroDe: "couro", acabamento: "plastico", freio: "alavanca", pingente: null, manometro: false, cintos: false, adesivos: [] }

/** O lado do atlas (px) e as regiões dele: [x, y, largura, altura] em px, do canto de cima. */
export const ATLAS = {
  lado: 512,
  regioes: {
    branco: [0, 0, 64, 64], emblema: [64, 0, 128, 128], letreiro: [192, 0, 256, 64], manometro: [448, 0, 64, 64],
    adesivo1: [192, 64, 128, 64], adesivo2: [320, 64, 128, 64], pingente: [448, 64, 64, 128],
    banco: [0, 128, 128, 128], lateral: [128, 128, 128, 128], aro: [256, 128, 128, 128], raio: [384, 192, 128, 64],
    porta: [0, 256, 256, 128], botoes: [256, 256, 128, 64], espelho: [256, 320, 128, 64], padrao: [384, 256, 128, 128],
    faixa: [0, 384, 512, 32], luz: [0, 416, 512, 16], cinto: [0, 432, 256, 32], pedal: [256, 432, 128, 32], corta: [384, 432, 64, 64],
  },
} as const
export type Regiao = keyof typeof ATLAS.regioes

/** A região em UV (u0, v0, u1, v1), meio pixel para dentro (sem vazar a vizinha). O canvas vira de cabeça para baixo na textura. */
export function uvDe(r: Regiao): [number, number, number, number] {
  const [x, y, w, h] = ATLAS.regioes[r], S = ATLAS.lado, m = 0.5
  return [(x + m) / S, 1 - (y + h - m) / S, (x + w - m) / S, 1 - (y + m) / S]
}

/** O que o atlas precisa saber do carro. */
export interface DadosDoAtlas {
  marca: Marca
  modelo: string
  ident: Identidade
  /** Cores da cabine (CABINES) e a da lataria (o destaque das costuras e do painel pintado). */
  banco: number; forro: number; destaque: number; aro: number; faixa: number; corpo: number
  /** A luz dos instrumentos (a luz ambiente usa a mesma). */
  luz: string
  /** Quantas marchas, e se o câmbio é sequencial (a grade na manopla). */
  marchas: number; sequencial: boolean
}

export interface AtlasCabine { mapa: CanvasTexture; brilho: CanvasTexture }

const cache = new Map<string, AtlasCabine>()

const hex = (c: number) => "#" + (c & 0xffffff).toString(16).padStart(6, "0")
const luma = (c: number) => (0.299 * ((c >> 16) & 255) + 0.587 * ((c >> 8) & 255) + 0.114 * (c & 255)) / 255
/** Escurece (f < 0) ou clareia (f > 0) uma cor. */
function tom(c: number, f: number): string {
  const ch = [(c >> 16) & 255, (c >> 8) & 255, c & 255].map((v) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f))
  return `rgb(${ch[0]},${ch[1]},${ch[2]})`
}

/** A cor da costura: a da lataria, se ela aparecer no banco; senão a de destaque da cabine. */
export function corDaCostura(d: Pick<DadosDoAtlas, "corpo" | "banco" | "destaque">): number {
  return Math.abs(luma(d.corpo) - luma(d.banco)) > 0.18 ? d.corpo : d.destaque
}

/** O atlas do carro (cacheado pela chave: o carro e a cor da lataria). Sem canvas (Node), null. */
export function atlasDaCabine(chave: string, d: DadosDoAtlas): AtlasCabine | null {
  const feito = cache.get(chave)
  if (feito) return feito
  if (typeof document === "undefined") return null
  const S = ATLAS.lado
  const cv = document.createElement("canvas"), cb = document.createElement("canvas")
  cv.width = cv.height = cb.width = cb.height = S
  const x = cv.getContext?.("2d"), e = cb.getContext?.("2d")
  if (!x || !e || typeof x.arc !== "function") return null
  desenharAtlas(x, e, d)
  const mapa = new CanvasTexture(cv), brilho = new CanvasTexture(cb)
  mapa.colorSpace = brilho.colorSpace = SRGBColorSpace
  mapa.anisotropy = 4
  const a = { mapa, brilho }
  cache.set(chave, a)
  return a
}

/** Um retângulo de cantos redondos (o caminho). */
function retRedondo(x: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number, r: number) {
  x.beginPath(); x.moveTo(x0 + r, y0); x.lineTo(x0 + w - r, y0); x.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r)
  x.lineTo(x0 + w, y0 + h - r); x.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h); x.lineTo(x0 + r, y0 + h)
  x.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r); x.lineTo(x0, y0 + r); x.quadraticCurveTo(x0, y0, x0 + r, y0); x.closePath()
}

/** Uma costura tracejada de (x0, y0) a (x1, y1). */
function costura(x: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, cor: string, lw = 2) {
  x.save(); x.strokeStyle = cor; x.lineWidth = lw; x.setLineDash?.([5, 4]); x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); x.restore()
}

/** Um ruído fino por cima (tecido, alcantara): pontos claros e escuros, sempre os mesmos. */
function ruido(x: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number, forca = 0.08, n = 400) {
  let s = 1234567
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  for (let k = 0; k < n; k++) { x.fillStyle = r() > 0.5 ? `rgba(255,255,255,${forca})` : `rgba(0,0,0,${forca * 1.5})`; x.fillRect(x0 + r() * w, y0 + r() * h, 2, 2) }
}

/** O tecido (ou couro) dos bancos em (x0, y0, w, h): o desenho do carro na cor do banco e da costura. */
function tecido(x: CanvasRenderingContext2D, t: Tecido, x0: number, y0: number, w: number, h: number, banco: number, cos: number) {
  x.save(); x.beginPath(); x.rect(x0, y0, w, h); x.clip()
  x.fillStyle = hex(banco); x.fillRect(x0, y0, w, h)
  const c = hex(cos)
  switch (t) {
    case "degrade": {
      // o miolo de concha de corrida: preto em cima, a cor descendo em pontos
      for (let j = 0; j < h; j += 6) for (let i = 0; i < w; i += 6) {
        const f = j / h, r = 2.6 * f
        if (r < 0.3) continue
        x.fillStyle = c; x.beginPath(); x.arc(x0 + i + (j % 12 ? 3 : 0), y0 + j, r, 0, Math.PI * 2); x.fill()
      }
      break
    }
    case "xadrez": {
      // xadrez miúdo de duas cores (pied-de-poule simplificado)
      for (let j = 0; j < h; j += 8) for (let i = 0; i < w; i += 8) if (((i + j) / 8) % 2 === 0) { x.fillStyle = tom(banco, 0.35); x.fillRect(x0 + i, y0 + j, 8, 8) }
      x.globalAlpha = 0.5; for (let i = 0; i < w; i += 32) { x.fillStyle = c; x.fillRect(x0 + i, y0, 2, h); x.fillRect(x0, y0 + i, w, 2) }
      break
    }
    case "listras": {
      // pregas verticais (o forro pregueado): sombra e brilho em cada uma, e a faixa do meio na cor
      for (let i = 0; i < w; i += 16) {
        const g = x.createLinearGradient?.(x0 + i, 0, x0 + i + 16, 0)
        if (g) { g.addColorStop(0, tom(banco, -0.35)); g.addColorStop(0.5, tom(banco, 0.12)); g.addColorStop(1, tom(banco, -0.35)); x.fillStyle = g }
        x.fillRect(x0 + i, y0, 16, h)
      }
      x.fillStyle = c; x.globalAlpha = 0.85; x.fillRect(x0 + w / 2 - 6, y0, 12, h)
      break
    }
    case "favo": {
      // couro acolchoado em losangos, costurado na cor
      x.fillStyle = tom(banco, 0.08); x.fillRect(x0, y0, w, h)
      x.strokeStyle = c; x.lineWidth = 1.5; x.setLineDash?.([3, 3])
      for (let k = -h; k < w + h; k += 20) { x.beginPath(); x.moveTo(x0 + k, y0); x.lineTo(x0 + k + h, y0 + h); x.stroke(); x.beginPath(); x.moveTo(x0 + k + h, y0); x.lineTo(x0 + k, y0 + h); x.stroke() }
      x.setLineDash?.([])
      break
    }
    default: ruido(x, x0, y0, w, h, 0.07, 500)
  }
  x.restore()
}

/** O friso (512 × 32): carbono, madeira, alumínio escovado com os círculos, a pintura do carro ou plástico. */
function friso(x: CanvasRenderingContext2D, a: Acabamento, x0: number, y0: number, w: number, h: number, d: DadosDoAtlas) {
  x.save(); x.beginPath(); x.rect(x0, y0, w, h); x.clip()
  switch (a) {
    case "carbono": {
      x.fillStyle = "#101114"; x.fillRect(x0, y0, w, h)
      for (let j = 0; j < h; j += 4) for (let i = 0; i < w; i += 4) if (((i + j) / 4 + Math.floor(j / 8)) % 2 === 0) { x.fillStyle = "#2a2d33"; x.fillRect(x0 + i, y0 + j, 4, 2) }
      const g = x.createLinearGradient?.(0, y0, 0, y0 + h)
      if (g) { g.addColorStop(0, "rgba(255,255,255,0.12)"); g.addColorStop(0.5, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(x0, y0, w, h) }
      break
    }
    case "madeira": {
      x.fillStyle = "#5a3418"; x.fillRect(x0, y0, w, h)
      for (let j = 0; j < 14; j++) { x.strokeStyle = j % 2 ? "rgba(30,15,5,0.45)" : "rgba(160,100,50,0.35)"; x.lineWidth = 1 + (j % 3); x.beginPath(); x.moveTo(x0, y0 + (j * h) / 14); for (let i = 0; i <= w; i += 32) x.lineTo(x0 + i, y0 + (j * h) / 14 + Math.sin(i / 40 + j) * 2.5); x.stroke() }
      break
    }
    case "aluminio": {
      x.fillStyle = "#a8adb5"; x.fillRect(x0, y0, w, h)
      for (let i = 0; i < w; i += h) { x.strokeStyle = "rgba(255,255,255,0.45)"; x.lineWidth = 1; for (let r = 3; r < h / 2; r += 3) { x.beginPath(); x.arc(x0 + i + h / 2, y0 + h / 2, r, 0, Math.PI * 2); x.stroke() } }
      break
    }
    case "pintado": {
      // a chapa do painel pintada na cor do carro, com o brilho de laca
      x.fillStyle = hex(d.corpo); x.fillRect(x0, y0, w, h)
      const g = x.createLinearGradient?.(0, y0, 0, y0 + h)
      if (g) { g.addColorStop(0, "rgba(255,255,255,0.35)"); g.addColorStop(0.4, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(0,0,0,0.3)"); x.fillStyle = g; x.fillRect(x0, y0, w, h) }
      break
    }
    default: x.fillStyle = hex(d.faixa); x.fillRect(x0, y0, w, h); ruido(x, x0, y0, w, h, 0.05, 900)
  }
  x.restore()
}

/** O que fica pendurado no retrovisor (64 × 128): o cordão vem do alto da região. */
function pingente(x: CanvasRenderingContext2D, p: Pingente, x0: number, y0: number, d: DadosDoAtlas) {
  const cx = x0 + 32
  x.strokeStyle = "#e5e7eb"; x.lineWidth = 2; x.beginPath(); x.moveTo(cx, y0); x.lineTo(cx, y0 + 30); x.stroke()
  if (p === "omamori") {
    // a bolsinha de brocado de amuleto, na cor do carro, com o nó em cima
    const cor = luma(d.corpo) < 0.15 ? 0xb91c1c : d.corpo
    retRedondo(x, cx - 18, y0 + 34, 36, 64, 8); x.fillStyle = hex(cor); x.fill()
    x.strokeStyle = "#fbbf24"; x.lineWidth = 2; x.stroke()
    x.fillStyle = "rgba(251,191,36,0.55)"; for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) x.fillRect(cx - 13 + i * 10, y0 + 44 + j * 10, 4, 4)
    x.fillStyle = "#fbbf24"; x.beginPath(); x.arc(cx, y0 + 78, 7, 0, Math.PI * 2); x.fill()
    x.strokeStyle = "#f8fafc"; x.lineWidth = 3; x.beginPath(); x.arc(cx - 5, y0 + 31, 5, 0, Math.PI * 2); x.arc(cx + 5, y0 + 31, 5, 0, Math.PI * 2); x.stroke()
    x.fillStyle = hex(cor); x.fillRect(cx - 3, y0 + 98, 2, 20); x.fillRect(cx + 1, y0 + 98, 2, 24)
  } else if (p === "cheirinho") {
    // o pinheirinho de papelão (perfumado), verde, com um selo
    x.fillStyle = "#16a34a"; x.beginPath(); x.moveTo(cx, y0 + 30)
    for (const [dx, dy] of [[14, 52], [8, 52], [22, 80], [12, 80], [26, 108], [4, 108], [4, 120], [-4, 120], [-4, 108], [-26, 108], [-12, 80], [-22, 80], [-8, 52], [-14, 52]]) x.lineTo(cx + dx, y0 + dy)
    x.closePath(); x.fill(); x.strokeStyle = "#14532d"; x.lineWidth = 1.5; x.stroke()
    x.fillStyle = "#fef08a"; x.fillRect(cx - 12, y0 + 84, 24, 10)
  } else {
    // o par de dados de pelúcia
    for (const [dx, dy, n] of [[-12, 46, 5], [10, 74, 3]] as const) {
      retRedondo(x, cx + dx - 13, y0 + dy - 13, 26, 26, 6); x.fillStyle = "#f8fafc"; x.fill()
      x.fillStyle = "#111111"
      const pts = n === 5 ? [[-6, -6], [6, -6], [0, 0], [-6, 6], [6, 6]] : [[-6, -6], [0, 0], [6, 6]]
      for (const [px, py] of pts) { x.beginPath(); x.arc(cx + dx + px, y0 + dy + py, 2.6, 0, Math.PI * 2); x.fill() }
    }
  }
}

/** Um adesivo recortado (128 × 64): o fundo de cantos redondos e o texto. */
function adesivo(x: CanvasRenderingContext2D, [texto, fundo, cor]: readonly [string, string, string], x0: number, y0: number) {
  retRedondo(x, x0 + 4, y0 + 12, 120, 40, 10); x.fillStyle = fundo; x.fill()
  x.strokeStyle = "#ffffff"; x.lineWidth = 3; x.stroke()
  x.fillStyle = cor; x.font = "italic 900 20px system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"
  x.fillText(texto, x0 + 64, y0 + 33, 110)
}

/** O relógio do turbo (64 × 64): o fundo preto, os traços, o ponteiro parado em vácuo. */
function manometro(x: CanvasRenderingContext2D, x0: number, y0: number, luz: string) {
  const cx = x0 + 32, cy = y0 + 32
  x.fillStyle = "#050506"; x.beginPath(); x.arc(cx, cy, 30, 0, Math.PI * 2); x.fill()
  x.strokeStyle = "#e5e7eb"; x.lineWidth = 1.5
  for (let k = 0; k <= 10; k++) { const a = Math.PI * 0.75 + (k / 10) * Math.PI * 1.5; x.beginPath(); x.moveTo(cx + Math.cos(a) * 22, cy + Math.sin(a) * 22); x.lineTo(cx + Math.cos(a) * 27, cy + Math.sin(a) * 27); x.stroke() }
  x.strokeStyle = "#ef4444"; x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, 25, Math.PI * 1.95, Math.PI * 2.25); x.stroke()
  x.strokeStyle = luz; x.lineWidth = 2.5; const a = Math.PI * 1.05; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * 22, cy + Math.sin(a) * 22); x.stroke()
  x.fillStyle = "#e5e7eb"; x.font = "bold 9px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("TURBO", cx, cy + 14)
}

/**
 * Desenha o atlas da cabine: `x` é o mapa (o que se vê) e `e` o brilho (o que acende sozinho:
 * a luz ambiente e o relógio do turbo; o resto preto).
 */
export function desenharAtlas(x: CanvasRenderingContext2D, e: CanvasRenderingContext2D, d: DadosDoAtlas) {
  const S = ATLAS.lado, R = ATLAS.regioes, cos = corDaCostura(d), id = d.ident
  x.clearRect(0, 0, S, S)
  e.fillStyle = "#000000"; e.fillRect(0, 0, S, S)
  // o canto branco (as peças lisas: a cor fica no vértice)
  x.fillStyle = "#ffffff"; x.fillRect(...R.branco)
  // o emblema (transparente em volta: o material corta) e o letreiro da marca
  desenharEmblema(x, d.marca, R.emblema[0] + 64, R.emblema[1] + 64, 58)
  desenharLetreiro(x, d.marca, d.modelo, ...R.letreiro)
  manometro(x, R.manometro[0], R.manometro[1], d.luz); manometro(e, R.manometro[0], R.manometro[1], d.luz)
  if (id.adesivos[0]) adesivo(x, id.adesivos[0], R.adesivo1[0], R.adesivo1[1])
  if (id.adesivos[1]) adesivo(x, id.adesivos[1], R.adesivo2[0], R.adesivo2[1])
  if (id.pingente) pingente(x, id.pingente, R.pingente[0], R.pingente[1], d)
  // o banco: o miolo com o desenho e a lateral lisa com a costura
  tecido(x, id.tecido, ...R.banco, d.banco, cos)
  {
    const [x0, y0, w, h] = R.lateral
    x.fillStyle = tom(d.banco, id.jeito === "corrida" ? 0 : -0.25); x.fillRect(x0, y0, w, h)
    ruido(x, x0, y0, w, h, 0.05, 200)
    for (const f of [0.12, 0.88]) { costura(x, x0 + w * f, y0, x0 + w * f, y0 + h, hex(cos)); costura(x, x0, y0 + h * f, x0 + w, y0 + h * f, hex(cos)) }
  }
  // o aro do volante: couro furadinho com a costura, madeira ou alcantara
  {
    const [x0, y0, w, h] = R.aro
    if (id.aroDe === "madeira") friso(x, "madeira", x0, y0, w, h, d)
    else {
      x.fillStyle = hex(d.aro); x.fillRect(x0, y0, w, h); ruido(x, x0, y0, w, h, id.aroDe === "alcantara" ? 0.1 : 0.05, 600)
      if (id.aroDe === "couro") { x.fillStyle = "rgba(0,0,0,0.35)"; for (let j = 6; j < h; j += 8) for (let i = 4; i < w; i += 8) x.fillRect(x0 + i, y0 + j, 2, 2) }
      for (const f of [0.25, 0.75]) costura(x, x0, y0 + h * f, x0 + w, y0 + h * f, hex(cos), 2.5)
    }
  }
  // os raios do volante: alumínio furado no de rua, cromo no muscle, preto fosco no resto
  {
    const [x0, y0, w, h] = R.raio
    const g = x.createLinearGradient?.(0, y0, 0, y0 + h)
    const claro = id.jeito === "rua90" || id.jeito === "muscle"
    if (g) { g.addColorStop(0, claro ? "#e5e7eb" : "#2a2c31"); g.addColorStop(0.5, claro ? "#8b9099" : "#141518"); g.addColorStop(1, claro ? "#d1d5db" : "#24262b"); x.fillStyle = g } else x.fillStyle = claro ? "#c0c4cc" : "#1b1c1f"
    x.fillRect(x0, y0, w, h)
    if (id.jeito === "rua90") { x.fillStyle = "#0b0b0d"; for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(x0 + 20 + i * 28, y0 + h / 2, 7, 0, Math.PI * 2); x.fill() } }
  }
  // a porta: o forro, o miolo no tecido do banco, o apoio de braço e o alto-falante na frente
  {
    const [x0, y0, w, h] = R.porta
    if (id.jeito === "corrida") {
      friso(x, "carbono", x0, y0, w, h, d)
      x.fillStyle = "#dc2626"; x.fillRect(x0 + w * 0.7, y0 + h * 0.2, w * 0.2, 10) // a alça de puxar
    } else {
      x.fillStyle = hex(d.forro); x.fillRect(x0, y0, w, h); ruido(x, x0, y0, w, h, 0.04, 400)
      tecido(x, id.tecido, x0 + 16, y0 + 14, w * 0.62, h * 0.36, d.banco, cos)
      x.fillStyle = tom(d.forro, -0.4); x.fillRect(x0 + 10, y0 + h * 0.56, w * 0.7, 12)
      if (id.jeito === "gt") friso(x, id.acabamento, x0, y0 + h * 0.5, w, 8, d)
      x.fillStyle = "#16171a"; x.beginPath(); x.arc(x0 + w * 0.82, y0 + h * 0.75, 22, 0, Math.PI * 2); x.fill()
      x.fillStyle = "#3a3c41"; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (i * i + j * j <= 5) x.fillRect(x0 + w * 0.82 + i * 7 - 1, y0 + h * 0.75 + j * 7 - 1, 3, 3)
      // a maçaneta de dentro, cromada, na frente
      retRedondo(x, x0 + w * 0.8, y0 + h * 0.18, 34, 14, 6); x.fillStyle = "#9ca3af"; x.fill()
    }
  }
  // o painel de botões das cabines de corrida
  {
    const [x0, y0, w, h] = R.botoes
    x.fillStyle = "#111214"; x.fillRect(x0, y0, w, h)
    const nomes = ["IGN", "PARTIDA", "PIT", "LUZ", "LIMP", "VENT"]
    x.font = "bold 9px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"
    nomes.forEach((n, k) => {
      const px = x0 + 12 + (k % 3) * 40, py = y0 + 8 + Math.floor(k / 3) * 30
      x.fillStyle = k === 1 ? "#dc2626" : "#e5e7eb"; x.fillRect(px, py, 16, 10)
      x.fillStyle = "#cbd5e1"; x.fillText(n, px + 8, py + 18)
    })
  }
  // o espelho do retrovisor: um céu borrado
  {
    const [x0, y0, w, h] = R.espelho
    const g = x.createLinearGradient?.(0, y0, 0, y0 + h)
    if (g) { g.addColorStop(0, "#8fb3d9"); g.addColorStop(0.6, "#56657a"); g.addColorStop(1, "#2a2e35"); x.fillStyle = g } else x.fillStyle = "#56657a"
    x.fillRect(x0, y0, w, h); x.strokeStyle = "#0b0b0d"; x.lineWidth = 6; x.strokeRect(x0 + 3, y0 + 3, w - 6, h - 6)
  }
  // a grade do câmbio na manopla (o alto dela): o H com as marchas ou o + e − do sequencial
  {
    const [x0, y0, w] = R.padrao, cx = x0 + w / 2, cy = y0 + w / 2
    x.fillStyle = "#121315"; x.beginPath(); x.arc(cx, cy, w / 2 - 2, 0, Math.PI * 2); x.fill()
    x.strokeStyle = hex(d.destaque); x.lineWidth = 4; x.stroke()
    x.strokeStyle = "#f8fafc"; x.fillStyle = "#f8fafc"; x.lineWidth = 4; x.textAlign = "center"; x.textBaseline = "middle"
    if (d.sequencial) {
      x.font = "bold 34px sans-serif"; x.fillText("+", cx, cy - 32); x.fillText("−", cx, cy + 34)
      x.font = "bold 22px sans-serif"; x.fillText("N", cx, cy)
    } else {
      // o H: as colunas (1-2, 3-4, 5-6) e a ré no canto; o alto da manopla aponta para a frente
      const n = Math.max(4, Math.min(6, d.marchas)), cols = Math.ceil(n / 2) + (n % 2 === 0 ? 1 : 0), dx = 76 / Math.max(1, cols - 1)
      const xs = Array.from({ length: cols }, (_, k) => cx - 38 + k * dx)
      x.beginPath(); x.moveTo(xs[0], cy); x.lineTo(xs[cols - 1], cy); x.stroke()
      x.font = "bold 18px sans-serif"
      let m = 1
      for (const px of xs) {
        x.beginPath(); x.moveTo(px, cy - 26); x.lineTo(px, cy + 26); x.stroke()
        const cima = m <= n ? String(m++) : "", baixo = m <= n ? String(m++) : ""
        if (cima) x.fillText(cima, px, cy - 40)
        if (baixo) x.fillText(baixo, px, cy + 40)
      }
      // a ré embaixo da última coluna
      x.fillStyle = "#f87171"; x.fillText("R", xs[cols - 1], cy + 40)
    }
  }
  // o friso, a luz ambiente, o cinto, o pedal e o corta-corrente
  friso(x, id.acabamento, ...R.faixa, d)
  {
    const [x0, y0, w, h] = R.luz
    x.fillStyle = "#000000"; x.fillRect(x0, y0, w, h)
    for (const c of [x, e]) {
      const g = c.createLinearGradient?.(0, y0, 0, y0 + h)
      if (g) { g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.5, d.luz); g.addColorStop(1, "rgba(0,0,0,0)") }
      c.fillStyle = g ?? d.luz; c.fillRect(x0, y0, w, h)
    }
  }
  {
    const [x0, y0, w, h] = R.cinto, cor = id.jeito === "corrida" ? 0xdc2626 : luma(d.corpo) < 0.15 ? 0xdc2626 : d.corpo
    x.fillStyle = hex(cor); x.fillRect(x0, y0, w, h)
    x.fillStyle = "rgba(0,0,0,0.2)"; for (let i = 0; i < w; i += 4) x.fillRect(x0 + i, y0, 1, h)
    costura(x, x0, y0 + 4, x0 + w, y0 + 4, "#111111", 1.5); costura(x, x0, y0 + h - 4, x0 + w, y0 + h - 4, "#111111", 1.5)
    x.fillStyle = "#d1d5db"; x.fillRect(x0 + w * 0.45, y0 + 2, 26, h - 4)
  }
  {
    const [x0, y0, w, h] = R.pedal
    x.fillStyle = "#b8bcc3"; x.fillRect(x0, y0, w, h)
    x.fillStyle = "#1b1c1f"; for (let i = 8; i < w; i += 12) for (let j = 6; j < h; j += 10) x.fillRect(x0 + i, y0 + j, 6, 4)
  }
  {
    // o corta-corrente: o triângulo azul com a faísca vermelha (o símbolo de pista)
    const [x0, y0, w] = R.corta, cx = x0 + w / 2
    x.fillStyle = "#f8fafc"; x.fillRect(x0, y0, w, w)
    x.fillStyle = "#1d4ed8"; x.beginPath(); x.moveTo(cx, y0 + 6); x.lineTo(x0 + w - 6, y0 + w - 8); x.lineTo(x0 + 6, y0 + w - 8); x.closePath(); x.fill()
    x.fillStyle = "#dc2626"; x.beginPath(); x.moveTo(cx + 4, y0 + 18); x.lineTo(cx - 8, y0 + 38); x.lineTo(cx, y0 + 38); x.lineTo(cx - 4, y0 + 52); x.lineTo(cx + 8, y0 + 32); x.lineTo(cx, y0 + 32); x.closePath(); x.fill()
  }
}
