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
//
// Pacote F do polimento gráfico (dono, 28/12: "o quarto e a garagem vão precisar subir o nível"):
// a luz do abajur, da lua e dos neons assada na cor dos vértices (quarto-detalhes.ts `LuzAssada`),
// o papel de parede com lambri, os quadros, a prateleira, as estrelas que brilham no teto, o neon
// embaixo da cama, o notebook aceso, os controles e o transformador do autorama, os brinquedos
// nos cantos. Três malhas a mais (paredes, decalques e brilhos): 9 → 12 chamadas.
import { EFEITOS } from "./efeitos"
import { fachoDaJanela, poeira } from "./raios3d"
import {
  AdditiveBlending, type BufferGeometry, BufferGeometry as Geometria, CanvasTexture, ConeGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Points, PointsMaterial, type Scene, SRGBColorSpace, Vector3,
} from "three"
import { pintarVertices } from "./feicao"
import { faixa } from "./fitas-da-pista"
import { type Pista, pontoLateral } from "./pista"
import { type Altura, type Mancha, sorteio, texHalo } from "./cenario-pecas"
import { atlasDeLetreiros, guardarSocorro, naRua, quadroDoAtlas, vizinhanca } from "./cenario-cidade"
import { bloco, cilindro, juntar } from "./posto-guincho3d"
import { texAutorama, texTaco, texTapete } from "./texturas"
import { LuzAssada, bola, bolota, carrinho, coneDeLuz, controle, dinossauro, estrela, fio, grade, halo, linhas, luaCrescente, quadroUV, robo, trofeu, ursinho } from "./quarto-detalhes"
import { type NomePedaco, PAPEL_LADRILHO, RODAMEIO, atlasDoQuarto, texPapelDeParede, uvDe } from "./quarto-texturas"
import type { Grade } from "./acabamento"
import type { Luz } from "./hora"

/**
 * A luz do quarto (ambiente.ts espalha estes valores na linha dele): o abajur aceso como "sol"
 * (baixo, quente e de lado), o hemisfério quente do teto e o tom de madeira que o chão devolve.
 *
 * Pacote F: a poça de luz, os cantos e o escuro embaixo dos móveis estão assados nos vértices; a
 * luz da cena só dá o volume (e acende os carros). O hemisfério e a luz ambiente descem para a
 * luz assada mandar, e o "sol" vem do lado de onde o abajur fica de fato: o criado-mudo nasce na
 * cabeceira da cama, a noroeste do meio do quarto (medido: abajur em x 31, y 245; o meio em
 * x 81, y 149), então a luz vem de −x e de +y da física (−z da cena), baixa como a de um abajur.
 * A sombra pintada dos carros (que segue o sol) cai para sudeste, para longe do abajur.
 */
export const QUARTO_LUZ: Pick<Luz, "sol" | "ceuLuz" | "chaoLuz" | "hemisferio" | "ambiente"> = {
  sol: { cor: 0xffcf8f, forca: 1.3, pos: [-170, 250, -330] }, ceuLuz: 0xffdcb8, chaoLuz: 0x5a3a24, hemisferio: 0.72, ambiente: 0.26,
}
/**
 * A cor do quarto no acabamento (acabamento.ts `GRADES`): âmbar quente e aconchegante, o neon ainda
 * lido. A sombra puxa um nada para o violeta (é noite, e a lua entra pela janela) e a luz para o âmbar.
 */
