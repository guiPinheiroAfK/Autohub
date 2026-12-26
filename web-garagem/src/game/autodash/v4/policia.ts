// AutoDash V4 — polícia na rodovia (trafego.ts), com as regras do 2D (world/policia.ts): o nível de
// procurado é um calor de 0 a 5,99 e as estrelas são a parte inteira. Passar no radar acima do
// limite vale uma estrela; ser visto esquenta, sumir da vista por alguns segundos despista (vale
// pontos) e o calor esfria uma estrela por vez. Cada estrela traz mais viaturas, mais rápidas; o
// teto delas fica sempre abaixo do carro do jogador (fuga honesta, ADR 0008). Parado e cercado,
// está preso. As viaturas são carros com a física de sempre: desviam do trânsito, empurram e
// batem. Determinístico: nada de Math.random. Sem Three: o desenho é de render3d.ts.
import { type Ar, type Carro, type CarroDef, type Comando, deriva, novoCarro, passoCarro, velocidade } from "./carro"
import { segurarNoMuro } from "./bordas"
import { difS } from "./disputa"
import { RADARES } from "./marcos-rodovia"
import { chaoDaPista, superficie } from "./mundo"
import { type Pista, pontoLateral, projetar } from "./pista"
import { CARRO_RUA, TRANSITO, type Transito, VIAS, vAoLongo } from "./trafego"

/** Uma linha por estrela (as do 2D): viaturas, teto (km/h) e s sem ser visto para despistar. */
export const ESTRELAS = [
  { viaturas: 1, teto: 195, despiste: 3 },
  { viaturas: 2, teto: 215, despiste: 4 },
  { viaturas: 3, teto: 222, despiste: 5 },
  { viaturas: 4, teto: 228, despiste: 6 },
  { viaturas: 4, teto: 234, despiste: 7 },
] as const

export const POLICIA = {
  maxCalor: 5.99,
  /** km/h: o limite da placa e quanto o radar perdoa. */
  limite: 110, perdoa: 12,
  /** Calor do radar e de encostar numa viatura (e s entre dois encostões que contam). */
  radar: 1, encostao: 0.25, calado: 2,
  /** m em que uma viatura te vê; s sendo visto para subir uma estrela; s iniciais sem despiste. */
  visao: 140, sobe: 30, aquece: 6,
  /** s por estrela esfriando depois do despiste, e pontos por estrela ao despistar. */
  esfria: 8, bonus: 1500,
  /** m atrás do jogador em que o reforço nasce, e m de distância em que a viatura sai de cena. */
  nasce: 110, some: 420,
  /** Preso: abaixo de tantos km/h, com uma viatura a menos de tantos m, por tantos s. */
  presoKmh: 30, presoM: 13, presoS: 2.5,
  /** m antes em que o HUD avisa do radar. */
  avisa: 350,
  /** A viatura nunca passa disto abaixo da máxima do carro do jogador (km/h). */
  margem: 8,
} as const

/** A viatura: o sedã de rua com motor e pneu de perseguição. */
export const VIATURA: CarroDef = { ...CARRO_RUA, id: "viatura", nome: "Viatura", massa: 1250, mu: 1.45, cla: 1.2, cda: 0.6 }

/** Onde cada viatura quer ficar em volta do jogador: m à frente e de lado. */
const POSTOS = [{ s: -7, lado: 0 }, { s: 1, lado: 2.7 }, { s: 13, lado: 0 }, { s: -1, lado: -2.7 }] as const

export interface Viatura {
  carro: Carro
  proj: { i: number; s: number; lado: number; rumo: number }
  ativa: boolean
  lado: number
  parada: number
  freando: boolean
  impacto: number
}

export type AvisoPolicia = { tipo: "estrela" | "despistou" | "preso"; estrelas: number; pontos: number; t: number }

export interface Policia {
  calor: number
  viaturas: Viatura[]
  /** Uma viatura te vê agora; s sem ser visto; s desde que a caçada começou. */
  visto: boolean; semVer: number; cacando: boolean; cacadaT: number
  esfriaT: number
  /** s cercado e parado. */
  cerco: number
  calado: number
  sAntes: number | null
  /** O clarão do radar (s que faltam) e qual foi. */
  flash: number; radar: number
  /** Multas, despistes e o maior número de estrelas (para o resumo e os desafios). */
  multas: number; despistes: number; maxEstrelas: number
  aviso: AvisoPolicia | null
}

