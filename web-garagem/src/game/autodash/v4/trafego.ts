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
import { type Bloqueios, BLOQUEIO, fechadaEm, novosBloqueios } from "./bloqueios"
import { segurarNoMuro } from "./bordas"
import { difS, hashSemente } from "./disputa"
import { chaoDaPista, superficie } from "./mundo"
import type { Pilotado } from "./piloto"
import type { ViaTransito } from "./salvos"
import { type Pista, type PistaDef, pontoLateral, projetar } from "./pista"
import type { Sinais } from "./sinais"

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

export type TipoVeiculo = "carro" | "moto" | "van" | "picape" | "caminhao" | "onibus"
export const TIPOS_VEICULO: readonly TipoVeiculo[] = ["carro", "moto", "van", "picape", "caminhao", "onibus"]
/** Caminhão e ônibus: andam na direita e não ganham velocidade pela faixa. */
export const pesado = (t: TipoVeiculo) => t === "caminhao" || t === "onibus"

/**
 * A via (11/12, dono: "fazer o trânsito ficar igual o No Hesi"). "dupla" é a do 2D, de mão dupla
 * e acaba na batida. "expressa" é mão única nas quatro faixas, como as madrugadas de rodovia
 * expressa dos servidores de costura (No Hesi): todo mundo no mesmo sentido, os da esquerda mais
 * rápidos, caminhão e ônibus só nas duas da direita, e a batida não acaba a corrida, zera a
 * rodada (o melhor fica guardado) e o jogo segue.
 */
export type Via = ViaTransito

/** O que muda de uma via para a outra. */
export const VIAS = {
  dupla: { mao: [0, 1], contra: [2, 3], quantosMao: [9, 20], quantosContra: [3, 7], pesadas: [0, 1], porFaixa: 0 },
  expressa: { mao: [0, 1, 2, 3], contra: [], quantosMao: [24, 34], quantosContra: [0, 0], pesadas: [0, 1], porFaixa: 7 },
} as const satisfies Record<Via, {
  mao: readonly number[]; contra: readonly number[]
  quantosMao: readonly [number, number]; quantosContra: readonly [number, number]
  /** Faixas onde andam caminhão e ônibus (na sua mão). */
  pesadas: readonly number[]
  /** km/h a mais no cruzeiro do carro por faixa à esquerda (a da esquerda é a rápida). */
  porFaixa: number
}>

/** Os números do trânsito. */
export const TRANSITO = {
  /** m do centro de cada faixa (> 0 à esquerda): 0 e 1 são a sua mão, 2 e 3 a contramão. */
  faixas: [-5.25, -1.75, 1.75, 5.25] as const,
  /** Quantos na sua mão e na contramão, do trânsito calmo ao caótico. */
  mao: [9, 20] as const,
  contramao: [3, 7] as const,
  /** km/h de cruzeiro por tipo (na contramão também). */
  cruzeiro: { carro: [75, 115], moto: [85, 122], van: [72, 100], picape: [75, 112], caminhao: [62, 82], onibus: [70, 92] } as const satisfies Record<TipoVeiculo, readonly [number, number]>,
  /** Chance de caminhão e de ônibus, do calmo ao caótico (o resto é carro). */
  caminhao: [0.1, 0.32] as const,
  onibus: [0.04, 0.12] as const,
  /** Do que não é pesado, quanto é moto, van e picape (o resto é carro). */
  leves: { moto: 0.1, van: 0.12, picape: 0.14 } as const,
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
  /** s de seta ligada antes de sair da faixa (menos para quem foi chamado). */
  seta: 1,
}

/**
 * O trânsito ouve e responde (12/12): farol ou buzina atrás de alguém pede passagem, e ele muda
 * de faixa se couber (como nos servidores de costura); fechado ou encostado, ele buzina; na
 * contramão, quem vem pisca o farol.
 */
