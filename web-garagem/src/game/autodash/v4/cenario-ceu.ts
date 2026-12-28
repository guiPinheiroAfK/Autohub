// AutoDash V4 — o que fica longe: céu, estrelas, lua, nuvens, balões, morros e a cidade no horizonte.
import {
  BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, ConeGeometry, DoubleSide, IcosahedronGeometry, Float32BufferAttribute, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, Points, PointsMaterial, SphereGeometry,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import type { Ambiente } from "./ambiente"
import { sorteio } from "./cenario-pecas"

/** Céu: esfera por dentro com degradê do horizonte ao zênite. */
export function ceu(raio: number, amb: Ambiente): Mesh {
  const g = new SphereGeometry(raio, 32, 16)
  const pos = g.getAttribute("position"), cores = new Float32Array(pos.count * 3)
  const a = new Color(amb.horizonte), b = new Color(amb.zenite), c = new Color()
  for (let i = 0; i < pos.count; i++) {
    const h = Math.max(0, pos.getY(i) / raio)
    c.copy(a).lerp(b, Math.pow(h, 0.6))
    cores.set([c.r, c.g, c.b], i * 3)
  }
  g.setAttribute("color", new BufferAttribute(cores, 3))
  return new Mesh(g, new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false, depthWrite: false }))
}

/** Anel de morros baixos no horizonte, em duas camadas (a de trás mais clara). */
/**
 * O pé do morro (dono, 16/12: "o fundo fundo é aquele verde plano eterno"): sem ele o morro era
 * uma parede em pé no fim do plano. Com `pe`, o morro desce até o chão numa rampa de `pe.largura`
 * metros, da cor `pe.cor` embaixo (a do chão já com a névoa daquela distância) à do morro em
 * cima, e tem costas (cai um pouco depois do cume): visto de longe, o plano sobe e vira morro.
 */
export interface PeDoMorro { cor: number; largura: number }

export function morros(cx: number, cy: number, raio: number, cor: number, alt: number, semente: number, aspero = 0, predios = false, pe?: PeDoMorro, chapada = false): Mesh {
  if (predios) return skyline(cx, cy, raio, cor, alt, semente)
  if (pe) { const m = morrosComPe(cx, cy, raio, cor, alt, semente, aspero, pe, chapada); m.name = "morros"; return m }
  const rnd = sorteio(semente), N = aspero > 0 ? 180 : 96
  const alturas = Array.from({ length: N }, () => rnd())
  // suaviza: morro; com `aspero`, mistura picos (serra)
  const h = alturas.map((_, i) => {
    const suave = (alturas[(i + N - 1) % N] + 2 * alturas[i] + alturas[(i + 1) % N]) / 4
    const onda = 0.5 + 0.5 * Math.sin((i / N) * Math.PI * 2 * 5 + semente) // cadeias de montanha
    return suave * (1 - aspero) + aspero * (0.55 * onda + 0.45 * Math.pow(alturas[i], 1.6))
  })
  if (chapada) achatar(h, semente)
  const pos: number[] = [], idx: number[] = []
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * Math.PI * 2, k = i % N
    const x = cx + Math.cos(t) * raio, z = -(cy + Math.sin(t) * raio)
    pos.push(x, -5, z, x, alt * (0.35 + h[k] * 1.1), z)
    if (i < N) { const v = i * 2; idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2) }
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3))
  g.setIndex(idx)
  const m = new Mesh(g, new MeshBasicMaterial({ color: cor, side: DoubleSide, fog: false }))
  m.name = "morros" // rayleigh.ts acha os morros pelo nome
  return m
}

/**
 * As chapadas (Sertão): onde uma onda lenta passa do meio o morro vira mesa, de topo plano e
 * paredes em pé; no resto, só um pé baixo. Muda o perfil `h` no lugar.
 */
function achatar(h: number[], semente: number) {
  const N = h.length
  for (let i = 0; i < N; i++) {
    const lenta = 0.5 + 0.5 * Math.sin((i / N) * Math.PI * 2 * 4 + semente * 1.7) * Math.cos((i / N) * Math.PI * 2 * 1.5 + semente)
    const v = 0.65 * lenta + 0.35 * h[i], t = Math.min(1, Math.max(0, (v - 0.47) / 0.06))
    const mesa = t * t * (3 - 2 * t)
    h[i] = 0.12 * h[i] + mesa * (0.8 + 0.06 * Math.sin(i * 0.9))
  }
}

