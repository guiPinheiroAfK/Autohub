// Replay (dono, 12/12: "últimos segundos, câmeras de TV, foto"): o jogo grava a pose de todos os
// carros 30 vezes por segundo numa fita que dá a volta, e o replay a toca de novo na mesma cena,
// em "bonecos" (cópias dos carros que a física não conhece). Sem Three.js e sem DOM.
import type { Carro } from "./carro"
import { type Dano, totalDano } from "./dano"
import type { EstadoArvore } from "./cenario-arrancada"

export const REPLAY = {
  hz: 30,
  /** s guardados: cabe uma prova de arrancada inteira, ou uma boa ultrapassagem com o antes e o depois. */
  dura: 25,
  /** Entre dois quadros da fita, mais que isto (m) é salto (resgate, carro reposto): não interpola. */
  salto: 8,
}
const QUADROS = REPLAY.hz * REPLAY.dura

/** O que mais cada carro leva na fita, além da pose. */
export interface Marcas { i: number; gas: number; freando: boolean; ativo: boolean; farol: boolean; alerta: boolean; seta: -1 | 0 | 1; /** Um número livre (o trânsito guarda nele o tipo, a cor e a faixa). */ extra: number }
export const SEM_MARCAS: Readonly<Marcas> = { i: 0, gas: 0, freando: false, ativo: true, farol: false, alerta: false, seta: 0, extra: 0 }

/** O chão e a batida do jogador (fumaça, poeira e faísca saem daqui), o vento e as luzes da largada. */
export interface Ambiente { zebra: number; grama: number; brita: number; impacto: number; raspa: number; contato: { x: number; y: number } | null; ar: { x: number; y: number }; luzes: number; cacando: boolean }

// onde mora cada número de um carro na fita
const X = 0, Y = 1, PSI = 2, VX = 3, VY = 4, R = 5, AX = 6, AY = 7, DELTA = 8, USO_F = 9, USO_R = 10, RPM = 11, PANO = 12, I = 13, GAS = 14, MARCHA = 15, BITS = 16, EXTRA = 17, CAMPOS = 18
const SUAVES = [X, Y, VX, VY, R, AX, AY, DELTA, USO_F, USO_R, RPM, PANO, GAS] as const
const AMB = 12
const B = { freando: 1, ativo: 2, farol: 4, alerta: 8, esq: 16, dir: 32, re: 64, patinou: 128, travou: 256, travouR: 512 }

/** A fita: quadros de tamanho fixo num bloco só, para gravar sem alocar a cada quadro. */
export class Gravador {
  private fita = new Float32Array(0)
  private t = new Float64Array(QUADROS)
  private arvores: (EstadoArvore | null)[] = new Array<EstadoArvore | null>(QUADROS).fill(null)
  /** O dano muda pouco: guarda uma cópia só quando muda, com o t de quando mudou. */
  private danos: { t: number; total: number; dano: Dano }[][] = []
  private carros: Carro[] = []
  private n = 0
  private total = 0 // quadros gravados desde o começo
  private k = 0

  limpar() { this.total = 0; this.danos = []; this.carros = [] }
  /** Segundos guardados agora. */
  get dura() { return this.total < 2 ? 0 : this.t[this.casa(this.total - 1)] - this.t[this.casa(this.primeiro)] }
  private get primeiro() { return Math.max(0, this.total - QUADROS) }
  private casa(q: number) { return q % QUADROS }

  /** Já é hora de outro quadro? O relógio para trás (prova nova) ou outro número de carros recomeça a fita. */
  quer(t: number, n: number): boolean {
    const ultimo = this.total ? this.t[this.casa(this.total - 1)] : -Infinity
    if (n !== this.n || t < ultimo) { this.limpar(); this.n = n; if (this.fita.length < QUADROS * this.passo) this.fita = new Float32Array(QUADROS * this.passo); return true }
    return t - ultimo >= 1 / REPLAY.hz - 1e-4
  }
  private get passo() { return AMB + this.n * CAMPOS }

