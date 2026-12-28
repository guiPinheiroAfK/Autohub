// AutoDash V4 — a luz assada e as peças miúdas do Autorama do Quarto (pacote F do polimento
// gráfico; dono, 28/12: "passar sensação de finalizado e profissional, não um jogo hiper realista").
//
// A luz assada: nenhuma luz de verdade a mais na cena. Cada vértice do chão, das paredes, do teto,
// dos móveis e do autorama ganha, na montagem, a cor da luz que chegaria nele: a poça quente do
// abajur, a lua fria entrando pela janela, o neon embaixo da cama, a tela do notebook, a luz-noturna
// da tomada; escurecida nos cantos (chão com parede, parede com teto) e embaixo dos móveis. Um
// cálculo por vértice, uma vez: na corrida o custo é o mesmo de antes.
import { BufferAttribute, type BufferGeometry, BufferGeometry as Geometria, Color, ConeGeometry, Curve, CylinderGeometry, IcosahedronGeometry, Matrix4, Shape, ShapeGeometry, SphereGeometry, TubeGeometry, Vector3 } from "three"
import { pintarVertices } from "./feicao"
import { bloco, cilindro } from "./posto-guincho3d"

/** A caixa do quarto (m da física; `chao` e `teto` são alturas na cena). */
export interface Sala { W: number; E: number; S: number; N: number; chao: number; teto: number }
/** Um ponto de luz assada (x, y da física; `h` a altura na cena). `livre`: não escurece embaixo dos móveis (está embaixo deles). */
export interface FonteDeLuz { x: number; y: number; h: number; cor: [number, number, number]; raio: number; forca: number; livre?: boolean }
/** O chão tomado por um móvel: tudo abaixo do `topo` dentro do retângulo girado (`giro`) escurece. */
export interface SombraDeMovel { cx: number; cy: number; giro: number; a: number; b: number; topo: number; forca: number }
/** A janela da parede sul (m da física; `pe` e `alto` acima do chão). */
export interface JanelaDaLua { x: number; larg: number; pe: number; alto: number }

/** A luz que sobra no quarto escuro (o rebote do abajur nas paredes, um pouco fria de noite). */
const LUZ_BASE: [number, number, number] = [0.4, 0.42, 0.55]
/** A lua: a cor fria e para onde a luz anda (física: x, y, altura), entrando pela janela sul e descendo. */
const LUA = { cor: [0.62, 0.74, 1.0] as [number, number, number], forca: 0.95, dir: new Vector3(0.28, 1, -1.25).normalize() }
/** O canto escuro: quanto escurece encostado e em quantos metros some. */
const CANTO = { forca: 0.34, alcance: 7 }

const liso = (a: number, b: number, t: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u) }

export class LuzAssada {
  readonly fontes: FonteDeLuz[] = []
  readonly sombras: SombraDeMovel[] = []
  readonly sala: Sala
  readonly janela: JanelaDaLua | null
  constructor(sala: Sala, janela: JanelaDaLua | null) { this.sala = sala; this.janela = janela }

  /** O canto: perto do chão, do teto e das paredes (menos a superfície em que o ponto está). */
  private canto(x: number, y: number, h: number, nx: number, ny: number, nh: number) {
    const { W, E, S, N, chao, teto } = this.sala
    let ao = 1
    for (const [d, al] of [[h - chao, nh], [chao + teto - h, -nh], [x - W, nx], [E - x, -nx], [y - S, ny], [N - y, -ny]] as const) {
      if (d < 0.8 && al > 0.7) continue // o ponto é desta superfície
      ao *= 1 - CANTO.forca * Math.exp(-Math.max(0, d) / CANTO.alcance)
    }
    return ao
  }