export const QUARTO_GRADE: Grade = { exposicao: 1.04, contraste: 1.06, saturacao: 1.08, sombra: [0.018, 0.006, 0.022], luz: [1.09, 1, 0.86], vinheta: 0.34 }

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
  // (dono, 28/12: "a mesa poderia ficar em cima da pista, porém o pé dela não tem que ficar no
  // meio"): a 12 m do muro, as pernas ainda ficavam dentro do grampo, entre a reta que chega e a que
  // sai, e a saída da curva mirava um pilar de 8 m. Agora nenhuma perna fica entre dois trechos: olhando
  // dela em 16 rumos até 70 m, a pista só pode aparecer de um lado (nenhum par de rumos com pista a
  // 135° ou mais um do outro)
  const noMeio = (q: { x: number; y: number }) => {
    const com: number[] = []
    for (let r = 0; r < 16; r++) {
      const a = r * Math.PI / 8
      for (let d = 4; d <= 70; d += 3) { if (!longe(q.x + Math.cos(a) * d, q.y + Math.sin(a) * d, 0)) { com.push(a); break } }
    }
    return com.some((a) => com.some((b) => { const g = Math.abs(a - b) % (2 * Math.PI); return Math.min(g, 2 * Math.PI - g) >= Math.PI * 0.75 }))
  }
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
      if (pernas.some(noMeio)) continue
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
  /** Do sistema de um objeto (matriz da cena) para a física: x, y e a altura. */
  const mundo = (m: Matrix4, x: number, h: number, z: number) => { const v = new Vector3(x, h, z).applyMatrix4(m); return { x: v.x, y: -v.z, h: v.y } }
  /** O rumo (física) do +x local de uma matriz da cena (o `angulo` das manchas, o `giro` das sombras). */
  const rumoDe = (m: Matrix4) => Math.atan2(-m.elements[2], m.elements[0])

  // a janela (parede sul) e a porta (parede oeste): a luz assada precisa da janela desde já
  const jan = { larg: 77, alto: 77, pe: 58 }, jx = Math.max(W + 60, Math.min(E - 60, cx - LX * 0.2))
  const py = Math.max(S + 60, Math.min(N - 60, cy + LY * 0.25))
  const luz = new LuzAssada({ W, E, S, N, chao, teto: Q.teto }, { x: jx, larg: jan.larg, pe: jan.pe, alto: jan.alto })
  // o facho da lua pela janela, com a poeira flutuando nele (raios3d.ts; dono, 28/12)
  if (EFEITOS.raios) {
    const f = fachoDaJanela(s, { x: jx, larg: jan.larg, pe: jan.pe, alto: jan.alto }, S, chao)
    f.geometry.computeBoundingBox()
    const bb = f.geometry.boundingBox!, c = bb.getCenter(new Vector3()), meia = bb.getSize(new Vector3()).multiplyScalar(0.35)
    poeira(s, c, meia, 0x9fb8ff)
  }
  /** Os decalques (atlas do quarto: pôsteres, quadros, relógio, telas acesas) e os brilhos aditivos (halos, cones). */
  const decalques: BufferGeometry[] = [], brilhos: BufferGeometry[] = []
  const decalque = (nome: NomePedaco, larg: number, alto: number, m: Matrix4) => decalques.push(quadroUV(larg, alto, uvDe(nome), m))

  // ── as paredes: o sistema de cada uma (x ao longo dela, y para cima, +z para dentro do quarto) ──
  type Lado = "N" | "S" | "W" | "E"
  /** O sistema da parede `lado` no ponto `t` (x da física nas paredes N e S, y nas W e E), `h` acima do chão. */
  const naParede = (lado: Lado, t: number, h: number) => {
    const giro = { N: 0, S: Math.PI, W: Math.PI / 2, E: -Math.PI / 2 }[lado]
    const m = new Matrix4().makeRotationY(giro)
    if (lado === "N") return m.setPosition(t, chao + h, -N)
    if (lado === "S") return m.setPosition(t, chao + h, -S)
    if (lado === "W") return m.setPosition(W, chao + h, -t)
    return m.setPosition(E, chao + h, -t)
  }
  const ocupado: { lado: Lado; t0: number; t1: number; h0: number; h1: number }[] = [
    { lado: "W", t0: py - 38, t1: py + 38, h0: 0, h1: 142 }, // a porta e o batente
    { lado: "S", t0: jx - jan.larg / 2 - 28, t1: jx + jan.larg / 2 + 28, h0: 0, h1: 166 }, // a janela, a cortina e o varão
    { lado: "N", t0: cx + LX * 0.15 - 40, t1: cx + LX * 0.15 + 40, h0: 54, h1: 116 }, // o pôster da turnê
  ]
  /** Reserva um lugar na parede (`larg` × `alto` em volta de `t`, `h`) se couber: a matriz do lugar, ou null. */
  const lugarNaParede = (lado: Lado, ts: readonly number[], h: number, larg: number, alto: number) => {
    const [lo, hi] = lado === "N" || lado === "S" ? [W, E] : [S, N]
    for (const t of ts) {
      const t0 = t - larg / 2 - 6, t1 = t + larg / 2 + 6, h0 = h - alto / 2 - 6, h1 = h + alto / 2 + 6
      if (t0 < lo + 12 || t1 > hi - 12) continue
      if (ocupado.some((o) => o.lado === lado && o.t0 < t1 && t0 < o.t1 && o.h0 < h1 && h0 < o.h1)) continue
      ocupado.push({ lado, t0, t1, h0, h1 })
      return naParede(lado, t, h)
    }
    return null
  }
  const parede = 0xe9dcc8, rodape = 0xf4efe6
  // as caixas das paredes ficam atrás do papel (a câmera de fora, no replay, não vê o vazio)
  // (1,5 m para trás: colada no papel, de longe as duas brigavam no depth buffer e o papel manchava)
  for (const [w, d, x, z, dx, dz] of [[LX + 8, 4, cx, -(S - 2), 0, 1.5], [LX + 8, 4, cx, -(N + 2), 0, -1.5], [4, LY + 8, W - 2, -cy, -1.5, 0], [4, LY + 8, E + 2, -cy, 1.5, 0]] as const) {
    fixas.push(bloco(w + (w > d ? 6 : 0), Q.teto, d + (w > d ? 0 : 6), x + dx, chao + Q.teto / 2, z + dz, parede))
    fixas.push(bloco(w + (w > d ? 0 : 1.2), Q.rodape, d + (w > d ? 1.2 : 0), x, chao + Q.rodape / 2, z, rodape))
  }
  // o papel de parede: uma grade por parede (mais linhas perto do chão, do rodameio e do teto, onde a luz assada muda)
  const paredes: BufferGeometry[] = []
  const alturas = [0, 1.5, 4, 9, 18, 32, 46, RODAMEIO - 2, RODAMEIO + 3, 72, 90, 110, 130, 146, Q.teto - 9, Q.teto - 4, Q.teto - 1.5, Q.teto]
  for (const lado of ["N", "S", "W", "E"] as const) {
    const [a, b] = lado === "N" ? [W, E] : lado === "S" ? [-E, -W] : lado === "W" ? [S, N] : [-N, -S]
    paredes.push(grade(linhas(a, b, 16), alturas, (u, v) => [u / PAPEL_LADRILHO, v / Q.teto]).translate(0, 0, 0.05).applyMatrix4(naParede(lado, 0, 0)))
  }
  // o rodameio (o friso em cima do lambri), menos na porta e na janela
  for (const [lado, t0, t1] of [["N", W, E], ["E", S, N], ["S", W, jx - jan.larg / 2 - 4], ["S", jx + jan.larg / 2 + 4, E], ["W", S, py - 34], ["W", py + 34, N]] as const) {
    const L = t1 - t0, meio = (t0 + t1) / 2
    if (L < 4) continue
    fixas.push(bloco(L, 2.6, 1.4, lado === "S" || lado === "E" ? -meio : meio, RODAMEIO + 1.3, 0.75, 0xf4efe6).applyMatrix4(naParede(lado, 0, 0)))
  }
  // o teto (a laje fica por cima, a grade é o que se vê) e a luminária apagada
  fixas.push(bloco(LX + 14, 4, LY + 14, cx, chao + Q.teto + 3.5, -cy, 0xf2ece2))
  const forro = grade(linhas(W, E, 18), linhas(-N, -S, 18), () => [0, 0]).rotateX(Math.PI / 2).translate(0, chao + Q.teto - 0.05, 0)
  pintarVertices(forro, 0xf2ece2)
  fixas.push(forro)
  fixas.push(cilindro(14, 2, cx, chao + Q.teto - 1, -cy, 0xffffff, 24))
  // o chão de taco do quarto, na altura dos móveis. Era o plano da cena, que numa pista com relevo
  // (a Rampa dos Livros) fica no pé do terreno, 4 m abaixo: o autorama, a cama, a escrivaninha, o
  // tapete e as sombras pintadas flutuavam, e a câmera de fora passava por baixo da pista.
  // Pacote F: uma grade (mais fina nos cantos) para a luz assada caber no chão
  const taco = texTaco(); taco.repeat.set(1, 1)
  const chaoTaco = grade(linhas(W - 4, E + 4, 9.5), linhas(S - 4, N + 4, 9.5), (u, v) => [u / 24, v / 24]).rotateX(-Math.PI / 2).translate(0, chao, 0)

  // ── a janela na parede sul, a cortina com as pregas, o peitoril com o vaso ──
  fixas.push(bloco(jan.larg + 6, 4, 3, jx, chao + jan.pe - 2, -(S + 1), 0xffffff), bloco(jan.larg + 6, 4, 3, jx, chao + jan.pe + jan.alto + 2, -(S + 1), 0xffffff))
  for (const sx of [-1, 1]) fixas.push(bloco(4, jan.alto + 8, 3, jx + sx * (jan.larg / 2 + 1), chao + jan.pe + jan.alto / 2, -(S + 1), 0xffffff))
  fixas.push(bloco(3, jan.alto, 2, jx, chao + jan.pe + jan.alto / 2, -(S + 1.2), 0xffffff)) // o caixilho do meio
  // a cortina em cinco pregas, uma mais funda e mais escura que a outra
  for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) {
    const funda = k % 2 === 1
    fixas.push(bloco(3.9, jan.alto + 40, 2.6, jx + sx * (jan.larg / 2 + 14) + (k - 2) * 3.6, chao + jan.pe + jan.alto / 2 - 10, -(S + 3.5 + (funda ? 0.9 : 0)), funda ? 0x3c5788 : 0x5576ad))
  }
  fixas.push(bloco(jan.larg + 70, 3, 5, jx, chao + jan.pe + jan.alto + 16, -(S + 3), 0xb7b0a4)) // o varão
  fixas.push(bloco(jan.larg + 12, 2, 8, jx, chao + jan.pe - 4.5, -(S + 4), 0xf4efe6)) // o peitoril
  {
    const vx = jx + jan.larg / 2 - 7, vz = -(S + 4.5), base = chao + jan.pe - 3.5
    const vaso = new CylinderGeometry(3.4, 2.4, 6, 10).translate(vx, base + 3, vz); pintarVertices(vaso, 0xb5562f)
    fixas.push(vaso, cilindro(3.1, 0.6, vx, base + 6.1, vz, 0x4a3426, 10))
    for (let k = 0; k < 6; k++) {
      const a = k * 1.05, folha = new ConeGeometry(1.3, 8 + (k % 3) * 2, 5).rotateZ(0.5 * Math.cos(a)).rotateX(0.5 * Math.sin(a)).translate(vx + Math.cos(a) * 1.5, base + 10 + (k % 3), vz + Math.sin(a) * 1.5)
      pintarVertices(folha, k % 2 ? 0x2f7a35 : 0x48a04a); fixas.push(folha)
    }
  }
  const vidro = new Mesh(new PlaneGeometry(jan.larg, jan.alto), new MeshBasicMaterial({ map: texJanela() }))
  vidro.position.set(jx, chao + jan.pe + jan.alto / 2, -(S + 0.6)); vidro.rotation.y = Math.PI // de frente para dentro do quarto (+y da física)
  s.add(vidro)
  // o reflexo no vidro: duas riscas claras na diagonal
  for (const [dx, larg] of [[-16, 9], [-5, 4]] as const) brilhos.push(halo(larg, jan.alto * 1.1, 0xc8dcff, 0.07, naParede("S", jx + dx, jan.pe + jan.alto / 2).multiply(new Matrix4().makeRotationZ(0.55).setPosition(0, 0, 0.9))))

  // ── a porta na parede oeste, com as almofadas ──
  fixas.push(bloco(2, 134, 58, W + 1, chao + 67, -py, 0x9a6a3e), bloco(2.5, 4, 4, W + 2.2, chao + 64, -(py - 22), 0xd9c27a))
  for (const sz of [-1, 1]) fixas.push(bloco(3, 138, 4, W + 1.2, chao + 69, -(py + sz * 31), 0xffffff))
  fixas.push(bloco(3, 4, 66, W + 1.2, chao + 136, -py, 0xffffff))
  for (const sz of [-1, 1]) for (const [h, alto] of [[34, 46], [96, 56]] as const) fixas.push(bloco(0.8, alto, 21, W + 2.2, chao + h, -(py + sz * 12.5), 0xa9774a))
  // o interruptor ao lado da porta e o termostato
  {
    const m = naParede("W", py - 42, 70)
    fixas.push(bloco(4.6, 7, 0.8, 0, 0, 0.4, 0xf8f6f0).applyMatrix4(m), bloco(1.3, 2.4, 0.9, 0, 0.4, 1.1, 0xe6e1d6).applyMatrix4(m))
    const t = naParede("W", py + 46, 86)
    fixas.push(bloco(7, 7, 1.6, 0, 0, 0.8, 0xece6da).applyMatrix4(t), bloco(4.4, 2.2, 0.3, 0, 1, 1.7, 0x2f3b36).applyMatrix4(t), cilindro(1.1, 0.5, 0, 0, 0, 0xc9c2b4, 10).applyMatrix4(t.clone().multiply(new Matrix4().makeRotationX(Math.PI / 2).setPosition(0, -1.8, 1.7))))
    ocupado.push({ lado: "W", t0: py - 48, t1: py - 36, h0: 62, h1: 78 }, { lado: "W", t0: py + 38, t1: py + 54, h0: 78, h1: 94 })
  }

  // ── o pôster da turnê na parede norte ──
  const artes = atlasDeLetreiros(ARTES, "#1d1a2e")
  const quadros: BufferGeometry[] = []
  // o texto na frente do quadro vermelho (que vai até N − 1): a 0,6 m ele ficava dentro dele e sumia
  quadros.push(quadroDoAtlas(56, 9.6, artes.v(2), new Matrix4().makeTranslation(cx + LX * 0.15, chao + 86, -(N - 1.15)))) // de frente para dentro (o -y da física)
  fixas.push(bloco(74, 54, 1, cx + LX * 0.15, chao + 86, -(N - 0.3), 0x2a2448))
  fixas.push(bloco(60, 34, 1.2, cx + LX * 0.15, chao + 80, -(N - 0.4), 0xc2410c))

  // ── os pôsteres, os quadros, o relógio e o calendário nas paredes livres ──
  /** Um quadro com moldura (`cor`) e o desenho `nome` do atlas. */
  const emoldurado = (m: Matrix4 | null, nome: NomePedaco, larg: number, alto: number, cor: number) => {
    if (!m) return
    fixas.push(bloco(larg + 3.2, alto + 3.2, 1, 0, 0, 0.5, cor).applyMatrix4(m))
    decalque(nome, larg, alto, m.clone().multiply(new Matrix4().makeTranslation(0, 0, 1.06)))
  }
  const posterTurbo = lugarNaParede("E", [cy + LY * 0.24, cy - LY * 0.32, cy + LY * 0.36], 100, 40, 60)
  if (posterTurbo) decalque("turbo", 40, 60, posterTurbo.multiply(new Matrix4().makeTranslation(0, 0, 0.15)))
  const posterNoturna = lugarNaParede("N", [cx - LX * 0.3, cx + LX * 0.4, cx - LX * 0.42], 100, 40, 60)
  if (posterNoturna) decalque("noturna", 40, 60, posterNoturna.multiply(new Matrix4().makeTranslation(0, 0, 0.15)))
  emoldurado(lugarNaParede("W", [cy - LY * 0.22, cy - LY * 0.36, cy + LY * 0.02], 100, 36, 27), "desenho", 36, 27, 0xf4efe6)
  emoldurado(lugarNaParede("S", [jx + 120, jx - 105, jx + 175], 100, 36, 27), "mar", 36, 27, 0x5a3b22)
  emoldurado(lugarNaParede("N", [cx - LX * 0.1, cx + LX * 0.32, cx - LX * 0.2], 98, 32, 24), "taca", 32, 24, 0x2a2a2e)
  const calendario = lugarNaParede("S", [jx + 72, jx - 70, jx + 150], 92, 9, 13.5)
  if (calendario) { fixas.push(bloco(9.6, 14, 0.4, 0, 0, 0.2, 0xf4efe6).applyMatrix4(calendario)); decalque("calendario", 9, 13.5, calendario.multiply(new Matrix4().makeTranslation(0, 0, 0.45))) }
  const relogio = lugarNaParede("E", [cy + LY * 0.02, cy + LY * 0.12, cy - LY * 0.08], 128, 22, 22)
  if (relogio) {
    fixas.push(new CylinderGeometry(11, 11, 1.8, 24).rotateX(Math.PI / 2).translate(0, 0, 0.9).applyMatrix4(relogio))
    pintarVertices(fixas[fixas.length - 1], 0x2c6e9b)
    decalque("relogio", 15.4, 15.4, relogio.multiply(new Matrix4().makeTranslation(0, 0, 1.85)))
  }
  // a prateleira com os troféus, os carrinhos e os livros em pé
  const prateleira = lugarNaParede("E", [cy - LY * 0.14, cy - LY * 0.02, cy + LY * 0.3], 88, 84, 30)
  if (prateleira) {
    const m = prateleira, base = -10, cima = base + 1.1 // a tábua 10 m abaixo do meio do lugar
    fixas.push(bloco(80, 2.2, 12, 0, base, 6, 0xf4efe6).applyMatrix4(m))
    for (const x of [-30, 30]) fixas.push(bloco(1.6, 9, 10, x, base - 5.5, 5, 0xd8d2c8).applyMatrix4(m))
    const sobre = (x: number, z: number, giro = 0) => m.clone().multiply(new Matrix4().makeRotationY(giro).setPosition(x, cima, z))
    fixas.push(...trofeu(13, sobre(-32, 6)), ...trofeu(9.5, sobre(-21, 6)))
    fixas.push(...carrinho(0xd11a2a, sobre(-6, 6, 0.3), 0.95), ...carrinho(0x1d5fd6, sobre(8, 7, -0.2), 0.95))
    let bx = 19
    for (const [larg, alto, cor] of [[2.4, 11, 0x1d4ed8], [2, 12.5, 0xb91c1c], [2.8, 10, 0xf59e0b], [2.2, 11.6, 0x15803d], [2.6, 9.4, 0x6d28d9]] as const) { fixas.push(bloco(larg, alto, 8, bx, cima + alto / 2, 6, cor).applyMatrix4(m)); bx += larg + 0.3 }
    fixas.push(bloco(1.6, 9, 7, bx + 2.2, cima + 4.2, 6, 0x334155, -0.35).applyMatrix4(m)) // o último, caído no apoio
    for (const [x, larg] of [[-32, 7], [-21, 5], [-6, 9], [8, 9]] as const) { const q = mundo(m, x, cima, 6); manchas.push({ x: q.x, y: q.y, z: q.h + 0.05, larg, comp: 5, angulo: rumoDe(m) }) }
  }

  // ── o teto com as estrelas que brilham no escuro e a lua ──
  const rnd2 = sorteio(2812) // o sorteio de antes segue o mesmo (a poeira, os livros e os blocos não mudam de lugar)
  for (let k = 0; k < 28; k++) {
    const x = W + 30 + rnd2() * (LX - 60), y = S + 30 + rnd2() * (LY - 60)
    if (Math.hypot(x - cx, y - cy) < 34) continue
    const r = 2.2 + rnd2() * 2.4, m = new Matrix4().makeRotationY(rnd2() * 6).setPosition(x, chao + Q.teto - 0.15, -y)
    luzes.push(estrela(r, 0x9fe8bf).applyMatrix4(m))
    brilhos.push(halo(r * 5, r * 5, 0x8fffc8, 0.2, new Matrix4().makeRotationX(Math.PI / 2).setPosition(x, chao + Q.teto - 0.25, -y)))
  }
  {
    const x = cx + LX * 0.22, y = cy - LY * 0.18
    luzes.push(luaCrescente(9, 0xc8f7dc).applyMatrix4(new Matrix4().makeRotationY(0.6).setPosition(x, chao + Q.teto - 0.15, -y)))
    brilhos.push(halo(46, 46, 0x9fffd0, 0.2, new Matrix4().makeRotationX(Math.PI / 2).setPosition(x, chao + Q.teto - 0.25, -y)))
  }

  // ── a cama: pés, estrado, colchão, a colcha de retalhos, o travesseiro, o ursinho e o neon por baixo ──
  if (cama) {
    const C = Q.cama, m = cama, topo = C.vao + C.estrado
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) fixas.push(bloco(C.pe * 2, C.vao + 1, C.pe * 2, a * (C.comp / 2 - C.pe), (C.vao + 1) / 2, -b * (C.larg / 2 - C.pe), 0x6b4428).applyMatrix4(m))
    fixas.push(bloco(C.comp, C.estrado, C.larg, 0, C.vao + C.estrado / 2, 0, 0x7a4e2e).applyMatrix4(m))
    fixas.push(bloco(C.comp - 4, 1, C.larg - 4, 0, C.vao + 0.3, 0, 0x2d2017).applyMatrix4(m)) // as ripas, de baixo
    fixas.push(bloco(C.comp - 2, C.colchao, C.larg - 2, 0, topo + C.colchao / 2, 0, 0xf2f4f7).applyMatrix4(m))
    // a colcha de retalhos: 6 × 4 quadrados, cada um de uma cor e um nada mais alto ou mais baixo
    const retalhos = [0x3a6ea5, 0xf2e8d5, 0xd9534f, 0x2c5282, 0xf2c14e, 0x5fa8d3], RX = C.comp * 0.68 / 6, RZ = (C.larg + 2) / 4
    for (let a = 0; a < 6; a++) for (let b = 0; b < 4; b++) {
      fixas.push(bloco(RX, 3 + ((a + b) % 2) * 0.4, RZ, -C.comp * 0.16 - C.comp * 0.34 + RX * (a + 0.5), topo + C.colchao + 0.5, -(C.larg + 2) / 2 + RZ * (b + 0.5), retalhos[(a * 3 + b * 2) % retalhos.length]).applyMatrix4(m))
    }
    for (const b of [-1, 1]) fixas.push(bloco(C.comp * 0.68, 14, 1.5, -C.comp * 0.16, topo + C.colchao - 6, b * (C.larg / 2 + 0.6), 0x3a6ea5).applyMatrix4(m))
    fixas.push(bolota(8.5, 4.4, C.larg * 0.36, 0xffffff, C.comp / 2 - 14, topo + C.colchao + 3.4, 0, 12).applyMatrix4(m)) // o travesseiro, redondo
    fixas.push(bloco(5, 64, C.larg, C.comp / 2 + 2.5, 32, 0, 0x6b4428).applyMatrix4(m)) // a cabeceira
    fixas.push(...ursinho(m.clone().multiply(new Matrix4().makeRotationY(-Math.PI / 2 + 0.3).setPosition(C.comp / 2 - 30, topo + C.colchao, C.larg * 0.22)), 1.3))
    // poeira e uma meia perdida embaixo da cama
    for (let k = 0; k < 7; k++) fixas.push(cilindro(1.2 + rnd() * 1.5, 0.8, (rnd() - 0.5) * C.comp * 0.8, 0.4, (rnd() - 0.5) * C.larg * 0.8, 0x9a948c, 7).applyMatrix4(m))
    fixas.push(bloco(9, 1.6, 4, C.comp * 0.25, 0.8, C.larg * 0.3, 0xd23a5f).applyMatrix4(m))
    const c = { x: m.elements[12], y: -m.elements[14] }
    manchas.push({ x: c.x, y: c.y, z: chao + 0.04, larg: C.comp * 1.05, comp: C.larg * 1.05, angulo: rumoDe(m) })
    luz.sombras.push({ cx: c.x, cy: c.y, giro: rumoDe(m), a: C.comp / 2, b: C.larg / 2, topo: chao + topo, forca: 0.8 })
    // a fita de LED embaixo do estrado, do ciano ao rosa ao longo da cama (o neon passa por cima da pista)
    const ciano = [0.05, 0.85, 1.0] as [number, number, number], rosa = [1.0, 0.18, 0.62] as [number, number, number]
    for (const b of [-1, 1]) for (let k = 0; k < 8; k++) {
      const t = k / 7, x = -C.comp / 2 + 6 + (C.comp - 12) * (k + 0.5) / 8, cor = ciano.map((v, j) => v + (rosa[j] - v) * t)
      const g = bloco((C.comp - 12) / 8 + 0.1, 0.9, 0.9, x, C.vao - 0.5, b * (C.larg / 2 - 2), 0xffffff)
      const col = g.getAttribute("color"); for (let i = 0; i < col.count; i++) col.setXYZ(i, cor[0], cor[1], cor[2])
      luzes.push(g.applyMatrix4(m))
      if (k % 2 === 0) { const q = mundo(m, x, C.vao - 1.5, b * (C.larg / 2 - 3)); luz.fontes.push({ x: q.x, y: q.y, h: q.h, cor: cor as [number, number, number], raio: 24, forca: 0.8, livre: true }) }
    }
  }

  // ── o criado-mudo com o abajur aceso e o despertador, do lado da cabeceira ──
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
    // a poça de luz no chão (era um círculo aditivo à parte; agora vai junto dos brilhos, mais fraca:
    // a luz assada já pinta a poça) e o facho quente saindo da cúpula para baixo e para cima
    brilhos.push(halo(150, 150, 0xffb35a, 0.24, new Matrix4().makeRotationX(-Math.PI / 2).setPosition(abajur.x, chao + 0.03, -abajur.y)))
    // (o facho para cima, um cone aceso até o teto, parecia holofote: no lugar, a roda de luz no teto)
    brilhos.push(coneDeLuz(11.6, A + 20.2, 17, A + 1.2, 0xffc27a, 0.12, 0.04, m))
    // a poeira dourada em volta da cúpula (raios3d.ts)
    if (EFEITOS.raios) poeira(s, new Vector3(abajur.x, chao + A + 22, -abajur.y), new Vector3(34, 22, 34), 0xffc27a)
    brilhos.push(halo(120, 120, 0xffc98a, 0.16, new Matrix4().makeRotationX(Math.PI / 2).setPosition(abajur.x, chao + Q.teto - 0.3, -abajur.y)))
    luz.fontes.push({ x: abajur.x, y: abajur.y, h: chao + A + 26, cor: [1.0, 0.64, 0.34], raio: 72, forca: 2.0 })
    luz.fontes.push({ x: abajur.x, y: abajur.y, h: chao + A + 40, cor: [1.0, 0.72, 0.45], raio: 40, forca: 0.5, livre: true }) // o que sai por cima da cúpula
    luz.sombras.push({ cx: abajur.x, cy: abajur.y, giro: 0, a: 15, b: 15, topo: chao + A, forca: 0.45 })
    manchas.push({ x: abajur.x, y: abajur.y, z: chao + 0.04, larg: 36, comp: 36, angulo: 0 })
    // o despertador de dígitos vermelhos, virado para a cama
    const c = cama ? { x: cama.elements[12], y: -cama.elements[14] } : { x: cx, y: cy }
    const giro = Math.atan2(c.x - abajur.x, -(c.y - abajur.y))
    const d = new Matrix4().makeRotationY(giro).setPosition(0, 0, 0).premultiply(m.clone().multiply(new Matrix4().makeTranslation(-7, A, 7)))
    fixas.push(bloco(10, 5.6, 4.6, 0, 2.8, 0, 0x2a2d34).applyMatrix4(d), bloco(9, 0.8, 3.6, 0, 5.9, 0, 0x3a3e46).applyMatrix4(d))
    decalque("despertador", 8, 4, d.clone().multiply(new Matrix4().makeTranslation(0, 2.9, 2.34)))
    brilhos.push(halo(16, 9, 0xff3a2a, 0.22, d.clone().multiply(new Matrix4().makeTranslation(0, 2.9, 2.8))))
    const q = mundo(d, 0, 3, 4); luz.fontes.push({ x: q.x, y: q.y, h: q.h, cor: [1, 0.12, 0.08], raio: 7, forca: 0.6, livre: true })
  }

  // ── a escrivaninha, com o porta-lápis, o caderno, os livros, o notebook aceso e a cadeira ──
  if (mesa) {
    const M = Q.mesa, m = mesa, tampo = M.alto + M.tampo, giro = rumoDe(m)
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) fixas.push(bloco(M.pe * 2, M.alto, M.pe * 2, a * (M.comp / 2 - M.pe), M.alto / 2, b * (M.larg / 2 - M.pe), 0xd8d2c8).applyMatrix4(m))
    fixas.push(bloco(M.comp, M.tampo, M.larg, 0, M.alto + M.tampo / 2, 0, 0xeee8dd).applyMatrix4(m))
    fixas.push(bloco(M.comp * 0.4, 12, M.larg - 4, M.comp * 0.25, M.alto - 6, 0, 0xcfc8bc).applyMatrix4(m)) // a gaveta
    fixas.push(cilindro(4, 10, -M.comp * 0.3, M.alto + M.tampo + 5, -6, 0x2f7d4a, 12).applyMatrix4(m))
    for (const [dx, cor] of [[-1, 0xf2c14e], [1, 0xd11a2a], [0, 0x1d5fd6]] as const) fixas.push(cilindro(0.5, 12, -M.comp * 0.3 + dx * 1.6, M.alto + M.tampo + 12, -6 + dx, cor, 6).applyMatrix4(m))
    // a cadeira do lado em que couber (fora do caminho do guincho), virada para a mesa
    let lado = 1, cadeira: Matrix4 | null = null
    for (const sz of [1, -1]) for (const dx of [0, 14, -14]) {
      if (cadeira) break
      const q = mundo(m, dx, 0, sz * (M.larg / 2 + 5))
      if (!cabe(q.x, q.y, giro, 12, 12)) continue
      lado = sz; cadeira = m.clone().multiply(new Matrix4().makeRotationY(sz > 0 ? 0 : Math.PI).setPosition(dx, 0, sz * (M.larg / 2 + 5)))
      caixas.push({ cx: q.x, cy: q.y, h: giro, a: 12, b: 12 })
    }
    if (cadeira) {
      const banco = 29
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) fixas.push(bloco(1.8, banco, 1.8, a * 8.6, banco / 2, b * 8, 0x7a4e2e).applyMatrix4(cadeira))
      fixas.push(bloco(20, 2.2, 19, 0, banco + 1.1, 0, 0x8a5a34).applyMatrix4(cadeira), bloco(18, 1.4, 17, 0, banco + 2.8, 0, 0xc0392b).applyMatrix4(cadeira))
      fixas.push(bloco(20, 24, 2, 0, banco + 14, 9, 0x8a5a34).applyMatrix4(cadeira), bloco(14, 4, 2.2, 0, banco + 20, 9, 0xc0392b).applyMatrix4(cadeira))
      const q = mundo(cadeira, 0, 0, 0)
      manchas.push({ x: q.x, y: q.y, z: chao + 0.04, larg: 24, comp: 23, angulo: giro })
      luz.sombras.push({ cx: q.x, cy: q.y, giro, a: 10, b: 9.5, topo: chao + banco, forca: 0.3 })
    }
    // o notebook na ponta da mesa, aberto para quem senta (a tela acesa); o caderno e os livros do outro lado
    const f = m.clone().multiply(new Matrix4().makeRotationY(lado > 0 ? 0 : Math.PI).setPosition(13, tampo, 0))
    fixas.push(bloco(24, 0.9, 16, 0, 0.45, 2, 0x3a3f47).applyMatrix4(f), bloco(20, 0.2, 7, 0, 1.0, 3.4, 0x1d2026).applyMatrix4(f))
    const tampa = f.clone().multiply(new Matrix4().makeTranslation(0, 0.9, -6).multiply(new Matrix4().makeRotationX(-0.24)))
    fixas.push(bloco(24, 15.5, 0.7, 0, 7.75, -0.35, 0x3a3f47).applyMatrix4(tampa))
    decalque("tela", 21.4, 13.2, tampa.clone().multiply(new Matrix4().makeTranslation(0, 7.9, 0.04)))
    decalque("adesivo", 7, 7, tampa.clone().multiply(new Matrix4().makeRotationY(Math.PI).setPosition(3, 8, -0.76)))
    brilhos.push(halo(36, 26, 0x4fc8ff, 0.16, tampa.clone().multiply(new Matrix4().makeTranslation(0, 7.9, 1.2))))
    brilhos.push(halo(34, 22, 0x3fb8ff, 0.14, f.clone().multiply(new Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, 1.15, 9))))
    { const q = mundo(f, 0, 9, 6); luz.fontes.push({ x: q.x, y: q.y, h: q.h, cor: [0.3, 0.72, 1.0], raio: 22, forca: 0.8 }) }
    fixas.push(bloco(16, 1.5, 12, -8, tampo + 0.8, lado * 9, 0x7c3aed, 0.15).applyMatrix4(m)) // o caderno
    let hl = tampo
    for (const [e, cor, g] of [[2.2, 0xb91c1c, 0.1], [1.8, 0x1d4ed8, -0.12], [2.6, 0x15803d, 0.05]] as const) {
      fixas.push(bloco(11, e, 14, -27, hl + e / 2, 8, cor, g).applyMatrix4(m), bloco(10.2, e * 0.8, 14.4, -26.6, hl + e / 2, 8, 0xf4efe0, g).applyMatrix4(m))
      hl += e
    }
    manchas.push({ x: m.elements[12], y: -m.elements[14], z: chao + 0.04, larg: M.comp, comp: M.larg, angulo: giro })
    luz.sombras.push({ cx: m.elements[12], cy: -m.elements[14], giro, a: M.comp / 2, b: M.larg / 2, topo: chao + M.alto, forca: 0.38 })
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
    // em cima: o robô de lata (olhos acesos) e o cofrinho de porquinho
    const olhos: BufferGeometry[] = []
    fixas.push(...robo(comoda.clone().multiply(new Matrix4().makeRotationY(0.4).setPosition(-18, 60, 2)), olhos))
    luzes.push(...olhos)
    const porco = comoda.clone().multiply(new Matrix4().makeRotationY(-0.5).setPosition(16, 60, 0))
    fixas.push(bolota(6.4, 5, 4.8, 0xf4a3b5, 0, 6, 0, 12).applyMatrix4(porco), cilindro(1.8, 1.6, 0, 0, 0, 0xe88aa0, 10).applyMatrix4(porco.clone().multiply(new Matrix4().makeRotationZ(Math.PI / 2).setPosition(6.6, 6.2, 0))))
    for (const [a, b] of [[-3.4, -2.4], [-3.4, 2.4], [3.4, -2.4], [3.4, 2.4]] as const) fixas.push(bloco(1.6, 2.6, 1.6, a, 1.3, b, 0xe88aa0).applyMatrix4(porco))
    fixas.push(bloco(2.6, 0.4, 0.6, 0, 11, 0, 0x4a3a3a).applyMatrix4(porco)) // a fenda
    const q = mundo(comoda, 0, 0, 0)
    manchas.push({ x: q.x, y: q.y, z: chao + 0.04, larg: 72, comp: 40, angulo: rumoDe(comoda) })
    luz.sombras.push({ cx: q.x, cy: q.y, giro: rumoDe(comoda), a: 32, b: 16, topo: chao + 56, forca: 0.3 })
  }

  // ── os brinquedos nos cantos do quarto: a bola, o baú aberto e o dinossauro de blocos ──
  /** Um lugar de meia-medida (a, b) perto do canto (x, y): procura em anéis até caber. */
  const noCanto = (x: number, y: number, a: number, b: number) => {
    for (const r of [0, 10, 20, 32, 46, 62, 80]) for (let t = 0; t < (r ? 12 : 1); t++) {
      const h = rnd2() * Math.PI, qx = x + Math.cos(t * Math.PI / 6) * r, qy = y + Math.sin(t * Math.PI / 6) * r
      const raio = Math.hypot(a, b)
      if (qx - raio < W + 4 || qx + raio > E - 4 || qy - raio < S + 4 || qy + raio > N - 4 || !cabe(qx, qy, h, a, b)) continue
      caixas.push({ cx: qx, cy: qy, h, a, b })
      return { x: qx, y: qy, h, m: noChao(qx, qy, h) }
    }
    return null
  }
  const cantos = [[E - 26, S + 26], [W + 26, N - 26], [E - 26, N - 26], [W + 26, S + 26]] as const
  const bau = noCanto(cantos[0][0], cantos[0][1], 16, 11)
  if (bau) {
    const m = bau.m
    fixas.push(bloco(30, 18, 20, 0, 9, 0, 0x2f80ed).applyMatrix4(m), bloco(30.4, 3, 20.4, 0, 12, 0, 0xf2c14e).applyMatrix4(m), bloco(28, 0.5, 18, 0, 16.6, 0, 0x1c2433).applyMatrix4(m))
    // a tampa aberta, encostada para trás, e o que aparece lá dentro
    fixas.push(bloco(30, 1.6, 20, 0, 0.8, 10, 0x2f80ed).applyMatrix4(m.clone().multiply(new Matrix4().makeTranslation(0, 18, -10).multiply(new Matrix4().makeRotationX(-1.95)))))
    fixas.push(bloco(8, 6, 5, -7, 17.5, 3, 0xd11a2a, 0.4).applyMatrix4(m), bolota(4, 4, 4, 0xf2c14e, 6, 18, -2).applyMatrix4(m), bloco(2, 9, 2, 1, 19, 4, 0x16a34a, 0.2).applyMatrix4(m))
    manchas.push({ x: bau.x, y: bau.y, z: chao + 0.04, larg: 36, comp: 26, angulo: bau.h })
    luz.sombras.push({ cx: bau.x, cy: bau.y, giro: bau.h, a: 15, b: 10, topo: chao + 18, forca: 0.3 })
  }
  const bol = noCanto(cantos[1][0], cantos[1][1], 9, 9)
  if (bol) {
    fixas.push(bola(8.5, [0xd11a2a, 0xf8fafc], bol.m))
    manchas.push({ x: bol.x, y: bol.y, z: chao + 0.04, larg: 17, comp: 17, angulo: 0 })
  }
  const dino = noCanto(cantos[2][0], cantos[2][1], 24, 7)
  if (dino) {
    fixas.push(...dinossauro(dino.m))
    manchas.push({ x: dino.x, y: dino.y, z: chao + 0.04, larg: 40, comp: 14, angulo: dino.h })
  }

  // ── o autorama de verdade: os dois controles de pistola com o fio de mola até a borda da pista,
  //    a caixinha de ligação, o transformador na tomada e o placar de voltas, perto da largada ──
  const preto = 0x15161a
  const fora = (i: number, lado: number, d: number) => pontoLateral(p, i, lado * (sc.limite(i, lado) + d))
  let ladoCtrl = 0
  for (const lado of [1, -1]) {
    if ([18, 34].every((i) => { const q = fora(i, lado, 7); return q.x > W + 10 && q.x < E - 10 && q.y > S + 10 && q.y < N - 10 && cabe(q.x, q.y, p.rumo[i], 8, 6) })) { ladoCtrl = lado; break }
  }
  if (ladoCtrl) {
    const lado = ladoCtrl, iL = 26, ql = pontoLateral(p, iL, lado * (p.muro + 2.4)), hl = Math.max(chao, p.z[iL] - 0.4)
    const liga = new Matrix4().makeRotationY(p.rumo[iL]).setPosition(ql.x, hl, -ql.y)
    fixas.push(bloco(12, 1.8, 2.8, 0, 0.9, 0, 0x22252b).applyMatrix4(liga), bloco(1.8, 0.6, 1.8, -3, 2, 0, 0xd11a2a).applyMatrix4(liga), bloco(1.8, 0.6, 1.8, 3, 2, 0, 0x1d5fd6).applyMatrix4(liga))
    ;[18, 34].forEach((i, k) => {
      const q = fora(i, lado, 7), giro = p.rumo[i] - lado * Math.PI / 2 + (k ? 0.35 : -0.25), m = noChao(q.x, q.y, giro)
      fixas.push(...controle(k ? 0x1d5fd6 : 0xd11a2a, m))
      caixas.push({ cx: q.x, cy: q.y, h: giro, a: 8, b: 6 })
      manchas.push({ x: q.x, y: q.y, z: chao + 0.04, larg: 13, comp: 9, angulo: giro })
      // o fio: da ponta do controle, pelo chão, em mola, até o borne da caixinha
      const ponta = new Vector3(5.8, 1.4, 0).applyMatrix4(m), borne = new Vector3(k ? 3 : -3, 2.2, 0).applyMatrix4(liga)
      const chaoDe = (v: Vector3) => new Vector3(v.x, chao + 0.25, v.z)
      const meio = chaoDe(ponta.clone().lerp(borne, 0.5)).add(new Vector3((k ? 1 : -1) * 2.5, 0, 0))
      fixas.push(fio([ponta, chaoDe(ponta.clone().lerp(borne, 0.12)), meio, chaoDe(ponta.clone().lerp(borne, 0.88)), borne], 0.17, preto, 0.55))
    })
    // o transformador do mesmo lado, mais adiante, com o fio até a caixinha e outro até a tomada
    const iT = 52, qt = fora(iT, lado, 6)
    if (cabe(qt.x, qt.y, p.rumo[iT], 7, 6) && qt.x > W + 10 && qt.x < E - 10 && qt.y > S + 10 && qt.y < N - 10) {
      const m = noChao(qt.x, qt.y, p.rumo[iT] + 0.2)
      fixas.push(bloco(10, 7, 8, 0, 3.5, 0, 0x22252b).applyMatrix4(m), bloco(10.2, 1.4, 8.2, 0, 5.4, 0, 0xf2c14e).applyMatrix4(m), cilindro(1.4, 0.8, 2.6, 7.2, 0, 0x3a3e46, 10).applyMatrix4(m))
      luzes.push(bloco(0.8, 0.8, 0.4, -3.2, 5.4, 4.2, 0xff2a2a).applyMatrix4(m))
      caixas.push({ cx: qt.x, cy: qt.y, h: p.rumo[iT] + 0.2, a: 7, b: 6 })
      manchas.push({ x: qt.x, y: qt.y, z: chao + 0.04, larg: 13, comp: 11, angulo: p.rumo[iT] + 0.2 })
      const sai = new Vector3(-5, 1.2, 0).applyMatrix4(m), chega = new Vector3(0, 1.2, 0).applyMatrix4(liga)
      fixas.push(fio([sai, new Vector3(sai.x, chao + 0.25, sai.z), new Vector3(chega.x, chao + 0.25, chega.z).lerp(sai, 0.2), new Vector3(chega.x, chao + 0.25, chega.z), chega], 0.2, preto))
      // até a tomada: a parede mais perto com o caminho livre (sem cruzar trecho nem móvel)
      let melhor: { d: number; lado: Lado; t: number } | null = null
      for (const lp of ["N", "S", "W", "E"] as const) {
        const t = lp === "N" || lp === "S" ? qt.x : qt.y
        const alvo = lp === "N" ? { x: qt.x, y: N - 1 } : lp === "S" ? { x: qt.x, y: S + 1 } : lp === "W" ? { x: W + 1, y: qt.y } : { x: E - 1, y: qt.y }
        const d = Math.hypot(alvo.x - qt.x, alvo.y - qt.y)
        if (melhor && d > melhor.d) continue
        if (lp === "S" && Math.abs(t - jx) < jan.larg / 2 + 30) continue
        if (lp === "W" && Math.abs(t - py) < 40) continue
        let livre = true
        for (let s2 = 6; s2 < d - 3; s2 += 3) { const x = qt.x + (alvo.x - qt.x) * s2 / d, y = qt.y + (alvo.y - qt.y) * s2 / d; if (!longe(x, y, 3) || duro(x, y)) { livre = false; break } }
        if (livre) melhor = { d, lado: lp, t }
      }
      if (melhor) {
        const tom = naParede(melhor.lado, melhor.t, 18)
        fixas.push(bloco(5, 7, 1, 0, 0, 0.5, 0xffffff).applyMatrix4(tom), bloco(3.6, 3, 1.6, 0, -0.4, 1.4, 0x2a2d34).applyMatrix4(tom))
        const plugue = new Vector3(0, -0.4, 2.2).applyMatrix4(tom), atras = new Vector3(5, 1.2, 0).applyMatrix4(m)
        fixas.push(fio([atras, new Vector3(atras.x, chao + 0.25, atras.z), new Vector3(plugue.x, chao + 0.25, plugue.z), plugue], 0.2, preto))
        ocupado.push({ lado: melhor.lado, t0: melhor.t - 6, t1: melhor.t + 6, h0: 10, h1: 26 })
      } else fixas.push(bloco(1, 7, 5, W + 0.5, chao + 18, -(cy + 40), 0xffffff)) // a tomada de antes, sem fio
    } else fixas.push(bloco(1, 7, 5, W + 0.5, chao + 18, -(cy + 40), 0xffffff))
    // o placar de voltas do outro lado, logo depois da linha, virado para a pista
    // (do tamanho de um de verdade, ~15 cm: maior que isso tapava a reta na câmera do grid)
    const iP = 40, qp = fora(iP, -lado, 9)
    if (cabe(qp.x, qp.y, p.rumo[iP], 6, 4) && qp.x > W + 10 && qp.x < E - 10 && qp.y > S + 10 && qp.y < N - 10) {
      const giro = -lado > 0 ? p.rumo[iP] : p.rumo[iP] + Math.PI, m = noChao(qp.x, qp.y, giro)
      fixas.push(bloco(10, 5.4, 4.4, 0, 2.7, 0, 0x2a2d34).applyMatrix4(m), bloco(10.3, 0.9, 4.7, 0, 5.8, 0, 0xd11a2a).applyMatrix4(m), bloco(1.4, 1, 1.4, 3.4, 6.7, 0, 0xf8fafc).applyMatrix4(m))
      decalque("placar", 8.4, 3.9, m.clone().multiply(new Matrix4().makeTranslation(0, 2.9, 2.24)))
      brilhos.push(halo(14, 7, 0x4dff88, 0.15, m.clone().multiply(new Matrix4().makeTranslation(0, 2.9, 2.8))))
      const q = mundo(m, 0, 2.9, 4); luz.fontes.push({ x: q.x, y: q.y, h: q.h, cor: [0.3, 1, 0.5], raio: 7, forca: 0.5, livre: true })
      caixas.push({ cx: qp.x, cy: qp.y, h: giro, a: 6, b: 4 })
      manchas.push({ x: qp.x, y: qp.y, z: chao + 0.04, larg: 13, comp: 7, angulo: giro })
    }
  } else fixas.push(bloco(1, 7, 5, W + 0.5, chao + 18, -(cy + 40), 0xffffff)) // a tomada

  // ── a luz-noturna de tomada perto da porta (a lua acesa) ──
  {
    const t = py + 46
    if (sc.cabe(W + 8, t)) {
      const m = naParede("W", t, 16)
      fixas.push(bloco(5, 7, 1, 0, 0, 0.5, 0xffffff).applyMatrix4(m), bloco(4, 5, 1.6, 0, 0, 1.6, 0xf4efe6).applyMatrix4(m))
      decalque("luzNoturna", 4.4, 4.4, m.clone().multiply(new Matrix4().makeTranslation(0, 0, 2.45)))
      brilhos.push(halo(34, 34, 0xffb86a, 0.22, m.clone().multiply(new Matrix4().makeTranslation(0, 0, 0.35))))
      brilhos.push(halo(46, 30, 0xffa850, 0.12, new Matrix4().makeRotationX(-Math.PI / 2).setPosition(W + 14, chao + 0.04, -t)))
      luz.fontes.push({ x: W + 4, y: t, h: chao + 16, cor: [1, 0.62, 0.28], raio: 18, forca: 0.85, livre: true })
    }
  }

  // ── o tapete embaixo da Reta do Tapete, com a borda e a franja nas pontas ──
  const retaTapete = p.retas.find((r) => r.nome === "Reta do Tapete")
  let tapete: Mesh | null = null
  if (retaTapete) {
    const i = Math.round((retaTapete.ini + retaTapete.fim) / 2), m = naRua(p, i, 0, chao + 0.05)
    tapete = new Mesh(new PlaneGeometry(128, 90, 8, 6).rotateX(-Math.PI / 2).applyMatrix4(m), new MeshLambertMaterial({ map: texTapete(), vertexColors: true, polygonOffset: true, polygonOffsetFactor: -0.5 }))
    tapete.renderOrder = -2
    s.add(tapete)
    // a borda (um palmo abaixo do autorama, e nunca no corredor) e a franja nas duas pontas
    for (let u = -62; u <= 62; u += 4) for (const v of [-44.4, 44.4]) { const q = mundo(m, u, 0, v); if (longe(q.x, q.y, 0.5)) fixas.push(bloco(4.1, 0.1, 1.2, u, 0.05, v, 0x24305c).applyMatrix4(m)) }
    for (const u of [-63.6, 63.6]) for (let v = -43; v <= 43; v += 2.2) {
      const q = mundo(m, u + Math.sign(u) * 1.6, 0, v)
      if (longe(q.x, q.y, 0.5)) fixas.push(bloco(3.2, 0.08, 0.6, u + Math.sign(u) * 1.6, 0.04, v, 0xf4efe0).applyMatrix4(m))
    }
  }

  // ── o autorama: a pista de plástico (com as fendas e as emendas) por cima do asfalto, até a borda ──
  const tex = texAutorama()
  tex.repeat.set(1 / (2 * p.muro), 1 / 22); tex.offset.set(0.5, 0)
  const autorama = luz.assar(faixa(p, -p.muro, p.muro, 0.005), 1.15)
  // o muro laranja do autorama é montado depois, no render3d.ts: ele pega a mesma luz por aqui
  s.userData.luzAssada = luz
  s.add(new Mesh(autorama, new MeshLambertMaterial({ map: tex, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })))

  // ── a luz assada em tudo o que é parado, e as malhas ──
  const piso = new Mesh(luz.assar(chaoTaco), new MeshLambertMaterial({ map: taco, vertexColors: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }))
  piso.renderOrder = -3
  s.add(piso)
  if (tapete) luz.assar(tapete.geometry)
  s.add(new Mesh(luz.assar(juntar(paredes)), new MeshLambertMaterial({ map: texPapelDeParede(Q.teto), vertexColors: true })))
  if (quadros.length) s.add(new Mesh(luz.assar(juntar(quadros)), new MeshLambertMaterial({ map: artes.tex, side: DoubleSide, vertexColors: true })))
  if (fixas.length) s.add(new Mesh(luz.assar(juntar(fixas)), new MeshLambertMaterial({ vertexColors: true })))
  if (luzes.length) s.add(new Mesh(juntar(luzes), new MeshBasicMaterial({ vertexColors: true, side: DoubleSide })))
  if (decalques.length) {
    const atlas = atlasDoQuarto()
    s.add(new Mesh(luz.assar(juntar(decalques)), new MeshLambertMaterial({ map: atlas.mapa, emissiveMap: atlas.brilho, emissive: 0xffffff, vertexColors: true })))
  }
  if (brilhos.length) {
    const b = new Mesh(juntar(brilhos), new MeshBasicMaterial({ map: texHalo(), vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }))
    b.renderOrder = -1
    s.add(b)
  }
  // as caixas de chão (blocos, tênis, cômoda, brinquedos, controles) também saem do caminho do resto
  return [duro, sc.bloqueio, (x, y) => caixas.some((c) => dentroDe(c, x, y))]
}
