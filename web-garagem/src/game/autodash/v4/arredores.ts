// AutoDash V4 — a vida em volta da pista (dono, 07/12: "não é criar coisas novas, é completar:
// telas de patrocinadores nos muros, arquibancadas, passar mais vida nos arredores").
// Placas no muro, arquibancadas por fora das curvas lentas com tendas atrás e postos de
// fiscal com bandeira. Tudo junto em poucas malhas (6 chamadas de desenho ao todo), montado
// uma vez. Só desenho: a física não vê nada daqui.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DoubleSide, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, Object3D, PlaneGeometry, RepeatWrapping, type Scene,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { type Altura, sorteio } from "./cenario-pecas"
import type { Ambiente } from "./ambiente"
import { naFrenteDasGaragens } from "./pit"
import { type Pista, pontoLateral } from "./pista"

/** Marcas das placas (inventadas ou da casa): texto, fundo, letra. */
export const PATROCINIOS = [
  ["AUTOHUB", "#111827", "#facc15"],
  ["PNEUS CARCARÁ", "#f8fafc", "#b91c1c"],
  ["AUTODASH", "#d11a2a", "#ffffff"],
  ["ÓLEO TORMENTA", "#1e3a8a", "#fde047"],
  ["CAFÉ DA SERRA", "#3f2a1d", "#fef3c7"],
  ["RÁDIO RETA", "#16a34a", "#ffffff"],
  ["ZEBRA SEGUROS", "#f8fafc", "#111827"],
  ["GARAGEM V4", "#7c3aed", "#ffffff"],
] as const

/** Placa no muro: comprimento (m), altura do pé e do topo (o muro tem 0,9 m) e curvatura máxima. */
export const PLACA_MURO = { comp: 12, vao: 2, pe: 0.12, topo: 0.8, curvatura: 1 / 120 }

/** Atlas das marcas: uma faixa por marca, de cima para baixo. */
function texPatrocinios(): CanvasTexture {
  const L = 512, A = 64, cv = document.createElement("canvas"); cv.width = L; cv.height = A * PATROCINIOS.length
  const x = cv.getContext("2d")!
  PATROCINIOS.forEach(([texto, fundo, cor], k) => {
    x.fillStyle = fundo; x.fillRect(0, k * A, L, A)
    x.fillStyle = cor; x.font = "bold 44px system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"
    const larg = x.measureText(texto).width
    if (larg > 470) x.font = `bold ${Math.floor(44 * 470 / larg)}px system-ui, sans-serif`
    x.fillText(texto, L / 2, k * A + A / 2 + 2)
    x.fillStyle = cor; x.fillRect(0, k * A, L, 3); x.fillRect(0, k * A + A - 3, L, 3) // filete em cima e embaixo
  })
  const t = new CanvasTexture(cv); t.generateMipmaps = false // sem mipmap a marca de cima não vaza para a de baixo
  return t
}

/**
 * Trechos do muro que levam placa: `comp` m seguidos sem curva forte, com `vao` m de muro à
 * mostra entre uma e outra. Devolve a amostra do começo, o lado e a marca de cada placa.
 */
export function placasDoMuro(p: Pista): { i: number; lado: number; marca: number }[] {
  const passo = p.comprimento / p.n, n = Math.round(PLACA_MURO.comp / passo), vao = Math.round(PLACA_MURO.vao / passo)
  const lista: { i: number; lado: number; marca: number }[] = []
  for (const lado of [1, -1]) {
    let marca = lado > 0 ? 0 : 3
    for (let i = 0; i + n < p.n;) {
      let reta = true
      for (let j = i; j <= i + n && reta; j++) if (Math.abs(p.k[j]) > PLACA_MURO.curvatura) reta = false
      if (!reta || naFrenteDasGaragens(p.pit, i * passo, lado, PLACA_MURO.comp) || naFrenteDasGaragens(p.pit, (i + n) * passo, lado)) { i += vao || 1; continue }
      lista.push({ i, lado, marca: marca++ % PATROCINIOS.length })
      i += n + vao
    }
  }
  return lista
}