  /** Embaixo dos móveis (1 = livre). */
  private embaixo(x: number, y: number, h: number) {
    let ao = 1
    for (const s of this.sombras) {
      if (h > s.topo - 0.3) continue
      const dx = x - s.cx, dy = y - s.cy, c = Math.cos(s.giro), sn = Math.sin(s.giro)
      const u = Math.abs(dx * c + dy * sn), v = Math.abs(-dx * sn + dy * c)
      const dentro = Math.min(s.a - u, s.b - v) // m para dentro da borda (negativo: fora)
      ao *= 1 - s.forca * liso(-4, 9, dentro)
    }
    return ao
  }

  /** A lua no ponto (pela janela, sem contar o que tapa no caminho). */
  private lua(x: number, y: number, h: number, nx: number, ny: number, nh: number) {
    const j = this.janela
    if (!j) return 0
    const d = LUA.dir, t = (y - this.sala.S) / d.y
    if (t <= 0) return 0
    const xw = x - t * d.x, hw = h - t * d.z - this.sala.chao
    const borda = 5
    const dentro = Math.min(xw - (j.x - j.larg / 2), j.x + j.larg / 2 - xw, hw - j.pe, j.pe + j.alto - hw)
    const ndl = Math.max(0, -(nx * d.x + ny * d.y + nh * d.z))
    // o caixilho do meio faz a risca escura no meio da mancha
    const caixilho = 1 - 0.75 * (1 - liso(0.6, 2.4, Math.abs(xw - j.x)))
    return liso(-borda, borda, dentro) * ndl * caixilho
  }

  /** A luz no ponto (x, y da física, h na cena) de normal (nx, ny, nh) da física. */
  em(x: number, y: number, h: number, nx: number, ny: number, nh: number, out: [number, number, number]) {
    const canto = this.canto(x, y, h, nx, ny, nh), baixo = this.embaixo(x, y, h), ao = canto * baixo
    out[0] = LUZ_BASE[0] * ao; out[1] = LUZ_BASE[1] * ao; out[2] = LUZ_BASE[2] * ao
    const lua = this.lua(x, y, h, nx, ny, nh) * LUA.forca * ao
    for (let k = 0; k < 3; k++) out[k] += LUA.cor[k] * lua
    for (const f of this.fontes) {
      const dx = f.x - x, dy = f.y - y, dh = f.h - h, d = Math.hypot(dx, dy, dh) || 1
      const ndl = (nx * dx + ny * dy + nh * dh) / d, envolve = Math.min(1, Math.max(0, (ndl + 0.35) / 1.35))
      // cai com o quadrado da distância (no raio, metade) e some de vez entre 2 e 4 raios (o LED não acende o quarto todo)
      const q = f.forca * envolve / (1 + (d / f.raio) ** 2) * (1 - liso(2 * f.raio, 4 * f.raio, d)) * (f.livre ? canto : ao)
      for (let k = 0; k < 3; k++) out[k] += f.cor[k] * q
    }
    for (let k = 0; k < 3; k++) out[k] = Math.min(1.9, out[k])
    return out
  }

  /**
   * Multiplica a cor de cada vértice pela luz assada (posição e normal da cena; sem cor, começa do
   * branco). `ganho` clareia ou escurece tudo junto.
   */
  assar(g: BufferGeometry, ganho = 1) {
    const pos = g.getAttribute("position"), nor = g.getAttribute("normal"), n = pos.count
    let cor = g.getAttribute("color") as BufferAttribute | undefined
    if (!cor) { cor = new BufferAttribute(new Float32Array(n * 3).fill(1), 3); g.setAttribute("color", cor) }
    const l: [number, number, number] = [0, 0, 0]
    for (let i = 0; i < n; i++) {
      // cena (x, y para cima, z) → física (x, y = −z, altura = y)
      const nx = nor ? nor.getX(i) : 0, nh = nor ? nor.getY(i) : 1, ny = nor ? -nor.getZ(i) : 0
      this.em(pos.getX(i), -pos.getZ(i), pos.getY(i), nx, ny, nh, l)
      cor.setXYZ(i, cor.getX(i) * l[0] * ganho, cor.getY(i) * l[1] * ganho, cor.getZ(i) * l[2] * ganho)
    }
    cor.needsUpdate = true
    return g
  }
}

