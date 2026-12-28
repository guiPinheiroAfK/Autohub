// AutoDash V4 — as texturas do Autorama do Quarto (pacote F do polimento gráfico; dono, 28/12:
// "o quarto e a garagem vão precisar subir o nível"): o papel de parede e um atlas só com o que é
// pintado (os pôsteres, os quadros, o relógio, o calendário, o adesivo) e o que acende (a tela do
// notebook, o placar de voltas, o despertador). Tudo desenhado no canvas na hora: nenhum arquivo.
//
// O atlas vem em dois canvas do mesmo tamanho: `mapa` (a cor, lida com a luz da cena) e `brilho` (o
// que acende, no `emissiveMap` do mesmo material). O que acende é preto no `mapa` e o que não acende
// é preto no `brilho`: uma chamada de desenho para tudo.
import { CanvasTexture, ClampToEdgeWrapping, RepeatWrapping, SRGBColorSpace } from "three"
import { sorteio } from "./cenario-pecas"

/** Metros (na escala do carro) de um ladrilho do papel de parede na largura. */
export const PAPEL_LADRILHO = 32
/** A altura (m do chão) do rodameio: embaixo o lambri verde, em cima o papel creme listrado. */
export const RODAMEIO = 58

/**
 * O papel de parede: um ladrilho de 32 m de largura e a parede inteira de altura (o `v` vai do chão
 * ao teto, sem repetir). Embaixo do rodameio, o lambri de tábuas verde-sálvia; em cima, o creme com
 * listras finas e foguetinhos e estrelas miúdos, do jeito de quarto de criança.
 */
export function texPapelDeParede(teto: number): CanvasTexture {
  const L = 256, A = 512, cv = document.createElement("canvas"); cv.width = L; cv.height = A
  const x = cv.getContext("2d")!, rnd = sorteio(2864)
  const corte = Math.round(A * (1 - RODAMEIO / teto)) // a linha do rodameio no canvas (o topo é o teto)
  // o creme de cima, com a luz quase nada mais clara no meio da listra
  x.fillStyle = "#efe4cc"; x.fillRect(0, 0, L, corte)
  for (const [u, w, cor] of [[24, 10, "#dfe5cf"], [38, 3, "#c9d3b8"], [152, 10, "#dfe5cf"], [166, 3, "#c9d3b8"]] as const) { x.fillStyle = cor; x.fillRect(u, 0, w, corte) }
  // os foguetinhos e as estrelas entre as listras (sálvia e um terracota apagado)
  for (let k = 0; k < 9; k++) {
    const cx = (k % 2 ? 210 : 96) + (rnd() - 0.5) * 18, cy = 30 + k * ((corte - 50) / 8)
    x.fillStyle = k % 3 ? "#b9c6a6" : "#d9a98a"
    if (k % 2) { // a estrelinha de cinco pontas
      x.beginPath()
      for (let p = 0; p < 10; p++) { const r = p % 2 ? 3 : 7, a = -Math.PI / 2 + p * Math.PI / 5; x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) }
      x.closePath(); x.fill()
    } else { // o foguete: o corpo, a ponta e as aletas
      x.fillRect(cx - 3, cy - 6, 6, 12); x.beginPath(); x.moveTo(cx - 3, cy - 6); x.lineTo(cx, cy - 12); x.lineTo(cx + 3, cy - 6); x.fill()
      x.fillRect(cx - 6, cy + 3, 3, 4); x.fillRect(cx + 3, cy + 3, 3, 4)
    }
  }
  // o papel envelhecido de leve: manchinhas claras e escuras
  for (let k = 0; k < 900; k++) { x.fillStyle = rnd() < 0.5 ? "rgba(255,255,255,.05)" : "rgba(90,70,40,.05)"; x.fillRect(rnd() * L, rnd() * corte, 2, 2) }
  // o lambri: tábuas verticais verde-sálvia com a fresta escura e o friso de cima
  x.fillStyle = "#8fa486"; x.fillRect(0, corte, L, A - corte)
  for (let u = 0; u < L; u += 32) {
    x.fillStyle = "#9db093"; x.fillRect(u + 3, corte + 6, 24, A - corte - 6)
    x.fillStyle = "#71866b"; x.fillRect(u, corte, 3, A - corte)
  }
  x.fillStyle = "#7a8f73"; x.fillRect(0, corte, L, 6)
  const t = new CanvasTexture(cv)
  t.wrapS = RepeatWrapping; t.wrapT = ClampToEdgeWrapping; t.colorSpace = SRGBColorSpace
  return t
}

