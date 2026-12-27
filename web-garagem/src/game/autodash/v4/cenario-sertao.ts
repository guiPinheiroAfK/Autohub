// AutoDash V4 — o cenário do Sertão (estudo 15-sertao.md): o açude ao lado da Reta do Açude,
// lajedos (pedras grandes e redondas), mandacarus e xique-xiques, cata-ventos, casas de taipa
// com cerca de pau e bodes soltos perto delas.
//
// Tudo instanciado: uma chamada de desenho por tipo de peça (11 no total), qualquer que seja o
// tamanho da pista. A estação e o tempo mudam o açude (baixo na seca, cheio na chuva,
// congelado na neve).
import {
  BoxGeometry, BufferGeometry, CircleGeometry, Color, CylinderGeometry, IcosahedronGeometry, InstancedMesh, Mesh, MeshLambertMaterial, Object3D, RingGeometry, type Scene,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { COPAS_CAATINGA } from "./ambiente"
import type { Clima } from "./clima"
import { type Pista, pontoLateral } from "./pista"
import { type Altura, type Mancha, direcaoDaSombra, fora, livre, sorteio, texRuido } from "./cenario-pecas"
import { Lote, MOV, PECAS, type VidaDaTerra, malhaViva, materialVivo } from "./fundo-vivo"

export const SERTAO = {
  mandacarus: 520, xiqueXiques: 700, moitas: 1400, lajedos: 26, casas: 7, bodes: 34, cataVentos: 4,
  /** Meia-largura do açude (m) ao longo e para fora da reta, e quanto dele tem água em cada clima. */
  acude: { comprido: 150, largo: 70, folga: 26 },
}

/** Quanto do açude tem água: cheio na chuva, baixo na seca do inverno e do outono. */
export function aguaDoAcude(c: Clima): number {
  if (c.tempo === "chuva") return 1
  if (c.tempo === "neve") return 0.8
  return c.estacao === "primavera" ? 0.85 : c.estacao === "verao" ? 0.7 : 0.55
}

interface Lugar { x: number; y: number; r: number }

/**
 * O mandacaru: o tronco alto e dois ou três braços que sobem (uma geometria, já com a base no
 * chão). Cilindros sem tampa e de poucas faces: são 520 deles, e o Sertão tinha 55% mais
 * triângulos que a Serra (dono, 19/12: o som do motor picotava lá, com o quadro caindo).
 */
function mandacaru(): BufferGeometry {
  const partes: BufferGeometry[] = [new CylinderGeometry(0.2, 0.26, 4.2, 6, 1, true).translate(0, 2.1, 0)]
  for (const [lado, h, comp, sobe] of [[1, 1.6, 0.7, 1.6], [-1, 2.2, 0.55, 1.3], [1, 2.8, 0.45, 0.9]] as const) {
    partes.push(new CylinderGeometry(0.14, 0.14, comp, 4, 1, true).rotateZ(Math.PI / 2).translate(lado * (0.2 + comp / 2), h, 0))
    partes.push(new CylinderGeometry(0.13, 0.15, sobe, 5, 1, true).translate(lado * (0.2 + comp), h + sobe / 2, 0))
  }
  return mergeGeometries(partes.map((g) => g.toNonIndexed()))!
}

/** O xique-xique: uma moita de cactos baixos, deitados para os lados. */
function xiqueXique(): BufferGeometry {
  const partes: BufferGeometry[] = []
  for (let k = 0; k < 5; k++) {
    const a = k * 1.3, h = 0.5 + (k % 3) * 0.25
    partes.push(new CylinderGeometry(0.09, 0.11, h, 4, 1, true).rotateZ(0.35 * Math.cos(a)).rotateX(0.35 * Math.sin(a)).translate(Math.cos(a) * 0.22, h / 2, Math.sin(a) * 0.22))
  }
  return mergeGeometries(partes.map((g) => g.toNonIndexed()))!
}

/** O bode: corpo, pescoço e cabeça, quatro pernas e os chifres (de frente para +x). */
function bode(): BufferGeometry {
  const partes = [
    new BoxGeometry(0.75, 0.38, 0.32).translate(0, 0.62, 0),
    new BoxGeometry(0.18, 0.3, 0.16).translate(0.38, 0.85, 0),
    new BoxGeometry(0.28, 0.18, 0.16).translate(0.52, 1.0, 0),
    ...[[-0.28, -0.1], [-0.28, 0.1], [0.28, -0.1], [0.28, 0.1]].map(([x, z]) => new BoxGeometry(0.07, 0.45, 0.07).translate(x, 0.22, z)),
    ...[-0.05, 0.05].map((z) => new BoxGeometry(0.05, 0.16, 0.04).rotateZ(-0.6).translate(0.44, 1.16, z)),
  ]
  return mergeGeometries(partes)!
}

/** O cata-vento: torre de quatro pés afinando para cima, o rotor de pás e o leme. */
function torreCataVento(): BufferGeometry {
  const partes: BufferGeometry[] = []
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const g = new BoxGeometry(0.08, 9.3, 0.08); g.rotateZ(x * 0.08); g.rotateX(-z * 0.08)
    partes.push(g.translate(x * 0.7 * 0.6, 4.6, z * 0.7 * 0.6))
  }
  for (const h of [2.5, 5, 7.5]) partes.push(new BoxGeometry(1.2 - h * 0.08, 0.06, 0.06).translate(0, h, 0), new BoxGeometry(0.06, 0.06, 1.2 - h * 0.08).translate(0, h, 0))
  partes.push(new BoxGeometry(1.6, 0.06, 0.06).translate(-0.6, 9.4, 0), new BoxGeometry(0.03, 0.8, 0.9).translate(-1.4, 9.5, 0)) // eixo e leme
  return mergeGeometries(partes)!
}
function rotor(): BufferGeometry {
  const partes: BufferGeometry[] = []
  for (let k = 0; k < 14; k++) partes.push(new BoxGeometry(0.03, 1.25, 0.22).translate(0, 0.75, 0).rotateX(k * Math.PI * 2 / 14))
  partes.push(new BoxGeometry(0.06, 0.25, 0.25))
  return mergeGeometries(partes)!.translate(0.25, 9.4, 0)
}

