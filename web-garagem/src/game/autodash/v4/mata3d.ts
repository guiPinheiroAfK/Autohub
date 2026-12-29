// AutoDash V4 — a mata em volta da pista (dono, 29/12, melhoria 3: "variar espécie, escala,
// rotação e tom; agrupar com clareiras e transição com arbustos"; e "eu queria que fosse mais
// denso, e que elas fossem mais reais"). Antes: uma espécie por pista, um cone de 7 lados em cima
// de um tronco, todas do mesmo tom, espalhadas por igual (nem bosque, nem clareira).
//
// Agora, em cada bioma, três formas: no verde o pinheiro em três camadas, a árvore de copa redonda
// (folhosa) e o arbusto; no litoral a palmeira, a amendoeira e a moita; no sertão a caatinga, o
// mandacaru e o arbusto seco. Um campo de ruído decide onde é bosque (denso, árvores maiores no
// meio) e onde é clareira (quase nada, uma árvore solta aqui e ali); os arbustos ficam na borda
// do bosque, a transição. Cada planta tem o seu tom, escala, giro e uma inclinada leve; a estação
// pinta as folhosas (as flores da primavera, o outono) e a neve cobre o alto.
//
// Custo: instanciado, uma chamada por forma (tronco, cada copa, a capa de neve). Mais árvores no
// Médio e no Alto (`MATA.densidade`); no Baixo o mesmo número de antes, só agrupado.
import { BufferGeometry, Color, ConeGeometry, CylinderGeometry, IcosahedronGeometry, InstancedMesh, Matrix4, MeshLambertMaterial, Object3D, type Scene } from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { type Mancha, direcaoDaSombra } from "./cenario-pecas"
import type { NivelGrafico } from "./graficos"
import { misturar } from "./hora"
import { type Pista, pontoLateral } from "./pista"
import type { Terreno } from "./terreno"
import { EFEITOS } from "./efeitos"

export type Bioma = "pinheiro" | "palmeira" | "caatinga"

const BRANCO_GEADA = new Color(0xe6ecf0)

export const MATA = {
  /** Quantas árvores a mais que o número da pista, por nível; e os arbustos (fração das árvores). */
  densidade: { baixo: 1, medio: 2.2, alto: 3.2 } as Record<NivelGrafico, number>,
  arbustos: { baixo: 0.4, medio: 0.8, alto: 1 } as Record<NivelGrafico, number>,
  /** Na neve, quanto a copa da folhosa e o arbusto vão para o branco [folhosa, arbusto]. */
  geada: [0.62, 0.7] as const,
  /** O mínimo de árvores por km de pista (antes do nível): a pista longa com o número da curta ficava rala. */
  porKm: 150,
  /** m do ladrilho do campo de bosques; onde vira bosque (smoothstep) e a chance de árvore solta. */
  campo: 85, bosque: [0.34, 0.54] as const, solta: 0.05,
  /** A borda do bosque (onde nascem os arbustos). */
  borda: [0.24, 0.44] as const,
  /** O alcance da mata cresce um pouco (mais fundo o bosque). */
  alcance: 1.25,
  /** O tom de cada planta: ± no brilho e quanto puxa para o amarelo ou o azul. */
  tom: 0.14, matiz: 0.1,
  /** A fração de cada forma de árvore por bioma (a primeira é a "da pista"). */
  formas: { pinheiro: [0.55, 0.45], palmeira: [0.65, 0.35], caatinga: [0.72, 0.28] } as Record<Bioma, [number, number]>,
}

/** Ruído de valor 2D (o campo dos bosques), 0..1, suave. */
function campo(semente: number) {
  const h = (i: number, j: number) => { let n = (i * 374761393 + j * 668265263 + semente * 1442695041) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295 }
  const v = (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, w = y - j, a = u * u * (3 - 2 * u), b = w * w * (3 - 2 * w)
    return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b
  }
  return (x: number, y: number) => 0.65 * v(x / MATA.campo, y / MATA.campo) + 0.35 * v(x / (MATA.campo * 0.4) + 7.3, y / (MATA.campo * 0.4) - 2.1)
}

const suave = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

/** As formas (geometria de copa, altura do meio do tronco e do pé da copa, escala do tronco). */
interface Forma { copa: BufferGeometry; tronco: [number, number] /* altura, raio */; pe: number; corTronco: number; mancha: number }

