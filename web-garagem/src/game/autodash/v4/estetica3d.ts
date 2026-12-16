// AutoDash V4 — as peças da estética por disciplina (estudo 14-estetica.md, 16/12): a faixa do
// para-brisa, lameiros, faroletes, tomada no teto, barbatana, ganchos, letras no pneu e o número
// no teto. Tudo achado na própria geometria do carro (vale para o desenhado e para a malha
// pronta) e montado em volta do chassi, em metros. Só desenho (decisão C2).
import { BoxGeometry, BufferGeometry, CanvasTexture, CircleGeometry, CylinderGeometry, Float32BufferAttribute, Mesh, MeshLambertMaterial, PlaneGeometry, RingGeometry, SRGBColorSpace, TorusGeometry } from "three"
import { peca } from "./feicao"

/** Faixa de busca (m) em volta de um x: a altura máxima da lataria ali, perto do meio (|z| < zMax). */
export function alturaNoMeio(gs: readonly BufferGeometry[], x: number, zMax = 0.35, meia = 0.15): number | null {
  let y = -Infinity
  for (const g of gs) {
    const p = g.getAttribute("position")
    for (let k = 0; k < p.count; k++) if (Math.abs(p.getX(k) - x) < meia && Math.abs(p.getZ(k)) < zMax) y = Math.max(y, p.getY(k))
  }
  return Number.isFinite(y) ? y : null
}

/** O teto: o ponto mais alto do carro e o x do meio dele (os vértices a até 4 cm do topo, no meio). */
export function tetoDe(gs: readonly BufferGeometry[]): { x: number; y: number; comprimento: number } | null {
  // "no meio": até 70% da meia-largura do carro (o teto não chega à borda; os retrovisores ficam fora)
  let zMax = 0
  for (const g of gs) { const p = g.getAttribute("position"); for (let k = 0; k < p.count; k++) zMax = Math.max(zMax, Math.abs(p.getZ(k))) }
  const meio = Math.max(0.4, zMax * 0.7)
  let top = -Infinity
  for (const g of gs) { const p = g.getAttribute("position"); for (let k = 0; k < p.count; k++) if (Math.abs(p.getZ(k)) < meio) top = Math.max(top, p.getY(k)) }
  if (!Number.isFinite(top)) return null
  let sx = 0, n = 0, x0 = Infinity, x1 = -Infinity
  for (const g of gs) {
    const p = g.getAttribute("position")
    for (let k = 0; k < p.count; k++) if (Math.abs(p.getZ(k)) < meio && p.getY(k) > top - 0.04) { const x = p.getX(k); sx += x; n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x) }
  }
  return { x: sx / n, y: top, comprimento: Math.max(0.3, x1 - x0) }
}

/**
 * A faixa do alto do para-brisa: os triângulos do vidro virados para a frente (normal com x > 0,3
 * e y > 0,15), cortados na altura, só a fração de cima deles, afastados 6 mm para fora e na cor
 * `cor`. Vale para qualquer vidro (o desenhado e o da malha). null se não achar para-brisa.
 */
