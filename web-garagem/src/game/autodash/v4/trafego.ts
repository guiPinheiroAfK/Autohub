// AutoDash V4 — trânsito: carros de rua na mesma direção, mais lentos, em três faixas
// (estudo 10-trafego.md). É o modo do AutoDash 2D que o dono gosta: passar raspando e somar
// "QUASE!" em combo, agora num circuito, com 3 voltas.
//
// Do 2D vêm as regras e os números, não o código (o motor de lá trabalha em fração de pista e
// Z): o trânsito mora em volta do jogador e é reciclado (traffic/spawner.ts:311-316), nunca
// fecha todas as faixas (spawner.ts:85-95), não nasce numa batida certa (traffic/fisica.ts:
// 99-115) e o "QUASE!" conta perto e mais rápido (spawner.ts:277-293).
//
// Da V4 vem o resto: cada carro do trânsito é um `Carro` com a física de sempre (bate, roda e
// escorrega como os rivais), guiado pelo piloto automático numa faixa; segue quem vai na
// frente com o teto da disputa (disputa.ts:551-562); entra na mesma lista de `colisoes` do
// jogador. Tudo determinístico pela semente, sem Math.random. Sem Three: o desenho é de
// trafego3d.ts.
import { type Ar, type Carro, CARRO_TESTE, type CarroDef, deriva, novoCarro, passoCarro, velocidade } from "./carro"
import { segurarNoMuro } from "./bordas"
import { difS, hashSemente } from "./disputa"
import { type Trajeto, centro, perfil } from "./linha"
import { chaoDaPista, superficie } from "./mundo"
import { type Pilotado, type Piloto, comandar } from "./piloto"
import { type Pista, pontoLateral, projetar } from "./pista"

/** Os números do trânsito (estudo 10-trafego.md). */
export const TRANSITO = {
  carros: 10,            // na pista ao mesmo tempo
  faixa: 3.5,            // m entre os centros das faixas (menos onde a pista é estreita)
  borda: 1.9,            // m entre o centro da faixa de fora e a borda do asfalto, no mínimo
  cruzeiro: [70, 110] as const, // km/h de cruzeiro, sorteado por carro
  fator: 0.7,            // fração da aderência que ele usa nas curvas (perfil da faixa)
  atras: 200,            // m: ficou mais que isto para trás, sai de cena e é reposto à frente
  longe: 1300,           // m: passou disto à frente (o jogador parou), é reposto também
  frente: [700, 900] as const, // m à frente do jogador onde reaparece (a névoa já cobre boa parte)
  janela: 120,           // m em que no máximo 2 das 3 faixas podem estar ocupadas
  folga: 3,              // m entre para-choques que ele mantém seguindo
  freada: 6,             // m/s² que ele supõe para frear atrás de alguém
  conforto: 3,           // m/s² de freio que quem chega atrás aceita ao nascer (senão é batida certa)
  olha: 90,              // m à frente que ele enxerga
  mesmaFaixa: 2.2,       // |Δlado| abaixo disto: está na frente dele
  resgate: 2.5,          // s parado ou rodado até voltar à faixa
  perto: 150,            // m do jogador: dentro disto o preso é resgatado à vista; fora, reposto
}

/** O carro de rua: o protótipo com pneu e aerodinâmica de rua (a caixa é a mesma). */
export const CARRO_RUA: CarroDef = {
  ...CARRO_TESTE, id: "trafego", nome: "Carro de rua", mu: 1.15, cla: 0.4, cda: 0.7, massa: 1300, inercia: 1850,
}

export interface CarroTransito {
  carro: Carro
  proj: { i: number; s: number; lado: number; rumo: number }
  /** 0 direita, 1 meio, 2 esquerda. */
  faixa: number
  cruzeiro: number // m/s
  cor: number      // índice de cor (trafego3d.ts)
  /** Teto de velocidade por quem vai na frente (m/s; Infinity sem ninguém). */
  teto: number
  parado: number
  impacto: number
  /** Distância ao jogador no passo anterior (o "QUASE!" conta na troca de sinal). */
  dsAntes: number | null
  /** Para medir: reposições e resgates. */
  repostos: number
  resgates: number
}

