// AutoDash V4 — adesivos (06/12, pedido do dono: "puramente estético").
//
// Dois jeitos de pôr um desenho no carro, sem mexer na física (decisão C2):
// - faixas de corrida: duas fitas finas que seguem o teto do carro de ponta a ponta
//   (geometria, na cor do detalhe; juntam com o resto do detalhe, sem chamada a mais);
// - o resto (faixa lateral, dois tons, chamas, raio, xadrez e o número da porta): pintado num
//   canvas e colado nas duas laterais. A placa tem o contorno exato do perfil da carroceria,
//   então o desenho nunca sai da lataria. Uma textura e uma malha por carro (1 chamada).
//   Metade de cima do canvas vai no lado direito (+z), a de baixo no esquerdo; cada metade é
//   pintada com a frente do carro do lado certo, para o número ler direito dos dois lados.
import { BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, Mesh, MeshPhongMaterial, Shape, ShapeGeometry } from "three"
import type { CarroDef } from "./carro"
import { ADESIVOS, type FormaCarro, type Perfil, type VisualCarro, corpoDoCarro } from "./visual"

/** Onde a vertical `xn` (fração do comprimento) corta o perfil: [mais baixo, mais alto] (m), ou null. */
export function cortesY(perfil: Perfil, xn: number): [number, number] | null {
  let lo = Infinity, hi = -Infinity
  for (let i = 0; i < perfil.length; i++) {
    const [x0, y0] = perfil[i], [x1, y1] = perfil[(i + 1) % perfil.length]
    if ((xn < Math.min(x0, x1)) || (xn > Math.max(x0, x1))) continue
    const y = x1 === x0 ? Math.max(y0, y1) : y0 + ((xn - x0) / (x1 - x0)) * (y1 - y0)
    const y2 = x1 === x0 ? Math.min(y0, y1) : y
    lo = Math.min(lo, y, y2); hi = Math.max(hi, y, y2)
  }
  return lo <= hi ? [lo, hi] : null
}

/** Altura do teto do carro (carroceria ou cabine, já com o chanfro) na fração `xn`, ou null. */
export function topoEm(forma: FormaCarro, xn: number): number | null {
  const c = cortesY(forma.perfilCorpo, xn), b = cortesY(forma.perfilCabine, xn)
  const yc = c ? c[1] + forma.chanfro : -Infinity, yb = b ? b[1] + forma.chanfroCabine : -Infinity
  const y = Math.max(yc, yb)
  return Number.isFinite(y) ? y : null
}

/**
 * Se `xn` cai num vidro da cabine (para-brisa ou vigia): dentro da cabine, fora do teto, e
 * com a cabine acima da carroceria. O teto são os pontos da cabine a até 8 cm do mais alto.
 */
export function noVidro(forma: FormaCarro, xn: number): boolean {
  const cab = forma.perfilCabine
  const xs = cab.map((p) => p[0]), topo = Math.max(...cab.map((p) => p[1]))
  if (xn > Math.max(...xs) || xn < Math.min(...xs)) return false
  const teto = cab.filter((p) => p[1] >= topo - 0.08).map((p) => p[0])
  if (xn <= Math.max(...teto) && xn >= Math.min(...teto)) return false
  const c = cortesY(forma.perfilCorpo, xn), b = cortesY(cab, xn)
  return !!b && (!c || b[1] + forma.chanfroCabine > c[1] + forma.chanfro)
}

/**
 * Uma fita colada no teto, de `xIni` a `xFim` (fração do comprimento; `xIni` na frente) e
 * de `z0` a `z1` (m), `acima` m sobre a lataria. Segue o perfil em 48 passos e pula o vidro
 * (para-brisa, vigia e qualquer trecho mais íngreme que 0,8), como as faixas dos carros de
 * verdade. Coordenadas do chassi (x: frente; já com o `desloca` da carroceria). Virada para
 * cima, sem índice.
 */
export function fita(forma: FormaCarro, L: number, desloca: number, xIni: number, xFim: number, z0: number, z1: number, acima = 0.012): BufferGeometry {
  const amostras: [number, number, number][] = []
  for (let k = 0; k <= 48; k++) {
    const xn = xIni + (k / 48) * (xFim - xIni), y = topoEm(forma, xn)
    if (y !== null) amostras.push([desloca + xn * L, y + acima, xn])
  }
  const pos: number[] = []
  for (let k = 0; k + 1 < amostras.length; k++) {
    const [xa, ya, na] = amostras[k], [xb, yb, nb] = amostras[k + 1]
    if (Math.abs(yb - ya) > 0.8 * Math.abs(xb - xa)) continue
    if (noVidro(forma, na) || noVidro(forma, nb)) continue
    // dois triângulos virados para cima: a ordem dos vértices depende de para onde vão x e z
    const q = [[xa, ya, z0], [xb, yb, z0], [xb, yb, z1], [xa, ya, z0], [xb, yb, z1], [xa, ya, z1]]
    if ((xb - xa) * (z1 - z0) > 0) { [q[1], q[2]] = [q[2], q[1]]; [q[4], q[5]] = [q[5], q[4]] }
    for (const p of q) pos.push(...p)
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new Float32BufferAttribute(pos, 3))
  g.setAttribute("uv", new Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2))
  g.computeVertexNormals()
  return g
}