export const CONVERSA = {
  /** m à frente em que o pedido chega, e s de sinal até ele entender. */
  alcance: 70, reage: 0.35,
  /** s entre tentativas de quem não achou espaço, e entre duas buzinas do mesmo carro. */
  insiste: 0.8, calado: 5,
  /** Buzina se o jogador o faz frear mais que isto (m/s acima do teto) a menos de `cola` m. */
  susto: 4, cola: 28,
  /** Contramão: pisca e buzina a menos de tantos m de frente. */
  frente: 130,
  /** s de farol piscado e de pisca-alerta depois da batida. */
  farol: 0.7, alerta: 9,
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

/** A van de entrega: alta e mais pesada. */
export const VAN: CarroDef = {
  ...CARRO_RUA, id: "van", nome: "Van", massa: 2300, inercia: 4200, a: 1.5, b: 1.7, altura: 0.7, cda: 1.4, largura: 2, comprimento: 5.3,
}

/** A picape cabine dupla. */
export const PICAPE: CarroDef = {
  ...CARRO_RUA, id: "picape", nome: "Picape", massa: 2000, inercia: 3600, a: 1.45, b: 1.65, altura: 0.62, cda: 1.1, largura: 1.95, comprimento: 5.2,
}

/** A moto: na física é um carro estreito, leve e baixo (não tomba, e com o entre-eixos
 * curto a altura de verdade deixava a traseira sem peso na freada e ela rodava). */
export const MOTO: CarroDef = {
  ...CARRO_RUA, id: "moto", nome: "Moto", massa: 320, inercia: 260, a: 0.7, b: 0.9, altura: 0.22, freioFrente: 0.75, cda: 0.5, largura: 0.8, comprimento: 2.1,
}

export const DEFS: Record<TipoVeiculo, CarroDef> = { carro: CARRO_RUA, moto: MOTO, van: VAN, picape: PICAPE, caminhao: CAMINHAO, onibus: ONIBUS }

/** Caminhão e ônibus na pista abrem o ar para quem vem atrás (disputa.ts `vacuoAtras`). Os que vêm de frente, não. */
export const abreOAr = (k: CarroTransito) => k.ativo && pesado(k.tipo) && Math.cos(k.carro.psi - k.proj.rumo) > 0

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
  cor: number      // 0..63: a cor e o modelo (trafego3d.ts)
  /** Teto de velocidade por quem vai na frente (m/s; Infinity sem ninguém). */
  teto: number
  parado: number
  impacto: number
  /** Distância ao jogador no passo anterior (o "QUASE!" conta na troca de sinal). */
  dsAntes: number | null
  /** Para medir: reposições. */
  repostos: number
  /** Freando agora (a lanterna acende). */
  freando: boolean
  /** Conversa (CONVERSA): s de pedido ouvido, s até poder buzinar de novo, e s que faltam do farol e do alerta. */
  chamado: number; calado: number; farolT: number; alertaT: number
  /** Acabou de buzinar (o jogo toca o som e apaga). */
  buzinou: boolean
}

/** As luzes deste veículo agora: a seta da troca de faixa, o alerta de quem bateu e o farol. */
export function sinaisDoTransito(k: CarroTransito, s: Sinais) {
  s.buzina = false
  s.farol = k.farolT > 0
  s.alerta = k.alertaT > 0
  const d = k.troca && k.troca.resta > 0 ? Math.sign(TRANSITO.faixas[k.faixa] - TRANSITO.faixas[k.troca.de]) : 0
  s.seta = d > 0 ? 1 : d < 0 ? -1 : 0
}

export interface Transito {
  carros: CarroTransito[]
  semente: number
  /** 0..1: o trânsito do calmo ao caótico (pelos pontos). */
  intensidade: number
  via: Via
  /** Obras e acidentes que fecham uma faixa (bloqueios.ts), ou null sem eles. */
  bloqueios: Bloqueios | null
  /** Quantos de `carros`, do começo, são da sua mão (o resto é da contramão). */
  vagasMao: number
}

/** +1 na sua mão (a pista andando para a frente), -1 na contramão (na via de mão dupla). */
export const sentidoDa = (f: number) => (f < 2 ? 1 : -1)
/** O sentido da faixa `f` nesta via: na expressa, todas para a frente. */
const sentido = (t: Transito, f: number) => (t.via === "expressa" ? 1 : sentidoDa(f))
const mistura = (par: readonly [number, number], x: number) => par[0] + (par[1] - par[0]) * x

