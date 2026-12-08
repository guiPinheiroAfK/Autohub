// AutoDash V4 — Trânsito na rodovia (dono, 08/12: "o modo de trânsito tá bem ruim, não passa
// nenhuma sensação… tem trânsito no meio de uma pista de track???? Tinha que literalmente seguir
// a lógica do AutoDash 1"). É o modo do AutoDash 2D, agora com a física da V4:
// - uma rodovia própria de mão dupla, fora das pistas do lobby: duas faixas na sua mão, duas na
//   contramão, com carros, caminhões e ônibus nas duas;
// - corrida sem fim: os pontos sobem com a velocidade (a conta do 2D, sim/update.ts:290) e cada
//   "QUASE!" (passar raspando e mais rápido, traffic/spawner.ts:277-293) soma em combo de até x8;
// - na contramão tudo vale o dobro;
// - o trânsito fica mais bravo com os pontos (traffic/intensidade.ts): mais carros, mais
//   caminhões e ônibus, mais trocas de faixa, em estágios avisados na tela;
// - a batida de verdade acaba a corrida (modes/solo.ts `crash`); o toque leve só zera o combo.
//
// Do 2D vêm as regras e os números: o trânsito mora em volta do jogador e é reciclado, as duas
// faixas da sua mão nunca fecham juntas (traffic/faixas.ts), ninguém nasce numa batida certa
// (traffic/fisica.ts) e dois da contramão nunca vêm lado a lado (world/zones.ts:84). Da V4 vem o
// resto: cada veículo é um `Carro` com a física de sempre (bate, roda e escorrega) e entra na
// mesma lista de `colisoes` do jogador. Tudo determinístico pela semente, sem Math.random. Sem
// Three: o desenho é de trafego3d.ts.
import { type Ar, type Carro, CARRO_TESTE, type CarroDef, type Comando, deriva, novoCarro, passoCarro, velocidade } from "./carro"
import { segurarNoMuro } from "./bordas"
import { difS, hashSemente } from "./disputa"
import { chaoDaPista, superficie } from "./mundo"
import type { Pilotado } from "./piloto"
import { type Pista, type PistaDef, pontoLateral, projetar } from "./pista"

/**
 * A rodovia: ~9,8 km de curvas abertas (raio de 520 m para cima) e retas longas, 16 m de
 * asfalto (quatro faixas de 3,5 m e o acostamento) e o guard-rail a 3 m. Fica fora de PISTAS,
 * como a reta de arrancada.
 */
export const PISTA_RODOVIA: PistaDef = {
  id: "rodovia",
  nome: "Rodovia",
  largura: 16,
  grama: 3,
  ambiente: "rodovia",
  pecas: [
    { tipo: "reta", m: 1500, nome: "Reta da Saída" },
    { tipo: "arco", raio: 700, graus: 60, nome: "Curva do Posto" },
    { tipo: "arco", raio: 520, graus: -30, nome: "Esse da Serra" },
    { tipo: "arco", raio: 600, graus: 60 },
    { tipo: "reta", m: 400, nome: "Reta da Ponte" },
    { tipo: "arco", raio: 700, graus: 90, nome: "Curva Longa" },
    { tipo: "reta", m: 0, livre: true, nome: "Reta do Viaduto" },
    { tipo: "arco", raio: 650, graus: 70, nome: "Curva da Represa" },
    { tipo: "reta", m: 0, livre: true, nome: "Reta da Represa" },
    { tipo: "arco", raio: 900, graus: -25, nome: "Contracurva" },
    { tipo: "arco", raio: 700, graus: 135, nome: "Retorno" },
    { tipo: "reta", m: 300 },
  ],
}

export type TipoVeiculo = "carro" | "caminhao" | "onibus"

