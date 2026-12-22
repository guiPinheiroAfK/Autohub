// AutoDash V4 — o safety car (dono, 22/12: "segue pro safety car"). Quando um rival fica
// parado ou destruído na pista, sai o carro de segurança: bandeira amarela na pista toda,
// ninguém ultrapassa, todo mundo em fila atrás dele. Com a pista limpa (o guincho levou o
// carro) e ao menos quase uma volta de fila, ele apaga as luzes e entra no box; a corrida volta
// quando o líder cruza a linha (a relargada), e até lá ainda não se ultrapassa.
//
// Ele não tem física: anda pela linha de corrida num ritmo calmo (uma fração do perfil de
// velocidade), e na entrada do box pela faixa de passagem da pit lane. Os rivais o enxergam como
// mais um carro à frente (disputa.ts segue quem vai adiante) e o jogador bate nele como num
// rival. Sem Three: o desenho é do render3d.ts.

import { type Carro, type CarroDef, novoCarro } from "./carro"
import type { EstadoSC } from "./online/protocolo"
import { type Trajeto } from "./linha"
import { type Pit, faixaPassagem } from "./pit"
import { type Pista, type Projecao, pontoLateral } from "./pista"

export const SAFETY_CAR = {
  /** s com um rival parado (ou destruído) na pista até chamar o safety car. */
  parado: 6,
  /** Voltas que ainda faltam, no mínimo, para valer a pena chamar. */
  faltam: 2,
  /** Vezes por corrida, no máximo. */
  maximo: 2,
  /** O ritmo: esta fração do perfil de corrida, entre `piso` e `teto` m/s. */
  ritmo: 0.62, piso: 24, teto: 42,
  /** m/s² ganhando e perdendo velocidade. */
  acel: 4, freia: 7,
  /** m à frente do líder em que ele entra na pista. */
  frente: 140,
  /** Fração de volta que o líder anda atrás dele, no mínimo, antes de ele apagar as luzes. */
  fila: 0.5,
  /** m: o líder que cruzou a linha há menos que isto quando ele entra no box já relarga. */
  linhaAtras: 150,
  /** km/h do limitador no box: ele entra devagar pela pit lane. */
  noBox: 22,
}

export type FaseSafetyCar = "fora" | "pista" | "entrando" | "relargada"

export interface SafetyCar {
  fase: FaseSafetyCar
  /** O carro, só para quem olha: posição, rumo e velocidade (os rivais e a batida usam). */
  carro: Carro
  proj: Projecao
  /** m da volta (0..L), m desde a largada (como `distanciaCorrida`, para a ordem) e m/s. */
  s: number; m: number; v: number
  /** O líder (m desde a largada) quando a fila começou: a volta mínima conta daí. */
  liderNaSaida: number
  /** A pista ficou limpa (o carro parado voltou a andar ou o guincho levou). */
  limpa: boolean
  /** Quantas vezes já saiu nesta corrida. */
  vezes: number
  /** Na pit lane: ele saiu da pista e anda pela faixa de passagem. */
  naPit: boolean
  /** Volta do líder em que a relargada vale (o líder cruza a linha). */
  relargaEm: number
}

/** O safety car guardado, fora da pista. */
export function novoSafetyCar(def: CarroDef): SafetyCar {
  return { fase: "fora", carro: novoCarro(def), proj: { i: 0, s: 0, lado: 0, rumo: 0 }, s: 0, m: 0, v: 0, liderNaSaida: 0, limpa: false, vezes: 0, naPit: false, relargaEm: 0 }
}

/** Ele está mexendo na corrida (amarela geral, sem ultrapassar)? */
export const comandaACorrida = (sc: SafetyCar) => sc.fase !== "fora"

/** Ele está na pista, à vista (os rivais o seguem e o jogador bate nele)? */
export const naPistaSC = (sc: SafetyCar) => sc.fase === "pista" || sc.fase === "entrando"

/**
 * Chama o safety car: `liderS` e `liderM` são onde o líder está (m da volta e m desde a
 * largada). Ele entra `frente` m adiante dele, já no ritmo de quem chega.
 */
export function chamarSafetyCar(sc: SafetyCar, p: Pista, t: Trajeto, liderS: number, liderM: number, v: number) {
  sc.fase = "pista"; sc.vezes++; sc.limpa = false; sc.naPit = false
  sc.s = (liderS + SAFETY_CAR.frente) % p.comprimento; sc.m = liderM + SAFETY_CAR.frente
  sc.v = Math.max(SAFETY_CAR.piso, Math.min(v, SAFETY_CAR.teto))
  sc.liderNaSaida = liderM
  posar(sc, p, t, null)
}

/** m de `de` até `ate` andando para a frente na volta de `L` m. */
const adiante = (de: number, ate: number, L: number) => ((ate - de) % L + L) % L
const suave = (u: number) => { const v = Math.min(1, Math.max(0, u)); return v * v * (3 - 2 * v) }

/** O lado (m) em que ele anda agora: a linha de corrida, ou a faixa da pit lane entrando no box. */
function ladoEm(sc: SafetyCar, p: Pista, t: Trajeto, pit: Pit | null, k: number, s: number): number {
  const linha = t.n[k]
  if (!pit || !sc.naPit) return linha
  return linha + (faixaPassagem(pit) - linha) * suave(adiante(pit.entra, s, p.comprimento) / Math.max(1, adiante(pit.entra, pit.limita, p.comprimento)))
}

