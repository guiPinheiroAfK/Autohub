// AutoDash V4 — o cenário do Autorama do Quarto (estudo 19, frente 1; dono, 24/12: "tracks mais
// diversas, tipo cidade ou quartos"): o carro é um brinquedo correndo num quarto gigante, na escala
// de ~1:64 (1 cm do quarto vira 64 cm). O autorama de plástico por cima do asfalto, o taco e o
// tapete no chão, a cama por cima da reta, a pilha de livros embaixo da rampa, a escrivaninha
// com a perna no meio do grampo, a régua deitada na lombada, lápis, blocos de montar, um tênis, a
// caixa de um jogo inventado, a cômoda, o abajur aceso (o "sol" do ambiente) e a janela com a noite.
//
// Desempenho: tudo o que é parado e de cor lisa vira uma malha só (cor por vértice); o que tem
// textura (autorama, tapete, janela, artes) é uma malha por textura. Nenhuma luz de verdade: a
// cúpula do abajur é cor própria, o brilho é halo aditivo e a luz no chão, mancha aditiva.
import {
  AdditiveBlending, type BufferGeometry, BufferGeometry as Geometria, CanvasTexture, CircleGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Points, PointsMaterial, type Scene, SRGBColorSpace,
} from "three"
import { pintarVertices } from "./feicao"
import { faixa } from "./fitas-da-pista"
import { type Pista, pontoLateral } from "./pista"
import { type Altura, type Mancha, sorteio, texHalo } from "./cenario-pecas"
import { atlasDeLetreiros, guardarSocorro, naRua, quadroDoAtlas, vizinhanca } from "./cenario-cidade"
import { bloco, cilindro, juntar } from "./posto-guincho3d"
import { texAutorama, texTaco, texTapete } from "./texturas"
import type { Grade } from "./acabamento"
import type { Luz } from "./hora"

/**
 * A luz do quarto (ambiente.ts espalha estes valores na linha dele): o abajur aceso como "sol"
 * (baixo, quente e de lado), o hemisfério quente do teto e o tom de madeira que o chão devolve.
 * O pacote F afina junto com a luz assada nos vértices.
 */
export const QUARTO_LUZ: Pick<Luz, "sol" | "ceuLuz" | "chaoLuz" | "hemisferio" | "ambiente"> = {
  sol: { cor: 0xffd49a, forca: 1.55, pos: [-320, 300, 260] }, ceuLuz: 0xffe3c4, chaoLuz: 0x6a4428, hemisferio: 1.05, ambiente: 0.38,
}
/** A cor do quarto no acabamento (acabamento.ts `GRADES`): âmbar quente e aconchegante, o neon ainda lido. */
export const QUARTO_GRADE: Grade = { exposicao: 1.0, contraste: 1.04, saturacao: 1.06, sombra: [0.02, 0.01, 0], luz: [1.08, 1, 0.88], vinheta: 0.32 }

/** Medidas do quarto (m na escala do carro; ~1:64). */
export const QUARTO = {
  /** Folga das paredes além do traçado: oeste, leste, sul, norte. */
  folga: [50, 60, 45, 50] as const,
  /** Pé-direito (2,6 m de verdade) e a altura do rodapé. */
  teto: 166, rodape: 6,
  /** A cama (1,9 × 1,4 m), o vão embaixo dela e a espessura do estrado e do colchão. */
  cama: { comp: 128, larg: 90, vao: 20, estrado: 7, colchao: 15, pe: 5 },
  /** A escrivaninha (1,2 × 0,6 m, 75 cm de altura) e o lado da perna. */
  mesa: { comp: 77, larg: 38, alto: 48, tampo: 2.5, pe: 4 },
  /** Folga (m além do muro) das pernas da escrivaninha até qualquer trecho. */
  mesaLonge: 10,
  /** O livro deitado (21 × 30 cm, 5 cm de grossura). */
  livro: { comp: 13, larg: 20, grosso: 3 },
  /** O chão do quarto fica um palmo abaixo do autorama. */
  chao: -0.12,
}