/** Os números do trânsito. */
export const TRANSITO = {
  /** m do centro de cada faixa (> 0 à esquerda): 0 e 1 são a sua mão, 2 e 3 a contramão. */
  faixas: [-5.25, -1.75, 1.75, 5.25] as const,
  /** Quantos na sua mão e na contramão, do trânsito calmo ao caótico. */
  mao: [9, 20] as const,
  contramao: [3, 7] as const,
  /** km/h de cruzeiro por tipo (na contramão também). */
  cruzeiro: { carro: [75, 115], caminhao: [62, 82], onibus: [70, 92] } as const satisfies Record<TipoVeiculo, readonly [number, number]>,
  /** Chance de caminhão e de ônibus, do calmo ao caótico (o resto é carro). */
  caminhao: [0.1, 0.32] as const,
  onibus: [0.04, 0.12] as const,
  /** m: na sua mão, ficou mais que `atras` para trás ou passou de `longe` à frente, é reposto adiante. */
  atras: 220,
  longe: 1400,
  frente: [650, 1000] as const,
  /** Contramão: some `contraAtras` m depois de passar por você e volta `contraFrente` adiante. */
  contraAtras: 80,
  contraFrente: [850, 1300] as const,
  /** m em que as duas faixas da sua mão nunca ficam ocupadas juntas (sempre sobra passagem). */
  janela: 70,
  /** m adiante do jogador em que dois da sua mão não andam lado a lado (a trava de pista cheia). */
  trava: 900,
  /** m: dois da contramão nunca a menos disto um do outro (nem lado a lado). */
  contraEspaco: 90,
  folga: 4,          // m entre para-choques seguindo alguém
  freada: 5,         // m/s² que ele supõe para frear atrás de alguém
  conforto: 3,       // m/s² de freio que quem chega atrás aceita ao nascer (senão é batida certa)
  olha: 140,         // m à frente que ele enxerga
  mesmaFaixa: 1.9,   // |Δlado| abaixo disto: mesma faixa
  resgate: 3,        // s parado ou rodado até sumir (longe do jogador)
  perto: 150,        // m do jogador: dentro disto o batido fica na pista, de obstáculo
  /** Troca de faixa na sua mão: vezes por minuto por carro (calmo ao caótico) e s que leva. */
  troca: [0.6, 2.4] as const,
  trocaDura: 3,
  assenta: 2,
  /** Não troca para a faixa do jogador se ele vem a menos disto atrás (m). */
  trocaJogador: 45,
}

/** O carro de rua: o protótipo com pneu e aerodinâmica de rua (a caixa é a mesma). */
export const CARRO_RUA: CarroDef = {
  ...CARRO_TESTE, id: "trafego", nome: "Carro de rua", mu: 1.15, cla: 0.4, cda: 0.7, massa: 1300, inercia: 1850,
}

/** O caminhão: cavalo e baú, pesado, alto e de freio fraco. */
export const CAMINHAO: CarroDef = {
  ...CARRO_RUA, id: "caminhao", nome: "Caminhão", massa: 9000, inercia: 75000, a: 3.4, b: 2.6, altura: 0.9,
  mu: 0.95, cda: 5.5, cla: 0, freio: 0.7, esterco: 0.6, largura: 2.5, comprimento: 10,
}

/** O ônibus: comprido, pesado, de freio fraco. */
export const ONIBUS: CarroDef = {
  ...CARRO_RUA, id: "onibus", nome: "Ônibus", massa: 12000, inercia: 150000, a: 3.8, b: 3.2, altura: 0.9,
  mu: 0.95, cda: 6, cla: 0, freio: 0.7, esterco: 0.6, largura: 2.55, comprimento: 12,
}

export const DEFS: Record<TipoVeiculo, CarroDef> = { carro: CARRO_RUA, caminhao: CAMINHAO, onibus: ONIBUS }

export interface CarroTransito {
  carro: Carro
  tipo: TipoVeiculo
  proj: { i: number; s: number; lado: number; rumo: number }
  /** Na pista agora (os de reserva esperam a intensidade subir, longe de tudo). */
  ativo: boolean
  /** Faixa (0..3) e o lado (m) que ele segue agora (anda de uma faixa a outra na troca). */
  faixa: number
  lado: number
  /** Troca de faixa em curso: de onde saiu e quanto falta (s). */
  troca: { de: number; resta: number } | null
  cruzeiro: number // m/s
  cor: number      // índice de cor (trafego3d.ts)
  /** Teto de velocidade por quem vai na frente (m/s; Infinity sem ninguém). */
  teto: number
  parado: number
  impacto: number
  /** Distância ao jogador no passo anterior (o "QUASE!" conta na troca de sinal). */
  dsAntes: number | null
  /** Para medir: reposições. */
  repostos: number
}

