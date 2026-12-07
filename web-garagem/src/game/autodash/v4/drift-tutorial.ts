// AutoDash V4 — tutorial do Drift (dono, 07/12: "seria bom um tutorial no começo de como fazer
// um zerinho ou como entrar de lado numa curva simples… pique aqueles mapas de tutorial do
// Rocket League que ficam repetindo até você acertar"). Três lições num pátio largo, cada uma
// com o carro posto no mesmo lugar a cada tentativa: errou, volta para lá; acertou, a próxima.
// Sem desenho e sem Three: roda igual no teste e no jogo.
import { deriva, velocidade } from "./carro"
import { type Analogico } from "./gamepad"
import { type Drift, type Falta, novoDrift, passoDrift } from "./drift"
import { type Mundo, resgatar } from "./mundo"
import { PASSO, type PistaDef, projetar } from "./pista"

/**
 * O Pátio: um triângulo de cantos redondos com 40 m de asfalto, largo para o zerinho e com
 * curvas de 45 m de raio (as de 3ª marcha), todas para a esquerda. Fica fora de PISTAS: não
 * tem recorde, medalha nem rivais, só o tutorial.
 */
export const PISTA_PATIO: PistaDef = {
  id: "patio-drift",
  nome: "Pátio de Drift",
  largura: 40,
  grama: 8,
  pecas: [
    { tipo: "reta", m: 0, livre: true, nome: "Reta do Zerinho" },
    { tipo: "arco", raio: 45, graus: 120, nome: "Curva 1" },
    { tipo: "reta", m: 0, livre: true, nome: "Reta 2" },
    { tipo: "arco", raio: 45, graus: 120, nome: "Curva 2" },
    { tipo: "reta", m: 80, nome: "Reta 3" },
    { tipo: "arco", raio: 45, graus: 120, nome: "Curva 3" },
  ],
}

export type IdLicao = "zerinho" | "curva" | "sequencia"

export interface Licao {
  id: IdLicao
  titulo: string
  /** O que fazer, em duas linhas curtas (o HUD mostra embaixo do título). */
  como: [string, string]
  /** Onde o carro começa: fração da Reta do Zerinho, lado (m, > 0 à esquerda) e km/h. */
  largada: { fracao: number; lado: number; kmh: number }
  /** s para acertar antes de recomeçar. */
  tempo: number
}

export const TUTORIAL = {
  /** Zerinho: voltas completas do carro de lado. */
  voltasZerinho: 2,
  /** rad de deriva para o giro contar como zerinho (~20°). */
  derivaZerinho: 0.35,
  /** Entrar de lado: s com ≥ 20° de deriva dentro da Curva 1. */
  deLadoNaCurva: 1.5,
  derivaCurva: 0.35,
  /** Sequência: pontos de uma só, fechada sem perder. */
  pontosSequencia: 2000,
  /** s mostrando "Boa!" ou "De novo" antes de pôr o carro no lugar. */
  pausa: 1.6,
}

export const LICOES: readonly Licao[] = [
  {
    id: "zerinho", titulo: "1 · Zerinho",
    como: ["Parado: segure gás, esquerda e o freio de mão juntos.", "A traseira solta e o carro gira de lado no lugar. Duas voltas!"],
    largada: { fracao: 0.5, lado: 0, kmh: 0 }, tempo: 15,
  },
  {
    id: "curva", titulo: "2 · Entrar de lado na curva",
    como: ["Chegando na curva: vire à esquerda e dê um toque no freio de mão.", "Depois gás para segurar a traseira de lado (1,5 s)."],
    largada: { fracao: 0.1, lado: -8, kmh: 60 }, tempo: 12,
  },
  {
    id: "sequencia", titulo: "3 · Segure a sequência",
    como: [`Faça ${TUTORIAL.pontosSequencia.toLocaleString("pt-BR")} pontos numa derrapagem só.`, "Ela entra quando o carro endireita; rodar ou sair perde tudo."],
    largada: { fracao: 0.1, lado: -8, kmh: 65 }, tempo: 20,
  },
]

export type FaseTutorial = "tentando" | "acertou" | "errou" | "fim"

