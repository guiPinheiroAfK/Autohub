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
//
// A pancada (dono, 27/12: "falta de batidas mais agressivas"; no vídeo o ZÊNITE abre a 200 km/h
// numa curva, encosta na barreira e só raspa, alinhado com ela). Os números de cima seguem
// valendo para o toque (abaixo de `forte.de` m/s contra o muro nada muda: encostar não pune).
// Acima, a batida cresce até `forte.ate` m/s (a severidade `s`, 0..1):
// - restituição de 0,1 a 0,22 no concreto: a 200 km/h e 20° o carro é jogado de volta e cruza
//   a pista (antes ficava a 2 m do muro). De frente e muito rápido (25 a 40 m/s) ela volta a 0,1:
//   a lataria esmaga, e a restituição de batida real cai com a velocidade (carro não é bola);
// - o giro do impulso fora do centro vai de 35% a 100% do de um corpo livre e o teto de 2,5 a
//   6 rad/s; o "tapa" da traseira, que vem contra o giro, fica com os 35% de sempre. Antes o carro
//   terminava paralelo ao muro, raspando; agora sai com o bico para fora;
// - o atrito de 0,25 a 0,35 no concreto (lataria desliza; os números do estudo 09 seguem
//   passando). A barreira de pneus (`PNEUS`, por fora das curvas fechadas, onde cenario.ts as
//   empilha) é o contrário: quica pouco (0,06), agarra (0,6), cede (até 12% da velocidade na
//   pancada cheia) e gira menos (70%): a 200 km/h e 10° o carro sai a ~130 km/h em 0,5 s, contra
//   ~180 no concreto.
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
  /**
   * A pancada (cabeçalho): de que m/s de batida (vn) até que m/s a severidade vai de 0 a 1, e o
   * que vale com ela cheia. 4 m/s: 150 km/h a 5° (3,6 m/s) ainda é raspão puro; 14 m/s: 200 km/h
   * a ~15°, ou 150 km/h a 20°, já é a batida cheia.
   */
  forte: { de: 4, ate: 14, quica: 0.22, esmaga: [25, 40] as const, atrito: 0.35, giro: 1, giroMax: 6, contraGiro: 0.5 },
  /** Quanto a raspada rápida soma à batida para a sensação (som, câmera, peças): até +60% com 40 m/s ao longo do muro. */
  raspaPesa: 0.6, raspaAte: 40,
}

/**
 * A barreira de pneus: quica pouco, agarra e amortece (cabeçalho). No toque é o muro de sempre
 * (encostar de leve nos pneus custa o mesmo que no concreto); a pancada vai para o `forte`.
 */
export const PNEUS = {
  forte: { quica: 0.06, atrito: 0.6, giro: 0.7, giroMax: 4.5 },
  /** Os pneus cedem: a pancada cheia tira mais esta fração da velocidade (o carro afunda na pilha). */
  amortece: 0.12,
  /** Onde ficam (cenario.ts): por fora das curvas de raio até `raio`, de `antes` amostras antes da entrada a `depois` da saída. */
  raio: 120, antes: 20, depois: 10,
}

export type Barreira = "concreto" | "pneus"

// por pista, de que lado de cada amostra há pneus: 1 esquerda, -1 direita, 0 nenhum
const PILHAS = new WeakMap<Pista, Int8Array>()
function pilhas(p: Pista): Int8Array {
  let a = PILHAS.get(p)
  if (a) return a
  a = new Int8Array(p.n)
  for (const c of p.curvas) {
    if (c.raio > PNEUS.raio) continue
    for (let i = c.ini - PNEUS.antes; i < c.fim + PNEUS.depois; i++) a[((i % p.n) + p.n) % p.n] = -c.lado
  }
  PILHAS.set(p, a)
  return a
}

/** Há barreira de pneus encostada no muro do lado `sg` (sinal do `lado`) na amostra `i`? */
export const temPneus = (p: Pista, i: number, sg: number) => pilhas(p)[((i % p.n) + p.n) % p.n] === sg

/** Severidade da batida (0..1) pela velocidade contra o muro (m/s). */
export const severidade = (vn: number) => Math.min(1, Math.max(0, (vn - MURO.forte.de) / (MURO.forte.ate - MURO.forte.de)))

/**
 * O tamanho da batida para a sensação (m/s, o `impacto` do jogo): a velocidade contra o muro,
 * mais até `raspaPesa` dela quando o carro vem rápido ao longo dele. A 200 km/h e 10° o canto
 * chega a ~10 m/s contra o muro: sozinho isso é força 0,15 (mal solta peça); a raspada a 55 m/s
 * dissipa muito mais energia no atrito, e a batida passa a valer ~15 m/s (0,38).
 */
export const impactoDoToque = (t: ToqueMuro) => t.vn * (1 + MURO.raspaPesa * Math.min(1, t.raspa / MURO.raspaAte))