export interface Transito {
  carros: CarroTransito[]
  semente: number
  /** 0..1: o trânsito do calmo ao caótico (pelos pontos). */
  intensidade: number
}

/** +1 na sua mão (a pista andando para a frente), -1 na contramão. */
export const sentidoDa = (f: number) => (f < 2 ? 1 : -1)
const mistura = (par: readonly [number, number], x: number) => par[0] + (par[1] - par[0]) * x

// sorteio com semente (mulberry32), como a disputa
function sortear(t: Transito): number {
  let x = (t.semente = (t.semente + 0x6d2b79f5) >>> 0)
  x = Math.imul(x ^ (x >>> 15), x | 1)
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296
}

const amostra = (p: Pista, s: number) => Math.round(((s % p.comprimento) + p.comprimento) % p.comprimento / p.comprimento * p.n) % p.n

/** Velocidade ao longo da pista (m/s; negativa andando ao contrário), de quem quer que seja. */
export function vAoLongo(c: Carro, rumo: number) {
  const cp = Math.cos(c.psi), sp = Math.sin(c.psi)
  const gx = c.vx * cp - c.vy * sp, gy = c.vx * sp + c.vy * cp
  return gx * Math.cos(rumo) + gy * Math.sin(rumo)
}

/** Freio (m/s²) que falta para igualar `vF` em `folga` m (0 se não está fechando). Do 2D, em metros. */
export function freioNecessario(v: number, vF: number, folga: number): number {
  const fecha = v - vF
  return fecha <= 0 ? 0 : fecha * fecha / (2 * Math.max(0.5, folga))
}

/** Os outros que estão na pista (o jogador), como o trânsito os enxerga. */
export type Outro = Pilotado

/** A faixa mais perto de `lado`. */
export function faixaDe(lado: number): number {
  let f = 0
  TRANSITO.faixas.forEach((l, k) => { if (Math.abs(lado - l) < Math.abs(lado - TRANSITO.faixas[f])) f = k })
  return f
}

interface Corpo { s: number; lado: number; v: number; comp: number; faixa: number }
function corpos(t: Transito, outros: readonly Outro[], sem?: CarroTransito): Corpo[] {
  const r: Corpo[] = []
  for (const o of t.carros) if (o !== sem && o.ativo) r.push({ s: o.proj.s, lado: o.proj.lado, v: vAoLongo(o.carro, o.proj.rumo), comp: o.carro.def.comprimento, faixa: o.faixa })
  for (const o of outros) r.push({ s: o.proj.s, lado: o.proj.lado, v: vAoLongo(o.carro, o.proj.rumo), comp: o.carro.def.comprimento, faixa: faixaDe(o.proj.lado) })
  return r
}

/**
 * Dá para pôr um veículo de comprimento `comp` na faixa `f`, em `s`, andando a `v` m/s no
 * sentido dela? Não encosta em ninguém, não é batida certa (quem fica atrás precisaria frear
 * mais que `conforto`), na sua mão não fecha as duas faixas em `janela` m e na contramão não
 * fica a menos de `contraEspaco` m de outro da contramão.
 */
export function cabe(p: Pista, t: Transito, s: number, f: number, v: number, comp: number, outros: readonly Outro[] = [], sem?: CarroTransito): boolean {
  const T = TRANSITO, L = p.comprimento, lado = T.faixas[f], sen = sentidoDa(f)
  const ocupadas = new Set<number>([f])
  for (const o of corpos(t, outros, sem)) {
    const ds = difS(o.s - s, L) // > 0: o outro adiante na pista
    if (sen < 0) {
      if (sentidoDa(o.faixa) < 0 && Math.abs(ds) < T.contraEspaco) return false
      if (Math.abs(o.lado - lado) < T.mesmaFaixa && Math.abs(ds) < (comp + o.comp) / 2 + 30) return false
      continue
    }
    if (sentidoDa(o.faixa) > 0 && Math.abs(ds) < T.janela) ocupadas.add(o.faixa)
    if (Math.abs(o.lado - lado) >= T.mesmaFaixa) continue
    const sep = (comp + o.comp) / 2 + T.folga
    if (Math.abs(ds) < sep + 2) return false
    if (ds > 0 ? freioNecessario(v, o.v, ds - sep) > T.conforto : freioNecessario(o.v, v, -ds - sep) > T.conforto) return false
  }
  return sen < 0 || !(ocupadas.has(0) && ocupadas.has(1))
}

