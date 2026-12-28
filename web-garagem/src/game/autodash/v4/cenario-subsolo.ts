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
  AdditiveBlending, BufferAttribute, type BufferGeometry, BufferGeometry as Geometria, CircleGeometry, DoubleSide, Float32BufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, PlaneGeometry, Points, PointsMaterial, RepeatWrapping, type Scene, CanvasTexture, SRGBColorSpace,
} from "three"
import { type Pista, pontoLateral } from "./pista"
import { type Altura, sorteio, texHalo } from "./cenario-pecas"
import { atlasDeLetreiros, carroParado, deFrente, emBlocos, guardarSocorro, naRua, quadroDoAtlas, vizinhanca } from "./cenario-cidade"
import { SOCORRO, bloco, cilindro, juntar } from "./posto-guincho3d"
import { texPisoGaragem } from "./texturas"
import type { Grade } from "./acabamento"
import type { Luz } from "./hora"

/**
 * A luz da garagem (ambiente.ts espalha estes valores na linha dele): tubo frio vindo do teto (o
 * "sol" quase a pino, branco-azulado) e o concreto cinza devolvendo. O pacote G afina.
 */
export const SUBSOLO_LUZ: Pick<Luz, "sol" | "ceuLuz" | "chaoLuz" | "hemisferio" | "ambiente"> = {
  sol: { cor: 0xe2efff, forca: 0.95, pos: [240, 600, 170] }, ceuLuz: 0xd2e2ff, chaoLuz: 0x3c3e43, hemisferio: 1.15, ambiente: 0.46,
}
/** A cor da garagem no acabamento (acabamento.ts `GRADES`): o verde frio da lâmpada fluorescente. */
export const SUBSOLO_GRADE: Grade = { exposicao: 1.0, contraste: 1.1, saturacao: 0.9, sombra: [0, 0.012, 0.01], luz: [0.95, 1.03, 1], vinheta: 0.3 }

export const SUBSOLO = {
  /** Folga (m) das paredes da garagem além do traçado. */
  folga: 30,
  /** Pé-direito (m) do chão ao teto (um palmo acima da coluna de luzes do pórtico) e, no pátio do guincho, o do galpão. */
  alto: 7.5, altoNoPosto: 11,
  /** Malha do chão e do teto (m). */
  celula: 4,
  /**
   * A grade dos pilares (m) e a meia largura deles. Era um pilar a cada 9 m nos dois sentidos, um
   * paliteiro (dono, 27/12: "a garagem tem colunas DEMAIS e só parece um local fechado"); agora o vão
   * de garagem de verdade: seis vagas entre um pilar e o outro, e uma fileira a cada duas de vagas
   * mais o corredor.
   */
  pilar: { x: 16.2, y: 16 }, meioPilar: 0.45,
  /** A saia zebrada do pilar (faixas amarelas e pretas de `faixa` m até `ate` m) e a cinta com a cor do andar. */
  zebra: { faixa: 0.25, ate: 1.5, cinta: [1.65, 2.05] as const },
  /** As aberturas da parede do térreo para a rua: trechos de `vao` m, um em cada `cada` fica parede; o peitoril. */
  abertura: { vao: 12, cada: 3, peitoril: 1.1, viga: 0.9, fundo: 9 },
  /** Vaga: largura e fundo (m). */
  vaga: { larg: 2.7, fundo: 5.4 },
  /** O chão fica um palmo abaixo do asfalto. */
  abaixo: 0.12,
}

/** Placas e pinturas: o andar, a saída e o limite (texto, cor da letra). */
const PLACAS = [
  ["SAÍDA →", "#7dff9a"], ["TÉRREO · T", "#ffffff"], ["1º SUBSOLO · P1", "#ffffff"], ["2º SUBSOLO · P2", "#ffffff"], ["VELOCIDADE MÁX. 10 km/h", "#ffd23f"], ["ELEVADORES", "#ffffff"],
  ["↓ P1 · 1º SUBSOLO", "#ffffff"], ["↓ P2 · 2º SUBSOLO", "#ffffff"], ["↑ SAÍDA", "#7dff9a"], ["PAGUE ANTES DE SAIR", "#ffd23f"],
] as const
/** O nome curto do andar pintado nos pilares (o fundo na cor do andar). */
const SIGLAS = ["T", "P1", "P2"] as const

