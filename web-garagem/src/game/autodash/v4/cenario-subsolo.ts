// AutoDash V4 — o cenário da Garagem do Subsolo (estudo 19, frente 1): o estacionamento de um
// prédio em três andares. O chão e o teto de concreto acompanham o andar de cada trecho (e descem
// junto com as rampas), pilares numa grade com a cor do andar no pé, vagas pintadas com carros
// parados, tubos de luz fria no teto, as setas no chão, as placas de SAÍDA acesas, a cancela da
// portaria e o hall do elevador. Fechado por paredes: o horizonte é o concreto.
//
// Desempenho: pilares e carros são `InstancedMesh`; o chão e o teto, uma malha cada; o resto parado
// e de cor lisa, uma malha só. Nenhuma luz de verdade: o tubo é cor própria, o halo e a luz no chão
// são aditivos.
import {
  AdditiveBlending, BoxGeometry, BufferAttribute, type BufferGeometry, BufferGeometry as Geometria, CircleGeometry, Color, DoubleSide, Float32BufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, PlaneGeometry, Points, PointsMaterial, type Scene,
} from "three"
import { type Pista, pontoLateral } from "./pista"
import { type Altura, sorteio, texHalo } from "./cenario-pecas"
import { atlasDeLetreiros, carroParado, deFrente, emBlocos, guardarSocorro, naRua, quadroDoAtlas, vizinhanca } from "./cenario-cidade"
import { SOCORRO, bloco, cilindro, juntar } from "./posto-guincho3d"
import { texPisoGaragem } from "./texturas"

export const SUBSOLO = {
  /** Folga (m) das paredes da garagem além do traçado. */
  folga: 30,
  /** Pé-direito (m) do chão ao teto (um palmo acima da coluna de luzes do pórtico) e, no pátio do guincho, o do galpão. */
  alto: 7.5, altoNoPosto: 11,
  /** Malha do chão e do teto (m). */
  celula: 4,
  /** A grade dos pilares (m) e a meia largura deles. */
  pilar: 9, meioPilar: 0.45,
  /** Vaga: largura e fundo (m). */
  vaga: { larg: 2.7, fundo: 5.4 },
  /** O chão fica um palmo abaixo do asfalto. */
  abaixo: 0.12,
}

/** Placas e pinturas: o andar, a saída e o limite (texto, cor da letra). */
const PLACAS = [["SAÍDA →", "#7dff9a"], ["TÉRREO", "#ffffff"], ["1º SUBSOLO", "#ffffff"], ["2º SUBSOLO", "#ffffff"], ["VELOCIDADE MÁX. 10 km/h", "#ffd23f"], ["ELEVADORES", "#ffffff"]] as const

/** A cor do andar no pé dos pilares (térreo azul, 1º subsolo verde, 2º laranja). */
const COR_DO_ANDAR = [0x2f7fd6, 0x2fae5a, 0xf08a24]
const andarDe = (z: number) => (z > -2 ? 0 : z > -6 ? 1 : 2)