/** Põe (ou repõe) o veículo na faixa `f` em `s`, andando a `v` m/s no sentido dela. */
function colocar(p: Pista, k: CarroTransito, s: number, f: number, v: number) {
  const i = amostra(p, s), q = pontoLateral(p, i, TRANSITO.faixas[f]), c = k.carro
  c.x = q.x; c.y = q.y; c.psi = p.rumo[i] + (sentidoDa(f) < 0 ? Math.PI : 0)
  c.vx = v; c.vy = 0; c.r = 0; c.delta = 0; c.ax = 0; c.ay = 0
  k.proj = projetar(p, c.x, c.y, i)
  k.faixa = f; k.lado = TRANSITO.faixas[f]; k.troca = null; k.parado = 0; k.teto = Infinity; k.dsAntes = null; k.ativo = true
}

/** Tira o veículo da pista (reserva): longe de tudo e parado. */
function guardar(k: CarroTransito, n: number) {
  const c = k.carro
  c.x = 1e6 + n * 50; c.y = 1e6; c.vx = 0; c.vy = 0; c.r = 0
  k.ativo = false; k.dsAntes = null; k.troca = null
}

/** Sorteia o tipo pela intensidade e troca a física do veículo se mudou. */
function sortearTipo(t: Transito, k: CarroTransito) {
  const T = TRANSITO, x = sortear(t), cam = mistura(T.caminhao, t.intensidade), oni = mistura(T.onibus, t.intensidade)
  const tipo: TipoVeiculo = x < cam ? "caminhao" : x < cam + oni ? "onibus" : "carro"
  if (tipo !== k.tipo) { const antes = k.carro; k.carro = novoCarro(DEFS[tipo]); k.carro.x = antes.x; k.carro.y = antes.y }
  k.tipo = tipo
  const [a, b] = T.cruzeiro[tipo]
  k.cruzeiro = (a + sortear(t) * (b - a)) / 3.6
  k.cor = Math.floor(sortear(t) * 8)
}

/** Um lugar entre `de` e `ate` m à frente do jogador, numa das `faixas`, onde o veículo cabe. */
function lugar(p: Pista, t: Transito, s0: number, de: number, ate: number, faixas: readonly number[], k: CarroTransito, outros: readonly Outro[]) {
  for (let tent = 0; tent < 12; tent++) {
    const s = s0 + de + sortear(t) * (ate - de)
    const f0 = Math.floor(sortear(t) * faixas.length)
    for (let d = 0; d < faixas.length; d++) {
      const f = faixas[(f0 + d) % faixas.length], v = 0.85 * k.cruzeiro
      if (cabe(p, t, ((s % p.comprimento) + p.comprimento) % p.comprimento, f, v, k.carro.def.comprimento, outros, k)) return { s, f, v }
    }
  }
  return null
}

const MAO = [0, 1] as const, CONTRA = [2, 3] as const

/** Repõe `k` adiante do jogador, na mão dele ou na contramão (null: não coube agora). */
function repor(p: Pista, t: Transito, k: CarroTransito, contra: boolean, s0: number, outros: readonly Outro[], de?: number, ate?: number) {
  const T = TRANSITO
  sortearTipo(t, k)
  const [a, b] = contra ? T.contraFrente : T.frente
  const l = lugar(p, t, s0, de ?? a, ate ?? b, contra ? CONTRA : MAO, k, outros)
  if (!l) return false
  colocar(p, k, l.s, l.f, l.v)
  k.repostos++
  return true
}