export interface Transito {
  carros: CarroTransito[]
  /** Uma linha por faixa (o centro deslocado) e o perfil de velocidade de cada uma. */
  faixas: Trajeto[]
  perfis: Float64Array[]
  lados: number[]
  semente: number
}

/** Onde ficam as três faixas nesta pista (m do centro, > 0 à esquerda). */
export function ladosDasFaixas(p: Pista): number[] {
  const f = Math.max(0, Math.min(TRANSITO.faixa, p.meia - TRANSITO.borda))
  return [-f, 0, f]
}

/** A linha de uma faixa: o centro da pista deslocado (a curvatura é a da faixa). */
function trajetoDaFaixa(p: Pista, lado: number): Trajeto {
  const c = centro(p)
  for (let i = 0; i < p.n; i++) { const q = pontoLateral(p, i, lado); c.x[i] = q.x; c.y[i] = q.y }
  c.n.fill(lado)
  return c
}

const guardadas = new Map<Pista, { faixas: Trajeto[]; perfis: Float64Array[]; lados: number[] }>()
/** As faixas e os perfis, uma vez por pista (recomeçar não recalcula). */
function faixasGuardadas(p: Pista) {
  let g = guardadas.get(p)
  if (!g) {
    const lados = ladosDasFaixas(p)
    const faixas = lados.map((l) => trajetoDaFaixa(p, l))
    g = { faixas, perfis: faixas.map((t) => perfil(t, CARRO_RUA, { fator: TRANSITO.fator })), lados }
    guardadas.set(p, g)
  }
  return g
}

// sorteio com semente (mulberry32), como a disputa
function sortear(t: Transito): number {
  let x = (t.semente = (t.semente + 0x6d2b79f5) >>> 0)
  x = Math.imul(x ^ (x >>> 15), x | 1)
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296
}

const amostra = (p: Pista, s: number) => Math.round(((s % p.comprimento) + p.comprimento) % p.comprimento / p.comprimento * p.n) % p.n

/** Velocidade ao longo da pista (m/s), de quem quer que seja. */
function vAoLongo(c: Carro, rumo: number) {
  const cp = Math.cos(c.psi), sp = Math.sin(c.psi)
  const gx = c.vx * cp - c.vy * sp, gy = c.vx * sp + c.vy * cp
  return gx * Math.cos(rumo) + gy * Math.sin(rumo)
}

/** Freio (m/s²) que falta para igualar `vF` em `folga` m (0 se não está fechando). Do 2D, em metros. */
export function freioNecessario(v: number, vF: number, folga: number): number {
  const fecha = v - vF
  return fecha <= 0 ? 0 : fecha * fecha / (2 * Math.max(0.5, folga))
}

/** Os outros que estão na pista (o jogador, e quem mais for), como o trânsito os enxerga. */
export type Outro = Pilotado

/**
 * Dá para pôr um carro na faixa `f`, em `s`, andando a `v`? Não pode encostar em ninguém, não
 * pode ser batida certa (quem fica atrás precisaria frear mais que `conforto`) e, com ele, no
 * máximo 2 das 3 faixas ficam ocupadas em `janela` m. Os outros (o jogador) contam também.
 */
export function cabe(p: Pista, t: Transito, s: number, f: number, v: number, outros: readonly Outro[] = [], sem?: CarroTransito): boolean {
  const L = p.comprimento, T = TRANSITO, lado = t.lados[f], comp = CARRO_RUA.comprimento
  const ocupadas = new Set<number>([f])
  const todos: { s: number; lado: number; v: number; comp: number; faixa: number | null }[] = []
  for (const o of t.carros) if (o !== sem) todos.push({ s: o.proj.s, lado: o.proj.lado, v: velocidade(o.carro), comp: o.carro.def.comprimento, faixa: o.faixa })
  for (const o of outros) todos.push({ s: o.proj.s, lado: o.proj.lado, v: velocidade(o.carro), comp: o.carro.def.comprimento, faixa: null })
  for (const o of todos) {
    const ds = difS(o.s - s, L) // > 0: o outro à frente do novo
    if (Math.abs(ds) < T.janela) {
      // a faixa que ele ocupa (o jogador, a mais perto)
      let fo = o.faixa ?? 0
      if (o.faixa === null) { let m = Infinity; t.lados.forEach((l, k) => { if (Math.abs(o.lado - l) < m) { m = Math.abs(o.lado - l); fo = k } }) }
      ocupadas.add(fo)
    }
    if (Math.abs(o.lado - lado) >= T.mesmaFaixa) continue
    const sep = (comp + o.comp) / 2 + T.folga
    if (Math.abs(ds) < sep + 2) return false
    if (ds > 0 ? freioNecessario(v, o.v, ds - sep) > T.conforto : freioNecessario(o.v, v, -ds - sep) > T.conforto) return false
  }
  return ocupadas.size < t.lados.length || t.lados.length < 3
}