/** Faixas de corrida: duas fitas de `largura` m, a `vao` m uma da outra, do bico à traseira. */
export function faixasDeCorrida(forma: FormaCarro, L: number, desloca: number, largura = 0.15, vao = 0.08): BufferGeometry[] {
  return [-1, 1].map((s) => fita(forma, L, desloca, 0.49, -0.49, s * vao / 2, s * (vao / 2 + largura)))
}

/** O capô: da ponta do nariz até a base do para-brisa (fração do comprimento). */
export function capoDe(forma: FormaCarro): [number, number] {
  return [0.47, forma.perfilCabine[0][0] + 0.02]
}

/** Altura (m) e inclinação (rad, + sobe para a frente) da lataria em `xn`, para assentar uma peça. */
export function assento(forma: FormaCarro, L: number, xn: number): { y: number; inclina: number } {
  const y = topoEm(forma, xn) ?? 0.8, a = topoEm(forma, xn + 0.03) ?? y, b = topoEm(forma, xn - 0.03) ?? y
  return { y, inclina: Math.atan2(a - b, 0.06 * L) }
}

const css = (n: number) => `#${n.toString(16).padStart(6, "0")}`

/**
 * Pinta o adesivo de um lado. `X(x)` e `Y(y)` levam metros do chassi (x sem o `desloca`) a
 * pixels da metade do canvas; `s` é o sinal da frente na tela (+1: a frente à direita).
 */
function pintarLado(
  ctx: CanvasRenderingContext2D, id: string, numero: number, cor: number,
  X: (x: number) => number, Y: (y: number) => number, forma: FormaCarro, L: number,
) {
  const meio = cortesY(forma.perfilCorpo, 0) ?? [0.3, 0.8]
  const cintura = meio[0] + (meio[1] - meio[0]) * 0.55 // altura da linha de cintura, no meio do carro
  const frente = L / 2, tras = -L / 2
  const px = Math.abs(X(1) - X(0)) // pixels por metro
  ctx.fillStyle = css(cor); ctx.strokeStyle = css(cor)
  if (id === "lateral") {
    ctx.fillRect(Math.min(X(frente), X(tras)), Y(cintura + 0.04), Math.abs(X(frente) - X(tras)), 0.07 * px)
    ctx.fillRect(Math.min(X(frente), X(tras)), Y(cintura - 0.06), Math.abs(X(frente) - X(tras)), 0.025 * px)
  } else if (id === "dois-tons") {
    ctx.fillRect(Math.min(X(frente), X(tras)), Y(cintura - 0.02), Math.abs(X(frente) - X(tras)), Y(0) - Y(cintura - 0.02))
  } else if (id === "chamas") {
    // línguas de fogo saindo do bico para trás, do amarelo ao vermelho
    const g = ctx.createLinearGradient(X(frente), 0, X(frente - L * 0.6), 0)
    g.addColorStop(0, "#ffe14a"); g.addColorStop(0.45, "#ff8a1e"); g.addColorStop(1, "#d8261a")
    ctx.fillStyle = g
    const base = meio[0] + 0.02, alto = meio[1] - 0.04
    ctx.beginPath(); ctx.moveTo(X(frente), Y(base))
    const linguas = 5
    for (let k = 0; k < linguas; k++) {
      const y0 = base + ((alto - base) * k) / linguas, y1 = base + ((alto - base) * (k + 1)) / linguas
      const ponta = frente - L * (0.32 + 0.28 * Math.sin(((k + 0.5) / linguas) * Math.PI))
      ctx.quadraticCurveTo(X(ponta + L * 0.18), Y(y0), X(ponta), Y((y0 + y1) / 2))
      ctx.quadraticCurveTo(X(ponta + L * 0.14), Y(y1), X(frente - L * 0.12), Y(y1))
    }
    ctx.lineTo(X(frente), Y(alto)); ctx.closePath(); ctx.fill()
  } else if (id === "raio") {
    // raio grosso: uma barra no alto, o corte em diagonal e a ponta lá atrás, embaixo
    const a = cintura + 0.15, b = meio[0] + 0.03, m = (a + b) / 2, x0 = frente - L * 0.1, x1 = tras + L * 0.08
    const pts: [number, number][] = [[x0, a], [x0 - L * 0.42, a], [x0 - L * 0.5, m + 0.02], [x1, b], [x0 - L * 0.36, m - 0.07], [x0 - L * 0.3, a - 0.12], [x0 + 0.03, a - 0.12]]
    ctx.beginPath(); pts.forEach(([x, y], k) => (k ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))); ctx.closePath(); ctx.fill()
  } else if (id === "xadrez") {
    // bandeira quadriculada na metade de trás, sumindo para a frente
    const lado = 0.09
    for (let c = 0; c * lado < L * 0.45; c++) for (let r = 0; r < 4; r++) {
      if ((c + r) % 2) continue
      ctx.globalAlpha = Math.max(0, 1 - (c * lado) / (L * 0.45))
      const x = tras + c * lado, y = cintura + 0.08 - r * lado
      ctx.fillRect(Math.min(X(x), X(x + lado)), Y(y), lado * px, lado * px)
    }
    ctx.globalAlpha = 1
  }
  if (numero > 0) {
    // círculo branco na porta (o meio do perfil fica entre as rodas; a porta, um pouco atrás) com o número em preto
    const cx = X(-0.06 * L), cy = Y(meio[0] + (meio[1] - meio[0]) * 0.5), r = 0.19 * px
    ctx.fillStyle = "#f4f4f4"; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill()
    ctx.lineWidth = 0.025 * px; ctx.strokeStyle = "#111"; ctx.stroke()
    ctx.fillStyle = "#111"; ctx.textAlign = "center"; ctx.textBaseline = "middle"
    ctx.font = `bold ${Math.round(r * (numero > 9 ? 1.15 : 1.35))}px system-ui, sans-serif`
    ctx.fillText(String(numero), cx, cy + r * 0.06)
  }
}

