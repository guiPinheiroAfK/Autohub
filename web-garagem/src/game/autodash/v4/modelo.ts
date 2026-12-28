// AutoDash V4 — o carro desenhado. Só desenho: a física não sabe de nada disto.
//
// Antes era um caixote com uma caixa em cima ("parece jogo do roblox", playtest de
// 04/12). Agora a carroceria é um perfil lateral de cupê extrudado na largura, com
// chanfro, cabine de vidro mais estreita, asa sobre suportes, faróis, lanternas,
// rodas com aro e raios, e a sombra no chão (contato e projetada pelo sol, estudo 05).
// A forma e a pintura vêm da receita
// (`VisualCarro`, visual.ts); a pintura muda sem remontar o carro.
//
// Chamadas de desenho (estudo 04, passo 4): as peças que não se mexem entre si são
// juntadas numa malha por material, e as quatro rodas são uma malha instanciada. Eram
// 30 malhas por carro; agora são 8 no jogador (9 com a chama acesa) e 6 num rival (que
// junta os retrovisores e o detalhe com as peças foscas: não tem câmera de dentro nem troca de
// pintura na corrida; estudo 12). As peças que
// mudam de cor sozinhas (lanterna na freada) usam cor por vértice.
import { comDiamantes } from "./diamantes"
import {
  AdditiveBlending, Box3, BoxGeometry, BufferGeometry, CanvasTexture, CircleGeometry, PlaneGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, DynamicDrawUsage, ExtrudeGeometry, Float32BufferAttribute, Group,
  InstancedMesh, Matrix4, Mesh, AddOperation, MixOperation, MeshBasicMaterial, MeshLambertMaterial, MeshPhongMaterial, Object3D, ShaderChunk, Shape, Sphere, Vector3,
} from "three"
import { mergeGeometries, toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js"
import type { CarroDef } from "./carro"
import type { Dano } from "./dano"
import { materialDaRoda } from "./freio3d"
import { corDaPinca, fracaoDoAro, geometriaDaRoda, pincas } from "./rodas3d"
import { type Pinta, modoDoEnvelope, novaPinta, pintarLataria, precisaDaPinta, reflexoDoAcabamento, texturaDoEnvelope, tingirPinta } from "./envelope"
import { NEON, assentarNeon, luzNoChao, tuboNeon } from "./neon3d"
import { aletasNoTeto, pato, pescoco, ponteiras, soFaces, suportesDoSplitter, zDasPonteiras } from "./kit3d"
import { type PilotoNoCarro, assentoDaMalha, pecasDoPiloto, vestirPiloto } from "./piloto3d"
import { PILOTO_PADRAO, coresDoPiloto } from "./traje"
import { montarCabine } from "./cabine3d"
import { REFLEXO, reflexoAtual } from "./reflexo"
import { reflexoDaCena } from "./reflexo-capturado"
import { adesivoLateral, assento, capoDe, cortesY, faixasDeCorrida, fita } from "./adesivos"
import { carroceriaPorSecoes } from "./carroceria"
import { COR_DA_PECA, type PecaMalha, fecharPorDentro, pecasDaMalha } from "./malha"
import { feicao, moldador, peca, pintarVertices, vidros } from "./feicao"
import {
  ADESIVOS, ALTURAS, ASAS, CAPOS, CORES, ENVELOPES, FAROIS, FUMACAS, LETRAS_PNEU, NEONS, PAINEIS, PARABRISAS, type Perfil, PINTURAS, PONTEIRAS, SPLITTERS, VIDROS, VISUAL_PADRAO, type VisualCarro,
  coresDe, corpoDoCarro, estetica19, formaDe, kitDe, normalizarVisual, temExtra, tipoDaAsa,
} from "./visual"
import { alturaNoMeio, barbatana, decalques, faixaNoVidro, faroletes, ganchos, lameiros, tetoDe, tomadaNoTeto } from "./estetica3d"

export { PINTURAS } from "./visual"

/** Quem é o carro: o jogador tem cockpit (retrovisores à parte); o fantasma é um vulto. */
export type Papel = "jogador" | "rival" | "fantasma"

/**
 * Lataria lisa (dono, 07/12: "sacrificar um pouco de desempenho para ser mais fiel"): o
 * chanfro em mais passos e a luz que escorre pelas curvas (normais suavizadas até `dobra`
 * rad entre faces; acima disso a quina fica viva, como a do capô e a da tampa).
 */
export const LISO = { chanfro: 5, dobra: 0.62 }

function extrudar(pontos: Perfil, L: number, largura: number, chanfro: number) {
  const s = new Shape()
  pontos.forEach(([x, y], i) => (i ? s.lineTo(x * L, y) : s.moveTo(x * L, y)))
  s.closePath()
  const g = new ExtrudeGeometry(s, { depth: largura - 2 * chanfro, bevelEnabled: true, bevelThickness: chanfro, bevelSize: chanfro, bevelSegments: LISO.chanfro, curveSegments: 4 })
  g.translate(0, 0, -(largura - 2 * chanfro) / 2) // centrada na largura (z)
  g.computeVertexNormals()
  return g
}

/**
 * Sombra do carro (estudo 05, passo 1): duas camadas numa malha só (uma chamada, como a
 * mancha de antes). Contato: escura e curta, do tamanho do carro. Projetada: mais fraca,
 * começa no pé do carro e estica para longe do sol. Tamanhos saem de `largura` e
 * `comprimento` do `CarroDef` (decisão C2). Cada camada é uma grade de 3 × 3 vértices, e
 * `orientarSombra` põe cada vértice na altura do chão a cada quadro: um plano preso ao
 * carro entrava até 0,5 m no asfalto no grampo inclinado da Serra, onde a faixa perto do
 * muro de dentro é quase três vezes mais íngreme que a linha central.
 * `y`: altura sobre o chão; a zebra fica a 0,015, a linha de corrida a 0,035 (e é
 * desenhada antes: render3d). `altura` é a de quem projeta (teto do cupê); `alcance`
 * limita a projetada no sol baixo (na Serra daria 1,15 × 2,9 ≈ 3,3 m). `forca`: alfa no
 * meio da mancha; a projetada tira só a parte do sol da luz (~31% na Serra, ~40% no dia).
 */
export const SOMBRA = {
  y: 0.045, altura: 1.15, alcance: 2.4,
  contato: { forca: 0.62, borda: 0.3, comprimento: 1.2, largura: 1.25 },
  projetada: { forca: 0.3, borda: 0.45, comprimento: 1.1, largura: 1.1 },
}
const GRADE = 3 // vértices por lado em cada camada
const POR_CAMADA = GRADE * GRADE

/**
 * Para onde a sombra do sol cai, no referencial do carro (x para a frente, z para a
 * direita do carro, como no Three), e quão longe vai o teto (m). `sol` é a posição da luz
 * do sol (`Ambiente.sol.pos`, Three: y para cima); `psi` é o rumo do carro (`rotation.y`).
 */
export function rumoDaSombra(sol: readonly [number, number, number], psi: number, altura = SOMBRA.altura, alcance = SOMBRA.alcance, em: { x: number; z: number } = { x: 0, z: 0 }): { x: number; z: number } {
  const hz = Math.hypot(sol[0], sol[2])
  if (hz < 1e-9) { em.x = 0; em.z = 0; return em } // sol a pino: só o contato
  const len = Math.min(alcance, (altura * hz) / Math.max(sol[1], 1e-6))
  const sx = -sol[0] / hz, sz = -sol[2] / hz // no chão, para longe do sol (mundo)
  const c = Math.cos(psi), s = Math.sin(psi)
  em.x = (sx * c - sz * s) * len; em.z = (sx * s + sz * c) * len
  return em
}

/**
 * Os quatro cantos (x, z, na ordem dos uv: trás-esq., frente-esq., frente-dir., trás-dir.)
 * de uma camada: o retângulo L × W com cada canto empurrado por `d` na proporção de
 * quanto ele está para o lado da sombra. O lado do sol fica no pé do carro; o lado oposto
 * vai até onde cai o teto. Com `d` zero é o retângulo (o contato).
 */
export function cantosDaSombra(L: number, W: number, d: { x: number; z: number }, em: [number, number][] = [[0, 0], [0, 0], [0, 0], [0, 0]]): [number, number][] {
  // sem listas novas (cada carro que vira refaz a sombra a cada quadro): as mesmas contas, no `em`
  const bx = BASE_X, bz = BASE_Z, p = PROJ
  for (let k = 0; k < 4; k++) p[k] = bx[k] * L / 2 * d.x + bz[k] * W / 2 * d.z
  const lo = Math.min(p[0], p[1], p[2], p[3]), hi = Math.max(p[0], p[1], p[2], p[3])
  for (let k = 0; k < 4; k++) {
    const x = bx[k] * L / 2, z = bz[k] * W / 2, t = hi - lo > 1e-9 ? (p[k] - lo) / (hi - lo) : 0
    em[k][0] = x + d.x * t; em[k][1] = z + d.z * t
  }
  return em
}
// os sinais dos cantos (trás-esq., frente-esq., frente-dir., trás-dir.) e a projeção de rascunho
const BASE_X = [-1, 1, 1, -1], BASE_Z = [-1, -1, 1, 1], PROJ = [0, 0, 0, 0]
// a sombra de rascunho de orientarSombra
const RUMO_SOMBRA = { x: 0, z: 0 }, CANTOS_SOMBRA: [number, number][] = [[0, 0], [0, 0], [0, 0], [0, 0]]

/** Retângulo de cantos redondos e borda macia, numa metade do canvas (`x0`: onde ela começa). */
function manchaNoCanvas(img: ImageData, x0: number, lado: number, forca: number, borda: number) {
  const nucleo = 1 - borda
  for (let py = 0; py < lado; py++) for (let px = 0; px < lado; px++) {
    const qx = Math.max(0, Math.abs(((px + 0.5) / lado) * 2 - 1) - nucleo), qy = Math.max(0, Math.abs(((py + 0.5) / lado) * 2 - 1) - nucleo)
    const t = Math.min(1, Math.hypot(qx, qy) / borda), a = forca * (1 - t * t * (3 - 2 * t))
    img.data[(py * img.width + x0 + px) * 4 + 3] = Math.round(a * 255) // preto: só o alfa muda
  }
}

/** Grade 3 × 3 dentro dos quatro cantos (planta: x, z no referencial do carro), a partir de `ini`. */
function gradeNaPlanta(planta: Float32Array, ini: number, c: [number, number][]) {
  for (let b = 0; b < GRADE; b++) for (let a = 0; a < GRADE; a++) {
    const u = a / (GRADE - 1), v = b / (GRADE - 1), k = (ini + b * GRADE + a) * 2
    for (let e = 0; e < 2; e++) planta[k + e] = (c[0][e] * (1 - u) + c[1][e] * u) * (1 - v) + (c[3][e] * (1 - u) + c[2][e] * u) * v
  }
}

function sombra(L: number, W: number): Mesh {
  const lado = 64, cv = document.createElement("canvas"); cv.width = lado * 2; cv.height = lado
  const ctx = cv.getContext("2d")!, img = ctx.createImageData(lado * 2, lado)
  const { contato: c, projetada: pr } = SOMBRA
  manchaNoCanvas(img, 0, lado, c.forca, c.borda)
  manchaNoCanvas(img, lado, lado, pr.forca, pr.borda)
  ctx.putImageData(img, 0, 0)
  // a projetada (metade direita do canvas) primeiro, o contato por cima
  const n = 2 * POR_CAMADA, uv = new Float32Array(n * 2), planta = new Float32Array(n * 2), idx: number[] = []
  for (const [camada, u0] of [[0, 0.5], [1, 0]]) {
    const ini = camada * POR_CAMADA
    for (let b = 0; b < GRADE; b++) for (let a = 0; a < GRADE; a++) {
      uv.set([u0 + (a / (GRADE - 1)) * 0.5, b / (GRADE - 1)], (ini + b * GRADE + a) * 2)
      if (a < GRADE - 1 && b < GRADE - 1) {
        const v00 = ini + b * GRADE + a, v10 = v00 + 1, v01 = v00 + GRADE, v11 = v01 + 1
        idx.push(v00, v11, v10, v00, v01, v11) // de frente para cima
      }
    }
  }
  gradeNaPlanta(planta, 0, cantosDaSombra(L * pr.comprimento, W * pr.largura, { x: 0, z: 0 })) // sem sol até orientarSombra
  gradeNaPlanta(planta, POR_CAMADA, cantosDaSombra(L * c.comprimento, W * c.largura, { x: 0, z: 0 }))
  const pos = new Float32Array(n * 3)
  for (let k = 0; k < n; k++) pos.set([planta[k * 2], SOMBRA.y, planta[k * 2 + 1]], k * 3)
  const geo = new BufferGeometry()
  const aPos = new Float32BufferAttribute(pos, 3); aPos.setUsage(DynamicDrawUsage)
  geo.setAttribute("position", aPos)
  geo.setAttribute("uv", new Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.boundingSphere = new Sphere(new Vector3(0, 0, 0), L / 2 + SOMBRA.alcance + 2) // a forma muda: esfera fixa que cabe tudo
  const m = new Mesh(geo, new MeshBasicMaterial({ map: new CanvasTexture(cv), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))
  m.userData.tamanho = [L * pr.comprimento, W * pr.largura]
  m.userData.planta = planta
  m.userData.rumo = Number.NaN
  return m
}

const _w = new Vector3(), _inv = new Matrix4()

/**
 * Sombra no lugar, depois de o carro ser posto (posição e rotação de `g`, filho direto da
 * cena). Estica a projetada para longe do sol quando o rumo muda e, se vier `chao` (põe no
 * chão um ponto do mundo Three: acerta `y` e pode puxar x, z, como no pé do muro), assenta
 * cada vértice `SOMBRA.y` acima dele; sem `chao` a sombra fica no plano do carro. Carro sem
 * sombra (fantasma): nada.
 */
export function orientarSombra(g: Group, sol: readonly [number, number, number], chao: ((v: Vector3) => void) | null = null) {
  const m = g.userData.sombra as Mesh | undefined
  if (!m) return
  const planta = m.userData.planta as Float32Array, psi = g.rotation.y
  const a = m.geometry.getAttribute("position") as Float32BufferAttribute
  const virou = !(Math.abs(psi - (m.userData.rumo as number)) < 0.004) // ~0,2° (NaN: nunca orientada)
  if (virou) {
    m.userData.rumo = psi
    const tam = m.userData.tamanho as [number, number]
    gradeNaPlanta(planta, 0, cantosDaSombra(tam[0], tam[1], rumoDaSombra(sol, psi, SOMBRA.altura, SOMBRA.alcance, RUMO_SOMBRA), CANTOS_SOMBRA))
  }
  if (!chao) {
    if (!virou) return
    for (let k = 0; k < POR_CAMADA; k++) a.setXYZ(k, planta[k * 2], SOMBRA.y, planta[k * 2 + 1])
  } else {
    g.updateMatrix()
    _inv.copy(g.matrix).invert()
    for (let k = 0; k < 2 * POR_CAMADA; k++) {
      _w.set(planta[k * 2], 0, planta[k * 2 + 1]).applyMatrix4(g.matrix)
      chao(_w)
      _w.y += SOMBRA.y
      _w.applyMatrix4(_inv)
      a.setXYZ(k, _w.x, _w.y, _w.z)
    }
  }
  a.needsUpdate = true
  // a poça do neon (neon3d.ts) vai na pegada da sombra de contato
  const neon = g.userData.neon as Mesh | undefined
  if (neon) assentarNeon(neon, m)
}

const juntar = (gs: BufferGeometry[]) => mergeGeometries(gs, false)!

/** O quanto a lataria vai para o lado em cima das rodas (o menor dos dois eixos). */
/** Alargador do widebody na malha: a folga sobre o pneu (m), a largura além do `alarga`, os lados do meio anel e quanto a roda sai (× `alarga`). */
const ALARGADOR = { folga: 0.07, largura: 0.07, lados: 3, sai: 0.6 }

/**
 * Caixa sem as faces que nunca aparecem (0 +x, 1 −x, 2 +y, 3 −y, 4 +z, 5 −z): a saia e o difusor
 * do kit cabem no orçamento de triângulos com os alargadores da malha.
 */
function caixaSem(x: number, y: number, z: number, tirar: readonly number[]): BoxGeometry {
  const g = new BoxGeometry(x, y, z), i = g.index!.array, fica: number[] = []
  g.groups.forEach((gr, k) => { if (!tirar.includes(k)) for (let n = gr.start; n < gr.start + gr.count; n++) fica.push(i[n]) })
  g.setIndex(fica); g.clearGroups()
  return g
}

function bordaDoParaLama(ml: Partial<Record<PecaMalha, BufferGeometry>>, a: number, b: number, R: number) {
  let menor = Infinity
  for (const xc of [a, -b]) {
    let z = 0
    for (const n of ["tinta", "preto", "moldura", "metal"] as const) {
      const g = ml[n]
      if (!g) continue
      const v = g.getAttribute("position")
      for (let k = 0; k < v.count; k++) {
        const y = v.getY(k)
        if (Math.abs(v.getX(k) - xc) < R * 1.2 && y > R * 1.1 && y < R * 2.3) z = Math.max(z, Math.abs(v.getZ(k)))
      }
    }
    if (z > 0) menor = Math.min(menor, z)
  }
  return menor
}

/** A maior altura da superfície (dos triângulos, sem índice) acima do ponto (x, z). */
function alturaEm(gs: BufferGeometry[], x: number, z: number) {
  return cortesEm(gs, x, z)?.[1] ?? 0
}

/** A menor e a maior altura da superfície na vertical do ponto (x, z); null: nada passa ali. */
function cortesEm(gs: BufferGeometry[], x: number, z: number): [number, number] | null {
  let lo = Infinity, hi = -Infinity
  for (const g of gs) {
    const v = g.getAttribute("position").array
    for (let t = 0; t < v.length; t += 9) {
      const ax = v[t], az = v[t + 2], bx = v[t + 3], bz = v[t + 5], cx = v[t + 6], cz = v[t + 8]
      const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz)
      if (Math.abs(d) < 1e-12) continue
      const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, l3 = 1 - l1 - l2
      if (l1 >= 0 && l2 >= 0 && l3 >= 0) { const y = l1 * v[t + 1] + l2 * v[t + 4] + l3 * v[t + 7]; lo = Math.min(lo, y); hi = Math.max(hi, y) }
    }
  }
  return hi === -Infinity ? null : [lo, hi]
}

/**
 * O raio deitado: onde a superfície corta a reta que passa em (u, v), com u e v dois dos eixos
 * (0 = x, 1 = y, 2 = z) e o terceiro, `w`, ao longo dela. Devolve o menor e o maior w.
 */
function cortesDeitado(gs: BufferGeometry[], iu: number, iv: number, iw: number, u: number, w0: number): [number, number] | null {
  let lo = Infinity, hi = -Infinity
  for (const g of gs) {
    const v = g.getAttribute("position").array
    for (let t = 0; t < v.length; t += 9) {
      const au = v[t + iu], av = v[t + iv], bu = v[t + 3 + iu], bv = v[t + 3 + iv], cu = v[t + 6 + iu], cv = v[t + 6 + iv]
      const d = (bv - cv) * (au - cu) + (cu - bu) * (av - cv)
      if (Math.abs(d) < 1e-12) continue
      const l1 = ((bv - cv) * (u - cu) + (cu - bu) * (w0 - cv)) / d, l2 = ((cv - av) * (u - cu) + (au - cu) * (w0 - cv)) / d, l3 = 1 - l1 - l2
      if (l1 >= 0 && l2 >= 0 && l3 >= 0) { const w = l1 * v[t + iw] + l2 * v[t + 3 + iw] + l3 * v[t + 6 + iw]; lo = Math.min(lo, w); hi = Math.max(hi, w) }
    }
  }
  return hi === -Infinity ? null : [lo, hi]
}

/**
 * Onde as peças de enfeite assentam num carro de malha (dono 16/12: nos carros novos o capô, o
 * lábio e as faixas saíam no lugar da carroceria desenhada, que a malha não tem, e ficavam
 * soltos no ar ou enterrados). Tudo pela lataria do próprio modelo, em metros do chassi.
 */
export function superficieDaMalha(ml: Partial<Record<PecaMalha, BufferGeometry>>, frente: number, tras: number) {
  const lata = [ml.tinta, ml.preto, ml.moldura].filter((g): g is BufferGeometry => !!g), vidro = ml.vidro ? [ml.vidro] : []
  const topo = (x: number, z: number) => cortesEm(lata, x, z)?.[1] ?? null
  /** a lataria sem vidro por cima (as faixas e o capô não passam pelo vidro) */
  const naLata = (x: number, z: number) => {
    const t = topo(x, z)
    if (t === null) return null
    const v = vidro.length ? cortesEm(vidro, x, z)?.[1] ?? -Infinity : -Infinity
    return v > t - 0.005 ? null : t
  }
  /** a altura e a inclinação (rad, + sobe para a frente) da lataria em (x, z) */
  const assento = (x: number, z = 0) => {
    const y = topo(x, z) ?? 0.8, a = topo(x + 0.05, z) ?? y, b = topo(x - 0.05, z) ?? y
    return { y, inclina: Math.atan2(a - b, 0.1) }
  }
  /** o fundo da lataria em (x, z): onde vão o lábio, as saias e o difusor */
  const fundo = (x: number, z: number) => cortesEm(lata, x, z)?.[0] ?? null
  /** meia largura da lataria entre x0 e x1, só abaixo de `yMax` (sem os retrovisores) */
  const meia = (x0: number, x1: number, yMax = 0.75) => {
    let m = 0
    for (const g of lata) {
      const p = g.getAttribute("position")
      for (let k = 0; k < p.count; k++) {
        const x = p.getX(k)
        if (x >= Math.min(x0, x1) && x <= Math.max(x0, x1) && p.getY(k) < yMax) m = Math.max(m, Math.abs(p.getZ(k)))
      }
    }
    return m
  }
  // o capô: do nariz até a base do para-brisa (o vidro mais à frente, perto do meio)
  let base = tras
  const pv = ml.vidro?.getAttribute("position")
  if (pv) for (let k = 0; k < pv.count; k++) if (Math.abs(pv.getZ(k)) < 0.3 && pv.getX(k) > base) base = pv.getX(k)
  if (base <= tras) base = frente - (frente - tras) * 0.35
  const capo: [number, number] = [frente - 0.1, base - 0.06]
  /** uma fita colada na lataria, de x0 a x1 e de z0 a z1 (as faixas e o adesivo do capô) */
  const fita = (x0: number, x1: number, z0: number, z1: number, acima = 0.012) => {
    const n = Math.max(8, Math.ceil(Math.abs(x1 - x0) / 0.06)), pos: number[] = []
    let antes: [number, number, number] | null = null
    for (let k = 0; k <= n; k++) {
      const x = x0 + (k / n) * (x1 - x0), ya = naLata(x, z0), yb = naLata(x, z1)
      const agora: [number, number, number] | null = ya === null || yb === null ? null : [x, ya + acima, yb + acima]
      if (antes && agora && Math.abs(agora[1] - antes[1]) < 0.8 * Math.abs(agora[0] - antes[0]) + 0.02) {
        const [xa, ya0, ya1] = antes, [xb, yb0, yb1] = agora
        const q = [[xa, ya0, z0], [xb, yb0, z0], [xb, yb1, z1], [xa, ya0, z0], [xb, yb1, z1], [xa, ya1, z1]]
        if ((xb - xa) * (z1 - z0) > 0) { [q[1], q[2]] = [q[2], q[1]]; [q[4], q[5]] = [q[5], q[4]] }
        for (const p of q) pos.push(...p)
      }
      antes = agora
    }
    const g = new BufferGeometry()
    g.setAttribute("position", new Float32BufferAttribute(pos, 3))
    g.setAttribute("uv", new Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2))
    g.computeVertexNormals()
    return g
  }
  /** a ponta da frente na altura do para-choque de baixo (até `yMax`): no bico arredondado ela fica para trás */
  const bico = (yMax: number) => {
    let x = -Infinity
    for (const g of lata) {
      const p = g.getAttribute("position")
      for (let k = 0; k < p.count; k++) if (p.getY(k) < yMax && Math.abs(p.getZ(k)) < 0.5) x = Math.max(x, p.getX(k))
    }
    return x === -Infinity ? frente : x
  }
  /** a frente da lataria na altura y e no lado z (o raio ao longo de x), ou null */
  const frenteEm = (y: number, z: number) => cortesDeitado(lata, 1, 2, 0, y, z)?.[1] ?? null
  /** o lado da lataria em x, na altura y (o raio ao longo de z), ou null */
  const ladoEm = (x: number, y: number) => { const c = cortesDeitado(lata, 0, 1, 2, x, y); return c ? Math.max(Math.abs(c[0]), Math.abs(c[1])) : null }
  /** a traseira da lataria na altura y e no lado z (onde vai a placa de trás), ou null */
  const trasEm = (y: number, z: number) => cortesDeitado(lata, 1, 2, 0, y, z)?.[0] ?? null
  return { topo, assento, fundo, meia, capo, fita, bico, frenteEm, ladoEm, trasEm }
}

/**
 * O lábio (splitter) de um carro de malha: uma lâmina de 3 cm colada no pé do para-choque, com a
 * frente acompanhando o desenho dele `sai` m à frente (dono, 16/12: a lâmina reta, da largura do
 * carro, passava das quinas arredondadas e ficava solta). De trás vai até 35 cm para dentro.
 */
function laminaNaMalha(sup: ReturnType<typeof superficieDaMalha>, yFundo: number, frente: number, sai: number): BufferGeometry | null {
  const y = yFundo + 0.06, pts: [number, number][] = []
  for (let z = -1.2; z <= 1.2001; z += 0.1) { // de 10 em 10 cm: o contorno basta, e o teto de 5 mil triângulos aperta
    const x = sup.frenteEm(y, z)
    if (x !== null && x > frente - 0.3) pts.push([x + sai, z])
  }
  if (pts.length < 4) return null
  const tras = frente - 0.35, sh = new Shape()
  sh.moveTo(tras, pts[0][1])
  for (const [x, z] of pts) sh.lineTo(x, z)
  sh.lineTo(tras, pts[pts.length - 1][1])
  sh.closePath()
  const g = semFundo(new ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false }))
  g.rotateX(Math.PI / 2) // a forma deita: o z dela vira o lado, e a espessura desce
  g.translate(0, yFundo + 0.005, 0)
  return g
}