/** A cor do andar no pé dos pilares (térreo azul, 1º subsolo verde, 2º laranja). */
const COR_DO_ANDAR = [0x2f7fd6, 0x2fae5a, 0xf08a24]
const andarDe = (z: number) => (z > -2 ? 0 : z > -6 ? 1 : 2)

/** As siglas dos andares lado a lado (fundo na cor do andar, letra branca). */
function texSiglas(): { tex: CanvasTexture; v: (k: number) => [number, number] } {
  const A = 128, cv = document.createElement("canvas"); cv.width = A * SIGLAS.length; cv.height = A
  const x = cv.getContext("2d")!
  SIGLAS.forEach((t, k) => {
    x.fillStyle = "#" + COR_DO_ANDAR[k].toString(16).padStart(6, "0"); x.fillRect(k * A, 0, A, A)
    x.fillStyle = "#ffffff"; x.fillRect(k * A + 6, 6, A - 12, 5); x.fillRect(k * A + 6, A - 11, A - 12, 5)
    x.font = "bold 74px system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(t, k * A + A / 2, A / 2 + 4)
  })
  const tex = new CanvasTexture(cv); tex.colorSpace = SRGBColorSpace
  return { tex, v: (k) => [k / SIGLAS.length, (k + 1) / SIGLAS.length] }
}

/** Um quadrado de `lado` m de frente para +z, com a faixa `u` do atlas das siglas. */
function quadroDaSigla(lado: number, u: [number, number], m: Matrix4): BufferGeometry {
  const g = new PlaneGeometry(lado, lado), uv = g.getAttribute("uv") as BufferAttribute
  for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) > 0.5 ? u[1] : u[0])
  return g.applyMatrix4(m)
}

/**
 * A rua vista pelas aberturas do térreo, à noite: o céu, os prédios do outro lado com janela acesa,
 * os postes e a calçada (a garagem deixa de ser uma caixa fechada).
 */
function texRuaDeFora(): CanvasTexture {
  const L = 1024, A = 256, cv = document.createElement("canvas"); cv.width = L; cv.height = A
  const x = cv.getContext("2d")!, rnd = sorteio(4111)
  const g = x.createLinearGradient(0, 0, 0, A); g.addColorStop(0, "#101a3a"); g.addColorStop(0.7, "#3a3560"); g.addColorStop(1, "#5a4a5e")
  x.fillStyle = g; x.fillRect(0, 0, L, A)
  for (let b = 0; b < L;) {
    const w = 40 + rnd() * 90, h = 70 + rnd() * 140
    x.fillStyle = ["#15182a", "#1b1f33", "#121524"][Math.floor(rnd() * 3)]; x.fillRect(b, A - 40 - h, w, h)
    for (let a = A - 40 - h + 8; a < A - 50; a += 12) for (let c = b + 5; c < b + w - 6; c += 10) if (rnd() < 0.38) { x.fillStyle = rnd() < 0.75 ? "#ffd58a" : "#bfe3ff"; x.fillRect(c, a, 5, 6) }
    b += w + 2 + rnd() * 6
  }
  // a calçada e o asfalto da rua de fora, com a luz dos postes
  x.fillStyle = "#3b3a40"; x.fillRect(0, A - 40, L, 14); x.fillStyle = "#26252a"; x.fillRect(0, A - 26, L, 26)
  for (let c = 60; c < L; c += 180) {
    x.fillStyle = "#2b2d33"; x.fillRect(c, A - 130, 4, 92)
    const h = x.createRadialGradient(c + 2, A - 128, 2, c + 2, A - 128, 46); h.addColorStop(0, "rgba(255,214,150,0.95)"); h.addColorStop(1, "rgba(255,214,150,0)")
    x.fillStyle = h; x.fillRect(c - 46, A - 176, 96, 96)
    const p = x.createRadialGradient(c + 2, A - 30, 2, c + 2, A - 30, 70); p.addColorStop(0, "rgba(255,200,130,0.45)"); p.addColorStop(1, "rgba(255,200,130,0)")
    x.fillStyle = p; x.fillRect(c - 70, A - 44, 144, 44)
  }
  const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; t.wrapS = RepeatWrapping
  return t
}