/** Quantos devem estar na pista agora, na sua mão e na contramão. */
export function quantos(intensidade: number) {
  return { mao: Math.round(mistura(TRANSITO.mao, intensidade)), contra: Math.round(mistura(TRANSITO.contramao, intensidade)) }
}

/**
 * O trânsito do começo: espalhado à frente do jogador (de 80 m ao fim da janela de reposição),
 * já andando, com a reserva para quando a intensidade subir. A mesma semente dá o mesmo trânsito.
 */
export function novoTransito(p: Pista, semente: number, jogador: Outro, intensidade = 0): Transito {
  const T = TRANSITO
  const tr: Transito = { carros: [], semente: hashSemente("rodovia", semente), intensidade }
  const n = quantos(intensidade), total = T.mao[1] + T.contramao[1]
  for (let k = 0; k < total; k++) {
    const ct: CarroTransito = {
      carro: novoCarro(CARRO_RUA), tipo: "carro", proj: { i: 0, s: 0, lado: 0, rumo: 0 }, ativo: false, faixa: 0, lado: 0, troca: null,
      cruzeiro: 25, cor: 0, teto: Infinity, parado: 0, impacto: 0, dsAntes: null, repostos: 0,
    }
    tr.carros.push(ct)
    guardar(ct, k)
  }
  const s0 = jogador.proj.s
  // em fatias da janela, para não amontoar
  for (let k = 0; k < n.mao; k++) {
    const fatia = (T.frente[1] - 80) / n.mao
    const ct = tr.carros[k]
    if (!repor(p, tr, ct, false, s0, [jogador], 80 + k * fatia, 80 + (k + 1) * fatia)) repor(p, tr, ct, false, s0, [jogador], 80, T.frente[1])
  }
  for (let k = 0; k < n.contra; k++) {
    const fatia = (T.contraFrente[1] - 150) / n.contra
    repor(p, tr, tr.carros[T.mao[1] + k], true, s0, [jogador], 150 + k * fatia, 150 + (k + 1) * fatia)
  }
  for (const c of tr.carros) c.repostos = 0
  return tr
}

/** O teto de quem vai na frente na mesma faixa e no mesmo sentido (m/s). */
function tetoDaFrente(p: Pista, k: CarroTransito, carros: readonly CarroTransito[], outros: readonly Outro[]): number {
  const L = p.comprimento, T = TRANSITO, sen = sentidoDa(k.faixa), comp = k.carro.def.comprimento
  let teto = Infinity
  const ver = (c: Carro, s: number, lado: number, rumo: number) => {
    if (c === k.carro) return
    const ds = sen * difS(s - k.proj.s, L)
    if (ds <= 0 || ds > T.olha) return
    // quem troca de faixa olha as duas
    if (Math.abs(lado - k.proj.lado) >= T.mesmaFaixa && Math.abs(lado - k.lado) >= T.mesmaFaixa) return
    const gap = ds - (comp + c.def.comprimento) / 2 - T.folga
    const vF = Math.max(0, sen * vAoLongo(c, rumo))
    teto = Math.min(teto, gap > 0 ? Math.sqrt(vF * vF + 2 * T.freada * gap) : Math.max(0, vF - 2))
  }
  for (const o of carros) if (o.ativo && sentidoDa(o.faixa) === sen) ver(o.carro, o.proj.s, o.proj.lado, o.proj.rumo)
  // na sua mão eles freiam atrás do jogador; na contramão vêm retos, como no 2D
  if (sen > 0) for (const o of outros) ver(o.carro, o.proj.s, o.proj.lado, o.proj.rumo)
  // trava de pista cheia (a do 2D, traffic/faixas.ts): perto adiante do jogador, quem chega por
  // trás de alguém da outra faixa da mão segura a meia janela dele, senão as duas fecham
  const jog = outros[0]
  if (sen > 0 && jog) {
    const adiante = difS(k.proj.s - jog.proj.s, L)
    if (adiante > -20 && adiante < T.trava) {
      for (const o of carros) {
        if (o === k || !o.ativo || sentidoDa(o.faixa) < 0 || o.faixa === k.faixa) continue
        const ds = difS(o.proj.s - k.proj.s, L)
        // só quem vem atrás segura (lado a lado, os dois frearem juntos não desfaz a parede)
        if (ds <= 0 || ds > T.janela) continue
        const vF = Math.max(0, vAoLongo(o.carro, o.proj.rumo)), gap = ds - T.janela / 2
        teto = Math.min(teto, gap > 0 ? Math.sqrt(vF * vF + 2 * T.freada * gap) : Math.max(0, vF - 2))
      }
    }
  }
  return teto
}