/**
 * Uma grade no plano XY (normal +z) com as linhas em `us` × `vs` (crescentes; mais juntas onde a
 * luz muda depressa, como nos cantos) e a coordenada de textura de cada ponto.
 */
export function grade(us: readonly number[], vs: readonly number[], uv: (u: number, v: number) => [number, number]): BufferGeometry {
  const pos: number[] = [], tex: number[] = [], nor: number[] = [], idx: number[] = []
  for (const v of vs) for (const u of us) { pos.push(u, v, 0); nor.push(0, 0, 1); tex.push(...uv(u, v)) }
  const L = us.length
  for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < L - 1; i++) {
    const a = j * L + i, b = a + 1, c = a + L, d = c + 1
    idx.push(a, b, c, b, d, c)
  }
  const g = new Geometria()
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute("normal", new BufferAttribute(new Float32Array(nor), 3))
  g.setAttribute("uv", new BufferAttribute(new Float32Array(tex), 2))
  g.setIndex(idx)
  return g
}

/** As linhas de `a` a `b`: mais juntas nas duas pontas (os cantos) e de ~`passo` m no meio. */
export function linhas(a: number, b: number, passo: number): number[] {
  const out = [a]
  for (const d of [1.5, 4, 9]) if (a + d < b - 9) out.push(a + d)
  const i0 = a + 16, i1 = b - 16, n = Math.max(1, Math.round((i1 - i0) / passo))
  if (i1 > i0) for (let k = 0; k <= n; k++) out.push(i0 + (i1 - i0) * k / n)
  for (const d of [9, 4, 1.5]) if (b - d > a + 9) out.push(b - d)
  out.push(b)
  return out
}

/** Um plano de quadro (`larg` × `alto`, de frente para +z) com o pedaço `uv` (u0, v0, u1, v1) do atlas. */
export function quadroUV(larg: number, alto: number, uv: readonly [number, number, number, number], m: Matrix4): BufferGeometry {
  const g = grade([-larg / 2, larg / 2], [-alto / 2, alto / 2], (u, v) => [u < 0 ? uv[0] : uv[2], v < 0 ? uv[1] : uv[3]])
  return g.applyMatrix4(m)
}

/** A estrela de cinco pontas, deitada no plano XZ (de cara para baixo, −y), de raio `r`. */
export function estrela(r: number, cor: number): BufferGeometry {
  const s = new Shape()
  for (let k = 0; k < 10; k++) { const rr = k % 2 ? r * 0.45 : r, a = Math.PI / 2 + k * Math.PI / 5; if (k) s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr) }
  const g = new ShapeGeometry(s).rotateX(Math.PI / 2)
  pintarVertices(g, cor)
  return g
}

/** A lua minguante (duas bordas de círculo), deitada de cara para baixo, de raio `r`. */
export function luaCrescente(r: number, cor: number): BufferGeometry {
  const s = new Shape(), n = 14
  for (let k = 0; k <= n; k++) { const a = -Math.PI / 2 + k * Math.PI / n; const px = Math.cos(a) * r, py = Math.sin(a) * r; if (k) s.lineTo(px, py); else s.moveTo(px, py) }
  for (let k = n; k >= 0; k--) { const a = -Math.PI / 2 + k * Math.PI / n; s.lineTo(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.92) }
  const g = new ShapeGeometry(s).rotateX(Math.PI / 2)
  pintarVertices(g, cor)
  return g
}