/** Põe o carro em `sc.s` (entre duas amostras da linha) com o rumo e a velocidade. */
function posar(sc: SafetyCar, p: Pista, t: Trajeto, pit: Pit | null) {
  const N = t.n.length, passo = p.comprimento / N, u = sc.s / passo
  const k0 = Math.floor(u) % N, k1 = (k0 + 1) % N, f = u - Math.floor(u)
  const la = ladoEm(sc, p, t, pit, k0, k0 * passo), lb = ladoEm(sc, p, t, pit, k1, k1 * passo)
  const a = pontoLateral(p, Math.round(k0 * p.n / N) % p.n, la)
  const b = pontoLateral(p, Math.round(k1 * p.n / N) % p.n, lb)
  const c = sc.carro
  c.x = a.x + (b.x - a.x) * f; c.y = a.y + (b.y - a.y) * f
  c.psi = Math.atan2(b.y - a.y, b.x - a.x)
  c.vx = sc.v; c.vy = 0; c.r = 0
  // onde ele está na pista sai do próprio caminho (projetar com a dica se perdia e os rivais o
  // viam longe dali, sem frear atrás dele)
  const i = Math.floor(sc.s / (p.comprimento / p.n)) % p.n
  sc.proj = { i, s: sc.s, lado: la + (lb - la) * f, rumo: p.rumo[i] }
}

/** O que a sala manda dele (online/protocolo.ts): só o dono o move; os outros o seguem. */
export function estadoDoSC(sc: SafetyCar): EstadoSC {
  return { fase: sc.fase, s: sc.s, m: sc.m, v: sc.v, naPit: sc.naPit, vezes: sc.vezes }
}

/** m de erro a partir do qual o convidado põe o safety car de uma vez onde o dono diz. */
const SALTO_SC = 25

/**
 * No convidado da sala: o safety car segue o que o dono manda. `recebido` (só no quadro em que
 * chega) vem com `atraso` s de viagem: ele vai para onde o dono diz, adiantado pelo atraso (de
 * uma vez se está longe, aos poucos se está perto, para não pular); entre uma mensagem e outra,
 * anda na velocidade que veio.
 */
export function seguirSafetyCar(sc: SafetyCar, p: Pista, t: Trajeto, pit: Pit | null, recebido: EstadoSC | null, atraso: number, dt: number) {
  const L = p.comprimento
  if (recebido) {
    const estava = naPistaSC(sc)
    sc.fase = recebido.fase; sc.naPit = recebido.naPit; sc.v = recebido.v; sc.vezes = recebido.vezes
    const s = (recebido.s + recebido.v * atraso) % L, m = recebido.m + recebido.v * atraso
    const erro = ((s - sc.s) % L + 1.5 * L) % L - L / 2
    if (!estava || Math.abs(erro) > SALTO_SC) { sc.s = s; sc.m = m } else { sc.s = ((sc.s + erro * 0.3) % L + L) % L; sc.m += erro * 0.3 }
  }
  if (!naPistaSC(sc)) return
  sc.s = (sc.s + sc.v * dt) % L; sc.m += sc.v * dt
  posar(sc, p, t, pit)
}

/**
 * Um passo. `perfil`: a velocidade de corrida na linha (por amostra); `pit`: a pit lane, se a
 * pista tem (sem ela, ele sai da pista na linha de chegada). `lider`: onde o líder está e quanto
 * andou. Devolve o que mudou, para o jogo avisar.
 */
export function passoSafetyCar(sc: SafetyCar, p: Pista, t: Trajeto, perfil: Float64Array, pit: Pit | null, lider: { s: number; m: number }, dt: number): "entra" | "relargada" | "verde" | null {
  if (sc.fase === "fora") return null
  const L = p.comprimento, S = SAFETY_CAR
  if (sc.fase === "relargada") {
    // a corrida volta quando o líder cruza a linha
    if (lider.m >= sc.relargaEm) { sc.fase = "fora"; return "verde" }
    return null
  }
  const N = t.n.length, k = Math.floor(sc.s / (L / N)) % N
  let alvo = Math.max(S.piso, Math.min(S.teto, perfil[k] * S.ritmo))
  if (sc.naPit) alvo = S.noBox / 3.6
  sc.v = alvo > sc.v ? Math.min(alvo, sc.v + S.acel * dt) : Math.max(alvo, sc.v - S.freia * dt)
  const antes = sc.s
  sc.s = (sc.s + sc.v * dt) % L; sc.m += sc.v * dt
  let evento: "entra" | "relargada" | null = null
  // pista limpa e fila feita: apaga as luzes e entra no box nesta volta
  if (sc.fase === "pista" && sc.limpa && lider.m - sc.liderNaSaida >= S.fila * L) { sc.fase = "entrando"; evento = "entra" }
  if (sc.fase === "entrando") {
    const cruzou = (marco: number) => adiante(antes, marco, L) < sc.v * dt + 1e-9
    // entrou no box (ou passou a linha, sem box): a relargada é na próxima vez que o líder
    // cruzar a linha (a pit lane pode passar da linha: o líder cruza antes de ele sumir)
    if ((pit && !sc.naPit && cruzou(pit.entra)) || (!pit && cruzou(0))) {
      sc.naPit = !!pit
      // (se a entrada do box fica logo depois da linha e o líder já a cruzou, vale esta passagem)
      sc.relargaEm = Math.ceil((lider.m - S.linhaAtras) / L) * L
      if (!pit) { sc.fase = "relargada"; return "relargada" }
    }
    if (sc.naPit && lider.m >= sc.relargaEm) { sc.fase = "fora"; sc.naPit = false; return "verde" }
    // sumiu de vista na linha do limitador
    if (pit && sc.naPit && cruzou(pit.limita)) { sc.fase = "relargada"; sc.naPit = false; return "relargada" }
  }
  posar(sc, p, t, pit)
  return evento
}