  /** Começa um quadro; depois, um `por` para cada carro (o jogador primeiro), sempre na mesma ordem. */
  comecar(t: number, a: Ambiente, arvore: EstadoArvore | null = null) {
    const q = this.casa(this.total++), o = q * this.passo, f = this.fita
    this.t[q] = t; this.arvores[q] = arvore; this.k = 0
    f[o] = a.zebra; f[o + 1] = a.grama; f[o + 2] = a.brita; f[o + 3] = a.impacto; f[o + 4] = a.raspa
    f[o + 5] = a.contato ? 1 : 0; f[o + 6] = a.contato?.x ?? 0; f[o + 7] = a.contato?.y ?? 0
    f[o + 8] = a.ar.x; f[o + 9] = a.ar.y; f[o + 10] = a.luzes; f[o + 11] = a.cacando ? 1 : 0
  }

  por(c: Carro, m: Readonly<Marcas>) {
    const q = this.casa(this.total - 1), k = this.k++, o = q * this.passo + AMB + k * CAMPOS, f = this.fita
    if (k >= this.n) return
    this.carros[k] = c
    f[o + X] = c.x; f[o + Y] = c.y; f[o + PSI] = c.psi; f[o + VX] = c.vx; f[o + VY] = c.vy; f[o + R] = c.r; f[o + AX] = c.ax; f[o + AY] = c.ay
    f[o + DELTA] = c.delta; f[o + USO_F] = c.usoF; f[o + USO_R] = c.usoR; f[o + RPM] = c.cambio.rpm; f[o + PANO] = c.paraquedas ?? 0
    f[o + I] = m.i; f[o + GAS] = m.gas; f[o + MARCHA] = c.cambio.marcha; f[o + EXTRA] = m.extra
    f[o + BITS] = (m.freando ? B.freando : 0) | (m.ativo ? B.ativo : 0) | (m.farol ? B.farol : 0) | (m.alerta ? B.alerta : 0)
      | (m.seta > 0 ? B.esq : m.seta < 0 ? B.dir : 0) | (c.cambio.re ? B.re : 0) | (c.patinouR ? B.patinou : 0) | (c.travouF ? B.travou : 0) | (c.travouR ? B.travouR : 0)
    if (!c.dano) return
    const h = (this.danos[k] ??= []), total = totalDano(c.dano) + c.dano.rodas.reduce((s, r) => s + r, 0) + c.dano.furos.filter(Boolean).length
    if (h.length && Math.abs(h[h.length - 1].total - total) < 0.01) return
    h.push({ t: this.t[q], total, dano: structuredClone(c.dano) })
    if (h.length > 120) h.shift()
  }

  /** Uma cópia do que está na fita, pronta para tocar; null com menos de um segundo gravado. */
  tirar(): Replay | null {
    if (this.dura < 1) return null
    const n = this.total - this.primeiro, dados = new Float32Array(n * this.passo), t = new Float64Array(n), arvores: (EstadoArvore | null)[] = []
    for (let k = 0; k < n; k++) {
      const q = this.casa(this.primeiro + k)
      dados.set(this.fita.subarray(q * this.passo, (q + 1) * this.passo), k * this.passo)
      t[k] = this.t[q]; arvores.push(this.arvores[q])
    }
    return new Replay(dados, t, arvores, this.danos.map((h) => [...h]), this.carros.slice(0, this.n))
  }
}

const giro = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))

/** A fita tocando: `ir(t)` põe os bonecos onde os carros estavam no instante `t` (s desde o começo da fita). */
export class Replay {
  readonly dura: number
  readonly bonecos: Carro[]
  readonly marcas: Marcas[]
  readonly ambiente: Ambiente = { zebra: 0, grama: 0, brita: 0, impacto: 0, raspa: 0, contato: null, ar: { x: 0, y: 0 }, luzes: 0, cacando: false }
  arvore: EstadoArvore | null = null
  /** s desde o começo da fita. */
  t = 0
  private q = 0
  private passo: number

  private dados: Float32Array
  private tempos: Float64Array
  private arvores: (EstadoArvore | null)[]
  private danos: { t: number; dano: Dano }[][]

