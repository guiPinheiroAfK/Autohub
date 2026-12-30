// AutoDash V4 — as fitas que desenham a pista no chão (asfalto, zebra, linhas, muro e a sombra do
// pé dele), assentadas no relevo, e a grade de largada pintada.
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, Mesh, MeshBasicMaterial, PlaneGeometry } from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { PASSO, type Pista, pontoLateral, projetar } from "./pista"
import { casaDaGrade } from "./rivais"
import { COR } from "./cores3d"

/**
 * Altura do chão desenhado (asfalto e faixas até o muro, sem a espessura da zebra) no ponto
 * (x, y) da física, perto da amostra `dica`. A `faixa` liga a linha lateral de cada
 * amostra, na altura dela, à da amostra seguinte; por dentro da curva essas linhas se
 * apertam (a 13 m do centro de um grampo de 20 m, ficam a 35 cm uma da outra), então o
 * ponto anda `ao / (1 - lado·k)` amostras, não `ao`.
 */
export function alturaNaPista(p: Pista, x: number, y: number, dica = -1): number {
  const { i, lado } = projetar(p, x, y, dica)
  return alturaNaAmostra(p, x, y, i, lado)
}

/** A altura da pista em (x, y) já projetado na amostra `i`, a `lado` m da linha (sem procurar de novo). */
export function alturaNaAmostra(p: Pista, x: number, y: number, i: number, lado: number): number {
  const h = p.rumo[i]
  const ao = (x - p.x[i]) * Math.cos(h) + (y - p.y[i]) * Math.sin(h)
  const f = Math.max(-1, Math.min(1, (ao / PASSO) / Math.max(0.05, 1 - lado * p.k[i])))
  const j = (i + (f >= 0 ? 1 : -1) + p.n) % p.n
  return p.z[i] + (p.z[j] - p.z[i]) * Math.abs(f)
}

/** Faixa de triângulos ao longo da pista, entre dois afastamentos laterais. */
export function faixa(p: Pista, de: number, ate: number | ((i: number) => number), altura: number, filtro?: (i: number) => boolean, cor?: (i: number) => number) {
  const pos: number[] = [], cores: number[] = [], idx: number[] = [], uv: number[] = []
  const c = new Color()
  let v = 0
  for (let i = 0; i < p.n; i++) {
    if (filtro && !filtro(i) && !filtro((i + 1) % p.n)) continue
    const j = (i + 1) % p.n
    const ai = typeof ate === "number" ? ate : ate(i), aj = typeof ate === "number" ? ate : ate(j)
    const a = pontoLateral(p, i, de), b = pontoLateral(p, i, ai), a2 = pontoLateral(p, j, de), b2 = pontoLateral(p, j, aj)
    const h = altura + p.z[i], h2 = altura + p.z[j]
    pos.push(a.x, h, -a.y, b.x, h, -b.y, a2.x, h2, -a2.y, b2.x, h2, -b2.y)
    // em metros: a textura do asfalto repete a cada TEX_ASFALTO m (texturas.ts)
    uv.push(de, i, ai, i, de, i + 1, aj, i + 1)
    c.setHex(cor ? cor(i) : 0xffffff)
    for (let k = 0; k < 4; k++) cores.push(c.r, c.g, c.b)
    // a face aponta para cima com `de` < `ate`; do lado direito (afastamentos negativos,
    // de > ate) a ordem inverte, senão a faixa fica de costas e some (linha e zebra da direita)
    if (ai > de) idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3)
    else idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2)
    v += 4
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute("color", new BufferAttribute(new Float32Array(cores), 3))
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** Tom do asfalto por amostra (faixas de 6 em 6): a pista e a pit lane usam o mesmo. */
export const TOM_ASFALTO = (i: number) => (Math.floor(i / 6) % 2 ? 0x6e7177 : 0x686b71)

