// AutoDash V4 — o muro: segura o carro pelos quatro cantos e responde com um impulso.
//
// Estudo 09-batida, passo 1. Antes o muro olhava só o centro do carro e, a cada passo de
// 240 Hz em contato, tirava 25% da velocidade: raspar a 5° parava o carro em 0,5 s e o
// deixava preso, pior que bater de frente. Agora:
// - os quatro cantos (largura e comprimento do CarroDef) contra a linha do muro;
// - impulso normal no canto que entrou, com pouca restituição (carro não quica);
// - atrito de Coulomb: o impulso de lado é no máximo `atrito ×` o normal, então a perda
//   depende da força da batida, não de quantos passos o carro ficou encostado;
// - o impulso fora do centro gira o carro (só uma parte, e com teto), o que o alinha ao
//   muro sozinho em vez de deixá-lo de bico;
// - um arrasto leve enquanto raspa, para raspar custar alguma coisa.
// O jogador e os rivais usam a mesma função.
import { PIT, muroDoLado, temMureta } from "./pit"
import { type Carro, HZ } from "./carro"
import { type Pista, type Projecao, projetar } from "./pista"

export const MURO = {
  quica: 0.1,     // restituição: batida de carro quase não quica
  atrito: 0.25,   // μ do impulso de lado sobre o normal
  giro: 0.35,     // fração do giro que o impulso daria a um corpo livre
  giroMax: 2.5,   // rad/s: teto do giro depois do toque
  arrasto: 7,     // m/s² raspando a `arrastoV` ou mais (proporcional abaixo). O estudo estimou 3;
                  // com 3 e 5 quem nunca freia e vai de muro em muro perdia menos de 15% (criterios.test)
  arrastoV: 20,   // m/s: devagar o arrasto some, para o carro parado conseguir sair
  bateu: 2,       // m/s: acima disto o toque é "BATEU", abaixo "RASPOU"
  solta: 0.15,    // s longe do muro para o próximo toque contar como novo
  encosta: 0.02,  // m: canto até esta distância do muro ainda conta como encostado
}

export interface ToqueMuro {
  /** Velocidade de aproximação do canto no muro (m/s), 0 se não vinha contra ele. */
  vn: number
  /** Algum canto encostou ou passou do muro neste passo. */
  encostou: boolean
  /** Velocidade do canto ao longo do muro enquanto encosta (m/s): raspagem. */
  raspa: number
  /** Ponto de contato no mundo (válido se encostou) e a normal para fora da pista. */
  x: number; y: number; nx: number; ny: number
  /** Projeção nova quando o carro foi empurrado de volta (null se não). */
  proj: Projecao | null
}

/**
 * Força da batida para a sensação (0..1): quadrado da velocidade de batida até 25 m/s.
 * Separa bem o toque da pancada (antes o tranco saturava em 10 m/s e o som em 12: bater a
 * 20° e de frente pareciam iguais).
 */
export const forcaDaBatida = (vn: number) => Math.min(1, Math.max(0, vn) / 25) ** 2

/** Força da raspagem para a sensação (0..1): velocidade ao longo do muro até 20 m/s. */
export const forcaDaRaspa = (raspa: number) => Math.min(1, Math.max(0, raspa) / 20)

const SEM_TOQUE: ToqueMuro = { vn: 0, encostou: false, raspa: 0, x: 0, y: 0, nx: 0, ny: 0, proj: null }

