// AutoDash V4 — a feição de cada carro (06/12, noite). Pedido do dono: "os carros ainda não
// têm muita identidade, parece tudo igual... deixar mais parecido com os carros de inspiração".
//
// O que fazia todos iguais: o mesmo bloco extrudado, a cabine inteira de vidro preto, um
// filete de farol que mal aparecia e a mesma lanterna. Aqui entra o que faz reconhecer um
// carro de longe, sobretudo por trás (é como se vê um rival):
// - teto na cor do carro e vidros de verdade (para-brisa, vigia, janelas com colunas);
// - faróis, boca, lanternas, asa e escapamento do jeito de cada inspiração
//   (`FormaCarro.estilo`, visual.ts);
// - a planta afinada no bico e na cauda, o ombro e o teto caindo para dentro (`afina`).
// Só desenho, sem chamada de desenho a mais: tudo vai para as malhas que o `montarCarro` já
// junta por material (tinta, vidro, fosco, luz). A física não sabe de nada disto (decisão C2).
import { BoxGeometry, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, Matrix4, ShapeUtils, Vector2 } from "three"
import { cortesY } from "./adesivos"
import { type Arco, pontoNoOmbro, quinaDaPonta, valeDoCapo } from "./carroceria"
import type { FormaCarro, Perfil } from "./visual"

/**
 * Uma peça posta no lugar: a geometria já sai com a posição, o giro e a escala aplicados
 * (sem índice, só posição, normal e uv, e com cor por vértice se `cor` vier), pronta para
 * juntar com as outras do mesmo material.
 */
export function peca(geo: BufferGeometry, pos: [number, number, number], o: { rz?: number; rx?: number; sx?: number; cor?: number } = {}): BufferGeometry {
  const g = (geo.index ? geo.toNonIndexed() : geo.clone())
  for (const nome of Object.keys(g.attributes)) if (nome !== "position" && nome !== "normal" && nome !== "uv") g.deleteAttribute(nome)
  g.clearGroups()
  const m = new Matrix4().makeRotationZ(o.rz ?? 0).multiply(new Matrix4().makeRotationX(o.rx ?? 0)).premultiply(new Matrix4().makeTranslation(pos[0], pos[1], pos[2]))
  if (o.sx !== undefined) m.multiply(new Matrix4().makeScale(o.sx, 1, 1))
  g.applyMatrix4(m)
  if (o.cor !== undefined) pintarVertices(g, o.cor)
  return g
}

/** Cor por vértice (a cor vai em espaço linear, como a do material). */
export function pintarVertices(g: BufferGeometry, cor: number, ini = 0, fim = g.getAttribute("position").count) {
  const c = new Color(cor)
  let a = g.getAttribute("color") as Float32BufferAttribute | undefined
  if (!a) { a = new Float32BufferAttribute(new Float32Array(g.getAttribute("position").count * 3), 3); g.setAttribute("color", a) }
  for (let i = ini; i < fim; i++) a.setXYZ(i, c.r, c.g, c.b)
  a.needsUpdate = true
}

const liso = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u) }

/**
 * O afinamento (`estilo.afina`) como função: quanto o z de um ponto encolhe, pela posição
 * no comprimento (bico e cauda) e pela altura (ombro da carroceria e, na cabine, o teto).
 * Devolve quem aplica isso numa geometria do chassi (x com o `desloca`).
 */
export function moldador(forma: FormaCarro, L: number, desloca: number, Wc = 0) {
  const af = forma.estilo.afina
  const meio = cortesY(forma.perfilCorpo, 0) ?? [0.3, 0.8]
  const cintura = meio[0] + (meio[1] - meio[0]) * 0.45, ombro = meio[1] + forma.chanfro
  const topoCab = Math.max(...forma.perfilCabine.map((p) => p[1])) + forma.chanfroCabine
  const k = (xn: number, y: number, cabine: boolean) => {
    const planta = 1 - af.nariz * liso((xn - 0.3) / 0.2) - af.cauda * liso((-xn - 0.34) / 0.16)
    const t = Math.min(1, Math.max(0, (y - cintura) / (ombro - cintura)))
    const lado = 1 - af.ombro * t * t
    const teto = cabine ? 1 - af.teto * Math.min(1, Math.max(0, (y - ombro) / (topoCab - ombro))) : 1
    return planta * lado * teto
  }
  /** Encolhe o z de `g` no lugar. `cabine`: o teto cai para dentro; `dx`: x da malha sem o `desloca`. */
  return (g: BufferGeometry, cabine = false, dx = 0): BufferGeometry => {
    const p = g.getAttribute("position")
    for (let i = 0; i < p.count; i++) {
      const xn = (p.getX(i) + dx - desloca) / L, y = p.getY(i), z = p.getZ(i)
      // o capô fundo entre os para-lamas (carroceria por seções); a cabine pousa atrás dele
      if (!cabine && Wc > 0) p.setY(i, y - valeDoCapo(forma, xn, y, z / (Wc / 2)))
      p.setZ(i, z * k(xn, y, cabine) * (Wc > 0 ? quinaDaPonta(forma, L, xn * L, Wc / 2) : 1))
    }
    p.needsUpdate = true
    g.computeVertexNormals()
    return g
  }
}

