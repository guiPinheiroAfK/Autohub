// AutoDash V4 — Arrancada (dono, 07/12: "modos novos… Arrancada"). Um quarto de milha (402 m)
// saindo parado, numa reta de arrancada própria, lado a lado com um rival no mesmo carro. A
// largada é a "árvore" do drag: três amarelas, meio segundo cada, e a verde. Ninguém segura o
// carro: andar antes da verde é queimar (luz vermelha). A reação é da verde até o carro sair
// do lugar; o tempo da prova (ET) conta de quando o carro sai até a chegada, com as parciais
// de 60 pés (18,3 m) e do oitavo de milha (201 m), e a velocidade na passagem dos 402 m.
// Ganha quem cruza primeiro: reação + ET. Com a embreagem dá para subir o giro parado e soltar
// na verde (motor.ts): a largada no tranco.
// Sem desenho e sem Three: roda igual no teste e no jogo.
import { ASFALTO, type Carro, type CarroDef, type Comando, novoCarro, passoCarro, velocidade } from "./carro"
import { PASSO, type Pista, type PistaDef, projetar, type Projecao } from "./pista"

/**
 * A reta de arrancada: 1 km reto (a prova e a área de frenagem) e a volta de retorno, um
 * triângulo de curvas largas que fecha o traçado. Duas faixas em 24 m de asfalto. Fica fora de
 * PISTAS, como o Pátio do tutorial.
 */
export const PISTA_ARRANCADA: PistaDef = {
  id: "reta-arrancada",
  nome: "Reta da Arrancada",
  largura: 24,
  grama: 10,
  pecas: [
    { tipo: "reta", m: 1000, nome: "Reta da Arrancada" },
    { tipo: "arco", raio: 80, graus: 120, nome: "Retorno 1" },
    { tipo: "reta", m: 0, livre: true, nome: "Volta 1" },
    { tipo: "arco", raio: 80, graus: 120, nome: "Retorno 2" },
    { tipo: "reta", m: 0, livre: true, nome: "Volta 2" },
    { tipo: "arco", raio: 80, graus: 120, nome: "Retorno 3" },
  ],
}

export const ARRANCADA = {
  /** m: o quarto de milha, o oitavo e os 60 pés. */
  distancia: 402.336,
  oitavo: 201.168,
  pes60: 18.288,
  /** m do começo da reta até a linha de largada. */
  largada: 60,
  /** m do meio da pista ao meio de cada faixa (o jogador na esquerda, o rival na direita). */
  faixa: 5,
  /** s parado antes da primeira amarela: sorteado entre um e outro (não dá para adivinhar). */
  prepararMin: 1.2,
  prepararMax: 2.4,
  /** s entre as amarelas e da última até a verde (a árvore "esportiva"). */
  intervalo: 0.5,
  amarelas: 3,
  /** m que o carro anda para contar como saiu (o feixe da linha). */
  saiu: 0.15,
  /**
   * O rival é gente (dono, 08/12: "parece que ele já sabe quando pisca o verde… o tempo é sempre
   * o mesmo"). `rivalReacao`: s entre a verde e o pé dele, sorteado; a reação medida soma ~0,2 s
   * do carro até andar 15 cm, então fica entre ~0,35 e ~0,6 s, a de quem joga no teclado. Em
   * `rivalQueima` das provas ele chuta a verde e queima. Na largada ele às vezes erra o pé:
   * `rivalHesita` s com `rivalHesitaGas` de gás (o carro afoga ou patina e perde uns décimos);
   * numa em quatro o erro é grande.
   */
  rivalReacao: [0.15, 0.42] as const,
  rivalQueima: 0.06,
  rivalHesita: { pequeno: 0.12, grande: [0.25, 0.6] as const, chanceGrande: 0.25 },
  rivalHesitaGas: 0.45,
  /** s depois da verde em que a prova acaba mesmo sem todo mundo chegar. */
  limite: 25,
  /** Reação até aqui é "perfeita". */
  perfeita: 0.05,
}

export type FaseArrancada = "preparar" | "arvore" | "correndo" | "fim"

export interface Corredor {
  /** m andados desde a linha de largada (ao longo da reta). */
  s: number
  /** Instante (relógio da prova) em que saiu do lugar, e a reação (negativa: queimou). */
  saiuEm: number | null
  reacao: number | null
  queimou: boolean
  /** Tempos desde a saída (ET) em cada marca, e a velocidade (km/h) nos 402 m. */
  t60: number | null
  t201: number | null
  t402: number | null
  v402: number | null
}