/**
 * A extrusão sem a tampa do fim (a de z = depth, que deitada fica embaixo, a 5 cm do chão: a
 * câmera nunca a vê). A ExtrudeGeometry põe as duas tampas no grupo 0, a de z = 0 primeiro.
 * Estudo 19: metade dos triângulos da lâmina, para o lábio e o splitter caberem juntos.
 */
function semFundo(g: ExtrudeGeometry): BufferGeometry {
  const [tampas, lados] = g.groups
  if (!tampas || !lados || g.index) return g
  const fica = (a: { array: ArrayLike<number>; itemSize: number }) => {
    const n = a.itemSize, de = Array.from(a.array)
    return new Float32BufferAttribute([...de.slice(0, (tampas.count / 2) * n), ...de.slice(lados.start * n, (lados.start + lados.count) * n)], n)
  }
  const r = new BufferGeometry()
  for (const nome of Object.keys(g.attributes)) r.setAttribute(nome, fica(g.getAttribute(nome) as never))
  g.dispose()
  return r
}

/**
 * Onde a malha começa e acaba, a altura da tampa traseira (para o lábio e os suportes) e a da
 * asa. A tampa sai da superfície em volta do meio, no fim do carro, com o vidro (o hatch da
 * FAÍSCA) e as peças pretas: pelos vértices só, nos modelos de triângulos grandes (TROPEIRO,
 * ONI, FAÍSCA) não achava nada e a asa ia parar no chão (dono 14/12: "traseira bugada"). Com
 * barbatana (o meio bem acima dos lados, no ESTRELA), a asa vai no alto dela, como no protótipo.
 */