/** As placas do muro numa malha só, coladas na face do muro virada para a pista. */
function malhaDasPlacas(p: Pista): Mesh | null {
  const placas = placasDoMuro(p)
  if (!placas.length) return null
  const passo = p.comprimento / p.n, n = Math.round(PLACA_MURO.comp / passo), N = PATROCINIOS.length
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  let v = 0
  for (const { i, lado, marca } of placas) {
    const d = lado * (p.muro - 0.04), v0 = 1 - (marca + 1) / N, v1 = 1 - marca / N
    for (let j = 0; j <= n; j++) {
      const k = (i + j) % p.n, q = pontoLateral(p, k, d), u = lado > 0 ? j / n : 1 - j / n // a letra lida de dentro da pista
      pos.push(q.x, p.z[k] + PLACA_MURO.pe, -q.y, q.x, p.z[k] + PLACA_MURO.topo, -q.y)
      uv.push(u, v0, u, v1)
      // a face da frente virada para a pista: de fora (outro trecho, atrás do muro) não se vê a letra espelhada
      if (j < n) idx.push(...(lado > 0 ? [v, v + 2, v + 1, v + 1, v + 2, v + 3] : [v, v + 1, v + 2, v + 1, v + 3, v + 2]))
      v += 2
    }
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2))
  g.setIndex(idx)
  return new Mesh(g, new MeshBasicMaterial({ map: texPatrocinios(), polygonOffset: true, polygonOffsetFactor: -1 }))
}

/** Textura de torcida: pontinhos coloridos em fileiras (a mesma ideia da arquibancada da reta). */
function texTorcida(): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 64
  const x = cv.getContext("2d")!, rnd = sorteio(77)
  x.fillStyle = "#5b6470"; x.fillRect(0, 0, 256, 64)
  const cores = ["#ef4444", "#facc15", "#3b82f6", "#f8fafc", "#22c55e", "#f97316", "#a855f7", "#111827"]
  for (let f = 0; f < 8; f++) for (let c = 0; c < 64; c++) {
    if (rnd() < 0.3) continue
    x.fillStyle = cores[Math.floor(rnd() * cores.length)]
    x.fillRect(c * 4 + 1, f * 8 + 1, 3, 5)
  }
  const t = new CanvasTexture(cv); t.wrapS = RepeatWrapping
  return t
}

export interface Lugar { x: number; y: number; z: number; rumo: number; comp: number; fundo: number }

/** Retângulo do lugar (comprimento ao longo de `rumo`, fundo para longe da pista) contém (x, y)? */
const dentro = (l: Lugar, x: number, y: number, folga: number) => {
  const dx = x - l.x, dy = y - l.y, c = Math.cos(l.rumo), s = Math.sin(l.rumo)
  const ao = dx * c + dy * s, lado = -dx * s + dy * c
  return Math.abs(ao) < l.comp / 2 + folga && Math.abs(lado) < l.fundo + folga
}

/**
 * Onde cabe arquibancada: por fora de cada curva lenta, de frente para a tangência, atrás da
 * brita e dos pneus. Só onde nenhum trecho da pista passa perto e nada do ambiente está.
 */
export function lugaresDeArquibancada(p: Pista, ocupado: (x: number, y: number) => boolean, alt: Altura): Lugar[] {
  const lista: Lugar[] = [], comp = 46, fundo = 12
  for (const c of p.curvas) {
    if (c.raio > 90 || c.nome.endsWith("(saída)")) continue
    const i = Math.floor((c.ini + c.fim) / 2), lado = -c.lado, d = p.muro + 7
    const base = pontoLateral(p, i, lado * d)
    // o eixo da arquibancada é a tangente da pista ali; o fundo cresce para longe dela
    const rumo = p.rumo[i]
    let cabe = true
    for (let a = -comp / 2; a <= comp / 2 && cabe; a += 4) for (const f of [0, fundo / 2, fundo]) {
      const x = base.x + Math.cos(rumo) * a - Math.sin(rumo) * lado * f, y = base.y + Math.sin(rumo) * a + Math.cos(rumo) * lado * f
      if (ocupado(x, y)) { cabe = false; break }
      for (let j = 0; j < p.n && cabe; j += 3) if ((p.x[j] - x) ** 2 + (p.y[j] - y) ** 2 < (p.muro + 4) ** 2) cabe = false
    }
    if (!cabe || lista.some((l) => Math.hypot(l.x - base.x, l.y - base.y) < comp + 10)) continue
    // o centro do retângulo (para o "dentro") fica no meio do fundo
    const cx = base.x - Math.sin(rumo) * lado * fundo / 2, cy = base.y + Math.cos(rumo) * lado * fundo / 2
    lista.push({ x: cx, y: cy, z: Math.min(alt(base.x, base.y), p.z[i]), rumo: rumo + (lado > 0 ? Math.PI : 0), comp, fundo: fundo / 2 })
  }
  return lista
}

