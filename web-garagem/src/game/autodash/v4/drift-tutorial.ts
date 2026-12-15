// AutoDash V4 — tutorial do Drift (dono, 07/12: "seria bom um tutorial no começo de como fazer
// um zerinho ou como entrar de lado numa curva simples… pique aqueles mapas de tutorial do
// Rocket League que ficam repetindo até você acertar"). Três lições num pátio largo, cada uma
// com o carro posto no mesmo lugar a cada tentativa: errou, volta para lá; acertou, a próxima.
// Sem desenho e sem Three: roda igual no teste e no jogo.
import { deriva, velocidade } from "./carro"
import { type Analogico } from "./gamepad"
import { ACERTO_DRIFT, type Drift, type Falta, novoDrift, passoDrift } from "./drift"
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

export type IdLicao = "meia-volta" | "zerinho" | "curva" | "sequencia" | "curva-longa" | "sequencia-longa"
/** O que a lição mede: o giro de lado parado, o tempo de lado nas curvas ou os pontos de uma sequência. */
export type TipoLicao = "zerinho" | "curva" | "sequencia"

export interface Licao {
  id: IdLicao
  tipo: TipoLicao
  /** Quanto pedir: voltas (zerinho), s de lado em cada curva (curva) ou pontos (sequência). */
  meta: number
  /** Curva: as curvas em que o tempo de lado conta, `meta` s em cada (passar da última sem
   * isso é erro). */
  curvas?: string[]
  /** O piloto de teste da volta inteira (pilotoDeDrift) mostra esta: emenda as curvas. */
  emenda?: boolean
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
  /** Os níveis a mais (dono, 09/12: "quer mais níveis, mais fáceis e mais difíceis"): meia
   * volta parado; de lado pelas Curvas 1 e 2 emendadas; e uma sequência bem mais longa. */
  meiaVolta: 0.5, deLadoNaCurvaLonga: 2, pontosSequenciaLonga: 8000,
  /** s mostrando "Boa!" ou "De novo" antes de pôr o carro no lugar. */
  pausa: 1.6,
}

const fmt = (n: number) => n.toLocaleString("pt-BR")