function pontasDaMalha(ml: Partial<Record<PecaMalha, BufferGeometry>>) {
  const p = ml.tinta!.getAttribute("position")
  let frente = -Infinity, tras = Infinity
  for (let k = 0; k < p.count; k++) { frente = Math.max(frente, p.getX(k)); tras = Math.min(tras, p.getX(k)) }
  // pelos vértices da tinta (como antes)
  let vertices = 0
  for (let k = 0; k < p.count; k++) if (Math.abs(p.getX(k) - tras - 0.25) < 0.1 && Math.abs(p.getZ(k)) < 0.4 && Math.abs(p.getZ(k)) > 0.06) vertices = Math.max(vertices, p.getY(k))
  const casca = [ml.tinta, ml.preto, ml.lanterna, ml.vidro].filter((g): g is BufferGeometry => !!g)
  let lados = 0, meio = 0
  for (const dx of [0.05, 0.15, 0.25, 0.35]) {
    for (const z of [-0.3, -0.15, 0.15, 0.3]) lados = Math.max(lados, alturaEm(casca, tras + dx, z))
    if (dx > 0.1) meio = Math.max(meio, alturaEm([ml.tinta!], tras + dx, 0))
  }
  if (meio - lados > 0.3) return { frente, tras, yTampa: lados, yAsa: meio }
  const yTampa = Math.max(vertices, lados)
  return { frente, tras, yTampa, yAsa: yTampa + 0.3 }
}

/**
 * A feição de um carro de malha (malha.ts): as peças do modelo no lugar dos faróis, boca e
 * lanternas desenhados, com as pontas do escapamento achadas nas peças de metal. Sem metal (o
 * modelo não tem escapamento, como o Eclipse do HAYATE), sai um cano só, na traseira (`tras`).
 */
function feicaoDaMalha(ml: Partial<Record<PecaMalha, BufferGeometry>>, tras: number, corFarol: number = COR_DA_PECA.farol!, semCanos = false) {
  const cor = (n: PecaMalha, c = COR_DA_PECA[n]!) => { const g = ml[n]; if (g) pintarVertices(g, c); return g && !(semCanos && n === "metal") ? [g] : [] }
  const metal = ml.metal?.getAttribute("position")
  // os canos: o fim de cada lado do metal (ele fica só na traseira, embaixo)
  let trasEscape = tras + 0.05, yEscape = 0.25
  const lados = new Map<number, number[]>(metal ? [] : [[-1, [-0.35]]])
  if (metal) {
    trasEscape = Infinity
    for (let k = 0; k < metal.count; k++) {
      trasEscape = Math.min(trasEscape, metal.getX(k)); yEscape += metal.getY(k) / metal.count
      const s = Math.sign(metal.getZ(k)); lados.set(s, [...(lados.get(s) ?? []), metal.getZ(k)])
    }
    yEscape -= 0.25
  }
  const escapes = [...lados.values()].map((zs) => zs.reduce((a, b) => a + b, 0) / zs.length)
  return {
    tinta: [] as BufferGeometry[], detalhe: [] as BufferGeometry[],
    fosco: [...cor("preto"), ...cor("metal"), ...cor("moldura")],
    farois: [...cor("farol", corFarol), ...cor("seta")],
    lanternas: cor("lanterna", CORES.lanterna),
    escapes, trasEscape, yEscape,
  }
}

/**
 * Monta o carro pela receita. A carroceria fica num grupo próprio (`chassi`), que inclina
 * sobre as rodas; cada roda tem um pivô que esterça e, dentro, a roda que gira (objetos
 * sem desenho: a malha instanciada das rodas copia a pose deles em `posarRodas`).
 * `userData`: rodas, pivos, chassi, carroceria, chamas (escapamento), pintura (materiais da
 * cor), raioRoda, e o que `acenderFreio` usa.
 */
/**
 * O farol da esquerda (z > 0) no espaço do carro (`userData.farol`): o meio da lente, na frente dela (a direita é o
 * espelho, z negativo). Dono, 26/12: "parece que é um ponto de luz forte fixo e não um farol": o
 * brilho ficava num lugar de média (a meia altura, a 35 cm do lado), fora da lente de muitos carros.
 * null sem farol.
 */
export interface LenteDoFarol { x: number; y: number; z: number; alto: number; largo: number }
function lenteDosFarois(geos: readonly BufferGeometry[]): LenteDoFarol | null {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity
  for (const g of geos) {
    const p = g.getAttribute("position")
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i)
      if (z < 0.05) continue
      const x = p.getX(i), y = p.getY(i)
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z)
    }
  }
  if (!Number.isFinite(x0)) return null
  return { x: x1 + 0.01, y: (y0 + y1) / 2, z: (z0 + z1) / 2, alto: y1 - y0, largo: z1 - z0 }
}

/**
 * A lanterna da esquerda (z > 0) no espaço do carro (`userData.lanterna`): atrás dela, na altura e
 * no lado dela. Dono, 28/12 ("olha essa luz"): na chuva o halo da freada ficava num lugar de média
 * (a 0,7 m de altura e no lado do farol), solto no ar ao lado do CARCARÁ. Só a ponta de fora conta
 * (`PONTA_DA_LANTERNA` m da quina para dentro): a faixa de lado a lado puxava o halo para o meio.
 */
export const PONTA_DA_LANTERNA = 0.4
function lanternaDe(geos: readonly BufferGeometry[]): LenteDoFarol | null {
  let zMax = -Infinity
  for (const g of geos) { const p = g.getAttribute("position"); for (let i = 0; i < p.count; i++) zMax = Math.max(zMax, p.getZ(i)) }
  if (zMax < 0.05) return null
  let x0 = Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity
  for (const g of geos) {
    const p = g.getAttribute("position")
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i)
      if (z < Math.max(0.05, zMax - PONTA_DA_LANTERNA)) continue
      const y = p.getY(i)
      x0 = Math.min(x0, p.getX(i)); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z)
    }
  }
  return { x: x0 - 0.01, y: (y0 + y1) / 2, z: (z0 + zMax) / 2, alto: y1 - y0, largo: zMax - z0 }
}

