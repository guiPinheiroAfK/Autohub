// AutoDash V4 — o miúdo das ruas de Shibuya (dono, 26/12: "falta personalidade nos prédios e nas
// ruas"): o atlas da rua (as vitrines das lojas do térreo, a frente das máquinas de bebida, as
// bicicletas e as motinhas paradas, o 止まれ pintado no asfalto, a tampa de bueiro, os outdoors do
// telhado, a placa do posto policial e a treliça da torre lá longe) e as peças baratas que montam o
// resto (caixa sem as faces que ninguém vê, o quadro torto, o fio do poste em catenária).
//
// Tudo do atlas vai numa malha só (uma chamada de desenho, `MeshBasicMaterial` com recorte por
// alfa): a vitrine acesa, a bicicleta recortada e o outdoor iluminado não precisam de luz de verdade.
import { BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, type Matrix4, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Vector3 } from "three"
import { pintarVertices } from "./feicao"

/** Um retângulo do atlas em uv: [u0, v0, u1, v1]. */
export type Regiao = readonly [number, number, number, number]

/** As lojas do térreo: o quadro do atlas, a cor da luz que sai dela (o reflexo no molhado), a força e se tem toldo. */
export const LOJAS_TOQUIO = [
  { nome: "loja de conveniência", cor: "#e8f4ff", forca: 1.4, toldo: false, chance: 0.12 },
  { nome: "lámen", cor: "#ffb85a", forca: 1, toldo: true, chance: 0.16 },
  { nome: "pachinko", cor: "#ff5ad1", forca: 1.5, toldo: false, chance: 0.1 },
  { nome: "izakaya", cor: "#ff7a3a", forca: 0.9, toldo: true, chance: 0.15 },
  { nome: "porta de aço", cor: "#8090a0", forca: 0.15, toldo: false, chance: 0.12 },
  { nome: "farmácia", cor: "#fff2a0", forca: 1.3, toldo: false, chance: 0.1 },
  { nome: "fliperama", cor: "#3fd0ff", forca: 1.2, toldo: false, chance: 0.1 },
  { nome: "café", cor: "#ffc98a", forca: 0.9, toldo: true, chance: 0.15 },
] as const

/** Sorteia a loja (índice de LOJAS_TOQUIO) pela chance de cada uma. */
export function lojaDe(r: number): number {
  let acc = 0
  for (let k = 0; k < LOJAS_TOQUIO.length; k++) { acc += LOJAS_TOQUIO[k].chance; if (r < acc) return k }
  return LOJAS_TOQUIO.length - 1
}

/** O que mais a rua tem (quantos e de quanto em quanto). */
export const RUA = {
  /** Poste de luz e telefone (de concreto, com os fios): a cada quantas fachadas, e a altura. */
  fios: { cada: 4, alto: 9, vao: 40, flecha: 0.55, travessa: 0.25 },
  /** Bicicletas e motinhas na calçada, e as máquinas de bebida em fileira (2 ou 3). */
  bicicletas: 0.16, maquinas: [2, 3] as const,
  /** Caixa d'água, antena e outdoor no telhado (a chance de cada prédio da frente). */
  caixaDagua: 0.34, antena: 0.45, outdoor: 0.22,
  /** Poças no molhado, tampas de bueiro (m entre uma e outra) e as bocas de vapor. */
  pocas: 70, bueiro: 55, vapor: 9,
}

const W = 1024, H = 1024
/** Retângulo do atlas a partir de pixels (o canvas cresce para baixo; a textura, para cima). */
const px = (x: number, y: number, w: number, h: number): Regiao => [x / W, 1 - (y + h) / H, (x + w) / W, 1 - y / H]

/** Onde está cada coisa no atlas da rua. */
export const ATLAS_RUA = {
  lojas: LOJAS_TOQUIO.map((_, k) => px((k % 2) * 512, Math.floor(k / 2) * 128, 512, 128)),
  maquinas: [px(0, 512, 256, 128), px(256, 512, 256, 128)],
  bicicletas: px(512, 512, 256, 128), motos: px(768, 512, 256, 128),
  pare: px(0, 640, 256, 128), bueiro: px(256, 640, 128, 128), seta: px(384, 640, 128, 128),
  koban: px(512, 640, 256, 64), torii: px(512, 704, 256, 64),
  outdoors: [px(0, 768, 256, 128), px(256, 768, 256, 128), px(512, 768, 256, 128), px(768, 768, 256, 128), px(256, 896, 256, 128), px(512, 896, 256, 128)],
  trelica: px(0, 896, 128, 128),
}