export const LICOES: readonly Licao[] = [
  {
    id: "meia-volta", tipo: "zerinho", meta: TUTORIAL.meiaVolta, titulo: "1 · Meia-volta",
    como: ["Parado: segure gás, esquerda e o freio de mão.", "A traseira solta e o carro vira de frente para trás. Só meia volta!"],
    largada: { fracao: 0.5, lado: 0, kmh: 0 }, tempo: 10,
  },
  {
    id: "zerinho", tipo: "zerinho", meta: TUTORIAL.voltasZerinho, titulo: "2 · Zerinho",
    como: ["Parado: segure gás, esquerda e o freio de mão juntos.", "A traseira solta e o carro gira de lado no lugar. Duas voltas!"],
    largada: { fracao: 0.5, lado: 0, kmh: 0 }, tempo: 15,
  },
  {
    id: "curva", tipo: "curva", meta: TUTORIAL.deLadoNaCurva, curvas: ["Curva 1"], titulo: "3 · Entrar de lado na curva",
    como: ["Chegando na curva: vire à esquerda e dê um toque no freio de mão.", "Depois gás para segurar a traseira de lado (1,5 s)."],
    largada: { fracao: 0.1, lado: -8, kmh: 60 }, tempo: 12,
  },
  {
    id: "sequencia", tipo: "sequencia", meta: TUTORIAL.pontosSequencia, titulo: "4 · Segure a sequência",
    como: [`Faça ${fmt(TUTORIAL.pontosSequencia)} pontos numa derrapagem só.`, "Ela entra quando o carro endireita; rodar ou sair perde tudo."],
    largada: { fracao: 0.1, lado: -8, kmh: 65 }, tempo: 20,
  },
  {
    id: "curva-longa", tipo: "curva", meta: TUTORIAL.deLadoNaCurvaLonga, curvas: ["Curva 1", "Curva 2"], emenda: true, titulo: "5 · A curva longa",
    como: ["As Curvas 1 e 2 emendam: entre de lado na 1 e não endireite.", `Dose o gás: ${fmt(TUTORIAL.deLadoNaCurvaLonga)} s de lado na 1 e mais ${fmt(TUTORIAL.deLadoNaCurvaLonga)} s na 2.`],
    largada: { fracao: 0.1, lado: -8, kmh: 65 }, tempo: 18,
  },
  {
    id: "sequencia-longa", tipo: "sequencia", meta: TUTORIAL.pontosSequenciaLonga, emenda: true, titulo: "6 · Sequência longa",
    como: [`${fmt(TUTORIAL.pontosSequenciaLonga)} pontos numa derrapagem só: o multiplicador sobe com o tempo.`, "Segure de lado o máximo que der e endireite antes de perder."],
    largada: { fracao: 0.1, lado: -8, kmh: 65 }, tempo: 30,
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
  /** s de lado em cada curva da lição de curva (na ordem de `curvas`); `deLado` é a soma. */
  deLado: number
  deLadoPor: number[]
  /** O placar de drift da tentativa (lição 3 e os pontos que aparecem em todas). */
  drift: Drift
  /** O piloto de teste está mostrando a lição (tecla 3): não conta tentativa nem passa de lição. */
  demo: boolean
}

export const novoTutorial = (t = 0): Tutorial => ({ licao: 0, fase: "tentando", desde: t, tentativa: 1, motivo: null, giro: 0, deLado: 0, deLadoPor: [], drift: novoDrift(), demo: false })

export const licaoAtual = (tu: Tutorial) => LICOES[Math.min(tu.licao, LICOES.length - 1)]

/** Quanto da lição de agora já foi feito (0..1), para a barra do HUD. */
export function progresso(tu: Tutorial): number {
  const l = licaoAtual(tu)
  if (tu.fase === "acertou" || tu.fase === "fim") return 1
  if (l.tipo === "zerinho") return Math.min(1, Math.abs(tu.giro) / (l.meta * 2 * Math.PI))
  if (l.tipo === "curva") {
    const n = Math.max(1, l.curvas?.length ?? 1)
    let feito = 0
    for (let k = 0; k < n; k++) feito += Math.min(l.meta, tu.deLadoPor[k] ?? 0)
    return Math.min(1, feito / (l.meta * n))
  }
  return Math.min(1, (tu.drift.atual * tu.drift.mult) / l.meta)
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
  tu.giro = 0; tu.deLado = 0; tu.deLadoPor = []; tu.drift = novoDrift(); tu.motivo = null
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
  if (l.tipo === "zerinho") {
    // no zerinho o carro gira de lado no lugar: rodar é o certo, então só conta o giro
    if (Math.abs(b) > TUTORIAL.derivaZerinho || velocidade(c) < 3) tu.giro += c.r * dt
    if (Math.abs(tu.giro) >= l.meta * 2 * Math.PI) { acertou(tu, t); return false }
  } else {
    // rodar e voltar vale (o 360): a lição 2 só pede o tempo de lado na curva, e a 3 erra quando
    // a sequência se perde (de costas por 1,5 s ou parado rodado)
    if (l.tipo === "curva") {
      const curvas = (l.curvas ?? []).map((nome) => w.pista.curvas.find((k) => k.nome === nome)!).filter(Boolean), ultima = curvas[curvas.length - 1]
      const k = curvas.findIndex((c) => w.proj.i >= c.ini && w.proj.i <= c.fim)
      if (k >= 0 && ang >= TUTORIAL.derivaCurva) { tu.deLado += dt; tu.deLadoPor[k] = (tu.deLadoPor[k] ?? 0) + dt }
      if (curvas.every((_c, j) => (tu.deLadoPor[j] ?? 0) >= l.meta)) { acertou(tu, t); return false }
      if (ultima && w.proj.i > ultima.fim + Math.round(20 / PASSO)) { errou(tu, curvas.length > 1 ? "Endireitou antes do fim da curva" : "Passou da curva sem ficar de lado", t); return false }
    } else {
      const u = tu.drift.ultimo
      if (u && !u.perdeu && u.pontos >= l.meta) { acertou(tu, t); return false }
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
  if (l.tipo === "zerinho") return (w) => {
    const t = w.t - t0
    return { volante: 1, gas: velocidade(w.carro) < 6 ? 1 : 0, freio: 0, mao: t > 0.6 && t < 1 }
  }
  const kmh = l.largada.kmh, basta = l.tipo === "sequencia" ? l.meta * 1.05 : Infinity
  // as lições de emendar: o piloto da volta inteira, tirando o pé quando a sequência já vale
  if (l.emenda) {
    // com o clutch kick no toque: o freio de mão sozinho trava a traseira e tira o embalo da entrada
    const volta = pilotoDeDrift(true)
    return (w) => {
      const a = volta(w)
      return tu.drift.atual * tu.drift.mult >= basta ? { ...a, gas: 0, mao: false } : a
    }
  }
  let puxou = -1, segurou = false
  return (w) => {
    const c = w.carro, p = w.pista, t = w.t - t0
    const curva1 = p.curvas.find((k) => k.nome === "Curva 1")
    if (puxou < 0 && curva1 && w.proj.i < curva1.ini - 12) return { volante: 0, gas: velocidade(c) < kmh / 3.6 ? 1 : 0, freio: 0, mao: false }
    if (puxou < 0) puxou = t
    // solta o freio de mão assim que o carro está de lado ou girando rápido (com ele travando a roda,
    // carro.ts RODA, o puxão inteiro rodava o carro)
    if (t - puxou < 0.35 && !segurou) {
      if (Math.abs(deriva(c)) < PILOTO_DRIFT.solta && Math.abs(c.r) < PILOTO_DRIFT.giro) return { volante: 1, gas: 0, freio: 0, mao: true }
      segurou = true
    }
    const j = (w.proj.i + 12) % p.n, mira = Math.atan2(p.y[j] - c.y, p.x[j] - c.x)
    const erro = mira - (c.psi + deriva(c)), volante = Math.max(-1, Math.min(1, 2.5 * Math.atan2(Math.sin(erro), Math.cos(erro))))
    // já vale o bastante: segue mirando e tira o pé, e o carro endireita
    if (tu.drift.atual * tu.drift.mult >= basta) return { volante, gas: 0, freio: 0, mao: false }
    return { volante, gas: velocidade(c) < 8 || Math.abs(deriva(c)) < 0.5 ? 1 : 0.25, freio: 0, mao: false }
  }
}

/**
 * Piloto de drift da volta inteira (dono, 08/12: "eu queria ver um bot conseguindo fazer a volta
 * completa, comigo spectando igual o tutorial"; e depois: "nem tem graça… tem que fazer drift
 * longo, acelerar, tem reta que dá para pegar +120 km/h"). Curva a curva:
 * - na reta acelera até `maxima` e freia forte (`freia` m/s²), em cima, para chegar à curva em
 *   √(`lateral` × raio) (~85 km/h na Primeira do Parque); nas retas de mais de `longa` m o gás
 *   fica no fundo até o ponto de frear (dono, 08/12: "acelerar e frear mais, ser mais bruto");
 * - a `antes` m dela, um toque de até `puxa` s no freio de mão com o volante para o lado da
 *   curva; solta assim que o carro está de lado (`solta` rad) ou girando rápido (`giro` rad/s);
 * - de lado, mira `mira` m à frente e até `dentro` m para dentro da curva, e dosa o gás pela
 *   deriva que vem (`prever` s à frente) para segurar perto de `deriva` rad; girando além da
 *   conta, contraesterça tudo; acima de `rapido` × a velocidade de entrada tira o pé, e na área de
 *   escape o gás cai para `fora`;
 * - entre curvas a menos de `liga` m segue de lado até a próxima (o drift emendado), e nas
 *   emendadas (o S, a Onda) não puxa de novo: a troca de lado sai do peso do carro.
 * Com `ganho` 2,5 o HAYATE entrava num pêndulo na Onda; com 1,6 quase não andava de lado.
 * Com a traseira Solta o carro gira com pouco: o piloto mira `soltaDeriva` rad a menos, põe até
 * `soltaGas` menos de gás e puxa o freio de mão `soltaPuxa` mais curto (sem isso o ZÊNITE rodava
 * oito vezes em três voltas).
 * Na reta, saindo de lado, o volante amortece o giro (`amortece`) e o gás alivia enquanto o carro
 * chicoteia (`chicote` rad/s); de lado para o lado errado na curva, idem (`amorteceErrado`). Com o
 * vento do jogo o piloto virava a favor do chicote e rodava (25 rodadas em 216 voltas; agora 3).
 * Com a roda de giro próprio (15/12, carro.ts RODA) a traseira patinando demora uns décimos para
 * voltar a agarrar: o piloto alivia o gás quando a roda passa `patina` acima do carro (`alivia` por
 * fração a mais, até `patinaMin`), como quem ouve o giro disparar, e na área de escape põe só `fora`.
 */
export const PILOTO_DRIFT = { lateral: 9, maxima: 45, antes: 12, liga: 60, puxa: 0.35, solta: 0.35, giro: 1.9, prever: 0.25, mira: 12, dentro: 8, deriva: 0.7, freia: 12, longa: 90, rapido: 1.05, fora: 0.4, soltaDeriva: 0.3, soltaGas: 0.45, soltaPuxa: 0.4, amortece: 0.4, chicote: 0.8, amorteceErrado: 0.3, ganho: 2, patina: 0.1, alivia: 4, patinaMin: 0.5 }

/** `embreagem`: no toque do freio de mão aperta a embreagem com o pé no fundo e solta (o clutch kick). */
export function pilotoDeDrift(embreagem = false): (w: Mundo) => Analogico {
  const P = PILOTO_DRIFT
  let puxou = -1, curvaPuxada = -1, bAntes = 0, tAntes = -1
  return (w) => {
    const c = w.carro, p = w.pista, i = w.proj.i, v = velocidade(c), b = deriva(c)
    // para onde a deriva vai: o gás olha `prever` s à frente (o V8 abre o ângulo rápido)
    const abre = tAntes >= 0 && w.t > tAntes ? (Math.abs(b) - bAntes) / (w.t - tAntes) : 0
    bAntes = Math.abs(b); tAntes = w.t
    // o giro disparando (a roda patinando bem acima do carro, carro.ts RODA) é a traseira indo
    // embora: alivia pelo som, antes do chicote (a roda leva uns décimos para voltar a agarrar)
    const dispara = c.girando && v > 3 ? Math.max(0, (c.vRoda ?? v) / v - 1 - P.patina) : 0
    const alivio = Math.max(P.patinaMin, 1 - dispara * P.alivia)
    const bLogo = Math.abs(b) + Math.max(0, abre) * P.prever
    // traseira mais solta que a média (drift.ts, ACERTO_DRIFT.equilibrio): menos ângulo, menos gás
    // e um toque mais curto no freio de mão (dono, 08/12: "se perdeu algumas vezes com o ZÊNITE")
    const solto = Math.max(0, Math.min(1, (ACERTO_DRIFT.equilibrio.media - c.def.equilibrio) / (ACERTO_DRIFT.equilibrio.media - ACERTO_DRIFT.equilibrio.solta)))
    const meta = P.deriva - P.soltaDeriva * solto, teto = 1 - P.soltaGas * solto
    // a curva onde está e a próxima (pelas amostras, dando a volta)
    const frente = (k: number) => (k - i + p.n) % p.n
    const dentro = p.curvas.findIndex((k) => frente(k.ini) > frente(k.fim) || i === k.ini)
    // mira um ponto à frente; na curva, até `dentro` m para o lado de dentro (de lado o carro abre)
    // (pela curvatura média em volta do ponto: na troca de lado do S a mira passa de um lado ao outro aos poucos)
    const j = (i + Math.round(P.mira / PASSO)) % p.n
    let km = 0
    for (let d = -10; d <= 10; d++) km += p.k[(j + d + p.n) % p.n] / 21
    const lado = Math.max(-1, Math.min(1, km * 120)) * Math.min(P.dentro, p.meia - 3)
    const alvo = Math.atan2(p.y[j] + Math.cos(p.rumo[j]) * lado - c.y, p.x[j] - Math.sin(p.rumo[j]) * lado - c.x)
    const erro = alvo - (c.psi + b)
    const volante = Math.max(-1, Math.min(1, P.ganho * Math.atan2(Math.sin(erro), Math.cos(erro))))
    let prox = -1
    for (let k = 0; k < p.curvas.length; k++) if (k !== dentro && (prox < 0 || frente(p.curvas[k].ini) < frente(p.curvas[prox].ini))) prox = k
    const cp = p.curvas[prox], ate = frente(cp.ini) * PASSO
    // o toque no freio de mão, uma vez por curva, se ela não emenda na de agora
    const emenda = dentro >= 0 && frente(p.curvas[dentro].fim) * PASSO < P.antes + 5
    if (puxou < 0 && curvaPuxada !== prox && ate < P.antes && !emenda && Math.abs(b) < 0.3) { puxou = w.t; curvaPuxada = prox }
    if (puxou >= 0 && w.t - puxou < P.puxa * (1 - P.soltaPuxa * solto) && Math.abs(b) < P.solta && Math.abs(c.r) < P.giro) return embreagem ? { volante: cp.lado, gas: 1, freio: 0, mao: true, embreagem: true } : { volante: cp.lado, gas: 0, freio: 0, mao: true }
    puxou = -1
    // depois do toque o carro já está de lado, mesmo que a curva ainda não tenha começado
    // e nas retas curtas entre duas curvas segue de lado até a próxima (o drift longo, emendado)
    const naCurva = dentro >= 0 ? dentro : (curvaPuxada === prox && ate < P.antes + 2) || (Math.abs(b) > 0.25 && ate < P.liga) ? prox : -1
    if (naCurva >= 0) {
      // de lado: segura a deriva perto da meta (mais gás abre, menos fecha)
      // o gás cai com a deriva passando da meta; devagar e quase reto, um mínimo para não parar
      // de lado para o lado errado (a troca do S): pouco gás, o peso vira o carro
      const certo = -b * p.curvas[naCurva].lado
      // e acima da velocidade de entrada desta curva, sem gás (na emendada o carro chega embalado)
      const rapido = v > P.rapido * Math.min(P.maxima, Math.sqrt(P.lateral * p.curvas[naCurva].raio))
      const gas = rapido ? 0 : certo < -0.15 ? 0.2 : teto * Math.max(0, Math.min(1, (meta + 0.25 - bLogo) / 0.5))
      const gasRoda = gas * alivio
      // girando além da conta: contraesterço todo para fora
      // de lado para o lado errado (o chicote no meio da curva): amortece o giro, não vira a favor dele
      const ld = p.curvas[naCurva].lado, amortecido = Math.max(-1, Math.min(1, volante - P.amorteceErrado * c.r))
      const segura = certo > meta + 0.15 && bLogo > meta + 0.35 ? -ld : certo < -0.15 ? amortecido : volante
      // abriu para a área de escape: tira o pé (o carro fecha a linha e não chega ao muro)
      const fora = Math.abs(w.proj.lado) > p.meia ? P.fora : 1
      return { volante: segura, gas: (v < 6 && Math.abs(b) < 0.6 ? Math.max(gasRoda, 0.5) : gasRoda) * fora, freio: 0, mao: false }
    }
    // na reta: endireita e chega na próxima na velocidade de entrada. Saindo de lado, a traseira
    // volta com força e o carro chicoteia para o outro lado: o volante amortece o giro (`amortece`
    // rad/s por volante) e o gás alivia enquanto ele gira rápido (no vento, o ZÊNITE rodava ali)
    const reta = Math.max(-1, Math.min(1, volante - P.amortece * c.r))
    const chicote = Math.abs(c.r) > P.chicote
    const entrada = Math.min(P.maxima, Math.sqrt(P.lateral * cp.raio))
    const freiaJa = v > entrada && v * v - entrada * entrada > 2 * P.freia * Math.max(0, ate - P.antes)
    if (freiaJa) return { volante: reta, gas: 0, freio: 1, mao: false }
    // nas retas longas, gás no fundo até o ponto de frear (dono: "ser mais bruto"); nas curtas
    // entre curvas, chega embalado só até a entrada (ali o carro vem de lado e roda fácil)
    const anterior = p.curvas[(prox - 1 + p.curvas.length) % p.curvas.length]
    const longa = ((cp.ini - anterior.fim + p.n) % p.n) * PASSO > P.longa
    const pe = longa || v < entrada || ate > 60 ? 1 : 0
    return { volante: reta, gas: (Math.abs(b) > 0.35 || chicote ? 0.3 * pe : pe) * (Math.abs(b) > 0.1 ? alivio : 1), freio: 0, mao: false }
  }
}