export interface Tutorial {
  licao: number
  fase: FaseTutorial
  /** Relógio do mundo quando a fase começou. */
  desde: number
  /** Tentativas na lição de agora (a 1ª é 1). */
  tentativa: number
  /** Por que a tentativa acabou (o HUD mostra). */
  motivo: string | null
  /** rad girados de lado (zerinho) e s de lado na curva (lição 2). */
  giro: number
  deLado: number
  /** O placar de drift da tentativa (lição 3 e os pontos que aparecem em todas). */
  drift: Drift
  /** O piloto de teste está mostrando a lição (tecla 3): não conta tentativa nem passa de lição. */
  demo: boolean
}

export const novoTutorial = (t = 0): Tutorial => ({ licao: 0, fase: "tentando", desde: t, tentativa: 1, motivo: null, giro: 0, deLado: 0, drift: novoDrift(), demo: false })

export const licaoAtual = (tu: Tutorial) => LICOES[Math.min(tu.licao, LICOES.length - 1)]

/** Quanto da lição de agora já foi feito (0..1), para a barra do HUD. */
export function progresso(tu: Tutorial): number {
  const l = licaoAtual(tu)
  if (tu.fase === "acertou" || tu.fase === "fim") return 1
  if (l.id === "zerinho") return Math.min(1, Math.abs(tu.giro) / (TUTORIAL.voltasZerinho * 2 * Math.PI))
  if (l.id === "curva") return Math.min(1, tu.deLado / TUTORIAL.deLadoNaCurva)
  return Math.min(1, (tu.drift.atual * tu.drift.mult) / TUTORIAL.pontosSequencia)
}

/** Põe o carro no começo da lição: no lugar, alinhado com a pista e na velocidade dela. */
export function posicionar(w: Mundo, tu: Tutorial) {
  const p = w.pista, l = licaoAtual(tu), reta = p.retas.find((r) => r.nome === "Reta do Zerinho")
  const i0 = reta ? reta.ini : 0, i1 = reta ? reta.fim : Math.round(80 / PASSO)
  // resgatar() já zera o carro e a projeção; daqui ele vai para o lugar da lição
  w.proj = projetar(p, p.x[i0], p.y[i0], i0)
  resgatar(w)
  const i = Math.round(i0 + (i1 - i0) * l.largada.fracao), h = p.rumo[i], c = w.carro
  c.x = p.x[i] - Math.sin(h) * l.largada.lado; c.y = p.y[i] + Math.cos(h) * l.largada.lado; c.psi = h
  c.vx = l.largada.kmh / 3.6
  c.cambio.marcha = l.largada.kmh > 45 ? 2 : 1
  w.proj = projetar(p, c.x, c.y, i)
  w.voltaIni = null; w.invalida = false
  tu.giro = 0; tu.deLado = 0; tu.drift = novoDrift(); tu.motivo = null
}

function errou(tu: Tutorial, motivo: string, t: number) { tu.fase = "errou"; tu.motivo = motivo; tu.desde = t }
function acertou(tu: Tutorial, t: number) { tu.fase = "acertou"; tu.motivo = null; tu.desde = t }

/**
 * Um passo do tutorial. Devolve true quando o carro deve ir para o começo da lição (depois
 * de "Boa!" ou "De novo"): quem chama faz `posicionar`.
 */