function formasDo(bioma: Bioma): [Forma, Forma, Forma] {
  if (bioma === "palmeira") return [
    { copa: new ConeGeometry(3.1, 1.5, 8).translate(0, -0.3, 0), tronco: [7, 0.2], pe: 7.1, corTronco: 0x8a6a48, mancha: 1 },
    // a amendoeira da praia: copa larga em andares
    { copa: mergeGeometries([new IcosahedronGeometry(2.6, 0).scale(1.3, 0.45, 1.2), new IcosahedronGeometry(1.9, 0).scale(1.2, 0.45, 1.1).translate(0.4, 1.1, -0.3)])!, tronco: [3.2, 0.24], pe: 3.6, corTronco: 0x6e5a48, mancha: 1.1 },
    { copa: new IcosahedronGeometry(1.2, 0).scale(1.3, 0.75, 1.2), tronco: [0, 0], pe: 0.6, corTronco: 0, mancha: 0 },
  ]
  if (bioma === "caatinga") return [
    { copa: mergeGeometries([new IcosahedronGeometry(1.7, 0).scale(1.5, 0.55, 1.2).translate(0.2, 0, 0.1), new IcosahedronGeometry(1.3, 0).scale(1.1, 0.55, 1).translate(-1.1, 0.3, -0.5)])!, tronco: [2.6, 0.16], pe: 3, corTronco: 0xb9ad98, mancha: 0.9 },
    // o mandacaru: o tronco é o próprio cacto (a copa são os braços)
    { copa: mergeGeometries([new CylinderGeometry(0.26, 0.3, 4.2, 6).translate(0, 0.6, 0), new CylinderGeometry(0.18, 0.2, 1.6, 6).translate(0.62, 1.2, 0), new CylinderGeometry(0.2, 0.2, 0.6, 6).rotateZ(Math.PI / 2).translate(0.35, 0.45, 0), new CylinderGeometry(0.16, 0.18, 1.3, 6).translate(-0.55, 0.9, 0), new CylinderGeometry(0.17, 0.17, 0.5, 6).rotateZ(Math.PI / 2).translate(-0.3, 0.3, 0)])!, tronco: [0, 0], pe: 1.5, corTronco: 0, mancha: 0.35 },
    { copa: new IcosahedronGeometry(0.9, 0).scale(1.3, 0.6, 1.2), tronco: [0, 0], pe: 0.4, corTronco: 0, mancha: 0 },
  ]
  return [
    // o pinheiro em três andares (cada um mais estreito), em vez de um cone só
    { copa: mergeGeometries([new ConeGeometry(2.3, 3, 7).translate(0, 0, 0), new ConeGeometry(1.8, 2.7, 7).translate(0, 1.7, 0), new ConeGeometry(1.2, 2.3, 7).translate(0, 3.2, 0)])!, tronco: [2.2, 0.3], pe: 3.1, corTronco: 0x5a4030, mancha: 1 },
    // a folhosa: três bolas de folha amassadas
    { copa: mergeGeometries([new IcosahedronGeometry(2.1, 0).scale(1, 0.85, 1), new IcosahedronGeometry(1.6, 0).translate(1.2, 0.5, 0.4), new IcosahedronGeometry(1.5, 0).translate(-0.9, 0.9, -0.6)])!, tronco: [2.8, 0.26], pe: 3.6, corTronco: 0x6a4e3a, mancha: 1.2 },
    { copa: new IcosahedronGeometry(1.1, 0).scale(1.35, 0.75, 1.2), tronco: [0, 0], pe: 0.5, corTronco: 0, mancha: 0 },
  ]
}

/** As cores-base das três formas no bioma e na estação (`copas`: a paleta da estação, se houver). */
function coresDo(bioma: Bioma, copa: number, copas: number[], neve: boolean): [number[], number[], number[]] {
  const um = (c: number) => [c]
  if (bioma === "palmeira") return [copas.length ? copas : um(copa), um(misturar(copa, 0x3d6a2a, 0.5)), um(misturar(copa, 0x56703a, 0.5))]
  if (bioma === "caatinga") return [copas.length ? copas : um(copa), um(neve ? 0x5f7a5c : 0x4f7a4a), um(misturar(copa, 0x8b7d5a, 0.5))]
  // o pinheiro fica escuro o ano todo (o inverno e a neve usam a paleta deles); a folhosa leva a estação
  const pinho = neve || copas.length && copas[0] === 0x24402e ? copas : um(misturar(copa, 0x1d4428, 0.45))
  return [pinho, copas.length ? copas : um(misturar(copa, 0x4c7f33, 0.4)), um(misturar(copa, 0x5c7a3a, 0.45))]
}