export function montarCarro(def: CarroDef, visual: VisualCarro = VISUAL_PADRAO, papel: Papel = "jogador"): Group {
  const fantasma = papel === "fantasma"
  visual = normalizarVisual(visual)
  const forma = formaDe(visual), cor = coresDe(visual), e19 = estetica19(visual)
  const g = new Group()
  const chassi = new Group(); g.add(chassi)
  const W = def.largura
  const fant = () => new MeshBasicMaterial({ color: CORES.fantasma, transparent: true, opacity: 0.3, depthWrite: false })
  const tinta = fantasma ? fant() : new MeshPhongMaterial()
  const detalhe = fantasma ? tinta : new MeshPhongMaterial({ shininess: 60 })
  // o avesso escuro antes de tingir: ele troca o `onBeforeCompile`, e o Fresnel encadeia por cima
  if (!fantasma && forma.malha) fecharPorDentro(tinta)
  if (!fantasma) tingir(tinta as MeshPhongMaterial, detalhe as MeshPhongMaterial, visual)
  // o tom do vidro (VIDROS): o de fábrica é o de sempre
  const tomVidro = VIDROS[visual.vidro] ?? VIDROS[0]
  const vidro = fantasma ? tinta : vidroComReflexo(new MeshPhongMaterial({ color: tomVidro.cor, shininess: 120, specular: visual.vidro ? tomVidro.reflexo : 0xaaaaaa }))

  // centrado no centro de massa: o perfil vai de -L/2 a L/2, um pouco para trás (motor
  // na frente, cabine recuada). A carroceria é mais estreita que as rodas: os
  // para-lamas saltam por cima delas, e é isso que dá forma ao carro visto de trás.
  const { L, desloca } = corpoDoCarro(forma, def), CH = forma.chanfro
  const Wc = W * forma.larguraCorpo
  // malha pronta (malha.ts): a forma de verdade, sem o afinamento; as pontas vêm dela
  const ml = forma.malha ? pecasDaMalha(forma.malha, def.a, def.b, W) : null
  const pm = ml ? pontasDaMalha(ml) : null
  const frente = pm ? pm.frente : desloca + L / 2 + CH, tras = pm ? pm.tras : desloca - L / 2 - CH
  const sup = ml ? superficieDaMalha(ml, frente, tras) : null
  const R = forma.roda.raio, larguraPneu = forma.roda.largura
  // na malha, a roda vai rente ao para-lama do modelo (dono 14/12: a borda passava por cima do
  // pneu enfiado lá dentro): a face de fora 3 cm para dentro da borda, sem passar de onde o
  // modelo tinha a roda (o centro dela fica em W / 2)
  // widebody (KITS): no desenhado o para-lama cresce em raio e em largura, para fora (as rodas não
  // mudam). Na malha o para-lama do modelo não abre: vão alargadores por cima (abaixo) e a roda
  // sai `alarga` × 0,6 para encher o para-lama novo (dono, 23/12: "kit estética vdd")
  // (estudo 19: o bodykit com as peças trocadas uma a uma, kitDe)
  const kit = fantasma ? kitDe(VISUAL_PADRAO) : kitDe(visual), al = kit.alarga
  const bordaMalha = ml ? bordaDoParaLama(ml, def.a, def.b, R) : 0
  const zRoda = (ml ? Math.max(W / 2 - larguraPneu / 2, Math.min(W / 2, bordaMalha - 0.03 - larguraPneu / 2)) : W / 2 - larguraPneu / 2) + (ml ? al * ALARGADOR.sai : 0)

  // carroceria e para-lamas (meio cilindro na cor do carro sobre cada roda)
  // a feição (feicao.ts): o afinamento vale para tudo o que é da lataria; os para-lamas ficam
  // sobre as rodas, que não mudam
  const molda = ml ? <T extends BufferGeometry>(x: T) => x : moldador(forma, L, desloca, Wc)
  // por seções (carroceria.ts), o para-lama e o arco já são da lataria; senão, o perfil
  // extrudado com um meio cilindro sobre cada roda
  const rArco = R + forma.paraLama.folga + al * 0.5, arcos = [def.a, -def.b].map((x) => ({ x, y: R + 0.02, r: rArco }))
  // (a por seções passa pelo moldador ainda com índice: um terço dos vértices)
  const corpo = ml ? ml.tinta! : forma.secoes
    ? peca(molda(carroceriaPorSecoes(forma, forma.secoes, L, desloca, Wc, arcos, al)), [0, 0, 0])
    : molda(peca(extrudar(forma.perfilCorpo, L, Wc, CH), [desloca, 0, 0]))
  const pTinta = [corpo], pArcos: BufferGeometry[] = []
  const arco = new CylinderGeometry(R + forma.paraLama.folga + al * 0.5, R + forma.paraLama.folga + al * 0.5, larguraPneu + 0.08 + al, 16, 1, true, Math.PI / 2, Math.PI) // metade de cima, aberto dos lados
  arco.rotateX(Math.PI / 2)
  if (!forma.secoes && !ml) for (const x of [def.a, -def.b]) for (const z of [-zRoda, zRoda]) pArcos.push(peca(arco, [x, R + 0.02, z + Math.sign(z) * al * 0.5], { sx: forma.paraLama.estica }))
  const cabine = molda(peca(extrudar(forma.perfilCabine, L, Wc * forma.larguraCabine, forma.chanfroCabine), [desloca, 0, 0]), true)
  if (fantasma) {
    chassi.add(new Mesh(juntar(ml ? [corpo, ml.vidro!] : [...pTinta, ...pArcos, cabine]), tinta))
  } else {
    // a cabine é pintada e leva os vidros por cima (a bolha do protótipo continua toda de vidro)
    // na malha (dono 14/12): no BRASA o vidro "não parece ter vidros de vdd" (sumia no carbono) e,
    // claro demais, cada triângulo grande ficava de um tom, como se desse para ver por dentro.
    // Escuro com reflexo azulado e as normais suavizadas; dos dois lados, como a lataria.
    // Desde 21/12 dá para ver quem dirige (piloto3d.ts), com o tanto que o tom do vidro deixa
    let geoVidro: BufferGeometry
    if (ml) chassi.add(new Mesh(geoVidro = toCreasedNormals(ml.vidro!, 0.7), vidroComReflexo(new MeshPhongMaterial({ color: visual.vidro ? tomVidro.cor : 0x141c24, shininess: 50, specular: tomVidro.reflexo, side: DoubleSide, transparent: true, opacity: tomVidro.tapa, forceSinglePass: true }))))
    else if (forma.estilo.cabineVidro) chassi.add(new Mesh(geoVidro = cabine, vidro))
    else { pTinta.push(cabine); chassi.add(new Mesh(geoVidro = juntar(vidros(forma, L, desloca, Wc).map((v) => molda(v, true))), vidro)) }
    // a lataria (pTinta) entra depois: o kit e o capô põem peças nela; o que vai em `pMolde` ainda
    // passa pelo afinamento
    const pMolde: BufferGeometry[] = []
    const pDetalhe: BufferGeometry[] = [], pFosco: BufferGeometry[] = [], pLuz: BufferGeometry[] = [], pRetro: BufferGeometry[] = []
    // a asa de trás numa peça só dela: no box a equipe tira a velha e põe a nova (equipe3d.ts)
    const pAsa: BufferGeometry[] = [], pAsaFosco: BufferGeometry[] = []
    // adesivos de cima: as faixas de corrida de ponta a ponta, ou a faixa no capô. Até 06/12 a
    // faixa do capô ficava sempre lá, mas enterrada na lataria (a altura não contava o
    // chanfro) e ninguém a via; agora ela segue o capô e é um adesivo à escolha
    const f = forma.faixa, adesivo = visual.equipe >= 0 ? "nenhum" : (ADESIVOS[visual.adesivo]?.id ?? "nenhum"), [capo0, capo1] = capoDe(forma)
    // na malha, as fitas e as peças do capô vão pela lataria do modelo (superficieDaMalha), em metros
    const larguraCapo = sup ? 2 * sup.meia(sup.capo[1] - 0.1, sup.capo[1] + 0.05, 1.2) : Wc
    const faixa = (x0: number, x1: number, z0: number, z1: number, acima?: number) =>
      sup ? sup.fita(desloca + x0 * L, desloca + x1 * L, z0, z1, acima) : fita(forma, L, desloca, x0, x1, z0, z1, acima)
    const [c0, c1] = sup ? sup.capo.map((x) => (x - desloca) / L) : [capo0, capo1]
    // na malha (estudo 19), as fitas vão na tinta (envelope.ts `uFitas`): |z| de dentro e de fora, x de trás e da frente
    let fitas: [number, number, number, number] | null = null, carbono: [number, number, number] | null = null
    if (adesivo === "faixas") { if (sup) fitas = [0.04, 0.19, tras - 0.03, frente + 0.03]; else pDetalhe.push(...faixasDeCorrida(forma, L, desloca)) }
    else if (adesivo === "capo") { if (sup) fitas = [-1, (f?.largura ?? 0.3) / 2, Math.min(...sup.capo), Math.max(...sup.capo)]; else pDetalhe.push(faixa(c0, c1, -(f?.largura ?? 0.3) / 2, (f?.largura ?? 0.3) / 2)) }
    // capô (CAPOS): peças assentadas no meio do capô
    const capo = CAPOS[visual.capo]?.id ?? "liso", xc = (c0 + c1) / 2
    const assentar = (xn: number, z = 0) => sup ? sup.assento(desloca + xn * L, z) : assento(forma, L, xn)
    const noCapo = (xn: number, h: number, z = 0): [number, number, number] => { const s = assentar(xn, z); return [desloca + xn * L - h * Math.sin(s.inclina), s.y + h * Math.cos(s.inclina), z] }
    const rz = assentar(xc).inclina
    if (capo === "tomada") {
      pMolde.push(peca(soFaces(0.46, 0.1, 0.46, [0, 1, 2, 4, 5]), noCapo(xc - 0.02, 0.02), { rz }))
      pFosco.push(peca(soFaces(0.03, 0.06, 0.38, [0]), noCapo(xc - 0.02 + 0.235 / L, 0.05), { rz, cor: CORES.plastico }))
    } else if (capo === "respiros") {
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
        const xn = xc + (k - 1) * 0.035, z = s * larguraCapo * 0.24
        // (as lâminas de 14 mm só com o topo e a borda da frente: o orçamento do estudo 19)
        pFosco.push(peca(soFaces(0.08, 0.014, 0.24, [0, 2]), noCapo(xn, 0.006, z), { rz: assentar(xn, z).inclina, cor: CORES.plastico }))
      }
    } else if (capo === "carbono") {
      // na malha (estudo 19), o carbono vai na tinta (envelope.ts `uCarbono`): a fita custava até 130 triângulos
      if (sup) carbono = [larguraCapo * 0.37, Math.min(...sup.capo), Math.max(...sup.capo)]
      else { const g = faixa(c0, c1, -larguraCapo * 0.37, larguraCapo * 0.37, 0.006); pintarVertices(g, CORES.carbono); pFosco.push(g) }
    } else if (capo === "ressalto") {
      // estudo 19: o ressalto no fim do capô, com a boca virada para o para-brisa (o "cowl" dos muscle cars)
      const xr = c1 + 0.2 / L
      pMolde.push(peca(soFaces(0.62, 0.07, Math.min(0.56, larguraCapo * 0.4), [0, 1, 2, 4, 5]), noCapo(xr, 0.012), { rz: assentar(xr).inclina }))
      pFosco.push(peca(soFaces(0.02, 0.05, Math.min(0.48, larguraCapo * 0.34), [1]), noCapo(xr - 0.31 / L, 0.03), { rz: assentar(xr).inclina, cor: CORES.plastico }))
    } else if (capo === "dupla") {
      for (const s of [-1, 1]) {
        const z = s * larguraCapo * 0.2
        pMolde.push(peca(soFaces(0.34, 0.08, 0.22, [0, 1, 2, 4, 5]), noCapo(xc, 0.015, z), { rz: assentar(xc, z).inclina }))
        pFosco.push(peca(soFaces(0.02, 0.05, 0.18, [0]), noCapo(xc + 0.17 / L, 0.035, z), { rz: assentar(xc, z).inclina, cor: CORES.plastico }))
      }
    }
    // asa na altura e no tamanho do aerofólio escolhido (ASAS), do tipo da inspiração
    // (`estilo.asa`): sobre dois suportes, o pato colado na tampa (com a asa alta vira
    // suporte), o arco que desce até a tampa, ou dupla com as placas nas pontas. "Sem asa"
    // deixa um lábio na tampa traseira, na cor do detalhe
    // (estudo 19: os aerofólios novos trazem o tipo deles, tipoDaAsa)
    const a = forma.asa, va = ASAS[visual.asa] ?? ASAS[0], tipo = tipoDaAsa(va, forma.estilo.asa)
    if (a && va.corda > 0) {
      // na malha, a asa sai da tampa do próprio modelo (a altura da forma era da lataria por seções)
      // (com barbatana, o ESTRELA, a asa vai no alto dela e os suportes descem até a tampa)
      const base = pm ? pm.yAsa - pm.yTampa : 0.3
      const y = (pm ? pm.yAsa : a.y) + va.dy, alto = base * va.suporte + Math.max(0, va.dy) * 0.6
      const corda = a.corda * va.corda, env = W * a.envergadura * va.envergadura, xa = tras + a.x + (pm ? 0.08 : 0)
      if (tipo === "pato") {
        // a tampa que sobe numa cunha, na cor do carro (o rabo de pato dos anos 70 e do drift)
        const yT = pm ? pm.yTampa - 0.03 : (cortesY(forma.perfilCorpo, -0.47)?.[1] ?? 0.85) + CH
        pMolde.push(pato(tras, yT, (sup ? 2 * sup.meia(tras + 0.05, tras + 0.4, 1.3) : Wc) * 0.86, va.corda))
      } else if (tipo === "pescoco") {
        const p = pescoco(xa, y, corda, env, alto, W * a.suporteZ)
        pAsa.push(...p.asa); pAsaFosco.push(...p.fosco)
      } else if (tipo === "labio" && va.id !== "alta") {
        const yT = pm ? pm.yTampa - 0.03 : (cortesY(forma.perfilCorpo, -0.47)?.[1] ?? 0.85) + CH
        // na malha o lábio é menor e assenta na tampa (o modelo já tem o rabo levantado)
        if (pm) pMolde.push(peca(new BoxGeometry(0.12 + 0.12 * va.corda, 0.04, Wc * 0.8), [tras + 0.25, yT + 0.03, 0], { rz: 0.2 }))
        else pMolde.push(peca(new BoxGeometry(0.22 + 0.2 * va.corda, 0.05, Wc * 0.92), [tras + 0.2, yT + 0.03, 0], { rz: 0.3 }))
      } else if (tipo === "arco") {
        pAsa.push(peca(new BoxGeometry(corda, 0.05, env * 0.8), [xa, y, 0]))
        const meia = env * 0.4, perna = new BoxGeometry(corda * 0.85, alto + 0.06, 0.05)
        for (const s of [-1, 1]) pAsa.push(peca(perna, [xa, y - alto / 2, s * (meia + 0.02)], { rx: -s * 0.18 }))
      } else {
        // (as pontas do plano somem atrás das placas na dupla; os suportes sem o topo e o pé, enterrados)
        pAsa.push(peca(tipo === "dupla" ? soFaces(corda, 0.05, env, [0, 1, 2, 3]) : new BoxGeometry(corda, 0.05, env), [xa, y, 0]))
        const suporte = soFaces(0.12, alto, 0.04, [0, 1, 4, 5])
        for (const z of [-W * a.suporteZ, W * a.suporteZ]) pAsaFosco.push(peca(suporte, [xa + 0.03, y - alto / 2 - 0.01, z], { cor: CORES.plastico }))
        if (tipo === "dupla") {
          pAsa.push(peca(soFaces(corda * 0.55, 0.04, env, [0, 1, 2, 3]), [xa - corda * 0.22, y + 0.1, 0], { rz: 0.2 }))
          for (const s of [-1, 1]) pAsa.push(peca(soFaces(corda * 1.25, 0.24, 0.025, [0, 1, 4, 5]), [xa - 0.02, y + 0.04, s * env / 2]))
        }
      }
    } else if (a) pDetalhe.push(peca(new BoxGeometry(0.16, 0.05, Wc * 0.9), [tras + 0.12, 0.88, 0], { rz: 0.25 }))
    // caixa de roda: o fundo escuro atrás de cada pneu, na lateral (07/12: sem ela o lado era
    // uma placa só e o carro parecia um bloco). Meio disco por cima do eixo e o vão até a saia
    const rCaixa = R + forma.paraLama.folga + al * 0.5
    if (!ml) for (const x of [def.a, -def.b]) {
      const baixo = Math.max(0.05, (cortesY(forma.perfilCorpo, (x - desloca) / L)?.[0] ?? 0.3) - CH - 0.01), alto = R + 0.02 - baixo
      const fundo = juntar([
        peca(new CircleGeometry(rCaixa, 20, 0, Math.PI), [0, 0, 0], { sx: forma.paraLama.estica }),
        peca(new PlaneGeometry(2 * rCaixa * forma.paraLama.estica, Math.max(0.01, alto)), [0, -alto / 2, 0]),
      ])
      for (const sz of [-1, 1]) {
        const g = fundo.clone()
        if (sz < 0) g.rotateY(Math.PI)
        pFosco.push(peca(g, [x, R + 0.02, sz * (Wc / 2 + 0.006)], { cor: CORES.plastico }))
      }
    }
    // saia e difusor em plástico escuro
    if (forma.saia && !ml) pFosco.push(peca(new BoxGeometry(L * 0.96, 0.12, Wc + 0.12), [desloca, 0.3, 0], { cor: CORES.plastico }))
    if (forma.difusor && !ml) pFosco.push(peca(new BoxGeometry(0.3, 0.16, Wc * 0.9), [tras + 0.1, 0.34, 0], { cor: CORES.plastico }))
    // bodykit (KITS): lábio, saias, difusor com aletas e canards, em plástico escuro
    // na malha: o fundo e a largura da lataria do modelo em cada ponta (o perfil da forma não vale)
    const chao = (xn: number) => (cortesY(forma.perfilCorpo, xn)?.[0] ?? 0.3) - CH
    const fundoMalha = (x: number, z: number, fora: number) => {
      // o mais baixo entre alguns pontos perto de x (a malha pode ter furos no fundo)
      let y = Infinity
      for (const dx of [-0.06, 0, 0.06]) for (const dz of [-0.1, 0, 0.1]) { const v = sup!.fundo(x + dx, z + dz); if (v !== null) y = Math.min(y, v) }
      return y === Infinity ? fora : y
    }
    const meiaFrente = sup ? sup.meia(frente - 0.35, frente - 0.02) : Wc / 2, meiaTras = sup ? sup.meia(tras + 0.02, tras + 0.35) : Wc / 2
    if (kit.labio > 0) {
      // o lábio por baixo do para-choque, saindo um pouco à frente dele
      const lamina = sup ? laminaNaMalha(sup, fundoMalha(frente - 0.12, 0, 0.25), frente, kit.labio * 0.35) : null
      if (lamina) pFosco.push(peca(lamina, [0, 0, 0], { cor: CORES.plastico }))
      else {
        const comp = 0.2 + kit.labio, xl = frente - 0.12 + kit.labio / 2
        pFosco.push(peca(new BoxGeometry(comp, 0.035, (sup ? 2 * meiaFrente * 0.92 : Wc) + al), [xl, chao(0.46) + 0.01, 0], { cor: CORES.plastico }))
      }
    }
    // o splitter (estudo 19): a lâmina de carbono por baixo do para-choque (e do lábio, se houver)
    const sp = fantasma ? SPLITTERS[0] : (SPLITTERS[e19.splitter] ?? SPLITTERS[0])
    if (sp.sai > 0) {
      const yF = (sup ? fundoMalha(frente - 0.12, 0, 0.25) : chao(0.46)) - (kit.labio > 0 ? 0.03 : 0)
      const lamina = sup ? laminaNaMalha(sup, yF - 0.02, frente, sp.sai) : null
      if (lamina) pFosco.push(peca(lamina, [0, 0, 0], { cor: CORES.carbono }))
      else pFosco.push(peca(new BoxGeometry(0.3 + sp.sai, 0.02, Wc * 0.95 + al), [frente - 0.12 + sp.sai / 2, yF - 0.03, 0], { cor: CORES.carbono }))
      pFosco.push(...suportesDoSplitter(frente - 0.08, yF - 0.02, 0.07, sup ? meiaFrente : Wc / 2))
    }
    if (kit.saia) {
      // a de corrida (2) é mais alta, mais comprida e desce mais
      const corrida = kit.saia > 1, folga = corrida ? 0.06 : 0.12, alto = corrida ? 0.17 : 0.12
      const x0 = -def.b + R + folga, x1 = def.a - R - folga, xm = (x0 + x1) / 2
      const meiaLado = sup ? sup.meia(x0, x1, 0.6) : Wc / 2
      const y = (sup ? fundoMalha(xm, meiaLado - 0.08, 0.3) + 0.04 : chao(0) + 0.05) - (corrida ? 0.025 : 0)
      // (sem o fundo, o topo, escondido na soleira, e a face colada no carro)
      for (const s of [-1, 1]) pFosco.push(peca(caixaSem(x1 - x0, alto, 0.08, [2, 3, s > 0 ? 5 : 4]), [xm, y, s * (meiaLado + (sup ? -0.01 : 0.02) + al * 0.5)], { cor: CORES.plastico }))
    }
    // os alargadores da malha: meio anel aberto sobre cada roda, colado na borda do para-lama do
    // modelo e saindo até cobrir o pneu que saiu, na cor do carro
    if (ml && al > 0) {
      const rA = R + ALARGADOR.folga, largura = al + ALARGADOR.largura
      const g = new CylinderGeometry(rA, rA, largura, ALARGADOR.lados, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2)
      for (const x of [def.a, -def.b]) for (const s of [-1, 1]) pMolde.push(peca(g, [x, R + 0.02, s * (bordaMalha + largura / 2 - 0.03)]))
    }
    if (kit.difusor) {
      const y = sup ? fundoMalha(tras + 0.15, 0, 0.3) + 0.02 : chao(-0.46) + 0.06, w = sup ? 2 * meiaTras * 0.8 : Wc * 0.82
      pFosco.push(peca(caixaSem(0.34, 0.05, w, [2, 3]), [tras + 0.12 + (sup ? 0.04 : 0), y, 0], { cor: CORES.plastico })) // sem o topo e o fundo
      // o de corrida (estudo 19): seis aletas altas e compridas, de carbono
      const corrida = kit.difusor > 1, aletas = corrida ? [-0.4, -0.24, -0.08, 0.08, 0.24, 0.4] : [-0.37, -0.12, 0.12, 0.37]
      // (as de corrida só com as faces largas e a de trás: 2,5 cm de espessura)
      for (const z of aletas) pFosco.push(peca(corrida ? soFaces(0.46, 0.24, 0.025, [1, 4, 5]) : new BoxGeometry(0.36, 0.16, 0.025), [tras + (corrida ? 0.13 : 0.1) + (sup ? 0.04 : 0), y + (corrida ? 0.1 : 0.07), z * w], { rz: 0.12, cor: corrida ? CORES.carbono : CORES.plastico }))
    }
    // faróis, boca, lanternas e escapamentos da inspiração (feicao.ts). As lanternas vão no
    // fim da luz: é o trecho de vértices que acende na freada
    const corFarol = (FAROIS[visual.farol] ?? FAROIS[0]).cor
    // com as ponteiras novas (estudo 19), os canos do modelo saem
    const nPonteiras = PONTEIRAS[e19.ponteiras]?.saidas ?? 0
    const fm = ml ? feicaoDaMalha(ml, tras, corFarol, nPonteiras > 0) : null
    const fe = fm ?? feicao(forma, L, desloca, Wc, { ...CORES, farol: corFarol }, capo === "liso", { arcos, alarga: al })
    pMolde.push(...fe.tinta); pFosco.push(...fe.fosco); pDetalhe.push(...fe.detalhe)
    pLuz.push(...fe.farois)
    // a altura dos faróis: os da malha são do modelo
    let yFarol = forma.farol.y
    if (ml && fe.farois.length) { const b = juntar(fe.farois.map((x) => x.clone())); b.computeBoundingBox(); yFarol = (b.boundingBox!.min.y + b.boundingBox!.max.y) / 2 }
    if (kit.canard) for (const s of [-1, 1]) for (const [dy, dx] of [[-0.08, 0], [0.02, -0.06]]) {
      if (sup) {
        // na malha: na quina do para-choque, com a raiz enterrada 4 cm na lataria (dono, 16/12:
        // "parecem não estar conectadas ao carro"). A quina é achada na altura da aleta: o bico
        // arredondado fica para trás nos lados, e a parte de baixo, mais larga, não conta
        const y = yFarol - 0.06 + dy
        let x = frente - 0.16 + dx, z = sup.ladoEm(x, y)
        for (let k = 0; k < 15 && (z === null || z < 0.35); k++) { x -= 0.03; z = sup.ladoEm(x, y) }
        if (z === null) continue
        pDetalhe.push(peca(soFaces(0.2, 0.018, 0.12, [0, 2, 3, s > 0 ? 4 : 5]), [x - 0.02, y, s * (z + 0.06 - 0.04)], { rz: -0.22 }))
      } else pDetalhe.push(peca(soFaces(0.24, 0.018, 0.14, [0, 2, 3, 4, 5]), [frente - 0.18 + dx, forma.farol.y + dy, s * (Wc / 2 + 0.03)], { rz: -0.22 }))
    }
    // a estética por disciplina (estetica3d.ts, estudo 14): achada na geometria do próprio carro
    const casca = ml ? [corpo, geoVidro] : [corpo, cabine], teto = tetoDe(casca)
    const faixaVidro = PARABRISAS[visual.parabrisa]?.cor ?? null
    if (faixaVidro !== null && !fantasma) { const f = faixaNoVidro(geoVidro, faixaVidro < 0 ? cor.detalhe : faixaVidro); if (f) pFosco.push(f) }
    if (temExtra(visual, "lameiros")) pFosco.push(...lameiros([def.a, -def.b], R, zRoda, larguraPneu, cor.detalhe))
    if (temExtra(visual, "faroletes")) {
      const y = ml ? yFarol - 0.08 : forma.farol.y
      const fr = faroletes(frente, Math.max(0.3, y), Wc, corFarol); pFosco.push(...fr.fosco); pLuz.push(...fr.luz)
    }
    if (teto && temExtra(visual, "tomadaTeto")) { const t = tomadaNoTeto(teto); pTinta.push(...t.tinta); pFosco.push(...t.fosco) }
    if (teto && temExtra(visual, "barbatana")) pTinta.push(barbatana(teto, tras, alturaNoMeio(casca, tras + 0.35) ?? teto.y - 0.35))
    if (temExtra(visual, "ganchos")) pFosco.push(...ganchos(frente, tras, 0.24, Wc * 0.28))
    if (teto && temExtra(visual, "aletas")) pFosco.push(...aletasNoTeto(teto, Wc))
    // o tubo do neon (neon3d.ts), aceso com as luzes: antes das lanternas, que acendem na freada
    const corNeon = NEONS[e19.neon]?.cor ?? null
    const meiaNeon = (sup ? sup.meia(-def.b + R, def.a - R, 0.6) : Wc / 2) - 0.07
    if (corNeon !== null) pLuz.push(...tuboNeon(-def.b + R, def.a - R, meiaNeon, corNeon))
    const iniLuz = pLuz.reduce((n, x) => n + x.getAttribute("position").count, 0)
    pLuz.push(...fe.lanternas)
    // as ponteiras (kit3d.ts): no lugar dos canos do modelo, do lado deles; a chama sai delas
    let escapes = fe.escapes
    const xEscape = fm ? fm.trasEscape : tras - 0.1, yEscape = fm ? fm.yEscape : forma.escape.y
    if (nPonteiras > 0) {
      const zs = fe.escapes.map(Math.abs), zLado = Math.min(W * 0.36, Math.max(0.15, zs.length ? zs.reduce((s, z) => s + z, 0) / zs.length : W * 0.28))
      pFosco.push(...ponteiras(nPonteiras, xEscape + (fm ? 0 : 0.1), yEscape, zLado))
      escapes = zDasPonteiras(nPonteiras, zLado)
    }
    // chama do escapamento: cone laranja aditivo, escondido; pisca na redução. As pontas são
    // uma malha só, com a origem na boca dos canos (a escala em x estica todas).
    const fogo = new ConeGeometry(0.09, 0.55, 8, 1, true); fogo.rotateZ(Math.PI / 2); fogo.translate(-0.27, 0, 0)
    const pChama = escapes.map((z) => peca(fogo, [0, 0, z]))
    // retrovisores: à parte no jogador (ficam na câmera de dentro, quando a carroceria some)
    // a capa e o braço que a prende na porta, na base da janela (até 07/12 era só a capa, e
    // de fora parecia uma caixinha solta no ar), e o espelho escuro virado para trás
    // na base da coluna do para-brisa: o primeiro x (vindo da frente) em que a cabine passa da altura do espelho
    let xn = 0.5
    while (xn > -0.3 && (cortesY(forma.perfilCabine, xn)?.[1] ?? 0) + forma.chanfroCabine < forma.retrovisor.y + 0.05) xn -= 0.005
    const r = forma.retrovisor, xr = desloca + Math.min(L * r.x, xn * L - 0.1), zCab = Wc * forma.larguraCabine / 2, zr = Math.min(Wc * r.z, zCab + 0.17)
    const capa = new BoxGeometry(0.12, 0.09, 0.17), braco = new BoxGeometry(0.06, 0.025, Math.max(0.04, zr - zCab + 0.04))
    // a malha já traz os retrovisores
    if (!ml) for (const s of [-1, 1]) {
      const lista = papel === "jogador" ? pRetro : pDetalhe
      lista.push(peca(capa, [xr, r.y, s * zr]), peca(braco, [xr + 0.01, r.y - 0.04, s * (zCab + zr) / 2]))
      pFosco.push(peca(new BoxGeometry(0.01, 0.065, 0.14), [xr - 0.062, r.y, s * zr], { cor: CORES.vidro }))
    }

    // rival (estudo 12): a pintura não muda na corrida, então o detalhe vai junto com as peças
    // foscas, com a cor no vértice (1 chamada a menos por carro: 7 rivais passavam o pico)
    // a asa do rival vai junto também (o teto de 7 chamadas pesa mais que a troca de asa dele no box)
    if (papel === "rival") { for (const d of [...pDetalhe, ...pAsa]) { pintarVertices(d, cor.detalhe); pFosco.push(d) } pFosco.push(...pAsaFosco); pDetalhe.length = pAsa.length = pAsaFosco.length = 0 }
    for (const lista of [pMolde, pDetalhe, pFosco, pLuz, pRetro, pAsa, pAsaFosco]) for (const x of lista) molda(x)
    // onde as lentes dos faróis ficam de verdade (o brilho e o facho saem delas: farois3d.ts)
    const lente = lenteDosFarois(fe.farois)
    if (lente) g.userData.farol = lente
    const lanterna = lanternaDe(fe.lanternas)
    if (lanterna) g.userData.lanterna = lanterna
    // a asa: um grupo no chassi que a equipe do box tira e põe (posarRodas, `asaU`)
    if (pAsa.length) {
      const asa = new Group()
      asa.add(new Mesh(juntar(pAsa), detalhe))
      if (pAsaFosco.length) asa.add(new Mesh(juntar(pAsaFosco), new MeshLambertMaterial({ vertexColors: true })))
      chassi.add(asa); g.userData.asa = asa
      // onde ela fica (a frente e o pé, no chassi): a troca põe a velha e a nova em cavaletes no chão
      const caixa = new Box3().setFromObject(asa)
      g.userData.asaCaixa = { x: (caixa.min.x + caixa.max.x) / 2, y0: caixa.min.y, largura: caixa.max.z - caixa.min.z }
    }
    // o piloto (piloto3d.ts) fica no fim da malha fosca: nenhuma chamada a mais
    let sentado: { ini: number; terno: number; capacete: number } | null = null
    if (ml?.vidro && ml.tinta) {
      const n = (l: BufferGeometry[]) => l.reduce((s, x) => s + x.getAttribute("position").count, 0), ini = n(pFosco)
      const aberto = forma.malha === "zenite", traje = coresDoPiloto(PILOTO_PADRAO, cor)
      const p = pecasDoPiloto(assentoDaMalha(forma.malha!, ml.vidro, ml.tinta), traje.terno, traje.capacete, aberto)
      const terno = ini + n(p.pecas.slice(0, p.nTerno))
      sentado = { ini, terno, capacete: terno + n(p.pecas.slice(p.nTerno, p.nTerno + p.nCapacete)) }
      pFosco.push(...p.pecas)
    }
    const luzes = juntar(pLuz)
    chassi.add(new Mesh(toCreasedNormals(juntar([...pTinta, ...pMolde, ...pArcos]), LISO.dobra), tinta))
    if (pDetalhe.length) chassi.add(new Mesh(juntar(pDetalhe), detalhe))
    const fosca = new Mesh(juntar(pFosco), ml ? fecharPorDentro(new MeshLambertMaterial({ vertexColors: true })) : new MeshLambertMaterial({ vertexColors: true }))
    if (sentado) g.userData.piloto = { malha: fosca, ini: sentado.ini, terno: { ini: sentado.ini, fim: sentado.terno }, capacete: { ini: sentado.terno, fim: sentado.capacete } } satisfies PilotoNoCarro
    chassi.add(
      fosca,
      new Mesh(luzes, new MeshBasicMaterial({ vertexColors: true })),
    )
    if (pRetro.length) { const m = new Mesh(juntar(pRetro), detalhe); m.userData.retrovisor = true; chassi.add(m) }
    // adesivo de lado e número da porta (adesivos.ts): a textura pintada vai na própria tinta
    // (envelope.ts), pela posição na lataria, como o decalque fazia. Até 24/12 era uma malha
    // colada por fora (1 chamada e até 900 triângulos por carro): estudo 19, para caber o resto
    const lateral = adesivoLateral(forma, def, visual, cor.detalhe, papel === "jogador" ? 512 : 256, null)
    const texAdesivo = lateral ? (lateral.material as MeshPhongMaterial).map : null
    if (lateral) { lateral.geometry.dispose(); (lateral.material as MeshPhongMaterial).dispose(); g.userData.adesivo = { id: lateral.userData.adesivo as string, visivel: true } }
    // a pintura de outro nível (envelope.ts): envelope, duas cores, perolizado, flocos e o adesivo
    if (precisaDaPinta(visual, !!texAdesivo || !!fitas || !!carbono)) {
      const u = novaPinta(), env = ENVELOPES[e19.envelope] ?? ENVELOPES[0]
      if (fitas) { u.uFitas.value.set(...fitas); u.uFitaLiga.value = 1 }
      if (carbono) u.uCarbono.value.set(...carbono, 1)
      u.uAd.value = texAdesivo; u.uAdLiga.value = texAdesivo ? 1 : 0
      u.uAdL.value = L; u.uAdX.value = desloca; u.uAdYMax.value = Math.max(...forma.perfilCorpo.map(([, y]) => y)) + 0.02
      if (ml) u.uAdFaixa.value.set(0.2, 0.95) // como o decalque da malha: o lado de verdade, abaixo das janelas
      if (env.id !== "nenhum") {
        u.uEnv.value = texturaDoEnvelope(env.id, papel === "jogador" ? 512 : 256, 1 + visual.pintura * 31 + e19.envelope * 7 + forma.id.length)
        u.uEnvModo.value = u.uEnv.value ? modoDoEnvelope(env.id) : 0
        u.uEnvPasso.value = env.passo || 1
        u.uCaixa.value.set(tras, frente, W / 2, teto?.y ?? 1.3)
      }
      // o teto começa na base das janelas de lado (o vidro mais por fora)
      const yTeto = linhaDasJanelas(geoVidro)
      tinta.userData.yTeto = yTeto
      tingirPinta(u, visual, yTeto)
      pintarLataria(tinta as MeshPhongMaterial, u)
    }
    // o número no teto (rali e stock) e a placa (estudo 19), numa malha só com uma textura
    const painel = PAINEIS[visual.painel] ?? PAINEIS[0]
    const numeroTeto = painel.teto && visual.numero > 0 && teto ? { n: visual.numero, teto, rali: painel.id === "rali", cor: "#" + cor.detalhe.toString(16).padStart(6, "0") } : null
    // (a placa só no jogador: o rival fica nas 7 chamadas)
    let placa: { texto: string; tras: [number, number] | null; frente: [number, number] | null } | null = null
    if (e19.placa && papel === "jogador") {
      const yT = Math.max(0.32, (forma.lanterna.y + yEscape) / 2), yF = Math.max(0.3, yFarol - 0.24)
      const xT = sup ? sup.trasEm(yT, 0) : tras, xF = sup ? sup.frenteEm(yF, 0) : frente
      placa = { texto: e19.placa, tras: xT === null ? null : [xT, yT], frente: xF === null ? null : [xF, yF] }
    }
    const dc = decalques({ numero: numeroTeto, placa })
    if (dc) chassi.add(dc)
    const chama = new Mesh(juntar(pChama), comDiamantes(new MeshBasicMaterial({ color: CORES.chama, transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false })))
    chama.position.set(fm ? fm.trasEscape : tras - 0.1, fm ? fm.yEscape : forma.escape.y, 0); chama.visible = false
    chassi.add(chama)
    g.userData.chamas = [chama]
    g.userData.luz = { geo: luzes, ini: iniLuz, fim: luzes.getAttribute("position").count, acesa: false }
    // a sombra segue a pegada da física, não o desenho (que com `medidas` é mais comprido)
    const sb = sombra(def.comprimento, W); g.add(sb); g.userData.sombra = sb
    // a luz do neon no chão (neon3d.ts), assentada com a sombra; no rival, só se couber nas 7 chamadas
    if (corNeon !== null && (papel === "jogador" || !dc)) {
      // o halo dos tubos (preso ao carro, na altura do tubo com o chassi rebaixado ou não)
      const halo = { x0: -def.b + R, x1: def.a - R, meia: meiaNeon, y: NEON.alturaTubo + (ALTURAS[visual.altura] ?? ALTURAS[0]).dy }
      const n = luzNoChao(sb, POR_CAMADA, GRADE, corNeon, [def.comprimento / 2, W / 2], halo); g.add(n); g.userData.neon = n
    }
  }
  // a cor da fumaça do pneu (particulas3d.ts): null é a branca de sempre
  g.userData.corFumaca = fantasma ? null : (FUMACAS[e19.fumaca]?.cor ?? null)

  // rodas: pneu, aro claro e raios para ver o giro, rente à borda do carro. Uma malha
  // instanciada para as quatro (cor por vértice: pneu escuro, aro claro).
  // desenho, cor e tamanho do aro da receita (rodas3d.ts): o fundo do aro fica escuro para os
  // raios aparecerem; no disco, o próprio fundo leva a cor
  const fracAro = fracaoDoAro(forma.roda.aro, e19.tamanhoAro)
  let roda: BufferGeometry
  if (fantasma) { const pneu = new CylinderGeometry(R, R, larguraPneu, 18); pneu.rotateX(Math.PI / 2); roda = peca(pneu, [0, 0, 0]) }
  else roda = geometriaDaRoda(R, larguraPneu, fracAro, visual.aro, cor.aro, LETRAS_PNEU[visual.letraPneu]?.cor ?? null)
  const malhaRodas = new InstancedMesh(roda, fantasma ? tinta : materialDaRoda(), 4)
  if (!fantasma) g.userData.discos = malhaRodas
  g.add(malhaRodas)
  // a pinça do freio à mostra (rodas3d.ts): não gira com a roda, só no jogador (1 chamada)
  const corPinca = papel === "jogador" ? corDaPinca(visual.aro, e19.corPinca) : null
  if (corPinca !== null) { const pc = pincas(R, larguraPneu, fracAro, corPinca); g.add(pc); g.userData.pincas = pc }
  const pivos: Object3D[] = [], rodas: Object3D[] = []
  for (const [x, z] of [[def.a, -zRoda], [def.a, zRoda], [-def.b, -zRoda], [-def.b, zRoda]]) {
    const pv = new Object3D(); pv.position.set(x, R, z); g.add(pv); pivos.push(pv)
    const r = new Object3D(); pv.add(r); rodas.push(r)
  }
  g.userData.rodas = rodas
  g.userData.pivos = pivos
  g.userData.malhaRodas = malhaRodas
  g.userData.raioRoda = R
  g.userData.chassi = chassi
  // a altura e a cambagem do desenho (ALTURAS): o chassi sobe ou desce sobre as rodas, que tombam
  const alt = ALTURAS[visual.altura] ?? ALTURAS[0]
  chassi.position.y = alt.dy
  for (const k of ["farol", "lanterna"]) if (g.userData[k]) (g.userData[k] as LenteDoFarol).y += alt.dy // no grupo do carro, não no chassi
  g.userData.cambagem = alt.cambagem
  g.userData.carroceria = chassi.children.filter((o) => !o.userData.retrovisor && !((g.userData.chamas ?? []) as Mesh[]).includes(o as Mesh)) // some na câmera de dentro (tapava o painel)
  g.userData.pintura = { tinta, detalhe }
  g.userData.visual = visual
  posarRodas(g, 0, 0)
  return g
}