function morrosComPe(cx: number, cy: number, raio: number, cor: number, alt: number, semente: number, aspero: number, pe: PeDoMorro, chapada = false): Mesh {
  const rnd = sorteio(semente), N = aspero > 0 ? 180 : 96
  const alturas = Array.from({ length: N }, () => rnd())
  const h = alturas.map((_, i) => {
    const suave = (alturas[(i + N - 1) % N] + 2 * alturas[i] + alturas[(i + 1) % N]) / 4
    const onda = 0.5 + 0.5 * Math.sin((i / N) * Math.PI * 2 * 5 + semente)
    return suave * (1 - aspero) + aspero * (0.55 * onda + 0.45 * Math.pow(alturas[i], 1.6))
  })
  if (chapada) achatar(h, semente)
  // quatro anéis: o pé no chão, o meio da encosta, o cume e as costas
  const base = new Color(pe.cor), topo = new Color(cor), c = new Color()
  const aneis: { r: number; y: (k: number) => number; t: number }[] = [
    { r: raio - pe.largura, y: () => -2, t: 0 },
    { r: raio - pe.largura * 0.45, y: (k) => alt * (0.35 + h[k] * 1.1) * 0.42, t: 0.55 },
    { r: raio, y: (k) => alt * (0.35 + h[k] * 1.1), t: 1 },
    { r: raio + pe.largura * 0.6, y: (k) => alt * (0.35 + h[k] * 1.1) * 0.75, t: 1 },
  ]
  const pos: number[] = [], cores: number[] = [], idx: number[] = [], A = aneis.length
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * Math.PI * 2, k = i % N
    // o pé ondula um pouco (os morros não começam todos na mesma linha)
    const recua = 1 + 0.06 * Math.sin(t * 7 + semente) * (pe.largura / raio)
    for (const a of aneis) {
      const r = a === aneis[0] ? a.r * recua : a.r
      pos.push(cx + Math.cos(t) * r, a.y(k), -(cy + Math.sin(t) * r))
      c.copy(base).lerp(topo, a.t); cores.push(c.r, c.g, c.b)
    }
    if (i < N) for (let a = 0; a < A - 1; a++) { const v = i * A + a, w = v + A; idx.push(v, w, v + 1, v + 1, w, w + 1) }
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute("color", new BufferAttribute(new Float32Array(cores), 3))
  g.setIndex(idx)
  return new Mesh(g, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, fog: false }))
}

/** Horizonte de cidade: blocos de alturas sorteadas em degraus, com algumas torres. */
function skyline(cx: number, cy: number, raio: number, cor: number, alt: number, semente: number): Mesh {
  const rnd = sorteio(semente), pos: number[] = [], idx: number[] = []
  let t = 0, v = 0
  while (t < Math.PI * 2) {
    const larg = (0.006 + rnd() * 0.02) * Math.PI * 2, t2 = Math.min(Math.PI * 2, t + larg)
    const h = alt * (rnd() < 0.12 ? 1.2 + rnd() * 1.3 : 0.25 + rnd() * 0.8)
    for (const a of [t, t2]) { const x = cx + Math.cos(a) * raio, z = -(cy + Math.sin(a) * raio); pos.push(x, -5, z, x, h, z) }
    idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2)
    v += 4; t = t2
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3))
  g.setIndex(idx)
  return new Mesh(g, new MeshBasicMaterial({ color: cor, side: DoubleSide, fog: false }))
}

/** Estrelas: pontos no alto do céu, presos à esfera do céu (andam com a câmera). Uma chamada. */
export function estrelas(raio: number): Points {
  const rnd = sorteio(301), pos: number[] = []
  for (let k = 0; k < 700; k++) {
    const t = rnd() * Math.PI * 2, h = 0.12 + Math.pow(rnd(), 0.7) * 0.88 // mais perto do zênite que do horizonte
    const r = Math.sqrt(1 - h * h)
    pos.push(Math.cos(t) * r * raio, h * raio, Math.sin(t) * r * raio)
  }
  const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(pos, 3))
  const m = new Points(g, new PointsMaterial({ color: 0xdfe6ff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85, depthWrite: false }))
  m.renderOrder = -1
  return m
}

