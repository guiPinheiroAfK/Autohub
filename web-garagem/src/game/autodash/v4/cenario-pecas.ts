// AutoDash V4 — peças que os cenários dividem: sombras pintadas, arquibancada, boxes, placas,
// fitas no chão, texturas de ruído e lâmpadas.
import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, DoubleSide, Group, Float32BufferAttribute, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, PlaneGeometry, Points, PointsMaterial, Quaternion, RepeatWrapping, type Scene, Vector3,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import type { Pista } from "./pista"
import type { Ambiente } from "./ambiente"

/** Altura do chão no ponto (x, y) (terreno.ts); sem relevo, zero. */
export type Altura = (x: number, y: number) => number

/**
 * Sombra pintada no chão (estudo 05-sombras-visual.md, passos 2 e 3): uma elipse escura de
 * borda macia, deitada no chão. Sem shadow map: todas viram uma `InstancedMesh` só.
 * (x, y) da física, `z` a altura; `larg` ao longo do eixo x local (que `angulo` gira em
 * torno do alto) e `comp` ao longo do z local; `normal` (Three) inclina com o terreno.
 */
export interface Mancha { x: number; y: number; z: number; larg: number; comp: number; angulo: number; normal?: [number, number, number] }

/**
 * Para onde a sombra cai no chão (Three: x, z), para longe do sol, quanto ela anda por
 * metro de altura do que a faz, e o `angulo` que põe o eixo x local nessa direção.
 */
export function direcaoDaSombra(sol: readonly [number, number, number]) {
  const hz = Math.hypot(sol[0], sol[2]) || 1, dx = -sol[0] / hz, dz = -sol[2] / hz
  return { dx, dz, porMetro: hz / Math.max(sol[1], 1), angulo: Math.atan2(-dz, dx) }
}

/** Quão escura a sombra pintada fica: acompanha a força do sol (névoa e noite apagam). */
export const opacidadeDaSombra = (amb: Ambiente) => 0.6 * Math.min(1, Math.max(0.3, amb.sol.forca / 1.6)) * (amb.escuro ? 0.55 : 1)

/** Todas as manchas numa malha só (uma chamada de desenho). */
export function malhaDeManchas(lista: Mancha[], opacidade: number): InstancedMesh {
  const mat = new MeshBasicMaterial({ map: texMancha(), color: 0x0b140d, transparent: true, opacity: opacidade, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })
  const m = new InstancedMesh(new CircleGeometry(1, 20).rotateX(-Math.PI / 2), mat, Math.max(1, lista.length))
  const o = new Object3D(), alto = new Vector3(0, 1, 0), n = new Vector3(), q = new Quaternion()
  lista.forEach((c, k) => {
    o.position.set(c.x, c.z, -c.y)
    o.quaternion.setFromAxisAngle(alto, c.angulo)
    if (c.normal) { n.set(...c.normal).normalize(); o.quaternion.premultiply(q.setFromUnitVectors(alto, n)) }
    o.scale.set(c.larg / 2, 1, c.comp / 2)
    o.updateMatrix(); m.setMatrixAt(k, o.matrix)
  })
  m.count = lista.length
  m.renderOrder = -1 // no chão, antes da sombra dos carros (como a linha)
  return m
}

/** Mancha que escurece no meio e some na borda. */
function texMancha(): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = cv.height = 64
  const x = cv.getContext("2d")!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.55, "rgba(255,255,255,0.75)"); g.addColorStop(1, "rgba(255,255,255,0)")
  x.fillStyle = g; x.fillRect(0, 0, 64, 64)
  return new CanvasTexture(cv)
}

/** Gerador com semente: o cenário sai igual em toda visita. */
export function sorteio(semente: number) {
  let s = semente
  return () => ((s = (s * 16807) % 2147483647) / 2147483647)
}

/** Centro e raio da pista (para pôr o horizonte em volta dela). */
export function caixa(p: Pista) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (let i = 0; i < p.n; i++) { x0 = Math.min(x0, p.x[i]); x1 = Math.max(x1, p.x[i]); y0 = Math.min(y0, p.y[i]); y1 = Math.max(y1, p.y[i]) }
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, raio: Math.hypot(x1 - x0, y1 - y0) / 2 }
}

/** O ponto (x, y) está longe de todo trecho da pista? */
export function livre(p: Pista, x: number, y: number, folga: number) {
  for (let j = 0; j < p.n; j += 3) if ((p.x[j] - x) ** 2 + (p.y[j] - y) ** 2 < folga * folga) return false
  return true
}

/** Textura de torcida: pontinhos coloridos em fileiras. */
function texTorcida(): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 64
  const x = cv.getContext("2d")!, rnd = sorteio(5)
  x.fillStyle = "#5b6470"; x.fillRect(0, 0, 256, 64)
  const cores = ["#ef4444", "#facc15", "#3b82f6", "#f8fafc", "#22c55e", "#f97316", "#a855f7", "#111827"]
  for (let f = 0; f < 8; f++) for (let c = 0; c < 64; c++) {
    if (rnd() < 0.18) continue
    x.fillStyle = cores[Math.floor(rnd() * cores.length)]
    x.fillRect(c * 4 + 1, f * 8 + 1, 3, 5)
  }
  return new CanvasTexture(cv)
}