/** Põe (ou repõe) o carro na faixa `f` em `s`, andando a `v`, de frente para a pista. */
function colocar(p: Pista, tr: Transito, k: CarroTransito, s: number, f: number, v: number) {
  const i = amostra(p, s), q = pontoLateral(p, i, tr.lados[f]), c = k.carro
  c.x = q.x; c.y = q.y; c.psi = p.rumo[i]
  c.vx = v; c.vy = 0; c.r = 0; c.delta = 0; c.ax = 0; c.ay = 0
  k.proj = projetar(p, c.x, c.y, i)
  k.faixa = f; k.parado = 0; k.teto = Infinity; k.dsAntes = null
}

/** Uma faixa e um lugar entre `de` e `ate` m à frente de `s0` onde o carro cabe, ou null. */
function lugar(p: Pista, tr: Transito, s0: number, de: number, ate: number, v: number, outros: readonly Outro[], sem?: CarroTransito) {
  for (let tent = 0; tent < 12; tent++) {
    const s = s0 + de + sortear(tr) * (ate - de)
    const f0 = Math.floor(sortear(tr) * 3)
    for (let d = 0; d < 3; d++) {
      const f = (f0 + d) % 3
      if (cabe(p, tr, ((s % p.comprimento) + p.comprimento) % p.comprimento, f, v, outros, sem)) return { s, f }
    }
  }
  return null
}

/**
 * O trânsito do começo: `n` carros espalhados à frente do jogador (de 70 m até o fim da janela
 * de reposição), já andando. A mesma semente dá o mesmo trânsito.
 */
export function novoTransito(p: Pista, semente: number, jogador: Outro, n = TRANSITO.carros): Transito {
  const g = faixasGuardadas(p)
  const tr: Transito = { carros: [], faixas: g.faixas, perfis: g.perfis, lados: g.lados, semente: hashSemente("transito", semente) }
  const T = TRANSITO, s0 = jogador.proj.s
  for (let k = 0; k < n; k++) {
    const kmh = T.cruzeiro[0] + sortear(tr) * (T.cruzeiro[1] - T.cruzeiro[0])
    const ct: CarroTransito = {
      carro: novoCarro(CARRO_RUA), proj: { i: 0, s: 0, lado: 0, rumo: 0 }, faixa: 1, cruzeiro: kmh / 3.6, cor: Math.floor(sortear(tr) * 8),
      teto: Infinity, parado: 0, impacto: 0, dsAntes: null, repostos: 0, resgates: 0,
    }
    // em fatias da janela, para não amontoar
    const fatia = (T.frente[1] - 70) / n
    const l = lugar(p, tr, s0, 70 + k * fatia, 70 + (k + 1) * fatia, 0.8 * ct.cruzeiro, [jogador])
      ?? lugar(p, tr, s0, 70, T.frente[1], 0.8 * ct.cruzeiro, [jogador])
    if (!l) continue
    tr.carros.push(ct)
    colocar(p, tr, ct, l.s, l.f, Math.min(0.8 * ct.cruzeiro, g.perfis[l.f][amostra(p, l.s)]))
  }
  return tr
}