/**
 * A placa do adesivo nas duas laterais, ou null se não houver adesivo de lado nem número.
 * `px`: largura do canvas (o jogador 512, os rivais 256). x da malha: centro do perfil (o
 * `montarCarro` põe o `desloca`).
 */
export function adesivoLateral(forma: FormaCarro, def: CarroDef, v: VisualCarro, cor: number, px = 512): Mesh | null {
  const id = ADESIVOS[v.adesivo]?.id ?? "nenhum"
  if ((id === "nenhum" || id === "faixas" || id === "capo") && !(v.numero > 0)) return null
  const L = corpoDoCarro(forma, def).L, Wc = def.largura * forma.larguraCorpo
  const ys = forma.perfilCorpo.map(([, y]) => y), yMax = Math.max(...ys) + 0.02
  const w = px, h = px / 2, meia = h / 2
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h
  const ctx = cv.getContext("2d")
  if (!ctx) return null
  // metade de cima: lado direito (+z), frente à direita; metade de baixo: lado esquerdo, frente à esquerda
  for (const [s, topo] of [[1, 0], [-1, meia]] as const) {
    ctx.save(); ctx.beginPath(); ctx.rect(0, topo, w, meia); ctx.clip()
    const X = (x: number) => (0.5 + (s * x) / L) * w, Y = (y: number) => topo + (1 - y / yMax) * meia
    pintarLado(ctx, id, v.numero, cor, X, Y, forma, L)
    ctx.restore()
  }
  const contorno = new Shape()
  forma.perfilCorpo.forEach(([x, y], i) => (i ? contorno.lineTo(x * L, y) : contorno.moveTo(x * L, y)))
  contorno.closePath()
  const base = new ShapeGeometry(contorno).toNonIndexed()
  const lados = [1, -1].map((s) => {
    const g = base.clone(), p = g.getAttribute("position"), uv = new Float32Array(p.count * 2)
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k)
      p.setZ(k, s * (Wc / 2 + 0.004))
      uv[k * 2] = 0.5 + (s * x) / L
      uv[k * 2 + 1] = (s > 0 ? 0.5 : 0) + (y / yMax) * 0.5
    }
    g.setAttribute("uv", new Float32BufferAttribute(uv, 2))
    g.computeVertexNormals()
    return g
  })
  const geo = new BufferGeometry()
  const n = lados.reduce((a, g) => a + g.getAttribute("position").count, 0)
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2)
  let o = 0
  for (const g of lados) {
    pos.set(g.getAttribute("position").array as Float32Array, o * 3)
    uv.set(g.getAttribute("uv").array as Float32Array, o * 2)
    o += g.getAttribute("position").count
  }
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3))
  geo.setAttribute("uv", new Float32BufferAttribute(uv, 2))
  geo.computeVertexNormals()
  const tex = new CanvasTexture(cv)
  tex.anisotropy = 4
  const m = new Mesh(geo, new MeshPhongMaterial({ map: tex, transparent: true, depthWrite: false, side: DoubleSide, shininess: 50, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }))
  m.userData.adesivo = id
  return m
}