const _m = new Matrix4(), _virada = new Matrix4().makeRotationX(Math.PI)

/**
 * Esterça as rodas da frente (rad), gira as quatro (rad) e passa a pose para a malha das rodas.
 * `troca`: na parada (equipe3d.ts), quanto cada roda está fora do cubo (m) e quais já são novas
 * (sem o dano no desenho).
 */
/** O pneu que o mecânico carrega (equipe3d.ts, pneuNaMao): m da roda para a frente, para fora, de altura e quanto está de pé. */
export interface PneuNaMao { f: number; l: number; h: number; pe: number }

export function posarRodas(g: Group, esterco: number, giro: number, dano?: Dano, troca?: { fora: ArrayLike<number>; novas: readonly boolean[]; esconde?: readonly boolean[]; asaU?: number; asaLado?: number; mao?: PneuNaMao | null } | null) {
  const pivos = g.userData.pivos as Object3D[], rodas = g.userData.rodas as Object3D[], malha = g.userData.malhaRodas as InstancedMesh
  posarAsa(g, troca?.asaU ?? -1, troca?.asaLado ?? 1)
  const R = g.userData.raioRoda as number, pincas = g.userData.pincas as InstancedMesh | undefined
  pivos[0].rotation.y = pivos[1].rotation.y = esterco
  for (let i = 0; i < 4; i++) {
    const pv = pivos[i], r = rodas[i]
    if (i >= 2) pv.rotation.y = 0
    // dano (lote 3): a roda torta cambeia e abre (dá para ver de trás), e o pneu furado arria
    // o canto. Esquerda é -z: o topo da roda tomba para dentro do carro
    const nova = !!troca?.novas[i]
    const torta = nova ? 0 : dano?.rodas?.[i] ?? 0, furo = !nova && dano?.furos?.[i] ? 1 : 0, lado = i % 2 ? 1 : -1
    pv.userData.z ??= pv.position.z
    pv.userData.x ??= pv.position.x
    pv.position.x = pv.userData.x as number
    pv.position.z = (pv.userData.z as number) + lado * (troca?.fora[i] ?? 0)
    pv.rotation.x = lado * (torta * RODA_DANO.cambagem + ((g.userData.cambagem as number | undefined) ?? 0))
    if (torta) pv.rotation.y += lado * torta * RODA_DANO.abre
    pv.position.y = R * (1 - furo * RODA_DANO.arria)
    // a roda só tem desenho na face +z (rodas3d.ts): as da esquerda (-z) vão viradas meia volta,
    // com o giro ao contrário para rolar para o mesmo lado
    r.rotation.y = lado < 0 ? Math.PI : 0
    r.rotation.z = lado < 0 ? -giro : giro
    // a pinça fica no cubo (esterça e tomba com o pivô, não gira), mesmo com a roda fora dele: na
    // troca de pneu ela continua lá, presa na manga, como no carro de verdade
    // (a pinça só tem desenho na face +z, como a roda: nas da esquerda ela vai de ponta-cabeça,
    // meia volta em x, para a face de fora e no mesmo lugar, atrás do cubo. Até 26/12 ia sem
    // virar e, na esquerda, ficava na face de dentro: dono, "só tem pinça em um dos lados do carro?")
    if (pincas) {
      const z = pv.position.z
      pv.position.z = pv.userData.z as number; pv.updateMatrix(); pv.position.z = z
      pincas.setMatrixAt(i, lado < 0 ? _m.multiplyMatrices(pv.matrix, _virada) : pv.matrix)
    }
    // na mão do mecânico: a própria roda do carro vai com ele (dono, 16/12: "as rodas mostram um
    // modelo diferente"; antes era um pneu liso desenhado pela equipe), deitando quando vai ao chão
    const m = troca?.esconde?.[i] ? troca.mao : null
    if (m) {
      pv.position.set((pv.userData.x as number) + m.f, m.h, lado * m.l)
      pv.rotation.set(lado * (Math.PI / 2) * (1 - m.pe), 0, 0)
      r.rotation.z = 0
    }
    pv.updateMatrix(); r.updateMatrix()
    malha.setMatrixAt(i, _m.multiplyMatrices(pv.matrix, r.matrix))
    if (troca?.esconde?.[i] && !m) malha.setMatrixAt(i, _m.makeScale(0, 0, 0))
  }
  malha.instanceMatrix.needsUpdate = true
  if (pincas) pincas.instanceMatrix.needsUpdate = true
}