/** Arquibancada de degraus com torcida e cobertura, ao longo de `comp` metros (a reta de arrancada também usa). */
export function arquibancada(comp: number): Group {
  const g = new Group(), degraus = 8
  const concreto = new MeshLambertMaterial({ color: 0x9aa1a9 })
  const torcida = texTorcida(); torcida.repeat.set(comp / 40, 1); torcida.wrapS = RepeatWrapping
  const gente = new MeshLambertMaterial({ map: torcida })
  // as peças de cada material juntas numa geometria (poucas chamadas de desenho)
  const deConcreto: BufferGeometry[] = [], deGente: BufferGeometry[] = []
  for (let d = 0; d < degraus; d++) (d % 2 ? deConcreto : deGente).push(new BoxGeometry(comp, 0.9, 1.4).translate(0, 0.45 + d * 0.9, d * 1.4))
  const alto = degraus * 0.9 + 3
  deConcreto.push(new BoxGeometry(comp, alto, 0.4).translate(0, alto / 2, degraus * 1.4))
  for (let x = -comp / 2 + 5; x < comp / 2; x += 15) deConcreto.push(new BoxGeometry(0.3, alto, 0.3).translate(x, alto / 2, -0.4))
  g.add(new Mesh(mergeGeometries(deConcreto)!, concreto), new Mesh(mergeGeometries(deGente)!, gente))
  const teto = new Mesh(new BoxGeometry(comp, 0.3, degraus * 1.4 + 2), new MeshLambertMaterial({ color: 0xe5e7eb })); teto.position.set(0, alto, degraus * 0.7)
  teto.rotation.x = -0.08
  g.add(teto)
  return g
}

/** Prédio dos boxes: bloco comprido com portas de garagem e uma faixa de vidro. */
export function boxes(comp: number): Group {
  const g = new Group()
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 64
  const x = cv.getContext("2d")!
  x.fillStyle = "#e5e7eb"; x.fillRect(0, 0, 256, 64)
  for (let i = 0; i < 4; i++) { x.fillStyle = "#374151"; x.fillRect(i * 64 + 8, 18, 48, 46); x.fillStyle = "#4b5563"; for (let l = 0; l < 6; l++) x.fillRect(i * 64 + 8, 20 + l * 7, 48, 2) }
  x.fillStyle = "#1d4ed8"; x.fillRect(0, 0, 256, 10)
  const t = new CanvasTexture(cv); t.wrapS = RepeatWrapping; t.repeat.set(comp / 24, 1)
  const frente = new Mesh(new PlaneGeometry(comp, 6), new MeshLambertMaterial({ map: t })); frente.position.set(0, 3, -0.01)
  frente.rotation.y = Math.PI // de frente para a pista (-z)
  const bloco = new Mesh(new BoxGeometry(comp, 6, 14), new MeshLambertMaterial({ color: 0xd1d5db })); bloco.position.set(0, 3, 7)
  const vidro = new Mesh(new BoxGeometry(comp, 2.4, 10), new MeshLambertMaterial({ color: 0x1f2937 })); vidro.position.set(0, 7.2, 7)
  const laje = new Mesh(new BoxGeometry(comp + 2, 0.4, 16), new MeshLambertMaterial({ color: 0xf3f4f6 })); laje.position.set(0, 8.6, 7)
  g.add(bloco, frente, vidro, laje)
  return g
}

/** Material da placa de patrocínio (só marcas da casa). */
export function matOutdoor(texto: string, fundo: string, cor: string): MeshBasicMaterial {
  const cv = document.createElement("canvas"); cv.width = 512; cv.height = 96
  const x = cv.getContext("2d")!
  x.fillStyle = fundo; x.fillRect(0, 0, 512, 96)
  x.fillStyle = cor; x.font = "bold 64px system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"
  // nome longo (a faixa da passarela leva o nome da pista) encolhe para caber
  const larg = x.measureText(texto).width
  if (larg > 480) x.font = `bold ${Math.floor(64 * 480 / larg)}px system-ui, sans-serif`
  x.fillText(texto, 256, 52)
  return new MeshBasicMaterial({ map: new CanvasTexture(cv), side: DoubleSide })
}

/** Uma placa de patrocínio solta (a faixa da passarela). */
export const outdoor = (texto: string, fundo: string, cor: string) => new Mesh(new PlaneGeometry(10, 1.9), matOutdoor(texto, fundo, cor))

/** Lado de fora do circuito (a volta gira para a esquerda: o de dentro é a esquerda). */
export function fora(p: Pista) { return p.def.pecas.reduce((s, q) => s + (q.tipo === "arco" ? q.graus : 0), 0) > 0 ? -1 : 1 }

