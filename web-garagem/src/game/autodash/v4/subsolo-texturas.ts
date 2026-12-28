// AutoDash V4 — as texturas e o montador de quadros da Garagem do Subsolo (pacote G do polimento;
// dono, 28/12: subir o nível da garagem). Tudo pintado em canvas: nenhum arquivo.
//
// O `atlasGaragem` junta numa textura só o que antes era liso (ou era caixa): as siglas e a zebra
// dos pilares, as portas, o armário de mangueira, o exaustor, os números das vagas, as letras do
// andar, o ícone de vaga reservada, a zebra de pedestre, a grelha, o óleo, a água, a marca de pneu
// e a sombra de contato. Assim tudo isso é UMA malha (uma chamada de desenho).
import { BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, SRGBColorSpace } from "three"
import { textura } from "./texturas"

/** O piso de epóxi polido verde-acinzentado, 24 m por ladrilho: desempeno largo, faixas de pneu e junta a cada 8 m. */
export const texPisoGaragem2 = () => textura(512, (x, a) => {
  x.fillStyle = "#6a7370"; x.fillRect(0, 0, 512, 512)
  // as manchas largas do desempeno (repetidas nas bordas, para o ladrilho não aparecer)
  const mancha = (cx: number, cy: number, r: number, cor: string) => {
    for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) {
      if (cx + dx + r < 0 || cx + dx - r > 512 || cy + dy + r < 0 || cy + dy - r > 512) continue
      const g = x.createRadialGradient(cx + dx, cy + dy, 0, cx + dx, cy + dy, r)
      g.addColorStop(0, `rgba(${cor},.16)`); g.addColorStop(1, `rgba(${cor},0)`)
      x.fillStyle = g; x.fillRect(cx + dx - r, cy + dy - r, 2 * r, 2 * r)
    }
  }
  for (let k = 0; k < 34; k++) mancha(a() * 512, a() * 512, 40 + a() * 90, a() < 0.5 ? "30,38,36" : "168,188,180")
  // as faixas onde o pneu passa (nos dois sentidos, largas e fracas)
  x.fillStyle = "rgba(22,24,24,.07)"
  for (const c of [96, 140, 352, 398]) { x.fillRect(0, c, 512, 14); x.fillRect(c + 24, 0, 12, 512) }
  for (let k = 0; k < 5000; k++) { x.fillStyle = a() < 0.5 ? "rgba(220,232,226,.14)" : "rgba(20,24,24,.18)"; x.fillRect(a() * 512, a() * 512, 1, 1) }
  // a junta de dilatação a cada 8 m (três por ladrilho), com o filete claro do lado
  for (let k = 0; k < 3; k++) {
    const c = Math.round((k * 512) / 3)
    x.fillStyle = "rgba(18,22,22,.55)"; x.fillRect(c, 0, 2, 512); x.fillRect(0, c, 512, 2)
    x.fillStyle = "rgba(200,214,208,.18)"; x.fillRect(c + 2, 0, 1, 512); x.fillRect(0, c + 2, 512, 1)
  }
}, 6000 / 24)

const T = 1024
type Ret = readonly [number, number, number, number] // x, y, larg, alt em pixels do atlas

/** Os pedaços do atlas. */
export const QUADROS = {
  siglas: [[0, 0, 128, 128], [128, 0, 128, 128], [256, 0, 128, 128]] as Ret[],
  zebra: [384, 0, 128, 256] as Ret,
  porta: [512, 0, 256, 384] as Ret,
  armario: [768, 0, 192, 256] as Ret,
  exaustor: [0, 128, 192, 192] as Ret,
  numeros: Array.from({ length: 8 }, (_, k): Ret => [k * 128, 384, 128, 96]),
  andares: [[0, 512, 256, 256], [256, 512, 256, 256], [512, 512, 256, 256]] as Ret[], // T, P1, P2
  reservada: [768, 512, 256, 256] as Ret,
  pedestre: [0, 768, 512, 128] as Ret,
  grelha: [512, 768, 256, 64] as Ret,
  sombra: [768, 768, 128, 128] as Ret,
  pneu: [896, 768, 128, 256] as Ret,
  oleo: [[0, 896, 128, 128], [128, 896, 128, 128], [256, 896, 128, 128]] as Ret[],
  agua: [[384, 896, 256, 128], [640, 896, 256, 128]] as Ret[],
}

