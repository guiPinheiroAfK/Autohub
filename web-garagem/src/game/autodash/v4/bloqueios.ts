// AutoDash V4 — obras e acidentes na rodovia (trafego.ts; as obras são as do 2D, world/obra.ts):
// uma faixa fechada por um trecho, com placas antes, funil de cones, seta luminosa e máquina; ou
// um carro quebrado (ou dois batidos) parado na faixa, com o alerta ligado e o triângulo antes.
// São três por vez em lugares escolhidos da estrada e, quando o jogador passa, o que ficou para
// trás vai para outro lugar adiante. O trânsito sai da faixa fechada antes. O que é sólido (o
// carreto da seta, a máquina e os carros parados) é um `Carro` de muito peso na lista de colisões;
// cone e triângulo só voam. Sem Three: o desenho é de bloqueios3d.ts.
import { type Carro, CARRO_TESTE, type CarroDef, novoCarro } from "./carro"
import { difS } from "./disputa"
import { type Pista, pontoLateral } from "./pista"

export type TipoBloqueio = "obra" | "quebrado" | "acidente"

export interface Cone {
  s: number; lado: number
  /** Derrubado: s desde a pancada, e a velocidade (ao longo e de lado) com que saiu. */
  caiu: { t: number; v: number; vl: number } | null
}

export interface Bloqueio {
  tipo: TipoBloqueio
  /** Trecho fechado (m da largada) e a faixa (TRANSITO.faixas). */
  de: number; ate: number; faixa: number
  cones: Cone[]
  /** Cresce quando ele muda de lugar (o desenho refaz as placas). */
  versao: number
}

export const BLOQUEIO = {
  quantos: 3,
  /** Onde podem aparecer (m): longe do túnel, da ponte, do viaduto e dos radares. */
  lugares: [980, 1850, 2500, 3900, 4750, 5900, 6750, 7350, 8850, 9350],
  /** m de faixa fechada e do funil de cones antes; m entre cones da divisa. */
  obra: 170, funil: 45, passo: 12,
  parado: 8,
  /** m antes em que ficam as placas e em que o HUD avisa. */
  placas: [400, 180], avisa: 420,
  /** m antes em que o trânsito começa a sair da faixa, e em que ninguém mais entra nela. */
  sai: 280, ninguem: 200,
  /** m entre dois bloqueios, e atrás do jogador para ele ir para outro lugar. */
  espaco: 800, atras: 260,
  /** m adiante em que o reposto pode nascer (nunca à vista). */
  novo: [2200, 8200],
} as const

/** Caixas dos sólidos (a física é a de sempre, com peso de muro). */
const solido = (id: string, comprimento: number, largura: number): CarroDef => ({ ...CARRO_TESTE, id, nome: id, massa: 60000, inercia: 400000, comprimento, largura })
export const SETA_DEF = solido("seta", 4.2, 2.2), MAQUINA_DEF = solido("maquina", 6, 2.4), PARADO_DEF = solido("parado", CARRO_TESTE.comprimento, CARRO_TESTE.largura)

/** Os dois sólidos de cada bloqueio: m a partir de `de`, m do centro da faixa para fora da estrada e torto (rad). */
export function solidosDo(tipo: TipoBloqueio): { def: CarroDef; m: number; lado: number; torto: number }[] {
  if (tipo === "obra") return [{ def: SETA_DEF, m: 3, lado: 0.2, torto: 0 }, { def: MAQUINA_DEF, m: 95, lado: 0.5, torto: 0.1 }]
  if (tipo === "quebrado") return [{ def: PARADO_DEF, m: 4, lado: 0.5, torto: 0.05 }]
  return [{ def: PARADO_DEF, m: 2, lado: 0.9, torto: 0.6 }, { def: PARADO_DEF, m: 8, lado: 0.5, torto: -0.3 }]
}

export interface Bloqueios {
  lista: Bloqueio[]
  /** Dois por bloqueio, sempre na mesma ordem (a colisão guarda o contato por índice). */
  solidos: Carro[]
}

const LONGE = 2e6
const dentro = (s: number, L: number) => ((s % L) + L) % L

/** Os cones do bloqueio: o funil da borda até a divisa das faixas e a divisa toda (a obra), ou só o triângulo. */
function conesDo(tipo: TipoBloqueio, de: number, ate: number, centro: number, meia: number): Cone[] {
  const B = BLOQUEIO, c: Cone[] = [], por = (s: number, lado: number) => c.push({ s, lado, caiu: null }), fora = Math.sign(centro)
  if (tipo !== "obra") { por(de - 35, centro); for (let k = 1; k <= 3; k++) por(de - 8 * k + 4, centro + fora * (k - 2) * 0.9); return c }
  const borda = fora * (meia - 0.3), divisa = centro - fora * 1.75
  for (let k = 0; k <= 6; k++) por(de - B.funil * (1 - k / 6), borda + (divisa - borda) * (k / 6))
  for (let s = de + B.passo; s <= ate; s += B.passo) por(s, divisa)
  return c
}