/** Parede vertical ao longo de um afastamento lateral (fixo, ou um por amostra). */
export function parede(p: Pista, lado: number | ((i: number) => number), alt: number, cor: (i: number) => number, filtro?: (i: number) => boolean) {
  const pos: number[] = [], cores: number[] = [], idx: number[] = []
  const c = new Color()
  // o pé desce um metro para dentro do chão (no morro o terreno não deixa fresta embaixo) e
  // fica mais escuro até 50 cm do chão: a sombra de contato "assada" na cor (estudo 05, passo 3)
  const ALTURAS = [-1, 0.02, 0.5, alt], TOM = [0.42, 0.5, 1, 1], L = ALTURAS.length
  let v = 0
  for (let i = 0; i < p.n; i += 2) {
    if (filtro && !filtro(i)) continue
    const j = (i + 2) % p.n
    const a = pontoLateral(p, i, typeof lado === "number" ? lado : lado(i)), b = pontoLateral(p, j, typeof lado === "number" ? lado : lado(j))
    const za = p.z[i], zb = p.z[j]
    c.setHex(cor(i))
    for (const [q, z] of [[a, za], [b, zb]] as const) for (let r = 0; r < L; r++) {
      pos.push(q.x, z + ALTURAS[r], -q.y)
      cores.push(c.r * TOM[r], c.g * TOM[r], c.b * TOM[r])
    }
    for (let r = 0; r < L - 1; r++) idx.push(v + r, v + L + r, v + r + 1, v + r + 1, v + L + r, v + L + r + 1)
    v += 2 * L
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute("color", new BufferAttribute(new Float32Array(cores), 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/**
 * Sombra de contato no chão, ao pé do muro dos dois lados: uma faixa de 0,9 m que escurece
 * até o muro (cor por vértice com transparência). Uma malha, uma chamada (estudo 05, passo 3).
 */
export function peDoMuro(p: Pista, opacidade: number): BufferGeometry {
  const pos: number[] = [], cores: number[] = [], idx: number[] = []
  let v = 0
  for (const lado of [-1, 1]) for (let i = 0; i < p.n; i += 2) {
    const j = (i + 2) % p.n
    for (const [k, d, a] of [[i, p.muro - 0.9, 0], [i, p.muro - 0.03, opacidade], [j, p.muro - 0.9, 0], [j, p.muro - 0.03, opacidade]] as const) {
      const q = pontoLateral(p, k, lado * d)
      pos.push(q.x, p.z[k] + 0.016, -q.y)
      cores.push(0.04, 0.06, 0.04, a)
    }
    idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3)
    v += 4
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute("color", new BufferAttribute(new Float32Array(cores), 4))
  g.setIndex(idx)
  return g
}

/** As caixas da grade, num desenho só: linha na frente de cada casa e as duas laterais. */
export function gradePintada(p: Pista): Mesh {
  const G = GRADE_PINTADA, partes: BufferGeometry[] = []
  for (let k = 0; k < G.casas; k++) {
    const c = casaDaGrade(k), s = c.s + G.bico
    const i = ((Math.round(s / PASSO) % p.n) + p.n) % p.n, r = p.rumo[i], q = pontoLateral(p, i, c.lado)
    // no plano da casa: x para a frente (ao longo da pista), z para o lado
    const pecas: [number, number, number, number][] = [
      [G.traco, G.largura, 0, 0],
      [G.lateral, G.traco, -G.lateral / 2, G.largura / 2],
      [G.lateral, G.traco, -G.lateral / 2, -G.largura / 2],
    ]
    for (const [dx, dz, ox, oz] of pecas) {
      partes.push(new PlaneGeometry(dx, dz).rotateX(-Math.PI / 2).translate(ox, 0, oz).rotateZ(Math.atan(p.inclina[i])).rotateY(r).translate(q.x, p.z[i] + 0.022, -q.y))
    }
  }
  const g = new Mesh(mergeGeometries(partes), new MeshBasicMaterial({ color: COR.linha }))
  // o número de cada casa pintado à frente da linha dela, de pé para quem larga (dono, 17/12)
  const nums: BufferGeometry[] = []
  for (let k = 0; k < G.casas; k++) {
    const c = casaDaGrade(k), s = c.s + G.bico + G.numero.frente
    const i = ((Math.round(s / PASSO) % p.n) + p.n) % p.n, r = p.rumo[i], q = pontoLateral(p, i, c.lado)
    const geo = new PlaneGeometry(G.numero.tamanho, G.numero.tamanho)
    const uv = geo.getAttribute("uv"), col = k % 4, lin = Math.floor(k / 4)
    for (let v = 0; v < uv.count; v++) uv.setXY(v, (col + uv.getX(v)) / 4, 1 - (lin + 1 - uv.getY(v)) / 3)
    nums.push(geo.rotateZ(-Math.PI / 2).rotateX(-Math.PI / 2).rotateZ(Math.atan(p.inclina[i])).rotateY(r).translate(q.x, p.z[i] + 0.022, -q.y))
  }
  g.add(new Mesh(mergeGeometries(nums), new MeshBasicMaterial({ map: numerosDaGrade(G.casas), transparent: true, depthWrite: false })))
  return g
}

/** Os números 1 a 12 numa textura só, em 4 colunas e 3 linhas. */
function numerosDaGrade(casas: number): CanvasTexture {
  const cv = document.createElement("canvas")
  cv.width = 512; cv.height = 384
  const x = cv.getContext("2d")!
  x.fillStyle = "#f1f1f1"; x.font = "bold 92px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"
  for (let k = 0; k < casas; k++) x.fillText(String(k + 1), (k % 4) * 128 + 64, Math.floor(k / 4) * 128 + 68)
  return new CanvasTexture(cv)
}

const GRADE_PINTADA = { casas: 12, bico: 2.7, largura: 2.4, traco: 0.18, lateral: 1.6, numero: { frente: 1.1, tamanho: 1.5 } }

export function quadriculado(): CanvasTexture {
  const cv = document.createElement("canvas")
  cv.width = 64; cv.height = 256
  const x = cv.getContext("2d")!
  for (let i = 0; i < 2; i++) for (let j = 0; j < 8; j++) { x.fillStyle = (i + j) % 2 ? "#111" : "#fff"; x.fillRect(i * 32, j * 32, 32, 32) }
  return new CanvasTexture(cv)
}
