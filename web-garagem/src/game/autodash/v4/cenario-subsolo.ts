// AutoDash V4 — o cenário da Garagem do Subsolo (estudo 19, frente 1): o estacionamento de um
// prédio em três andares. O chão e o teto de concreto acompanham o andar de cada trecho (e descem
// junto com as rampas), pilares numa grade com a cor do andar no pé, vagas pintadas com carros
// parados, vigas e canos no teto, tubos de luz fria, o piso de epóxi refletindo, as setas no chão, as placas de SAÍDA acesas, a cancela da
// portaria e o hall do elevador. Fechado por paredes: o horizonte é o concreto.
//
// Desempenho: os carros são `InstancedMesh`; o chão e o teto, uma malha cada; o resto parado e de
// cor lisa, uma malha só; o que é pintado (siglas, portas, manchas, sombras), outra, com o atlas de
// subsolo-texturas.ts. Nenhuma luz de verdade: o tubo é cor própria; o halo e o reflexo no chão são
// uma malha aditiva só.
import { comInteriores } from "./interiores"
import {
  AdditiveBlending, BufferAttribute, type BufferGeometry, BufferGeometry as Geometria, DoubleSide, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, PlaneGeometry, RepeatWrapping, type Scene, CanvasTexture, SRGBColorSpace,
} from "three"
import { type Pista, pontoLateral } from "./pista"
import { type Altura, sorteio, texHalo } from "./cenario-pecas"
import { atlasDeLetreiros, carroParado, deFrente, emBlocos, guardarSocorro, naRua, quadroDoAtlas, vizinhanca } from "./cenario-cidade"
import { SOCORRO, bloco, cilindro, juntar } from "./posto-guincho3d"
import { QUADROS, Quadros, atlasGaragem, texPisoGaragem2 } from "./subsolo-texturas"
import type { Grade } from "./acabamento"
import type { Luz } from "./hora"

/**
 * A luz da garagem (ambiente.ts espalha estes valores na linha dele): tubo frio vindo do teto (o
 * "sol" quase a pino, branco-azulado) e o concreto cinza devolvendo. O pacote G afina.
 */
export const SUBSOLO_LUZ: Pick<Luz, "sol" | "ceuLuz" | "chaoLuz" | "hemisferio" | "ambiente"> = {
  sol: { cor: 0xe2f4f0, forca: 0.95, pos: [240, 600, 170] }, ceuLuz: 0xd6ece8, chaoLuz: 0x3b4243, hemisferio: 1.18, ambiente: 0.46,
}
/** A cor da garagem no acabamento (acabamento.ts `GRADES`): o verde frio da lâmpada fluorescente. */
export const SUBSOLO_GRADE: Grade = { exposicao: 1.04, contraste: 1.1, saturacao: 0.95, sombra: [0, 0.012, 0.011], luz: [0.95, 1.03, 1], vinheta: 0.32 }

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
  zebra: { ate: 1.5, cinta: [1.65, 2.05] as const },
  /** A viga de concreto na linha dos pilares: meia largura e quanto desce da laje. */
  viga: { meia: 0.22, alto: 0.5 },
  /** A faixa pintada na parede na cor do andar (m do chão) e até onde vai a sujeira do pé. */
  faixaDaParede: [0.9, 1.3] as const, sujeira: 0.7,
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
  ["↓ P1 · 1º SUBSOLO", "#ffffff"], ["↓ P2 · 2º SUBSOLO", "#ffffff"], ["↑ SAÍDA", "#7dff9a"], ["PAGUE ANTES DE SAIR", "#ffd23f"], ["ESCADA ↑", "#7dff9a"],
] as const
/** As cores dos carros parados e, de vez em quando, um coberto com a lona empoeirada. */
const CORES = [0x64748b, 0x0ea5e9, 0x84cc16, 0xec4899, 0xe2e8f0, 0x7c3aed, 0x1f2937, 0xb91c1c, 0xf8fafc, 0xf59e0b, 0x0f766e, 0x1e3a8a, 0x9ca3af, 0x7c2d12, 0xfde047, 0x334155]
/** Comprimento e altura de cada tipo sobre o mesmo carro: sedã, hatch, utilitário e furgão (e a chance acumulada). */
const TIPOS = [[1, 1, 0.45], [0.92, 0.95, 0.7], [1.05, 1.15, 0.9], [1.15, 1.3, 1]] as const

/** A cor do andar no pé dos pilares (térreo azul, 1º subsolo verde, 2º laranja). */
const COR_DO_ANDAR = [0x2f7fd6, 0x2fae5a, 0xf08a24]
const andarDe = (z: number) => (z > -2 ? 0 : z > -6 ? 1 : 2)

/**
 * A fachada dos prédios do outro lado da rua (dono, 28/12: "esses prédios que parecem um png 2d"):
 * o concreto escuro, um andar de 3 m por linha e uma janela de 2,5 m por coluna, umas acesas (quente
 * ou fria), uns andares todos apagados, a laje marcada. Repete nos dois sentidos; cada prédio começa
 * num ponto sorteado, para as fachadas vizinhas não se repetirem.
 */