type P2 = [number, number]

/** Polígono cortado pelo semiplano a·x + b·y + c ≥ 0 (Sutherland–Hodgman). */
function cortar(pol: P2[], a: number, b: number, c: number): P2[] {
  const fora = (p: P2) => a * p[0] + b * p[1] + c
  const r: P2[] = []
  for (let i = 0; i < pol.length; i++) {
    const p = pol[i], q = pol[(i + 1) % pol.length], fp = fora(p), fq = fora(q)
    if (fp >= 0) r.push(p)
    if ((fp >= 0) !== (fq >= 0)) { const t = fp / (fp - fq); r.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]) }
  }
  return r
}

const area = (pol: readonly P2[]) => pol.reduce((s, p, i) => { const q = pol[(i + 1) % pol.length]; return s + p[0] * q[1] - q[0] * p[1] }, 0) / 2

/** Polígono plano (x, y) em `z`, virado para `lado` (+1: +z). Sem índice. */
function plano(pol: P2[], z: number, lado: 1 | -1): BufferGeometry {
  const pts = pol.map(([x, y]) => new Vector2(x, y))
  const tris = ShapeUtils.triangulateShape(pts, [])
  const pos: number[] = []
  for (const [a, b, c] of tris) {
    const ccw = (pts[b].x - pts[a].x) * (pts[c].y - pts[a].y) - (pts[b].y - pts[a].y) * (pts[c].x - pts[a].x) > 0
    const ordem = ccw === (lado > 0) ? [a, b, c] : [a, c, b]
    for (const i of ordem) pos.push(pts[i].x, pts[i].y, z)
  }
  return geoDe(pos)
}

function geoDe(pos: number[]): BufferGeometry {
  const g = new BufferGeometry()
  g.setAttribute("position", new Float32BufferAttribute(pos, 3))
  g.setAttribute("uv", new Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2))
  g.computeVertexNormals()
  return g
}

/** Altura do alto da carroceria (com o chanfro) na fração `xn`. */
const alturaCorpo = (forma: FormaCarro, xn: number) => (cortesY(forma.perfilCorpo, xn)?.[1] ?? 0.8) + forma.chanfro

/**
 * Os vidros da cabine pintada: para-brisa e vigia (os trechos do perfil antes e depois do
 * teto, como em `noVidro`), e as janelas laterais (o perfil da cabine acima da linha de
 * cintura, encolhido para sobrar a moldura, cortado nas colunas). Coordenadas do chassi.
 */