/**
 * A troca da asa de trás (dono, 16/12: "eles podiam trocar o aero de verdade, pegar um outro e
 * colocar"): os dois de trás tiram a velha e levam para um cavalete atrás do carro, do lado da
 * garagem; vão ao outro cavalete, onde a nova esperava, e põem a nova no lugar. Poses em m a
 * partir da asa montada: f para a frente, l para a esquerda da física (`lado` +1 se a garagem
 * fica à esquerda do carro), h para cima; `chao` é o h de quem está deitado no cavalete.
 */
export const TROCA_ASA = {
  /** Fração da troca: a velha sai, chega ao cavalete; a nova sai do dela, chega em cima, encaixa. */
  sobe: 0.08, larga: 0.4, pega: 0.55, chega: 0.86,
  /** m: f dos cavaletes (a velha mais atrás), l para o lado da garagem, altura do cavalete e quanto sobe ao tirar. */
  fVelha: -2.5, fNova: -1.3, l: 1.7, cavalete: 0.62, ergue: 0.3,
}

export interface PoseAsa { f: number; l: number; h: number }

const suaveAsa = (u: number) => { const v = Math.min(1, Math.max(0, u)); return v * v * (3 - 2 * v) }
const entreAsa = (a: PoseAsa, b: PoseAsa, k: number, arco = 0): PoseAsa => ({ f: a.f + (b.f - a.f) * k, l: a.l + (b.l - a.l) * k, h: a.h + (b.h - a.h) * k + arco * Math.sin(Math.PI * k) })