/** Um retângulo do atlas em pixels (x, y do topo, largura, altura) e se ele acende. */
interface Pedaco { x: number; y: number; w: number; h: number; acende?: boolean }

/** O que tem no atlas do quarto (o canvas tem 1024 × 512). */
export const PEDACOS = {
  /** Pôster "TURBO 64": o carro de corrida no pôr do sol. */
  turbo: { x: 0, y: 0, w: 256, h: 384 },
  /** Pôster "CORRIDA NOTURNA": a cidade de neon e o rastro do farol. */
  noturna: { x: 256, y: 0, w: 256, h: 384 },
  /** O desenho de criança emoldurado (casa, sol, família, o carrinho). */
  desenho: { x: 512, y: 0, w: 256, h: 192 },
  /** O quadro do mar com o farol. */
  mar: { x: 768, y: 0, w: 256, h: 192 },
  /** O quadro da bandeirada com a taça. */
  taca: { x: 512, y: 192, w: 256, h: 192 },
  /** O mostrador do relógio de parede (10:10, como nas fotos de loja). */
  relogio: { x: 768, y: 192, w: 192, h: 192 },
  /** O calendário de dezembro. */
  calendario: { x: 960, y: 192, w: 64, h: 96 },
  /** O adesivo do raio ("VRUM!") na tampa do notebook. */
  adesivo: { x: 0, y: 384, w: 128, h: 128 },
  /** A tela do notebook: um joguinho de corrida aceso. */
  tela: { x: 128, y: 384, w: 256, h: 128, acende: true },
  /** O placar de voltas do autorama. */
  placar: { x: 384, y: 384, w: 128, h: 64, acende: true },
  /** Os dígitos vermelhos do despertador. */
  despertador: { x: 384, y: 448, w: 128, h: 64, acende: true },
  /** A luz-noturna de tomada (a lua sorrindo). */
  luzNoturna: { x: 512, y: 384, w: 64, h: 64, acende: true },
} satisfies Record<string, Pedaco>
export type NomePedaco = keyof typeof PEDACOS

const ATLAS_L = 1024, ATLAS_A = 512

/** As coordenadas de textura (u0, v0, u1, v1) de um pedaço (o canvas vira de cabeça para baixo no `flipY`). */
export function uvDe(nome: NomePedaco): [number, number, number, number] {
  const p = PEDACOS[nome]
  return [p.x / ATLAS_L, 1 - (p.y + p.h) / ATLAS_A, (p.x + p.w) / ATLAS_L, 1 - p.y / ATLAS_A]
}

/** Texto centrado que cabe na largura `max` (encolhe a fonte se precisar). */
function texto(x: CanvasRenderingContext2D, t: string, cx: number, cy: number, px: number, max: number, peso = "bold") {
  x.font = `${peso} ${px}px system-ui, sans-serif`
  const w = x.measureText(t).width
  if (w > max) x.font = `${peso} ${Math.floor(px * max / w)}px system-ui, sans-serif`
  x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(t, cx, cy)
}

