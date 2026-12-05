// AutoDash V4 — rivais: carros na pista guiados pelo piloto automático.
//
// Até a rodada 6 a V4 era uma volta sozinho numa pista vazia ("a emoção ainda não
// existe"). Os rivais dão alguém para alcançar e passar, e disputa pela mesma curva.
// Cada um segue a linha de corrida a uma fração da aderência (mais baixa = mais lento e
// mais seguro), nasce adiante do jogador já andando, e volta para a pista sozinho se
// rodar ou ficar preso. A física é a mesma do jogador (carro.ts), com o mesmo vento.
//
// Desde a C2 (estudo 08, passos 5 e 6) cada rival tem uma mente (disputa.ts): enxerga os
// vizinhos a 20 Hz, segue, ataca, emparelha, defende e cede, tem personalidade e erra de
// um jeito crível. Largam em fila dupla logo à frente do jogador, os mais rápidos atrás.
//
// Colisão carro a carro: cada carro é dois círculos (frente e trás), o mais fundo dos
// encontros separa os dois e troca um impulso. O impulso fora do centro faz girar: um
// toque de lado na traseira roda o outro, como na vida.
import { type Ar, type Carro, type CarroDef, deriva, novoCarro, passoCarro, velocidade } from "./carro"
import { linhaGuardada, perfilGuardado } from "./linha"
import { segurarNoMuro } from "./bordas"
import { chaoDaPista, superficie } from "./mundo"
import { type Corredor, type Jeito, type Mente, conduzir, hashSemente, livreAtras, novaMente } from "./disputa"
import { type Piloto, comandar } from "./piloto"
import { PASSO, type Pista, type Projecao, projetar } from "./pista"

export interface Rival {
  nome: string
  carro: Carro
  proj: Projecao
  piloto: Piloto
  pintura: number
  /** Fração da aderência do perfil que ele segue (ritmo.ts converte em tempo de volta). */
  fator: number
  parado: number   // s quase parado ou rodado (para o resgate)
  impacto: number  // maior batida desde a última leitura (m/s): som e câmera
  /** O que ele enxerga e decide (disputa.ts). */
  mente: Mente
  /** Para medir: toques no muro, saídas para a grama e resgates. */
  muros: number
  saidas: number
  resgates: number
  naGrama: boolean
  noMuro: boolean
}

/**
 * Os rivais: nome, fração da aderência, pintura, onde largam (metros adiante da linha e
 * lado, > 0 à esquerda) e o jeito (disputa.ts). O fator aqui é o de quando não há tabela de
 * ritmo; o jogo pede cada um em tempo de volta (ritmo.ts, tecla O), o primeiro o mais
 * rápido. Largam em fila dupla, o mais rápido atrás (grade invertida: assim há disputa nas
 * primeiras voltas, e não uma perseguição de carros espalhados pela pista).
 * ROCHA ataca de longe e defende; VIDAL é constante e quase não erra; KATO erra.
 */
export const RIVAIS: readonly RivalDef[] = [
  { nome: "ROCHA", fator: 0.86, pintura: 1, adiante: 40, lado: -2.2, jeito: { constancia: 0.006, erro: 0.1, agressao: 0.9 } },
  { nome: "VIDAL", fator: 0.83, pintura: 2, adiante: 52, lado: 2.2, jeito: { constancia: 0.003, erro: 0.03, agressao: 0.4 } },
  { nome: "KATO", fator: 0.8, pintura: 4, adiante: 64, lado: -2.2, jeito: { constancia: 0.015, erro: 0.3, agressao: 0.6 } },
]

/** Colisão: raio dos círculos, distância deles ao centro, quanto quica e o resgate. */
export const CONTATO = { raio: 1.0, braco: 1.2, quica: 0.25, resgate: 2.5 }

export interface RivalDef { nome: string; fator: number; pintura: number; adiante: number; lado?: number; jeito?: Jeito }

/** Jeito de quem não diz o seu: no meio de todos. */
export const JEITO_PADRAO: Jeito = { constancia: 0.005, erro: 0.1, agressao: 0.5 }

/**
 * Os rivais da corrida. `semente` decide a personalidade em cada volta (a mesma semente dá a
 * mesma corrida). Sem `lado`, o rival larga na linha de corrida.
 */
export function novosRivais(p: Pista, def: CarroDef, quais: readonly RivalDef[] = RIVAIS, semente = 1): Rival[] {
  const t = linhaGuardada(p) // uma vez por pista: recomeçar não recalcula
  return quais.map((q) => {
    const v = perfilGuardado(t, def, q.fator)
    const i = Math.round(q.adiante / PASSO) % p.n
    const lado = q.lado ?? t.n[i], h = p.rumo[i]
    const carro = novoCarro(def, p.x[i] - Math.sin(h) * lado, p.y[i] + Math.cos(h) * lado, h)
    carro.vx = v[i] * 0.8 // já andando: largada lançada
    const mente = novaMente(t, v, q.fator, q.jeito ?? JEITO_PADRAO, hashSemente(semente, q.nome), carro, lado - t.n[i])
    return {
      nome: q.nome, carro, proj: projetar(p, carro.x, carro.y, i), pintura: q.pintura, fator: q.fator, parado: 0, impacto: 0,
      piloto: { trajeto: t, alvo: (_w, k) => v[k] }, mente, muros: 0, saidas: 0, resgates: 0, naGrama: false, noMuro: false,
    }
  })
}