export function passoTutorial(tu: Tutorial, w: Mundo, falta: Falta, dt: number): boolean {
  const t = w.t, c = w.carro
  if (tu.fase === "fim") return false
  if (tu.fase !== "tentando") {
    if (t - tu.desde < TUTORIAL.pausa) return false
    // a demonstração acaba e a lição volta para o jogador, do jeito que estava
    if (tu.demo) { tu.demo = false; tu.fase = "tentando"; tu.desde = t; return true }
    if (tu.fase === "acertou") {
      tu.licao++
      tu.tentativa = 1
      if (tu.licao >= LICOES.length) { tu.fase = "fim"; tu.desde = t; return false }
    } else tu.tentativa++
    tu.fase = "tentando"; tu.desde = t
    return true
  }
  const l = licaoAtual(tu), b = c.vx > 0 ? deriva(c) : 0, ang = Math.abs(b)
  passoDrift(tu.drift, c, falta, dt, t)
  if (falta.muro) { errou(tu, "Bateu no muro", t); return false }
  if (falta.fora) { errou(tu, "Saiu do asfalto", t); return false }
  if (l.id === "zerinho") {
    // no zerinho o carro gira de lado no lugar: rodar é o certo, então só conta o giro
    if (Math.abs(b) > TUTORIAL.derivaZerinho || velocidade(c) < 3) tu.giro += c.r * dt
    if (Math.abs(tu.giro) >= TUTORIAL.voltasZerinho * 2 * Math.PI) { acertou(tu, t); return false }
  } else {
    // rodar e voltar vale (o 360): a lição 2 só pede o tempo de lado na curva, e a 3 erra quando
    // a sequência se perde (de costas por 1,5 s ou parado rodado)
    if (l.id === "curva") {
      const curva = w.pista.curvas.find((k) => k.nome === "Curva 1")
      const dentro = curva ? w.proj.i >= curva.ini && w.proj.i <= curva.fim : Math.abs(w.pista.k[w.proj.i]) > 0
      if (dentro && ang >= TUTORIAL.derivaCurva) tu.deLado += dt
      if (tu.deLado >= TUTORIAL.deLadoNaCurva) { acertou(tu, t); return false }
      if (curva && w.proj.i > curva.fim + Math.round(20 / PASSO)) { errou(tu, "Passou da curva sem ficar de lado", t); return false }
    } else {
      const u = tu.drift.ultimo
      if (u && !u.perdeu && u.pontos >= TUTORIAL.pontosSequencia) { acertou(tu, t); return false }
      if (u?.perdeu) { errou(tu, "Perdeu a sequência (ficou de costas ou parou)", t); return false }
    }
  }
  if (t - tu.desde > l.tempo) errou(tu, "Acabou o tempo", t)
  return false
}

/** O piloto de teste mostra a lição de agora do começo (sem contar tentativa). */
export function mostrarComoFaz(w: Mundo, tu: Tutorial) {
  if (tu.fase === "fim") return
  tu.demo = true; tu.fase = "tentando"; tu.desde = w.t; tu.motivo = null
  posicionar(w, tu)
}

/**
 * O piloto de teste de cada lição, no analógico (o mesmo dos testes, que provam que a lição dá
 * para fazer). Zerinho: volante no fundo, um toque no freio de mão e o gás dosado abaixo de
 * ~25 km/h. Curva e sequência: reto até a Curva 1; lá, um toque de 0,35 s no freio de mão com o
 * volante no fundo, e depois mira um ponto 12 amostras à frente (a direção de drift aponta as
 * rodas para onde o carro anda) e dosa o gás para segurar ~30° de lado. Na sequência, tira o
 * pé quando ela já vale o bastante, para fechar.
 */
export function pilotoDeTeste(tu: Tutorial, t0: number): (w: Mundo) => Analogico {
  const l = licaoAtual(tu)
  if (l.id === "zerinho") return (w) => {
    const t = w.t - t0
    return { volante: 1, gas: velocidade(w.carro) < 7 ? 1 : 0, freio: 0, mao: t > 0.6 && t < 1 }
  }
  const kmh = l.largada.kmh, basta = l.id === "sequencia" ? TUTORIAL.pontosSequencia * 1.05 : Infinity
  let puxou = -1
  return (w) => {
    const c = w.carro, p = w.pista, t = w.t - t0
    const curva1 = p.curvas.find((k) => k.nome === "Curva 1")
    if (puxou < 0 && curva1 && w.proj.i < curva1.ini - 12) return { volante: 0, gas: velocidade(c) < kmh / 3.6 ? 1 : 0, freio: 0, mao: false }
    if (puxou < 0) puxou = t
    if (t - puxou < 0.35) return { volante: 1, gas: 0, freio: 0, mao: true }
    const j = (w.proj.i + 12) % p.n, mira = Math.atan2(p.y[j] - c.y, p.x[j] - c.x)
    const erro = mira - (c.psi + deriva(c)), volante = Math.max(-1, Math.min(1, 2.5 * Math.atan2(Math.sin(erro), Math.cos(erro))))
    // já vale o bastante: segue mirando e tira o pé, e o carro endireita
    if (tu.drift.atual * tu.drift.mult >= basta) return { volante, gas: 0, freio: 0, mao: false }
    return { volante, gas: velocidade(c) < 8 || Math.abs(deriva(c)) < 0.5 ? 1 : 0.25, freio: 0, mao: false }
  }
}