export function subsolo(s: Scene, p: Pista, _alt: Altura): ((x: number, y: number) => boolean)[] {
  const G = SUBSOLO, rnd = sorteio(1313), viz = vizinhanca(p), o = new Object3D(), cor = new Color()
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (let i = 0; i < p.n; i++) { x0 = Math.min(x0, p.x[i]); x1 = Math.max(x1, p.x[i]); y0 = Math.min(y0, p.y[i]); y1 = Math.max(y1, p.y[i]) }
  const W = x0 - G.folga, E = x1 + G.folga, S = y0 - G.folga, N = y1 + G.folga

  // a altura do chão em cada ponto: a do trecho mais perto colada na pista, e uma média ponderada
  // pela distância mais longe (entre dois andares o chão vira rampa); nunca acima do asfalto em volta
  const amostras: number[] = []
  for (let i = 0; i < p.n; i += 4) amostras.push(i)
  const chaoEm = (x: number, y: number) => {
    let sw = 0, sz = 0, d2min = Infinity, iMin = 0, zPerto = Infinity
    for (const i of amostras) {
      const d2 = (p.x[i] - x) ** 2 + (p.y[i] - y) ** 2
      if (d2 < d2min) { d2min = d2; iMin = i }
      if (d2 < (p.muro + 8) ** 2) zPerto = Math.min(zPerto, p.z[i])
      const w = 1 / ((d2 + 25) * (d2 + 25)); sw += w; sz += w * p.z[i]
    }
    const d = Math.sqrt(d2min) - p.muro, t = Math.max(0, Math.min(1, (d - 3) / 18)), u = t * t * (3 - 2 * t)
    const exato = p.z[iMin], h = exato + (sz / sw - exato) * u
    return Math.min(h, zPerto) - G.abaixo
  }

  // o duro: fora das paredes da garagem (nem o guincho passa)
  const duro = (x: number, y: number) => x < W + 2 || x > E - 2 || y < S + 2 || y > N - 2
  const sc = guardarSocorro(p, duro, viz)
  // o pátio do posto do guincho: ali o teto sobe (o galpão tem 6,4 m)
  const posto = sc.rede.posto
  const noPatio = (x: number, y: number) => {
    if (!posto) return false
    const a = posto.giro, dx = x - posto.origem.x, dz = -y + posto.origem.y
    const X = dx * Math.cos(a) - dz * Math.sin(a), Z = dx * Math.sin(a) + dz * Math.cos(a), Gp = SOCORRO.galpao
    return Math.abs(X) < Gp.largo / 2 + 10 && Z > -4 && Z < Gp.patio + Gp.fundo + 6
  }

  // ── o chão e o teto: uma malha cada, na grade da garagem ──
  const C = G.celula, nx = Math.ceil((E - W) / C) + 1, ny = Math.ceil((N - S) / C) + 1
  const hChao = new Float32Array(nx * ny), hTeto = new Float32Array(nx * ny)
  for (let gy = 0; gy < ny; gy++) for (let gx = 0; gx < nx; gx++) {
    const x = W + gx * C, y = S + gy * C, k = gy * nx + gx, h = chaoEm(x, y)
    hChao[k] = h
    // o teto nunca desce para menos do pé-direito sobre o asfalto mais alto em volta (na rampa)
    const q = viz.perto(x, y, p.muro + 10)
    let zMax = -Infinity
    if (q) for (let o2 = -8; o2 <= 8; o2 += 2) zMax = Math.max(zMax, p.z[(q.i + o2 + p.n) % p.n])
    hTeto[k] = Math.max(h + G.abaixo, zMax) + (noPatio(x, y) ? G.altoNoPosto : G.alto)
  }
  const grade = (alturas: Float32Array, deBaixo: boolean) => {
    const pos = new Float32Array(nx * ny * 3), uv = new Float32Array(nx * ny * 2), idx: number[] = []
    for (let gy = 0; gy < ny; gy++) for (let gx = 0; gx < nx; gx++) {
      const k = gy * nx + gx, x = W + gx * C, y = S + gy * C
      pos.set([x, alturas[k], -y], k * 3); uv.set([(x + 3000) / 6000, (y + 3000) / 6000], k * 2)
      if (gx < nx - 1 && gy < ny - 1) {
        if (deBaixo) idx.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1)
        else idx.push(k, k + 1, k + nx, k + 1, k + nx + 1, k + nx)
      }
    }
    const g = new Geometria(); g.setAttribute("position", new BufferAttribute(pos, 3)); g.setAttribute("uv", new BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals()
    return g
  }
  s.add(new Mesh(grade(hChao, false), new MeshLambertMaterial({ map: texPisoGaragem(), polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })))
  // o teto, visto de baixo: concreto liso e escuro (a luz vem dos tubos)
  s.add(new Mesh(grade(hTeto, true), new MeshLambertMaterial({ color: 0x5d6066, emissive: 0x15171a })))
  const tetoEm = (x: number, y: number) => {
    const fx = Math.max(0, Math.min(nx - 1.001, (x - W) / C)), fy = Math.max(0, Math.min(ny - 1.001, (y - S) / C))
    const ix = Math.floor(fx), iy = Math.floor(fy), u = fx - ix, v = fy - iy, k = iy * nx + ix
    return (hTeto[k] * (1 - u) + hTeto[k + 1] * u) * (1 - v) + (hTeto[k + nx] * (1 - u) + hTeto[k + nx + 1] * u) * v
  }

  const fixas: BufferGeometry[] = [], luzes: BufferGeometry[] = [], pinturas: BufferGeometry[] = []

  // ── as paredes da garagem ──
  const altoParede = Math.max(...Array.from(hTeto)) + 2, baixo = Math.min(...Array.from(hChao)) - 1
  for (const [w, d, x, y] of [[E - W + 4, 2, (W + E) / 2, S - 1], [E - W + 4, 2, (W + E) / 2, N + 1], [2, N - S + 4, W - 1, (S + N) / 2], [2, N - S + 4, E + 1, (S + N) / 2]] as const) {
    fixas.push(bloco(w, altoParede - baixo, d, x, (altoParede + baixo) / 2, -y, 0x8b8f96))
  }

  // ── pilares na grade, onde cabem (fora da faixa do guincho e longe da pista); o pé pintado com a cor do andar ──
  const pilares: { x: number; y: number; chao: number; teto: number }[] = []
  // os pilares pela casa da grade (otimização, estudo 19): "tem pilar a menos de r m daqui" olha
  // só as casas vizinhas, em vez da lista toda (que era varrida a cada vaga e no bloqueio)
  const naGrade = new Map<number, (typeof pilares)[number]>(), x0p = W + G.pilar / 2, y0p = S + G.pilar / 2
  let kx = 0
  for (let x = x0p; x < E; x += G.pilar, kx++) {
    let ky = 0
    for (let y = y0p; y < N; y += G.pilar, ky++) {
      let ok = true
      for (const [a, b] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) if (!sc.cabe(x + a * 1.2, y + b * 1.2)) ok = false
      if (!ok || noPatio(x, y)) continue
      const q = { x, y, chao: chaoEm(x, y), teto: tetoEm(x, y) }
      pilares.push(q); naGrade.set(kx * 65536 + ky, q)
    }
  }
  /** Tem pilar com |dx| e |dy| abaixo de `r` (< meio passo da grade) de (x, y)? O mesmo que varrer a lista. */
  const pilarPerto = (x: number, y: number, r: number) => {
    const cx = Math.round((x - x0p) / G.pilar), cy = Math.round((y - y0p) / G.pilar)
    for (let a = cx - 1; a <= cx + 1; a++) for (let b = cy - 1; b <= cy + 1; b++) {
      const q = a >= 0 && b >= 0 ? naGrade.get(a * 65536 + b) : undefined
      if (q && Math.abs(q.x - x) < r && Math.abs(q.y - y) < r) return true
    }
    return false
  }
  if (pilares.length) {
    const corpo = new InstancedMesh(new BoxGeometry(2 * G.meioPilar, 1, 2 * G.meioPilar).translate(0, 0.5, 0), new MeshLambertMaterial({ color: 0xb9bcc1 }), pilares.length)
    const pe = new InstancedMesh(new BoxGeometry(2 * G.meioPilar + 0.04, 1.4, 2 * G.meioPilar + 0.04).translate(0, 0.7, 0), new MeshLambertMaterial({ color: 0xffffff }), pilares.length)
    pilares.forEach((q, k) => {
      o.position.set(q.x, q.chao, -q.y); o.rotation.set(0, 0, 0); o.scale.set(1, q.teto - q.chao, 1); o.updateMatrix(); corpo.setMatrixAt(k, o.matrix)
      o.scale.set(1, 1, 1); o.updateMatrix(); pe.setMatrixAt(k, o.matrix); pe.setColorAt(k, cor.setHex(COR_DO_ANDAR[andarDe(q.chao)]))
      if (k % 7 === 3) fixas.push(bloco(0.3, 0.7, 0.4, G.meioPilar + 0.15, 1.6, 0, 0xc81e1e).applyMatrix4(o.matrix)) // o extintor
    })
    s.add(corpo, pe)
  }

  // ── as vagas pintadas e os carros parados nelas, nas retas, de frente para a pista ──
  const V = G.vaga, carros: { m: Matrix4; cor: number }[] = []
  for (const r of p.retas) for (const lado of [1, -1]) {
    for (let i = r.ini + 6; i < r.fim - 6; i += Math.max(1, Math.round(V.larg / (p.comprimento / p.n)))) {
      const d0 = sc.limite(i, lado) + 0.6, meio = pontoLateral(p, i, lado * (d0 + V.fundo / 2))
      let ok = true
      for (const [a, b] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const q = pontoLateral(p, i + a * V.larg * 0.45, lado * (d0 + V.fundo / 2 + b * V.fundo * 0.45))
        if (!sc.cabe(q.x, q.y) || noPatio(q.x, q.y)) ok = false
      }
      if (!ok || pilarPerto(meio.x, meio.y, 2)) continue
      const z = chaoEm(meio.x, meio.y) + G.abaixo
      // a faixa da vaga (de um lado) e o fim dela, no chão
      pinturas.push(new PlaneGeometry(0.12, V.fundo).rotateX(-Math.PI / 2).applyMatrix4(naRua(p, i - V.larg / 2, lado * (d0 + V.fundo / 2), z + 0.02 - G.abaixo)))
      if (rnd() < 0.72) carros.push({ m: naRua(p, i, lado * (d0 + V.fundo / 2), z - G.abaixo, Math.PI / 2 * (lado > 0 ? -1 : 1) + (rnd() - 0.5) * 0.06), cor: [0x64748b, 0x0ea5e9, 0x84cc16, 0xec4899, 0xe2e8f0, 0x7c3aed, 0x1f2937, 0xb91c1c, 0xf8fafc][Math.floor(rnd() * 9)] })
    }
  }
  // e no miolo do térreo (e onde mais sobrar chão), fileiras de vagas entre os pilares
  for (const q of pilares) {
    if (rnd() < 0.5) continue
    for (const sx of [-1, 1]) {
      const x = q.x + sx * (G.pilar / 2), y = q.y
      let ok = true
      for (const [a, b] of [[0, 0], [-1.2, -2.5], [1.2, -2.5], [-1.2, 2.5], [1.2, 2.5]]) if (!sc.cabe(x + a, y + b) || noPatio(x + a, y + b)) ok = false
      if (!ok || rnd() < 0.3) continue
      carros.push({ m: new Matrix4().makeRotationY(Math.PI / 2 + (rnd() - 0.5) * 0.08).setPosition(x, chaoEm(x, y), -y), cor: [0x64748b, 0x0ea5e9, 0xe2e8f0, 0x1f2937, 0xb91c1c, 0xf8fafc, 0x84cc16][Math.floor(rnd() * 7)] })
    }
  }
  // em blocos pelo chão: os de fora da câmera não vão para a placa (cenario-cidade.ts, emBlocos)
  if (carros.length) emBlocos(s, carroParado(), new MeshLambertMaterial({ vertexColors: true }), carros)

  // ── tubos de luz fria no teto, por cima de cada trecho, e a luz que eles jogam no chão ──
  const pocas: Matrix4[] = [], halos: number[] = []
  for (let i = 0; i < p.n; i += 9) for (const lado of [1, -1]) {
    if ((i / 9) % 2 && lado < 0) continue
    const q = pontoLateral(p, i, lado * p.meia * 0.5), h = tetoEm(q.x, q.y)
    luzes.push(bloco(2.4, 0.1, 0.22, 0, -0.06, 0, 0xeef6ff).applyMatrix4(naRua(p, i, lado * p.meia * 0.5, h)))
    fixas.push(bloco(2.6, 0.16, 0.4, 0, 0.02, 0, 0x9aa0a8).applyMatrix4(naRua(p, i, lado * p.meia * 0.5, h)))
    if (lado > 0) { pocas.push(naRua(p, i, 0, p.z[i] + 0.05)); halos.push(q.x, h - 0.4, -q.y) }
  }
  // e nas vagas do miolo, um tubo a cada pilar
  for (const q of pilares) if (rnd() < 0.5) { const m = new Matrix4().makeTranslation(q.x + G.pilar / 2, q.teto, -q.y); luzes.push(bloco(0.22, 0.1, 2.4, 0, -0.06, 0, 0xeef6ff).applyMatrix4(m)); fixas.push(bloco(0.4, 0.16, 2.6, 0, 0.02, 0, 0x9aa0a8).applyMatrix4(m)) }
  if (pocas.length) {
    const halo = texHalo()
    const chao = new InstancedMesh(new CircleGeometry(1, 20).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: halo, color: 0xbcd6ff, transparent: true, opacity: 0.3, blending: AdditiveBlending, depthWrite: false }), pocas.length)
    chao.renderOrder = -1 // no chão, antes da sombra dos carros (como a linha)
    pocas.forEach((m, k) => { o.matrix.copy(m).multiply(new Matrix4().makeScale(7, 1, 7)); chao.setMatrixAt(k, o.matrix) })
    const g = new Geometria(); g.setAttribute("position", new Float32BufferAttribute(halos, 3))
    s.add(chao, new Points(g, new PointsMaterial({ map: halo, color: 0xdfeeff, size: 3.2, sizeAttenuation: true, transparent: true, opacity: 0.7, blending: AdditiveBlending, depthWrite: false })))
  }
  // os canos do teto ao longo das retas (água e incêndio, vermelho)
  for (const r of p.retas) for (const [lado, cr] of [[1, 0x9aa0a8], [-1, 0xb91c1c]] as const) {
    const i = Math.round((r.ini + r.fim) / 2), comp = (r.fim - r.ini) * (p.comprimento / p.n)
    const q = pontoLateral(p, i, lado * (p.muro + 1)), h = tetoEm(q.x, q.y)
    if (Math.abs(p.z[r.ini] - p.z[r.fim]) > 0.5) continue // na rampa o cano não acompanha a laje
    fixas.push(cilindro(0.16, comp, 0, 0, 0, cr, 6).rotateZ(Math.PI / 2).translate(0, -0.6, 0).applyMatrix4(naRua(p, i, lado * (p.muro + 1), h)))
  }

  // ── setas e "PARE" no chão da pista, placas de SAÍDA e do andar ──
  for (const c of p.curvas) {
    if (c.nome.endsWith("(saída)")) continue
    const i = (c.ini - 22 + p.n) % p.n, l = c.lado * p.meia * 0.3
    const m = naRua(p, i, l, p.z[i] + 0.014)
    // a seta: o cabo e a ponta virando para o lado da curva
    pinturas.push(new PlaneGeometry(4, 0.5).rotateX(-Math.PI / 2).applyMatrix4(m))
    pinturas.push(new PlaneGeometry(1.6, 0.45).rotateX(-Math.PI / 2).rotateY(c.lado * 0.7).translate(2.2, 0, -c.lado * 0.45).applyMatrix4(m))
  }
  const atlas = atlasDeLetreiros(PLACAS, "#0d3b1f")
  const placas: BufferGeometry[] = []
  const placa = (i: number, lado: number, k: number) => {
    const q = pontoLateral(p, i, lado * (p.muro + 0.4)), h = tetoEm(q.x, q.y)
    fixas.push(bloco(0.08, 1.2, 0.08, 0, -0.6, 0, 0x3a3f47).applyMatrix4(naRua(p, i, lado * (p.muro - 1.5), h)))
    placas.push(quadroDoAtlas(3.6, 0.6, atlas.v(k), naRua(p, i, lado * (p.muro - 1.5), h - 1.5, -Math.PI / 2)))
  }
  for (const c of p.curvas) if (!c.nome.endsWith("(saída)")) placa((c.ini - 30 + p.n) % p.n, c.lado, 0)
  for (const r of p.retas) placa(Math.round((r.ini + r.fim) / 2), 1, 1 + andarDe(p.z[Math.round((r.ini + r.fim) / 2)]))
  const meioC = p.retas.find((r) => r.nome === "Corredor C")
  if (meioC) placa(meioC.ini + 30, -1, 4)
  if (placas.length) s.add(new Mesh(juntar(placas), new MeshBasicMaterial({ map: atlas.tex, side: DoubleSide })))
  if (pinturas.length) s.add(new Mesh(juntar(pinturas), new MeshLambertMaterial({ color: 0xf2f2ee, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })))

  // ── a cancela da portaria e o hall dos elevadores ──
  const cancela = p.curvas.find((c) => c.nome === "Curva da Cancela")
  if (cancela) {
    const i = (cancela.fim + 12) % p.n, lado = -cancela.lado
    const q = pontoLateral(p, i, lado * (sc.limite(i, lado) + 3))
    if (sc.cabe(q.x, q.y)) {
      const m = naRua(p, i, lado * (sc.limite(i, lado) + 3), chaoEm(q.x, q.y) + G.abaixo, deFrente(lado))
      fixas.push(bloco(3.2, 2.8, 2.6, 0, 1.4, 0, 0xd9dce0).applyMatrix4(m), bloco(3.6, 0.2, 3, 0, 2.9, 0, 0x2f343d).applyMatrix4(m))
      luzes.push(bloco(2.4, 1.1, 0.05, 0, 1.8, 1.32, 0xfff1cf).applyMatrix4(m))
      // o braço da cancela levantado (a pista é a saída)
      fixas.push(bloco(0.5, 1.1, 0.5, 2.2, 0.55, 1.6, 0xf2c21b).applyMatrix4(m), bloco(0.16, 6, 0.16, 2.2, 4.1, 1.6, 0xf2f2f2).applyMatrix4(m))
    }
  }
  const elevador = p.curvas.find((c) => c.nome === "Curva do Elevador")
  if (elevador) {
    const i = (elevador.fim + 20) % p.n, lado = -elevador.lado, d = sc.limite(i, lado) + 4
    const q = pontoLateral(p, i, lado * d)
    if (sc.cabe(q.x, q.y) && sc.cabe(pontoLateral(p, i, lado * (d + 4)).x, pontoLateral(p, i, lado * (d + 4)).y)) {
      const m = naRua(p, i, lado * d, chaoEm(q.x, q.y) + G.abaixo, deFrente(lado))
      // o +z local olha para a pista: o hall fica atrás (z < 0) e as portas na frente dele
      fixas.push(bloco(10, G.alto - 0.5, 6, 0, (G.alto - 0.5) / 2, -3, 0x9aa3ad).applyMatrix4(m))
      for (const sx of [-2.4, 2.4]) { fixas.push(bloco(1.9, 2.6, 0.1, sx, 1.3, 0.03, 0xbfc5cc).applyMatrix4(m)); luzes.push(bloco(0.3, 0.3, 0.05, sx + 1.4, 1.5, 0.08, 0xffb020).applyMatrix4(m)) }
      luzes.push(bloco(8, 0.15, 0.05, 0, 3.1, 0.08, 0xeef6ff).applyMatrix4(m))
    }
  }

  if (fixas.length) s.add(new Mesh(juntar(fixas), new MeshLambertMaterial({ vertexColors: true })))
  if (luzes.length) s.add(new Mesh(juntar(luzes), new MeshBasicMaterial({ vertexColors: true })))
  return [duro, sc.bloqueio, (x, y) => pilarPerto(x, y, 1.5)]
}