export function vidros(forma: FormaCarro, L: number, desloca: number, Wc: number): BufferGeometry[] {
  const cab = forma.perfilCabine, ch = forma.chanfroCabine, Wcab = Wc * forma.larguraCabine
  const P: P2[] = cab.map(([x, y]) => [desloca + x * L, y])
  const sentido = area(P) > 0 ? 1 : -1 // anti-horário: a normal de fora de (dx, dy) é (dy, −dx)
  const xs = cab.map((p) => p[0]), xf = Math.max(...xs), xt = Math.min(...xs)
  // linha de cintura: o alto da carroceria sob a frente e sob o fim da cabine, 1 cm acima
  const ya = alturaCorpo(forma, xf) + 0.01, yb = alturaCorpo(forma, xt) + 0.01
  const xa = desloca + xf * L, xb = desloca + xt * L
  const cinta = { a: -(yb - ya) / (xb - xa), b: 1, c: -(ya - ((yb - ya) / (xb - xa)) * xa) } // y − y(x) ≥ 0
  const acima = (p: P2) => cinta.a * p[0] + cinta.b * p[1] + cinta.c
  const out: BufferGeometry[] = []

  // para-brisa e vigia: uma placa sobre cada trecho inclinado, para fora do chanfro
  const topo = Math.max(...cab.map((p) => p[1]))
  const noTeto = cab.map((p) => p[1] >= topo - 0.08)
  const ini = noTeto.indexOf(true), fim = noTeto.lastIndexOf(true)
  const trechos: number[] = []
  for (let i = 0; i < ini; i++) trechos.push(i)
  for (let i = fim; i < cab.length - 1; i++) trechos.push(i)
  const zv = Wcab / 2 - ch * 0.8
  for (const i of trechos) {
    let a = P[i], b = P[i + 1]
    const fa = acima(a), fb = acima(b)
    if (fa < 0 && fb < 0) continue
    if (fa < 0) { const t = fa / (fa - fb); a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] }
    if (fb < 0) { const t = fa / (fa - fb); b = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] }
    const dx = b[0] - a[0], dy = b[1] - a[1], comp = Math.hypot(dx, dy)
    if (comp < 0.12) continue
    const ux = dx / comp, uy = dy / comp, nx = sentido * uy, ny = -sentido * ux
    const m = 0.04, off = ch + 0.008
    const p0: P2 = [a[0] + ux * m + nx * off, a[1] + uy * m + ny * off], p1: P2 = [b[0] - ux * m + nx * off, b[1] - uy * m + ny * off]
    const q = [[p0[0], p0[1], -zv], [p1[0], p1[1], -zv], [p1[0], p1[1], zv], [p0[0], p0[1], -zv], [p1[0], p1[1], zv], [p0[0], p0[1], zv]]
    // a placa vira para fora: (p1 − p0) × (0, 0, 1) = (uy, −ux) tem de bater com a normal
    if (uy * nx - ux * ny < 0) { [q[1], q[2]] = [q[2], q[1]]; [q[4], q[5]] = [q[5], q[4]] }
    out.push(geoDe(q.flat()))
  }

  // janelas: o perfil acima da cintura, encolhido para o centro (a moldura), e cortado nas colunas
  let jan = cortar(P, cinta.a, cinta.b, cinta.c - 0.0)
  if (jan.length >= 3) {
    const bx = jan.map((p) => p[0]), by = jan.map((p) => p[1])
    const w = Math.max(...bx) - Math.min(...bx), h = Math.max(...by) - Math.min(...by)
    const cx = (Math.max(...bx) + Math.min(...bx)) / 2, cy = (Math.max(...by) + Math.min(...by)) / 2
    const sx = Math.max(0.3, 1 - 0.14 / w), sy = Math.max(0.3, 1 - 0.06 / h)
    jan = jan.map(([x, y]) => [cx + (x - cx) * sx, cy + (y - cy) * sy])
    // fastback: atrás de `janelaAte` a coluna é pintada
    if (forma.estilo.janelaAte !== undefined) jan = cortar(jan, 1, 0, -(desloca + forma.estilo.janelaAte * L))
    const cortes = [...forma.estilo.colunas].map((xn) => desloca + xn * L).sort((a, b) => b - a)
    const pedacos: P2[][] = []
    let resto = jan
    for (const xc of cortes) {
      pedacos.push(cortar(resto, 1, 0, -(xc + 0.04))) // x ≥ xc + 4 cm
      resto = cortar(resto, -1, 0, xc - 0.04) // x ≤ xc − 4 cm
    }
    pedacos.push(resto)
    for (const pol of pedacos) if (pol.length >= 3 && Math.abs(area(pol)) > 0.01)
      for (const s of [1, -1] as const) out.push(plano(pol, s * (Wcab / 2 + 0.006), s))
  }
  return out
}

/**
 * Onde a horizontal `y` encontra o contorno do perfil, na frente (`lado` +1, o x mais à
 * frente) ou atrás (−1): o ponto (m, sem o `desloca`) e a normal de fora ali.
 */
export function naBorda(perfil: Perfil, L: number, lado: 1 | -1, y: number): { x: number; nx: number; ny: number } | null {
  const P = perfil.map(([x, yy]) => [x * L, yy] as P2)
  const sentido = area(P) > 0 ? 1 : -1
  let melhor: { x: number; nx: number; ny: number } | null = null
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length]
    if (a[1] === b[1] || y < Math.min(a[1], b[1]) || y > Math.max(a[1], b[1])) continue
    const x = a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0])
    if (melhor && (lado > 0 ? x <= melhor.x : x >= melhor.x)) continue
    const dx = b[0] - a[0], dy = b[1] - a[1], c = Math.hypot(dx, dy)
    melhor = { x, nx: (sentido * dy) / c, ny: (-sentido * dx) / c }
  }
  return melhor
}

/** O que a feição põe em cada material. `lanternas` acendem na freada (vão no fim da luz). */
export interface Feicao {
  tinta: BufferGeometry[]
  detalhe: BufferGeometry[]
  fosco: BufferGeometry[]
  farois: BufferGeometry[]
  lanternas: BufferGeometry[]
  /** Bocas dos escapamentos (z, m), para as chamas. */
  escapes: number[]
}

