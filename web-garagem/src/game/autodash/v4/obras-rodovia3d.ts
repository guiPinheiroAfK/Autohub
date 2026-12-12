// AutoDash V4 — as obras grandes da rodovia (marcos-rodovia.ts): a ponte em arco com o rio, o
// túnel iluminado debaixo do morro e o viaduto por cima. Só desenho. Custo: a cor lisa entra na
// malha do cenário; a mais, o rio, o morro, a casca do túnel e o chão escuro dele (4 chamadas).
import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Path, PlaneGeometry, type Scene, Shape,
  ShapeGeometry,
} from "three"
import type { Mancha } from "./cenario-pecas"
import { MARCOS } from "./marcos-rodovia"
import { type Pista, pontoLateral } from "./pista"

/** O que o cenário da rodovia empresta para estas peças. */
export interface Canteiro {
  /** Peça de cor lisa na malha do cenário, na matriz `m`. */
  lisa: (g: BufferGeometry, cor: number, m: Matrix4) => void
  /** Cor própria (acesa) de noite; de dia, a cor lisa. */
  luz: (g: BufferGeometry, dia: number, noite: number, m: Matrix4) => void
  lampada: (m: Matrix4, x: number, y: number, z: number, cor: number, raio: number) => void
  ocupar: (c: { x: number; y: number }, r: number) => void
  manchas: Mancha[]
  escuro: boolean
}

/** Matriz na estrada, na amostra `i`: x local à direita de quem vem, z local para trás (de frente para quem vem). */
const naEstrada = (p: Pista, i: number) => new Matrix4().makeRotationY(p.rumo[i] - Math.PI / 2).setPosition(p.x[i], p.z[i], -p.y[i])
const amostra = (p: Pista, m: number) => Math.round(m / p.comprimento * p.n)

/**
 * Uma casca que acompanha a estrada: o `perfil` [lado, altura] (lado > 0 à esquerda) levado da
 * amostra `a` à `b`, com a cor de cada pedaço por `cor(faixa, anel)`.
 */
function casca(p: Pista, perfil: readonly (readonly [number, number])[], a: number, b: number, passo: number, cor: (faixa: number, anel: number) => number): BufferGeometry {
  const pos: number[] = [], cores: number[] = [], c = new Color()
  const ponto = (i: number, [l, h]: readonly [number, number]) => { const q = pontoLateral(p, i, l); return [q.x, p.z[i] + h, -q.y] }
  for (let i = a, anel = 0; i < b; i += passo, anel++) {
    const j = Math.min(b, i + passo)
    for (let f = 0; f < perfil.length - 1; f++) {
      const A = ponto(i, perfil[f]), B = ponto(i, perfil[f + 1]), C = ponto(j, perfil[f]), D = ponto(j, perfil[f + 1])
      pos.push(...A, ...C, ...B, ...B, ...C, ...D)
      c.setHex(cor(f, anel))
      for (let k = 0; k < 6; k++) cores.push(c.r, c.g, c.b)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new Float32BufferAttribute(pos, 3)); g.setAttribute("color", new Float32BufferAttribute(cores, 3))
  g.computeVertexNormals()
  return g
}

export function obrasDaRodovia(s: Scene, p: Pista, k: Canteiro) {
  ponte(s, p, k)
  tunel(s, p, k)
  viaduto(p, k)
}

function ponte(s: Scene, p: Pista, k: Canteiro) {
  const { de, ate, rio } = MARCOS.ponte, a = amostra(p, de), b = amostra(p, ate), meio = (a + b) >> 1, m0 = naEstrada(p, meio)
  // o rio: atravessa por baixo, com a margem de barro
  const agua = (larg: number, cor: number, y: number) => {
    // dos dois lados da mureta: no meio é a pista que passa
    for (const x of [1, -1]) {
      const g = new PlaneGeometry(440, larg, 1, 1).rotateX(-Math.PI / 2).translate(x * (220 + p.muro + 0.1), y, 0).applyMatrix4(m0)
      const m = new Mesh(g, new MeshLambertMaterial({ color: cor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }))
      m.renderOrder = -2
      s.add(m)
    }
  }
  agua(rio + 14, 0x8a7350, -0.02); agua(rio, k.escuro ? 0x16324a : 0x3b7f9e, -0.012)
  // o acostamento de concreto no lugar da grama, entre o asfalto e a mureta
  for (const l of [1, -1]) {
    const g = casca(p, [[l * (p.meia + 0.02), 0.006], [l * (p.muro + 0.2), 0.006]], a, b, 10, () => 0xa8adb3)
    s.add(new Mesh(g, new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })))
  }
  // os dois arcos de aço com os pendurais, e as travessas em cima
  const L = ate - de, N = 24, H = 15, lado = p.muro + 0.7, aco = 0xb3261e
  const alturaEm = (t: number) => 0.6 + 4 * H * t * (1 - t)
  for (const l of [1, -1]) {
    for (let n = 0; n < N; n++) {
      const t0 = n / N, t1 = (n + 1) / N, h0 = alturaEm(t0), h1 = alturaEm(t1), dx = L / N
      const i = a + Math.round((t0 + t1) / 2 * (b - a)), m = naEstrada(p, i)
      k.lisa(new BoxGeometry(0.7, 0.8, Math.hypot(dx, h1 - h0) + 0.3).rotateX(Math.atan2(h1 - h0, dx)).translate(-l * lado, (h0 + h1) / 2, 0), aco, m)
      if (n > 0 && n % 2 === 0) {
        const j = a + Math.round(t0 * (b - a)), mj = naEstrada(p, j)
        k.lisa(new CylinderGeometry(0.07, 0.07, h0, 5).translate(-l * lado, h0 / 2, 0), 0xd1d5db, mj)
        if (l > 0 && h0 > 8) k.lisa(new BoxGeometry(2 * lado, 0.4, 0.4).translate(0, h0, 0), aco, mj)
        k.lampada(mj, -l * lado, h0 + 0.5, 0, 0xffd9a0, 0)
      }
    }
  }
  for (let i = a - 40; i <= b + 40; i += 40) for (const l of [1, -1]) k.ocupar(pontoLateral(p, i, l * 30), 34)
}