export const estrelasDe = (calor: number) => Math.max(0, Math.min(5, Math.floor(calor)))

export function novaPolicia(): Policia {
  const viaturas = POSTOS.map((_, k): Viatura => {
    const carro = novoCarro(VIATURA)
    carro.x = 3e6 + 60 * k; carro.y = 3e6
    return { carro, proj: { i: 0, s: 0, lado: 0, rumo: 0 }, ativa: false, lado: 0, parada: 0, freando: false, impacto: 0 }
  })
  return { calor: 0, viaturas, visto: false, semVer: 0, cacando: false, cacadaT: 0, esfriaT: 0, cerco: 0, calado: 0, sAntes: null, flash: 0, radar: 0, multas: 0, despistes: 0, maxEstrelas: 0, aviso: null }
}

function guardar(v: Viatura, k: number) {
  const c = v.carro
  c.x = 3e6 + 60 * k; c.y = 3e6; c.vx = 0; c.vy = 0; c.r = 0
  v.ativa = false; v.parada = 0; v.freando = false
}

interface Jogador { carro: Carro; proj: { i: number; s: number; lado: number; rumo: number } }

/** Soma calor; a estrela nova vira aviso e a caçada (re)começa. */
export function esquentar(pol: Policia, quanto: number, t: number) {
  const antes = estrelasDe(pol.calor)
  pol.calor = Math.min(POLICIA.maxCalor, pol.calor + quanto)
  const n = estrelasDe(pol.calor)
  if (n > 0 && !pol.cacando) { pol.cacando = true; pol.cacadaT = 0; pol.semVer = 0 }
  if (n > antes) pol.aviso = { tipo: "estrela", estrelas: n, pontos: 0, t }
  pol.maxEstrelas = Math.max(pol.maxEstrelas, n)
}

/** Encostou numa viatura: um pouco mais de calor. */
export function encostou(pol: Policia, t: number) {
  if (pol.calado > 0) return
  pol.calado = POLICIA.calado
  esquentar(pol, POLICIA.encostao, t)
}

/** Acabou a caçada sem despiste (preso ou carro destruído): todo mundo embora. */
export function encerrar(pol: Policia) {
  pol.calor = 0; pol.cacando = false; pol.visto = false; pol.cerco = 0; pol.semVer = 0
  pol.viaturas.forEach((v, k) => guardar(v, k))
}

/** O próximo radar à frente, até `POLICIA.avisa` m. */
export function proximoRadar(L: number, s: number): number | null {
  for (const r of RADARES) { const m = difS(r - s, L); if (m > 0 && m < POLICIA.avisa) return m }
  return null
}

/** m livres adiante de (s, lado) no trânsito e nos bloqueios, até 120 m, e a velocidade de quem está lá. */
function livre(tr: Transito, L: number, s: number, lado: number, larg: number): { m: number; v: number } {
  let m = 120, v = Infinity
  for (const k of tr.carros) {
    if (!k.ativo) continue
    const ds = difS(k.proj.s - s, L)
    if (ds <= -3 || ds - k.carro.def.comprimento / 2 > m) continue
    if (Math.min(Math.abs(k.proj.lado - lado), Math.abs(k.lado - lado)) > (k.carro.def.largura + larg) / 2 + 0.5) continue
    m = Math.max(0, ds - k.carro.def.comprimento / 2 - 2.5); v = Math.max(0, vAoLongo(k.carro, k.proj.rumo))
  }
  for (const b of tr.bloqueios?.lista ?? []) {
    if (Math.abs(TRANSITO.faixas[b.faixa] - lado) > 2.6) continue
    const ds = difS(b.de - s, L)
    if (ds <= -(b.ate - b.de) || ds - 4 > m) continue
    m = Math.max(0, ds - 4); v = 0
  }
  return { m, v }
}