/**
 * O volante e os pedais de quem segue a faixa: mira o lado da faixa e o rumo da pista (ao
 * contrário na contramão), com a curva da pista adiantada; gás e freio até o alvo.
 */
function dirigir(p: Pista, k: CarroTransito): Comando {
  const c = k.carro, d = c.def, i = k.proj.i, sen = sentidoDa(k.faixa), v = velocidade(c)
  const rumo = p.rumo[i] + (sen < 0 ? Math.PI : 0)
  const dr = c.psi + deriva(c) - rumo, eRumo = Math.atan2(Math.sin(dr), Math.cos(dr))
  const eLado = sen * (k.proj.lado - k.lado) // > 0: à esquerda (dele) de onde quer estar
  const olhar = 6 + 0.35 * v
  const kappa = sen * p.k[i] - 2 * Math.sin(eRumo) / olhar - eLado / (olhar * olhar)
  const angulo = Math.atan((d.a + d.b) * kappa)
  const alvo = Math.min(k.cruzeiro, k.teto)
  const gas = v < alvo - 0.3 ? Math.max(0.2, Math.min(1, (alvo - v) * 0.4)) : 0
  const freio = v > alvo + 0.3 ? Math.min(1, (v - alvo) * 0.3) : 0
  return { volante: 0, angulo, gas, freio, mao: false }
}

/** Pode trocar para a outra faixa da mão agora? (cabe e o jogador não vem colado atrás nela) */
function podeTrocar(p: Pista, t: Transito, k: CarroTransito, f: number, outros: readonly Outro[]) {
  const L = p.comprimento
  for (const o of outros) {
    const ds = difS(k.proj.s - o.proj.s, L) // > 0: ele à frente do jogador
    if (faixaDe(o.proj.lado) === f && ds > -10 && ds < TRANSITO.trocaJogador) return false
  }
  return cabe(p, t, k.proj.s, f, vAoLongo(k.carro, k.proj.rumo), k.carro.def.comprimento, outros, k)
}

/**
 * Um passo de física do trânsito: cada um segue a sua faixa no cruzeiro (o teto atrás de
 * alguém), às vezes troca de faixa na sua mão, bate no guard-rail como os rivais e, batido e
 * longe, some. Quem ficou para trás do jogador (o primeiro de `outros`) volta adiante; a
 * quantidade e o tipo acompanham a intensidade. Colisão entre carros é de quem chama.
 */