/**
 * Monta o Sertão em volta da pista. Devolve onde não plantar árvore (o açude, as pedras e as
 * casas têm o lugar delas).
 */
export function sertao(s: Scene, p: Pista, alt: Altura, manchas: Mancha[], sol: readonly [number, number, number], _escuro = false, clima: Clima = { estacao: "verao", tempo: "seco" }): ((x: number, y: number) => boolean)[] {
  const rnd = sorteio(1907), ocupados: Lugar[] = [], luz = direcaoDaSombra(sol), lado = fora(p), passo = p.comprimento / p.n
  let noAcude = (_x: number, _y: number, _r: number) => false
  const vago = (x: number, y: number, r: number) => !noAcude(x, y, r) && ocupados.every((o) => (o.x - x) ** 2 + (o.y - y) ** 2 > (o.r + r) ** 2)
  // perto da reta dos boxes ficam as garagens, a arquibancada e o estacionamento
  const naLargada = (i: number) => i * passo < 320 || i * passo > p.comprimento - 160
  const sombra = (x: number, y: number, larg: number, comp: number) => manchas.push({ x: x + luz.dx * larg * 0.3, y: y - luz.dz * larg * 0.3, z: alt(x, y) + 0.03, larg: larg * 1.2, comp, angulo: luz.angulo })
  const o = new Object3D(), cor = new Color()

  // o açude: por fora da Reta do Açude, a margem de barro rachado e a água no meio
  const reta = p.retas.find((r) => r.nome === "Reta do Açude")
  if (reta) {
    const A = SERTAO.acude, i = (reta.ini + reta.fim) >> 1, h = p.rumo[i]
    const c = pontoLateral(p, i, lado * (p.muro + A.folga + A.largo))
    const z = alt(c.x, c.y), agua = aguaDoAcude(clima), gelo = clima.tempo === "neve"
    const margem = new Mesh(new RingGeometry(0.62, 1.12, 40).rotateX(-Math.PI / 2), new MeshLambertMaterial({ color: 0x8a6a4a, polygonOffset: true, polygonOffsetFactor: -1 }))
    const tex = gelo ? texRuido("#c9d6de", "#eef3f6", "#a8b8c4", 61) : clima.tempo === "chuva" ? texRuido("#5a6a5a", "#8a9a86", "#3f4e44", 61, true) : texRuido("#4a7a8a", "#7aa8b4", "#335e6e", 61, true)
    const lamina = new Mesh(new CircleGeometry(1, 40).rotateX(-Math.PI / 2), new MeshLambertMaterial({ map: tex, emissive: gelo ? 0x303840 : 0x0a1820, polygonOffset: true, polygonOffsetFactor: -2 }))
    for (const [m, k] of [[margem, 1], [lamina, 0.62 + 0.5 * agua]] as const) {
      m.position.set(c.x, z + 0.04, -c.y); m.rotation.y = h; m.scale.set(A.comprido * k, 1, A.largo * k)
      s.add(m)
    }
    // a elipse da margem (mais um respiro) fica livre de pedra, casa, cacto e árvore
    const ux = Math.cos(h), uy = Math.sin(h)
    noAcude = (x, y, r) => {
      const dx = x - c.x, dy = y - c.y, a = dx * ux + dy * uy, b = -dx * uy + dy * ux
      return (a / (A.comprido * 1.15 + r)) ** 2 + (b / (A.largo * 1.15 + r)) ** 2 < 1
    }
  }

  // lajedos: pedras grandes e redondas, juntas em lajedos (mais no Lajedo, a curva da pedra)
  const curva = p.curvas.find((q) => q.nome === "Lajedo")
  const pedras: { x: number; y: number; sx: number; sy: number; sz: number; r: number }[] = []
  for (let t = 0; t < SERTAO.lajedos * 6 && pedras.length < SERTAO.lajedos * 5; t++) {
    const perto = curva && t % 3 === 0
    const i = perto ? curva.ini + Math.floor(rnd() * (curva.fim - curva.ini)) : Math.floor(rnd() * p.n)
    const d = (rnd() < 0.5 ? -1 : 1) * (p.muro + 14 + rnd() * (perto ? 50 : 160))
    const q = pontoLateral(p, i, d)
    if (naLargada(i) || !livre(p, q.x, q.y, p.muro + 12) || !vago(q.x, q.y, 10)) continue
    // um lajedo: uma pedra grande e algumas menores em volta
    for (let k = 0, n = 2 + Math.floor(rnd() * 4); k < n; k++) {
      const e = k === 0 ? 4 + rnd() * 5 : 1.2 + rnd() * 2.5, a = rnd() * 6.3, u = k === 0 ? 0 : 3 + rnd() * 6
      const x = q.x + Math.cos(a) * u, y = q.y + Math.sin(a) * u
      if (!livre(p, x, y, p.muro + 6 + e)) continue
      pedras.push({ x, y, sx: e * (1 + rnd() * 0.5), sy: e * (0.35 + rnd() * 0.3), sz: e * (0.8 + rnd() * 0.4), r: e })
    }
    ocupados.push({ x: q.x, y: q.y, r: 12 })
  }
  if (pedras.length) {
    const m = new InstancedMesh(new IcosahedronGeometry(1, 1), new MeshLambertMaterial({ color: 0xffffff, flatShading: true }), pedras.length)
    pedras.forEach((q, k) => {
      o.position.set(q.x, alt(q.x, q.y) - q.sy * 0.25, -q.y); o.rotation.set((rnd() - 0.5) * 0.3, rnd() * 6.3, (rnd() - 0.5) * 0.3); o.scale.set(q.sx, q.sy, q.sz); o.updateMatrix()
      m.setMatrixAt(k, o.matrix); m.setColorAt(k, cor.setHex([0x9a9082, 0x8a8074, 0xa89e90, 0x7e766a][k % 4]).multiplyScalar(0.9 + rnd() * 0.2))
      sombra(q.x, q.y, q.sx * 2, q.sz * 2)
    })
    s.add(m)
  }

  // as casas de taipa: paredes caiadas com a barra de barro, telhado de duas águas, porta e janela
  const casas: { x: number; y: number; a: number; w: number; l: number }[] = []
  for (let t = 0; t < 400 && casas.length < SERTAO.casas; t++) {
    const i = Math.floor(rnd() * p.n), d = (rnd() < 0.5 ? -1 : 1) * (p.muro + 30 + rnd() * 70)
    const q = pontoLateral(p, i, d)
    if (naLargada(i) || !livre(p, q.x, q.y, p.muro + 24) || !vago(q.x, q.y, 22)) continue
    casas.push({ x: q.x, y: q.y, a: p.rumo[i] + (rnd() < 0.5 ? 0 : Math.PI / 2) + (rnd() - 0.5) * 0.3, w: 5 + rnd() * 3, l: 7 + rnd() * 4 })
    ocupados.push({ x: q.x, y: q.y, r: 20 })
  }
  if (casas.length) {
    const parede = new InstancedMesh(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new MeshLambertMaterial({ color: 0xffffff }), casas.length)
    const telhado = new InstancedMesh(new CylinderGeometry(0.62, 0.62, 1, 3).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).translate(0, 0.31, 0), new MeshLambertMaterial({ color: 0xa3552f, flatShading: true }), casas.length)
    const vaos = new InstancedMesh(mergeGeometries([new BoxGeometry(0.9, 2, 0.05).translate(-0.8, 1, 0), new BoxGeometry(0.8, 0.8, 0.05).translate(1.2, 1.5, 0)])!, new MeshLambertMaterial({ color: 0x4a3322 }), casas.length * 2)
    casas.forEach((c, k) => {
      const z = alt(c.x, c.y) - 0.1
      o.position.set(c.x, z, -c.y); o.rotation.set(0, c.a, 0); o.scale.set(c.l, 2.8, c.w); o.updateMatrix(); parede.setMatrixAt(k, o.matrix)
      parede.setColorAt(k, cor.setHex([0xeee4d2, 0xe8d8bc, 0xf2ead8, 0xdcc6a6][k % 4]))
      o.position.set(c.x, z + 2.8, -c.y); o.scale.set(c.l * 1.12, 2, c.w * 1.25); o.updateMatrix(); telhado.setMatrixAt(k, o.matrix)
      // porta e janela nas duas fachadas compridas
      for (const f of [-1, 1]) {
        o.position.set(c.x - Math.sin(c.a) * f * (c.w / 2 + 0.03), z, -(c.y + Math.cos(c.a) * f * (c.w / 2 + 0.03))); o.scale.set(1, 1, 1); o.rotation.set(0, c.a + (f < 0 ? Math.PI : 0), 0)
        o.updateMatrix(); vaos.setMatrixAt(k * 2 + (f + 1) / 2, o.matrix)
      }
      sombra(c.x, c.y, c.l, c.w + 2)
    })
    s.add(parede, telhado, vaos)
  }

  // a cerca de pau em volta das casas (um quadrado de mourões e duas varas) e os bodes soltos
  const mouroes: { x: number; y: number }[] = [], varas: { x: number; y: number; a: number; c: number }[] = []
  for (const c of casas) {
    const R = 11 + rnd() * 4, cantos = [0, 1, 2, 3].map((k) => { const a = c.a + Math.PI / 4 + k * Math.PI / 2; return { x: c.x + Math.cos(a) * R, y: c.y + Math.sin(a) * R } })
    for (let k = 0; k < 4; k++) {
      const A = cantos[k], B = cantos[(k + 1) % 4], L = Math.hypot(B.x - A.x, B.y - A.y), n = Math.ceil(L / 2.5)
      if (k === 1) continue // a frente fica aberta: a porteira
      for (let j = 0; j < n; j++) mouroes.push({ x: A.x + (B.x - A.x) * j / n, y: A.y + (B.y - A.y) * j / n })
      varas.push({ x: (A.x + B.x) / 2, y: (A.y + B.y) / 2, a: Math.atan2(B.y - A.y, B.x - A.x), c: L })
    }
  }
  if (mouroes.length) {
    const pau = new MeshLambertMaterial({ color: 0x8a6a48 })
    const m = new InstancedMesh(new CylinderGeometry(0.06, 0.08, 1.4, 5).translate(0, 0.7, 0), pau, mouroes.length)
    mouroes.forEach((q, k) => { o.position.set(q.x, alt(q.x, q.y), -q.y); o.rotation.set((rnd() - 0.5) * 0.15, 0, (rnd() - 0.5) * 0.15); o.scale.set(1, 1, 1); o.updateMatrix(); m.setMatrixAt(k, o.matrix) })
    const v = new InstancedMesh(mergeGeometries([new BoxGeometry(1, 0.06, 0.05).translate(0, 0.6, 0), new BoxGeometry(1, 0.06, 0.05).translate(0, 1.1, 0)])!, pau, varas.length)
    varas.forEach((q, k) => { o.position.set(q.x, alt(q.x, q.y), -q.y); o.rotation.set(0, q.a, 0); o.scale.set(q.c, 1, 1); o.updateMatrix(); v.setMatrixAt(k, o.matrix) })
    s.add(m, v)
  }
  if (casas.length) {
    const m = new InstancedMesh(bode(), new MeshLambertMaterial({ color: 0xffffff }), SERTAO.bodes)
    let k = 0
    for (let t = 0; t < SERTAO.bodes * 4 && k < SERTAO.bodes; t++) {
      const c = casas[k % casas.length], a = rnd() * 6.3, u = 4 + rnd() * 22, x = c.x + Math.cos(a) * u, y = c.y + Math.sin(a) * u
      if (!livre(p, x, y, p.muro + 4)) continue
      o.position.set(x, alt(x, y), -y); o.rotation.set(0, rnd() * 6.3, 0); o.scale.setScalar(0.85 + rnd() * 0.3); o.updateMatrix()
      m.setMatrixAt(k, o.matrix); m.setColorAt(k, cor.setHex([0xf2eee6, 0x6b4a32, 0x2a2622, 0xc9b49a, 0x8a5a3a][k % 5]))
      k++
    }
    m.count = k
    s.add(m)
  }

  // cata-ventos: a torre de ferro e o rotor de pás, perto das casas e do açude
  const cv: { x: number; y: number; a: number }[] = []
  for (let t = 0; t < 200 && cv.length < SERTAO.cataVentos; t++) {
    const base = casas.length && t % 2 === 0 ? casas[cv.length % casas.length] : null
    const i = Math.floor(rnd() * p.n)
    const q = base ? { x: base.x + 16 * Math.cos(t), y: base.y + 16 * Math.sin(t) } : pontoLateral(p, i, (rnd() < 0.5 ? -1 : 1) * (p.muro + 40 + rnd() * 60))
    if (!livre(p, q.x, q.y, p.muro + 20) || !vago(q.x, q.y, 3)) continue
    cv.push({ x: q.x, y: q.y, a: rnd() * 6.3 })
  }
  if (cv.length) {
    const ferro = new MeshLambertMaterial({ color: 0x8a8f94 })
    // o rotor gira no vento (estudo 22, frente 8): uma malha viva no lugar da instanciada, com o
    // mesmo desenho e a mesma chamada; cada um no seu ritmo
    const torre = new InstancedMesh(torreCataVento(), ferro, cv.length), pas = new Lote(), tempo = { value: 0 }, roda = rotor().translate(-0.25, -9.4, 0)
    cv.forEach((q, k) => {
      o.position.set(q.x, alt(q.x, q.y), -q.y); o.rotation.set(0, q.a, 0); o.scale.set(1, 1, 1); o.updateMatrix()
      torre.setMatrixAt(k, o.matrix)
      const ca = Math.cos(q.a), sa = Math.sin(q.a), g = roda.clone().rotateY(q.a)
      pas.juntar(g, 0xc8ccd0, [q.x + 0.25 * ca, alt(q.x, q.y) + 9.4, -q.y - 0.25 * sa], [MOV.giro, 1.8 + 0.35 * (k % 3), k * 1.7, 0], [ca, 0, -sa])
      sombra(q.x, q.y, 2, 2)
      ocupados.push({ x: q.x, y: q.y, r: 3 })
    })
    s.add(torre, malhaViva(pas, materialVivo(tempo), tempo))
  }

  // mandacarus e xique-xiques: entre o muro e a caatinga, espalhados (os da caatinga não mudam
  // de cor com a estação: o cacto é verde na seca)
  const plantar = (N: number, geo: BufferGeometry, corBase: number, esc: [number, number], de: number, ate: number) => {
    const m = new InstancedMesh(geo, new MeshLambertMaterial({ color: 0xffffff, flatShading: true }), N)
    let k = 0
    for (let t = 0; t < N * 4 && k < N; t++) {
      const i = Math.floor(rnd() * p.n), d = (rnd() < 0.5 ? -1 : 1) * (p.muro + de + rnd() * (ate - de))
      const q = pontoLateral(p, i, d)
      if ((naLargada(i) && Math.abs(d) < p.muro + 60) || !livre(p, q.x, q.y, p.muro + de * 0.8) || !vago(q.x, q.y, 1)) continue
      const e = esc[0] + rnd() * (esc[1] - esc[0])
      o.position.set(q.x, alt(q.x, q.y) - 0.1, -q.y); o.rotation.set((rnd() - 0.5) * 0.1, rnd() * 6.3, (rnd() - 0.5) * 0.1); o.scale.setScalar(e); o.updateMatrix()
      m.setMatrixAt(k, o.matrix); m.setColorAt(k, cor.setHex(corBase).multiplyScalar(0.85 + rnd() * 0.3))
      if (e > 0.9) sombra(q.x, q.y, 1.5 * e, 1.5 * e)
      k++
    }
    m.count = k
    s.add(m)
  }
  plantar(SERTAO.mandacarus, mandacaru(), 0x4f7d54, [0.6, 1.4], 6, 140)
  // as moitas baixas da caatinga, juntas em manchas: a cor é a da mata no clima (verde na chuva)
  const tons = COPAS_CAATINGA[clima.tempo === "neve" ? "neve" : clima.tempo === "chuva" ? "chuva" : clima.estacao]
  {
    const N = SERTAO.moitas, m = new InstancedMesh(new IcosahedronGeometry(1, 0), new MeshLambertMaterial({ color: 0xffffff, flatShading: true }), N)
    let k = 0
    for (let t = 0; t < N * 3 && k < N; t++) {
      const i = Math.floor(rnd() * p.n), d = (rnd() < 0.5 ? -1 : 1) * (p.muro + 4 + rnd() * rnd() * 200)
      const q = pontoLateral(p, i, d)
      if ((naLargada(i) && Math.abs(d) < p.muro + 60) || !livre(p, q.x, q.y, p.muro + 3) || !vago(q.x, q.y, 1)) continue
      // cada moita puxa duas ou três vizinhas (a caatinga fecha em manchas)
      for (let j = 0, n = 1 + Math.floor(rnd() * 3); j < n && k < N; j++) {
        const x = q.x + (rnd() - 0.5) * 5, y = q.y + (rnd() - 0.5) * 5, r = 0.6 + rnd() * 1.4
        o.position.set(x, alt(x, y) + r * 0.25, -y); o.rotation.set(0, rnd() * 6.3, 0); o.scale.set(r * (1 + rnd() * 0.5), r * 0.6, r * (1 + rnd() * 0.5)); o.updateMatrix()
        m.setMatrixAt(k, o.matrix); m.setColorAt(k, cor.setHex(tons[k % tons.length]).multiplyScalar(0.8 + rnd() * 0.3))
        k++
      }
    }
    m.count = k
    s.add(m)
  }
  plantar(SERTAO.xiqueXiques, xiqueXique(), 0x6a8a5a, [0.8, 1.5], 3, 90)

  return [(x, y) => !vago(x, y, 0)]
}