// sorteio com semente (mulberry32), como a disputa
export function sortear(t: Transito): number {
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

/** Os outros que estão na pista (o jogador, as viaturas), como o trânsito os enxerga. `sinais`: numa sala, os de cada um. */
export interface Outro extends Pilotado { sinais?: Readonly<Sinais> | null }

/** A faixa mais perto de `lado`. */
export function faixaDe(lado: number): number {
  let f = 0
  TRANSITO.faixas.forEach((l, k) => { if (Math.abs(lado - l) < Math.abs(lado - TRANSITO.faixas[f])) f = k })
  return f
}

interface Corpo { s: number; lado: number; v: number; comp: number; faixa: number; jogador?: boolean }
function corpos(t: Transito, outros: readonly Outro[], sem?: CarroTransito): Corpo[] {
  const r: Corpo[] = []
  for (const o of t.carros) if (o !== sem && o.ativo) r.push({ s: o.proj.s, lado: o.proj.lado, v: vAoLongo(o.carro, o.proj.rumo), comp: o.carro.def.comprimento, faixa: o.faixa })
  for (const o of outros) r.push({ s: o.proj.s, lado: o.proj.lado, v: vAoLongo(o.carro, o.proj.rumo), comp: o.carro.def.comprimento, faixa: faixaDe(o.proj.lado), jogador: true })
  return r
}

/**
 * Dá para pôr um veículo de comprimento `comp` na faixa `f`, em `s`, andando a `v` m/s no
 * sentido dela? Não encosta em ninguém, não é batida certa (quem fica atrás precisaria frear
 * mais que `conforto`), na sua mão não fecha as duas faixas em `janela` m e na contramão não
 * fica a menos de `contraEspaco` m de outro da contramão. `passagem`: ele está saindo da frente de
 * um jogador, que então não conta como faixa ocupada (é a dele que vai abrir). `obra`: a faixa dele
 * fecha adiante e ele precisa entrar, mesmo que por um instante não sobre faixa livre.
 */
export function cabe(p: Pista, t: Transito, s: number, f: number, v: number, comp: number, outros: readonly Outro[] = [], sem?: CarroTransito, passagem = false, obra = false): boolean {
  const T = TRANSITO, L = p.comprimento, lado = T.faixas[f], sen = sentido(t, f)
  if (sen > 0 && fechadaEm(t.bloqueios, L, s, f, BLOQUEIO.ninguem) !== null) return false
  const ocupadas = new Set<number>([f])
  for (const o of corpos(t, outros, sem)) {
    const ds = difS(o.s - s, L) // > 0: o outro adiante na pista
    if (sen < 0) {
      if (sentido(t, o.faixa) < 0 && Math.abs(ds) < T.contraEspaco) return false
      if (Math.abs(o.lado - lado) < T.mesmaFaixa && Math.abs(ds) < (comp + o.comp) / 2 + 30) return false
      continue
    }
    if (sentido(t, o.faixa) > 0 && Math.abs(ds) < T.janela && !(passagem && o.jogador)) { ocupadas.add(o.faixa); ocupadas.add(faixaDe(o.lado)) } // quem troca ocupa as duas
    // na faixa: pelo lado ou porque está entrando nela (a troca já marcou a faixa nova)
    if (Math.abs(o.lado - lado) >= T.mesmaFaixa && o.faixa !== f) continue
    const sep = (comp + o.comp) / 2 + T.folga
    if (Math.abs(ds) < sep + 2) return false
    if (ds > 0 ? freioNecessario(v, o.v, ds - sep) > T.conforto : freioNecessario(o.v, v, -ds - sep) > T.conforto) return false
  }
  // na sua mão sempre sobra uma faixa livre na janela
  return sen < 0 || obra || !VIAS[t.via].mao.every((x) => ocupadas.has(x))
}

/** Põe (ou repõe) o veículo na faixa `f` em `s`, andando a `v` m/s no sentido dela. */
function colocar(p: Pista, t: Transito, k: CarroTransito, s: number, f: number, v: number) {
  const i = amostra(p, s), q = pontoLateral(p, i, TRANSITO.faixas[f]), c = k.carro
  c.x = q.x; c.y = q.y; c.psi = p.rumo[i] + (sentido(t, f) < 0 ? Math.PI : 0)
  c.vx = v; c.vy = 0; c.r = 0; c.delta = 0; c.ax = 0; c.ay = 0
  k.proj = projetar(p, c.x, c.y, i)
  k.faixa = f; k.lado = TRANSITO.faixas[f]; k.troca = null; k.parado = 0; k.teto = Infinity; k.dsAntes = null; k.ativo = true
  k.freando = false; k.chamado = 0; k.calado = 0; k.farolT = 0; k.alertaT = 0; k.buzinou = false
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
  // o mesmo sorteio, no resto da reta de 0 a 1, escolhe entre os leves
  const y = (x - cam - oni) / (1 - cam - oni), V = T.leves
  const tipo: TipoVeiculo = x < cam ? "caminhao" : x < cam + oni ? "onibus"
    : y < V.moto ? "moto" : y < V.moto + V.van ? "van" : y < V.moto + V.van + V.picape ? "picape" : "carro"
  if (tipo !== k.tipo) { const antes = k.carro; k.carro = novoCarro(DEFS[tipo]); k.carro.x = antes.x; k.carro.y = antes.y }
  k.tipo = tipo
  const [a, b] = T.cruzeiro[tipo]
  k.cruzeiro = (a + sortear(t) * (b - a)) / 3.6
  k.cor = Math.floor(sortear(t) * 64)
}

/** Um lugar entre `de` e `ate` m à frente do jogador, numa das `faixas`, onde o veículo cabe. */
function lugar(p: Pista, t: Transito, s0: number, de: number, ate: number, faixas: readonly number[], k: CarroTransito, outros: readonly Outro[]) {
  for (let tent = 0; tent < 12; tent++) {
    const s = s0 + de + sortear(t) * (ate - de)
    const f0 = Math.floor(sortear(t) * faixas.length)
    for (let d = 0; d < faixas.length; d++) {
      const f = faixas[(f0 + d) % faixas.length], v = 0.85 * (k.cruzeiro + cruzeiroDaFaixa(t, k, f))
      if (cabe(p, t, ((s % p.comprimento) + p.comprimento) % p.comprimento, f, v, k.carro.def.comprimento, outros, k)) return { s, f, v }
    }
  }
  return null
}

/** m/s a mais no cruzeiro de um carro na faixa `f` (a da esquerda é a rápida, na expressa). */
const cruzeiroDaFaixa = (t: Transito, k: CarroTransito, f: number) => (pesado(k.tipo) ? 0 : VIAS[t.via].porFaixa * f / 3.6)
/** As faixas da sua mão onde este veículo anda (caminhão e ônibus, só nas da direita). */
const faixasDo = (t: Transito, k: CarroTransito): readonly number[] => (pesado(k.tipo) ? VIAS[t.via].pesadas : VIAS[t.via].mao)

/** Repõe `k` adiante do jogador, na mão dele ou na contramão (null: não coube agora). */
function repor(p: Pista, t: Transito, k: CarroTransito, contra: boolean, s0: number, outros: readonly Outro[], de?: number, ate?: number) {
  const T = TRANSITO
  sortearTipo(t, k)
  const [a, b] = contra ? T.contraFrente : T.frente
  const l = lugar(p, t, s0, de ?? a, ate ?? b, contra ? VIAS[t.via].contra : faixasDo(t, k), k, outros)
  if (!l) return false
  colocar(p, t, k, l.s, l.f, l.v)
  k.repostos++
  return true
}

/** Quantos devem estar na pista agora, na sua mão e na contramão. */
export function quantos(intensidade: number, via: Via = "dupla") {
  const v = VIAS[via]
  return { mao: Math.round(mistura(v.quantosMao, intensidade)), contra: Math.round(mistura(v.quantosContra, intensidade)) }
}

/**
 * O trânsito do começo: espalhado à frente do jogador (de 80 m ao fim da janela de reposição),
 * já andando, com a reserva para quando a intensidade subir. A mesma semente dá o mesmo trânsito.
 * `grupos`: na sala com amigos, vagas para o trânsito de mais de um grupo de jogadores espalhados.
 */
export function novoTransito(p: Pista, semente: number, jogador: Outro, intensidade = 0, via: Via = "dupla", comBloqueios = false, grupos = 1): Transito {
  const T = TRANSITO, V = VIAS[via], vagasMao = V.quantosMao[1] * grupos
  const tr: Transito = { carros: [], semente: hashSemente(via === "dupla" ? "rodovia" : "rodovia-expressa", semente), intensidade, via, bloqueios: null, vagasMao }
  if (comBloqueios) tr.bloqueios = novosBloqueios(p, jogador.proj.s, V.mao, T.faixas, () => sortear(tr))
  const n = quantos(intensidade, via), total = vagasMao + V.quantosContra[1] * grupos
  for (let k = 0; k < total; k++) {
    const ct: CarroTransito = {
      carro: novoCarro(CARRO_RUA), tipo: "carro", proj: { i: 0, s: 0, lado: 0, rumo: 0 }, ativo: false, faixa: 0, lado: 0, troca: null,
      cruzeiro: 25, cor: 0, teto: Infinity, parado: 0, impacto: 0, dsAntes: null, repostos: 0, freando: false, chamado: 0, calado: 0, farolT: 0, alertaT: 0, buzinou: false,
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
    repor(p, tr, tr.carros[vagasMao + k], true, s0, [jogador], 150 + k * fatia, 150 + (k + 1) * fatia)
  }
  for (const c of tr.carros) c.repostos = 0
  return tr
}

/** O teto de quem vai na frente na mesma faixa e no mesmo sentido (m/s). */
function tetoDaFrente(p: Pista, t: Transito, k: CarroTransito, carros: readonly CarroTransito[], outros: readonly Outro[], jog: Outro | undefined): number {
  const L = p.comprimento, T = TRANSITO, sen = sentido(t, k.faixa), comp = k.carro.def.comprimento
  let teto = Infinity
  const ver = (c: Carro, s: number, lado: number, rumo: number, faixa: number) => {
    if (c === k.carro) return
    const ds = sen * difS(s - k.proj.s, L)
    if (ds <= 0 || ds > T.olha) return
    // quem troca de faixa olha as duas; quem está entrando na faixa dele já conta; e o lado
    // de verdade conta pela largura dos dois (o caminhão de 2,5 m encosta antes de 1,9 m)
    const encosta = Math.max(T.mesmaFaixa, (k.carro.def.largura + c.def.largura) / 2 + 0.6)
    if (Math.abs(lado - k.proj.lado) >= encosta && Math.abs(lado - k.lado) >= T.mesmaFaixa && faixa !== k.faixa) return
    const gap = ds - (comp + c.def.comprimento) / 2 - T.folga
    const vF = Math.max(0, sen * vAoLongo(c, rumo))
    teto = Math.min(teto, gap > 0 ? Math.sqrt(vF * vF + 2 * T.freada * gap) : Math.max(0, vF - 2))
  }
  for (const o of carros) if (o.ativo && sentido(t, o.faixa) === sen) ver(o.carro, o.proj.s, o.proj.lado, o.proj.rumo, o.faixa)
  // na sua mão eles freiam atrás do jogador; na contramão vêm retos, como no 2D
  if (sen > 0) for (const o of outros) ver(o.carro, o.proj.s, o.proj.lado, o.proj.rumo, faixaDe(o.proj.lado))
  // faixa fechada adiante (obra ou carro parado): quem não conseguiu sair para antes dela
  const obra = sen > 0 ? fechadaEm(t.bloqueios, L, k.proj.s, k.faixa, BLOQUEIO.sai) : null
  if (obra !== null && obra > -2) teto = Math.min(teto, Math.sqrt(2 * 2.5 * Math.max(0, obra - comp / 2 - 20)))
  // saindo da faixa fechada: até o corpo passar da divisa, ainda vale o que dá para frear
  if (sen > 0 && k.troca && t.bloqueios && Math.abs(k.proj.lado - T.faixas[k.troca.de]) < 1.75 + k.carro.def.largura / 2) {
    const d = fechadaEm(t.bloqueios, L, k.proj.s, k.troca.de, BLOQUEIO.sai)
    if (d !== null && d > -2) teto = Math.min(teto, 1.5 + Math.sqrt(2 * 2.5 * Math.max(0, d - comp / 2 - 4)))
  }
  // trava de pista cheia (a do 2D, traffic/faixas.ts): perto adiante do jogador, quem chega por
  // trás de alguém da outra faixa da mão segura a meia janela dele, senão as duas fecham
  if (sen > 0 && jog) {
    const adiante = difS(k.proj.s - jog.proj.s, L)
    if (adiante > -20 && adiante < T.trava) {
      // as outras faixas da mão com alguém logo adiante dele: se só a dele sobra, ele segura
      // (com duas faixas é a regra do 2D; com quatro, a parede só fecha se as outras três fecharam)
      const naFrente: CarroTransito[] = [], fechadas = new Set<number>()
      for (const o of carros) {
        if (o === k || !o.ativo || sentido(t, o.faixa) < 0 || o.faixa === k.faixa) continue
        const ds = difS(o.proj.s - k.proj.s, L)
        // só quem vem atrás segura (lado a lado, os dois frearem juntos não desfaz a parede)
        if (ds <= 0 || ds > T.janela) continue
        naFrente.push(o); fechadas.add(o.faixa)
      }
      if (fechadas.size >= VIAS[t.via].mao.length - 1) {
        for (const o of naFrente) {
          const ds = difS(o.proj.s - k.proj.s, L), vF = Math.max(0, vAoLongo(o.carro, o.proj.rumo)), gap = ds - T.janela / 2
          teto = Math.min(teto, gap > 0 ? Math.sqrt(vF * vF + 2 * T.freada * gap) : Math.max(0, vF - 2))
        }
      }
    }
  }
  return teto
}

/**
 * O volante e os pedais de quem segue a faixa: mira o lado da faixa e o rumo da pista (ao
 * contrário na contramão), com a curva da pista adiantada; gás e freio até o alvo.
 */
function dirigir(p: Pista, t: Transito, k: CarroTransito): Comando {
  const c = k.carro, d = c.def, i = k.proj.i, sen = sentido(t, k.faixa), v = velocidade(c)
  const rumo = p.rumo[i] + (sen < 0 ? Math.PI : 0)
  const dr = c.psi + deriva(c) - rumo, eRumo = Math.atan2(Math.sin(dr), Math.cos(dr))
  const eLado = sen * (k.proj.lado - k.lado) // > 0: à esquerda (dele) de onde quer estar
  const olhar = 6 + 0.35 * v
  const kappa = sen * p.k[i] - 2 * Math.sin(eRumo) / olhar - eLado / (olhar * olhar)
  const angulo = Math.atan((d.a + d.b) * kappa)
  const alvo = Math.min(k.cruzeiro + cruzeiroDaFaixa(t, k, k.faixa), k.teto)
  // gás de quem vai trabalhar, não de largada: no fundo, o pneu de rua patina acima de 90 km/h e
  // o carro rabeia para a faixa do lado (11/12, visto na expressa caótica)
  // (a moto tem o mesmo motor num quarto do peso: a mão é leve na mesma conta)
  const leve = Math.min(1, d.massa / CARRO_RUA.massa)
  const gas = v < alvo - 0.3 ? leve * Math.max(0.2, Math.min(0.6, (alvo - v) * 0.4)) : 0
  const freio = v > alvo + 0.3 ? Math.min(1, (v - alvo) * 0.3) : 0
  return { volante: 0, angulo, gas, freio, mao: false }
}

/** O jogador está na faixa `f`, do lado deste veículo ou chegando por trás? */
function colado(L: number, k: CarroTransito, f: number, o: Outro) {
  const ds = difS(k.proj.s - o.proj.s, L) // > 0: ele à frente do jogador
  return faixaDe(o.proj.lado) === f && ds > -10 && ds < TRANSITO.trocaJogador
}

/** Pode trocar para a outra faixa da mão agora? (cabe e o jogador não vem colado atrás nela) */
function podeTrocar(p: Pista, t: Transito, k: CarroTransito, f: number, outros: readonly Outro[], passagem = false, obra = false) {
  const L = p.comprimento
  if (outros.some((o) => colado(L, k, f, o))) return false
  return cabe(p, t, k.proj.s, f, vAoLongo(k.carro, k.proj.rumo), k.carro.def.comprimento, outros, k, passagem, obra)
}

/** Começa a troca para a faixa `f`, com `aviso` s de seta antes de sair do lugar. */
function trocar(k: CarroTransito, f: number, aviso: number) {
  k.troca = { de: k.faixa, resta: TRANSITO.trocaDura + aviso }
  k.faixa = f
}

/**
 * O que este veículo ouve do jogador e responde: dá passagem a quem pede com o farol ou a buzina
 * (de preferência para a direita, a faixa lenta), buzina para quem o fecha e pisca para quem vem
 * na contramão.
 */
function conversar(p: Pista, t: Transito, k: CarroTransito, jog: Outro, sinais: Readonly<Sinais> | null, outros: readonly Outro[], dt: number) {
  const C = CONVERSA, T = TRANSITO
  k.calado = Math.max(0, k.calado - dt); k.farolT = Math.max(0, k.farolT - dt); k.alertaT = Math.max(0, k.alertaT - dt)
  const ds = difS(k.proj.s - jog.proj.s, p.comprimento), perto = Math.abs(jog.proj.lado - k.proj.lado) < T.mesmaFaixa
  const falar = () => { if (k.calado > 0) return false; k.calado = C.calado; k.buzinou = true; return true }
  if (sentido(t, k.faixa) < 0) {
    if (perto && ds > 0 && ds < C.frente && vAoLongo(jog.carro, jog.proj.rumo) > 5 && falar()) k.farolT = C.farol
    return
  }
  // o jogador entrou na frente e ele teve de frear forte
  if (perto && ds < 0 && ds > -C.cola && vAoLongo(k.carro, k.proj.rumo) > k.teto + C.susto && velocidade(jog.carro) > 5 && falar()) k.farolT = C.farol
  if (!sinais || !(sinais.farol || sinais.buzina) || !perto || ds <= 0 || ds > C.alcance || k.troca) { if (k.chamado > 0) k.chamado = Math.max(0, k.chamado - dt); return }
  k.chamado += dt
  if (k.chamado < C.reage) return
  const pode = faixasDo(t, k)
  for (const f of [k.faixa - 1, k.faixa + 1]) if (pode.includes(f) && podeTrocar(p, t, k, f, outros, true)) { trocar(k, f, 0.3); k.chamado = 0; return }
  k.chamado = C.reage - C.insiste // não coube: tenta de novo daqui a pouco
}

/** O jogador mais perto de `s` (na sala, cada veículo conversa com o que está perto dele). */
function maisPerto(L: number, gente: readonly Outro[], s: number): Outro {
  let m = gente[0], d = Infinity
  for (const o of gente) { const x = Math.abs(difS(s - o.proj.s, L)); if (x < d) { d = x; m = o } }
  return m
}

/** `ds` m à frente de um jogador, este veículo já saiu de cena? (a contramão some logo que passa) */
const saiuDeCena = (ds: number, contra: boolean) => {
  const T = TRANSITO
  return contra ? ds < -T.contraAtras || ds > T.contraFrente[1] + 300 : ds < -T.atras || ds > T.longe
}

/** Nascendo a menos disto de outro jogador da sala, o veículo apareceria do nada na frente dele (m atrás e à frente). */
const A_VISTA = [120, 420] as const

/**
 * Na sala: o jogador com menos veículos em volta, se ainda faltam para `n` (null: ninguém precisa).
 * Quem anda junto divide o mesmo trânsito; quem se afasta ganha o dele, até acabarem as vagas.
 */
function quemPrecisa(tr: Transito, L: number, gente: readonly Outro[], contra: boolean, n: number): Outro | null {
  let alvo: Outro | null = null, menos = n
  const de = contra ? tr.vagasMao : 0, ate = contra ? tr.carros.length : tr.vagasMao
  for (const o of gente) {
    let c = 0
    for (let k = de; k < ate; k++) { const v = tr.carros[k]; if (v.ativo && !saiuDeCena(difS(v.proj.s - o.proj.s, L), contra)) c++ }
    if (c < menos) { menos = c; alvo = o }
  }
  return alvo
}

/** Repõe `k` adiante de `alvo` sem que apareça do nada na frente de outro jogador da sala. */
function reporNaSala(p: Pista, tr: Transito, k: CarroTransito, contra: boolean, alvo: Outro, gente: readonly Outro[], outros: readonly Outro[], idx: number) {
  const L = p.comprimento
  if (!repor(p, tr, k, contra, alvo.proj.s, outros)) return false
  if (gente.some((o) => { const ds = difS(k.proj.s - o.proj.s, L); return ds > -A_VISTA[0] && ds < A_VISTA[1] })) { guardar(k, idx); return false }
  return true
}

/**
 * Um passo de física do trânsito: cada um segue a sua faixa no cruzeiro (o teto atrás de
 * alguém), às vezes troca de faixa na sua mão, bate no guard-rail como os rivais e, batido e
 * longe, some. Quem ficou para trás do jogador (o primeiro de `outros`) volta adiante; a
 * quantidade e o tipo acompanham a intensidade. Colisão entre carros é de quem chama. `sinais`:
 * o farol e a buzina do jogador, que pedem passagem. `gente`: quantos de `outros`, do começo, são
 * jogadores (a sala com amigos): o trânsito mora em volta de todos, e cada um traz os seus sinais.
 */
export function passoTransito(tr: Transito, p: Pista, ar: Ar | null, dt: number, outros: readonly Outro[], sinais: Readonly<Sinais> | null = null, gente = 1) {
  const T = TRANSITO, L = p.comprimento, V = VIAS[tr.via], sala = gente > 1 ? outros.slice(0, gente) : null
  const n = quantos(tr.intensidade, tr.via), trocaPorS = mistura(T.troca, tr.intensidade) / 60
  let mao = 0, contra = 0
  const tentou = [false, false]
  tr.carros.forEach((k, idx) => {
    const contraSlot = idx >= tr.vagasMao, jog = sala ? maisPerto(L, sala, k.proj.s) : outros[0]
    if (!k.ativo) {
      if (sala) {
        // uma tentativa por passo e por mão já repõe de sobra (a conta de quem precisa passa por todos)
        if (tentou[contraSlot ? 1 : 0]) return
        tentou[contraSlot ? 1 : 0] = true
        const alvo = quemPrecisa(tr, L, sala, contraSlot, contraSlot ? n.contra : n.mao)
        if (alvo) reporNaSala(p, tr, k, contraSlot, alvo, sala, outros, idx)
        return
      }
      // reserva: entra quando a intensidade pede mais gente
      if (jog && (contraSlot ? contra < n.contra : mao < n.mao) && repor(p, tr, k, contraSlot, jog.proj.s, outros)) { if (contraSlot) contra++; else mao++ }
      return
    }
    if (contraSlot) contra++; else mao++
    const c = k.carro
    // troca de faixa na sua mão: escolhe, confere e anda de uma faixa à outra
    if (k.troca) {
      const esperando = k.troca.resta > T.trocaDura
      k.troca.resta -= dt
      // a seta acabou e o jogador apareceu na faixa: desiste e fica onde está
      if (esperando && k.troca.resta <= T.trocaDura && outros.some((o) => colado(L, k, k.faixa, o))) { k.faixa = k.troca.de; k.troca.resta = -T.assenta }
      const x = Math.max(0, Math.min(1, 1 - k.troca.resta / T.trocaDura)), suave = x * x * (3 - 2 * x)
      k.lado = T.faixas[k.troca.de] + (T.faixas[k.faixa] - T.faixas[k.troca.de]) * suave
      // a troca acaba com o carro já assentado na faixa nova (uns segundos depois do alvo chegar)
      if (k.troca.resta <= -T.assenta) { k.troca = null; k.lado = T.faixas[k.faixa] }
    } else if (!contraSlot && tr.bloqueios && fechadaEm(tr.bloqueios, L, k.proj.s, k.faixa, BLOQUEIO.sai) !== null) {
      // a faixa dele fecha adiante: entra na do lado assim que couber (sem guardar a janela livre,
      // senão na mão dupla ninguém sairia)
      const f = k.faixa === V.mao[0] ? V.mao[1] : k.faixa - 1, v = velocidade(c), d = fechadaEm(tr.bloqueios, L, k.proj.s, k.faixa, BLOQUEIO.sai)!
      // rápido demais para o que falta, freia mais um pouco antes de sair
      if ((v < 4 || d > 3 * v + c.def.comprimento / 2) && podeTrocar(p, tr, k, f, outros, false, true)) trocar(k, f, 0.4)
    } else if (!contraSlot && k.parado === 0 && sortear(tr) < trocaPorS * dt) {
      // para uma faixa vizinha das que ele pode usar (na dupla, a outra da mão)
      const pode = faixasDo(tr, k), viz = pode.filter((x) => Math.abs(x - k.faixa) === 1)
      const f = viz.length ? viz[Math.floor(sortear(tr) * viz.length)] : -1
      if (f >= 0 && podeTrocar(p, tr, k, f, outros)) trocar(k, f, T.seta)
    }
    k.teto = tetoDaFrente(p, tr, k, tr.carros, outros, jog)
    const fora = Math.abs(k.proj.lado) > p.meia + c.def.largura / 2
    if (jog) conversar(p, tr, k, jog, sala ? jog.sinais ?? null : sinais, outros, dt)
    const cmd = dirigir(p, tr, k)
    k.freando = cmd.freio > 0.12 || velocidade(c) < 0.5
    passoCarro(c, cmd, superficie(p, k.proj, fora), dt, ar, chaoDaPista(p, k.proj, c))
    k.proj = projetar(p, c.x, c.y, k.proj.i, k.proj)
    const m = segurarNoMuro(p, c, k.proj, dt)
    if (m.proj) k.proj = m.proj
    k.impacto = Math.max(k.impacto, m.vn)
    const preso = velocidade(c) < 1.5 && k.teto > 3 || Math.abs(deriva(c)) > 1.2
    k.parado = preso ? k.parado + dt : 0
    if (!jog) return
    const ds = difS(k.proj.s - jog.proj.s, L)
    // ficou para trás (ou longe demais à frente), ou sobrou com a intensidade baixa: sai de cena
    const longe = saiuDeCena(ds, contraSlot) && (!sala || sala.every((o) => saiuDeCena(difS(k.proj.s - o.proj.s, L), contraSlot)))
    const batidoLonge = k.parado > T.resgate && Math.abs(ds) > T.perto
    if (longe || batidoLonge) {
      if (sala) { guardar(k, idx); return } // volta pela reserva, na frente de quem precisa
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
  corredor: 0.6,    // s entre passar por um de cada lado para valer o CORREDOR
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

/** O combo que o placar mostra no máximo (x8): nenhuma meta pode pedir mais. */
export const COMBO_MAXIMO = PLACAR.comboMax + 1

export type FimTransito = "batida" | "preso"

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
  ultimo: { pontos: number; mult: number; t: number; contra: boolean; raspou: boolean; corredor: boolean } | null
  aviso: { estagio: number; t: number } | null
  /** Na via expressa: a melhor rodada desta corrida, as batidas e a última (o HUD mostra "-12.345"). */
  melhorRodada: number
  batidas: number
  zerou: { pontos: number; t: number; preso: boolean } | null
  /** Cones derrubados. */
  cones: number
  /** Relógio do último QUASE de cada lado (esquerda, direita) e quantas vezes passou entre dois. */
  lados: [number, number]
  corredores: number
}

export const novoPlacar = (): Placar => ({
  pontos: 0, combo: 0, comboT: 0, maiorCombo: 0, quase: 0, passou: 0, toques: 0, t: 0, m: 0, contramao: 0, estagio: 0, fim: null, ultimo: null, aviso: null,
  melhorRodada: 0, batidas: 0, zerou: null, cones: 0, lados: [-Infinity, -Infinity], corredores: 0,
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

/** O jogador está na contramão (o centro do carro passou da linha do meio; na via expressa, nunca). */
export const naContramao = (jog: Outro, via: Via = "dupla") => via === "dupla" && jog.proj.lado > 0

/**
 * Um passo do placar: os pontos da velocidade, o "QUASE!" de quem o jogador acabou de passar
 * (a distância ao longo da pista trocou de sinal, perto e mais rápido) e a intensidade que sobe
 * com os pontos. `t` é o relógio do mundo (para o HUD).
 */
export function passoPlacar(pl: Placar, tr: Transito, jog: Outro, p: Pista, dt: number, t: number) {
  if (pl.fim) return
  if (pl.comboT > 0) { pl.comboT -= dt; if (pl.comboT <= 0) perderCombo(pl) }
  const L = p.comprimento, vJ = vAoLongo(jog.carro, jog.proj.rumo), contra = naContramao(jog, tr.via)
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
    const doContra = sentido(tr, k.faixa) < 0
    const raspou = folga < PLACAR.raspou
    // passou entre dois, um de cada lado quase juntos (a costura do No Hesi): o segundo vale o dobro
    const lado = k.proj.lado > jog.proj.lado ? 0 : 1, corredor = t - pl.lados[1 - lado] < PLACAR.corredor
    pl.lados[lado] = t
    if (corredor) { pl.corredores++; pl.lados[1 - lado] = -Infinity }
    const m = (1 + pl.combo) * (contra ? PLACAR.contramao : 1) * (raspou ? 2 : 1) * (corredor ? 2 : 1), pts = (doContra ? PLACAR.baseContra : PLACAR.base) * m
    pl.pontos += pts
    pl.quase++
    pl.ultimo = { pontos: pts, mult: m, t, contra: doContra, raspou, corredor }
  }
  pl.melhorRodada = Math.max(pl.melhorRodada, pl.pontos)
  // a intensidade só sobe (na via expressa a batida zera os pontos, não o trânsito)
  tr.intensidade = Math.max(tr.intensidade, intensidadeDe(pl))
  const e = estagioDe(tr.intensidade)
  if (e > pl.estagio) { pl.estagio = e; pl.aviso = { estagio: e, t } }
}

/** Uma batida de verdade: a corrida acaba (o placar congela). */
export function bater(pl: Placar, fim: FimTransito = "batida") {
  if (pl.fim) return
  pl.fim = fim
  perderCombo(pl)
}

/**
 * Batida na via expressa: a rodada acaba (os pontos zeram, o combo também), a corrida segue e
 * a melhor rodada fica guardada (é ela que vira recorde).
 */
export function zerarRodada(pl: Placar, t: number, preso = false) {
  if (pl.fim) return
  pl.melhorRodada = Math.max(pl.melhorRodada, pl.pontos)
  pl.zerou = { pontos: pl.pontos, t, preso }
  pl.pontos = 0
  if (!preso) pl.batidas++
  perderCombo(pl)
}

/** O que fica salvo do melhor placar. */
export interface RecordeTransito { pontos: number; km: number; quase: number; combo: number }

export function resumo(pl: Placar): RecordeTransito {
  return { pontos: Math.max(pl.pontos, pl.melhorRodada), km: pl.m / 1000, quase: pl.quase, combo: pl.maiorCombo }
}

/** O recorde salvo, se for válido. */
export function lerRecordeTransito(txt: string | null): RecordeTransito | null {
  try {
    const r = JSON.parse(txt ?? "null") as RecordeTransito | null
    return r && Number.isFinite(r.pontos) && Number.isFinite(r.km) ? r : null
  } catch { return null }
}