/**
 * As duas asas e as mãos na fração `u` da troca (fora dela: a nova no lugar, sem a velha).
 * `mao`: onde a equipe segura (a asa que carrega, ou o caminho de um cavalete ao outro);
 * `carrega` diz se tem asa na mão.
 */
export function asaNaTroca(u: number, lado = 1, chao = -0.4): { velha: PoseAsa | null; nova: PoseAsa; mao: PoseAsa; carrega: boolean } {
  const T = TROCA_ASA, lugar: PoseAsa = { f: 0, l: 0, h: 0 }, alto: PoseAsa = { f: 0, l: 0, h: T.ergue }
  if (u < 0 || u > 1) return { velha: null, nova: lugar, mao: lugar, carrega: false }
  const cv: PoseAsa = { f: T.fVelha, l: lado * T.l, h: chao }, cn: PoseAsa = { f: T.fNova, l: lado * T.l, h: chao }
  const velha = u < T.sobe ? entreAsa(lugar, alto, suaveAsa(u / T.sobe)) : entreAsa(alto, cv, suaveAsa((u - T.sobe) / (T.larga - T.sobe)), 0.12)
  const nova = u < T.pega ? cn : u < T.chega ? entreAsa(cn, alto, suaveAsa((u - T.pega) / (T.chega - T.pega)), 0.12) : entreAsa(alto, lugar, suaveAsa((u - T.chega) / (1 - T.chega)))
  if (u < T.larga) return { velha, nova, mao: velha, carrega: true }
  if (u < T.pega) return { velha, nova, mao: entreAsa(cv, cn, suaveAsa((u - T.larga) / (T.pega - T.larga))), carrega: false }
  return { velha, nova, mao: nova, carrega: true }
}