/** Uma arquibancada em peças (concreto, torcida, cobertura), já no lugar. */
function pecasDaArquibancada(l: Lugar, comp: number): { concreto: BufferGeometry[]; gente: BufferGeometry[]; teto: BufferGeometry[] } {
  const degraus = 7, alto = degraus * 0.9 + 3
  const m = new Matrix4().makeRotationY(l.rumo).setPosition(0, 0, 0)
  // a frente (degrau de baixo) fica no meio do retângulo menos meio fundo: +z para longe da pista
  const mover = (g: BufferGeometry) => g.translate(0, 0, -l.fundo).applyMatrix4(m).translate(l.x, l.z - 0.3, -l.y)
  const concreto: BufferGeometry[] = [], gente: BufferGeometry[] = []
  for (let d = 0; d < degraus; d++) (d % 2 ? concreto : gente).push(mover(new BoxGeometry(comp, 0.9, 1.5).translate(0, 0.75 + d * 0.9, d * 1.5)))
  concreto.push(mover(new BoxGeometry(comp, alto, 0.4).translate(0, alto / 2, degraus * 1.5)))
  for (let x = -comp / 2 + 3; x < comp / 2; x += 10) concreto.push(mover(new BoxGeometry(0.3, alto, 0.3).translate(x, alto / 2, -0.3)))
  const teto = [mover(new BoxGeometry(comp + 1, 0.3, degraus * 1.5 + 2).rotateX(-0.08).translate(0, alto, degraus * 0.75))]
  return { concreto, gente, teto }
}

/** Tendas de bico atrás das arquibancadas (o paddock dos patrocinadores). */
function tendas(lugares: Lugar[], ocupado: (x: number, y: number) => boolean, p: Pista, alt: Altura): InstancedMesh | null {
  const rnd = sorteio(909), pontos: { x: number; y: number; z: number; rumo: number; esc: number }[] = []
  for (const l of lugares) {
    // atrás do fundo, ao longo do comprimento
    const fx = Math.sin(l.rumo), fy = -Math.cos(l.rumo) // +z local no mundo (x, y)
    for (let k = 0; k < 4; k++) {
      const a = (k - 1.5) * 10 + (rnd() - 0.5) * 3, f = l.fundo + 9 + rnd() * 6
      const x = l.x + Math.cos(-l.rumo) * a + fx * f, y = l.y - Math.sin(-l.rumo) * a + fy * f
      if (ocupado(x, y)) continue
      let longe = true
      for (let j = 0; j < p.n && longe; j += 4) if ((p.x[j] - x) ** 2 + (p.y[j] - y) ** 2 < (p.muro + 6) ** 2) longe = false
      if (longe) pontos.push({ x, y, z: alt(x, y), rumo: l.rumo + (rnd() - 0.5) * 0.3, esc: 0.9 + rnd() * 0.3 })
    }
  }
  if (!pontos.length) return null
  const g = mergeGeometries([
    new ConeGeometry(2.6, 1.6, 4).rotateY(Math.PI / 4).translate(0, 3.0, 0), // telhado de bico
    ...[[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]].map(([x, z]) => new CylinderGeometry(0.06, 0.06, 2.2, 5).translate(x, 1.1, z)),
  ])!
  const m = new InstancedMesh(g, new MeshLambertMaterial({ color: 0xffffff }), pontos.length)
  const cores = [0xf8fafc, 0xd11a2a, 0xfacc15, 0x1d5fd6, 0x16a34a], o = new Object3D(), c = new Color()
  pontos.forEach((q, k) => {
    o.position.set(q.x, q.z, -q.y); o.rotation.set(0, q.rumo, 0); o.scale.setScalar(q.esc); o.updateMatrix()
    m.setMatrixAt(k, o.matrix); m.setColorAt(k, c.setHex(cores[k % cores.length]))
  })
  return m
}

