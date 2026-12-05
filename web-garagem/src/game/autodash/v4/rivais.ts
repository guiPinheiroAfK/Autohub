// AutoDash V4 — rivais: carros na pista guiados pelo piloto automático.
//
// Até a rodada 6 a V4 era uma volta sozinho numa pista vazia ("a emoção ainda não
// existe"). Os rivais dão alguém para alcançar e passar, e disputa pela mesma curva.
// Cada um segue a linha de corrida a uma fração da aderência (mais baixa = mais lento e
// mais seguro), nasce adiante do jogador já andando, e volta para a pista sozinho se
// rodar ou ficar preso. A física é a mesma do jogador (carro.ts), com o mesmo vento.
//
// Colisão carro a carro: cada carro é dois círculos (frente e trás), o mais fundo dos
// encontros separa os dois e troca um impulso. O impulso fora do centro faz girar: um
// toque de lado na traseira roda o outro, como na vida.
import { type Ar, type Carro, type CarroDef, deriva, novoCarro, passoCarro, velocidade } from "./carro"
import { linhaGuardada, perfilGuardado } from "./linha"
import { segurarNoMuro } from "./bordas"
import { chaoDaPista, superficie } from "./mundo"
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
}

/**
 * Os rivais: nome, fração da aderência, pintura, metros adiante. O fator aqui é o de quando
 * não há tabela de ritmo; o jogo pede cada um em tempo de volta (ritmo.ts, tecla O).
 */
export const RIVAIS = [
  { nome: "ROCHA", fator: 0.86, pintura: 1, adiante: 160 },
  { nome: "VIDAL", fator: 0.83, pintura: 2, adiante: 520 },
  { nome: "KATO", fator: 0.8, pintura: 4, adiante: 1000 },
] as const

/** Colisão: raio dos círculos, distância deles ao centro, quanto quica e o resgate. */
export const CONTATO = { raio: 1.0, braco: 1.2, quica: 0.25, resgate: 2.5 }

export interface RivalDef { nome: string; fator: number; pintura: number; adiante: number }

export function novosRivais(p: Pista, def: CarroDef, quais: readonly RivalDef[] = RIVAIS): Rival[] {
  const t = linhaGuardada(p) // uma vez por pista: recomeçar não recalcula
  return quais.map((q) => {
    const v = perfilGuardado(t, def, q.fator)
    const i = Math.round(q.adiante / PASSO) % p.n
    const carro = novoCarro(def, t.x[i], t.y[i], p.rumo[i])
    carro.vx = v[i] * 0.8 // já andando: largada lançada
    return {
      nome: q.nome, carro, proj: projetar(p, carro.x, carro.y, i), pintura: q.pintura, fator: q.fator, parado: 0, impacto: 0,
      piloto: { trajeto: t, alvo: (_w, k) => v[k] },
    }
  })
}

/** Põe o rival de volta na linha, um pouco adiante, parado e de frente. */
function resgatarRival(p: Pista, r: Rival) {
  const t = r.piloto.trajeto, i = (r.proj.i + 8) % p.n, c = r.carro
  c.x = t.x[i]; c.y = t.y[i]; c.psi = p.rumo[i]
  c.vx = 0; c.vy = 0; c.r = 0; c.delta = 0; c.ax = 0
  r.proj = projetar(p, c.x, c.y, i)
  r.parado = 0
}

/** Um passo de física dos rivais (pista, muro, resgate). */
export function passoRivais(rs: Rival[], p: Pista, ar: Ar | null, dt: number) {
  for (const r of rs) {
    const c = r.carro
    const grama = Math.abs(r.proj.lado) > p.meia + c.def.largura / 2
    passoCarro(c, comandar(r, r.piloto), superficie(p, r.proj, grama), dt, ar, chaoDaPista(p, r.proj, c))
    r.proj = projetar(p, c.x, c.y, r.proj.i)
    const m = segurarNoMuro(p, c, r.proj, dt)
    if (m.proj) r.proj = m.proj
    r.impacto = Math.max(r.impacto, m.vn)
    const preso = velocidade(c) < 1.5 || Math.abs(deriva(c)) > 1.2
    r.parado = preso ? r.parado + dt : 0
    if (r.parado > CONTATO.resgate) resgatarRival(p, r)
  }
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