/** O vão do túnel: parede, quina e teto [lado, altura]. */
const VAO = (muro: number): [number, number][] => [[-muro - 0.1, 0], [-muro - 0.1, 4.6], [-muro + 2.6, 6.9], [muro - 2.6, 6.9], [muro + 0.1, 4.6], [muro + 0.1, 0]]
const MORRO: [number, number][] = [[-58, -0.2], [-44, 8], [-26, 13], [-9, 15.5], [9, 15.5], [26, 13], [44, 8], [58, -0.2]]

function tunel(s: Scene, p: Pista, k: Canteiro) {
  const a = amostra(p, MARCOS.tunel.de), b = amostra(p, MARCOS.tunel.ate), vao = VAO(p.muro)
  // por dentro: cor própria (lá não bate sol), com uma costela mais escura a cada 20 m
  const dentro = casca(p, vao, a, b, 5, (f, anel) => {
    const costela = anel % 4 === 0
    if (f === 0 || f === 4) return costela ? 0x6b6353 : 0x8f8671 // azulejo claro da parede, com a luz de sódio
    return costela ? 0x37322a : f === 2 ? 0x4a4338 : 0x615a4b
  })
  s.add(new Mesh(dentro, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide })))
  // as luminárias do teto, em duas filas, e uma faixa refletiva na parede
  const acesas: BufferGeometry[] = []
  for (let i = a + 4; i < b - 2; i += 10) {
    const m = naEstrada(p, i)
    for (const x of [-4.5, 4.5]) acesas.push(luminaria(m, x))
  }
  const faixa = (l: number) => casca(p, [[l * (p.muro + 0.04), 1.2], [l * (p.muro + 0.04), 1.4]], a, b, 10, () => 0xf5c542)
  s.add(new Mesh(juntar([...acesas, faixa(1), faixa(-1)]), new MeshBasicMaterial({ vertexColors: true, side: DoubleSide })))
  // o chão na sombra: um véu escuro que some nas bocas
  const veu = casca(p, [[-p.muro, 0.03], [p.muro, 0.03]], a, b, 5, () => 0x0d0b08), n = veu.getAttribute("position").count, alfa = new Float32Array(n * 4), cor = veu.getAttribute("color")
  const aneis = n / 6, forca = k.escuro ? 0.25 : 0.62
  for (let v = 0; v < n; v++) {
    const anel = Math.floor(v / 6) + (v % 6 === 1 || v % 6 >= 4 ? 1 : 0)
    alfa.set([cor.getX(v), cor.getY(v), cor.getZ(v), forca * Math.min(1, anel / 4, (aneis - anel) / 4)], v * 4)
  }
  veu.setAttribute("color", new Float32BufferAttribute(alfa, 4))
  const chao = new Mesh(veu, new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -3 }))
  chao.renderOrder = -1
  s.add(chao)
  // o morro por cima e as duas bocas
  const verde = k.escuro ? [0x27401f, 0x2c4823] : [0x46702f, 0x4f7c36]
  s.add(new Mesh(casca(p, MORRO, a, b, 20, (f, anel) => verde[(f + anel) % 2]), new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })))
  for (const i of [a, b]) {
    const m = naEstrada(p, i), contorno = new Shape(), furo = new Path()
    MORRO.forEach(([l, h], q) => (q ? contorno.lineTo(-l, h) : contorno.moveTo(-l, h)))
    vao.forEach(([l, h], q) => (q ? furo.lineTo(-l, h) : furo.moveTo(-l, h)))
    contorno.holes.push(furo)
    k.lisa(new ShapeGeometry(contorno), 0x7a7468, m)
    // a moldura de concreto da boca
    const z = i === a ? 0.4 : -0.4, W = p.muro + 0.8
    for (const x of [-W, W]) k.lisa(new BoxGeometry(1.4, 5.4, 1).translate(x, 2.7, z), 0xd6d3cb, m)
    k.lisa(new BoxGeometry(2 * W + 1.4, 1.5, 1).translate(0, 7.7, z), 0xd6d3cb, m)
    for (const l of [1, -1]) k.lisa(new BoxGeometry(3.6, 0.9, 1).rotateZ(-l * 0.73).translate(l * (W - 1.1), 6, z), 0xd6d3cb, m)
  }
  for (let i = a - 10; i <= b + 10; i += 20) for (const l of [0, 1, -1]) k.ocupar(pontoLateral(p, i, l * 38), 26)
}