/** O fio de um caminho de pontos (cena), enrolado em mola no começo (o fio do controle) se `mola`. */
export function fio(pontos: readonly Vector3[], r: number, cor: number, mola = 0): BufferGeometry {
  const L: number[] = [0]
  for (let k = 1; k < pontos.length; k++) L.push(L[k - 1] + pontos[k].distanceTo(pontos[k - 1]))
  const total = L[L.length - 1] || 1
  class Caminho extends Curve<Vector3> {
    constructor() { super() } // o construtor do Curve é protegido
    override getPoint(t: number, alvo = new Vector3()) {
      const s = t * total
      let k = 1
      while (k < L.length - 1 && L[k] < s) k++
      const a = pontos[k - 1], b = pontos[k], f = (s - L[k - 1]) / ((L[k] - L[k - 1]) || 1)
      alvo.lerpVectors(a, b, Math.min(1, Math.max(0, f)))
      if (mola && t < 0.55) {
        // a mola: dá voltas em torno do caminho, num plano de pé (o fio enrolado do controle)
        const dir = new Vector3().subVectors(b, a).normalize(), lado = new Vector3(-dir.z, 0, dir.x), ang = s * Math.PI * 2 / 1.3
        const sobe = Math.sin(Math.PI * Math.min(1, t / 0.55))
        alvo.addScaledVector(lado, Math.cos(ang) * mola * sobe).add(new Vector3(0, (Math.sin(ang) + 1) * mola * sobe, 0))
      }
      return alvo
    }
  }
  // na mola, ~8 lados por volta (uma volta a cada 1,3 m na primeira metade)
  const g = new TubeGeometry(new Caminho(), mola ? Math.min(260, Math.round(total * 6.5)) : Math.max(8, Math.round(total / 3)), r, 4, false)
  pintarVertices(g, cor)
  return g
}

/** O controle de pistola do autorama (no chão, deitado de lado): cabo, corpo, gatilho e a ponta do fio. */
export function controle(cor: number, m: Matrix4): BufferGeometry[] {
  const out = [
    bloco(9, 2.4, 3.2, 0, 1.6, 0, cor), // o corpo
    bloco(3.4, 2.2, 6, -3.2, 1.5, 3.8, cor), // o cabo
    bloco(1.4, 1.6, 2.4, 1.4, 1.2, 2.6, 0xd9d9d9), // o gatilho
    bloco(2.2, 1.4, 2, 4.8, 1.4, 0, 0x1f2328), // a ponta, de onde sai o fio
  ]
  for (const g of out) g.applyMatrix4(m)
  return out
}

/** O troféu dourado (base, haste, taça e as alças). */
export function trofeu(alto: number, m: Matrix4): BufferGeometry[] {
  const ouro = 0xd4a52a, s = alto / 12
  const taca = new CylinderGeometry(2.6 * s, 1.2 * s, 4.5 * s, 10, 1, false).translate(0, 8.6 * s, 0)
  pintarVertices(taca, ouro)
  const out = [bloco(5 * s, 2 * s, 5 * s, 0, s, 0, 0x3b2a1a), cilindro(0.6 * s, 4 * s, 0, 4.4 * s, 0, ouro, 6), cilindro(1.6 * s, 0.8 * s, 0, 6.6 * s, 0, ouro, 8), taca]
  for (const lado of [-1, 1]) out.push(bloco(0.6 * s, 2.6 * s, 0.6 * s, lado * 3 * s, 8.6 * s, 0, ouro))
  for (const g of out) g.applyMatrix4(m)
  return out
}

/** O carrinho de brinquedo (a carroceria, a cabine e as quatro rodas). */
export function carrinho(cor: number, m: Matrix4, s = 1): BufferGeometry[] {
  const out = [bloco(8 * s, 2 * s, 4 * s, 0, 2 * s, 0, cor), bloco(4 * s, 1.6 * s, 3.6 * s, -0.6 * s, 3.8 * s, 0, 0x1f2a44)]
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const r = new CylinderGeometry(1.1 * s, 1.1 * s, 0.8 * s, 8).rotateX(Math.PI / 2).translate(a * 2.6 * s, 1.1 * s, b * 2 * s)
    pintarVertices(r, 0x15161a); out.push(r)
  }
  for (const g of out) g.applyMatrix4(m)
  return out
}