/** Nasce atrás do jogador, na faixa mais vazia, na velocidade dele. */
function nascer(v: Viatura, tr: Transito, p: Pista, jog: Jogador, k: number, teto: number): boolean {
  const L = p.comprimento, s = ((jog.proj.s - POLICIA.nasce - 22 * k) % L + L) % L
  const f = VIAS[tr.via].mao.reduce<number>((a, b) => (livre(tr, L, s, TRANSITO.faixas[b], 2).m > livre(tr, L, s, TRANSITO.faixas[a], 2).m ? b : a), VIAS[tr.via].mao[0])
  if (livre(tr, L, s - 12, TRANSITO.faixas[f], 2).m < 30) return false
  const i = Math.round(s / L * p.n) % p.n, q = pontoLateral(p, i, TRANSITO.faixas[f]), c = v.carro
  c.x = q.x; c.y = q.y; c.psi = p.rumo[i]; c.vx = Math.max(22, Math.min(55, teto, vAoLongo(jog.carro, jog.proj.rumo))); c.vy = 0; c.r = 0; c.delta = 0; c.ax = 0; c.ay = 0
  v.proj = projetar(p, c.x, c.y, i); v.lado = TRANSITO.faixas[f]; v.ativa = true; v.parada = 0; v.impacto = 0
  return true
}

/** O piloto da viatura: vai para o posto dela em volta do jogador, desviando do trânsito. */
function pilotar(v: Viatura, k: number, tr: Transito, p: Pista, jog: Jogador, teto: number, cacando: boolean, dt: number): Comando {
  const L = p.comprimento, c = v.carro, vel = velocidade(c), posto = POSTOS[k], vJ = Math.max(0, vAoLongo(jog.carro, jog.proj.rumo))
  const falta = difS(jog.proj.s + posto.s - v.proj.s, L), maxLado = p.meia - 1.1
  // de longe só importa chegar: o posto de lado só vale perto
  const perto = Math.abs(falta) < 35
  const quer = Math.max(-maxLado, Math.min(maxLado, jog.proj.lado + (perto ? posto.lado * (jog.proj.lado * posto.lado > 0 && Math.abs(jog.proj.lado) > 4 ? -1 : 1) : 0)))
  let alvoLado = cacando ? quer : v.lado, frente = livre(tr, L, v.proj.s, alvoLado, c.def.largura)
  const precisa = 25 + vel * 0.9
  if (frente.m < precisa && frente.v < vel + 2) {
    // o caminho fechou: a faixa com mais espaço, com preferência pela mais perto
    let melhor = -Infinity
    for (const f of VIAS[tr.via].mao) {
      const l = TRANSITO.faixas[f], x = livre(tr, L, v.proj.s, l, c.def.largura), nota = x.m - 6 * Math.abs(l - v.proj.lado)
      if (nota > melhor) { melhor = nota; alvoLado = l; frente = x }
    }
  }
  v.lado += Math.max(-4.5 * dt, Math.min(4.5 * dt, alvoLado - v.lado))
  let alvo = cacando ? Math.min(teto, vJ + Math.max(-9, Math.min(22, falta * 0.55))) : Math.min(25, teto)
  // atrás de alguém: a velocidade de onde dá para frear
  if (frente.m < 120) alvo = Math.min(alvo, Math.sqrt((Number.isFinite(frente.v) ? frente.v : 0) ** 2 + 2 * 6 * Math.max(0, frente.m - 2)))
  // e a curva
  let curva = 0
  for (let m = 0; m <= 60; m += 10) curva = Math.max(curva, Math.abs(p.k[(v.proj.i + Math.round(m / L * p.n)) % p.n]))
  if (curva > 1e-4) alvo = Math.min(alvo, Math.sqrt(c.def.mu * 9.81 * 0.75 / curva))
  const i = v.proj.i, dr = c.psi + deriva(c) - p.rumo[i], eRumo = Math.atan2(Math.sin(dr), Math.cos(dr)), olhar = 7 + 0.42 * vel
  const kappa = p.k[i] - 2 * Math.sin(eRumo) / olhar - (v.proj.lado - v.lado) / (olhar * olhar)
  const gas = vel < alvo - 0.3 ? Math.max(0.25, Math.min(vel < 20 ? 0.6 : 1, (alvo - vel) * 0.35)) : 0
  const freio = vel > alvo + 0.5 ? Math.min(0.9, (vel - alvo) * 0.22) : 0
  v.freando = freio > 0.12
  return { volante: 0, angulo: Math.atan((c.def.a + c.def.b) * kappa), gas, freio, mao: false }
}

/**
 * Um passo da polícia: o radar, o calor, quem está na caçada e o cerco. `maxJog`: a máxima do
 * carro do jogador (km/h). Devolve os pontos ganhos agora (o despiste) e se o jogador foi preso.
 * Colisão é de quem chama (as viaturas entram na mesma lista dos outros).
 */