/**
 * O farol deitado no ombro do para-lama (KITSUNE, estilo 350Z; dono, 14/12: "a frente tá
 * estranha"): uma gota que sai do bico e sobe para trás seguindo a lataria por seções, larga
 * na frente e estreita atrás. `folga`: m acima da lataria; `abre`: quanto a peça cresce para os
 * lados e para trás (a moldura escura por baixo do farol).
 */
function farolDeitado(forma: FormaCarro, L: number, desloca: number, Wc: number, arcos: readonly Arco[], alarga: number, cor: number, folga: number, abre: number): BufferGeometry[] {
  const s = forma.secoes!, xa = desloca + L / 2, comp = 0.5 + abre * 2, N = 8, M = 3
  const out: BufferGeometry[] = []
  for (const lado of [1, -1] as const) {
    const grade: number[][][] = []
    for (let i = 0; i <= N; i++) {
      const t = i / N, x = xa - comp * t
      // só no alto do para-lama: descendo pelo lado ele escorria (dono, 14/12: "parece que tá derretendo")
      const u0 = 0.62 + 0.16 * t - abre, u1 = Math.min(0.95, 0.92 - 0.06 * t + abre / 2)
      const linha: number[][] = []
      for (let j = 0; j <= M; j++) {
        const u = u0 + ((u1 - u0) * j) / M, p = pontoNoOmbro(forma, s, L, desloca, Wc, arcos, alarga, x, u)
        if (p) linha.push([x, p.y + folga, lado * (p.z + folga * u)])
      }
      if (linha.length === M + 1) grade.push(linha)
    }
    const pos: number[] = []
    for (let i = 0; i + 1 < grade.length; i++) for (let j = 0; j < M; j++) {
      const a = grade[i][j], b = grade[i][j + 1], c = grade[i + 1][j], d = grade[i + 1][j + 1]
      // virado para cima dos dois lados (do lado esquerdo o espelho inverte a ordem)
      pos.push(...(lado > 0 ? [...a, ...c, ...b, ...b, ...c, ...d] : [...a, ...b, ...c, ...b, ...d, ...c]))
    }
    const g = new BufferGeometry()
    g.setAttribute("position", new Float32BufferAttribute(pos, 3))
    g.setAttribute("uv", new Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2))
    g.computeVertexNormals()
    pintarVertices(g, cor)
    out.push(g)
  }
  return out
}

/**
 * Faróis, boca, lanternas, escapamentos e o que cada inspiração tem de seu (tomadas de lado,
 * barbatana, respiro no capô). Coordenadas do chassi, antes do afinamento.
 * `cores`: farol, lanterna, plástico e escapamento (CORES, visual.ts). `capoLiso`: o respiro
 * próprio do capô só entra se o jogador não escolheu outro capô.
 */