export interface Arrancada {
  fase: FaseArrancada
  /** s desde o começo (relógio da prova). */
  t: number
  /** Instante da primeira amarela e da verde. */
  amarelaEm: number
  verdeEm: number
  /** Amarelas acesas agora (0..3) e se a verde acendeu. */
  acesas: number
  verde: boolean
  jog: Corredor
  rival: Corredor
  /** Reação sorteada do rival (s depois da verde; negativa: ele vai queimar). */
  reacaoRival: number
  /** s em que o rival sai com o pé errado (gás `rivalHesitaGas`) antes de pisar fundo. */
  hesitaRival: number
  /** Quem ganhou, quando acabar ("empate" só se os dois queimarem ou ninguém sair). */
  vencedor: "jogador" | "rival" | "empate" | null
}

export type EventoArrancada = { tipo: "amarela"; n: number } | { tipo: "verde" } | { tipo: "saiu"; quem: "jogador" | "rival"; reacao: number; queimou: boolean } | { tipo: "chegou"; quem: "jogador" | "rival" } | { tipo: "fim" }

const corredor = (): Corredor => ({ s: 0, saiuEm: null, reacao: null, queimou: false, t60: null, t201: null, t402: null, v402: null })

/**
 * `sorte`, `sorteRival` e `sorteLargada` em [0, 1): a espera antes das amarelas, a reação do
 * rival (abaixo de `rivalQueima`, ele queima) e o pé dele na largada.
 */
export function novaArrancada(sorte = Math.random(), sorteRival = Math.random(), sorteLargada = Math.random()): Arrancada {
  const A = ARRANCADA, amarelaEm = A.prepararMin + sorte * (A.prepararMax - A.prepararMin)
  const q = A.rivalQueima, [r0, r1] = A.rivalReacao, H = A.rivalHesita
  const reacaoRival = sorteRival < q ? -0.24 - sorteRival * 2 : r0 + ((sorteRival - q) / (1 - q)) * (r1 - r0)
  const grande = sorteLargada < H.chanceGrande
  const hesitaRival = grande ? H.grande[0] + (sorteLargada / H.chanceGrande) * (H.grande[1] - H.grande[0]) : ((sorteLargada - H.chanceGrande) / (1 - H.chanceGrande)) * H.pequeno
  return {
    fase: "preparar", t: 0, amarelaEm, verdeEm: amarelaEm + A.amarelas * A.intervalo, acesas: 0, verde: false,
    jog: corredor(), rival: corredor(), reacaoRival, hesitaRival, vencedor: null,
  }
}

/** Total de quem correu (reação + ET), ou Infinity se queimou ou não chegou. */
export const total = (c: Corredor) => c.queimou || c.t402 === null || c.reacao === null ? Infinity : c.reacao + c.t402

/** Avança o corredor para `s` m (velocidade `v` m/s) e marca saída e parciais. */
function andar(a: Arrancada, c: Corredor, quem: "jogador" | "rival", s: number, v: number, dt: number, ev: EventoArrancada[]) {
  const antes = c.s
  c.s = s
  if (c.saiuEm === null && s > ARRANCADA.saiu) {
    c.saiuEm = a.t; c.reacao = a.t - a.verdeEm; c.queimou = c.reacao < 0
    ev.push({ tipo: "saiu", quem, reacao: c.reacao, queimou: c.queimou })
  }
  if (c.saiuEm === null) return
  // o instante exato em que passou cada marca, pela fração do passo
  const marca = (m: number) => antes < m && s >= m ? a.t - dt * ((s - m) / Math.max(1e-9, s - antes)) - c.saiuEm! : null
  c.t60 ??= marca(ARRANCADA.pes60)
  c.t201 ??= marca(ARRANCADA.oitavo)
  if (c.t402 === null) {
    const t = marca(ARRANCADA.distancia)
    if (t !== null) { c.t402 = t; c.v402 = v * 3.6; ev.push({ tipo: "chegou", quem }) }
  }
}

/**
 * Um passo da prova: a árvore, e onde está cada um (m desde a linha e m/s). Devolve o que
 * aconteceu (para o som e o HUD).
 */
