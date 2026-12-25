// AutoDash V4 — o trânsito da sala com amigos (40; 12/12): o dono da sala simula os veículos
// (trafego.ts, que já mora em volta de vários jogadores) e manda o estado deles a 10 Hz num
// pacote binário. O convidado não simula: anda cada veículo pela velocidade do último pacote e
// esconde a diferença aos poucos, como o carro remoto (remoto.ts). Batida do convidado: no carro
// dele vale na hora, e o veículo fica solto na física daqui por um instante, enquanto a versão do
// dono (que também viu a batida) chega. Assim o trânsito é o mesmo para todos. Se o dono sai, o
// convidado segue sozinho com os mesmos veículos, agora simulados aqui.
import { type Carro, novoCarro, passoCarro } from "../carro"
import { segurarNoMuro } from "../bordas"
import { difS } from "../disputa"
import { chaoDaPista, superficie } from "../mundo"
import { type Pista, projetar } from "../pista"
import { type CarroTransito, DEFS, TIPOS_VEICULO, TRANSITO, type Transito } from "../trafego"

export const TRANSITO_SALA = {
  /** Pacotes por segundo. */
  hz: 10,
  /** Trânsito para quantos grupos de jogadores espalhados (vagas × isto). */
  grupos: 2,
  /** s para a diferença entre o mostrado e o pacote cair a ~37%. */
  tau: 0.18,
  /** m de diferença que não se esconde: veículo reposto, vai direto. */
  pulo: 25,
  /** s em que o veículo batido aqui anda solto na física, antes de voltar ao do dono. */
  solto: 0.45,
  /** ms à frente do último pacote que se adivinha. */
  teto: 1500,
} as const

/** Primeiro byte do pacote: nenhum pacote de jogador começa assim (o dele é o id, 0 a 11). */
const MARCA = 0xf7
const CABECA = 14
const POR_VEICULO = 15
/** Índice em 7 bits: mais que isto não cabe no pacote. */
const MAX_VEICULOS = 127

export const ehTransito = (b: unknown): b is ArrayBuffer => b instanceof ArrayBuffer && b.byteLength >= CABECA && new Uint8Array(b, 0, 1)[0] === MARCA

const BIT = { esq: 8, dir: 16, farol: 32, alerta: 64, freia: 128 }
const curto = (d: number) => Math.atan2(Math.sin(d), Math.cos(d))
const i16 = (v: number) => Math.max(-32768, Math.min(32767, Math.round(v)))

/** A velocidade do carro ao longo da pista e para a esquerda dela (m/s). */
function velNaPista(c: Carro, rumo: number) {
  const d = c.psi - rumo, co = Math.cos(d), se = Math.sin(d)
  return { v: c.vx * co - c.vy * se, vl: c.vx * se + c.vy * co }
}

/**
 * O trânsito em bytes. `andando` falso (antes do semáforo) manda todos parados, para o convidado
 * não os adiantar sozinho. `buzinas`: quem buzinou desde o pacote anterior (o jogo apaga o
 * `buzinou` de cada um ao tocar o som, antes de este pacote sair).
 */
export function escreverTransito(tr: Transito, seq: number, tempo: number, andando: boolean, buzinas: ReadonlySet<number> = new Set()): ArrayBuffer {
  const vivos = tr.carros.map((k, n) => ({ k, n })).filter((x) => x.k.ativo && x.n < MAX_VEICULOS)
  const b = new ArrayBuffer(CABECA + vivos.length * POR_VEICULO), d = new DataView(b)
  d.setUint8(0, MARCA)
  d.setUint8(1, Math.round(tr.intensidade * 255))
  d.setUint32(2, seq >>> 0, true)
  d.setFloat64(6, tempo, true)
  let o = CABECA
  for (const { k, n } of vivos) {
    const { v, vl } = velNaPista(k.carro, k.proj.rumo), mm = Math.round(k.proj.s * 1000)
    const seta = k.troca && k.troca.resta > 0 ? Math.sign(k.faixa - k.troca.de) : 0
    d.setUint8(o, n | (buzinas.has(n) ? 128 : 0))
    d.setUint8(o + 1, TIPOS_VEICULO.indexOf(k.tipo) | (seta > 0 ? BIT.esq : 0) | (seta < 0 ? BIT.dir : 0) | (k.farolT > 0 ? BIT.farol : 0) | (k.alertaT > 0 ? BIT.alerta : 0) | (k.freando ? BIT.freia : 0))
    d.setUint8(o + 2, (k.cor & 63) | (k.faixa << 6))
    d.setUint8(o + 3, k.repostos & 255)
    d.setUint16(o + 4, mm & 0xffff, true); d.setUint8(o + 6, (mm >> 16) & 0xff)
    d.setInt16(o + 7, i16(k.proj.lado * 1000), true)
    d.setInt16(o + 9, i16(curto(k.carro.psi - k.proj.rumo) * 10000), true)
    d.setInt16(o + 11, andando ? i16(v * 100) : 0, true)
    d.setInt16(o + 13, andando ? i16(vl * 100) : 0, true)
    o += POR_VEICULO
  }
  return b
}