const CANTOS = [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const

// O toque de rascunho (estudo 20, frente D): encostado, cada passo de 240 Hz criava um ToqueMuro
// novo. Quem chama lê na hora e não guarda o objeto (mundo, rivais, tráfego, polícia, sala), como
// já era com o SEM_TOQUE; a `proj` empurrada do muro é escrita na própria projeção do carro (estudo 21).
const TOQUE: ToqueMuro = { vn: 0, encostou: true, raspa: 0, x: 0, y: 0, nx: 0, ny: 0, proj: null }
// a meia diagonal do carro (o canto mais de fora) por física: o Math.hypot punha um número novo
// por passo; guardado, é o mesmo número
const DIAGONAL = new WeakMap<Carro["def"], number>()
function meiaDiagonal(d: Carro["def"]) {
  let r = DIAGONAL.get(d)
  if (r === undefined) { r = Math.hypot(d.comprimento / 2, d.largura / 2); DIAGONAL.set(d, r) }
  return r
}

/**
 * Segura o carro dentro do muro. Usa a direção da pista no centro do carro para todos os
 * cantos (no lado de dentro de uma curva muito fechada o erro chega a ~0,5 m; aceitável).
 */
export function segurarNoMuro(p: Pista, c: Carro, proj: Projecao, dt = 1 / HZ): ToqueMuro {
  const diag = meiaDiagonal(c.def)
  // longe do muro: nem o canto mais de fora alcança
  if (Math.abs(proj.lado) + diag < p.muro - MURO.encosta) {
    // a mureta da pit lane (pit.ts): um muro baixo no meio da faixa, dos dois lados
    const pit = p.pit
    if (!pit || !temMureta(pit, proj.s)) return SEM_TOQUE
    const de = proj.lado * pit.lado // > 0 do lado da pit lane
    if (Math.abs(de - pit.mureta) > diag + PIT.meiaMureta + MURO.encosta) return SEM_TOQUE
    // do lado da pista a mureta fica para fora (como o muro); do lado da pit lane, para dentro
    const fora = de < pit.mureta
    return encostar(p, c, proj, dt, fora ? pit.lado : -pit.lado, fora ? pit.mureta - PIT.meiaMureta : -(pit.mureta + PIT.meiaMureta))
  }
  const sg = Math.sign(proj.lado) || 1
  // do lado da pit lane, na frente das garagens, o muro recua (pit.ts)
  return encostar(p, c, proj, dt, sg, p.pit ? muroDoLado(p, proj.s, sg) : p.muro)
}

/**
 * Empurra o carro para fora de uma parede reta ao longo da pista. `sg`: para que lado fica a
 * parede (a normal para dentro dela); `limite`: até onde o carro pode ir, medido como
 * `lado · sg` (o muro de sempre: `p.muro`).
 */
function encostar(p: Pista, c: Carro, proj: Projecao, dt: number, sg: number, limite: number): ToqueMuro {
  const d = c.def, hl = d.comprimento / 2, hw = d.largura / 2
  const h = proj.rumo
  const nx = -Math.sin(h) * sg, ny = Math.cos(h) * sg // normal para dentro da parede
  const cp = Math.cos(c.psi), sp = Math.sin(c.psi)
  // canto mais fundo (ou a média dos empatados, quando o carro encosta de lado)
  let pen = -Infinity, rx = 0, ry = 0, n = 0
  for (let q = 0; q < 4; q++) { // por índice: o `[a, b] of` criava o iterador a cada passo
    const lx = CANTOS[q][0] * hl, ly = CANTOS[q][1] * hw
    const x = lx * cp - ly * sp, y = lx * sp + ly * cp
    const fundo = proj.lado * sg + x * nx + y * ny - limite
    if (fundo > pen + 0.02) { pen = fundo; rx = x; ry = y; n = 1 }
    else if (fundo > pen - 0.02) { rx = (rx * n + x) / (n + 1); ry = (ry * n + y) / (n + 1); n++ }
  }
  if (pen < -MURO.encosta) return SEM_TOQUE

  let novo: Projecao | null = null
  if (pen > 0) { c.x -= nx * pen; c.y -= ny * pen; novo = projetar(p, c.x, c.y, proj.i, proj) }

  // velocidade do canto, no mundo
  let gx = c.vx * cp - c.vy * sp, gy = c.vx * sp + c.vy * cp
  const px = gx - c.r * ry, py = gy + c.r * rx
  const vn = px * nx + py * ny
  const tx = -ny, ty = nx, vt = px * tx + py * ty
  if (vn > 0) {
    const m = d.massa, I = d.inercia
    const rn = rx * ny - ry * nx, rt = rx * ty - ry * tx
    const jn = (1 + MURO.quica) * vn / (1 / m + rn * rn / I)
    const jt = Math.min(MURO.atrito * jn, Math.abs(vt) / (1 / m + rt * rt / I)) * Math.sign(vt)
    const jx = -jn * nx - jt * tx, jy = -jn * ny - jt * ty
    gx += jx / m; gy += jy / m
    c.r += MURO.giro * (rx * jy - ry * jx) / I
    c.r = Math.max(-MURO.giroMax, Math.min(MURO.giroMax, c.r))
  }
  // arrasto de raspagem: tira velocidade por tempo encostado, não por passo, e só pesa
  // raspando rápido (devagar ele seria maior que a força da 1ª marcha e prenderia o carro)
  const v = Math.hypot(gx, gy), a = MURO.arrasto * Math.min(1, Math.abs(vt) / MURO.arrastoV)
  if (v > 1e-6) { const k = Math.max(0, v - a * dt) / v; gx *= k; gy *= k }
  c.vx = gx * cp + gy * sp; c.vy = -gx * sp + gy * cp

  const t = TOQUE
  t.vn = Math.max(0, vn); t.raspa = Math.abs(vt); t.x = c.x + rx; t.y = c.y + ry; t.nx = nx; t.ny = ny; t.proj = novo
  return t
}