export function feicao(
  forma: FormaCarro, L: number, desloca: number, Wc: number,
  cores: { farol: number; lanterna: number; plastico: number; escape: number; aro: number }, capoLiso: boolean,
  /** Os arcos das rodas e o widebody, para as peças que seguem a lataria por seções. */
  rodas: { arcos: readonly Arco[]; alarga: number } | null = null,
): Feicao {
  const e = forma.estilo, CH = forma.chanfro, hw = Wc / 2 - CH // meia largura útil de frente e de trás
  const f: Feicao = { tinta: [], detalhe: [], fosco: [], farois: [], lanternas: [], escapes: [] }
  const caixa = (d: number, h: number, w: number) => new BoxGeometry(d, h, w)
  const roda = (r: number, d: number, n = 14) => { const c = new CylinderGeometry(r, r, d, n); c.rotateZ(Math.PI / 2); return c }
  /** Uma peça com a face (+x da geometria) colada no contorno, na frente ou atrás, saindo `sai` m. */
  const naFace = (lado: 1 | -1, geo: BufferGeometry, d: number, y: number, z: number, sai: number, cor: number): BufferGeometry | null => {
    const b = naBorda(forma.perfilCorpo, L, lado, y)
    if (!b) return null
    const o = CH - d / 2 + sai
    return peca(geo, [desloca + b.x + b.nx * o, y + b.ny * o, z], { rz: Math.atan2(b.ny, b.nx), cor })
  }
  const par = (lado: 1 | -1, lista: BufferGeometry[], geo: BufferGeometry, d: number, y: number, z: number, sai: number, cor: number) => {
    for (const s of [-1, 1]) { const p = naFace(lado, geo, d, y, s * z, sai, cor); if (p) lista.push(p) }
  }
  const um = (lado: 1 | -1, lista: BufferGeometry[], geo: BufferGeometry, d: number, y: number, z: number, sai: number, cor: number) => {
    const p = naFace(lado, geo, d, y, z, sai, cor); if (p) lista.push(p)
  }
  const F = forma.farol.y, T = forma.lanterna.y, preto = cores.plastico, luz = cores.farol, verm = cores.lanterna

  // ---- frente: faróis e boca
  switch (e.farol) {
    case "retangular": // RAIJIN: faróis retos e largos, a grade fina entre eles
      par(1, f.farois, caixa(0.05, 0.11, 0.36), 0.05, F, hw - 0.2, 0.012, luz)
      um(1, f.fosco, caixa(0.05, 0.08, 2 * (hw - 0.4)), 0.05, F, 0, 0.008, preto)
      break
    case "fino": // HAYATE: faróis finos e esticados, puxados para os lados
      par(1, f.farois, caixa(0.05, 0.06, 0.42), 0.05, F, hw - 0.23, 0.012, luz)
      break
    case "vertical": // KITSUNE: com a lataria por seções, o farol deitado no para-lama (350Z)
      if (forma.secoes && rodas) {
        f.fosco.push(...farolDeitado(forma, L, desloca, Wc, rodas.arcos, rodas.alarga, preto, 0.008, 0.025))
        f.farois.push(...farolDeitado(forma, L, desloca, Wc, rodas.arcos, rodas.alarga, luz, 0.014, 0))
        break
      }
      // sem seções: faróis altos, na quina, subindo pelo capô
      par(1, f.farois, caixa(0.05, 0.12, 0.24), 0.05, F + 0.06, hw - 0.14, 0.012, luz)
      par(1, f.farois, caixa(0.05, 0.08, 0.14), 0.05, F - 0.04, hw - 0.08, 0.012, luz)
      break
    case "redondo": // CARCARÁ: os dois olhos redondos sobre os para-lamas
      par(1, f.fosco, roda(0.13, 0.05, 16), 0.05, F + 0.04, hw - 0.16, 0.004, preto)
      par(1, f.farois, roda(0.11, 0.05, 16), 0.05, F + 0.04, hw - 0.16, 0.014, luz)
      break
    case "triplo": { // TAIFU: caixa escura com três faróis redondos de cada lado
      par(1, f.fosco, caixa(0.05, 0.13, 0.46), 0.05, F, hw - 0.24, 0.006, preto)
      for (const dz of [-0.14, 0, 0.14]) par(1, f.farois, roda(0.045, 0.05, 10), 0.05, F, hw - 0.24 + dz, 0.014, luz)
      break
    }
    case "angular": // ONI: faróis grandes e anguloso, a grade estreita no meio
      par(1, f.farois, caixa(0.05, 0.13, 0.36), 0.05, F, hw - 0.19, 0.012, luz)
      par(1, f.fosco, caixa(0.05, 0.05, 0.36), 0.05, F - 0.09, hw - 0.19, 0.008, preto)
      um(1, f.fosco, caixa(0.05, 0.1, 2 * (hw - 0.42)), 0.05, F - 0.01, 0, 0.008, preto)
      break
    case "chapado": // TORMENTA: faróis baixos e chatos sob a tampa, retangulares
      par(1, f.farois, caixa(0.05, 0.05, 0.44), 0.05, F, hw - 0.26, 0.012, luz)
      par(1, f.farois, caixa(0.05, 0.04, 0.14), 0.05, F - 0.06, hw - 0.1, 0.012, luz)
      break
    case "led": // ZÊNITE: um risco de LED em cada canto
      par(1, f.farois, caixa(0.05, 0.035, 0.32), 0.05, F, hw - 0.18, 0.012, luz)
      par(1, f.farois, caixa(0.05, 0.1, 0.03), 0.05, F - 0.05, hw - 0.03, 0.012, luz)
      break
  }
  const yb = 0.38 // altura da boca do para-choque
  switch (e.boca) {
    case "fenda": um(1, f.fosco, caixa(0.05, 0.08, 2 * hw - 0.3), 0.05, yb, 0, 0.008, preto); break
    case "oval": um(1, f.fosco, caixa(0.05, 0.14, 0.7), 0.05, yb, 0, 0.008, preto); break
    case "larga": um(1, f.fosco, caixa(0.05, 0.16, 2 * hw - 0.4), 0.05, yb + 0.02, 0, 0.008, preto); break
    case "central": // KITSUNE (350Z): a entrada grande no meio do para-choque e a lâmina fina embaixo
      um(1, f.fosco, caixa(0.05, 0.2, 0.78), 0.05, yb + 0.07, 0, 0.008, preto)
      um(1, f.fosco, caixa(0.05, 0.04, 2 * hw - 0.3), 0.05, yb - 0.08, 0, 0.006, preto)
      break
    case "tres": // a do meio maior, as duas dos lados menores
      um(1, f.fosco, caixa(0.05, 0.1, 0.4), 0.05, yb, 0, 0.008, preto)
      par(1, f.fosco, caixa(0.05, 0.1, 0.24), 0.05, yb, hw - 0.18, 0.008, preto)
      break
    case "bocao": // a boca enorme do sedã de rali, com os faróis de milha
      um(1, f.fosco, caixa(0.05, 0.2, 2 * hw - 0.14), 0.05, yb + 0.03, 0, 0.008, preto)
      par(1, f.farois, roda(0.045, 0.05, 10), 0.05, yb + 0.03, hw - 0.12, 0.02, luz)
      break
    case "splitter": // protótipo: lâmina larga embaixo e as duas tomadas altas
      f.fosco.push(peca(caixa(0.3, 0.03, Wc + 0.04), [desloca + L / 2 + CH - 0.05, 0.22, 0], { cor: preto }))
      par(1, f.fosco, caixa(0.05, 0.14, 0.22), 0.05, 0.34, hw - 0.3, 0.008, preto)
      break
  }

  // ---- traseira: lanternas (vermelho escuro; acendem na freada), moldura e escapamentos
  switch (e.lanterna) {
    case "redondas": // RAIJIN: as quatro redondas
      um(-1, f.fosco, caixa(0.05, 0.22, 2 * hw - 0.04), 0.05, T, 0, 0.004, preto)
      for (const dz of [0.12, 0.34]) par(-1, f.lanternas, roda(0.08, 0.05, 14), 0.05, T, hw - dz, 0.014, verm)
      break
    case "barra": // HAYATE: uma faixa de lado a lado, mais alta nas pontas, numa moldura preta
      um(-1, f.fosco, caixa(0.05, 0.15, 2 * hw), 0.05, T, 0, 0.004, preto)
      um(-1, f.lanternas, caixa(0.05, 0.06, 2 * hw - 0.02), 0.05, T, 0, 0.012, verm)
      par(-1, f.lanternas, caixa(0.05, 0.11, 0.3), 0.05, T, hw - 0.16, 0.014, verm)
      break
    case "bumerangue": // KITSUNE (estilo 350Z): o bumerangue grande, a perna em pé descendo pela
      // quina e o braço deitado entrando na tampa, numa moldura fumê; no meio, a faixa escura da placa
      par(-1, f.fosco, caixa(0.05, 0.38, 0.17), 0.05, T - 0.07, hw - 0.09, 0.004, preto)
      par(-1, f.fosco, caixa(0.05, 0.12, 0.4), 0.05, T + 0.06, hw - 0.24, 0.004, preto)
      par(-1, f.lanternas, caixa(0.05, 0.32, 0.1), 0.05, T - 0.07, hw - 0.08, 0.014, verm)
      par(-1, f.lanternas, caixa(0.05, 0.07, 0.32), 0.05, T + 0.06, hw - 0.24, 0.014, verm)
      um(-1, f.fosco, caixa(0.05, 0.17, 0.52), 0.05, T - 0.19, 0, 0.004, preto)
      break
    case "duplas": // TAIFU: duas redondas grandes de cada lado, numa caixa escura
      par(-1, f.fosco, caixa(0.05, 0.26, 0.6), 0.05, T, hw - 0.3, 0.004, preto)
      par(-1, f.lanternas, roda(0.1, 0.05, 16), 0.05, T, hw - 0.14, 0.014, verm)
      par(-1, f.lanternas, roda(0.08, 0.05, 14), 0.05, T, hw - 0.42, 0.014, verm)
      break
    case "blocos": // ONI: blocos altos nos cantos, ligados pela faixa escura do porta-malas
      um(-1, f.fosco, caixa(0.05, 0.08, 2 * (hw - 0.36)), 0.05, T, 0, 0.004, preto)
      par(-1, f.lanternas, caixa(0.05, 0.16, 0.36), 0.05, T, hw - 0.19, 0.014, verm)
      break
    case "fina": // CARCARÁ: o risco fino de lado a lado e as lanternas estreitas, numa faixa escura
      um(-1, f.fosco, caixa(0.05, 0.14, 2 * hw), 0.05, T, 0, 0.004, preto)
      um(-1, f.lanternas, caixa(0.05, 0.03, 2 * hw - 0.02), 0.05, T + 0.03, 0, 0.012, verm)
      par(-1, f.lanternas, caixa(0.05, 0.07, 0.4), 0.05, T - 0.02, hw - 0.21, 0.014, verm)
      break
    case "grelha": // TORMENTA: grade preta de lado a lado, com as lanternas retangulares nela
      um(-1, f.fosco, caixa(0.05, 0.26, 2 * hw), 0.05, T - 0.02, 0, 0.004, preto)
      for (const dz of [0.15, 0.45]) par(-1, f.lanternas, caixa(0.05, 0.1, 0.26), 0.05, T, hw - dz, 0.014, verm)
      break
    case "coluna": // FAÍSCA: as lanternas em pé, subindo pelas quinas da tampa do hatch
      par(-1, f.lanternas, caixa(0.05, 0.34, 0.1), 0.05, T + 0.08, hw - 0.06, 0.014, verm)
      par(-1, f.fosco, caixa(0.05, 0.05, 0.12), 0.05, T - 0.12, hw - 0.06, 0.004, preto)
      break
    case "tampa": // VAQUEIRO: em pé nas pontas da tampa da caçamba, que sai para trás do assoalho
      for (const s of [-1, 1]) f.lanternas.push(peca(caixa(0.05, 0.22, 0.13), [desloca - L / 2 - CH + 0.015, T, s * (hw - 0.09)], { cor: verm }))
      break
    case "angulo": // TROPEIRO: as lanternas em L, deitadas na tampa e dobrando a quina para baixo
      par(-1, f.lanternas, caixa(0.05, 0.08, 0.34), 0.05, T, hw - 0.2, 0.014, verm)
      par(-1, f.lanternas, caixa(0.05, 0.2, 0.08), 0.05, T - 0.06, hw - 0.05, 0.014, verm)
      um(-1, f.fosco, caixa(0.05, 0.08, 2 * (hw - 0.37)), 0.05, T, 0, 0.004, preto)
      break
    case "fendas": // SUÇUARANA: três riscos finos de cada lado, numa faixa escura
      par(-1, f.fosco, caixa(0.05, 0.16, 0.5), 0.05, T, hw - 0.27, 0.004, preto)
      for (const dy of [-0.05, 0, 0.05]) par(-1, f.lanternas, caixa(0.05, 0.022, 0.44), 0.05, T + dy, hw - 0.27, 0.014, verm)
      break
    case "degrau": // BRASA: as lanternas em degrau, a de cima mais larga, a de baixo recolhida
      par(-1, f.lanternas, caixa(0.05, 0.07, 0.4), 0.05, T + 0.04, hw - 0.21, 0.014, verm)
      par(-1, f.lanternas, caixa(0.05, 0.07, 0.22), 0.05, T - 0.05, hw - 0.13, 0.014, verm)
      par(-1, f.fosco, caixa(0.05, 0.08, 0.16), 0.05, T - 0.05, hw - 0.33, 0.004, preto)
      break
    case "ponte": // CANGACEIRO: duas lanternas baixas e largas, ligadas por um risco no alto
      par(-1, f.lanternas, caixa(0.05, 0.1, 0.3), 0.05, T - 0.04, hw - 0.17, 0.014, verm)
      um(-1, f.lanternas, caixa(0.05, 0.025, 2 * (hw - 0.3)), 0.05, T + 0.06, 0, 0.012, verm)
      break
    case "chuva": // ESTRELA: a luz de chuva no meio e um risco curto em pé nas pontas
      um(-1, f.lanternas, caixa(0.05, 0.12, 0.08), 0.05, T, 0, 0.014, verm)
      par(-1, f.lanternas, caixa(0.05, 0.12, 0.05), 0.05, T + 0.02, hw - 0.03, 0.014, verm)
      par(-1, f.lanternas, caixa(0.05, 0.03, 0.2), 0.05, T + 0.07, hw - 0.12, 0.014, verm)
      break
    case "led": // ZÊNITE: um risco de lado a lado e as pontas em pé
      um(-1, f.lanternas, caixa(0.05, 0.03, 2 * hw), 0.05, T, 0, 0.012, verm)
      par(-1, f.lanternas, caixa(0.05, 0.16, 0.035), 0.05, T - 0.05, hw - 0.02, 0.014, verm)
      break
  }
  const zs = ({
    dois: [-0.36, 0.36].map((z) => z * Wc * 0.55),
    um: [Wc * 0.3],
    duplo: [Wc * 0.26, Wc * 0.36],
    centro: [-0.09, 0.09],
    tres: [-0.13, 0, 0.13],
  } as const)[e.escape]
  const rEsc = e.escape === "um" ? 0.075 : 0.06
  for (const z of zs) { f.escapes.push(z); f.fosco.push(peca(roda(rEsc, 0.2, 10), [desloca - L / 2 - CH - 0.02, forma.escape.y, z], { cor: cores.escape })) }

  // ---- o que só um tem
  if (e.extra === "tomadas") {
    // TORMENTA: as aletas na cor do carro sobre a tomada preta, atrás da porta
    for (const s of [-1, 1]) {
      const x0 = desloca - 0.08 * L, comp = 0.26 * L, z = s * (Wc / 2 + 0.006)
      f.fosco.push(peca(caixa(comp, 0.26, 0.02), [x0 - comp / 2, 0.56, z], { cor: preto }))
      for (let k = 0; k < 5; k++) f.tinta.push(peca(caixa(comp + 0.04, 0.025, 0.04), [x0 - comp / 2, 0.45 + k * 0.055, z + s * 0.012]))
    }
  } else if (e.extra === "barbatana") {
    // ZÊNITE: a barbatana sobre a tampa do motor, da cabine até a asa
    const cab = forma.perfilCabine, topo = Math.max(...cab.map((p) => p[1]))
    const xc = desloca + Math.min(...cab.filter((p) => p[1] >= topo - 0.08).map((p) => p[0])) * L, xa = desloca - L / 2 + 0.25
    const y0 = alturaCorpo(forma, -0.3) - 0.04, yA = (forma.asa?.y ?? topo) - 0.04
    const pol: P2[] = [[xc, topo + forma.chanfroCabine - 0.02], [xa, yA], [xa, y0], [xc - 0.3, y0]]
    for (const s of [1, -1] as const) f.tinta.push(plano(pol, s * 0.012, s))
  } else if (e.extra === "cacamba") {
    // VAQUEIRO: as laterais, a testa e a tampa da caçamba (com a borda preta), o santo-antônio e o
    // tambor de combustível; embaixo, a barra com as duas rodinhas que seguram a empinada
    const x0 = desloca - 0.15 * L, x1 = desloca - L / 2 - CH + 0.03, meio = (x0 + x1) / 2, comp = x0 - x1
    const piso = 0.62 + CH, alto = 0.9 + CH - piso, y = piso + alto / 2, z = Wc / 2 - 0.03
    for (const s of [-1, 1]) {
      f.tinta.push(peca(caixa(comp, alto, 0.06), [meio, y, s * z]))
      f.fosco.push(peca(caixa(comp, 0.025, 0.075), [meio, piso + alto + 0.01, s * z], { cor: preto }))
    }
    f.tinta.push(peca(caixa(0.05, alto, Wc - 0.06), [x1 + 0.03, y, 0]))
    f.fosco.push(peca(caixa(comp - 0.05, 0.012, Wc - 0.12), [meio, piso + 0.008, 0], { cor: preto }))
    const tubo = 0.06, xs = x0 - 0.1
    for (const s of [-1, 1]) {
      f.fosco.push(peca(caixa(tubo, 0.82, tubo), [xs, piso + 0.41, s * (z - 0.14)], { cor: cores.aro }))
      f.fosco.push(peca(caixa(tubo, 1.02, tubo), [xs - 0.3, piso + 0.38, s * (z - 0.14)], { rz: -0.72, cor: cores.aro }))
    }
    f.fosco.push(peca(caixa(tubo, tubo, 2 * z - 0.22), [xs, piso + 0.82, 0], { cor: cores.aro }))
    const tambor = new CylinderGeometry(0.17, 0.17, Wc * 0.5, 14); tambor.rotateX(Math.PI / 2)
    f.fosco.push(peca(tambor, [x1 + 0.34, piso + 0.2, 0], { cor: cores.aro }))
    for (const s of [-1, 1]) {
      f.fosco.push(peca(caixa(0.75, 0.045, 0.045), [x1 - 0.22, 0.27, s * 0.2], { rz: 0.16, cor: preto }))
      f.fosco.push(peca(roda(0.09, 0.05, 12), [x1 - 0.6, 0.13, s * 0.2], { cor: preto }))
    }
  } else if (e.extra === "respiro" && capoLiso) {
    // ONI: o respiro grande no capô
    const xn = 0.32, y = alturaCorpo(forma, xn) + 0.004
    f.fosco.push(peca(caixa(0.36, 0.03, 0.56), [desloca + xn * L, y, 0], { rz: -0.1, cor: preto }))
  }
  return f
}
