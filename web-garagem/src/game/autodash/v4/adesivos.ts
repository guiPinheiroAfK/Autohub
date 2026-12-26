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
import { ADESIVOS, type Equipe, type FormaCarro, PAINEIS, type Perfil, type VisualCarro, corpoDoCarro, equipeDe } from "./visual"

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
  X: (x: number) => number, Y: (y: number) => number, forma: FormaCarro, L: number, painel = 0,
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
  if (numero > 0) pintarNumero(ctx, numero, cor, X(-0.06 * L), Y(meio[0] + (meio[1] - meio[0]) * 0.5), px, PAINEIS[painel] ?? PAINEIS[0], Math.sign(X(1) - X(0)))
}

/**
 * O número na porta, no jeito do painel (PAINEIS, estudo 14): o círculo branco de sempre; o
 * retângulo na cor da categoria da endurance com o número branco; a placa de porta do rali (o
 * nome do evento e o número); ou o número grande do stock, na cor do detalhe com contorno.
 * `cx`, `cy`: o meio da porta (px); `px`: pixels por metro; `frente`: +1 se a frente fica à direita.
 */
export function pintarNumero(ctx: CanvasRenderingContext2D, numero: number, cor: number, cx: number, cy: number, px: number, painel: (typeof PAINEIS)[number], frente = 1) {
  const txt = String(numero)
  ctx.textAlign = "center"; ctx.textBaseline = "middle"
  if (painel.id === "circulo") {
    const r = 0.19 * px
    ctx.fillStyle = "#f4f4f4"; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill()
    ctx.lineWidth = 0.025 * px; ctx.strokeStyle = "#111"; ctx.stroke()
    ctx.fillStyle = "#111"; ctx.font = `bold ${Math.round(r * (numero > 9 ? 1.15 : 1.35))}px system-ui, sans-serif`
    ctx.fillText(txt, cx, cy + r * 0.06)
  } else if (painel.id === "rali") {
    // a placa de porta: branca, com a faixa do evento em cima e o número grande embaixo
    const w = 0.62 * px, h = 0.3 * px, x0 = cx - w / 2, y0 = cy - h / 2
    ctx.fillStyle = "#f4f4f4"; ctx.fillRect(x0, y0, w, h)
    ctx.fillStyle = "#d11a2a"; ctx.fillRect(x0, y0, w, h * 0.3)
    ctx.fillStyle = "#fff"; ctx.font = `bold ${Math.round(h * 0.2)}px system-ui, sans-serif`; ctx.fillText("RALI AUTOHUB", cx, y0 + h * 0.16)
    ctx.fillStyle = "#111"; ctx.font = `bold ${Math.round(h * 0.6)}px system-ui, sans-serif`; ctx.fillText(txt, cx, y0 + h * 0.66)
    ctx.lineWidth = 0.012 * px; ctx.strokeStyle = "#111"; ctx.strokeRect(x0, y0, w, h)
  } else if (painel.id === "stock") {
    // o número grande, inclinado para a frente, na cor do detalhe com contorno preto e branco
    const alto = 0.46 * px
    ctx.save(); ctx.translate(cx, cy); ctx.transform(1, 0, -0.18 * frente, 1, 0, 0)
    ctx.font = `italic 900 ${Math.round(alto)}px system-ui, sans-serif`
    ctx.lineJoin = "round"
    ctx.lineWidth = 0.07 * px; ctx.strokeStyle = "#f4f4f4"; ctx.strokeText(txt, 0, 0)
    ctx.lineWidth = 0.035 * px; ctx.strokeStyle = "#111"; ctx.strokeText(txt, 0, 0)
    ctx.fillStyle = css(cor); ctx.fillText(txt, 0, 0)
    ctx.restore()
  } else {
    // endurance: o retângulo na cor da categoria e o número branco
    const w = (numero > 9 ? 0.5 : 0.4) * px, h = 0.34 * px
    ctx.fillStyle = css(painel.fundo); ctx.fillRect(cx - w / 2, cy - h / 2, w, h)
    ctx.lineWidth = 0.015 * px; ctx.strokeStyle = "#f4f4f4"; ctx.strokeRect(cx - w / 2 + 0.02 * px, cy - h / 2 + 0.02 * px, w - 0.04 * px, h - 0.04 * px)
    ctx.fillStyle = css(painel.numero); ctx.font = `bold ${Math.round(h * 0.72)}px system-ui, sans-serif`
    ctx.fillText(txt, cx, cy + h * 0.04)
  }
}