/** Põe o rival de volta na linha, um pouco adiante, parado e de frente. */
function resgatarRival(p: Pista, r: Rival, i: number) {
  const t = r.piloto.trajeto, c = r.carro
  c.x = t.x[i]; c.y = t.y[i]; c.psi = p.rumo[i]
  c.vx = 0; c.vy = 0; c.r = 0; c.delta = 0; c.ax = 0
  r.proj = projetar(p, c.x, c.y, i)
  r.parado = 0
  r.mente.desloc = r.mente.deslocAlvo = 0
  r.resgates++
}

/**
 * Um passo de física dos rivais (disputa, pista, muro, resgate). `outros` são os carros que
 * não são rivais (o jogador): os rivais os enxergam do mesmo jeito que se enxergam.
 */
export function passoRivais(rs: Rival[], p: Pista, ar: Ar | null, dt: number, outros: readonly Corredor[] = []) {
  const todos: Corredor[] = outros.length ? [...rs, ...outros] : rs
  rs.forEach((r, k) => {
    const c = r.carro
    const grama = Math.abs(r.proj.lado) > p.meia + c.def.largura / 2
    if (grama && !r.naGrama) r.saidas++
    r.naGrama = grama
    // cada rival decide num passo diferente dos outros (a carga dos 20 Hz se espalha)
    const vista = conduzir(r.mente, r, todos, p, dt, k * 4)
    passoCarro(c, comandar(vista, r.mente.piloto), superficie(p, r.proj, grama), dt, ar, chaoDaPista(p, r.proj, c))
    r.proj = projetar(p, c.x, c.y, r.proj.i)
    const m = segurarNoMuro(p, c, r.proj, dt)
    if (m.proj) r.proj = m.proj
    if (m.encostou && !r.noMuro) r.muros++
    r.noMuro = m.encostou
    r.impacto = Math.max(r.impacto, m.vn)
    const preso = velocidade(c) < 1.5 || Math.abs(deriva(c)) > 1.2
    r.parado = preso ? r.parado + dt : 0
    // resgate seguro: só volta à pista sem ninguém chegando atrás do ponto
    if (r.parado > CONTATO.resgate) {
      const i = (r.proj.i + 8) % p.n
      if (livreAtras(p, i, c, todos)) resgatarRival(p, r, i)
    }
  })
}

// velocidade de um ponto do carro, no mundo
function velPonto(c: Carro, px: number, py: number) {
  const cp = Math.cos(c.psi), sp = Math.sin(c.psi)
  const gx = c.vx * cp - c.vy * sp, gy = c.vx * sp + c.vy * cp
  return { x: gx - c.r * (py - c.y), y: gy + c.r * (px - c.x) }
}

// aplica um impulso (N·s, no mundo) num ponto do carro
function empurrar(c: Carro, px: number, py: number, jx: number, jy: number) {
  const m = c.def.massa, cp = Math.cos(c.psi), sp = Math.sin(c.psi)
  // velocidade do centro, no mundo → muda → volta para o corpo
  let gx = c.vx * cp - c.vy * sp, gy = c.vx * sp + c.vy * cp
  gx += jx / m; gy += jy / m
  c.vx = gx * cp + gy * sp; c.vy = -gx * sp + gy * cp
  c.r += ((px - c.x) * jy - (py - c.y) * jx) / c.def.inercia
}

/**
 * Colisão entre dois carros. Separa os dois e troca o impulso no ponto de contato.
 * Devolve a velocidade de aproximação no contato (m/s), 0 se não encostaram.
 */
export function colidir(a: Carro, b: Carro): number {
  const R = CONTATO.raio, k = CONTATO.braco
  const pts = (c: Carro) => [-k, k].map((d) => ({ x: c.x + Math.cos(c.psi) * d, y: c.y + Math.sin(c.psi) * d }))
  // perto o bastante para ter chance de encostar?
  if ((a.x - b.x) ** 2 + (a.y - b.y) ** 2 > (2 * (R + k)) ** 2) return 0
  let fundo = 0, nx = 0, ny = 0, cx = 0, cy = 0
  for (const pa of pts(a)) for (const pb of pts(b)) {
    const dx = pa.x - pb.x, dy = pa.y - pb.y, d = Math.hypot(dx, dy)
    const pen = 2 * R - d
    if (pen > fundo && d > 1e-6) { fundo = pen; nx = dx / d; ny = dy / d; cx = (pa.x + pb.x) / 2; cy = (pa.y + pb.y) / 2 }
  }
  if (fundo <= 0) return 0
  // separa (metade para cada um)
  a.x += nx * fundo / 2; a.y += ny * fundo / 2
  b.x -= nx * fundo / 2; b.y -= ny * fundo / 2
  // impulso no ponto de contato (n aponta de b para a)
  const va = velPonto(a, cx, cy), vb = velPonto(b, cx, cy)
  const vn = (va.x - vb.x) * nx + (va.y - vb.y) * ny
  if (vn >= 0) return 0 // já se afastando
  const ra = { x: cx - a.x, y: cy - a.y }, rb = { x: cx - b.x, y: cy - b.y }
  const crA = ra.x * ny - ra.y * nx, crB = rb.x * ny - rb.y * nx
  const inv = 1 / a.def.massa + 1 / b.def.massa + crA * crA / a.def.inercia + crB * crB / b.def.inercia
  const j = -(1 + CONTATO.quica) * vn / inv
  empurrar(a, cx, cy, j * nx, j * ny)
  empurrar(b, cx, cy, -j * nx, -j * ny)
  return -vn
}