function luminaria(m: Matrix4, x: number): BufferGeometry {
  const g = new BoxGeometry(0.5, 0.08, 4).toNonIndexed().translate(x, 6.82, 0).applyMatrix4(m), n = g.getAttribute("position").count, c = new Color(0xffd58a)
  g.deleteAttribute("uv")
  g.setAttribute("color", new Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3))
  return g
}

function viaduto(p: Pista, k: Canteiro) {
  const i = amostra(p, MARCOS.viaduto.em), m = naEstrada(p, i), LARG = MARCOS.viaduto.largura, H = 7.2, RETO = 40, RAMPA = 75, cinza = 0xb9b4a8
  k.lisa(new BoxGeometry(2 * RETO, 1.1, LARG).translate(0, H + 0.55, 0), cinza, m)
  k.lisa(new BoxGeometry(2 * RETO, 0.06, LARG - 1).translate(0, H + 1.12, 0), 0x3f444b, m)
  const ang = Math.atan2(H + 1.1, RAMPA), comp = Math.hypot(H + 1.1, RAMPA)
  for (const x of [1, -1]) {
    // a rampa dos dois lados, com o aterro embaixo
    k.lisa(new BoxGeometry(comp, 1, LARG).rotateZ(-x * ang).translate(x * (RETO + RAMPA / 2), (H + 1.1) / 2 - 0.5, 0), cinza, m)
    for (const z of [1, -1]) k.lisa(new BoxGeometry(comp, 1, 0.25).rotateZ(-x * ang).translate(x * (RETO + RAMPA / 2), (H + 1.1) / 2 + 0.5, z * (LARG / 2 - 0.12)), 0xd9d5ca, m)
    for (const px of [p.muro + 2.2, RETO - 3]) for (const z of [-3, 3]) k.lisa(new CylinderGeometry(0.65, 0.75, H, 10).translate(x * px, H / 2, z), 0xa39e92, m)
    k.lisa(new BoxGeometry(1.2, 0.9, LARG - 1).translate(x * (p.muro + 2.2), H - 0.4, 0), 0xa39e92, m)
    for (let q = 0; q <= 4; q++) k.ocupar(pontoLateral(p, i, x * (24 + q * 24)), 16)
  }
  for (const z of [1, -1]) k.lisa(new BoxGeometry(2 * RETO, 1, 0.25).translate(0, H + 1.6, z * (LARG / 2 - 0.12)), 0xd9d5ca, m)
  // dois carros parados no semáforo lá de cima, para dar escala
  for (const [x, z, cor] of [[-6, 2.2, 0x2563eb], [9, -2.2, 0xe5e7eb]] as const) {
    k.lisa(new BoxGeometry(4.3, 0.8, 1.8).translate(x, H + 1.75, z), cor, m); k.lisa(new BoxGeometry(2.2, 0.6, 1.6).translate(x - 0.2, H + 2.4, z), 0x1f2937, m)
  }
  for (const x of [-24, 24]) { k.luz(new BoxGeometry(0.7, 0.16, 0.3).translate(x, H + 7, 0), 0xfff4d6, 0xffd08a, m); k.lisa(new CylinderGeometry(0.07, 0.1, 6, 5).translate(x, H + 4, 0), 0x6b7280, m); k.lampada(m, x, H + 6.9, 0, 0xffb347, 0) }
  k.manchas.push({ x: p.x[i], y: p.y[i], z: p.z[i] + 0.04, larg: LARG + 3, comp: 2 * p.muro + 4, angulo: p.rumo[i] })
}

/** Geometrias sem índice de mesma forma (posição, normal e cor) numa só. */
function juntar(gs: BufferGeometry[]): BufferGeometry {
  const g = new BufferGeometry()
  for (const a of ["position", "normal", "color"] as const) {
    const t = gs.reduce((n, x) => n + x.getAttribute(a).array.length, 0), v = new Float32Array(t)
    let o = 0
    for (const x of gs) { v.set(x.getAttribute(a).array as Float32Array, o); o += x.getAttribute(a).array.length }
    g.setAttribute(a, new Float32BufferAttribute(v, 3))
  }
  return g
}