const SIGLAS = ["T", "P1", "P2"]

export function atlasGaragem(corDoAndar: readonly number[]): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = cv.height = T
  const x = cv.getContext("2d")!
  let s = 977
  const a = () => (s = (s * 16807) % 2147483647) / 2147483647
  const hex = (c: number) => "#" + c.toString(16).padStart(6, "0")
  const texto = (t: string, cx: number, cy: number, px: number, cor: string) => {
    x.font = `bold ${px}px system-ui, sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = cor; x.fillText(t, cx, cy)
  }
  const bolha = (cx: number, cy: number, r: number, cor: string, alfa: number, miolo = 0.55) => {
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r)
    g.addColorStop(0, `rgba(${cor},${alfa})`); g.addColorStop(miolo, `rgba(${cor},${alfa * 0.8})`); g.addColorStop(1, `rgba(${cor},0)`)
    x.fillStyle = g; x.fillRect(cx - r, cy - r, 2 * r, 2 * r)
  }
  // as siglas dos pilares (fundo na cor do andar, letra branca)
  QUADROS.siglas.forEach(([px, py], k) => {
    x.fillStyle = hex(corDoAndar[k]); x.fillRect(px, py, 128, 128)
    x.fillStyle = "#ffffff"; x.fillRect(px + 6, py + 6, 116, 5); x.fillRect(px + 6, py + 117, 116, 5)
    texto(SIGLAS[k], px + 64, py + 68, 74, "#ffffff")
  })
  { // a zebra do pé do pilar: seis faixas de 25 cm
    const [px, py, w, h] = QUADROS.zebra
    for (let k = 0; k < 6; k++) { x.fillStyle = k % 2 ? "#17181b" : "#f2c21b"; x.fillRect(px, py + h - (k + 1) * (h / 6), w, h / 6) }
    const g = x.createLinearGradient(0, py, 0, py + h); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.45)")
    x.fillStyle = g; x.fillRect(px, py, w, h)
  }
  { // a porta corta-fogo da escada
    const [px, py, w, h] = QUADROS.porta
    x.fillStyle = "#2b3034"; x.fillRect(px, py, w, h)
    x.fillStyle = "#56706a"; x.fillRect(px + 16, py + 16, w - 32, h - 16)
    x.fillStyle = "rgba(255,255,255,.14)"; x.fillRect(px + 16, py + 16, 8, h - 16)
    x.fillStyle = "#1d2a2e"; x.fillRect(px + 70, py + 60, 56, 90); x.fillStyle = "rgba(190,240,220,.35)"; x.fillRect(px + 76, py + 66, 44, 78)
    x.fillStyle = "#cfd5d8"; x.fillRect(px + 36, py + 208, w - 72, 14) // a barra antipânico
    x.fillStyle = "#f4f6f5"; x.fillRect(px + 44, py + 244, w - 88, 52); texto("ESCADA", px + w / 2, py + 271, 40, "#14532d")
    x.fillStyle = "rgba(10,12,12,.4)"; x.fillRect(px + 16, py + h - 40, w - 32, 40)
  }
  { // o armário da mangueira de incêndio
    const [px, py, w, h] = QUADROS.armario
    x.fillStyle = "#b31f24"; x.fillRect(px, py, w, h); x.fillStyle = "#7d1418"; x.fillRect(px + 10, py + 60, w - 20, h - 70)
    x.strokeStyle = "#e6d9b8"; x.lineWidth = 9
    for (const r of [58, 42, 26]) { x.beginPath(); x.arc(px + w / 2, py + 154, r, 0, Math.PI * 2); x.stroke() }
    x.fillStyle = "#ffffff"; x.fillRect(px + 10, py + 10, w - 20, 40); texto("MANGUEIRA", px + w / 2, py + 31, 26, "#b31f24")
  }
  { // o exaustor de parede
    const [px, py, w] = QUADROS.exaustor, c = w / 2
    x.fillStyle = "#8b9298"; x.fillRect(px, py, w, w)
    x.fillStyle = "#14171a"; x.beginPath(); x.arc(px + c, py + c, c - 14, 0, Math.PI * 2); x.fill()
    x.fillStyle = "#4b5259"
    for (let k = 0; k < 6; k++) { const g = (k * Math.PI) / 3; x.beginPath(); x.moveTo(px + c, py + c); x.arc(px + c, py + c, c - 22, g, g + 0.6); x.fill() }
    x.strokeStyle = "#aab1b7"; x.lineWidth = 3
    for (let r = 20; r < c - 12; r += 16) { x.beginPath(); x.arc(px + c, py + c, r, 0, Math.PI * 2); x.stroke() }
  }
  // os números das vagas, em estêncil amarelo
  QUADROS.numeros.forEach(([px, py, w, h], k) => {
    texto(String(k * 7 + 11), px + w / 2, py + h / 2, 68, "#e8c33c")
    x.clearRect(px + w / 2 - 2, py + 8, 4, h - 16) // o corte do estêncil
  })
  // as letras grandes do andar pintadas no chão
  QUADROS.andares.forEach(([px, py, w, h], k) => {
    x.fillStyle = hex(corDoAndar[k]); x.fillRect(px + 14, py + 14, w - 28, h - 28)
    x.strokeStyle = "#eef3ef"; x.lineWidth = 9; x.strokeRect(px + 28, py + 28, w - 56, h - 56)
    texto(SIGLAS[k], px + w / 2, py + h / 2 + 6, 130, "#eef3ef")
    for (let q = 0; q < 220; q++) x.clearRect(px + a() * w, py + a() * h, 2 + a() * 4, 2) // tinta gasta
  })
  { // a vaga reservada
    const [px, py, w, h] = QUADROS.reservada
    x.fillStyle = "#1f5fbf"; x.fillRect(px + 20, py + 20, w - 40, h - 40)
    x.strokeStyle = "#f1f5f4"; x.fillStyle = "#f1f5f4"; x.lineWidth = 16; x.lineCap = "round"
    x.beginPath(); x.arc(px + 118, py + 72, 17, 0, Math.PI * 2); x.fill()
    x.beginPath(); x.moveTo(px + 116, py + 100); x.lineTo(px + 116, py + 150); x.lineTo(px + 162, py + 150); x.lineTo(px + 180, py + 188); x.stroke()
    x.beginPath(); x.arc(px + 108, py + 162, 46, 0.6, Math.PI * 1.75); x.stroke()
  }
  { // a zebra amarela do caminho do pedestre
    const [px, py, w, h] = QUADROS.pedestre
    x.save(); x.beginPath(); x.rect(px, py, w, h); x.clip()
    x.strokeStyle = "rgba(235,192,40,.85)"; x.lineWidth = 18
    for (let c = -h; c < w + h; c += 52) { x.beginPath(); x.moveTo(px + c, py + h); x.lineTo(px + c + h, py); x.stroke() }
    x.lineWidth = 12; x.strokeRect(px + 3, py + 6, w - 6, h - 12)
    x.restore()
  }
  { // a grelha do ralo
    const [px, py, w, h] = QUADROS.grelha
    x.fillStyle = "#59605f"; x.fillRect(px, py + 8, w, h - 16)
    x.fillStyle = "#0e1111"
    for (let c = 8; c < w - 8; c += 16) x.fillRect(px + c, py + 16, 8, h - 32)
  }
  { // a sombra de contato (retângulo de borda macia)
    const [px, py, w, h] = QUADROS.sombra
    for (let k = 0; k < 14; k++) { x.fillStyle = "rgba(4,8,8,.09)"; x.fillRect(px + 4 + k * 3, py + 4 + k * 3, w - 8 - k * 6, h - 8 - k * 6) }
  }
  { // as duas marcas de pneu
    const [px, py, w, h] = QUADROS.pneu
    for (const c of [w * 0.22, w * 0.72]) for (let k = 0; k < h - 8; k += 4) {
      x.fillStyle = `rgba(8,10,12,${0.5 * Math.sin((Math.PI * k) / h)})`; x.fillRect(px + c + Math.sin((k / h) * 2.4) * 10, py + 4 + k, 12, 4)
    }
  }
  for (const [px, py, w] of QUADROS.oleo) {
    bolha(px + w / 2, py + w / 2, 30 + a() * 14, "9,8,7", 0.8)
    for (let k = 0; k < 7; k++) bolha(px + 34 + a() * 60, py + 34 + a() * 60, 6 + a() * 18, "12,10,8", 0.55)
    bolha(px + w / 2 - 8, py + w / 2 - 6, 12, "120,150,170", 0.25) // o reflexo no óleo
  }
  for (const [px, py, w, h] of QUADROS.agua) {
    x.save(); x.translate(px + w / 2, py + h / 2); x.scale(1, 0.5)
    bolha(0, 0, 92, "20,36,38", 0.62, 0.75)
    for (let k = 0; k < 5; k++) bolha(-60 + a() * 120, -55 + a() * 110, 20 + a() * 34, "20,36,38", 0.5)
    x.restore()
    x.fillStyle = "rgba(205,245,232,.32)"
    for (let k = 0; k < 9; k++) x.fillRect(px + 50 + a() * 140, py + 40 + a() * 50, 14 + a() * 36, 2)
  }
  const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; t.anisotropy = 4
  return t
}

type V3 = readonly [number, number, number]

/** Junta quadros soltos (posição, normal, uv e cor, sem índice) numa geometria só: compatível com o `juntar`. */
export class Quadros {
  private pos: number[] = []; private nor: number[] = []; private uv: number[] = []; private cor: number[] = []
  private c = new Color()
  /** Os cantos em volta, anti-horário visto de quem olha a face (baixo-esq, baixo-dir, cima-dir, cima-esq). */
  quadro(p0: V3, p1: V3, p2: V3, p3: V3, r: Ret | null, cor: number | readonly [number, number, number, number] = 0xffffff) {
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], vx = p3[0] - p0[0], vy = p3[1] - p0[1], vz = p3[2] - p0[2]
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
    const d = Math.hypot(nx, ny, nz) || 1; nx /= d; ny /= d; nz /= d
    const u0 = r ? (r[0] + 1) / T : 0, u1 = r ? (r[0] + r[2] - 1) / T : 1
    const v0 = r ? 1 - (r[1] + r[3] - 1) / T : 0, v1 = r ? 1 - (r[1] + 1) / T : 1
    const p = [p0, p1, p2, p3], uvs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]
    for (const k of [0, 1, 2, 0, 2, 3]) {
      this.pos.push(p[k][0], p[k][1], p[k][2]); this.nor.push(nx, ny, nz); this.uv.push(uvs[k][0], uvs[k][1])
      this.c.setHex(typeof cor === "number" ? cor : cor[k])
      this.cor.push(this.c.r, this.c.g, this.c.b)
    }
  }
  get vazio() { return !this.pos.length }
  geometria(): BufferGeometry {
    const g = new BufferGeometry()
    g.setAttribute("position", new Float32BufferAttribute(this.pos, 3))
    g.setAttribute("normal", new Float32BufferAttribute(this.nor, 3))
    g.setAttribute("uv", new Float32BufferAttribute(this.uv, 2))
    g.setAttribute("color", new Float32BufferAttribute(this.cor, 3))
    return g
  }
}