/** Um carro de corrida de perfil, baixo e largo (o mesmo desenho nos dois pôsteres). */
function carroDePerfil(x: CanvasRenderingContext2D, cx: number, cy: number, s: number, cor: string) {
  x.fillStyle = cor
  x.beginPath(); x.moveTo(cx - 60 * s, cy); x.lineTo(cx - 56 * s, cy - 14 * s); x.lineTo(cx - 20 * s, cy - 18 * s); x.lineTo(cx - 4 * s, cy - 32 * s)
  x.lineTo(cx + 26 * s, cy - 32 * s); x.lineTo(cx + 48 * s, cy - 16 * s); x.lineTo(cx + 64 * s, cy - 12 * s); x.lineTo(cx + 66 * s, cy); x.closePath(); x.fill()
  x.fillStyle = "rgba(20,30,60,.85)"; x.beginPath(); x.moveTo(cx - 2 * s, cy - 29 * s); x.lineTo(cx + 24 * s, cy - 29 * s); x.lineTo(cx + 40 * s, cy - 17 * s); x.lineTo(cx - 14 * s, cy - 17 * s); x.closePath(); x.fill()
  x.fillStyle = "#111"
  for (const r of [-36, 40]) { x.beginPath(); x.arc(cx + r * s, cy, 12 * s, 0, 7); x.fill() }
  x.fillStyle = "#bbb"
  for (const r of [-36, 40]) { x.beginPath(); x.arc(cx + r * s, cy, 5 * s, 0, 7); x.fill() }
}