  constructor(dados: Float32Array, tempos: Float64Array, arvores: (EstadoArvore | null)[], danos: { t: number; dano: Dano }[][], carros: Carro[]) {
    this.dados = dados; this.tempos = tempos; this.arvores = arvores; this.danos = danos
    this.passo = AMB + carros.length * CAMPOS
    this.dura = tempos[tempos.length - 1] - tempos[0]
    this.bonecos = carros.map((c) => ({ ...c, cambio: { ...c.cambio } }))
    this.marcas = carros.map(() => ({ ...SEM_MARCAS }))
    this.ir(0)
  }

  /** Leva a fita ao instante `t`; devolve true se o jogador saltou (a câmera corta em vez de correr atrás). */
  ir(t: number): boolean {
    const T = this.tempos, ultimo = T.length - 1, antes = this.t
    this.t = Math.max(0, Math.min(this.dura, t))
    const alvo = T[0] + this.t
    if (T[this.q] > alvo) this.q = 0
    while (this.q < ultimo - 1 && T[this.q + 1] <= alvo) this.q++
    const q = this.q, u = Math.max(0, Math.min(1, (alvo - T[q]) / Math.max(1e-6, T[q + 1] - T[q])))
    const a = q * this.passo, b = a + this.passo, D = this.dados, amb = this.ambiente
    const perto = u < 0.5 ? a : b
    amb.zebra = D[perto]; amb.grama = D[perto + 1]; amb.brita = D[perto + 2]; amb.impacto = D[perto + 3]; amb.raspa = D[perto + 4]
    amb.contato = D[perto + 5] ? { x: D[perto + 6], y: D[perto + 7] } : null
    amb.ar.x = D[perto + 8]; amb.ar.y = D[perto + 9]; amb.luzes = D[perto + 10]; amb.cacando = D[perto + 11] > 0
    this.arvore = this.arvores[u < 0.5 ? q : q + 1]
    let saltou = Math.abs(this.t - antes) > 0.5
    this.bonecos.forEach((c, k) => {
      const oa = a + AMB + k * CAMPOS, ob = b + AMB + k * CAMPOS
      const salto = Math.hypot(D[ob + X] - D[oa + X], D[ob + Y] - D[oa + Y]) > REPLAY.salto
      const v = salto ? (u < 0.5 ? 0 : 1) : u
      if (salto && k === 0 && Math.abs(D[oa + X] - c.x) + Math.abs(D[oa + Y] - c.y) > REPLAY.salto) saltou = true
      const entre = (f: (typeof SUAVES)[number]) => D[oa + f] + (D[ob + f] - D[oa + f]) * v
      const o = v < 0.5 ? oa : ob, bits = D[o + BITS], m = this.marcas[k]
      c.x = entre(X); c.y = entre(Y); c.psi = D[oa + PSI] + giro(D[oa + PSI], D[ob + PSI]) * v
      c.vx = entre(VX); c.vy = entre(VY); c.r = entre(R); c.ax = entre(AX); c.ay = entre(AY); c.delta = entre(DELTA)
      c.usoF = entre(USO_F); c.usoR = entre(USO_R); c.paraquedas = entre(PANO) || undefined
      c.cambio.rpm = entre(RPM); c.cambio.marcha = D[o + MARCHA]; c.cambio.re = !!(bits & B.re)
      c.patinouR = !!(bits & B.patinou); c.travouF = !!(bits & B.travou); c.travouR = !!(bits & B.travouR)
      m.i = D[o + I]; m.gas = entre(GAS); m.extra = D[o + EXTRA]
      m.freando = !!(bits & B.freando); m.ativo = !!(bits & B.ativo); m.farol = !!(bits & B.farol); m.alerta = !!(bits & B.alerta)
      m.seta = bits & B.esq ? 1 : bits & B.dir ? -1 : 0
      const h = this.danos[k]
      if (h?.length) { let d = h[0].dano; for (const x of h) { if (x.t > alvo) break; d = x.dano } c.dano = d }
    })
    return saltou
  }
}