/** O atlas da rua (veja ATLAS_RUA): o fundo é transparente onde a peça é recortada (bicicleta, pintura, treliça). */
export function texRuaToquio(): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H
  const x = cv.getContext("2d")!
  let semente = 2615
  const a = () => ((semente = (semente * 16807) % 2147483647) / 2147483647)
  const ret = (cor: string, x0: number, y0: number, w: number, h: number) => { x.fillStyle = cor; x.fillRect(x0, y0, w, h) }
  const texto = (t: string, px0: number, cx: number, cy: number, cor: string, peso = "bold") => {
    x.font = `${peso} ${px0}px system-ui, sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = cor; x.fillText(t, cx, cy)
  }
  const prateleiras = (x0: number, y0: number, w: number, h: number, cores: readonly string[]) => {
    for (let yy = y0; yy < y0 + h - 6; yy += 14) for (let xx = x0; xx < x0 + w - 4; xx += 5) ret(cores[Math.floor(a() * cores.length)], xx, yy, 4, 9)
  }
  const vidro = (x0: number, y0: number, w: number, h: number) => { for (let xx = x0; xx <= x0 + w; xx += 64) ret("#2a2c32", xx - 2, y0, 4, h) } // os caixilhos
  // ── as oito lojas (512 × 128): a faixa do nome em cima, a vitrine acesa embaixo ──
  const loja = (k: number) => [(k % 2) * 512, Math.floor(k / 2) * 128] as const
  { // 0 · loja de conveniência: branca, a faixa de três cores e as prateleiras
    const [X, Y] = loja(0)
    ret("#f4f8ff", X, Y, 512, 128); ret("#2f9e5a", X, Y, 512, 10); ret("#f29a1f", X, Y + 10, 512, 8); ret("#2f6fd6", X, Y + 18, 512, 10)
    texto("YORU MART 24", 20, X + 256, Y + 14, "#ffffff")
    prateleiras(X + 12, Y + 44, 488, 70, ["#ff5a5a", "#5ab0ff", "#ffe25a", "#7aff9a", "#ffffff", "#c8a0ff"])
    ret("#d8e4f0", X + 200, Y + 34, 90, 94); vidro(X, Y + 28, 512, 100) // a porta de correr
  }
  { // 1 · lámen: o noren vermelho na porta, a luz quente e o balcão
    const [X, Y] = loja(1)
    ret("#ffcf7a", X, Y, 512, 128); ret("#3a2414", X, Y, 512, 30); texto("ラーメン  麺屋", 22, X + 256, Y + 15, "#fff2d6")
    ret("#8a5a32", X, Y + 96, 512, 32) // o balcão
    for (let k = 0; k < 7; k++) { ret("#c8102e", X + 120 + k * 40, Y + 30, 36, 44); ret("#ffffff", X + 130 + k * 40, Y + 44, 14, 14) }
    for (let k = 0; k < 6; k++) { ret("#4a2a18", X + 40 + k * 76, Y + 78, 30, 18) } // quem está comendo
  }
  { // 2 · pachinko: o rosa e o roxo, as lâmpadas em grade e o nome em amarelo
    const [X, Y] = loja(2)
    ret("#5a1a6a", X, Y, 512, 128); ret("#d1123f", X, Y, 512, 32); texto("パチンコ  DASH", 24, X + 256, Y + 16, "#ffe23f")
    for (let yy = Y + 40; yy < Y + 124; yy += 12) for (let xx = X + 6; xx < X + 508; xx += 12) ret(a() < 0.6 ? "#ff8ae0" : "#ffe9a0", xx, yy, 5, 5)
    ret("#fff0fa", X + 216, Y + 52, 80, 76)
  }
  { // 3 · izakaya: a madeira escura, o shoji aceso e as lanternas vermelhas
    const [X, Y] = loja(3)
    ret("#2a1810", X, Y, 512, 128); texto("居酒屋  夜の灯", 22, X + 256, Y + 14, "#ffd6a0")
    ret("#ffb860", X + 30, Y + 36, 452, 84)
    for (let xx = X + 30; xx <= X + 482; xx += 22) ret("#4a2c18", xx, Y + 36, 3, 84)
    for (let yy = Y + 36; yy <= Y + 120; yy += 21) ret("#4a2c18", X + 30, yy, 452, 3)
    for (const cx of [X + 16, X + 496]) { x.fillStyle = "#e0281e"; x.beginPath(); x.ellipse(cx, Y + 60, 13, 20, 0, 0, 7); x.fill() }
  }
  { // 4 · porta de aço: a loja fechada, o aço ondulado e a pichação
    const [X, Y] = loja(4)
    ret("#6a6e74", X, Y, 512, 128); ret("#3a3c40", X, Y, 512, 18)
    for (let yy = Y + 18; yy < Y + 128; yy += 6) ret("#53575d", X, yy, 512, 2)
    x.lineWidth = 6; x.strokeStyle = "#ff3fa4"; x.beginPath(); x.moveTo(X + 90, Y + 100); x.bezierCurveTo(X + 140, Y + 40, X + 200, Y + 120, X + 260, Y + 60); x.stroke()
    x.strokeStyle = "#3fe0ff"; x.beginPath(); x.moveTo(X + 300, Y + 90); x.lineTo(X + 360, Y + 50); x.lineTo(X + 400, Y + 95); x.stroke()
  }
  { // 5 · farmácia: a faixa amarela com o 薬 e as prateleiras bem iluminadas
    const [X, Y] = loja(5)
    ret("#fffbe8", X, Y, 512, 128); ret("#ffe23f", X, Y, 512, 32); texto("薬  ドラッグ  24H", 24, X + 256, Y + 16, "#d1123f")
    prateleiras(X + 8, Y + 40, 496, 84, ["#ff5a5a", "#ffffff", "#5ab0ff", "#ff9ad0", "#7aff9a"])
    vidro(X, Y + 32, 512, 96)
  }
  { // 6 · fliperama: o azul escuro e as telas das máquinas
    const [X, Y] = loja(6)
    ret("#0b1640", X, Y, 512, 128); texto("GAME  ゲーム", 26, X + 256, Y + 16, "#3fd0ff")
    for (let k = 0; k < 10; k++) { ret("#1a1a2a", X + 14 + k * 50, Y + 44, 40, 80); ret(a() < 0.5 ? "#ff3fbf" : "#3fffe0", X + 18 + k * 50, Y + 50, 32, 26) }
  }
  { // 7 · café: o âmbar, as mesinhas e o nome
    const [X, Y] = loja(7)
    ret("#ffc98a", X, Y, 512, 128); ret("#20140c", X, Y, 512, 28); texto("喫茶  YORU", 22, X + 256, Y + 14, "#ffe9c8")
    for (let k = 0; k < 6; k++) { ret("#5a341c", X + 30 + k * 80, Y + 92, 46, 6); ret("#5a341c", X + 50 + k * 80, Y + 98, 6, 30); ret("#3a2414", X + 36 + k * 80, Y + 64, 16, 28) }
    vidro(X, Y + 28, 512, 100)
  }
  // ── as máquinas de bebida (3 por quadro): a vitrine das latinhas e o painel aceso ──
  for (const [k, corpo] of [[0, "#f2f2f4"], [1, "#d1203a"]] as const) {
    const X = k * 256, Y = 512
    for (let m = 0; m < 3; m++) {
      const x0 = X + m * 85 + 2, corM = m === 1 && k === 0 ? "#2f6fd6" : corpo
      ret(corM, x0, Y, 81, 128); ret("#eaf6ff", x0 + 6, Y + 8, 69, 62)
      for (let fila = 0; fila < 4; fila++) for (let c = 0; c < 7; c++) ret(["#ff3f3f", "#3f8aff", "#ffd23f", "#3fff8a", "#ff8a3f", "#ffffff"][Math.floor(a() * 6)], x0 + 9 + c * 9.5, Y + 12 + fila * 15, 6, 11)
      ret("#1a1a20", x0 + 14, Y + 96, 52, 16); ret("#3fffb0", x0 + 56, Y + 80, 10, 6)
    }
  }
  // ── as bicicletas e as motinhas paradas (recortadas: o resto é transparente) ──
  {
    const X = 512, Y = 512
    x.lineWidth = 4
    for (let k = 0; k < 4; k++) {
      const cx = X + 32 + k * 62, base = Y + 100
      x.strokeStyle = "#16181d"
      for (const dx of [-18, 18]) { x.beginPath(); x.arc(cx + dx, base, 17, 0, 7); x.stroke() }
      x.strokeStyle = ["#c8ccd4", "#e0281e", "#2f6fd6", "#f2f2f4"][k]
      x.beginPath(); x.moveTo(cx - 18, base); x.lineTo(cx - 4, base - 26); x.lineTo(cx + 12, base - 26); x.lineTo(cx + 18, base); x.moveTo(cx - 4, base - 26); x.lineTo(cx + 2, base); x.lineTo(cx - 18, base); x.stroke()
      x.beginPath(); x.moveTo(cx + 12, base - 26); x.lineTo(cx + 14, base - 38); x.moveTo(cx - 6, base - 30); x.lineTo(cx - 4, base - 36); x.stroke()
      ret("#16181d", cx + 8, base - 40, 14, 4); ret("#2a2c30", cx - 12, base - 38, 14, 4) // o guidão e o selim
      ret("#9aa0aa", cx + 14, base - 34, 10, 8) // a cestinha
    }
    const Xm = 768
    for (let k = 0; k < 2; k++) {
      const cx = Xm + 64 + k * 128, base = Y + 104, corM = k ? "#e0281e" : "#f2f2f4"
      x.fillStyle = "#16181d"; for (const dx of [-34, 30]) { x.beginPath(); x.arc(cx + dx, base, 16, 0, 7); x.fill() }
      x.fillStyle = corM; x.beginPath(); x.moveTo(cx - 50, base - 12); x.lineTo(cx - 40, base - 40); x.lineTo(cx + 4, base - 40); x.lineTo(cx + 14, base - 14); x.lineTo(cx + 30, base - 66); x.lineTo(cx + 40, base - 66); x.lineTo(cx + 46, base - 12); x.closePath(); x.fill()
      ret("#1a1a20", cx - 44, base - 48, 40, 9); ret("#16181d", cx + 24, base - 74, 26, 5)
    }
  }
  // ── a pintura do chão: o 止まれ, a tampa do bueiro e a seta ──
  texto("止まれ", 88, 128, 704, "#f4f4f0")
  {
    const cx = 320, cy = 704
    x.fillStyle = "#3a3b40"; x.beginPath(); x.arc(cx, cy, 60, 0, 7); x.fill()
    x.strokeStyle = "#62646a"; x.lineWidth = 4; x.beginPath(); x.arc(cx, cy, 54, 0, 7); x.stroke()
    for (let k = -40; k <= 40; k += 10) { ret("#55575c", cx + k - 2, cy - 44, 4, 88); ret("#55575c", cx - 44, cy + k - 2, 88, 4) }
    x.fillStyle = "#f4f4f0"; x.beginPath(); x.moveTo(448, 650); x.lineTo(486, 700); x.lineTo(462, 700); x.lineTo(462, 760); x.lineTo(434, 760); x.lineTo(434, 700); x.lineTo(410, 700); x.closePath(); x.fill()
  }
  // ── as placas: o posto policial e o portão do santuário ──
  ret("#1a2a5a", 512, 640, 256, 64); texto("交番  KOBAN", 34, 640, 672, "#ffffff")
  ret("#2a1a10", 512, 704, 256, 64); texto("稲荷神社", 36, 640, 736, "#ffd27a")
  // ── os outdoors do telhado (anúncios inventados) ──
  const outdoor = (X: number, Y: number, a1: string, a2: string, t1: string, t2: string, cor: string) => {
    const g = x.createLinearGradient(X, Y, X + 256, Y + 128); g.addColorStop(0, a1); g.addColorStop(1, a2)
    x.fillStyle = g; x.fillRect(X, Y, 256, 128)
    texto(t1, 40, X + 128, Y + 52, cor, "900 italic"); texto(t2, 22, X + 128, Y + 98, "#ffffff")
    ret("rgba(0,0,0,.35)", X, Y + 122, 256, 6)
  }
  outdoor(0, 768, "#d1123f", "#5a0a1a", "TURBO COLA", "夜の一杯 · 0 kcal", "#ffffff")
  outdoor(256, 768, "#1d5fd6", "#0b1d51", "ネオン電気", "NEON DENKI · 家電", "#ffe23f")
  outdoor(512, 768, "#f2c014", "#c85a0a", "DASH RAMEN", "濃厚 · 24H", "#2a1408")
  outdoor(768, 768, "#0f8a5f", "#06301f", "DRIFT FM 88.4", "夜のラジオ", "#ffffff")
  outdoor(256, 896, "#7f3fbf", "#2a0a4a", "KARAOKE 夜", "全室 · 音楽", "#ffe9ff")
  outdoor(512, 896, "#222228", "#55555f", "AUTODASH V4", "夜の走り · SHIBUYA", "#ff3f5e")
  // ── a treliça da torre (recortada): as pernas, as travessas e os X, laranja e branco ──
  {
    const X = 0, Y = 896
    x.strokeStyle = "#ff7a2a"; x.lineWidth = 5
    x.beginPath(); x.moveTo(X + 3, Y + 128); x.lineTo(X + 3, Y); x.moveTo(X + 125, Y + 128); x.lineTo(X + 125, Y); x.stroke()
    x.lineWidth = 2
    for (let k = 0; k < 8; k++) {
      const y0 = Y + k * 16
      x.strokeStyle = k % 4 === 3 ? "#fff4ea" : "#ff7a2a"
      x.beginPath(); x.moveTo(X, y0); x.lineTo(X + 128, y0 + 16); x.moveTo(X + 128, y0); x.lineTo(X, y0 + 16); x.moveTo(X, y0); x.lineTo(X + 128, y0); x.stroke()
    }
  }
  const tex = new CanvasTexture(cv); tex.colorSpace = SRGBColorSpace
  return tex
}

/** O material da malha do atlas da rua: sem luz (o que é dele já vem aceso), recortado no alfa, dos dois lados. */
export const materialDaRua = (tex: CanvasTexture) => new MeshBasicMaterial({ map: tex, vertexColors: true, alphaTest: 0.5, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })

/** Pinta a geometria toda numa cor (por vértice). */
export function pintar(g: BufferGeometry, cor: Color | number): BufferGeometry {
  const c = typeof cor === "number" ? new Color(cor) : cor, n = g.getAttribute("position").count, a = new Float32Array(3 * n)
  for (let k = 0; k < n; k++) { a[3 * k] = c.r; a[3 * k + 1] = c.g; a[3 * k + 2] = c.b }
  g.setAttribute("color", new Float32BufferAttribute(a, 3))
  return g
}

/** Um quadro `larg` × `alto` de frente para +z com o retângulo `r` do atlas, posto por `m`, na força `f` (cor por vértice). */
export function quadroDaRua(larg: number, alto: number, r: Regiao, m: Matrix4, f = 1, dx = 0, dy = 0, dz = 0): BufferGeometry {
  const g = new PlaneGeometry(larg, alto).translate(dx, dy, dz), uv = g.getAttribute("uv")
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) > 0.5 ? r[2] : r[0], uv.getY(k) > 0.5 ? r[3] : r[1])
  return pintar(g.applyMatrix4(m), new Color(f, f, f))
}

/** O mesmo quadro deitado no chão (a pintura do asfalto), com o alto do desenho para a frente (+x local). */
export function pinturaNoChao(larg: number, comp: number, r: Regiao, m: Matrix4, f = 0.45): BufferGeometry {
  const g = new PlaneGeometry(larg, comp), uv = g.getAttribute("uv")
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) > 0.5 ? r[2] : r[0], uv.getY(k) > 0.5 ? r[3] : r[1])
  g.rotateX(-Math.PI / 2).rotateY(-Math.PI / 2)
  return pintar(g.applyMatrix4(m), new Color(f, f, f))
}

/** Faces da caixa: +x, −x, +y, −y, +z, −z (a ordem da BoxGeometry). */
const FACES = "XxYyZz"

/** Uma caixa sem as faces de `sem` ("y" = a de baixo, "z" = a de trás...): 2 triângulos a menos por face. */
export function caixaSem(w: number, h: number, d: number, x: number, y: number, z: number, cor: number, sem: string): BufferGeometry {
  const g = new BoxGeometry(w, h, d).translate(x, y, z), ix = Array.from(g.getIndex()!.array), fica: number[] = []
  for (let f = 0; f < 6; f++) if (!sem.includes(FACES[f])) fica.push(...ix.slice(6 * f, 6 * f + 6))
  g.setIndex(fica); g.clearGroups()
  pintarVertices(g, cor)
  return g
}

/** Um prisma de `lados` lados sem tampa (poste, antena, cano): 2 triângulos por lado. */
export function prisma(rBaixo: number, rCima: number, h: number, x: number, y: number, z: number, cor: number, lados = 4): BufferGeometry {
  const g = new CylinderGeometry(rCima, rBaixo, h, lados, 1, true).translate(x, y + h / 2, z)
  pintarVertices(g, cor)
  return g
}

/** Um quadro de quatro cantos (a → b → c → d, na ordem anti-horária vista da frente), com uv do retângulo `r`. */
export function quadro4(a: Vector3, b: Vector3, c: Vector3, d: Vector3, cor: Color | number, r: Regiao = [0, 0, 0, 0]): BufferGeometry {
  const n = new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a)).normalize()
  const g = new BufferGeometry()
  g.setAttribute("position", new Float32BufferAttribute([a, b, c, a, c, d].flatMap((v) => [v.x, v.y, v.z]), 3))
  g.setAttribute("normal", new Float32BufferAttribute(Array.from({ length: 6 }, () => [n.x, n.y, n.z]).flat(), 3))
  const [u0, v0, u1, v1] = r
  g.setAttribute("uv", new Float32BufferAttribute([u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1], 2))
  return pintar(g, cor)
}

/** O toldo da loja: a lona inclinada (em cima e embaixo, vista da rua e do alto) e a franja da frente. */
export function toldo(larg: number, cor: number, m: Matrix4): BufferGeometry[] {
  const w = larg / 2, A = new Vector3(-w, 3.6, 0), B = new Vector3(-w, 3.15, 1.4), C = new Vector3(w, 3.15, 1.4), D = new Vector3(w, 3.6, 0)
  const ps = [quadro4(A, B, C, D, cor), quadro4(D, C, B, A, new Color(cor).multiplyScalar(0.7)), quadro4(new Vector3(-w, 2.85, 1.4), new Vector3(w, 2.85, 1.4), C, B, cor)]
  return ps.map((g) => g.applyMatrix4(m))
}

/**
 * O fio pendurado entre dois postes (a catenária, em `partes` trechos): uma fita de pé, de frente
 * para `olha` (o lado de quem vê da pista), da grossura `g`.
 */
export function fio(a: Vector3, b: Vector3, flecha: number, g: number, olha: Vector3, cor: number, partes = 3): BufferGeometry[] {
  const d = new Vector3().subVectors(b, a), n = new Vector3(-d.z, 0, d.x).normalize()
  if (n.dot(olha) < 0) n.negate()
  const ponto = (t: number) => new Vector3().lerpVectors(a, b, t).add(new Vector3(0, -flecha * 4 * t * (1 - t), 0))
  const out: BufferGeometry[] = []
  for (let k = 0; k < partes; k++) {
    const p0 = ponto(k / partes), p1 = ponto((k + 1) / partes), up = new Vector3(0, g, 0)
    // a ordem dos cantos vira a frente da fita para `n`
    const q = quadro4(p0, p1, p1.clone().add(up), p0.clone().add(up), cor)
    const nq = new Vector3().subVectors(p1, p0).cross(up)
    out.push(nq.dot(n) >= 0 ? q : quadro4(p1, p0, p0.clone().add(up), p1.clone().add(up), cor))
  }
  return out
}