/** Um veículo do pacote. */
export interface VeiculoSala {
  n: number; tipo: number; cor: number; faixa: number; repostos: number
  s: number; lado: number; drumo: number; v: number; vl: number
  /** -1 direita, 1 esquerda, 0 sem seta. */
  seta: -1 | 0 | 1; farol: boolean; alerta: boolean; freando: boolean; buzinou: boolean
}
export interface PacoteTransito { seq: number; tempo: number; intensidade: number; veiculos: VeiculoSala[] }

/** Bytes de fora → trânsito válido, ou null. */
export function lerPacoteTransito(b: unknown, vagas: number, comprimento: number): PacoteTransito | null {
  if (!ehTransito(b) || (b.byteLength - CABECA) % POR_VEICULO !== 0 || b.byteLength > CABECA + vagas * POR_VEICULO) return null
  const d = new DataView(b), tempo = d.getFloat64(6, true)
  if (!Number.isFinite(tempo)) return null
  const veiculos: VeiculoSala[] = [], vistos = new Set<number>()
  for (let o = CABECA; o < b.byteLength; o += POR_VEICULO) {
    const b0 = d.getUint8(o), b1 = d.getUint8(o + 1), b2 = d.getUint8(o + 2), n = b0 & 127, tipo = b1 & 7
    const s = (d.getUint16(o + 4, true) | (d.getUint8(o + 6) << 16)) / 1000, lado = d.getInt16(o + 7, true) / 1000, v = d.getInt16(o + 11, true) / 100
    if (n >= vagas || vistos.has(n) || tipo >= TIPOS_VEICULO.length || s > comprimento + 1 || Math.abs(v) > 120) return null
    vistos.add(n)
    veiculos.push({
      n, tipo, cor: b2 & 63, faixa: b2 >> 6, repostos: d.getUint8(o + 3), s, lado, v,
      drumo: d.getInt16(o + 9, true) / 10000, vl: d.getInt16(o + 13, true) / 100,
      seta: b1 & BIT.esq ? 1 : b1 & BIT.dir ? -1 : 0, farol: !!(b1 & BIT.farol), alerta: !!(b1 & BIT.alerta), freando: !!(b1 & BIT.freia), buzinou: !!(b0 & 128),
    })
  }
  return { seq: d.getUint32(2, true), tempo, intensidade: d.getUint8(1) / 255, veiculos }
}

/** O veículo como o dono o vê (o alvo), o que falta para lá (o erro) e o tempo solto. */
interface Copia { s: number; lado: number; drumo: number; v: number; vl: number; es: number; el: number; er: number; solto: number; repostos: number }

/** O convidado: veste os veículos de `tr` (as mesmas vagas do dono) com o que chega. */
export class TransitoRecebido {
  readonly tr: Transito
  private readonly pista: Pista
  private readonly copias: Copia[]
  private seq = -1
  private novo: PacoteTransito | null = null
  private ultimoT = -Infinity
  /** Já chegou algum pacote. */
  get chegou() { return this.seq >= 0 }

  constructor(tr: Transito, pista: Pista) {
    this.tr = tr; this.pista = pista
    // nada do trânsito sorteado aqui vale: só o que o dono mandar
    tr.carros.forEach((k) => { k.ativo = false; k.carro.x = 1e6; k.carro.y = 1e6 })
    this.copias = tr.carros.map(() => ({ s: 0, lado: 0, drumo: 0, v: 0, vl: 0, es: 0, el: 0, er: 0, solto: 0, repostos: -1 }))
  }

  receber(b: ArrayBuffer) {
    const p = lerPacoteTransito(b, this.tr.carros.length, this.pista.comprimento)
    if (!p || p.seq <= this.seq) return // velho: o canal não garante ordem
    this.seq = p.seq
    this.novo = p
  }

  /** O jogador bateu neste veículo: um instante solto na física daqui. */
  soltar(n: number) { const c = this.copias[n]; if (c) c.solto = TRANSITO_SALA.solto }