/** A noite lá fora, vista pela janela: céu, lua, os prédios do bairro com janela acesa. */
function texJanela(): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 256
  const x = cv.getContext("2d")!, rnd = sorteio(64)
  const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, "#0a1230"); g.addColorStop(1, "#2a2f5c")
  x.fillStyle = g; x.fillRect(0, 0, 256, 256)
  x.fillStyle = "#ffffff"; for (let k = 0; k < 60; k++) x.fillRect(rnd() * 256, rnd() * 150, 1, 1)
  x.fillStyle = "#f4f1dc"; x.beginPath(); x.arc(190, 60, 18, 0, 7); x.fill()
  for (let k = 0; k < 12; k++) {
    const w = 18 + rnd() * 26, h = 50 + rnd() * 90, x0 = k * 22 - 10
    x.fillStyle = "#0b0d18"; x.fillRect(x0, 256 - h, w, h)
    for (let a = 256 - h + 6; a < 250; a += 9) for (let b = x0 + 3; b < x0 + w - 4; b += 7) if (rnd() < 0.35) { x.fillStyle = rnd() < 0.7 ? "#ffd58a" : "#a9dcff"; x.fillRect(b, a, 3, 4) }
  }
  const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace
  return t
}

/** Os textos impressos (marcas inventadas): a tampa do jogo, a caixa do autorama e o pôster. */
const ARTES = [
  ["ZIGUE-ZAGUE TURBO", "#ffe14d"], ["SUPERVOLTA · AUTORAMA", "#ffffff"], ["OS PNEUS CARECAS · TURNÊ", "#ff5ab4"], ["8 ANOS +", "#ffffff"],
] as const