/**
 * Pintura de equipe numa lateral (lote 4): o desenho na cor do detalhe, um filete na cor de
 * acento na cintura, o nome da equipe na frente e os dois patrocínios atrás, em placas
 * brancas. Mesmo sistema de `pintarLado` (X e Y em metros do perfil, frente em x > 0).
 */
function pintarEquipe(
  ctx: CanvasRenderingContext2D, eq: Equipe,
  X: (x: number) => number, Y: (y: number) => number, forma: FormaCarro, L: number,
) {
  const meio = cortesY(forma.perfilCorpo, 0) ?? [0.3, 0.8]
  const baixo = meio[0], alto = meio[1], cintura = baixo + (alto - baixo) * 0.55
  const frente = L / 2, tras = -L / 2
  const px = Math.abs(X(1) - X(0))
  const poligono = (pts: readonly (readonly [number, number])[]) => {
    ctx.beginPath(); pts.forEach(([x, y], k) => (k ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))); ctx.closePath(); ctx.fill()
  }
  ctx.fillStyle = css(eq.detalhe)
  if (eq.desenho === "flecha") {
    // larga atrás, afinando até a ponta perto do bico, na altura da cintura
    poligono([[tras, baixo - 0.05], [tras, cintura + 0.12], [frente - L * 0.12, cintura + 0.01], [frente - L * 0.12, cintura - 0.03], [tras + L * 0.35, baixo + 0.02], [tras + L * 0.2, baixo - 0.05]])
  } else if (eq.desenho === "onda") {
    // a parte de baixo pintada até uma onda que sobe para trás
    ctx.beginPath(); ctx.moveTo(X(frente), Y(baixo - 0.1))
    for (let k = 0; k <= 32; k++) {
      const x = frente - (L * k) / 32
      ctx.lineTo(X(x), Y(cintura - 0.08 + 0.07 * Math.sin((k / 32) * Math.PI * 2.5) + 0.1 * (k / 32)))
    }
    ctx.lineTo(X(tras), Y(baixo - 0.1)); ctx.closePath(); ctx.fill()
  } else if (eq.desenho === "diagonal") {
    // a traseira inteira na cor do detalhe, cortada em diagonal
    poligono([[tras, baixo - 0.1], [tras, alto + 0.2], [frente - L * 0.48, alto + 0.2], [frente - L * 0.66, baixo - 0.1]])
  } else {
    // bico: a frente pintada, com o corte inclinado para trás
    poligono([[frente, baixo - 0.1], [frente, alto + 0.2], [frente - L * 0.2, alto + 0.2], [frente - L * 0.34, baixo - 0.1]])
  }
  // filete de acento na cintura, de ponta a ponta
  ctx.fillStyle = css(eq.acento)
  ctx.fillRect(Math.min(X(frente), X(tras)), Y(cintura + 0.07), Math.abs(X(frente) - X(tras)), 0.035 * px)

  ctx.textAlign = "center"; ctx.textBaseline = "middle"
  // o que fica atrás de cada texto: o bico pinta a frente; os outros desenhos, a traseira e a saia
  const claro = (c: number) => 0.299 * ((c >> 16) & 255) + 0.587 * ((c >> 8) & 255) + 0.114 * (c & 255) > 150
  const fundoNome = eq.desenho === "bico" ? eq.detalhe : eq.corpo
  const fundoPlaca = eq.desenho === "bico" ? eq.corpo : eq.detalhe
  // nome da equipe na porta da frente, abaixo da cintura
  ctx.font = `900 ${Math.round(0.11 * px)}px system-ui, sans-serif`
  // entre a roda da frente e o número da porta (os arcos das rodas cortam o resto), com
  // contorno: a onda e a flecha passam por baixo de parte das letras
  const xn = X(L * 0.13), yn = Y(cintura - 0.05), wn = 0.26 * L * px
  ctx.lineWidth = 0.018 * px; ctx.lineJoin = "round"
  ctx.strokeStyle = claro(fundoNome) ? "#f4f4f4" : "#151515"; ctx.strokeText(eq.nome.toUpperCase(), xn, yn, wn)
  ctx.fillStyle = claro(fundoNome) ? "#151515" : "#f4f4f4"; ctx.fillText(eq.nome.toUpperCase(), xn, yn, wn)
  // patrocínios em placas, entre o número e a roda de trás, no contraste do que está por baixo
  ctx.font = `900 ${Math.round(0.075 * px)}px system-ui, sans-serif`
  const placa = claro(fundoPlaca) ? "#151515" : "#f4f4f4", letra = claro(fundoPlaca) ? "#f4f4f4" : "#151515"
  eq.patrocinios.forEach((nome, k) => {
    const cx = X(-L * 0.2), cy = Y(cintura + 0.01 - k * 0.14), w = 0.17 * L * px, h = 0.11 * px
    ctx.fillStyle = placa; ctx.fillRect(cx - w / 2, cy - h / 2, w, h)
    ctx.fillStyle = letra; ctx.fillText(nome, cx, cy + h * 0.06, w * 0.9)
  })
}