/** Nuvens: bolas brancas achatadas, em grupos. */
export function nuvens(cx: number, cy: number, raio: number, amb: Ambiente): InstancedMesh {
  const rnd = sorteio(91), N = 70
  const m = new InstancedMesh(new IcosahedronGeometry(1, 1), new MeshBasicMaterial({ color: amb.nuvem, fog: false, transparent: true, opacity: 0.92 }), N)
  const o = new Object3D()
  let k = 0
  for (let n = 0; n < amb.nuvens; n++) {
    const t = rnd() * Math.PI * 2, d = raio * (0.6 + rnd() * 1.4), y = 260 + rnd() * 160
    const x = cx + Math.cos(t) * d, z = -(cy + Math.sin(t) * d)
    for (let q = 0; q < 5 && k < N; q++, k++) {
      const s = 30 + rnd() * 40
      o.position.set(x + (rnd() - 0.5) * 120, y + rnd() * 15, z + (rnd() - 0.5) * 60)
      o.scale.set(s * 1.6, s * 0.45, s)
      o.updateMatrix(); m.setMatrixAt(k, o.matrix)
    }
  }
  m.count = k
  return m
}

/** Balões de ar quente parados ao longe (gota: esfera e cone), coloridos. Uma chamada. */
export function baloes(cx: number, cy: number, raio: number): InstancedMesh {
  const rnd = sorteio(515), N = 6
  const gota = mergeGeometries([new SphereGeometry(1, 12, 8).scale(1, 1.15, 1), new ConeGeometry(0.72, 1.3, 12).rotateX(Math.PI).translate(0, -1.25, 0), new BoxGeometry(0.3, 0.25, 0.3).translate(0, -2.1, 0)])!
  const m = new InstancedMesh(gota, new MeshLambertMaterial({ color: 0xffffff, flatShading: true }), N)
  const cores = [0xe23b3b, 0xf5c518, 0x2f7fd6, 0x18a39a, 0xf07b2a, 0x9333ea], o = new Object3D(), c = new Color()
  for (let k = 0; k < N; k++) {
    const t = rnd() * Math.PI * 2, d = raio + 250 + rnd() * 450
    o.position.set(cx + Math.cos(t) * d, 90 + rnd() * 140, -(cy + Math.sin(t) * d)); o.scale.setScalar(9 + rnd() * 5); o.updateMatrix()
    m.setMatrixAt(k, o.matrix); m.setColorAt(k, c.setHex(cores[k % cores.length]))
  }
  return m
}

/** A lua, na direção da luz da noite, com o brilho em volta; presa ao céu como as estrelas. */
export function lua(raio: number, sol: readonly [number, number, number]): Points {
  const cv = document.createElement("canvas"); cv.width = cv.height = 128
  const x = cv.getContext("2d")!, g = x.createRadialGradient(64, 64, 20, 64, 64, 64)
  g.addColorStop(0, "rgba(190,205,255,.5)"); g.addColorStop(1, "rgba(190,205,255,0)")
  x.fillStyle = g; x.fillRect(0, 0, 128, 128)
  x.fillStyle = "#eef1fb"; x.beginPath(); x.arc(64, 64, 24, 0, 7); x.fill()
  x.fillStyle = "rgba(150,160,190,.45)"
  for (const [a, b, r] of [[56, 56, 6], [72, 62, 4], [62, 74, 5], [75, 76, 3], [52, 70, 3]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill() }
  // mais baixa que a luz dela: assim aparece no alto da tela de quem dirige
  const l = Math.hypot(sol[0], sol[2]) || 1, e = 0.3, c = Math.cos(e) * raio
  const geo = new BufferGeometry(); geo.setAttribute("position", new Float32BufferAttribute([sol[0] / l * c, Math.sin(e) * raio, sol[2] / l * c], 3))
  const m = new Points(geo, new PointsMaterial({ map: new CanvasTexture(cv), size: 460, sizeAttenuation: true, fog: false, transparent: true, depthWrite: false }))
  m.renderOrder = -1; m.frustumCulled = false
  return m
}