export function subsolo(s: Scene, p: Pista, _alt: Altura): ((x: number, y: number) => boolean)[] {
  const G = SUBSOLO, rnd = sorteio(1313), viz = vizinhanca(p), o = new Object3D()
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

  // ── as paredes da garagem: no térreo, abertas para a rua em parte (o peitoril embaixo, a viga em
  // cima e a rua de fora no vão), no resto de concreto até a laje ──
  const altoParede = Math.max(...Array.from(hTeto)) + 2, baixo = Math.min(...Array.from(hChao)) - 1, Ab = G.abertura
  const fundos: BufferGeometry[] = []
  for (const [w, d, x, y, ux, uy, nx2, ny2] of [[E - W + 4, 2, (W + E) / 2, S - 1, 1, 0, 0, 1], [E - W + 4, 2, (W + E) / 2, N + 1, 1, 0, 0, -1], [2, N - S + 4, W - 1, (S + N) / 2, 0, 1, 1, 0], [2, N - S + 4, E + 1, (S + N) / 2, 0, 1, -1, 0]] as const) {
    const comp = Math.max(w, d), n = Math.max(1, Math.round(comp / Ab.vao)), passo = comp / n
    for (let k = 0; k < n; k++) {
      const a = -comp / 2 + passo * (k + 0.5), cx = x + ux * a, cy = y + uy * a
      // o chão e o teto logo para dentro da parede: só abre no térreo, onde cabe gente olhar a rua
      const dx = cx + nx2 * 4, dy = cy + ny2 * 4, ch = chaoEm(dx, dy), te = tetoEm(dx, dy)
      const sw = ux ? passo : w, sd = ux ? d : passo // ao longo da parede o trecho; de través a espessura
      const abre = k % Ab.cada !== 0 && k !== n - 1 && ch > -2 && te - ch > Ab.peitoril + Ab.viga + 2 && !noPatio(dx, dy)
      if (!abre) { fixas.push(bloco(sw, altoParede - baixo, sd, cx, (altoParede + baixo) / 2, -cy, 0x8b8f96)); continue }
      const pe = ch + G.abaixo + Ab.peitoril, topo = te - Ab.viga
      fixas.push(bloco(sw, pe - baixo, sd, cx, (pe + baixo) / 2, -cy, 0x8b8f96), bloco(sw, altoParede - topo, sd, cx, (altoParede + topo) / 2, -cy, 0x7d8188))
      fixas.push(bloco(ux ? passo : 0.5, 0.08, ux ? 0.5 : passo, cx + nx2 * 0.2, pe + 0.04, -(cy + ny2 * 0.2), 0xb6bac0)) // o rufo do peitoril
      // a rua lá fora, a `fundo` m da parede, de frente para dentro
      const r = new PlaneGeometry(passo, (topo - pe) + 7.5), uv = r.getAttribute("uv") as BufferAttribute
      for (let q = 0; q < uv.count; q++) uv.setX(q, (k + uv.getX(q)) * passo / 120)
      r.translate(0, (topo - pe) / 2 + 2.25, 0).rotateY(Math.atan2(nx2, -ny2)).translate(cx - nx2 * Ab.fundo, pe, -(cy - ny2 * Ab.fundo))
      fundos.push(r)
    }
  }
  if (fundos.length) s.add(new Mesh(juntar(fundos), new MeshBasicMaterial({ map: texRuaDeFora(), fog: false })))

  // ── pilares na grade, onde cabem (fora da faixa do guincho e longe da pista): a saia zebrada,
  // a cinta na cor do andar e a sigla do andar pintada (T, P1, P2) ──
  const pilares: { x: number; y: number; chao: number; teto: number }[] = []
  // os pilares pela casa da grade (otimização, estudo 19): "tem pilar a menos de r m daqui" olha
  // só as casas vizinhas, em vez da lista toda (que era varrida a cada vaga e no bloqueio)
  const PX = G.pilar.x, PY = G.pilar.y
  const naGrade = new Map<number, (typeof pilares)[number]>(), x0p = W + PX / 2, y0p = S + PY / 2
  let kx = 0
  for (let x = x0p; x < E; x += PX, kx++) {
    let ky = 0
    for (let y = y0p; y < N; y += PY, ky++) {
      let ok = true
      for (const [a, b] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) if (!sc.cabe(x + a * 1.2, y + b * 1.2)) ok = false
      if (!ok || noPatio(x, y)) continue
      const q = { x, y, chao: chaoEm(x, y), teto: tetoEm(x, y) }
      pilares.push(q); naGrade.set(kx * 65536 + ky, q)
    }
  }
  /** Tem pilar com |dx| e |dy| abaixo de `r` (< meio passo da grade) de (x, y)? O mesmo que varrer a lista. */
  const pilarPerto = (x: number, y: number, r: number) => {
    const cx = Math.round((x - x0p) / PX), cy = Math.round((y - y0p) / PY)
    for (let a = cx - 1; a <= cx + 1; a++) for (let b = cy - 1; b <= cy + 1; b++) {
      const q = a >= 0 && b >= 0 ? naGrade.get(a * 65536 + b) : undefined
      if (q && Math.abs(q.x - x) < r && Math.abs(q.y - y) < r) return true
    }
    return false
  }
  const siglas = texSiglas(), quadrosSigla: BufferGeometry[] = []
  if (pilares.length) {
    const Z = G.zebra, L = 2 * G.meioPilar
    // o corpo, a saia zebrada (faixas alternadas, um tico mais largas que o pilar) e a cinta na cor do
    // andar vão para as fixas, cor por vértice: três chamadas a menos que as instâncias de antes
    const saia: BufferGeometry[] = []
    for (let k = 0, y = 0; y < Z.ate - 1e-6; k++, y += Z.faixa) saia.push(bloco(L + 0.04, Z.faixa, L + 0.04, 0, y + Z.faixa / 2, 0, k % 2 ? 0x17181b : 0xf2c21b))
    const zebra = juntar(saia)
    pilares.forEach((q, k) => {
      const andar = andarDe(q.chao)
      o.position.set(q.x, q.chao, -q.y); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.updateMatrix()
      fixas.push(bloco(L, q.teto - q.chao, L, 0, (q.teto - q.chao) / 2, 0, 0xb9bcc1).applyMatrix4(o.matrix), zebra.clone().applyMatrix4(o.matrix))
      fixas.push(bloco(L + 0.03, Z.cinta[1] - Z.cinta[0], L + 0.03, 0, (Z.cinta[0] + Z.cinta[1]) / 2, 0, COR_DO_ANDAR[andar]).applyMatrix4(o.matrix))
      // a sigla do andar nas quatro faces, em cima da cinta
      for (let f = 0; f < 4; f++) quadrosSigla.push(quadroDaSigla(0.82, siglas.v(andar), new Matrix4().makeRotationY(f * Math.PI / 2).setPosition(Math.sin(f * Math.PI / 2) * (G.meioPilar + 0.03), 2.6, Math.cos(f * Math.PI / 2) * (G.meioPilar + 0.03)).premultiply(o.matrix)))
      if (k % 3 === 1) { // o extintor no suporte, com a placa vermelha em cima
        fixas.push(bloco(0.3, 0.7, 0.3, G.meioPilar + 0.17, 1.15, 0, 0xc81e1e).applyMatrix4(o.matrix), bloco(0.08, 0.18, 0.08, G.meioPilar + 0.17, 1.58, 0, 0x1f2328).applyMatrix4(o.matrix))
        fixas.push(bloco(0.04, 0.4, 0.32, G.meioPilar + 0.02, 2.0, 0, 0xd11a2a).applyMatrix4(o.matrix))
      }
    })
  }
  if (quadrosSigla.length) s.add(new Mesh(juntar(quadrosSigla), new MeshLambertMaterial({ map: siglas.tex, emissive: 0x202020 })))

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
      // (a amostra é inteira: com `i − larg / 2` o naRua lia p.rumo[1,35], dava NaN e a malha das
      // pinturas inteira, setas e vagas, sumia pelo frustum com a esfera NaN)
      pinturas.push(new PlaneGeometry(0.12, V.fundo).rotateX(-Math.PI / 2).applyMatrix4(naRua(p, i - Math.round(V.larg / 2 / (p.comprimento / p.n)), lado * (d0 + V.fundo / 2), z + 0.02 - G.abaixo)))
      if (rnd() < 0.72) carros.push({ m: naRua(p, i, lado * (d0 + V.fundo / 2), z - G.abaixo, Math.PI / 2 * (lado > 0 ? -1 : 1) + (rnd() - 0.5) * 0.06), cor: [0x64748b, 0x0ea5e9, 0x84cc16, 0xec4899, 0xe2e8f0, 0x7c3aed, 0x1f2937, 0xb91c1c, 0xf8fafc][Math.floor(rnd() * 9)] })
    }
  }
  // e no miolo (onde sobrar chão), as fileiras de vagas na grade dos pilares: seis vagas por vão, de
  // costas umas para as outras na linha dos pilares, com as faixas pintadas e a linha do fundo
  const tomadas = new Set<number>(), casa = (x: number, y: number) => Math.round(x / 1.5) * 65536 + Math.round(y / 1.5)
  for (const c of carros) { const e = c.m.elements; for (const [a, b] of [[0, 0], [1.4, 1.4], [-1.4, 1.4], [1.4, -1.4], [-1.4, -1.4]]) tomadas.add(casa(e[12] + a, -e[14] + b)) }
  const livreDeVaga = (x: number, y: number) => !tomadas.has(casa(x, y))
  for (let y = y0p; y < N; y += PY) for (let x = x0p; x < E - PX; x += PX) for (const lado of [1, -1]) {
    const yv = y + lado * V.fundo / 2
    let antes = false
    for (let b = 0; b < 6; b++) {
      const xv = x + V.larg * (b + 0.5) + (PX - 6 * V.larg) / 2
      let ok = true
      for (const [a, c] of [[0, 0], [-1.2, -2.5], [1.2, -2.5], [-1.2, 2.5], [1.2, 2.5]]) if (!sc.cabe(xv + a, yv + c) || noPatio(xv + a, yv + c) || !livreDeVaga(xv + a, yv + c)) ok = false
      if (!ok || pilarPerto(xv, yv, 1.6)) { antes = false; continue }
      const z = chaoEm(xv, yv)
      // a faixa de cada lado da vaga (a da esquerda só se a vizinha não pôs) e o fundo, no chão
      for (const sx of antes ? [1] : [-1, 1]) pinturas.push(new PlaneGeometry(0.12, V.fundo).rotateX(-Math.PI / 2).translate(xv + sx * V.larg / 2, z + 0.02, -yv))
      pinturas.push(new PlaneGeometry(V.larg, 0.12).rotateX(-Math.PI / 2).translate(xv, z + 0.02, -(yv - lado * V.fundo / 2)))
      antes = true
      if (rnd() < 0.15) carros.push({ m: new Matrix4().makeRotationY((lado > 0 ? -1 : 1) * Math.PI / 2 + (rnd() - 0.5) * 0.06).setPosition(xv + (rnd() - 0.5) * 0.3, z, -yv), cor: [0x64748b, 0x0ea5e9, 0xe2e8f0, 0x1f2937, 0xb91c1c, 0xf8fafc, 0x84cc16, 0x334155, 0x9ca3af][Math.floor(rnd() * 9)] })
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
  // e no miolo, nos corredores entre as fileiras de vagas: duas calhas de tubo por vão
  for (const q of pilares) for (const fx of [0.3, 0.7]) {
    const x = q.x + PX * fx, y = q.y + PY / 2
    if (!sc.cabe(x, y)) continue
    const m = new Matrix4().makeTranslation(x, tetoEm(x, y), -y)
    luzes.push(bloco(2.4, 0.1, 0.22, 0, -0.06, 0, 0xeef6ff).applyMatrix4(m)); fixas.push(bloco(2.6, 0.16, 0.4, 0, 0.02, 0, 0x9aa0a8).applyMatrix4(m))
  }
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
    // o duto de ventilação de chapa por cima do cano cinza, com a boca de grelha a cada 12 m e as presilhas
    if (lado > 0) {
      const m = naRua(p, i, lado * (p.muro + 3), h)
      fixas.push(bloco(comp, 0.5, 0.9, 0, -0.32, 0, 0xa3aab2).applyMatrix4(m))
      for (let a = -comp / 2 + 6; a < comp / 2 - 3; a += 12) fixas.push(bloco(0.9, 0.06, 0.6, a, -0.6, 0, 0x3a3f47).applyMatrix4(m), bloco(0.06, 0.12, 1.0, a + 2, -0.08, 0, 0x6b7280).applyMatrix4(m))
    }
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
  // antes de cada curva: a descida para o andar de baixo, a subida para a saída, ou a saída de sempre
  for (const c of p.curvas) {
    if (c.nome.endsWith("(saída)")) continue
    const dz = p.z[(c.fim + 1) % p.n] - p.z[c.ini], depois = andarDe(p.z[(c.fim + 1) % p.n])
    placa((c.ini - 30 + p.n) % p.n, c.lado, dz < -1 ? 5 + depois : dz > 1 ? 8 : 0)
  }
  const rampa = p.retas.find((r) => r.nome === "Rampa de Saída")
  if (rampa) placa(rampa.ini + 12, -1, 8)
  for (const r of p.retas) placa(Math.round((r.ini + r.fim) / 2), 1, 1 + andarDe(p.z[Math.round((r.ini + r.fim) / 2)]))
  const meioC = p.retas.find((r) => r.nome === "Corredor C")
  if (meioC) placa(meioC.ini + 30, -1, 4)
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
      for (let k = 0; k < 6; k++) fixas.push(bloco(0.17, 0.5, 0.17, 2.2, 1.35 + k * 1, 1.6, 0xd11a2a).applyMatrix4(m)) // as listras vermelhas do braço
      // o totem do tíquete do outro lado, com a tela acesa e o aviso de pagar antes
      fixas.push(bloco(0.6, 1.4, 0.5, -2.4, 0.7, 1.7, 0x2f343d).applyMatrix4(m), bloco(0.9, 0.12, 0.9, -2.4, 0.06, 1.7, 0xf2c21b).applyMatrix4(m))
      luzes.push(bloco(0.36, 0.26, 0.04, -2.4, 1.1, 1.97, 0x9fe0ff).applyMatrix4(m))
      placas.push(quadroDoAtlas(3.4, 0.56, atlas.v(9), new Matrix4().makeTranslation(0, 3.35, 1.32).premultiply(m)))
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

  if (placas.length) s.add(new Mesh(juntar(placas), new MeshBasicMaterial({ map: atlas.tex, side: DoubleSide })))
  if (fixas.length) s.add(new Mesh(juntar(fixas), new MeshLambertMaterial({ vertexColors: true })))
  if (luzes.length) s.add(new Mesh(juntar(luzes), new MeshBasicMaterial({ vertexColors: true })))
  return [duro, sc.bloqueio, (x, y) => pilarPerto(x, y, 1.5)]
}