export function quarto(s: Scene, p: Pista, _alt: Altura, manchas: Mancha[]): ((x: number, y: number) => boolean)[] {
  const Q = QUARTO, rnd = sorteio(1964), viz = vizinhanca(p)
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (let i = 0; i < p.n; i++) { x0 = Math.min(x0, p.x[i]); x1 = Math.max(x1, p.x[i]); y0 = Math.min(y0, p.y[i]); y1 = Math.max(y1, p.y[i]) }
  const W = x0 - Q.folga[0], E = x1 + Q.folga[1], S = y0 - Q.folga[2], N = y1 + Q.folga[3]
  const cx = (W + E) / 2, cy = (S + N) / 2, LX = E - W, LY = N - S, chao = Q.chao
  /** Longe de todo trecho (m além do muro). */
  const longe = (x: number, y: number, folga: number) => { const q = viz.perto(x, y, p.muro + folga + 1); return !q || q.d > p.muro + folga }
  const fixas: BufferGeometry[] = [], luzes: BufferGeometry[] = []
  const pes: { x: number; y: number; r: number }[] = []
  const caixas: { cx: number; cy: number; h: number; a: number; b: number }[] = [] // o chão tomado (retângulos girados `h`)
  const dentroDe = (c: { cx: number; cy: number; h: number; a: number; b: number }, x: number, y: number) => {
    const dx = x - c.cx, dy = y - c.cy, u = dx * Math.cos(c.h) + dy * Math.sin(c.h), v = -dx * Math.sin(c.h) + dy * Math.cos(c.h)
    return Math.abs(u) < c.a && Math.abs(v) < c.b
  }

  // ── a pilha de livros embaixo da Rampa dos Livros: onde o autorama sobe, um livro por cima do outro ──
  const livros: { i: number; topo: number }[] = []
  for (let i = 0; i < p.n; i += 11) if (p.z[i] > 0.25) livros.push({ i, topo: p.z[i] })
  const largLivro = 2 * p.muro + 5
  for (const l of livros) caixas.push({ cx: p.x[l.i], cy: p.y[l.i], h: p.rumo[l.i], a: Q.livro.comp / 2 + 1, b: largLivro / 2 + 1 })
  // ── a cama por cima da reta Debaixo da Cama: os pés por fora, longe de todo trecho ──
  const retaCama = p.retas.find((r) => r.nome === "Debaixo da Cama")
  let cama: Matrix4 | null = null
  if (retaCama) {
    const C = Q.cama, i0 = Math.round((retaCama.ini + retaCama.fim) / 2)
    procura: for (const ao of [0, 10, -10, 20, -20]) for (const lat of [0, 8, -8, 16, -16]) {
      const i = i0 + ao
      const cantos = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => pontoLateral(p, i + a * (C.comp / 2 - C.pe), lat + b * (C.larg / 2 - C.pe)))
      const bordas = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => pontoLateral(p, i + a * C.comp / 2, lat + b * C.larg / 2))
      if (!cantos.every((q) => longe(q.x, q.y, 4)) || !bordas.every((q) => q.x > W + 2 && q.x < E - 2 && q.y > S + 2 && q.y < N - 2)) continue
      cama = naRua(p, i, lat, chao)
      for (const q of cantos) pes.push({ x: q.x, y: q.y, r: C.pe })
      const c = pontoLateral(p, i, lat)
      caixas.push({ cx: c.x, cy: c.y, h: p.rumo[i], a: C.comp / 2, b: C.larg / 2 }) // o vão embaixo da cama não recebe galpão
      break procura
    }
  }
  // ── a escrivaninha ao lado do grampo da Perna da Escrivaninha ──
  // (dono, 27/12: "o quarto tá com a mesa atrapalhando ainda"): uma perna de 8 × 8 m e 48 m de alto
  // ficava no centro do grampo (raio 16, o muro de dentro a 9,5 m), a 2–3 m da aba: tapava a saída da
  // curva para quem vinha e a câmera de trás, que corta por dentro do grampo, batia nela. Agora as
  // quatro pernas ficam longe de todo trecho (MESA_LONGE além do muro) e dos outros móveis; o tampo
  // pode passar por cima da pista, 48 m acima
  const grampo = p.curvas.find((c) => c.nome === "Perna da Escrivaninha")
  let mesa: Matrix4 | null = null, pernasDaMesa: { x: number; y: number }[] = []
  if (grampo) {
    const M = Q.mesa, mid = Math.round((grampo.ini + grampo.fim) / 2), centro = pontoLateral(p, mid, grampo.lado / Math.abs(p.k[mid]))
    const ox = M.comp / 2 - M.pe, oy = M.larg / 2 - M.pe, folgaMovel = 12
    let melhor = Infinity
    for (let r = 0; r <= 120; r += 4) for (let t = 0; t < 24; t++) for (let k = 0; k < 8; k++) {
      if (r === 0 && t > 0) break
      const mx = centro.x + Math.cos(t * Math.PI / 12) * r, my = centro.y + Math.sin(t * Math.PI / 12) * r
      const ang = k * Math.PI / 8, ux = Math.cos(ang), uy = Math.sin(ang)
      // as pernas na mesma conta da malha (bloco em ±ox, ±oy no sistema da mesa, z da cena = −y)
      const pernas = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b2]) => ({ x: mx + ux * a * ox + uy * b2 * oy, y: my + uy * a * ox - ux * b2 * oy }))
      if (!pernas.every((q) => longe(q.x, q.y, Q.mesaLonge) && q.x > W + 6 && q.x < E - 6 && q.y > S + 6 && q.y < N - 6)) continue
      if (!pernas.every((q) => pes.every((o) => Math.hypot(o.x - q.x, o.y - q.y) > folgaMovel) && caixas.every((c) => !dentroDe(c, q.x, q.y)))) continue
      // o mais perto do grampo (é a Perna da Escrivaninha): com o centro da mesa no lado de fora da curva
      const d = Math.hypot(mx - centro.x, my - centro.y)
      if (d < melhor) { melhor = d; mesa = new Matrix4().makeRotationY(ang).setPosition(mx, chao, -my); pernasDaMesa = pernas }
    }
    if (mesa) for (const q of pernasDaMesa) pes.push({ x: q.x, y: q.y, r: M.pe })
  }
  // o duro: fora do quarto, os pés dos móveis e a pilha de livros (nem o guincho passa)
  const duro = (x: number, y: number) => x < W + 3 || x > E - 3 || y < S + 3 || y > N - 3
    || pes.some((q) => (q.x - x) ** 2 + (q.y - y) ** 2 < (q.r + 2) ** 2)
    || caixas.some((c) => dentroDe(c, x, y))
  const sc = guardarSocorro(p, duro, viz)
  const cabe = (x: number, y: number, h: number, a: number, b: number) => {
    for (const u of [-1, -0.5, 0, 0.5, 1]) for (const v of [-1, -0.5, 0, 0.5, 1]) {
      if (!sc.cabe(x + Math.cos(h) * u * a - Math.sin(h) * v * b, y + Math.sin(h) * u * a + Math.cos(h) * v * b)) return false
    }
    return true
  }
  const noChao = (x: number, y: number, h = 0) => new Matrix4().makeRotationY(h).setPosition(x, chao, -y)

  // ── as paredes, o rodapé, o teto e a luminária apagada ──
  const parede = 0xe9dcc8, rodape = 0xf4efe6
  for (const [w, d, x, z] of [[LX + 8, 4, cx, -(S - 2)], [LX + 8, 4, cx, -(N + 2)], [4, LY + 8, W - 2, -cy], [4, LY + 8, E + 2, -cy]] as const) {
    fixas.push(bloco(w, Q.teto, d, x, chao + Q.teto / 2, z, parede))
    fixas.push(bloco(w + (w > d ? 0 : 1.2), Q.rodape, d + (w > d ? 1.2 : 0), x, chao + Q.rodape / 2, z, rodape))
  }
  fixas.push(bloco(LX + 8, 4, LY + 8, cx, chao + Q.teto + 2, -cy, 0xf2ece2))
  fixas.push(cilindro(14, 2, cx, chao + Q.teto - 1, -cy, 0xffffff, 24))
  // o chão de taco do quarto, na altura dos móveis. Era o plano da cena, que numa pista com relevo
  // (a Rampa dos Livros) fica no pé do terreno, 4 m abaixo: o autorama, a cama, a escrivaninha, o
  // tapete e as sombras pintadas flutuavam, e a câmera de fora passava por baixo da pista
  const taco = texTaco(); taco.repeat.set((LX + 8) / 24, (LY + 8) / 24)
  const piso = new Mesh(new PlaneGeometry(LX + 8, LY + 8).rotateX(-Math.PI / 2).translate(cx, chao, -cy), new MeshLambertMaterial({ map: taco, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }))
  piso.renderOrder = -3
  s.add(piso)

  // ── a janela na parede sul, a cortina e a tomada ──
  const jan = { larg: 77, alto: 77, pe: 58 }, jx = Math.max(W + 60, Math.min(E - 60, cx - LX * 0.2))
  fixas.push(bloco(jan.larg + 6, 4, 3, jx, chao + jan.pe - 2, -(S + 1), 0xffffff), bloco(jan.larg + 6, 4, 3, jx, chao + jan.pe + jan.alto + 2, -(S + 1), 0xffffff))
  for (const sx of [-1, 1]) fixas.push(bloco(4, jan.alto + 8, 3, jx + sx * (jan.larg / 2 + 1), chao + jan.pe + jan.alto / 2, -(S + 1), 0xffffff))
  fixas.push(bloco(3, jan.alto, 2, jx, chao + jan.pe + jan.alto / 2, -(S + 1.2), 0xffffff)) // o caixilho do meio
  for (const sx of [-1, 1]) fixas.push(bloco(18, jan.alto + 40, 3, jx + sx * (jan.larg / 2 + 14), chao + jan.pe + jan.alto / 2 - 10, -(S + 3.5), 0x4f6fa3))
  fixas.push(bloco(jan.larg + 70, 3, 5, jx, chao + jan.pe + jan.alto + 16, -(S + 3), 0xb7b0a4)) // o varão
  const vidro = new Mesh(new PlaneGeometry(jan.larg, jan.alto), new MeshBasicMaterial({ map: texJanela() }))
  vidro.position.set(jx, chao + jan.pe + jan.alto / 2, -(S + 0.6)); vidro.rotation.y = Math.PI // de frente para dentro do quarto (+y da física)
  s.add(vidro)
  fixas.push(bloco(1, 7, 5, W + 0.5, chao + 18, -(cy + 40), 0xffffff)) // a tomada

  // ── a porta na parede oeste ──
  const py = Math.max(S + 60, Math.min(N - 60, cy + LY * 0.25))
  fixas.push(bloco(2, 134, 58, W + 1, chao + 67, -py, 0x9a6a3e), bloco(2.5, 4, 4, W + 2.2, chao + 64, -(py - 22), 0xd9c27a))
  for (const sz of [-1, 1]) fixas.push(bloco(3, 138, 4, W + 1.2, chao + 69, -(py + sz * 31), 0xffffff))
  fixas.push(bloco(3, 4, 66, W + 1.2, chao + 136, -py, 0xffffff))

  // ── o pôster na parede norte ──
  const artes = atlasDeLetreiros(ARTES, "#1d1a2e")
  const quadros: BufferGeometry[] = []
  // o texto na frente do quadro vermelho (que vai até N − 1): a 0,6 m ele ficava dentro dele e sumia
  quadros.push(quadroDoAtlas(56, 9.6, artes.v(2), new Matrix4().makeTranslation(cx + LX * 0.15, chao + 86, -(N - 1.15)))) // de frente para dentro (o -y da física)
  fixas.push(bloco(74, 54, 1, cx + LX * 0.15, chao + 86, -(N - 0.3), 0x2a2448))
  fixas.push(bloco(60, 34, 1.2, cx + LX * 0.15, chao + 80, -(N - 0.4), 0xc2410c))

  // ── a cama: pés, estrado, colchão, lençol, travesseiro e a colcha caindo pelos lados ──
  if (cama) {
    const C = Q.cama, m = cama, topo = C.vao + C.estrado
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) fixas.push(bloco(C.pe * 2, C.vao + 1, C.pe * 2, a * (C.comp / 2 - C.pe), (C.vao + 1) / 2, -b * (C.larg / 2 - C.pe), 0x6b4428).applyMatrix4(m))
    fixas.push(bloco(C.comp, C.estrado, C.larg, 0, C.vao + C.estrado / 2, 0, 0x7a4e2e).applyMatrix4(m))
    fixas.push(bloco(C.comp - 4, 1, C.larg - 4, 0, C.vao + 0.3, 0, 0x2d2017).applyMatrix4(m)) // as ripas, de baixo
    fixas.push(bloco(C.comp - 2, C.colchao, C.larg - 2, 0, topo + C.colchao / 2, 0, 0xf2f4f7).applyMatrix4(m))
    fixas.push(bloco(C.comp * 0.68, 3, C.larg + 2, -C.comp * 0.16, topo + C.colchao + 0.5, 0, 0x3a6ea5).applyMatrix4(m))
    for (const b of [-1, 1]) fixas.push(bloco(C.comp * 0.68, 14, 1.5, -C.comp * 0.16, topo + C.colchao - 6, b * (C.larg / 2 + 0.6), 0x3a6ea5).applyMatrix4(m))
    fixas.push(bloco(18, 8, C.larg * 0.7, C.comp / 2 - 14, topo + C.colchao + 4, 0, 0xffffff).applyMatrix4(m))
    fixas.push(bloco(5, 64, C.larg, C.comp / 2 + 2.5, 32, 0, 0x6b4428).applyMatrix4(m)) // a cabeceira
    // poeira e uma meia perdida embaixo da cama
    for (let k = 0; k < 7; k++) fixas.push(cilindro(1.2 + rnd() * 1.5, 0.8, (rnd() - 0.5) * C.comp * 0.8, 0.4, (rnd() - 0.5) * C.larg * 0.8, 0x9a948c, 7).applyMatrix4(m))
    fixas.push(bloco(9, 1.6, 4, C.comp * 0.25, 0.8, C.larg * 0.3, 0xd23a5f).applyMatrix4(m))
    const c = { x: m.elements[12], y: -m.elements[14] }
    manchas.push({ x: c.x, y: c.y, z: chao + 0.04, larg: C.comp * 1.05, comp: C.larg * 1.05, angulo: Math.atan2(-m.elements[2], m.elements[0]) })
  }

  // ── o criado-mudo com o abajur aceso, do lado da cabeceira ──
  const abajur = (() => {
    if (!cama) return null
    const C = Q.cama, m = cama
    for (const b of [1, -1]) for (const b2 of [0, 20, -20]) {
      const local = { x: C.comp / 2 + 22, z: b * (C.larg / 2 - 18) + b2 }
      const x = m.elements[12] + local.x * m.elements[0] + local.z * m.elements[8], z = m.elements[14] + local.x * m.elements[2] + local.z * m.elements[10]
      const y = -z
      if (x < W + 18 || x > E - 18 || y < S + 18 || y > N - 18 || !cabe(x, y, 0, 15, 15)) continue
      return { x, y }
    }
    return null
  })()
  if (abajur) {
    const m = noChao(abajur.x, abajur.y), A = 32
    fixas.push(bloco(30, A, 30, 0, A / 2, 0, 0x8a5a34).applyMatrix4(m), bloco(26, 1, 1, 0, A * 0.5, 15.2, 0xd9c27a).applyMatrix4(m))
    fixas.push(cilindro(6, 2, 0, A + 1, 0, 0xd9c27a, 16).applyMatrix4(m), cilindro(1.2, 22, 0, A + 12, 0, 0xd9c27a, 8).applyMatrix4(m))
    const cupula = new CylinderGeometry(7, 12, 16, 20, 1, true).translate(0, A + 28, 0)
    pintarVertices(cupula, 0xffe2b0)
    luzes.push(cupula.applyMatrix4(m))
    const brilho = new Geometria(); brilho.setAttribute("position", new Float32BufferAttribute([abajur.x, chao + A + 26, -abajur.y], 3))
    s.add(new Points(brilho, new PointsMaterial({ map: texHalo(), color: 0xffc87a, size: 90, sizeAttenuation: true, transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false })))
    const poca = new Mesh(new CircleGeometry(70, 32).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: texHalo(), color: 0xffb35a, transparent: true, opacity: 0.35, blending: AdditiveBlending, depthWrite: false }))
    poca.position.set(abajur.x, chao + 0.03, -abajur.y); poca.renderOrder = -1
    s.add(poca)
  }

  // ── a escrivaninha, com um porta-lápis e um caderno no tampo ──
  if (mesa) {
    const M = Q.mesa, m = mesa
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) fixas.push(bloco(M.pe * 2, M.alto, M.pe * 2, a * (M.comp / 2 - M.pe), M.alto / 2, b * (M.larg / 2 - M.pe), 0xd8d2c8).applyMatrix4(m))
    fixas.push(bloco(M.comp, M.tampo, M.larg, 0, M.alto + M.tampo / 2, 0, 0xeee8dd).applyMatrix4(m))
    fixas.push(bloco(M.comp * 0.4, 12, M.larg - 4, M.comp * 0.25, M.alto - 6, 0, 0xcfc8bc).applyMatrix4(m)) // a gaveta
    fixas.push(cilindro(4, 10, -M.comp * 0.3, M.alto + M.tampo + 5, -6, 0x2f7d4a, 12).applyMatrix4(m))
    for (const [dx, cor] of [[-1, 0xf2c14e], [1, 0xd11a2a], [0, 0x1d5fd6]] as const) fixas.push(cilindro(0.5, 12, -M.comp * 0.3 + dx * 1.6, M.alto + M.tampo + 12, -6 + dx, cor, 6).applyMatrix4(m))
    fixas.push(bloco(20, 1.5, 15, M.comp * 0.15, M.alto + M.tampo + 0.8, 4, 0x7c3aed).applyMatrix4(m))
    manchas.push({ x: m.elements[12], y: -m.elements[14], z: chao + 0.04, larg: M.comp, comp: M.larg, angulo: Math.atan2(-m.elements[2], m.elements[0]) })
  }

  // ── os livros: capa de cor e as folhas brancas, cada pilha um pouco torta ──
  const coresLivro = [0xb91c1c, 0x1d4ed8, 0x15803d, 0xf59e0b, 0x6d28d9, 0x0f766e, 0x9f1239, 0x334155]
  // (dono, 27/12: "o quarto parece cheio de glitches"): o livro deitado é reto e tem 13 m de comprido;
  // assentado na altura do meio da rampa, a ponta de baixo furava o autorama (as faixas de cor
  // atravessando a pista na subida). Agora a pilha vai até a altura mais baixa da pista em cima
  // dela, e o livro de cima deita na inclinação da rampa, um palmo abaixo do asfalto em toda a volta
  const meioLivro = Math.ceil(Q.livro.comp / 2 / (p.comprimento / p.n))
  for (const l of livros) {
    const B = Q.livro, zs: number[] = []
    for (let j = -meioLivro; j <= meioLivro; j++) zs.push(p.z[(l.i + j + p.n) % p.n])
    const baixo = Math.min(...zs) - 0.12
    // a inclinação do livro de cima: a reta pela ponta de trás e a da frente, baixada até ficar
    // abaixo do asfalto em todo o comprimento (na crista e no pé da rampa a pista faz curva)
    const inc = (zs[zs.length - 1] - zs[0]) / (2 * meioLivro * (p.comprimento / p.n))
    let topo = Infinity
    zs.forEach((z, k) => { topo = Math.min(topo, z - inc * (k - meioLivro) * (p.comprimento / p.n)) })
    topo -= 0.1
    let h = chao
    while (baixo - h >= 0.2) {
      const e = Math.min(B.grosso, baixo - h)
      const m = naRua(p, l.i, (rnd() - 0.5) * 1.6, h, (rnd() - 0.5) * 0.12)
      fixas.push(bloco(B.comp, e, largLivro, 0, e / 2, 0, coresLivro[Math.floor(rnd() * coresLivro.length)]).applyMatrix4(m))
      fixas.push(bloco(B.comp - 0.8, e * 0.8, largLivro + 0.3, 0.6, e / 2, 0, 0xf4efe0).applyMatrix4(m))
      h += e
    }
    // o livro de cima, inclinado: o topo no `topo` do meio, descendo até encostar na pilha
    const e = Math.max(0.6, topo - h + Math.abs(inc) * B.comp / 2 + 0.3)
    if (topo - h > 0.05) {
      const m = naRua(p, l.i, 0, topo).multiply(new Matrix4().makeRotationZ(Math.atan(inc)))
      fixas.push(bloco(B.comp, e, largLivro, 0, -e / 2, 0, coresLivro[Math.floor(rnd() * coresLivro.length)]).applyMatrix4(m))
    }
  }

  // ── a régua deitada na Lombada da Régua, atravessando o autorama ──
  const lomb = p.retas.find((r) => r.nome === "Lombada da Régua")
  if (lomb) {
    let i = lomb.ini
    for (let j = lomb.ini; j <= lomb.fim + 40; j++) if (p.z[j % p.n] > p.z[i % p.n]) i = j % p.n
    const m = naRua(p, i, 0, chao, Math.PI / 2), alto = p.z[i] - chao - 0.04, comp = 2 * p.muro + 9
    fixas.push(bloco(comp, alto, 2.4, 0, alto / 2, 0, 0xf2d43a).applyMatrix4(m))
    for (let k = -comp / 2 + 0.6; k < comp / 2; k += 0.64) fixas.push(bloco(0.08, 0.02, k % 3 < 0.7 ? 1 : 0.5, k, alto + 0.01, -0.6, 0x1f2328).applyMatrix4(m))
  }

  // ── os brinquedos e as coisas no chão, onde couberem ──
  /** Põe um objeto de meia-medida (a, b) perto da curva `nome`, por fora dela. */
  const perto = (nome: string, a: number, b: number): Matrix4 | null => {
    const c = p.curvas.find((q) => q.nome === nome)
    if (!c) return null
    const mid = Math.round((c.ini + c.fim) / 2)
    for (const d of [8, 14, 22, 32, 44]) for (const o of [0, -12, 12, -24, 24]) {
      const i = (mid + o + p.n) % p.n, q = pontoLateral(p, i, -c.lado * (sc.limite(i, -c.lado) + d + b)), h = p.rumo[i]
      if (q.x - a < W || q.x + a > E || q.y - a < S || q.y + a > N || !cabe(q.x, q.y, h, a, b)) continue
      caixas.push({ cx: q.x, cy: q.y, h, a, b })
      return noChao(q.x, q.y, h)
    }
    return null
  }
  // os blocos de montar: soltos e uma torrinha, perto dos Esses dos Blocos
  const coresBloco = [0xd11a2a, 0x1d5fd6, 0xf2c14e, 0x16a34a, 0xf8fafc]
  for (let k = 0; k < 5; k++) {
    const m = perto(k < 3 ? "Esses dos Blocos" : "Esses dos Blocos (saída)", 11, 6)
    if (!m) continue
    const andares = k === 1 ? 4 : 1
    for (let a = 0; a < andares; a++) {
      const cor = coresBloco[(k + a) % coresBloco.length], giro = a % 2 ? Math.PI / 2 : 0, y = a * 7.2
      const g = new Matrix4().makeRotationY(giro + (rnd() - 0.5) * 0.3).setPosition(0, y, 0).premultiply(m)
      fixas.push(bloco(20, 7, 10, 0, 3.5, 0, cor).applyMatrix4(g))
      for (const sx of [-7.5, -2.5, 2.5, 7.5]) for (const sz of [-2.5, 2.5]) fixas.push(cilindro(1.5, 1.6, sx, 7.8, sz, cor, 10).applyMatrix4(g))
    }
  }
  // os lápis deitados no meio do Grampo do Lápis
  const gl = p.curvas.find((c) => c.nome === "Grampo do Lápis")
  if (gl) {
    const mid = Math.round((gl.ini + gl.fim) / 2), centro = pontoLateral(p, mid, gl.lado / Math.abs(p.k[mid]))
    const cores = [0xf2c14e, 0x1d5fd6, 0xd11a2a]
    for (let k = 0; k < 3; k++) {
      const ang = k * 1.1 + 0.3, m = noChao(centro.x + Math.cos(ang) * 2, centro.y + Math.sin(ang) * 2, ang)
      if (!sc.cabe(centro.x, centro.y)) break
      const corpo = new CylinderGeometry(0.23, 0.23, 9, 6).rotateZ(Math.PI / 2).translate(0, 0.23 + k * 0.46, 0)
      pintarVertices(corpo, cores[k])
      const ponta = new ConeGeometry(0.23, 1.8, 6).rotateZ(-Math.PI / 2).translate(5.4, 0.23 + k * 0.46, 0)
      pintarVertices(ponta, 0xe8c49a)
      const borracha = new CylinderGeometry(0.24, 0.24, 0.9, 6).rotateZ(Math.PI / 2).translate(-4.95, 0.23 + k * 0.46, 0)
      pintarVertices(borracha, 0xf29bb4)
      fixas.push(corpo.applyMatrix4(m), ponta.applyMatrix4(m), borracha.applyMatrix4(m))
    }
  }
  // o tênis largado na Curva do Tênis
  const tenis = perto("Curva do Tênis", 10, 5)
  if (tenis) {
    const m = tenis
    fixas.push(bloco(18, 1.6, 7, 0, 0.8, 0, 0xf8fafc).applyMatrix4(m), bloco(15, 5, 6.2, -1, 4, 0, 0xd11a2a).applyMatrix4(m), bloco(6, 3.5, 6.2, 6.5, 3.2, 0, 0xd11a2a).applyMatrix4(m))
    fixas.push(bloco(4, 6, 6.4, -7, 5, 0, 0x991b1b).applyMatrix4(m))
    for (let k = 0; k < 4; k++) fixas.push(bloco(0.5, 0.3, 4.4, -2 + k * 1.6, 6.6, 0, 0xffffff).applyMatrix4(m))
  }
  // a caixa do jogo inventado na Curva da Caixa, com a tampa impressa
  const jogo = perto("Curva da Caixa", 13, 9)
  if (jogo) {
    fixas.push(bloco(26, 4, 17, 0, 2, 0, 0x7c3aed).applyMatrix4(jogo))
    quadros.push(quadroDoAtlas(24, 5, artes.v(0), new Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, 4.05, -3).premultiply(jogo)))
    quadros.push(quadroDoAtlas(10, 2, artes.v(3), new Matrix4().makeRotationX(-Math.PI / 2).setPosition(7, 4.05, 5).premultiply(jogo)))
  }
  // a caixa vazia do autorama, aberta, perto da Curva da Cômoda; e a cômoda contra a parede
  const caixaAutorama = perto("Curva da Cômoda", 16, 10)
  if (caixaAutorama) {
    fixas.push(bloco(32, 2, 20, 0, 1, 0, 0xf8fafc).applyMatrix4(caixaAutorama), bloco(32, 6, 1, 0, 3, 9.5, 0xd11a2a).applyMatrix4(caixaAutorama), bloco(32, 6, 1, 0, 3, -9.5, 0xd11a2a).applyMatrix4(caixaAutorama))
    quadros.push(quadroDoAtlas(28, 5, artes.v(1), new Matrix4().makeRotationY(Math.PI).setPosition(0, 3, -10.1).premultiply(caixaAutorama)))
  }
  const comoda = perto("Curva da Cômoda", 32, 18)
  if (comoda) {
    fixas.push(bloco(64, 56, 32, 0, 28 + 2, 0, 0xc9a27a).applyMatrix4(comoda), bloco(66, 2, 34, 0, 59, 0, 0xb08a64).applyMatrix4(comoda))
    for (let g = 0; g < 3; g++) {
      fixas.push(bloco(58, 14, 0.8, 0, 10 + g * 17, 16.2, 0xd8b48c).applyMatrix4(comoda), bloco(8, 1.6, 1.4, 0, 12 + g * 17, 16.8, 0xd9c27a).applyMatrix4(comoda))
      fixas.push(bloco(58, 14, 0.8, 0, 10 + g * 17, -16.2, 0xd8b48c).applyMatrix4(comoda), bloco(8, 1.6, 1.4, 0, 12 + g * 17, -16.8, 0xd9c27a).applyMatrix4(comoda))
    }
    for (const a of [-1, 1]) for (const b of [-1, 1]) fixas.push(bloco(3, 2, 3, a * 29, 1, b * 14, 0x6b4428).applyMatrix4(comoda))
  }

  // ── o tapete embaixo da Reta do Tapete ──
  const retaTapete = p.retas.find((r) => r.nome === "Reta do Tapete")
  if (retaTapete) {
    const i = Math.round((retaTapete.ini + retaTapete.fim) / 2), m = naRua(p, i, 0, chao + 0.05)
    const tapete = new Mesh(new PlaneGeometry(128, 90).rotateX(-Math.PI / 2).applyMatrix4(m), new MeshLambertMaterial({ map: texTapete(), polygonOffset: true, polygonOffsetFactor: -0.5 }))
    tapete.renderOrder = -2
    s.add(tapete)
  }

  // ── o autorama: a pista de plástico (com as fendas e as emendas) por cima do asfalto, até a borda ──
  const tex = texAutorama()
  tex.repeat.set(1 / (2 * p.muro), 1 / 22); tex.offset.set(0.5, 0)
  s.add(new Mesh(faixa(p, -p.muro, p.muro, 0.005), new MeshLambertMaterial({ map: tex, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })))

  if (quadros.length) s.add(new Mesh(juntar(quadros), new MeshLambertMaterial({ map: artes.tex, side: DoubleSide })))
  if (fixas.length) s.add(new Mesh(juntar(fixas), new MeshLambertMaterial({ vertexColors: true })))
  if (luzes.length) s.add(new Mesh(juntar(luzes), new MeshBasicMaterial({ vertexColors: true, side: DoubleSide })))
  // as caixas de chão (blocos, tênis, cômoda) também saem do caminho do resto
  return [duro, sc.bloqueio, (x, y) => caixas.some((c) => dentroDe(c, x, y))]
}