export function passoTransito(tr: Transito, p: Pista, ar: Ar | null, dt: number, outros: readonly Outro[]) {
  const T = TRANSITO, L = p.comprimento, jog = outros[0]
  const n = quantos(tr.intensidade), trocaPorS = mistura(T.troca, tr.intensidade) / 60
  let mao = 0, contra = 0
  tr.carros.forEach((k, idx) => {
    const contraSlot = idx >= T.mao[1]
    if (!k.ativo) {
      // reserva: entra quando a intensidade pede mais gente
      if (jog && (contraSlot ? contra < n.contra : mao < n.mao) && repor(p, tr, k, contraSlot, jog.proj.s, outros)) { if (contraSlot) contra++; else mao++ }
      return
    }
    if (contraSlot) contra++; else mao++
    const c = k.carro
    // troca de faixa na sua mão: escolhe, confere e anda de uma faixa à outra
    if (k.troca) {
      k.troca.resta -= dt
      const x = Math.max(0, Math.min(1, 1 - k.troca.resta / T.trocaDura)), suave = x * x * (3 - 2 * x)
      k.lado = T.faixas[k.troca.de] + (T.faixas[k.faixa] - T.faixas[k.troca.de]) * suave
      // a troca acaba com o carro já assentado na faixa nova (uns segundos depois do alvo chegar)
      if (k.troca.resta <= -T.assenta) { k.troca = null; k.lado = T.faixas[k.faixa] }
    } else if (!contraSlot && k.parado === 0 && sortear(tr) < trocaPorS * dt) {
      const f = 1 - k.faixa
      if (podeTrocar(p, tr, k, f, outros)) { k.troca = { de: k.faixa, resta: T.trocaDura }; k.faixa = f }
    }
    k.teto = tetoDaFrente(p, k, tr.carros, outros)
    const fora = Math.abs(k.proj.lado) > p.meia + c.def.largura / 2
    passoCarro(c, dirigir(p, k), superficie(p, k.proj, fora), dt, ar, chaoDaPista(p, k.proj, c))
    k.proj = projetar(p, c.x, c.y, k.proj.i)
    const m = segurarNoMuro(p, c, k.proj, dt)
    if (m.proj) k.proj = m.proj
    k.impacto = Math.max(k.impacto, m.vn)
    const preso = velocidade(c) < 1.5 && k.teto > 3 || Math.abs(deriva(c)) > 1.2
    k.parado = preso ? k.parado + dt : 0
    if (!jog) return
    const ds = difS(k.proj.s - jog.proj.s, L)
    // ficou para trás (ou longe demais à frente), ou sobrou com a intensidade baixa: sai de cena
    const longe = contraSlot ? ds < -T.contraAtras || ds > T.contraFrente[1] + 300 : ds < -T.atras || ds > T.longe
    const batidoLonge = k.parado > T.resgate && Math.abs(ds) > T.perto
    if (longe || batidoLonge) {
      const sobra = contraSlot ? contra > n.contra : mao > n.mao
      if (sobra) { guardar(k, idx); if (contraSlot) contra--; else mao-- }
      else if (!repor(p, tr, k, contraSlot, jog.proj.s, outros)) guardar(k, idx)
    }
  })
}

// ---------- placar: a corrida sem fim do 2D, em metros ----------

export const PLACAR = {
  /** Pontos por km/h por segundo (sim/update.ts:290). */
  porKmh: 0.35,
  folga: 1.8,       // m entre as laterais, no máximo, para contar QUASE (a faixa do lado, centrado, dá 1,6)
  raspou: 0.6,      // m: abaixo disto o QUASE vale o dobro ("RASPOU!")
  dv: 15 / 3.6,     // m/s mais rápido que ele, no mínimo
  base: 200,        // pontos × multiplicador, na sua mão
  baseContra: 300,  // na contramão (passar raspando por quem vem)
  comboMax: 7,
  janela: 4,        // s para o próximo QUASE manter o combo
  contramao: 2,     // multiplicador na contramão
  /** Pontos para o trânsito chegar ao caótico (traffic/intensidade.ts). */
  pontosMax: 90000,
  estagios: [
    { de: 0, nome: "CALMO", cor: "#4ade80" },
    { de: 0.2, nome: "MOVIMENTADO", cor: "#facc15" },
    { de: 0.5, nome: "PESADO", cor: "#fb923c" },
    { de: 0.8, nome: "CAÓTICO", cor: "#ef4444" },
  ],
  /** m/s de batida (contra um veículo) que acaba a corrida; abaixo, toque: zera o combo. */
  batida: 6,
}

export type FimTransito = "batida"

export interface Placar {
  pontos: number
  combo: number
  comboT: number
  maiorCombo: number
  quase: number
  passou: number
  /** Toques (o combo zerou) e o tempo e os metros da corrida. */
  toques: number
  t: number
  m: number
  /** s na contramão. */
  contramao: number
  /** Estágio do trânsito (índice em PLACAR.estagios). */
  estagio: number
  fim: FimTransito | null
  /** O último QUASE (para o HUD mostrar "+400 x2" por um instante) e o último estágio novo. */
  ultimo: { pontos: number; mult: number; t: number; contra: boolean; raspou: boolean } | null
  aviso: { estagio: number; t: number } | null
}

export const novoPlacar = (): Placar => ({
  pontos: 0, combo: 0, comboT: 0, maiorCombo: 0, quase: 0, passou: 0, toques: 0, t: 0, m: 0, contramao: 0, estagio: 0, fim: null, ultimo: null, aviso: null,
})