/** A bola (icosaedro), em gomos de duas cores. */
export function bola(r: number, cores: readonly [number, number], m: Matrix4): BufferGeometry {
  const g = new IcosahedronGeometry(r, 1).translate(0, r, 0)
  const n = g.getAttribute("position").count
  for (let t = 0; t < n / 3; t++) pintarVertices(g, cores[Math.floor(t / 4) % 2], t * 3, t * 3 + 3)
  return g.applyMatrix4(m)
}

/** Uma esfera achatada (travesseiro, ursinho), com a base em y = 0 se `noChao`. */
export function bolota(rx: number, ry: number, rz: number, cor: number, x: number, y: number, z: number, lados = 10): BufferGeometry {
  const g = new SphereGeometry(1, lados, Math.max(4, Math.round(lados * 0.6))).scale(rx, ry, rz).translate(x, y, z)
  pintarVertices(g, cor)
  return g
}

/** O ursinho de pelúcia sentado (corpo, cabeça, orelhas, focinho, braços e pernas). */
export function ursinho(m: Matrix4, s = 1): BufferGeometry[] {
  const pelo = 0xa86a3c, claro = 0xe0b285
  const out = [
    bolota(4 * s, 4.6 * s, 3.6 * s, pelo, 0, 4.4 * s, 0), bolota(3.2 * s, 3 * s, 3 * s, pelo, 0, 10.6 * s, 0),
    bolota(1.1 * s, 1.1 * s, 0.7 * s, pelo, -2.4 * s, 13.2 * s, 0, 6), bolota(1.1 * s, 1.1 * s, 0.7 * s, pelo, 2.4 * s, 13.2 * s, 0, 6),
    bolota(1.3 * s, 1 * s, 1 * s, claro, 0, 10 * s, 2.8 * s, 6), bolota(2.4 * s, 2.4 * s, 1.6 * s, claro, 0, 4.4 * s, 2.6 * s, 6),
    bolota(1.3 * s, 3 * s, 1.3 * s, pelo, -4.2 * s, 5.6 * s, 0.8 * s, 6), bolota(1.3 * s, 3 * s, 1.3 * s, pelo, 4.2 * s, 5.6 * s, 0.8 * s, 6),
    bolota(1.6 * s, 1.4 * s, 3 * s, pelo, -2.2 * s, 1.3 * s, 2.6 * s, 6), bolota(1.6 * s, 1.4 * s, 3 * s, pelo, 2.2 * s, 1.3 * s, 2.6 * s, 6),
    bloco(0.5 * s, 0.5 * s, 0.3 * s, -1.1 * s, 11.4 * s, 2.9 * s, 0x111111), bloco(0.5 * s, 0.5 * s, 0.3 * s, 1.1 * s, 11.4 * s, 2.9 * s, 0x111111),
  ]
  for (const g of out) g.applyMatrix4(m)
  return out
}

/** O dinossauro de blocos (verde, com as placas laranja nas costas). */
export function dinossauro(m: Matrix4): BufferGeometry[] {
  const verde = 0x3fa34d, escuro = 0x2d7a3a
  const out = [
    bloco(16, 9, 8, 0, 8.5, 0, verde), bloco(5, 9, 5, 8, 14, 0, verde), bloco(8, 5, 6, 12, 19.5, 0, verde), bloco(5, 1.2, 4.6, 14.5, 17.2, 0, 0xf4efe0),
    bloco(7, 5, 5, -10, 8, 0, verde), bloco(7, 3.5, 3.5, -16, 6, 0, verde), bloco(6, 2.4, 2.4, -21.5, 4.6, 0, verde),
    bloco(1, 1, 6.2, 14, 21, 0, 0x111111),
  ]
  for (const [x, z] of [[5, 3], [5, -3], [-5, 3], [-5, -3]] as const) out.push(bloco(3.4, 5, 2.6, x, 2.5, z, escuro))
  for (const [x, h] of [[-6, 3], [-2, 3.6], [2, 3.6], [6, 3]] as const) out.push(new ConeGeometry(1.6, h, 4).translate(x, 13 + h / 2, 0))
  pintarVertices(out[out.length - 1], 0xf08a24); pintarVertices(out[out.length - 2], 0xf08a24); pintarVertices(out[out.length - 3], 0xf08a24); pintarVertices(out[out.length - 4], 0xf08a24)
  for (const g of out) g.applyMatrix4(m)
  return out
}