  /** A cada quadro, antes dos passos: o pacote novo vira o alvo, adiantado até `agora` (relógio da sala, ms). */
  quadro(agora: number) {
    const p = this.novo, L = this.pista.comprimento
    if (!p) return
    this.novo = null; this.ultimoT = agora
    const t = Math.max(0, Math.min(400, agora - p.tempo)) / 1000, vistos = new Set<number>()
    this.tr.intensidade = p.intensidade
    for (const q of p.veiculos) {
      vistos.add(q.n)
      const k = this.tr.carros[q.n], c = this.copias[q.n], tipo = TIPOS_VEICULO[q.tipo]
      if (tipo !== k.tipo || k.carro.def !== DEFS[tipo]) { k.tipo = tipo; k.carro = novoCarro(DEFS[tipo]) }
      const s = q.s + q.v * t, lado = q.lado + q.vl * t
      const es = difS(c.s + c.es - s, L), novo = !k.ativo || c.repostos !== q.repostos || Math.abs(es) > TRANSITO_SALA.pulo
      c.es = novo ? 0 : es; c.el = novo ? 0 : c.lado + c.el - lado; c.er = novo ? 0 : curto(c.drumo + c.er - q.drumo)
      c.s = s; c.lado = lado; c.drumo = q.drumo; c.v = q.v; c.vl = q.vl; c.repostos = q.repostos
      if (novo) { k.dsAntes = null; c.solto = 0 }
      k.ativo = true; k.cor = q.cor; k.faixa = q.faixa; k.lado = TRANSITO.faixas[q.faixa]; k.freando = q.freando
      if (Math.abs(q.v) > 8) k.cruzeiro = Math.abs(q.v) // se o dono sair, segue no ritmo em que estava
      k.troca = q.seta ? { de: Math.max(0, Math.min(3, q.faixa - q.seta)), resta: 0.5 } : null
      k.farolT = q.farol ? 0.3 : 0; k.alertaT = q.alerta ? 0.3 : 0
      if (q.buzinou) k.buzinou = true
    }
    this.tr.carros.forEach((k, n) => { if (!vistos.has(n)) { k.ativo = false; k.dsAntes = null; k.carro.x = 1e6 + n * 50; k.carro.y = 1e6 } })
  }

  /** Um passo: o alvo anda na velocidade dele, o erro some e o carro vai para o lugar. */
  passo(dt: number, agora: number) {
    const p = this.pista, L = p.comprimento, some = Math.exp(-dt / TRANSITO_SALA.tau), parou = agora - this.ultimoT > TRANSITO_SALA.teto
    this.tr.carros.forEach((k, n) => {
      if (!k.ativo) return
      const c = this.copias[n], q = k.carro
      if (!parou) { c.s = ((c.s + c.v * dt) % L + L) % L; c.lado += c.vl * dt }
      if (c.solto > 0) {
        // batido aqui: escorrega pela física, freando, até a versão do dono mandar de novo
        c.solto -= dt
        passoCarro(q, { volante: 0, angulo: 0, gas: 0, freio: 0.3, mao: false }, superficie(p, k.proj, false), dt, null, chaoDaPista(p, k.proj, q))
        k.proj = projetar(p, q.x, q.y, k.proj.i, k.proj)
        const m = segurarNoMuro(p, q, k.proj, dt)
        if (m.proj) k.proj = m.proj
        c.es = difS(k.proj.s - c.s, L); c.el = k.proj.lado - c.lado; c.er = curto(q.psi - k.proj.rumo - c.drumo)
        return
      }
      c.es *= some; c.el *= some; c.er *= some
      this.por(k, c.s + c.es, c.lado + c.el, c.drumo + c.er, parou ? 0 : c.v, parou ? 0 : c.vl)
    })
  }

  /** Põe o veículo em (s, lado), no rumo da pista + `drumo`. */
  private por(k: CarroTransito, s: number, lado: number, drumo: number, v: number, vl: number) {
    const p = this.pista, L = p.comprimento, q = k.carro
    const sv = ((s % L) + L) % L, x = sv / L * p.n, i = Math.floor(x) % p.n, j = (i + 1) % p.n, f = x - Math.floor(x)
    const rumo = p.rumo[i] + curto(p.rumo[j] - p.rumo[i]) * f
    q.x = p.x[i] + (p.x[j] - p.x[i]) * f - Math.sin(rumo) * lado
    q.y = p.y[i] + (p.y[j] - p.y[i]) * f + Math.cos(rumo) * lado
    q.psi = rumo + drumo
    const co = Math.cos(drumo), se = Math.sin(drumo)
    q.vx = v * co + vl * se; q.vy = -v * se + vl * co; q.r = 0
    k.proj = { i, s: sv, lado, rumo }
  }
}