/** O teto de quem vai na frente na mesma faixa (a conta da disputa, disputa.ts:551-562). */
function tetoDaFrente(p: Pista, k: CarroTransito, carros: readonly CarroTransito[], outros: readonly Outro[]): number {
  const L = p.comprimento, T = TRANSITO, lado = k.proj.lado, comp = k.carro.def.comprimento
  let teto = Infinity
  const ver = (o: Pilotado) => {
    if (o.carro === k.carro) return
    const ds = difS(o.proj.s - k.proj.s, L)
    if (ds <= 0 || ds > T.olha || Math.abs(o.proj.lado - lado) >= T.mesmaFaixa) return
    const gap = ds - (comp + o.carro.def.comprimento) / 2 - T.folga
    const vF = Math.max(0, vAoLongo(o.carro, o.proj.rumo))
    teto = Math.min(teto, gap > 0 ? Math.sqrt(vF * vF + 2 * T.freada * gap) : Math.max(0, vF - 2))
  }
  for (const o of carros) ver(o)
  for (const o of outros) ver(o)
  // trava de pista cheia (a do 2D, ADR 0008 "pista cheia"): se as outras duas faixas já têm
  // carro do trânsito logo à frente, quem chega por trás segura e fica a meia janela deles,
  // senão as três faixas fecham e o jogador fica sem passagem
  let vMin = Infinity, dMin = Infinity
  const faixas = new Set<number>()
  for (const o of carros) {
    if (o === k || o.faixa === k.faixa) continue
    const ds = difS(o.proj.s - k.proj.s, L)
    if (ds <= -comp || ds > T.janela) continue
    faixas.add(o.faixa)
    vMin = Math.min(vMin, Math.max(0, vAoLongo(o.carro, o.proj.rumo)))
    dMin = Math.min(dMin, ds)
  }
  if (faixas.size >= 2) {
    const gap = dMin - T.janela / 2
    teto = Math.min(teto, gap > 0 ? Math.sqrt(vMin * vMin + 2 * T.freada * gap) : Math.max(0, vMin - 2))
  }
  return teto
}

/**
 * Um passo de física do trânsito: cada carro segue a sua faixa no cruzeiro (o perfil da faixa
 * na curva, o teto atrás de alguém), bate no muro como os rivais e, preso, volta à faixa. Quem
 * ficou longe do jogador (o primeiro de `outros`) é reposto à frente. Colisão entre carros é
 * de quem chama (colisoes, com o jogador na lista).
 */
export function passoTransito(tr: Transito, p: Pista, ar: Ar | null, dt: number, outros: readonly Outro[]) {
  const T = TRANSITO, L = p.comprimento, jog = outros[0]
  for (const k of tr.carros) {
    const c = k.carro, f = k.faixa, perf = tr.perfis[f]
    k.teto = tetoDaFrente(p, k, tr.carros, outros)
    const piloto: Piloto = { trajeto: tr.faixas[f], alvo: (_w, i) => Math.min(k.cruzeiro, perf[i], k.teto) }
    const grama = Math.abs(k.proj.lado) > p.meia + c.def.largura / 2
    passoCarro(c, comandar(k, piloto), superficie(p, k.proj, grama), dt, ar, chaoDaPista(p, k.proj, c))
    k.proj = projetar(p, c.x, c.y, k.proj.i)
    const m = segurarNoMuro(p, c, k.proj, dt)
    if (m.proj) k.proj = m.proj
    k.impacto = Math.max(k.impacto, m.vn)
    const preso = velocidade(c) < 1.5 && k.teto > 3 || Math.abs(deriva(c)) > 1.2
    k.parado = preso ? k.parado + dt : 0
    if (!jog) continue
    const ds = difS(k.proj.s - jog.proj.s, L)
    // ficou para trás (ou longe demais à frente): sai de cena e reaparece adiante
    const longe = ds < -T.atras || ds > T.longe
    const resgatar = k.parado > T.resgate
    if (longe || (resgatar && Math.abs(ds) > T.perto)) {
      const l = lugar(p, tr, jog.proj.s, T.frente[0], T.frente[1], 0.8 * k.cruzeiro, outros, k)
      if (l) { colocar(p, tr, k, l.s, l.f, Math.min(0.8 * k.cruzeiro, tr.perfis[l.f][amostra(p, l.s)])); k.repostos++ }
    } else if (resgatar) {
      // preso à vista: volta à faixa um pouco adiante, parado, se ninguém vem atrás
      const s = k.proj.s + 8
      if (cabe(p, tr, ((s % L) + L) % L, k.faixa, 0, outros, k) && livreAtras(p, s, k, tr, outros)) { colocar(p, tr, k, s, k.faixa, 0); k.resgates++ }
    }
  }
}