/** O robô de lata (pés, corpo, cabeça, antena e os braços); os olhos acesos vão em `olhos`. */
export function robo(m: Matrix4, olhos: BufferGeometry[]): BufferGeometry[] {
  const lata = 0x9aa3ad, azul = 0x2e5fa8
  const out = [
    bloco(3, 3, 4, -2.2, 1.5, 0, azul), bloco(3, 3, 4, 2.2, 1.5, 0, azul), bloco(8, 8, 5, 0, 7, 0, lata), bloco(4, 2, 0.4, 0, 7.6, 2.6, 0xd11a2a),
    bloco(6, 5, 5, 0, 13.6, 0, lata), cilindro(0.3, 3, 0, 17.6, 0, 0x444a52, 5), bolota(0.8, 0.8, 0.8, 0xd11a2a, 0, 19.4, 0, 6),
    bloco(1.8, 6, 1.8, -5, 7.4, 0, azul), bloco(1.8, 6, 1.8, 5, 7.4, 0, azul),
  ]
  for (const g of out) g.applyMatrix4(m)
  for (const x of [-1.4, 1.4]) { const o = bloco(1.2, 1.2, 0.3, x, 14.2, 2.6, 0x7df9ff); olhos.push(o.applyMatrix4(m)) }
  return out
}

/** O halo (o centro claro do `texHalo`) de `larg` × `alto`, de frente para +z, na cor `cor` × `forca`. */
export function halo(larg: number, alto: number, cor: number, forca: number, m: Matrix4): BufferGeometry {
  const g = grade([-larg / 2, larg / 2], [-alto / 2, alto / 2], (u, v) => [u < 0 ? 0 : 1, v < 0 ? 0 : 1])
  const c = new Color(cor).multiplyScalar(forca)
  g.setAttribute("color", new BufferAttribute(new Float32Array([c.r, c.g, c.b, c.r, c.g, c.b, c.r, c.g, c.b, c.r, c.g, c.b]), 3))
  return g.applyMatrix4(m)
}

/**
 * O cone de luz (aberto, sem tampa) do raio `r0` em `h0` ao `r1` em `h1`, aceso só no meio do halo,
 * com a cor `cor` × `forca0` em `h0` sumindo até `forca1` em `h1` (no aditivo, preto não soma).
 */
export function coneDeLuz(r0: number, h0: number, r1: number, h1: number, cor: number, forca0: number, forca1: number, m: Matrix4): BufferGeometry {
  // o CylinderGeometry tem o raio de cima primeiro
  const g = (h1 > h0 ? new CylinderGeometry(r1, r0, h1 - h0, 20, 4, true) : new CylinderGeometry(r0, r1, h0 - h1, 20, 4, true)).translate(0, (h0 + h1) / 2, 0)
  const pos = g.getAttribute("position"), n = pos.count, c = new Color(cor), cores = new Float32Array(n * 3), uv = g.getAttribute("uv") as BufferAttribute
  for (let i = 0; i < n; i++) {
    const t = (pos.getY(i) - h0) / (h1 - h0), f = forca0 + (forca1 - forca0) * Math.min(1, Math.max(0, t))
    cores.set([c.r * f, c.g * f, c.b * f], i * 3)
    uv.setXY(i, 0.5, 0.5)
  }
  g.setAttribute("color", new BufferAttribute(cores, 3))
  return g.applyMatrix4(m)
}