export function faixaNoVidro(vidro: BufferGeometry, cor: number, fracao = 0.24): BufferGeometry | null {
  const g = vidro.index ? vidro.toNonIndexed() : vidro
  const p = g.getAttribute("position"), tris: number[][] = []
  const a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0]
  let y0 = Infinity, y1 = -Infinity
  for (let k = 0; k + 2 < p.count; k += 3) {
    for (let d = 0; d < 3; d++) { const t = [a, b, c][d]; t[0] = p.getX(k + d); t[1] = p.getY(k + d); t[2] = p.getZ(k + d) }
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(n[0], n[1], n[2]) || 1
    // o vidro pode vir com as faces viradas para dentro (DoubleSide): vale o sentido que aponta para a frente
    const s = n[0] < 0 ? -1 : 1, nx = (s * n[0]) / l, ny = (s * n[1]) / l, nz = (s * n[2]) / l
    if (nx < 0.3 || ny < 0.15) continue
    tris.push([...a, ...b, ...c, nx, ny, nz])
    y0 = Math.min(y0, a[1], b[1], c[1]); y1 = Math.max(y1, a[1], b[1], c[1])
  }
  if (!tris.length || y1 - y0 < 0.05) return null
  const corte = y1 - (y1 - y0) * fracao, out: number[] = []
  // corta cada triângulo pelo plano y = corte e fica com a parte de cima
  for (const t of tris) {
    const pts = [[t[0], t[1], t[2]], [t[3], t[4], t[5]], [t[6], t[7], t[8]]], n = [t[9], t[10], t[11]]
    const poli: number[][] = []
    for (let i = 0; i < 3; i++) {
      const P = pts[i], Q = pts[(i + 1) % 3], dentroP = P[1] >= corte, dentroQ = Q[1] >= corte
      if (dentroP) poli.push(P)
      if (dentroP !== dentroQ) { const f = (corte - P[1]) / (Q[1] - P[1]); poli.push([P[0] + (Q[0] - P[0]) * f, corte, P[2] + (Q[2] - P[2]) * f]) }
    }
    for (let i = 1; i + 1 < poli.length; i++) for (const q of [poli[0], poli[i], poli[i + 1]]) out.push(q[0] + n[0] * 0.006, q[1] + n[1] * 0.006, q[2] + n[2] * 0.006)
  }
  if (!out.length) return null
  const f = new BufferGeometry()
  f.setAttribute("position", new Float32BufferAttribute(out, 3))
  f.computeVertexNormals()
  f.setAttribute("uv", new Float32BufferAttribute(new Float32Array((out.length / 3) * 2), 2))
  return peca(f, [0, 0, 0], { cor })
}

/** Os lameiros: atrás de cada roda, uma placa escura de 30 cm com a faixa na cor do detalhe embaixo. */
export function lameiros(eixos: readonly number[], R: number, zRoda: number, larguraPneu: number, corFaixa: number): BufferGeometry[] {
  const placa = new BoxGeometry(0.025, 0.3, larguraPneu + 0.06), faixa = new BoxGeometry(0.028, 0.06, larguraPneu + 0.065)
  const gs: BufferGeometry[] = []
  for (const x of eixos) for (const s of [-1, 1]) {
    const xm = x - R - 0.06
    gs.push(peca(placa, [xm, 0.22, s * zRoda], { cor: 0x1b1b1b }), peca(faixa, [xm, 0.1, s * zRoda], { cor: corFaixa }))
  }
  return gs
}

/** Os faroletes de rali: a barra preta na frente com quatro faróis redondos (as lentes vão com as luzes). */
export function faroletes(xFrente: number, y: number, largura: number, corLuz: number): { fosco: BufferGeometry[]; luz: BufferGeometry[] } {
  const fosco = [peca(new BoxGeometry(0.06, 0.05, largura * 0.82), [xFrente + 0.02, y - 0.11, 0], { cor: 0x111111 })]
  const luz: BufferGeometry[] = []
  // poucos lados (o orçamento do carro é de 5000 triângulos): o corpo aberto e a lente um disco
  const corpo = new CylinderGeometry(0.085, 0.085, 0.09, 8, 1, true), lente = new CircleGeometry(0.07, 8).rotateY(Math.PI / 2)
  for (let k = 0; k < 4; k++) {
    const z = (k - 1.5) * largura * 0.22
    fosco.push(peca(corpo, [xFrente + 0.06, y, z], { rz: Math.PI / 2, cor: 0x161616 }))
    luz.push(peca(lente, [xFrente + 0.105, y, z], { cor: corLuz }))
  }
  return { fosco, luz }
}