/** Põe o bloqueio `k` em `de`, com os sólidos no lugar. */
function colocar(b: Bloqueios, k: number, p: Pista, tipo: TipoBloqueio, de: number, faixa: number, centro: number) {
  const ate = de + (tipo === "obra" ? BLOQUEIO.obra : BLOQUEIO.parado), antes = b.lista[k]
  b.lista[k] = { tipo, de, ate, faixa, cones: conesDo(tipo, de, ate, centro, p.meia), versao: (antes?.versao ?? 0) + 1 }
  const ss = solidosDo(tipo)
  for (let n = 0; n < 2; n++) {
    const c = b.solidos[2 * k + n] ??= novoCarro(PARADO_DEF), x = ss[n]
    if (!x) { c.x = LONGE + 40 * (2 * k + n); c.y = LONGE; continue }
    const i = Math.round(dentro(de + x.m, p.comprimento) / p.comprimento * p.n) % p.n, fora = Math.sign(centro), q = pontoLateral(p, i, centro + fora * x.lado)
    c.def = x.def; c.x = q.x; c.y = q.y; c.psi = p.rumo[i] + fora * x.torto
  }
  firmar(b)
}

/** Sólido não anda: zera o que a colisão empurrou (o peso já segura a posição). */
export function firmar(b: Bloqueios) { for (const c of b.solidos) { c.vx = 0; c.vy = 0; c.r = 0 } }

/** Onde cabe um bloqueio novo, entre `a` e `z` m adiante de `s0`, longe dos outros. */
function escolher(b: Bloqueios, p: Pista, s0: number, a: number, z: number, sorteio: () => number, menos = -1): number | null {
  const L = p.comprimento
  const livres = BLOQUEIO.lugares.filter((s) => {
    const d = dentro(s - s0, L)
    return d >= a && d <= z && b.lista.every((o, k) => k === menos || Math.abs(difS(o.de - s, L)) >= BLOQUEIO.espaco)
  })
  return livres.length ? livres[Math.floor(sorteio() * livres.length)] : null
}

const sortearTipo = (x: number): TipoBloqueio => (x < 0.55 ? "obra" : x < 0.82 ? "quebrado" : "acidente")
/** Na mão dupla só a da direita fecha; na expressa, também a da esquerda. */
const sortearFaixa = (mao: readonly number[], x: number) => (mao.length > 2 && x < 0.35 ? mao[mao.length - 1] : mao[0])

export function novosBloqueios(p: Pista, s0: number, mao: readonly number[], faixas: readonly number[], sorteio: () => number): Bloqueios {
  const b: Bloqueios = { lista: [], solidos: [] }
  for (let k = 0; k < BLOQUEIO.quantos; k++) {
    const de = escolher(b, p, s0, 700, p.comprimento - 900, sorteio)
    if (de === null) break
    const f = sortearFaixa(mao, sorteio())
    // o primeiro é sempre obra: a regra mais clara de ler
    colocar(b, k, p, k === 0 ? "obra" : sortearTipo(sorteio()), de, f, faixas[f])
  }
  return b
}

/** A faixa `f` está fechada em `s`, contando `antes` m antes do começo? Devolve a distância até ele (< 0: dentro), ou null. */
export function fechadaEm(b: Bloqueios | null, L: number, s: number, f: number, antes: number): number | null {
  if (!b) return null
  for (const o of b.lista) {
    if (o.faixa !== f) continue
    const d = difS(o.de - s, L)
    if (d <= antes && d >= -(o.ate - o.de + 8)) return d
  }
  return null
}

/** O próximo bloqueio à frente, até `avisa` m (para o HUD). */
export function proximoBloqueio(b: Bloqueios, L: number, s: number): { b: Bloqueio; m: number } | null {
  let r: { b: Bloqueio; m: number } | null = null
  for (const o of b.lista) {
    const m = difS(o.de - s, L)
    if (m > 0 && m < BLOQUEIO.avisa && (!r || m < r.m)) r = { b: o, m }
  }
  return r
}

/**
 * Um passo: o que ficou para trás muda de lugar, os cones caídos andam no tempo, e os que o
 * carro do jogador derruba caem. Devolve quantos caíram agora.
 */
export function passoBloqueios(b: Bloqueios, p: Pista, jog: { carro: Carro; proj: { s: number; lado: number; rumo: number } }, mao: readonly number[], faixas: readonly number[], sorteio: () => number, dt: number): number {
  const L = p.comprimento, c = jog.carro
  let caidos = 0
  for (let k = 0; k < b.lista.length; k++) {
    const o = b.lista[k], d = difS(o.de - jog.proj.s, L)
    for (const x of o.cones) if (x.caiu) x.caiu.t += dt
    if (d < -(o.ate - o.de) - BLOQUEIO.atras) {
      const de = escolher(b, p, jog.proj.s, BLOQUEIO.novo[0], BLOQUEIO.novo[1], sorteio, k)
      if (de !== null) { const f = sortearFaixa(mao, sorteio()); colocar(b, k, p, sortearTipo(sorteio()), de, f, faixas[f]) }
      continue
    }
    if (d > BLOQUEIO.funil + 10 || d < -(o.ate - o.de) - 5) continue
    for (const x of o.cones) {
      if (x.caiu) continue
      const ds = difS(x.s - jog.proj.s, L), dl = x.lado - jog.proj.lado
      if (Math.abs(ds) > c.def.comprimento / 2 + 0.2 || Math.abs(dl) > c.def.largura / 2 + 0.2) continue
      const v = Math.hypot(c.vx, c.vy)
      if (v < 1) continue
      x.caiu = { t: 0, v: v * 0.75, vl: (Math.sign(dl) || 1) * (1 + v * 0.06) }
      caidos++
    }
  }
  return caidos
}