/** Um cavalete da troca: dois pés e a travessa onde a asa deita (no chassi, do chão para cima). */
function cavalete(largura: number): Mesh {
  const g: BufferGeometry[] = []
  for (const s of [-1, 1]) {
    g.push(new BoxGeometry(0.06, TROCA_ASA.cavalete, 0.06).translate(0, TROCA_ASA.cavalete / 2, s * largura * 0.32))
    g.push(new BoxGeometry(0.4, 0.04, 0.08).translate(0, 0.02, s * largura * 0.32))
  }
  g.push(new BoxGeometry(0.1, 0.05, largura * 0.72).translate(0, TROCA_ASA.cavalete - 0.025, 0))
  return new Mesh(juntar(g), new MeshLambertMaterial({ color: 0x3f444c }))
}

/**
 * Põe as asas da troca: a do carro é a nova (vem do cavalete dela), e a velha é uma cópia que só
 * aparece durante a troca, levada para o outro cavalete. Os cavaletes aparecem junto.
 */
function posarAsa(g: Group, u: number, lado: number) {
  const asa = g.userData.asa as Group | undefined, caixa = g.userData.asaCaixa as { x: number; y0: number; largura: number } | undefined
  if (!asa || !caixa) return
  const chassi = g.userData.chassi as Group, troca = u >= 0 && u <= 1
  let extra = g.userData.trocaAsa as { velha: Group; cavaletes: Mesh[] } | undefined
  if (troca && !extra) {
    // só quem troca a asa ganha as peças da troca (fora dela, nenhuma chamada de desenho a mais)
    extra = { velha: asa.clone(), cavaletes: [cavalete(caixa.largura), cavalete(caixa.largura)] }
    chassi.add(extra.velha, ...extra.cavaletes)
    g.userData.trocaAsa = extra
  }
  // no chassi o chão fica em -chassi.y; o pé da asa deita na travessa do cavalete
  const chao = TROCA_ASA.cavalete - chassi.position.y - caixa.y0
  const a = asaNaTroca(troca ? u : -1, lado, chao)
  asa.position.set(a.nova.f, a.nova.h, -a.nova.l)
  if (!extra) return
  extra.velha.visible = troca && !!a.velha
  if (a.velha) extra.velha.position.set(a.velha.f, a.velha.h, -a.velha.l)
  extra.cavaletes.forEach((m, k) => {
    m.visible = troca
    m.position.set(caixa.x + (k ? TROCA_ASA.fNova : TROCA_ASA.fVelha), -chassi.position.y, -lado * TROCA_ASA.l)
  })
}

/** Quanto a roda torta e o pneu furado aparecem no desenho. */
export const RODA_DANO = {
  /** rad de cambagem com a roda toda torta. */
  cambagem: 0.38,
  /** rad que a roda toda torta abre (convergência). */
  abre: 0.2,
  /** Fração do raio que o canto arria com o pneu furado. */
  arria: 0.3,
}

/** Acende ou apaga a luz de freio (só reescreve as cores quando muda). */
export function acenderFreio(g: Group, acesa: boolean) {
  const l = g.userData.luz as { geo: BufferGeometry; ini: number; fim: number; acesa: boolean } | undefined
  if (!l || l.acesa === acesa) return
  l.acesa = acesa
  pintarVertices(l.geo, acesa ? CORES.lanternaAcesa : CORES.lanterna, l.ini, l.fim)
}

/** Quanto cada peça reflete de frente (de raspão todas chegam ao valor inteiro de `REFLEXO`). */
export const FRESNEL = { tinta: 0.35, cromo: 0.8, detalhe: 0.4, vidro: 0.15 }

/**
 * A tinta e o detalhe refletem mais forte o cubo capturado: de frente o Fresnel fica com ~1/3 disto,
 * e o céu de verdade precisa aparecer no teto (o cubo pintado segue com `REFLEXO` puro).
 */
export const FORCA_NA_FOTO = 1.6

/**
 * O `envmap_fragment` do Three com duas mudanças: o que se reflete para baixo chega apagado (o chão
 * não suja a tinta) e a força cresce de raspão (Fresnel). Falha alto se o Three mudar o trecho.
 */
export function envmapComFresnel(): string {
  const chunk = ShaderChunk.envmap_fragment
  const amostra = /vec4 envColor = textureCube\([^;]*;/
  if (!amostra.test(chunk) || !/\breflectivity\b/.test(chunk)) throw new Error("envmap_fragment do Three mudou: rever o Fresnel da lataria (modelo.ts)")
  return chunk.replace(/\breflectivity\b/g, "refF").replace(amostra, (linha) => `${linha}
		envColor.rgb *= mix(0.3, 1.0, smoothstep(-0.25, 0.25, reflectVec.y));
		float refF = reflectivity * (uF0 + (1.0 - uF0) * pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 5.0));`)
}

/**
 * Liga o Fresnel no material (encadeado com o que ele já mudava; uma vez só: chamar de novo só
 * troca o `f0`). Só com o cubo capturado (Médio/Alto): no Baixo o material fica como sempre foi.
 */
export function comFresnel(m: MeshPhongMaterial, f0: number): MeshPhongMaterial {
  const ja = m.userData.f0 as { value: number } | undefined
  if (ja) { ja.value = f0; return m }
  const u = m.userData.f0 = { value: f0 }, trecho = envmapComFresnel()
  const antes = m.onBeforeCompile, chave = m.customProgramCacheKey()
  m.customProgramCacheKey = () => chave + "|fresnel"
  m.onBeforeCompile = (s, r) => {
    antes.call(m, s, r)
    s.uniforms.uF0 = u
    s.fragmentShader = s.fragmentShader.replace("void main() {", "uniform float uF0;\nvoid main() {").replace("#include <envmap_fragment>", trecho)
  }
  return m
}

/** O material vai refletir o cubo capturado da cena (e não o pintado)? */
const capturado = (env: unknown) => reflexoDaCena()?.tex === env

/** O vidro reflete o céu (reflexo.ts). */
function vidroComReflexo(m: MeshPhongMaterial): MeshPhongMaterial {
  const env = reflexoAtual()
  if (env) { m.envMap = env; m.combine = AddOperation; m.reflectivity = REFLEXO.vidro }
  if (env && capturado(env)) comFresnel(m, FRESNEL.vidro)
  return m
}

/** Cor e acabamento da receita nos materiais da tinta e do detalhe. */
function tingir(tinta: MeshPhongMaterial, detalhe: MeshPhongMaterial, v: VisualCarro) {
  const c = coresDe(v), ac = c.acabamento, cromo = ac.id === "cromo"
  tinta.color.setHex(c.corpo)
  tinta.shininess = ac.brilho
  // metálico: o reflexo leva a cor da tinta (clareada) e a base escurece um pouco
  if (ac.reflexo < 0) { tinta.specular.setHex(c.corpo).lerp(new Color(0xffffff), 0.35); tinta.color.multiplyScalar(0.8) }
  else tinta.specular.setHex(ac.reflexo)
  // cromado (estudo 19): a cor vira só um tom por baixo do reflexo
  if (cromo) tinta.color.multiplyScalar(0.3)
  detalhe.color.setHex(c.detalhe)
  // o céu e o horizonte refletidos (reflexo.ts); o cromo mistura em vez de somar (é quase só espelho)
  const env = reflexoAtual()
  if (env) {
    tinta.envMap = env; tinta.combine = cromo ? MixOperation : AddOperation; tinta.reflectivity = reflexoDoAcabamento(ac.id, REFLEXO)
    detalhe.envMap = env; detalhe.combine = AddOperation; detalhe.reflectivity = REFLEXO.detalhe
    if (capturado(env)) {
      comFresnel(tinta, cromo ? FRESNEL.cromo : FRESNEL.tinta); comFresnel(detalhe, FRESNEL.detalhe)
      tinta.reflectivity = Math.min(1, tinta.reflectivity * FORCA_NA_FOTO); detalhe.reflectivity *= FORCA_NA_FOTO
    }
    tinta.needsUpdate = detalhe.needsUpdate = true
  }
  // o teto, o envelope, o perolizado e os flocos (envelope.ts), quando a lataria tem o shader
  const u = tinta.userData.pinta as Pinta | undefined
  if (u) tingirPinta(u, v, (tinta.userData.yTeto as number | undefined) ?? 1e3)
}

/** A base das janelas de lado: o vidro mais por fora (perto da maior largura dele), o ponto mais baixo. */
function linhaDasJanelas(vidro: BufferGeometry): number {
  const p = vidro.getAttribute("position")
  let zMax = 0, y = Infinity
  for (let k = 0; k < p.count; k++) zMax = Math.max(zMax, Math.abs(p.getZ(k)))
  for (let k = 0; k < p.count; k++) if (Math.abs(p.getZ(k)) > zMax * 0.8) y = Math.min(y, p.getY(k))
  return Number.isFinite(y) ? y : 1e3
}

/**
 * Troca a cor de um carro já montado (V no jogo), sem remontar. Mantém o detalhe e o
 * acabamento escolhidos na garagem; a pintura de equipe sai (a lateral dela some).
 */
export function pintar(g: Group, pintura: number) {
  const p = g.userData.pintura as { tinta: MeshPhongMaterial; detalhe: MeshPhongMaterial } | undefined
  if (!p || !("specular" in p.tinta)) return // fantasma: não tem pintura
  // a lateral da equipe sai junto (o adesivo vai na tinta desde o estudo 19: apaga no uniforme)
  const lateral = g.userData.adesivo as { id: string; visivel: boolean } | undefined
  if (lateral?.id === "equipe") {
    lateral.visivel = false
    const u = (p.tinta as MeshPhongMaterial).userData.pinta as Pinta | undefined
    if (u) u.uAdLiga.value = 0
  }
  const v ={ ...((g.userData.visual as VisualCarro | undefined) ?? VISUAL_PADRAO), pintura: ((pintura % PINTURAS.length) + PINTURAS.length) % PINTURAS.length, equipe: -1 }
  g.userData.visual = v
  tingir(p.tinta, p.detalhe, v)
  vestirPiloto(g, coresDoPiloto(PILOTO_PADRAO, coresDe(v)))
}

/**
 * Cockpit (câmera de dentro, pedido do dono em 05/12): painel, volante que gira com as
 * rodas, colunas do para-brisa, teto e portas, em volta do banco do motorista (à
 * esquerda). Vai dentro do `chassi`, então rola, mergulha e sobe a rampa com o carro.
 * Com a câmera aqui a carroceria e a cabine somem (de dentro, a lataria tapava o
 * painel); só os retrovisores continuam.
 * `userData`: volante (grupo que gira em x), olho (posição do olho no chassi).
 */
export function montarCockpit(def: CarroDef): Group {
  return montarCabine(def) // cada carro com a sua (cabine3d.ts, dono 18/12)
}