/**
 * Planta a mata: árvores em bosques com clareiras e arbustos na borda (instanciados), com as
 * sombras pintadas em `manchas`. `N` é o número de árvores da pista (ambiente.ts).
 */
export function plantarMata(s: Scene, p: Pista, terreno: Terreno, N: number, copa: number, evitar: (x: number, y: number) => boolean, alcance: number, manchas: Mancha[], sol: readonly [number, number, number], bioma: Bioma, copas: number[], neve: boolean, nivel: NivelGrafico) {
  if (!N) return
  const M = MATA, luz = direcaoDaSombra(sol), chao = terreno.altura
  const formas = formasDo(bioma), cores = coresDo(bioma, copa, copas, neve)
  const nArv = Math.round(Math.max(N, (p.comprimento / 1000) * M.porKm) * M.densidade[nivel]), nArb = Math.round(nArv * M.arbustos[nivel])
  const alc = alcance * M.alcance
  const g = campo(p.def.id.length * 131 + Math.round(p.comprimento))
  // as instâncias de cada forma (matriz e cor), o tronco junto para as duas árvores
  const lista: { m: Matrix4[]; c: Color[] }[] = formas.map(() => ({ m: [], c: [] }))
  const troncos: { m: Matrix4[]; c: Color[] } = { m: [], c: [] }
  const o = new Object3D(), cor = new Color()
  let semente = 11
  const rnd = () => ((semente = (semente * 16807) % 2147483647) / 2147483647)
  // a pista numa grade de 16 m (a conta "longe de todo trecho" era a pista inteira por planta)
  const G = 16, grade = new Map<number, number[]>(), chave = (i: number, j: number) => i * 100003 + j
  for (let j = 0; j < p.n; j += 2) { const k = chave(Math.floor(p.x[j] / G), Math.floor(p.y[j] / G)); const l = grade.get(k); if (l) l.push(j); else grade.set(k, [j]) }
  const longeDaPista = (x: number, y: number, folga: number) => {
    const gi = Math.floor(x / G), gj = Math.floor(y / G), r = Math.ceil(folga / G)
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (const j of grade.get(chave(gi + a, gj + b)) ?? []) if ((p.x[j] - x) ** 2 + (p.y[j] - y) ** 2 < folga * folga) return false
    return true
  }
  // na neve (melhoria 5) a folhosa e o arbusto ficam cobertos: a copa vai para o branco (o pinheiro tem a capa dele)
  const geada = (k: number) => !neve || !EFEITOS.estacoes || (k === 0 && bioma === "pinheiro") ? 0 : k === 2 ? M.geada[1] : M.geada[0]
  const tom = (base: number[], k: number) => {
    cor.setHex(base[Math.floor(rnd() * base.length)]).multiplyScalar(1 - M.tom + rnd() * 2 * M.tom)
    const m = (rnd() - 0.5) * M.matiz // um puxa para o amarelo, outro para o azul
    cor.r *= 1 + m; cor.b *= 1 - m
    if (neve) cor.lerp(BRANCO_GEADA, Math.max(0.18, geada(k)))
    return cor.clone()
  }
  const plantar = (k: 0 | 1 | 2, x: number, y: number, esc: number) => {
    const f = formas[k], h = chao(x, y) - 0.3, giro = rnd() * Math.PI * 2, tx = (rnd() - 0.5) * 0.08, tz = (rnd() - 0.5) * 0.08
    o.rotation.set(tx, giro, tz)
    if (f.tronco[0] > 0) {
      o.position.set(x, h + (f.tronco[0] * esc) / 2, -y); o.scale.set(esc * f.tronco[1] / 0.25, esc * f.tronco[0], esc * f.tronco[1] / 0.25); o.updateMatrix()
      troncos.m.push(o.matrix.clone()); troncos.c.push(cor.setHex(f.corTronco).multiplyScalar(0.85 + rnd() * 0.3).clone())
    }
    o.position.set(x, h + f.pe * esc, -y); o.scale.setScalar(esc); o.updateMatrix()
    lista[k].m.push(o.matrix.clone()); lista[k].c.push(tom(cores[k], k))
    if (!f.mancha) return
    // a sombra da copa no chão, para longe do sol (como antes: encurta perto da pista)
    let d = Math.min(8, (f.pe + 1.5) * esc * luz.porMetro) / 2, cx = x, cy = y
    for (let t = 0; t < 3; t++, d *= 0.5) { cx = x + luz.dx * d; cy = y - luz.dz * d; if (longeDaPista(cx, cy, p.muro + 2)) break }
    const e = 1.5, hx = chao(cx + e, cy) - chao(cx - e, cy), hy = chao(cx, cy + e) - chao(cx, cy - e)
    manchas.push({ x: cx, y: cy, z: chao(cx, cy) + 0.06, larg: (4.4 * esc + 2 * d) * f.mancha, comp: 4 * esc * f.mancha, angulo: luz.angulo, normal: [-hx / (2 * e), 1, hy / (2 * e)] })
  }
  // as árvores: o bosque aceita quase todas; a clareira, poucas
  let feitas = 0
  for (let t = 0; t < nArv * 40 && feitas < nArv; t++) {
    const i = Math.floor(rnd() * p.n), lado = (rnd() < 0.5 ? -1 : 1) * (p.muro + 6 + rnd() * alc)
    const q = pontoLateral(p, i, lado), b = suave(M.bosque[0], M.bosque[1], g(q.x, q.y))
    if (rnd() > Math.max(M.solta, b)) continue
    if (evitar(q.x, q.y) || !longeDaPista(q.x, q.y, p.muro + 4)) continue
    const k = rnd() < M.formas[bioma][0] ? 0 : 1
    plantar(k, q.x, q.y, 0.7 + 0.45 * b + rnd() * 0.4) // no meio do bosque as maiores
    feitas++
  }
  // os arbustos: na borda do bosque e perto do muro (a transição do gramado para a mata)
  let arb = 0
  for (let t = 0; t < nArb * 40 && arb < nArb; t++) {
    const i = Math.floor(rnd() * p.n), lado = (rnd() < 0.5 ? -1 : 1) * (p.muro + 3 + rnd() * alc)
    const q = pontoLateral(p, i, lado), v = g(q.x, q.y)
    const borda = suave(M.borda[0], (M.borda[0] + M.borda[1]) / 2, v) * (1 - suave((M.borda[0] + M.borda[1]) / 2, M.borda[1] + 0.12, v))
    if (rnd() > Math.max(0.04, borda)) continue
    if (evitar(q.x, q.y) || !longeDaPista(q.x, q.y, p.muro + 2.5)) continue
    plantar(2, q.x, q.y, 0.6 + rnd() * 0.8)
    arb++
  }
  // as malhas: uma por forma, mais o tronco e a neve
  const malha = (geo: BufferGeometry, l: { m: Matrix4[]; c: Color[] }, mat: MeshLambertMaterial) => {
    if (!l.m.length) return null
    const im = new InstancedMesh(geo, mat, l.m.length)
    l.m.forEach((m, k) => { im.setMatrixAt(k, m); im.setColorAt(k, l.c[k]) })
    s.add(im)
    return im
  }
  const folha = () => new MeshLambertMaterial({ color: 0xffffff, flatShading: true })
  malha(new CylinderGeometry(0.2, 0.25, 1, 5, 1, true), troncos, new MeshLambertMaterial({ color: 0xffffff }))
  const copasM = formas.map((f, k) => malha(f.copa, lista[k], folha()))
  // a neve no alto do pinheiro (as mesmas matrizes, um pouco menor por cima de cada andar)
  if (neve && bioma === "pinheiro" && copasM[0]) {
    const capa = new InstancedMesh(mergeGeometries([
      // cada andar ganha um cone branco um pouco menor e mais alto: o verde fica só na beirada
      new ConeGeometry(2.0, 2.5, 7).translate(0, 0.42, 0), new ConeGeometry(1.56, 2.25, 7).translate(0, 2.1, 0), new ConeGeometry(1.04, 1.95, 7).translate(0, 3.55, 0),
    ])!, new MeshLambertMaterial({ color: 0xf3f6f9, emissive: 0x5a6068, flatShading: true }), lista[0].m.length)
    lista[0].m.forEach((m, k) => capa.setMatrixAt(k, m))
    s.add(capa)
  }
  return { arvores: feitas, arbustos: arb }
}