export function passoPolicia(pol: Policia, tr: Transito, p: Pista, jog: Jogador, maxJog: number, ar: Ar | null, dt: number, t: number): { pontos: number; preso: boolean } {
  const P = POLICIA, L = p.comprimento, kmh = vAoLongo(jog.carro, jog.proj.rumo) * 3.6, r = { pontos: 0, preso: false }
  pol.calado = Math.max(0, pol.calado - dt); pol.flash = Math.max(0, pol.flash - dt)
  // radar: passou por ele acima do limite
  if (pol.sAntes !== null) RADARES.forEach((x, k) => {
    const a = difS(pol.sAntes! - x, L), b = difS(jog.proj.s - x, L)
    if (!(a < 0 && b >= 0 && b - a < 15) || kmh <= P.limite + P.perdoa) return
    pol.flash = 0.5; pol.radar = k; pol.multas++
    esquentar(pol, P.radar, t)
  })
  pol.sAntes = jog.proj.s

  let n = estrelasDe(pol.calor)
  if (pol.cacando) {
    pol.cacadaT += dt
    pol.visto = pol.viaturas.some((v) => v.ativa && Math.abs(difS(v.proj.s - jog.proj.s, L)) < P.visao)
    if (pol.visto) { pol.semVer = 0; esquentar(pol, dt / P.sobe, t); n = estrelasDe(pol.calor) } else if (pol.cacadaT > P.aquece) pol.semVer += dt
    if (pol.semVer > ESTRELAS[n - 1].despiste) {
      r.pontos = P.bonus * n
      pol.cacando = false; pol.esfriaT = P.esfria; pol.despistes++; pol.semVer = 0
      pol.aviso = { tipo: "despistou", estrelas: n, pontos: r.pontos, t }
    }
  } else {
    pol.visto = false
    if (pol.calor > 0) { pol.esfriaT -= dt; if (pol.esfriaT <= 0) { pol.calor = Math.max(0, n - 1); pol.esfriaT = P.esfria } }
  }

  const nivel = n > 0 ? ESTRELAS[n - 1] : null, teto = Math.min(nivel?.teto ?? 120, maxJog - P.margem) / 3.6
  let cercado = false
  pol.viaturas.forEach((v, k) => {
    if (!v.ativa) {
      if (pol.cacando && nivel && k < nivel.viaturas && pol.semVer < 1) nascer(v, tr, p, jog, k, teto)
      return
    }
    const c = v.carro, cmd = pilotar(v, k, tr, p, jog, teto, pol.cacando, dt), fora = Math.abs(v.proj.lado) > p.meia + c.def.largura / 2
    passoCarro(c, cmd, superficie(p, v.proj, fora), dt, ar, chaoDaPista(p, v.proj, c))
    v.proj = projetar(p, c.x, c.y, v.proj.i, v.proj)
    const m = segurarNoMuro(p, c, v.proj, dt)
    if (m.proj) v.proj = m.proj
    v.impacto = Math.max(v.impacto, m.vn)
    const ds = difS(v.proj.s - jog.proj.s, L), d = Math.hypot(c.x - jog.carro.x, c.y - jog.carro.y)
    // rodou ou ficou presa: longe da vista, sai (e outra nasce atrás se a caçada segue)
    v.parada = velocidade(c) < 2 && kmh > 25 || Math.abs(deriva(c)) > 1.2 ? v.parada + dt : 0
    if (Math.abs(ds) > P.some || (v.parada > 3 && Math.abs(ds) > 60) || (!pol.cacando && Math.abs(ds) > 250)) { guardar(v, k); return }
    if (pol.cacando && d < P.presoM) cercado = true
  })
  pol.cerco = cercado && kmh < P.presoKmh ? pol.cerco + dt : 0
  if (pol.cerco >= P.presoS) { r.preso = true; pol.aviso = { tipo: "preso", estrelas: n, pontos: 0, t }; encerrar(pol) }
  return r
}

/** A viatura mais perto do jogador, para a sirene: distância (m) e lado (-1 esquerda .. 1 direita), ou null. */
export function sireneDe(pol: Policia, c: Carro): { dist: number; lado: number } | null {
  if (!pol.cacando) return null
  let r: { dist: number; lado: number } | null = null
  for (const v of pol.viaturas) {
    if (!v.ativa) continue
    const dx = v.carro.x - c.x, dy = v.carro.y - c.y, d = Math.hypot(dx, dy)
    if (!r || d < r.dist) r = { dist: d, lado: -(-Math.sin(c.psi) * dx + Math.cos(c.psi) * dy) / (d || 1) }
  }
  return r
}