/** O combo acabou (toque, guard-rail ou fora do asfalto). */
export function perderCombo(pl: Placar) { pl.combo = 0; pl.comboT = 0 }

/** A intensidade do trânsito pelos pontos (0..1). */
export const intensidadeDe = (pl: Placar) => Math.max(0, Math.min(1, pl.pontos / PLACAR.pontosMax))

/** O estágio da intensidade (índice em PLACAR.estagios). */
export function estagioDe(x: number): number {
  let e = 0
  PLACAR.estagios.forEach((s, k) => { if (x >= s.de) e = k })
  return e
}

/** O jogador está na contramão (o centro do carro passou da linha do meio). */
export const naContramao = (jog: Outro) => jog.proj.lado > 0

/**
 * Um passo do placar: os pontos da velocidade, o "QUASE!" de quem o jogador acabou de passar
 * (a distância ao longo da pista trocou de sinal, perto e mais rápido) e a intensidade que sobe
 * com os pontos. `t` é o relógio do mundo (para o HUD).
 */
export function passoPlacar(pl: Placar, tr: Transito, jog: Outro, p: Pista, dt: number, t: number) {
  if (pl.fim) return
  if (pl.comboT > 0) { pl.comboT -= dt; if (pl.comboT <= 0) perderCombo(pl) }
  const L = p.comprimento, vJ = vAoLongo(jog.carro, jog.proj.rumo), contra = naContramao(jog)
  const mult = (1 + pl.combo) * (contra ? PLACAR.contramao : 1)
  pl.t += dt
  if (vJ > 0) { pl.m += vJ * dt; pl.pontos += vJ * 3.6 * dt * PLACAR.porKmh * mult }
  if (contra) pl.contramao += dt
  for (const k of tr.carros) {
    if (!k.ativo) continue
    const ds = difS(k.proj.s - jog.proj.s, L)
    const antes = k.dsAntes
    k.dsAntes = ds
    // a troca de sinal tem de ser perto (reposição não conta)
    if (antes === null || !(antes > 0 && ds <= 0) || antes - ds > 15) continue
    pl.passou++
    const folga = Math.abs(jog.proj.lado - k.proj.lado) - (jog.carro.def.largura + k.carro.def.largura) / 2
    if (folga >= PLACAR.folga || vJ - vAoLongo(k.carro, k.proj.rumo) < PLACAR.dv) continue
    pl.combo = Math.min(PLACAR.comboMax, pl.combo + 1)
    pl.comboT = PLACAR.janela
    pl.maiorCombo = Math.max(pl.maiorCombo, pl.combo)
    const doContra = sentidoDa(k.faixa) < 0
    const raspou = folga < PLACAR.raspou
    const m = (1 + pl.combo) * (contra ? PLACAR.contramao : 1) * (raspou ? 2 : 1), pts = (doContra ? PLACAR.baseContra : PLACAR.base) * m
    pl.pontos += pts
    pl.quase++
    pl.ultimo = { pontos: pts, mult: m, t, contra: doContra, raspou }
  }
  tr.intensidade = intensidadeDe(pl)
  const e = estagioDe(tr.intensidade)
  if (e > pl.estagio) { pl.estagio = e; pl.aviso = { estagio: e, t } }
}

/** Uma batida de verdade: a corrida acaba (o placar congela). */
export function bater(pl: Placar) {
  if (pl.fim) return
  pl.fim = "batida"
  perderCombo(pl)
}

/** O que fica salvo do melhor placar. */
export interface RecordeTransito { pontos: number; km: number; quase: number; combo: number }

export function resumo(pl: Placar): RecordeTransito {
  return { pontos: pl.pontos, km: pl.m / 1000, quase: pl.quase, combo: pl.maiorCombo }
}

/** O recorde salvo, se for válido. */
export function lerRecordeTransito(txt: string | null): RecordeTransito | null {
  try {
    const r = JSON.parse(txt ?? "null") as RecordeTransito | null
    return r && Number.isFinite(r.pontos) && Number.isFinite(r.km) ? r : null
  } catch { return null }
}