function texFachada(): CanvasTexture {
  const L = 512, cel = 32, cv = document.createElement("canvas"); cv.width = L; cv.height = L
  const x = cv.getContext("2d")!, rnd = sorteio(5233)
  x.fillStyle = "#171b2b"; x.fillRect(0, 0, L, L)
  for (let a = 0; a < L / cel; a++) {
    const apagado = rnd() < 0.22
    for (let c = 0; c < L / cel; c++) {
      const acesa = !apagado && rnd() < 0.42
      x.fillStyle = acesa ? (rnd() < 0.72 ? "#ffd58a" : "#bfe3ff") : rnd() < 0.5 ? "#252c42" : "#1f2538"
      x.fillRect(c * cel + 6, a * cel + 8, cel - 12, cel - 14)
      if (acesa && rnd() < 0.3) { x.fillStyle = "rgba(20,20,30,0.55)"; x.fillRect(c * cel + 6, a * cel + 8, (cel - 12) / 2, cel - 14) } // a cortina
    }
    x.fillStyle = "#222839"; x.fillRect(0, a * cel + cel - 4, L, 4)
  }
  const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping
  return t
}

/** Um quadro (4 cantos x, altura, y da física) com uv em metros de fachada (2,5 m × 3 m por janela). */
function quadroFachada(pos: number[], uv: number[], a: readonly [number, number], b: readonly [number, number], base: number, alto: number, u0: number, v0: number) {
  const larg = Math.hypot(b[0] - a[0], b[1] - a[1]), U = 2.5 * 16, V = 3 * 16
  const c = [[a[0], base, a[1], u0, v0], [b[0], base, b[1], u0 + larg / U, v0], [b[0], base + alto, b[1], u0 + larg / U, v0 + alto / V], [a[0], base + alto, a[1], u0, v0 + alto / V]]
  for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(c[k][0], c[k][1], -c[k][2]); uv.push(c[k][3], c[k][4]) }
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
  // `passo`: de quantas em quantas células vai um vértice (o teto é liso e vai de 2 em 2: um quarto
  // dos triângulos, que pagam as vigas)
  const grade = (alturas: Float32Array, deBaixo: boolean, passo: number) => {
    const lx = Math.ceil((nx - 1) / passo) + 1, ly = Math.ceil((ny - 1) / passo) + 1
    const pos = new Float32Array(lx * ly * 3), uv = new Float32Array(lx * ly * 2), idx: number[] = []
    for (let gy = 0; gy < ly; gy++) for (let gx = 0; gx < lx; gx++) {
      const k = gy * lx + gx, ix = Math.min(nx - 1, gx * passo), iy = Math.min(ny - 1, gy * passo), x = W + ix * C, y = S + iy * C
      pos.set([x, alturas[iy * nx + ix], -y], k * 3); uv.set([(x + 3000) / 6000, (y + 3000) / 6000], k * 2)
      if (gx < lx - 1 && gy < ly - 1) {
        if (deBaixo) idx.push(k, k + lx, k + 1, k + 1, k + lx, k + lx + 1)
        else idx.push(k, k + 1, k + lx, k + 1, k + lx + 1, k + lx)
      }
    }
    const g = new Geometria(); g.setAttribute("position", new BufferAttribute(pos, 3)); g.setAttribute("uv", new BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals()
    return g
  }
  s.add(new Mesh(grade(hChao, false, 1), new MeshLambertMaterial({ map: texPisoGaragem2(), polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })))
  // o teto, visto de baixo: concreto liso e escuro (a luz vem dos tubos)
  s.add(new Mesh(grade(hTeto, true, 2), new MeshLambertMaterial({ color: 0x5f6663, emissive: 0x151a18 })))
  /** A altura da malha (grade de `passo` células) no ponto. */
  const naMalha = (h: Float32Array, passo: number, x: number, y: number) => {
    const fx = Math.max(0, Math.min(nx - 1.001, (x - W) / C)), fy = Math.max(0, Math.min(ny - 1.001, (y - S) / C))
    const ix = Math.floor(fx / passo) * passo, iy = Math.floor(fy / passo) * passo, jx = Math.min(nx - 1, ix + passo), jy = Math.min(ny - 1, iy + passo)
    const u = (fx - ix) / (jx - ix), v = (fy - iy) / (jy - iy)
    return (h[iy * nx + ix] * (1 - u) + h[iy * nx + jx] * u) * (1 - v) + (h[jy * nx + ix] * (1 - u) + h[jy * nx + jx] * u) * v
  }
  const tetoEm = (x: number, y: number) => naMalha(hTeto, 2, x, y)
  const pisoEm = (x: number, y: number) => naMalha(hChao, 1, x, y)

  const fixas: BufferGeometry[] = [], luzes: BufferGeometry[] = [], pinturas: BufferGeometry[] = []
  // o que é pintado com o atlas (`decalques`), o concreto montado quadro a quadro (`obra`) e o brilho
  const decalques = new Quadros(), obra = new Quadros(), brilho = new Quadros()
  /** Um quadro deitado no chão, `lx` × `ly` m, girado `g` (rumo da física); os cantos seguem a rampa. */
  const noChao = (x: number, y: number, lx: number, ly: number, g: number, r: (typeof QUADROS)["zebra"] | null, alto = 0.025, cor = 0xffffff, em = decalques) => {
    const c = Math.cos(g), sn = Math.sin(g)
    const q = (a: number, b: number) => {
      const X = x + a * lx / 2 * c - b * ly / 2 * sn, Y = y + a * lx / 2 * sn + b * ly / 2 * c
      return [X, pisoEm(X, Y) + alto, -Y] as const
    }
    em.quadro(q(-1, -1), q(1, -1), q(1, 1), q(-1, 1), r, cor)
  }
  /** Um quadro em pé, de frente para (`nx3`, `ny3`) da física, com o centro em (x, y, z do Three). */
  const emPe = (x: number, y: number, z: number, nx3: number, ny3: number, larg: number, alto: number, r: (typeof QUADROS)["zebra"]) => {
    const dx = -ny3 * larg / 2, dy = nx3 * larg / 2
    decalques.quadro([x - dx, z - alto / 2, -(y - dy)], [x + dx, z - alto / 2, -(y + dy)], [x + dx, z + alto / 2, -(y + dy)], [x - dx, z + alto / 2, -(y - dy)], r)
  }
  const atlas = atlasDeLetreiros(PLACAS, "#0d3b1f")
  const placas: BufferGeometry[] = []

  // ── as paredes da garagem: no térreo, abertas para a rua em parte (o peitoril embaixo, a viga em
  // cima e a rua de fora no vão), no resto de concreto até a laje. De dentro só se vê a face, pintada
  // de baixo para cima: a sujeira do pé, o concreto e a faixa na cor do andar ──
  const altoParede = Math.max(...Array.from(hTeto)) + 2, baixo = Math.min(...Array.from(hChao)) - 1, Ab = G.abertura
  const fundos: BufferGeometry[] = []
  const ruas: { x: number; y: number; ux: number; uy: number; nx: number; ny: number; comp: number; chao: number }[] = []
  let porta = 0
  for (const [w, d, x, y, ux, uy, nx2, ny2] of [[E - W + 4, 2, (W + E) / 2, S - 1, 1, 0, 0, 1], [E - W + 4, 2, (W + E) / 2, N + 1, 1, 0, 0, -1], [2, N - S + 4, W - 1, (S + N) / 2, 0, 1, 1, 0], [2, N - S + 4, E + 1, (S + N) / 2, 0, 1, -1, 0]] as const) {
    const comp = Math.max(w, d), n = Math.max(1, Math.round(comp / Ab.vao)), passo = comp / n
    let abriu = Infinity
    for (let k = 0; k < n; k++) {
      const a = -comp / 2 + passo * (k + 0.5), cx = x + ux * a, cy = y + uy * a
      // o chão e o teto logo para dentro da parede: só abre no térreo, onde cabe gente olhar a rua
      const dx = cx + nx2 * 4, dy = cy + ny2 * 4, ch = chaoEm(dx, dy), te = tetoEm(dx, dy)
      const abre = k % Ab.cada !== 0 && k !== n - 1 && ch > -2 && te - ch > Ab.peitoril + Ab.viga + 2 && !noPatio(dx, dy)
      // a face de dentro (a 1 m do eixo da parede), da esquerda para a direita de quem olha
      const fx = cx + nx2, fy = cy + ny2, tx = -ny2 * passo / 2, ty = nx2 * passo / 2
      // as alturas são medidas do chão (`de` + metros) e seguem o chão das duas pontas do vão, sem
      // degrau de um vão para o outro; `null` é a altura fixa (o pé e o topo da parede)
      const chA = chaoEm(dx - tx, dy - ty), chB = chaoEm(dx + tx, dy + ty)
      const faixa = (z0: number, z1: number, c0: number, c1 = c0, segue0 = true, segue1 = true) => {
        const a0 = segue0 ? chA + z0 - ch : z0, b0 = segue0 ? chB + z0 - ch : z0, a1 = segue1 ? chA + z1 - ch : z1, b1 = segue1 ? chB + z1 - ch : z1
        if (a1 > a0 || b1 > b0) obra.quadro([fx - tx, a0, -(fy - ty)], [fx + tx, b0, -(fy + ty)], [fx + tx, Math.max(b0, b1), -(fy + ty)], [fx - tx, Math.max(a0, a1), -(fy - ty)], null, [c0, c0, c1, c1])
      }
      const pe = ch + G.abaixo + Ab.peitoril, topo = te - Ab.viga, [f0, f1] = G.faixaDaParede
      faixa(baixo, ch, 0x3f4644, 0x3f4644, false)
      faixa(ch, ch + G.sujeira, 0x4a504d, 0x89928e)
      faixa(ch + G.sujeira, ch + f0, 0x89928e)
      faixa(ch + f0, abre ? Math.min(pe, ch + f1) : ch + f1, COR_DO_ANDAR[andarDe(ch)])
      if (!abre) {
        faixa(ch + f1, altoParede, 0x89928e, 0x89928e, true, false)
        // a porta da escada com a placa acesa, a mangueira, o exaustor no alto e o número da vaga
        if (noPatio(dx, dy) || te - ch < 5) continue
        const qx = fx + nx2 * 0.03, qy = fy + ny2 * 0.03, piso = pisoEm(dx, dy)
        if (k % 6 === 3) {
          emPe(qx, qy, piso + 1.35, nx2, ny2, 1.7, 2.6, QUADROS.porta)
          placas.push(quadroDoAtlas(1.9, 0.34, atlas.v(porta++ % 2 ? 10 : 0), new Matrix4().makeRotationY(Math.atan2(nx2, -ny2)).setPosition(qx, piso + 3, -qy)))
          noChao(qx + nx2 * 1.3, qy + ny2 * 1.3, 3, 1.4, ux ? 0 : Math.PI / 2, QUADROS.pedestre)
        } else if (k % 6 === 5) emPe(qx, qy, piso + 1.2, nx2, ny2, 0.95, 1.25, QUADROS.armario)
        else if (k % 2) emPe(qx, qy, piso + 2.1, nx2, ny2, 1.5, 1.1, QUADROS.numeros[(k >> 1) % QUADROS.numeros.length])
        if (k % 4 === 1) emPe(qx, qy, piso + 4.6, nx2, ny2, 1.7, 1.7, QUADROS.exaustor)
        // a água empoçada e a grelha junto da parede
        if (k % 3 === 0) noChao(dx + ux * 2, dy + uy * 2, 5.5, 2.8, ux ? 0 : Math.PI / 2, QUADROS.agua[k % 2])
        else if (k % 3 === 1) noChao(cx + nx2 * 1.5, cy + ny2 * 1.5, 3.4, 0.7, ux ? 0 : Math.PI / 2, QUADROS.grelha)
        continue
      }
      faixa(ch + f1, pe, 0x89928e)
      faixa(topo, altoParede, 0x7b8480, 0x7b8480, false, false)
      fixas.push(bloco(ux ? passo : 0.5, 0.08, ux ? 0.5 : passo, cx + nx2 * 1.2, pe + 0.04, -(cy + ny2 * 1.2), 0xb6bac0)) // o rufo do peitoril
      // a rua lá fora: os prédios de verdade são montados depois da volta, para a parede toda
      abriu = Math.min(abriu, ch)
    }
    if (abriu < Infinity) ruas.push({ x, y, ux, uy, nx: nx2, ny: ny2, comp, chao: abriu })
  }
  // ── a rua lá fora, de verdade (dono, 28/12: "esses prédios que parecem um png 2d"): antes era um
  // quadro pintado a 9 m de cada vão, chapado. Agora, de cada parede que abre: o asfalto, a calçada
  // com o meio-fio e os postes acesos; a fileira de prédios do outro lado da rua (fachada com
  // janelas, as laterais à mostra entre um e outro) e uma segunda, mais alta, atrás; e o céu pintado
  // de antes, bem ao longe, só como o horizonte. Ao andar, um passa na frente do outro ──
  const fachadas: number[] = [], uvFachada: number[] = [], sortePredio = sorteio(7907)
  for (const r of ruas) {
    const ox = -r.nx, oy = -r.ny, base = r.chao - 0.15, meio = r.comp / 2 + 14
    const em = (a: number, d: number, h: number) => [r.x + r.ux * a + ox * d, h, r.y + r.uy * a + oy * d] as const
    // o asfalto, a faixa do meio, a calçada de lá com o meio-fio e os postes (caixas da malha fixa)
    const caixa = (a0: number, a1: number, d0: number, d1: number, h0: number, h1: number, cor: number) => {
      const a = (a0 + a1) / 2, d = (d0 + d1) / 2, la = a1 - a0, ld = d1 - d0
      fixas.push(bloco(r.ux ? la : ld, h1 - h0, r.ux ? ld : la, r.x + r.ux * a + ox * d, (h0 + h1) / 2, -(r.y + r.uy * a + oy * d), cor))
    }
    caixa(-meio, meio, 1, 18, base - 0.3, base, 0x1f1f25)
    for (let a = -meio; a < meio; a += 6) caixa(a, a + 3, 10.8, 11.2, base, base + 0.02, 0xcfc6a8)
    caixa(-meio, meio, 18, 23, base - 0.3, base + 0.18, 0x3b3a40)
    caixa(-meio, meio, 17.85, 18.15, base, base + 0.2, 0x8d8a82)
    for (let a = -meio + 9; a < meio; a += 26) {
      caixa(a, a + 0.3, 19.85, 20.15, base, base + 7, 0x2b2d33)
      caixa(a - 0.4, a + 0.7, 19.3, 20.2, base + 6.7, base + 7.1, 0xffe0a0)
    }
    // as duas fileiras de prédios: a da frente na calçada de lá, a de trás mais alta
    for (const [d, hMin, hMax, fMin, fMax] of [[22, 9, 30, 10, 18], [46, 22, 60, 14, 24]] as const) {
      for (let a = -meio; a < meio;) {
        const larg = 9 + sortePredio() * 15, fundo = fMin + sortePredio() * (fMax - fMin), alto = 3 * Math.round((hMin + sortePredio() * (hMax - hMin)) / 3)
        const recuo = d + sortePredio() * 3, u0 = sortePredio(), v0 = Math.floor(sortePredio() * 16) / 16
        const pa = em(a, recuo, 0), pb = em(a + larg, recuo, 0), qa = em(a, recuo + fundo, 0), qb = em(a + larg, recuo + fundo, 0)
        quadroFachada(fachadas, uvFachada, [pa[0], pa[2]], [pb[0], pb[2]], base, alto, u0, v0)
        quadroFachada(fachadas, uvFachada, [qa[0], qa[2]], [pa[0], pa[2]], base, alto, u0 + 0.5, v0)
        quadroFachada(fachadas, uvFachada, [pb[0], pb[2]], [qb[0], qb[2]], base, alto, u0 + 0.25, v0)
        a += larg + 1 + sortePredio() * 4
      }
    }
    // o céu e a silhueta pintados de antes, a 110 m: o horizonte atrás dos prédios
    const L = r.comp + 260, ce = em(0, 110, base - 2), giro = Math.atan2(r.nx, -r.ny)
    const fundo = new PlaneGeometry(L, 95), uv = fundo.getAttribute("uv") as BufferAttribute
    for (let q = 0; q < uv.count; q++) uv.setX(q, uv.getX(q) * L / 240)
    fundo.translate(0, 95 / 2, 0).rotateY(giro).translate(ce[0], ce[1], -ce[2])
    fundos.push(fundo)
  }
  if (fundos.length) s.add(new Mesh(juntar(fundos), new MeshBasicMaterial({ map: texRuaDeFora(), fog: false })))
  if (fachadas.length) {
    const g = new Geometria(); g.setAttribute("position", new BufferAttribute(new Float32Array(fachadas), 3)); g.setAttribute("uv", new BufferAttribute(new Float32Array(uvFachada), 2))
    // cada janela acesa abre para uma sala (interiores.ts): 16 janelas por 1 de uv
    s.add(new Mesh(g, comInteriores(new MeshBasicMaterial({ map: texFachada(), side: DoubleSide, fog: false }), [16, 16], "mapa")))
  }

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
  if (pilares.length) {
    const Z = G.zebra, L = 2 * G.meioPilar
    // o corpo e a cinta na cor do andar vão para as fixas; a saia zebrada e a sigla são pintura do
    // atlas (a zebra eram 6 caixas por pilar; agora 4 quadros)
    pilares.forEach((q, k) => {
      const andar = andarDe(q.chao)
      o.position.set(q.x, q.chao, -q.y); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.updateMatrix()
      fixas.push(bloco(L, q.teto - q.chao, L, 0, (q.teto - q.chao) / 2, 0, 0xb6bdb9).applyMatrix4(o.matrix))
      fixas.push(bloco(L + 0.03, Z.cinta[1] - Z.cinta[0], L + 0.03, 0, (Z.cinta[0] + Z.cinta[1]) / 2, 0, COR_DO_ANDAR[andar]).applyMatrix4(o.matrix))
      for (const [fx, fy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const d = G.meioPilar + 0.025
        emPe(q.x + fx * d, q.y + fy * d, q.chao + Z.ate / 2, fx, fy, L + 0.04, Z.ate, QUADROS.zebra)
        emPe(q.x + fx * d, q.y + fy * d, q.chao + 2.6, fx, fy, 0.82, 0.82, QUADROS.siglas[andar])
      }
      noChao(q.x, q.y, 2.3, 2.3, 0, QUADROS.sombra, 0.02) // a sombra de contato no pé
      if (k % 3 === 1) { // o extintor no suporte, com a placa vermelha em cima
        fixas.push(bloco(0.3, 0.7, 0.3, G.meioPilar + 0.17, 1.15, 0, 0xc81e1e).applyMatrix4(o.matrix), bloco(0.08, 0.18, 0.08, G.meioPilar + 0.17, 1.58, 0, 0x1f2328).applyMatrix4(o.matrix))
        fixas.push(bloco(0.04, 0.4, 0.32, G.meioPilar + 0.02, 2.0, 0, 0xd11a2a).applyMatrix4(o.matrix))
      }
    })
  }

  // ── as vigas de concreto na grade dos pilares (três faces cada vão: o fundo e os lados), fora do
  // pátio do guincho e da boca da largada (ali o pórtico quase encosta na laje) ──
  const Vg = G.viga, naLargada = (x: number, y: number) => (x - p.x[0]) ** 2 + (y - p.y[0]) ** 2 < 14 ** 2
  const viga = (ax: number, ay: number, bx: number, by: number) => {
    if (noPatio(ax, ay) || noPatio(bx, by) || naLargada((ax + bx) / 2, (ay + by) / 2)) return
    const d = Math.hypot(bx - ax, by - ay), px = -(by - ay) / d * Vg.meia, py = (bx - ax) / d * Vg.meia
    const ha = tetoEm(ax, ay), hb = tetoEm(bx, by), la = ha - Vg.alto, lb = hb - Vg.alto
    obra.quadro([ax + px, la, -(ay + py)], [bx + px, lb, -(by + py)], [bx - px, lb, -(by - py)], [ax - px, la, -(ay - py)], null, 0x9aa39e)
    for (const l of [1, -1]) {
      const A = [ax + l * px, la, -(ay + l * py)] as const, B = [bx + l * px, lb, -(by + l * py)] as const
      const C2 = [bx + l * px, hb, -(by + l * py)] as const, D = [ax + l * px, ha, -(ay + l * py)] as const
      if (l > 0) obra.quadro(B, A, D, C2, null, 0x7c8682)
      else obra.quadro(A, B, C2, D, null, 0x7c8682)
    }
  }
  // as vigas principais vão de pilar a pilar em y = fileira; as de través, só a cada dois pilares
  for (let y = y0p; y < N; y += PY) for (let x = W; x < E - 1; x += PX) viga(x, y, Math.min(E, x + PX), y)
  for (let x = x0p; x < E; x += PX * 2) for (let y = S; y < N - 1; y += PY) viga(x, y, x, Math.min(N, y + PY))

  // ── as letras grandes do andar no chão, ao lado das rampas (antes das vagas, que deixam o lugar) ──
  const reservados: { x: number; y: number }[] = []
  const reservado = (x: number, y: number) => reservados.some((q) => (q.x - x) ** 2 + (q.y - y) ** 2 < 4.5 ** 2)
  for (const t of p.retas) {
    if (!["Corredor do Térreo", "Corredor A", "Corredor B", "Corredor C", "Rampa de Saída"].includes(t.nome ?? "")) continue
    for (const i of [t.ini + 14, t.fim - 24]) for (const lado of [1, -1]) {
      const d = sc.limite(i, lado) + 3.2, q = pontoLateral(p, i, lado * d)
      const cabe = [[-2, -2], [2, -2], [-2, 2], [2, 2]].every(([a, b]) => sc.cabe(q.x + a, q.y + b))
      if (!cabe || noPatio(q.x, q.y) || pilarPerto(q.x, q.y, 3) || reservado(q.x, q.y)) continue
      reservados.push(q)
      noChao(q.x, q.y, 3.8, 3.8, p.rumo[i] - Math.PI / 2, QUADROS.andares[andarDe(p.z[i])], 0.03)
      break
    }
  }

  // ── as vagas pintadas e os carros parados nelas, nas retas, de frente para a pista ──
  const V = G.vaga, carros: { m: Matrix4; cor: number }[] = []
  /** O carro da vaga: o tipo, a cor, a sombra de contato e, de vez em quando, a lona. */
  const estacionar = (m: Matrix4) => {
    const e = m.elements, cx = e[12], cy = -e[14], giro = Math.atan2(-e[2], e[0])
    const t = rnd(), [sx, sy] = TIPOS.find((q) => t < q[2]) ?? TIPOS[0]
    noChao(cx, cy, 4.9 * sx, 2.45, giro, QUADROS.sombra, 0.018)
    if (rnd() < 0.035) { // coberto: a lona cinza empoeirada por cima (nas fixas, sem instância)
      fixas.push(bloco(4.5 * sx, 0.8, 2, 0, 0.55, 0, 0x8f8d84).applyMatrix4(m), bloco(2.4 * sx, 0.55, 1.75, -0.2, 1.2, 0, 0x9d9a90).applyMatrix4(m))
      return
    }
    carros.push({ m: m.multiply(new Matrix4().makeScale(sx, sy, 1)), cor: CORES[Math.floor(rnd() * CORES.length)] })
  }
  /** O batente de concreto no fundo da vaga, com o topo amarelo. */
  const batente = (x: number, y: number, g: number) => {
    const c = Math.cos(g), sn = Math.sin(g), z = pisoEm(x, y)
    const v = (a: number, b: number, h: number) => [x + a * 0.85 * c - b * sn, z + h, -(y + a * 0.85 * sn + b * c)] as const
    obra.quadro(v(-1, -0.11, 0.15), v(1, -0.11, 0.15), v(1, 0.11, 0.15), v(-1, 0.11, 0.15), null, 0xd9b12c)
    obra.quadro(v(-1, -0.14, 0), v(1, -0.14, 0), v(1, -0.11, 0.15), v(-1, -0.11, 0.15), null, 0x8d9491)
  }
  for (const r of p.retas) for (const lado of [1, -1]) {
    for (let i = r.ini + 6; i < r.fim - 6; i += Math.max(1, Math.round(V.larg / (p.comprimento / p.n)))) {
      const d0 = sc.limite(i, lado) + 0.6, meio = pontoLateral(p, i, lado * (d0 + V.fundo / 2))
      let ok = true
      for (const [a, b] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const q = pontoLateral(p, i + a * V.larg * 0.45, lado * (d0 + V.fundo / 2 + b * V.fundo * 0.45))
        if (!sc.cabe(q.x, q.y) || noPatio(q.x, q.y)) ok = false
      }
      if (!ok || pilarPerto(meio.x, meio.y, 2) || reservado(meio.x, meio.y)) continue
      const z = chaoEm(meio.x, meio.y) + G.abaixo
      // a faixa da vaga (de um lado) e o fim dela, no chão
      // (a amostra é inteira: com `i − larg / 2` o naRua lia p.rumo[1,35], dava NaN e a malha das
      // pinturas inteira, setas e vagas, sumia pelo frustum com a esfera NaN)
      pinturas.push(new PlaneGeometry(0.12, V.fundo).rotateX(-Math.PI / 2).applyMatrix4(naRua(p, i - Math.round(V.larg / 2 / (p.comprimento / p.n)), lado * (d0 + V.fundo / 2), z + 0.02 - G.abaixo)))
      const fim = pontoLateral(p, i, lado * (d0 + V.fundo - 0.3))
      batente(fim.x, fim.y, p.rumo[i % p.n] + (lado < 0 ? Math.PI : 0))
      if (rnd() < 0.4) { const q = pontoLateral(p, i, lado * (d0 + V.fundo * (0.3 + rnd() * 0.35))), lz = 0.9 + rnd() * 1.1; noChao(q.x, q.y, lz, lz, rnd() * 6, QUADROS.oleo[Math.floor(rnd() * 3)], 0.022) }
      if (rnd() < 0.72) estacionar(naRua(p, i, lado * (d0 + V.fundo / 2), z - G.abaixo, Math.PI / 2 * (lado > 0 ? -1 : 1) + (rnd() - 0.5) * 0.06))
    }
  }
  // e no miolo (onde sobrar chão), as fileiras de vagas na grade dos pilares: seis vagas por vão, de
  // costas umas para as outras na linha dos pilares, com as faixas pintadas e a linha do fundo
  const tomadas = new Set<number>(), casa = (x: number, y: number) => Math.round(x / 1.5) * 65536 + Math.round(y / 1.5)
  for (const c of carros) { const e = c.m.elements; for (const [a, b] of [[0, 0], [1.4, 1.4], [-1.4, 1.4], [1.4, -1.4], [-1.4, -1.4]]) tomadas.add(casa(e[12] + a, -e[14] + b)) }
  const livreDeVaga = (x: number, y: number) => !tomadas.has(casa(x, y))
  let vagas = 0
  for (let y = y0p; y < N; y += PY) for (let x = x0p; x < E - PX; x += PX) for (const lado of [1, -1]) {
    const yv = y + lado * V.fundo / 2
    let antes = false
    for (let b = 0; b < 6; b++) {
      const xv = x + V.larg * (b + 0.5) + (PX - 6 * V.larg) / 2
      let ok = true
      for (const [a, c] of [[0, 0], [-1.2, -2.5], [1.2, -2.5], [-1.2, 2.5], [1.2, 2.5]]) if (!sc.cabe(xv + a, yv + c) || noPatio(xv + a, yv + c) || !livreDeVaga(xv + a, yv + c)) ok = false
      if (!ok || pilarPerto(xv, yv, 1.6) || reservado(xv, yv)) { antes = false; continue }
      const z = chaoEm(xv, yv)
      // a faixa de cada lado da vaga (a da esquerda só se a vizinha não pôs) e o fundo, no chão
      for (const sx of antes ? [1] : [-1, 1]) pinturas.push(new PlaneGeometry(0.12, V.fundo).rotateX(-Math.PI / 2).translate(xv + sx * V.larg / 2, z + 0.02, -yv))
      pinturas.push(new PlaneGeometry(V.larg, 0.12).rotateX(-Math.PI / 2).translate(xv, z + 0.02, -(yv - lado * V.fundo / 2)))
      antes = true
      batente(xv, yv - lado * (V.fundo / 2 - 0.3), lado > 0 ? Math.PI : 0)
      if (vagas++ % 41 === 7) { noChao(xv, yv, 2.1, 2.1, lado > 0 ? Math.PI : 0, QUADROS.reservada, 0.03); continue }
      if (rnd() < 0.3) { const lz = 0.9 + rnd() * 1.2; noChao(xv + (rnd() - 0.5), yv + (rnd() - 0.5) * 2.4, lz, lz, rnd() * 6, QUADROS.oleo[Math.floor(rnd() * 3)], 0.022) }
      if (rnd() < 0.15) estacionar(new Matrix4().makeRotationY((lado > 0 ? -1 : 1) * Math.PI / 2 + (rnd() - 0.5) * 0.06).setPosition(xv + (rnd() - 0.5) * 0.3, z, -yv))
    }
  }
  // em blocos pelo chão: os de fora da câmera não vão para a placa (cenario-cidade.ts, emBlocos)
  if (carros.length) emBlocos(s, carroParado(), new MeshLambertMaterial({ vertexColors: true }), carros)

  // as marcas de pneu fracas na entrada das curvas (as únicas pinturas minhas dentro da pista) e a
  // água no pé das rampas, fora dela
  for (const c of p.curvas) {
    const i = (c.ini - 8 + p.n) % p.n, q = pontoLateral(p, i, -c.lado * p.meia * 0.3)
    // (só onde o trecho é plano: o quadro segue o chão, não o asfalto)
    if (Math.abs(p.z[(i + 8) % p.n] - p.z[(i - 8 + p.n) % p.n]) < 0.2) noChao(q.x, q.y, 2, 11, p.rumo[i] - Math.PI / 2, QUADROS.pneu, p.z[i] + 0.022 - pisoEm(q.x, q.y))
    for (const lado of [1, -1]) {
      const j = (c.ini - 24 + p.n) % p.n, f = pontoLateral(p, j, lado * (sc.limite(j, lado) + 2))
      if (c.nome.startsWith("Espiral") && sc.cabe(f.x, f.y)) noChao(f.x, f.y, 6, 2.8, p.rumo[j], QUADROS.agua[lado > 0 ? 0 : 1], 0.02)
    }
  }

  // ── tubos de luz fria no teto, por cima de cada trecho, e o que eles jogam no chão: o epóxi polido
  // devolve cada tubo como um risco comprido (o miolo forte e a saia fraca), alinhado com ele ──
  /** Um tubo com o centro em (x, y), a calha em `h` (Three), no rumo `g`; `morto` fica cinza e apagado. */
  const tubo = (x: number, y: number, h: number, g: number, morto: boolean, alto: boolean, piso: number) => {
    const m = new Matrix4().makeRotationY(g).setPosition(x, h, -y)
    fixas.push(bloco(2.6, 0.16, 0.42, 0, 0.02, 0, 0x9aa29e).applyMatrix4(m))
    // a calha de dois tubos
    const cor = morto ? 0x565c5a : 0xeefff8
    for (const z of [-0.1, 0.1]) luzes.push(bloco(2.4, 0.08, 0.08, 0, -0.08, z, cor).applyMatrix4(m))
    if (morto) return
    const c = Math.cos(g), sn = Math.sin(g)
    const v = (a: number, b: number, dy: number) => [x + a * c - b * sn, h + dy, -(y + a * sn + b * c)] as const
    // o clarão comprido em volta do tubo: deitado (visto de baixo), em pé (de lado) e de topo
    brilho.quadro(v(-2, 0.65, -0.14), v(2, 0.65, -0.14), v(2, -0.65, -0.14), v(-2, -0.65, -0.14), null, 0x70998a)
    if (alto) {
      brilho.quadro(v(-2, 0, -0.55), v(2, 0, -0.55), v(2, 0, 0.3), v(-2, 0, 0.3), null, 0x3c544c)
      brilho.quadro(v(0, -0.8, -0.6), v(0, 0.8, -0.6), v(0, 0.8, 0.35), v(0, -0.8, 0.35), null, 0x6f9b8c)
    }
    // o reflexo no piso: a saia larga e o miolo estreito e forte (±1,1 × 3,5 m e ±0,3 × 2,2 m)
    const chao = (lx: number, ly: number, tom: number, dz: number) => {
      const q = (a: number, b: number) => [x + a * lx * c - b * ly * sn, piso + dz, -(y + a * lx * sn + b * ly * c)] as const
      brilho.quadro(q(-1, -1), q(1, -1), q(1, 1), q(-1, 1), null, tom)
    }
    chao(5.2, 1.5, 0x2f4a44, 0.012); chao(3.8, 0.3, 0x719c90, 0.016)
  }
  for (let i = 0; i < p.n; i += 9) for (const lado of [1, -1]) {
    if ((i / 9) % 2 && lado < 0) continue
    const q = pontoLateral(p, i, lado * p.meia * 0.5)
    // pendurado abaixo da viga (menos na boca da largada, onde o pórtico quase encosta)
    const h = tetoEm(q.x, q.y) - (naLargada(q.x, q.y) ? 0 : Vg.alto + 0.1)
    tubo(q.x, q.y, h, p.rumo[i], false, lado > 0, p.z[i] + 0.04)
  }
  // e no miolo, nos corredores entre as fileiras de vagas: duas calhas de tubo por vão; duas delas,
  // no canto escuro do fundo, queimadas
  const miolo: { x: number; y: number }[] = []
  for (const q of pilares) for (const fx of [0.3, 0.7]) {
    const x = q.x + PX * fx, y = q.y + PY / 2
    if (sc.cabe(x, y)) miolo.push({ x, y })
  }
  const noCanto = (q: { x: number; y: number }) => (q.x - W) ** 2 + (q.y - S) ** 2
  const mortos = new Set([...miolo].sort((a, b) => noCanto(a) - noCanto(b)).slice(0, 2))
  for (const q of miolo) tubo(q.x, q.y, tetoEm(q.x, q.y), 0, mortos.has(q), false, pisoEm(q.x, q.y))

  // os canos do teto ao longo das retas (água e incêndio, vermelho, com os chuveiros), a eletrocalha e o duto
  for (const r of p.retas) for (const [lado, cr] of [[1, 0x9aa0a8], [-1, 0xb91c1c]] as const) {
    const i = Math.round((r.ini + r.fim) / 2), comp = (r.fim - r.ini) * (p.comprimento / p.n)
    const q = pontoLateral(p, i, lado * (p.muro + 1)), h = tetoEm(q.x, q.y)
    if (Math.abs(p.z[r.ini] - p.z[r.fim]) > 0.5) continue // na rampa o cano não acompanha a laje
    fixas.push(cilindro(0.11, comp, 0, 0, 0, cr, 5).rotateZ(Math.PI / 2).translate(0, -0.66, 0).applyMatrix4(naRua(p, i, lado * (p.muro + 1), h)))
    if (lado < 0) {
      for (let a = -comp / 2 + 5; a < comp / 2 - 2; a += 10) fixas.push(bloco(0.1, 0.22, 0.1, a, -0.86, 0, 0xc9ced2).applyMatrix4(naRua(p, i, lado * (p.muro + 1), h)))
      // a eletrocalha, com os cabos pretos dentro
      const m = naRua(p, i, lado * (p.muro + 2.6), h)
      fixas.push(bloco(comp, 0.06, 0.55, 0, -0.72, 0, 0x8d9693).applyMatrix4(m), bloco(comp, 0.08, 0.3, 0, -0.66, 0, 0x1b1f1f).applyMatrix4(m))
    } else {
      // o duto de ventilação de chapa por cima do cano cinza, com a boca de grelha a cada 12 m e as presilhas
      const m = naRua(p, i, lado * (p.muro + 3), h)
      fixas.push(bloco(comp, 0.5, 0.9, 0, -0.78, 0, 0xa3aab2).applyMatrix4(m))
      for (let a = -comp / 2 + 6; a < comp / 2 - 3; a += 12) fixas.push(bloco(0.9, 0.06, 0.6, a, -1.06, 0, 0x3a3f47).applyMatrix4(m), bloco(0.06, 0.55, 1.0, a + 2, -0.3, 0, 0x6b7280).applyMatrix4(m))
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
      noChao(pontoLateral(p, i, lado * (d - 1.4)).x, pontoLateral(p, i, lado * (d - 1.4)).y, 9, 2.4, p.rumo[i], QUADROS.pedestre, 0.03) // o caminho do pedestre
      for (const sx of [-2.4, 2.4]) { fixas.push(bloco(1.9, 2.6, 0.1, sx, 1.3, 0.03, 0xbfc5cc).applyMatrix4(m)); luzes.push(bloco(0.3, 0.3, 0.05, sx + 1.4, 1.5, 0.08, 0xffb020).applyMatrix4(m)) }
      luzes.push(bloco(8, 0.15, 0.05, 0, 3.1, 0.08, 0xeef6ff).applyMatrix4(m))
    }
  }

  if (placas.length) s.add(new Mesh(juntar(placas), new MeshBasicMaterial({ map: atlas.tex, side: DoubleSide })))
  if (!obra.vazio) fixas.push(obra.geometria())
  if (fixas.length) s.add(new Mesh(juntar(fixas), new MeshLambertMaterial({ vertexColors: true })))
  if (!decalques.vazio) {
    const map = atlasGaragem(COR_DO_ANDAR)
    const d = new Mesh(decalques.geometria(), new MeshLambertMaterial({ map, vertexColors: true, emissive: 0x262626, emissiveMap: map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))
    d.renderOrder = -2 // no chão, antes dos reflexos e da sombra dos carros
    s.add(d)
  }
  if (!brilho.vazio) {
    const b = new Mesh(brilho.geometria(), new MeshBasicMaterial({ map: texHalo(), vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }))
    b.material.forceSinglePass = true
    b.renderOrder = -1
    s.add(b)
  }
  if (luzes.length) s.add(new Mesh(juntar(luzes), new MeshBasicMaterial({ vertexColors: true })))
  return [duro, sc.bloqueio, (x, y) => pilarPerto(x, y, 1.5)]
}