/** Textura de faixas com ruído, para água e pedra. */
export function texRuido(base: string, claro: string, escuro: string, semente: number, riscos = false): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = cv.height = 128
  const x = cv.getContext("2d")!, rnd = sorteio(semente)
  x.fillStyle = base; x.fillRect(0, 0, 128, 128)
  for (let k = 0; k < 900; k++) {
    x.fillStyle = rnd() > 0.5 ? claro : escuro
    if (riscos) x.fillRect(rnd() * 128, rnd() * 128, 1, 6 + rnd() * 18) // ao longo da correnteza (v)
    else x.fillRect(rnd() * 128, rnd() * 128, 2, 2)
  }
  const t = new CanvasTexture(cv); t.wrapS = t.wrapT = RepeatWrapping
  return t
}

/** Estica as duas pontas de uma linha na direção em que já iam, enquanto longe da pista. */
export function estender(p: Pista, l: { x: number; y: number }[], ate: number) {
  if (l.length < 2) return l
  const { cx, cy } = caixa(p)
  const ponta = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, x = b.x, y = b.y
    dx /= d; dy /= d
    const novos: { x: number; y: number }[] = []
    for (let m = 0; m < ate; m += 12) {
      // vai virando para longe do circuito, como um rio que desce da serra
      const ox = x - cx, oy = y - cy, od = Math.hypot(ox, oy) || 1
      dx += 0.12 * ox / od; dy += 0.12 * oy / od; d = Math.hypot(dx, dy); dx /= d; dy /= d
      x += dx * 12; y += dy * 12
      if (!livre(p, x, y, p.muro + 18)) break
      novos.push({ x, y })
    }
    return novos
  }
  const antes = ponta(l[1], l[0]).reverse(), depois = ponta(l[l.length - 2], l[l.length - 1])
  return [...antes, ...l, ...depois]
}

/** Fita de largura `larg` ao longo de uma linha (rio e margens), `y` m acima do chão. */
export function fita(l: { x: number; y: number }[], larg: number, y: number, alt: Altura): BufferGeometry {
  const pos: number[] = [], idx: number[] = [], uv: number[] = []
  let s = 0
  for (let k = 0; k < l.length; k++) {
    const a = l[Math.max(0, k - 1)], b = l[Math.min(l.length - 1, k + 1)]
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1
    const ox = -dy / d * larg / 2, oy = dx / d * larg / 2
    if (k) s += Math.hypot(l[k].x - l[k - 1].x, l[k].y - l[k - 1].y)
    // a água fica plana de margem a margem: a altura do meio do leito
    const h = alt(l[k].x, l[k].y) + y
    pos.push(l[k].x + ox, h, -(l[k].y + oy), l[k].x - ox, h, -(l[k].y - oy))
    uv.push(0, s / 8, 2, s / 8)
    if (k) { const n = k * 2; idx.push(n - 2, n, n - 1, n - 1, n, n + 1) }
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2))
  g.setIndex(idx); g.computeVertexNormals()
  return g
}

/** Uma lâmpada no ar e a mancha de luz dela no chão (coordenadas do Three; `raio` do chão em m). */
export interface Lampada { x: number; y: number; z: number; cor: number }

export interface PocaDeLuz extends Lampada { raio: number }

/** Todas as lâmpadas de uma vez: o chão claro embaixo e o brilho no ar (duas chamadas). */
export function acenderLampadas(s: Scene, lampadas: readonly Lampada[], pocas: readonly PocaDeLuz[]) {
  if (!lampadas.length) return
  const halo = texHalo(), cor = new Color(), o = new Object3D()
  const chao = new InstancedMesh(new CircleGeometry(1, 20).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: halo, transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false }), pocas.length)
  chao.renderOrder = -1 // no chão, antes da sombra dos carros (como a linha)
  pocas.forEach((q, k) => { o.position.set(q.x, q.y, q.z); o.scale.set(q.raio, 1, q.raio); o.updateMatrix(); chao.setMatrixAt(k, o.matrix); chao.setColorAt(k, cor.setHex(q.cor)) })
  const g = new BufferGeometry()
  g.setAttribute("position", new Float32BufferAttribute(lampadas.flatMap((q) => [q.x, q.y, q.z]), 3))
  g.setAttribute("color", new Float32BufferAttribute(lampadas.flatMap((q) => cor.setHex(q.cor).toArray()), 3))
  s.add(chao, new Points(g, new PointsMaterial({ map: halo, vertexColors: true, size: 4.5, sizeAttenuation: true, transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false })))
}

/** Mancha redonda que some para a borda (luz do poste no chão e halo da lâmpada). */
export function texHalo(): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = cv.height = 64
  const x = cv.getContext("2d")!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.35, "rgba(255,255,255,0.45)"); g.addColorStop(1, "rgba(255,255,255,0)")
  x.fillStyle = g; x.fillRect(0, 0, 64, 64)
  return new CanvasTexture(cv)
}
