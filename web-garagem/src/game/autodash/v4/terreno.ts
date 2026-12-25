// AutoDash V4 — o chão em volta da pista com relevo (só desenho).
//
// A pista tem altura própria (pista.ts `z`). O terreno é uma malha regular que, até um
// pouco além do muro, fica na altura exata do trecho mais próximo (um palmo abaixo do
// asfalto); mais longe passa a uma média ponderada pela distância (onde dois trechos
// passam perto, o chão faz a rampa entre eles), ganha morros e vai baixando até o plano
// do horizonte. Cenário, árvores e rio leem a altura
// daqui (`altura(x, y)`), então tudo assenta no chão.
import { BufferAttribute, BufferGeometry, Mesh, MeshLambertMaterial, type Texture } from "three"
import { type Pista, projetar } from "./pista"

/** Malha a cada `celula` m; morros até `morro` m de altura começando além do muro; plano do horizonte a partir de `longe` m da pista. */
export const TERRENO = { celula: 8, margem: 320, morro: 16, morroIni: 12, morroCheio: 90, longe: [230, 310] as const, abaixo: 0.5, exato: [4, 24] as const }

export interface Terreno {
  /** Altura do chão (m) no ponto (x, y) da física. */
  altura: (x: number, y: number) => number
  /** Altura do plano do horizonte, fora da malha. */
  base: number
  /** A malha (null na pista plana: o chão é o plano de sempre). */
  malha: Mesh | null
}

const suave = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

/** Ruído de valor com semente, 0..1, liso. */
function ruido(x: number, y: number) {
  const h = (i: number, j: number) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s) }
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy)
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

/** Num interior (o Quarto, o Subsolo: estudo 19) o chão é do cenário: sem morros e sem a malha. */
export interface OpcoesTerreno {
  /** Morros além do muro (padrão: sim). Sem eles o chão só acompanha a pista. */
  morros?: boolean
  /**
   * Mostrar a malha (padrão: sim). Com `false` ela vem escondida (visible = false), não null: o
   * plano de fundo continua indo para `base`, abaixo do andar mais fundo, e não corta o subsolo.
   */
  malha?: boolean
}

/**
 * Monta o terreno. `vales`: pontos onde o chão desce em vez de subir (o leito do rio),
 * com o raio da baixada. `opcoes`: ver OpcoesTerreno (o padrão é o terreno de sempre).
 */
export function montarTerreno(p: Pista, grama: Texture | null, vales: { x: number; y: number }[] = [], raioVale = 30, opcoes: OpcoesTerreno = {}): Terreno {
  const comMorros = opcoes.morros !== false
  if (p.plana) return { altura: () => 0, base: 0, malha: null }
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, zMin = Infinity
  for (let i = 0; i < p.n; i++) {
    x0 = Math.min(x0, p.x[i]); x1 = Math.max(x1, p.x[i]); y0 = Math.min(y0, p.y[i]); y1 = Math.max(y1, p.y[i]); zMin = Math.min(zMin, p.z[i])
  }
  const T = TERRENO, C = T.celula, base = zMin - 4
  x0 -= T.margem; y0 -= T.margem; x1 += T.margem; y1 += T.margem
  const nx = Math.ceil((x1 - x0) / C) + 1, ny = Math.ceil((y1 - y0) / C) + 1
  const h = new Float32Array(nx * ny)
  // a pista a cada 4 m basta para a média
  const px: number[] = [], py: number[] = [], pz: number[] = []
  for (let i = 0; i < p.n; i += 4) { px.push(p.x[i]); py.push(p.y[i]); pz.push(p.z[i]) }
  const vx = vales.filter((_, k) => k % 2 === 0)
  const perto2 = (p.muro + 1.5 * C) ** 2
  for (let gy = 0; gy < ny; gy++) for (let gx = 0; gx < nx; gx++) {
    const x = x0 + gx * C, y = y0 + gy * C
    let sw = 0, sz = 0, d2min = Infinity, kmin = 0, zPerto = Infinity
    for (let k = 0; k < px.length; k++) {
      const d2 = (px[k] - x) ** 2 + (py[k] - y) ** 2
      if (d2 < d2min) { d2min = d2; kmin = k }
      if (d2 < perto2) zPerto = Math.min(zPerto, pz[k])
      const w = 1 / ((d2 + 25) * (d2 + 25))
      sw += w; sz += w * pz[k]
    }
    const d = Math.sqrt(d2min) - p.muro
    // perto da pista, a altura do metro certo do trecho mais próximo; longe, a média
    const exato = d < T.exato[1] ? p.z[projetar(p, x, y, kmin * 4).i] : 0
    const perto = exato + (sz / sw - exato) * suave(T.exato[0], T.exato[1], d)
    let vale = 0
    for (const q of vx) { const dv = Math.hypot(q.x - x, q.y - y); if (dv < raioVale * 2) vale = Math.max(vale, 1 - suave(raioVale * 0.6, raioVale * 2, dv)) }
    const morro = !comMorros ? 0 : T.morro * suave(T.morroIni, T.morroCheio, d) * (0.65 * ruido(x / 140, y / 140) + 0.35 * ruido(x / 45 + 7, y / 45 + 3))
    const chao = perto + morro * (1 - vale) - 3 * vale * suave(T.morroIni - 6, T.morroIni + 10, d)
    const alt = chao + (base - chao) * suave(T.longe[0], T.longe[1], d) - T.abaixo * (1 - suave(0, 6, d))
    // a malha é interpolada entre nós a `celula` m: um nó perto do muro que puxa a altura
    // de outro trecho (na saída do Gancho, a descida que chega mais alta) furava a grama.
    // Perto da pista, nenhum nó passa da altura mais baixa do asfalto em volta
    h[gy * nx + gx] = Math.min(alt, zPerto - T.abaixo)
  }
  const altura = (x: number, y: number) => {
    const fx = (x - x0) / C, fy = (y - y0) / C
    if (fx < 0 || fy < 0 || fx >= nx - 1 || fy >= ny - 1) return base
    const ix = Math.floor(fx), iy = Math.floor(fy), u = fx - ix, v = fy - iy, k = iy * nx + ix
    return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + nx] * (1 - u) + h[k + nx + 1] * u) * v
  }
  // malha: (x, y) da física vira (x, h, -y); uv no mesmo tamanho do chão plano (6000 m)
  const pos = new Float32Array(nx * ny * 3), uv = new Float32Array(nx * ny * 2), idx: number[] = []
  for (let gy = 0; gy < ny; gy++) for (let gx = 0; gx < nx; gx++) {
    const k = gy * nx + gx, x = x0 + gx * C, y = y0 + gy * C
    pos.set([x, h[k], -y], k * 3)
    uv.set([(x + 3000) / 6000, (y + 3000) / 6000], k * 2)
    if (gx < nx - 1 && gy < ny - 1) idx.push(k, k + 1, k + nx, k + 1, k + nx + 1, k + nx)
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new BufferAttribute(pos, 3))
  g.setAttribute("uv", new BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  // a pista ganha do chão onde os dois quase se encostam
  const malha = new Mesh(g, new MeshLambertMaterial({ map: grama, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }))
  if (opcoes.malha === false) malha.visible = false
  return { altura, base, malha }
}