/** A tomada de ar no teto: uma caixa baixa na frente do teto com a boca escura. */
export function tomadaNoTeto(teto: { x: number; y: number; comprimento: number }): { tinta: BufferGeometry[]; fosco: BufferGeometry[] } {
  const x = teto.x + teto.comprimento * 0.25
  return {
    tinta: [peca(new BoxGeometry(0.38, 0.09, 0.32), [x, teto.y + 0.035, 0])],
    fosco: [peca(new BoxGeometry(0.02, 0.06, 0.26), [x + 0.19, teto.y + 0.045, 0], { cor: 0x111111 })],
  }
}

/** A barbatana da endurance: do fim do teto até a traseira, em cima do meio do carro. */
export function barbatana(teto: { x: number; y: number; comprimento: number }, xCauda: number, yCauda: number): BufferGeometry {
  const x0 = teto.x - teto.comprimento * 0.35, y0 = teto.y - 0.02, x1 = xCauda + 0.25, y1 = yCauda
  const dx = x0 - x1, dy = y0 - y1, comp = Math.hypot(dx, dy), alto = 0.2
  // a lâmina: inclinada do teto à traseira, e mais alta atrás (o topo é quase reto)
  return peca(new BoxGeometry(comp, alto, 0.025), [(x0 + x1) / 2, (y0 + y1) / 2 + alto / 2 - 0.02, 0], { rz: Math.atan2(dy, dx) * 0.6 })
}

/** Os ganchos de reboque: um aro colorido na frente e outro atrás, embaixo e fora do meio. */
export function ganchos(xFrente: number, xTras: number, y: number, z: number): BufferGeometry[] {
  const aro = new TorusGeometry(0.06, 0.014, 3, 8)
  return [
    peca(aro, [xFrente + 0.04, y, z], { rx: Math.PI / 2, cor: 0xe11d48 }),
    peca(aro, [xTras - 0.04, y, -z], { rx: Math.PI / 2, cor: 0xe11d48 }),
  ]
}

/** As letras do pneu: um anel fino em cada lado da roda (a roda de `modelo.ts`, eixo em z). */
export function letrasNoPneu(R: number, largura: number, cor: number, aro = 0.7): BufferGeometry[] {
  // na borracha, entre o aro (fração `aro` do raio) e a banda
  const anel = new RingGeometry(R * (aro + (1 - aro) * 0.3), R * (aro + (1 - aro) * 0.62), 14)
  return [peca(anel, [0, 0, largura / 2 + 0.003], { cor }), peca(anel.clone().rotateY(Math.PI), [0, 0, -largura / 2 - 0.003], { cor })]
}

/**
 * O número no teto (rali e stock): uma placa deitada com textura. No rali, um quadrado branco com
 * o número preto; no stock, o número grande na cor `cor` com contorno, sem fundo. null sem canvas.
 */
export function numeroNoTeto(numero: number, teto: { x: number; y: number }, rali: boolean, cor: string): Mesh | null {
  if (typeof document === "undefined") return null
  const cv = document.createElement("canvas"); cv.width = cv.height = 128
  const ctx = cv.getContext("2d")
  if (!ctx) return null
  if (rali) { ctx.fillStyle = "#f4f4f4"; ctx.fillRect(6, 6, 116, 116); ctx.lineWidth = 5; ctx.strokeStyle = "#111"; ctx.strokeRect(6, 6, 116, 116) }
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = `bold ${numero > 9 ? 78 : 96}px system-ui, sans-serif`
  if (!rali) { ctx.lineWidth = 10; ctx.strokeStyle = "#111"; ctx.strokeText(String(numero), 64, 70) }
  ctx.fillStyle = rali ? "#111" : cor; ctx.fillText(String(numero), 64, 70)
  const tex = new CanvasTexture(cv); tex.colorSpace = SRGBColorSpace
  const m = new Mesh(new PlaneGeometry(0.5, 0.5), new MeshLambertMaterial({ map: tex, transparent: !rali, alphaTest: 0.1 }))
  // deitada no teto, lida de quem está do lado esquerdo do carro (como na TV, de cima e de lado)
  m.rotation.set(-Math.PI / 2, 0, -Math.PI / 2)
  m.position.set(teto.x, teto.y + 0.012, 0)
  return m
}