export function passoArrancada(a: Arrancada, dt: number, sJog: number, vJog: number, sRiv: number, vRiv: number): EventoArrancada[] {
  const ev: EventoArrancada[] = []
  if (a.fase === "fim") return ev
  a.t += dt
  const A = ARRANCADA
  if (!a.verde) {
    const n = a.t < a.amarelaEm ? 0 : Math.min(A.amarelas, 1 + Math.floor((a.t - a.amarelaEm) / A.intervalo))
    if (n > 0 && a.fase === "preparar") a.fase = "arvore"
    while (a.acesas < n) { a.acesas++; ev.push({ tipo: "amarela", n: a.acesas }) }
    if (a.t >= a.verdeEm) { a.verde = true; a.acesas = 0; a.fase = "correndo"; ev.push({ tipo: "verde" }) }
  }
  andar(a, a.jog, "jogador", sJog, vJog, dt, ev)
  andar(a, a.rival, "rival", sRiv, vRiv, dt, ev)
  const acabou = (a.jog.t402 !== null || a.jog.queimou) && a.rival.t402 !== null
  if (acabou || (a.verde && a.t - a.verdeEm > A.limite)) {
    a.fase = "fim"
    const tj = total(a.jog), tr = total(a.rival)
    a.vencedor = tj === tr ? "empate" : tj < tr ? "jogador" : "rival"
    ev.push({ tipo: "fim" })
  }
  return ev
}

/** Onde cada faixa começa: amostra da linha de largada e o lado (m, > 0 à esquerda). */
export function pontoDeLargada(p: Pista, lado: number) {
  const i = Math.round(ARRANCADA.largada / PASSO), h = p.rumo[i]
  return { i, x: p.x[i] - Math.sin(h) * lado, y: p.y[i] + Math.cos(h) * lado, psi: h }
}

/** Põe o carro parado na linha, na faixa `lado`. */
export function porNaFaixa(p: Pista, c: Carro, lado: number): Projecao {
  const g = pontoDeLargada(p, lado)
  c.x = g.x; c.y = g.y; c.psi = g.psi
  c.vx = 0; c.vy = 0; c.r = 0; c.delta = 0; c.ax = 0; c.ay = 0
  c.cambio.marcha = 1; c.cambio.re = false; c.cambio.rpm = c.def.motor.rpmLenta; c.cambio.trocando = 0; c.cambio.pedido = 0; c.cambio.kick = 0
  return projetar(p, c.x, c.y, g.i)
}

/** m andados desde a linha, ao longo da reta (a projeção, que não conta o zigue-zague). */
export const andado = (proj: Projecao) => proj.s - ARRANCADA.largada

/**
 * O rival: o mesmo carro, câmbio automático e controle de tração, na faixa da direita. Fica no
 * freio até a verde mais a reação dele (às vezes chuta e sai antes); aí gás, com o pé errado
 * no começo por `hesitaRival` s, e no fundo, mirando o meio da faixa.
 */
export class RivalArrancada {
  carro: Carro
  proj: Projecao
  private pista: Pista
  constructor(pista: Pista, def: CarroDef) {
    this.pista = pista
    this.carro = novoCarro(def)
    this.proj = porNaFaixa(pista, this.carro, -ARRANCADA.faixa)
  }

  passo(a: Arrancada, dt: number) {
    const c = this.carro, p = this.pista
    // vai na reação dele (que pode ser antes da verde: queima), com o pé errado no começo
    const pe = a.verdeEm + a.reacaoRival, vai = a.acesas + (a.verde ? 1 : 0) > 0 && a.t >= pe && a.fase !== "fim"
    const gas = a.t < pe + a.hesitaRival ? ARRANCADA.rivalHesitaGas : 1
    const passou = a.rival.t402 !== null
    // segue o meio da faixa: erro de lado e de rumo, como um volante de verdade
    const erroLado = this.proj.lado - -ARRANCADA.faixa
    const erroRumo = Math.atan2(Math.sin(c.psi - p.rumo[this.proj.i]), Math.cos(c.psi - p.rumo[this.proj.i]))
    const volante = Math.max(-1, Math.min(1, -0.08 * erroLado - 2.5 * erroRumo))
    const cmd: Comando = vai && !passou ? { volante, gas, freio: 0, mao: false } : { volante, gas: 0, freio: passou || !vai ? 1 : 0, mao: false }
    passoCarro(c, cmd, ASFALTO, dt)
    this.proj = projetar(p, c.x, c.y, this.proj.i)
  }

  get s() { return andado(this.proj) }
  get v() { return velocidade(this.carro) }
}

/** O que fica salvo da melhor arrancada (por carro e acerto). */
export interface RecordeArrancada { et: number; reacao: number; t60: number; t201: number; v402: number }

export function recordeDe(c: Corredor): RecordeArrancada | null {
  if (c.queimou || c.t402 === null || c.reacao === null || c.t60 === null || c.t201 === null || c.v402 === null) return null
  return { et: c.t402, reacao: c.reacao, t60: c.t60, t201: c.t201, v402: c.v402 }
}

export function lerRecordeArrancada(txt: string | null): RecordeArrancada | null {
  try {
    const r = JSON.parse(txt ?? "null") as RecordeArrancada | null
    return r && Number.isFinite(r.et) && Number.isFinite(r.v402) ? r : null
  } catch { return null }
}