export interface ToqueMuro {
  /** Velocidade de aproximação do canto no muro (m/s), 0 se não vinha contra ele. */
  vn: number
  /** Algum canto encostou ou passou do muro neste passo. */
  encostou: boolean
  /** Velocidade do canto ao longo do muro enquanto encosta (m/s): raspagem. */
  raspa: number
  /** No que bateu: o muro de concreto ou a barreira de pneus. */
  barreira: Barreira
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

const SEM_TOQUE: ToqueMuro = { vn: 0, encostou: false, raspa: 0, barreira: "concreto", x: 0, y: 0, nx: 0, ny: 0, proj: null }

const CANTOS = [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const

// O toque de rascunho (estudo 20, frente D): encostado, cada passo de 240 Hz criava um ToqueMuro
// novo. Quem chama lê na hora e não guarda o objeto (mundo, rivais, tráfego, polícia, sala), como
// já era com o SEM_TOQUE; a `proj` empurrada do muro é escrita na própria projeção do carro (estudo 21).
const TOQUE: ToqueMuro = { vn: 0, encostou: true, raspa: 0, barreira: "concreto", x: 0, y: 0, nx: 0, ny: 0, proj: null }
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
    return encostar(p, c, proj, dt, fora ? pit.lado : -pit.lado, fora ? pit.mureta - PIT.meiaMureta : -(pit.mureta + PIT.meiaMureta), false)
  }
  const sg = Math.sign(proj.lado) || 1
  // do lado da pit lane, na frente das garagens, o muro recua (pit.ts)
  return encostar(p, c, proj, dt, sg, p.pit ? muroDoLado(p, proj.s, sg) : p.muro, temPneus(p, proj.i, sg))
}

/**
 * Empurra o carro para fora de uma parede reta ao longo da pista. `sg`: para que lado fica a
 * parede (a normal para dentro dela); `limite`: até onde o carro pode ir, medido como
 * `lado · sg` (o muro de sempre: `p.muro`).
 */
function encostar(p: Pista, c: Carro, proj: Projecao, dt: number, sg: number, limite: number, pneus: boolean): ToqueMuro {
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
    // a severidade (0 no toque: os números do estudo 09 como eram) puxa cada número para o da pancada
    const s = severidade(vn), F = MURO.forte, P = PNEUS
    // de frente e muito rápido a lataria esmaga e a restituição volta a cair (a de batida real cai com a velocidade)
    const sq = s * (1 - Math.min(1, Math.max(0, (vn - F.esmaga[0]) / (F.esmaga[1] - F.esmaga[0]))))
    const B = pneus ? P.forte : F
    const quica = MURO.quica + (B.quica - MURO.quica) * (pneus ? s : sq)
    const atrito = MURO.atrito + (B.atrito - MURO.atrito) * s
    const giro = MURO.giro + (B.giro - MURO.giro) * s
    const giroMax = MURO.giroMax + (B.giroMax - MURO.giroMax) * s
    const jn = (1 + quica) * vn / (1 / m + rn * rn / I)
    const jt = Math.min(atrito * jn, Math.abs(vt) / (1 / m + rt * rt / I)) * Math.sign(vt)
    const jx = -jn * nx - jt * tx, jy = -jn * ny - jt * ty
    gx += jx / m; gy += jy / m
    // a pilha cede: a pancada afunda o carro nos pneus e tira mais um tanto da velocidade
    if (pneus && s > 0) { const k = 1 - P.amortece * s; gx *= k; gy *= k }
    // o giro forte vale para o tranco que joga o carro; o "tapa" que vem contra o giro que ele já
    // tem (a traseira chegando no muro) fica com o de sempre e não desfaz o tranco: o carro sai
    // do muro com o bico apontado para fora em vez de terminar paralelo, raspando
    const dr = (rx * jy - ry * jx) / I, r0 = c.r
    c.r += (dr * r0 < 0 && Math.abs(r0) > F.contraGiro ? MURO.giro : giro) * dr
    // o teto corta o giro que o muro dá, não o que o carro já tinha (o passo seguinte da mesma
    // batida, com o canto já devagar contra o muro, não pode frear o tranco do primeiro)
    const teto = Math.max(giroMax, Math.min(F.giroMax, Math.abs(r0)))
    c.r = Math.max(-teto, Math.min(teto, c.r))
  }
  // arrasto de raspagem: tira velocidade por tempo encostado, não por passo, e só pesa
  // raspando rápido (devagar ele seria maior que a força da 1ª marcha e prenderia o carro)
  const v = Math.hypot(gx, gy), a = MURO.arrasto * Math.min(1, Math.abs(vt) / MURO.arrastoV)
  if (v > 1e-6) { const k = Math.max(0, v - a * dt) / v; gx *= k; gy *= k }
  c.vx = gx * cp + gy * sp; c.vy = -gx * sp + gy * cp

  const t = TOQUE
  t.vn = Math.max(0, vn); t.barreira = pneus ? "pneus" : "concreto"; t.raspa = Math.abs(vt); t.x = c.x + rx; t.y = c.y + ry; t.nx = nx; t.ny = ny; t.proj = novo
  return t
}
