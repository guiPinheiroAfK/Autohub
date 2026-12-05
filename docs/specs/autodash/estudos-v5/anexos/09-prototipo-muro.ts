import { CARRO_TESTE as D, HZ, novoCarro, velocidade, deriva, passoCarro, ASFALTO, type Carro } from "C:/Users/guiva/Downloads/Autohub/web-garagem/src/game/autodash/v4/carro"
import { PISTA_TESTE, montarPista, projetar, type Pista, type Projecao } from "C:/Users/guiva/Downloads/Autohub/web-garagem/src/game/autodash/v4/pista"
import { lerTeclas, novoControle, AJUDAS_PADRAO } from "C:/Users/guiva/Downloads/Autohub/web-garagem/src/game/autodash/v4/controle"
const p = montarPista(PISTA_TESTE), R = 180 / Math.PI

// protótipo: 4 cantos, restituição baixa, atrito de Coulomb (proporcional ao impulso), giro limitado
function muroNovo(p: Pista, c: Carro, proj: Projecao, E: number, MU: number, GIRO: number) {
  const h = proj.rumo, sg = Math.sign(proj.lado), nx = -Math.sin(h) * sg, ny = Math.cos(h) * sg
  const cp = Math.cos(c.psi), sp = Math.sin(c.psi), hl = D.comprimento / 2, hw = D.largura / 2
  let pen = 0, rx = 0, ry = 0, n = 0
  for (const [lx, ly] of [[hl, hw], [hl, -hw], [-hl, hw], [-hl, -hw]]) {
    const x = lx * cp - ly * sp, y = lx * sp + ly * cp
    const d = Math.abs(proj.lado) + x * nx + y * ny - p.muro
    if (d > pen + 0.02) { pen = d; rx = x; ry = y; n = 1 } else if (n && d > pen - 0.02) { rx = (rx * n + x) / (n + 1); ry = (ry * n + y) / (n + 1); n++ }
  }
  if (pen <= 0) return 0
  c.x -= nx * pen; c.y -= ny * pen
  let gx = c.vx * cp - c.vy * sp, gy = c.vx * sp + c.vy * cp
  const px = gx - c.r * ry, py = gy + c.r * rx
  const vn = px * nx + py * ny
  if (vn <= 0) return 0
  const tx = -ny, ty = nx, vt = px * tx + py * ty
  const rn = rx * ny - ry * nx, rt = rx * ty - ry * tx
  const jn = (1 + E) * vn / (1 / D.massa + rn * rn / D.inercia)
  const jt = Math.min(MU * jn, Math.abs(vt) / (1 / D.massa + rt * rt / D.inercia)) * Math.sign(vt)
  const jx = -jn * nx - jt * tx, jy = -jn * ny - jt * ty
  gx += jx / D.massa; gy += jy / D.massa
  c.r += GIRO * (rx * jy - ry * jx) / D.inercia
  c.r = Math.max(-2.5, Math.min(2.5, c.r))
  c.vx = gx * cp + gy * sp; c.vy = -gx * sp + gy * cp
  return vn
}
function muro(ang: number, E: number, MU: number, GIRO: number, virar = 0) {
  const c = novoCarro(D), i = 10, h = p.rumo[i], lado = p.muro - 1.6 - 2.2 * Math.sin(ang / R)
  c.x = p.x[i] - Math.sin(h) * lado; c.y = p.y[i] + Math.cos(h) * lado; c.psi = h + ang / R; c.vx = 150 / 3.6; c.cambio.marcha = 4
  let proj = projetar(p, c.x, c.y, i), t0 = -1, out = "", toques = 0, vnMax = 0, penMax = 0
  const ct = novoControle()
  for (let q = 0; q < 3 * HZ; q++) {
    passoCarro(c, lerTeclas(ct, { gas: true, freio: false, mao: false, esq: virar > 0, dir: virar < 0 }, c, AJUDAS_PADRAO, 1 / HZ), ASFALTO)
    proj = projetar(p, c.x, c.y, proj.i)
    const vn = muroNovo(p, c, proj, E, MU, GIRO)
    if (vn > 0) { if (t0 < 0) t0 = q; toques++; vnMax = Math.max(vnMax, vn); proj = projetar(p, c.x, c.y, proj.i) }
    if (t0 >= 0 && [0.1, 0.5, 1, 2].some((s) => q - t0 === Math.round(s * HZ))) out += ` ${((q - t0) / HZ).toFixed(1)}s:${(velocidade(c) * 3.6).toFixed(0)}km/h/${(Math.atan2(Math.sin(c.psi - proj.rumo), Math.cos(c.psi - proj.rumo)) * R).toFixed(0)}°/l${proj.lado.toFixed(1)}`
  }
  console.log(`ang ${ang} e=${E} mu=${MU} giro=${GIRO}${virar ? " virar " + virar : ""} | passos com impulso ${toques} vnMax ${vnMax.toFixed(1)} |${out}`)
}
for (const a of [2, 5, 10, 20, 30, 45, 60, 90]) muro(a, 0.1, 0.25, 0.35)
muro(5, 0.1, 0.25, 0.35, 1); muro(30, 0.1, 0.25, 0.35, -1); muro(30, 0.1, 0.25, 1); muro(10, 0.1, 0.15, 0.35)

console.log("=== quanto giro/empurrão lateral derruba o carro a 150 km/h")
for (const aj of [true, false]) for (const [vy, r] of [[0, 1], [0, 2], [0, 3], [2, 1], [4, 2], [6, 2.5], [8, 3]]) {
  const c = novoCarro(D); c.vx = 150 / 3.6; c.vy = vy; c.r = -r; c.cambio.marcha = 4
  const ct = novoControle(); let max = 0
  for (let q = 0; q < 3 * HZ; q++) { passoCarro(c, lerTeclas(ct, { gas: true, freio: false, mao: false, esq: false, dir: false }, c, aj ? AJUDAS_PADRAO : { tc: false, abs: false, contra: false }, 1 / HZ), ASFALTO); max = Math.max(max, Math.abs(deriva(c)) * R) }
  console.log(`ajudas ${aj} vy=${vy} r=${r} rad/s -> deriva max ${max.toFixed(0)}°, rumo final ${(c.psi * R).toFixed(0)}°, v ${(velocidade(c) * 3.6).toFixed(0)}`)
}