function livreAtras(p: Pista, s: number, k: CarroTransito, tr: Transito, outros: readonly Outro[]) {
  const L = p.comprimento
  for (const o of [...tr.carros, ...outros]) {
    if (o.carro === k.carro) continue
    const ds = difS(o.proj.s - s, L)
    if (ds < 8 && ds > -40) return false
  }
  return true
}

// ---------- placar: "QUASE!" em combo (a regra do 2D, spawner.ts:277-293, em metros) ----------

export const PLACAR = {
  folga: 1.0,       // m entre as laterais, no máximo, para contar QUASE
  dv: 15 / 3.6,     // m/s mais rápido que ele, no mínimo
  base: 200,        // pontos × (1 + combo)
  comboMax: 7,
  janela: 5,        // s para o próximo QUASE manter o combo
  voltas: 3,
}

export interface Placar {
  pontos: number
  combo: number
  comboT: number
  maiorCombo: number
  quase: number
  passou: number
  batidas: number
  /** Voltas fechadas (a prova acaba em PLACAR.voltas) e o tempo de cada uma. */
  voltas: number[]
  fim: boolean
  /** O último QUASE (para o HUD mostrar "+400 x2" por um instante). */
  ultimo: { pontos: number; mult: number; t: number } | null
}

export const novoPlacar = (): Placar => ({ pontos: 0, combo: 0, comboT: 0, maiorCombo: 0, quase: 0, passou: 0, batidas: 0, voltas: [], fim: false, ultimo: null })

/** O combo acabou (toque, batida, muro ou grama). */
export function perderCombo(pl: Placar) { pl.combo = 0; pl.comboT = 0 }

/**
 * Um passo do placar: conta quem o jogador acabou de passar (a distância ao longo da pista
 * trocou de sinal) e dá o QUASE para quem passou perto e mais rápido. `t` é o relógio do
 * mundo (para o HUD).
 */
export function passoPlacar(pl: Placar, tr: Transito, jog: Outro, p: Pista, dt: number, t: number) {
  if (pl.comboT > 0) { pl.comboT -= dt; if (pl.comboT <= 0) perderCombo(pl) }
  const L = p.comprimento, vJ = vAoLongo(jog.carro, jog.proj.rumo)
  for (const k of tr.carros) {
    const ds = difS(k.proj.s - jog.proj.s, L)
    const antes = k.dsAntes
    k.dsAntes = ds
    // a troca de sinal tem de ser perto (reposição e volta da pista não contam)
    if (pl.fim || antes === null || !(antes > 0 && ds <= 0) || antes - ds > 10) continue
    pl.passou++
    const folga = Math.abs(jog.proj.lado - k.proj.lado) - (jog.carro.def.largura + k.carro.def.largura) / 2
    if (folga >= PLACAR.folga || vJ - vAoLongo(k.carro, k.proj.rumo) < PLACAR.dv) continue
    pl.combo = Math.min(PLACAR.comboMax, pl.combo + 1)
    pl.comboT = PLACAR.janela
    pl.maiorCombo = Math.max(pl.maiorCombo, pl.combo)
    const mult = 1 + pl.combo, pts = PLACAR.base * mult
    pl.pontos += pts
    pl.quase++
    pl.ultimo = { pontos: pts, mult, t }
  }
}

/** Fechou uma volta: na última, a prova acaba (o placar congela). */
export function fecharVoltaPlacar(pl: Placar, tempo: number) {
  if (pl.fim) return
  pl.voltas.push(tempo)
  if (pl.voltas.length >= PLACAR.voltas) { pl.fim = true; perderCombo(pl) }
}

/** O que fica salvo do melhor placar. */
export interface RecordeTransito { pontos: number; tempo: number; quase: number; combo: number }

export function resumo(pl: Placar): RecordeTransito {
  return { pontos: pl.pontos, tempo: pl.voltas.reduce((a, b) => a + b, 0), quase: pl.quase, combo: pl.maiorCombo }
}

/** O recorde salvo, se for válido. */
export function lerRecordeTransito(txt: string | null): RecordeTransito | null {
  try {
    const r = JSON.parse(txt ?? "null") as RecordeTransito | null
    return r && Number.isFinite(r.pontos) && Number.isFinite(r.tempo) ? r : null
  } catch { return null }
}