/**
 * A vida do Sertão (estudo 22, frente 8; dono: "cenário vivo… que cria uma história daquela terra"):
 * a vila de taipa caiada com a capela de pedra e o cruzeiro, a roupa no arame do quintal e a fumaça
 * do fogão a lenha; a feira de rua com as bancas de toldo colorido e o povo em volta; a cisterna de
 * placas com o caminhão-pipa parado; a estrada de terra com o jegue puxando a carroça, a moto e o
 * pau de arara; os urubus rodando alto e a poeira subindo em redemoinho. Os cata-ventos já giram.
 */
export const vidaDoSertao: VidaDaTerra = (f) => {
  const r = f.rnd, TAIPA = [0xeee4d2, 0xe8d8bc, 0xf2ead8, 0xdcc6a6, 0xe9c9a0], CAMISAS = [0xf4f4f4, 0xc9a24a, 0x8a3a2a, 0x2f5a8a, 0xe8a020, 0x5a7a3a]
  const c = f.longe(50, 330, 26)
  if (c) {
    f.por(PECAS.capela(), c.x, c.y, { giro: r() * 6.3, r: 10 })
    const casas = f.vila(c, 9, 70, (k) => PECAS.casa(TAIPA[k % TAIPA.length], 0xa3552f, false, 6 + r() * 2, 5 + r() * 1.5, 2.6), 6)
    for (const k of [0, 3, 6]) if (casas[k]) f.varal(casas[k].x + 5, casas[k].y + 4, casas[k].giro)
    for (const k of [1, 4]) if (casas[k]) f.fumaca(casas[k].x, casas[k].y, 4.2, { cor: 0xd6d0c4, tam: 0.8, sobe: 14, puffs: 5, periodo: 8 })
    // a cisterna e o caminhão-pipa
    const ci = f.perto(c, 80, 8)
    if (ci) { f.por(PECAS.cisterna(), ci.x, ci.y, { r: 3 }); f.por(PECAS.tanque(0xf4f4f4, 0x2f6fbf), ci.x + 6, ci.y + 2, { giro: r() * 6.3, viva: false }) }
    // a feira na frente da capela
    const fe = f.perto(c, 45, 14)
    if (fe) {
      const giro = r() * 6.3
      for (let k = 0; k < 7; k++) {
        const s2 = (k - 3) * 4.2
        f.por(PECAS.banca([0xd11a2a, 0x2f7fd6, 0xf5c518, 0x18a39a, 0xf07b2a, 0x7a3fa0, 0xf4f4f4][k]), fe.x + Math.cos(giro) * s2, fe.y + Math.sin(giro) * s2, { giro, viva: false })
      }
      f.gente({ x: fe.x - Math.sin(giro) * 3, y: fe.y + Math.cos(giro) * 3 }, 14, 14, CAMISAS, 0.6)
    }
  }
  // os sítios de taipa com o chiqueiro de bode, e o juazeiro sozinho no descampado (verde na seca)
  // o arruado do outro lado, com a capelinha
  const b = f.longe(60, 400, 18)
  if (b) { f.por(PECAS.capela(), b.x, b.y, { giro: r() * 6.3, r: 10 }); f.vila(b, 8, 50, (k) => PECAS.casa(TAIPA[(k + 2) % TAIPA.length], 0xa3552f, false, 6, 5, 2.6)); f.gente(b, 4, 20, CAMISAS) }
  f.sitios(f.quantos(14), { casa: (k) => PECAS.casa(TAIPA[k % TAIPA.length], 0xa3552f, false, 6, 5, 2.6), bicho: (k) => [{ g: bode(), cor: [0xf2eee6, 0x6b4a32, 0x2a2622][k % 3] }], bichos: 4, de: 60, ate: 520, fumaca: 0.6 })
  for (let k = 0; k < 3; k++) { const q = f.longe(60, 500, 8); if (q) f.por(PECAS.arvoreSo(0x4f7a3a), q.x, q.y, { giro: r() * 6.3, escala: 0.9 + r() * 0.4, r: 8 }) }
  // a estrada de terra com o jegue e a carroça, a moto e o pau de arara
  f.estrada(480, 6, 0xa8774f, [PECAS.carroca(), PECAS.moto(0xd11a2a), PECAS.caminhao(0x2e7d32, 0x8a6a3a, 1.4), PECAS.carroca(), PECAS.moto(0x2f7fd6)], 4, { de: 50, ate: 420, noChao: 0.04 })
  f.estrada(380, 5, 0xa8774f, [PECAS.carroca(), PECAS.moto(0xf5c518), PECAS.tanque(0xf4f4f4, 0x2f6fbf)], 5, { de: 60, ate: 420, noChao: 0.04 })
  f.bandos(2, 6, 0x141414, { altura: [70, 130], raio: [40, 90], vel: 6, envergadura: 2.2 })
  f.bandos(1, 8, 0x5a5048, { altura: [18, 40], raio: [20, 40], vel: 10 })
  // a poeira subindo em redemoinho no descampado
  for (let k = 0; k < 2; k++) { const q = f.longe(80, 500, 0); if (q) f.fumaca(q.x, q.y, 0.5, { cor: 0xc8a27a, tam: 2.4, sobe: 26, puffs: 6, periodo: 6, opacidade: 0.35, vento: [0.25, 0.25] }) }
}