/** O atlas do quarto: `mapa` (a cor) e `brilho` (o que acende). */
export function atlasDoQuarto(): { mapa: CanvasTexture; brilho: CanvasTexture } {
  const cvs = [0, 1].map(() => { const c = document.createElement("canvas"); c.width = ATLAS_L; c.height = ATLAS_A; return c })
  const m = cvs[0].getContext("2d")!, b = cvs[1].getContext("2d")!, rnd = sorteio(6464)
  m.fillStyle = "#000"; m.fillRect(0, 0, ATLAS_L, ATLAS_A); b.fillStyle = "#000"; b.fillRect(0, 0, ATLAS_L, ATLAS_A)

  // ── TURBO 64: o pôr do sol listrado, o sol, o carro vermelho e o título ──
  {
    const { x: X, y: Y, w: W, h: H } = PEDACOS.turbo
    const g = m.createLinearGradient(0, Y, 0, Y + H); g.addColorStop(0, "#2b1055"); g.addColorStop(0.55, "#d6336c"); g.addColorStop(1, "#ffb347")
    m.fillStyle = g; m.fillRect(X, Y, W, H)
    m.fillStyle = "#ffe066"; m.beginPath(); m.arc(X + W / 2, Y + 210, 70, 0, 7); m.fill()
    m.fillStyle = "#d6336c"; for (let k = 0; k < 6; k++) m.fillRect(X, Y + 196 + k * 14, W, 4 + k)
    m.fillStyle = "#1a0b2e"; m.fillRect(X, Y + 268, W, H - 268)
    m.strokeStyle = "#ff5ab4"; m.lineWidth = 2
    for (let k = -6; k <= 6; k++) { m.beginPath(); m.moveTo(X + W / 2 + k * 8, Y + 268); m.lineTo(X + W / 2 + k * 60, Y + H); m.stroke() }
    for (let k = 0; k < 5; k++) { const yy = Y + 268 + (k * k + 1) * 4.5; m.beginPath(); m.moveTo(X, yy); m.lineTo(X + W, yy); m.stroke() }
    carroDePerfil(m, X + W / 2, Y + 300, 1.45, "#e8202a")
    m.fillStyle = "#fff"; texto(m, "TURBO", X + W / 2, Y + 50, 64, W - 24, "900")
    m.fillStyle = "#ffe066"; texto(m, "64", X + W / 2, Y + 110, 72, W - 24, "900")
    m.fillStyle = "#fff"; texto(m, "O MAIS RÁPIDO DO QUARTEIRÃO", X + W / 2, Y + H - 22, 16, W - 24)
    m.strokeStyle = "#fff"; m.lineWidth = 6; m.strokeRect(X + 3, Y + 3, W - 6, H - 6)
  }
  // ── CORRIDA NOTURNA: a cidade de noite, os prédios com janela e o rastro dos faróis ──
  {
    const { x: X, y: Y, w: W, h: H } = PEDACOS.noturna
    const g = m.createLinearGradient(0, Y, 0, Y + H); g.addColorStop(0, "#050816"); g.addColorStop(1, "#1b1f4a")
    m.fillStyle = g; m.fillRect(X, Y, W, H)
    for (let k = 0; k < 10; k++) {
      const w = 18 + rnd() * 26, h = 90 + rnd() * 150, x0 = X + k * 26 - 4
      m.fillStyle = "#0b0d1f"; m.fillRect(x0, Y + 300 - h, w, h)
      for (let a = Y + 306 - h; a < Y + 294; a += 10) for (let c = x0 + 3; c < x0 + w - 4; c += 7) if (rnd() < 0.4) { m.fillStyle = rnd() < 0.5 ? "#ff3fa4" : rnd() < 0.5 ? "#3fe0ff" : "#ffd58a"; m.fillRect(c, a, 3, 4) }
    }
    m.fillStyle = "#14162c"; m.fillRect(X, Y + 300, W, H - 300)
    for (const [cor, yy] of [["#ff2d55", Y + 318], ["#ffe9a8", Y + 330], ["#3fe0ff", Y + 342]] as const) { m.fillStyle = cor; m.fillRect(X, yy, W, 3) }
    carroDePerfil(m, X + W * 0.62, Y + 340, 0.9, "#3fe0ff")
    m.shadowColor = "#ff3fa4"; m.shadowBlur = 16; m.fillStyle = "#ff7ac6"
    texto(m, "CORRIDA", X + W / 2, Y + 52, 50, W - 20, "900")
    m.shadowColor = "#3fe0ff"; m.fillStyle = "#9ff5ff"; texto(m, "NOTURNA", X + W / 2, Y + 104, 50, W - 20, "900")
    m.shadowBlur = 0
    m.fillStyle = "#fff"; texto(m, "OS PNEUS CARECAS · AO VIVO", X + W / 2, Y + H - 16, 15, W - 20)
  }
  // ── o desenho de criança: o céu azul, o sol de raios, a casa, a família de palito e o carrinho ──
  {
    const { x: X, y: Y, w: W, h: H } = PEDACOS.desenho
    m.fillStyle = "#fbf8f0"; m.fillRect(X, Y, W, H)
    m.fillStyle = "#8ecbff"; m.fillRect(X + 10, Y + 10, W - 20, 30)
    m.fillStyle = "#ffd23f"; m.beginPath(); m.arc(X + 210, Y + 46, 18, 0, 7); m.fill()
    m.strokeStyle = "#ffb000"; m.lineWidth = 3
    for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5; m.beginPath(); m.moveTo(X + 210 + Math.cos(a) * 22, Y + 46 + Math.sin(a) * 22); m.lineTo(X + 210 + Math.cos(a) * 32, Y + 46 + Math.sin(a) * 32); m.stroke() }
    m.fillStyle = "#6fcf4f"; m.fillRect(X + 10, Y + 150, W - 20, 32)
    m.fillStyle = "#ef6f5f"; m.fillRect(X + 30, Y + 90, 70, 60)
    m.fillStyle = "#8a3b2a"; m.beginPath(); m.moveTo(X + 22, Y + 92); m.lineTo(X + 65, Y + 56); m.lineTo(X + 108, Y + 92); m.fill()
    m.fillStyle = "#5a3bd6"; m.fillRect(X + 56, Y + 118, 18, 32)
    m.strokeStyle = "#222"; m.lineWidth = 3
    for (const [px, alto] of [[130, 46], [150, 52], [170, 34]] as const) {
      const topo = Y + 150 - alto
      m.beginPath(); m.arc(X + px, topo, 7, 0, 7); m.stroke()
      m.beginPath(); m.moveTo(X + px, topo + 7); m.lineTo(X + px, Y + 136); m.lineTo(X + px - 7, Y + 150); m.moveTo(X + px, Y + 136); m.lineTo(X + px + 7, Y + 150)
      m.moveTo(X + px - 10, topo + 18); m.lineTo(X + px + 10, topo + 18); m.stroke()
    }
    carroDePerfil(m, X + 210, Y + 168, 0.42, "#e8202a")
    m.fillStyle = "#e8202a"; texto(m, "EU E O TURBO", X + W / 2, Y + 26, 18, W - 40)
  }
  // ── o mar com o farol de listras ──
  {
    const { x: X, y: Y, w: W, h: H } = PEDACOS.mar
    const g = m.createLinearGradient(0, Y, 0, Y + H); g.addColorStop(0, "#ffd6a5"); g.addColorStop(0.5, "#ff9f80"); g.addColorStop(0.52, "#2f6f9f"); g.addColorStop(1, "#173e5f")
    m.fillStyle = g; m.fillRect(X, Y, W, H)
    m.fillStyle = "rgba(255,255,255,.35)"; for (let k = 0; k < 40; k++) m.fillRect(X + rnd() * W, Y + 100 + rnd() * 90, 10 + rnd() * 16, 2)
    m.fillStyle = "#4a4038"; m.beginPath(); m.moveTo(X + 150, Y + 192); m.lineTo(X + 200, Y + 140); m.lineTo(X + 256, Y + 150); m.lineTo(X + 256, Y + 192); m.fill()
    for (let k = 0; k < 4; k++) { m.fillStyle = k % 2 ? "#fff" : "#d11a2a"; m.fillRect(X + 196, Y + 70 + k * 18, 16, 18) }
    m.fillStyle = "#ffe066"; m.fillRect(X + 194, Y + 58, 20, 12)
  }
  // ── a bandeirada e a taça ──
  {
    const { x: X, y: Y, w: W, h: H } = PEDACOS.taca
    m.fillStyle = "#1d2b53"; m.fillRect(X, Y, W, H)
    for (let a = 0; a < 6; a++) for (let c = 0; c < 8; c++) { m.fillStyle = (a + c) % 2 ? "#f4f4f4" : "#151515"; m.fillRect(X + 14 + c * 14, Y + 20 + a * 14, 14, 14) }
    m.fillStyle = "#c9a227"
    m.beginPath(); m.moveTo(X + 160, Y + 40); m.lineTo(X + 230, Y + 40); m.lineTo(X + 218, Y + 100); m.lineTo(X + 172, Y + 100); m.fill()
    m.fillRect(X + 188, Y + 100, 14, 24); m.fillRect(X + 170, Y + 124, 50, 12)
    m.fillStyle = "#ffe58a"; m.fillRect(X + 170, Y + 46, 10, 40)
    m.fillStyle = "#fff"; texto(m, "1º LUGAR · COPA DO QUARTO", X + W / 2, Y + H - 28, 18, W - 24)
  }
  // ── o relógio de parede: o mostrador branco, os números, os ponteiros em 10:10 ──
  {
    const { x: X, y: Y, w: W } = PEDACOS.relogio, cx = X + W / 2, cy = Y + W / 2
    m.fillStyle = "#2c6e9b"; m.fillRect(X, Y, W, W)
    m.fillStyle = "#fbfaf5"; m.beginPath(); m.arc(cx, cy, W / 2 - 4, 0, 7); m.fill()
    m.fillStyle = "#222"
    for (let h = 1; h <= 12; h++) { const a = -Math.PI / 2 + h * Math.PI / 6; texto(m, String(h), cx + Math.cos(a) * 70, cy + Math.sin(a) * 70, 22, 40) }
    m.strokeStyle = "#222"; m.lineCap = "round"
    for (const [a, r, w] of [[-Math.PI / 2 + 10 * Math.PI / 6 + Math.PI / 36, 46, 8], [-Math.PI / 2 + 2 * Math.PI / 6, 64, 5]] as const) { m.lineWidth = w; m.beginPath(); m.moveTo(cx, cy); m.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); m.stroke() }
    m.strokeStyle = "#d11a2a"; m.lineWidth = 2; m.beginPath(); m.moveTo(cx, cy); m.lineTo(cx + 60, cy + 30); m.stroke()
    m.fillStyle = "#d11a2a"; m.beginPath(); m.arc(cx, cy, 6, 0, 7); m.fill()
  }
  // ── o calendário de dezembro (o dia de hoje riscado) ──
  {
    const { x: X, y: Y, w: W, h: H } = PEDACOS.calendario
    m.fillStyle = "#fbfaf5"; m.fillRect(X, Y, W, H)
    m.fillStyle = "#d11a2a"; m.fillRect(X, Y, W, 22); m.fillStyle = "#fff"; texto(m, "DEZ", X + W / 2, Y + 11, 14, W - 6)
    for (let d = 0; d < 35; d++) { m.fillStyle = d === 27 ? "#d11a2a" : "#999"; m.fillRect(X + 4 + (d % 7) * 8.4, Y + 28 + Math.floor(d / 7) * 12, 6, 8) }
  }
  // ── o adesivo do raio ──
  {
    const { x: X, y: Y, w: W } = PEDACOS.adesivo
    m.fillStyle = "#1d1a2e"; m.beginPath(); m.arc(X + W / 2, Y + W / 2, W / 2 - 4, 0, 7); m.fill()
    m.fillStyle = "#ffd23f"; m.beginPath()
    for (const [a, c] of [[70, 10], [40, 64], [62, 64], [50, 118], [92, 52], [68, 52], [84, 10]] as const) m.lineTo(X + a, Y + c)
    m.closePath(); m.fill()
    m.fillStyle = "#ff3fa4"; texto(m, "VRUM!", X + W / 2, Y + 100, 22, W - 30, "900")
  }
  // ── o que acende: a tela do joguinho, o placar e o despertador ──
  {
    const { x: X, y: Y, w: W, h: H } = PEDACOS.tela
    const g = b.createLinearGradient(0, Y, 0, Y + H); g.addColorStop(0, "#0a2a6b"); g.addColorStop(1, "#06143a")
    b.fillStyle = g; b.fillRect(X, Y, W, H)
    b.fillStyle = "#1f8f4a"; b.fillRect(X, Y + 60, W, H - 60)
    b.fillStyle = "#3a3e46"; b.beginPath(); b.moveTo(X + 110, Y + 60); b.lineTo(X + 146, Y + 60); b.lineTo(X + 236, Y + H); b.lineTo(X + 20, Y + H); b.fill()
    b.fillStyle = "#fff"; for (let k = 0; k < 4; k++) b.fillRect(X + 126, Y + 66 + k * 16, 4, 8 + k * 2)
    b.fillStyle = "#ff3f5e"; b.fillRect(X + 108, Y + 96, 40, 18); b.fillStyle = "#111"; b.fillRect(X + 108, Y + 110, 10, 6); b.fillRect(X + 138, Y + 110, 10, 6)
    b.fillStyle = "#9ff5ff"; texto(b, "VOLTA 2/5", X + 52, Y + 16, 16, 90)
    b.fillStyle = "#ffd23f"; texto(b, "1º", X + W - 26, Y + 16, 20, 40, "900")
  }
  {
    const { x: X, y: Y, w: W, h: H } = PEDACOS.placar
    b.fillStyle = "#06140a"; b.fillRect(X, Y, W, H)
    b.fillStyle = "#4dff88"; texto(b, "03", X + 44, Y + H / 2 + 2, 44, 70, "900")
    b.fillStyle = "#ffd23f"; texto(b, "12.48", X + 98, Y + H / 2 + 2, 22, 52, "900")
  }
  {
    const { x: X, y: Y, w: W, h: H } = PEDACOS.despertador
    b.fillStyle = "#140404"; b.fillRect(X, Y, W, H)
    b.fillStyle = "#ff2a2a"; texto(b, "07:30", X + W / 2, Y + H / 2 + 2, 46, W - 12, "900")
  }
  {
    const { x: X, y: Y, w: W } = PEDACOS.luzNoturna
    b.fillStyle = "#ffcf7a"; b.beginPath(); b.arc(X + W / 2, Y + W / 2, W / 2 - 2, 0, 7); b.fill()
    b.fillStyle = "#c98a2a"; b.beginPath(); b.arc(X + W / 2 + 12, Y + W / 2 - 6, W / 2 - 10, 0, 7); b.fill()
  }
  const [mapa, brilho] = cvs.map((c) => { const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t })
  return { mapa, brilho }
}