/** Postos de fiscal: cabine laranja com teto branco e bandeira, atrás do muro, alternando os lados. */
function postos(p: Pista, ocupado: (x: number, y: number) => boolean, alt: Altura): Mesh | null {
  const partes: BufferGeometry[] = [], c = new Color()
  const pinta = (g: BufferGeometry, cor: number) => {
    const n = g.getAttribute("position").count, cs = new Float32Array(n * 3); c.setHex(cor)
    for (let k = 0; k < n; k++) { cs[3 * k] = c.r; cs[3 * k + 1] = c.g; cs[3 * k + 2] = c.b }
    g.setAttribute("color", new BufferAttribute(cs, 3)); return g.toNonIndexed()
  }
  const passo = p.comprimento / p.n, cada = Math.round(260 / passo)
  let lado = 1
  for (let i = Math.round(120 / passo); i < p.n - cada / 2; i += cada, lado = -lado) {
    const q = pontoLateral(p, i, lado * (p.muro + 2.2))
    if (ocupado(q.x, q.y)) continue
    let longe = true
    for (let j = 0; j < p.n && longe; j += 3) if ((p.x[j] - q.x) ** 2 + (p.y[j] - q.y) ** 2 < (p.muro + 1.2) ** 2) longe = false
    if (!longe) continue
    const z = Math.min(alt(q.x, q.y), p.z[i]) - 0.3, m = new Matrix4().makeRotationY(p.rumo[i]).setPosition(q.x, z, -q.y)
    partes.push(
      pinta(new BoxGeometry(1.8, 2.3, 1.6).translate(0, 1.15, 0), 0xf97316),
      pinta(new BoxGeometry(2.2, 0.15, 2.0).translate(0, 2.4, 0), 0xf8fafc),
      pinta(new BoxGeometry(1.82, 0.5, 1.62).translate(0, 1.6, 0), 0x1f2937), // janela em volta
      pinta(new CylinderGeometry(0.04, 0.04, 2.2, 5).translate(0.8, 3.4, 0), 0xd1d5db),
      pinta(new PlaneGeometry(0.9, 0.6).translate(1.25, 4.15, 0), [0xfacc15, 0x1d5fd6, 0xf8fafc][Math.trunc(i / cada) % 3]),
    )
    for (let k = partes.length - 5; k < partes.length; k++) partes[k].applyMatrix4(m)
  }
  if (!partes.length) return null
  return new Mesh(mergeGeometries(partes)!, new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }))
}

/**
 * Monta os arredores. `ocupado` é o que o ambiente e o cenário já usam (rio, prédios, mar,
 * boxes); devolve as áreas que ele próprio ocupou, para as árvores não nascerem dentro.
 */
export function montarArredores(s: Scene, p: Pista, amb: Ambiente, alt: Altura, ocupado: (x: number, y: number) => boolean): (x: number, y: number) => boolean {
  // na rodovia não tem placa no muro nem posto de fiscal (é estrada, não autódromo)
  const placas = amb.rodovia ? null : malhaDasPlacas(p)
  if (placas) s.add(placas)
  const lugares = amb.boxes === false ? [] : lugaresDeArquibancada(p, ocupado, alt)
  if (lugares.length) {
    const concreto: BufferGeometry[] = [], gente: BufferGeometry[] = [], teto: BufferGeometry[] = []
    for (const l of lugares) { const a = pecasDaArquibancada(l, l.comp); concreto.push(...a.concreto); gente.push(...a.gente); teto.push(...a.teto) }
    const tex = texTorcida(); tex.repeat.set(lugares[0].comp / 40, 1)
    s.add(
      new Mesh(mergeGeometries(concreto)!, new MeshLambertMaterial({ color: 0x9aa1a9 })),
      new Mesh(mergeGeometries(gente)!, new MeshLambertMaterial({ map: tex })),
      new Mesh(mergeGeometries(teto)!, new MeshLambertMaterial({ color: 0xe5e7eb })),
    )
  }
  const usado = (x: number, y: number) => ocupado(x, y) || lugares.some((l) => dentro(l, x, y, 3))
  const t = amb.boxes === false ? null : tendas(lugares, usado, p, alt)
  if (t) s.add(t)
  const f = amb.rodovia ? null : postos(p, usado, alt)
  if (f) s.add(f)
  // árvores: longe das arquibancadas e das tendas atrás delas
  return (x, y) => lugares.some((l) => dentro(l, x, y, 18))
}