/**
 * O patrocinador da carreira (carreira-patrocinio.ts, estudo 19): uma placa com o nome dele entre
 * o número da porta e a roda de trás, nas cores do contrato. Só no carro do jogador na carreira.
 */
function pintarPatrocinador(
  ctx: CanvasRenderingContext2D, p: { texto: string; cor: number; fundo: number },
  X: (x: number) => number, Y: (y: number) => number, forma: FormaCarro, L: number,
) {
  const meio = cortesY(forma.perfilCorpo, 0) ?? [0.3, 0.8]
  const cintura = meio[0] + (meio[1] - meio[0]) * 0.55, px = Math.abs(X(1) - X(0))
  const cx = X(-L * 0.24), cy = Y(cintura - 0.1), w = 0.2 * L * px, h = 0.12 * px
  ctx.fillStyle = css(p.fundo); ctx.fillRect(cx - w / 2, cy - h / 2, w, h)
  ctx.font = `900 ${Math.round(0.08 * px)}px system-ui, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"
  ctx.fillStyle = css(p.cor); ctx.fillText(p.texto.toUpperCase(), cx, cy + h * 0.06, w * 0.92)
}

/**
 * O adesivo colado numa malha pronta (malha.ts): as faces da lataria viradas para o lado,
 * 4 mm para fora pela normal, com o uv do mesmo jeito da placa plana (x da pele já sem o
 * `desloca`). Assim ele acompanha a curva da porta em vez de ficar numa placa reta.
 */
function decalque(pele: BufferGeometry, L: number, yMax: number): BufferGeometry {
  const p = pele.getAttribute("position"), nr = pele.getAttribute("normal")
  const pos: number[] = [], uv: number[] = []
  for (let t = 0; t < p.count; t += 3) {
    // só o lado de verdade (abaixo das janelas, acima da saia): o resto é triângulo à toa
    let nz = 0, cy = 0
    for (let j = 0; j < 3; j++) { nz += nr.getZ(t + j) / 3; cy += p.getY(t + j) / 3 }
    if (Math.abs(nz) < 0.7 || cy < 0.2 || cy > 0.95) continue
    const s = Math.sign(nz)
    for (let j = 0; j < 3; j++) {
      const k = t + j, x = p.getX(k), y = p.getY(k)
      pos.push(x + nr.getX(k) * 0.004, y + nr.getY(k) * 0.004, p.getZ(k) + nr.getZ(k) * 0.004)
      uv.push(0.5 + (s * x) / L, (s > 0 ? 0.5 : 0) + (y / yMax) * 0.5)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new Float32BufferAttribute(pos, 3))
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2))
  g.computeVertexNormals()
  return g
}

/**
 * A placa do adesivo nas duas laterais, ou null se não houver adesivo de lado nem número.
 * `px`: largura do canvas (o jogador 512, os rivais 256). x da malha: centro do perfil (o
 * `montarCarro` põe o `desloca`).
 */
export function adesivoLateral(forma: FormaCarro, def: CarroDef, v: VisualCarro, cor: number, px = 512, pele: BufferGeometry | null = null): Mesh | null {
  const eq = equipeDe(v), id = eq ? "equipe" : (ADESIVOS[v.adesivo]?.id ?? "nenhum")
  if ((id === "nenhum" || id === "faixas" || id === "capo") && !(v.numero > 0) && !v.patrocinador) return null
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
    if (eq) pintarEquipe(ctx, eq, X, Y, forma, L)
    pintarLado(ctx, eq ? "nenhum" : id, v.numero, cor, X, Y, forma, L, v.painel)
    if (v.patrocinador) pintarPatrocinador(ctx, v.patrocinador, X, Y, forma, L)
    ctx.restore()
  }
  const contorno = new Shape()
  forma.perfilCorpo.forEach(([x, y], i) => (i ? contorno.lineTo(x * L, y) : contorno.moveTo(x * L, y)))
  contorno.closePath()
  const base = new ShapeGeometry(contorno).toNonIndexed()
  const lados = pele ? [decalque(pele, L, yMax)] : [1, -1].map((s) => {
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
