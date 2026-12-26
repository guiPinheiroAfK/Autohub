// AutoDash V4 — Arrancada (dono, 07/12: "modos novos… Arrancada"). Um quarto de milha (402 m)
// saindo parado, numa reta de arrancada própria, lado a lado com um rival no mesmo carro. A
// largada é a "árvore" do drag: três amarelas, meio segundo cada, e a verde. Ninguém segura o
// carro: andar antes da verde é queimar (luz vermelha). A reação é da verde até o carro sair
// do lugar; o tempo da prova (ET) conta de quando o carro sai até a chegada, com as parciais
// de 60 pés (18,3 m) e do oitavo de milha (201 m), e a velocidade na passagem dos 402 m.
// Ganha quem cruza primeiro: reação + ET. Com a embreagem dá para subir o giro parado e soltar
// na verde (motor.ts): a largada no tranco.
//
// O que separa a arrancada de "andar reto" (dono, 08/12: "pista própria… divisões de track,
// punições por escorregadas, freiada bruta com paraquedas para nível profissional"):
// - cada um tem a sua faixa: passar da linha do meio ou da borda é desclassificar;
// - escorregar de lado no meio da prova (a traseira sai mais que `escorrega.graus`) custa
//   `escorrega.s` s no total, uma vez por escorregada;
// - o freio é de carro de arrancada (pneu fino na frente, disco leve): `freio` do pedal depois
//   da saída. Depois da chegada é o paraquedas (freio de mão) que segura o carro rápido; quem
//   não para até o fim da área de frenagem (`frenagem` m depois da chegada) é desclassificado.
//
// Arrancada 2 (lote 5, dono 09/12: "precisa de skill, não só W… se não, quem larga melhor
// sempre ganha"):
// - estágio: o jogador começa atrás da linha e encosta o carro sozinho. As luzes de pré-estágio
//   e de estágio acendem pela distância; a árvore só começa com ele parado no estágio
//   (`ESTAGIO`). Passar da linha antes da verde continua sendo queimar;
// - carro preparado (`preparado`): pneu de arrancada e motor acertado, mais forte;
// - a largada no tranco vira um turbo (`TURBO`): soltar a embreagem com giro alto dá um
//   empurrão a mais por meio segundo, e quanto mais alto o giro, mais chance de a traseira sair
//   de lado (é preciso corrigir, senão a escorregada custa tempo ou a faixa).
// Arrancada 3 (dono, 09/12: "o bot tem uma certa vantagem… às vezes você queimou estando no lugar
// certo… sem controle de tração, igual uma arrancada normal de um carro forte: se você não
// controlar o volante, ele sai de lado e beija a parede"):
// - a saída de cada um conta de onde ele parou (o jogador no estágio, o rival na linha), e o
//   estágio vai de `ESTAGIO.stage` antes da linha até `ESTAGIO.fundo` depois: parar um palmo
//   adiante não queima nem dá vantagem a ninguém;
// - sem controle de tração, para os dois (`comandoDaArrancada`; a direção fica como o jogador deixou);
// - patinando, a traseira anda pelas ondulações da faixa (`RABISCO`): quem não corrige o volante
//   e não dosa o pé sai de lado. O rival dosa o pé como gente, cada prova com uma mão.
// Sem desenho e sem Three: roda igual no teste e no jogo.
import { ASFALTO, type Carro, type CarroDef, type Comando, deriva, novoCarro, passoCarro, velocidade } from "./carro"
import { EMBREAGEM } from "./motor"
import { PASSO, type Pista, type PistaDef, montarPista, projetar, type Projecao } from "./pista"

/**
 * A reta de arrancada: 1 km reto (a prova e a área de frenagem) e a volta de retorno, um
 * triângulo de curvas largas que fecha o traçado. Duas faixas em 24 m de asfalto. Fica fora de
 * PISTAS, como o Pátio do tutorial.
 */
export const PISTA_ARRANCADA: PistaDef = {
  id: "reta-arrancada",
  nome: "Reta da Arrancada",
  largura: 20,
  grama: 2,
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
  /** s depois da verde em que a prova acaba mesmo sem todo mundo chegar (e parar). */
  limite: 40,
  /** Escorregada: deriva acima de `graus` (volta a contar abaixo de `solta`) a mais de `kmh`; custa `s`. */
  escorrega: { graus: 4, solta: 2, kmh: 30, s: 0.2 },
  /** Fração do freio do carro que o pedal dá depois da saída (o freio leve de arrancada). */
  freio: 0.25,
  /**
   * O paraquedas: `cda` m² de arrasto a mais, cheio `enche` s depois de `atraso` s do puxão.
   * O rival puxa `rival` s depois da chegada, se passou dela acima de `rivalKmh`.
   */
  paraquedas: { cda: 8, atraso: 0.3, enche: 0.5, rival: 0.35, rivalKmh: 150 },
  /** m depois da chegada até o fim da área de frenagem: quem passa dele andando é desclassificado. */
  frenagem: 250,
  /** m/s abaixo dos quais o carro conta como parado. */
  parado: 0.5,
  /** Reação até aqui é "perfeita". */
  perfeita: 0.05,
}

/**
 * O estágio (lote 5): m atrás da linha em que o jogador começa; o feixe de pré-estágio e o de
 * estágio (m antes da linha: a frente do carro passa deles); s parado no estágio para a árvore
 * armar; e a espera sorteada (s) do estágio até a primeira amarela.
 * Arrancada 4 (dono, 22/12: "toda a parte de ajeitar o carro… como se fosse um carro de vdd"):
 * com a árvore ainda apagada, passar do estágio não queima: as luzes apagam e dá para voltar de
 * ré e encostar de novo. Só quem passa `desiste` m da linha sem armar a árvore saiu da prova
 * (queimou). O rival também encosta: começa `recua` m atrás e anda devagar (`rivalEncosta` m/s)
 * até a linha; a árvore só arma com os dois no estágio.
 */
export const ESTAGIO = { recua: 3, pre: -0.8, stage: -0.4, fundo: 0.4, parado: 0.4, espera: [0.6, 1.4] as const, desiste: 6, rivalEncosta: 1.2 }

/**
 * O rabisco (arrancada 3): com a traseira patinando, as ondulações da faixa (duas ondas de
 * `ondas` m, fases sorteadas por prova e por faixa) empurram a traseira de lado com até
 * `guinada` rad/s². Com pneu agarrando, nada.
 */
export const RABISCO = { guinada: 8, ondas: [11, 29] as const }

/** O pé do rival (arrancada 3): patinando ele alivia `alivia`/s até `min`, agarrando volta `volta`/s. A mão sorteada vai de `mao[0]` a `mao[1]` disso. */
export const PE_RIVAL = { alivia: 4, volta: 2.5, min: 0.35, mao: [0.55, 1.1] as const }

/**
 * O turbo da largada (lote 5): a fração do corte acima da qual o giro na hora de soltar conta;
 * `empurra` m/s² a mais por `dura` s com o giro no corte; e a chance de a traseira sair de lado
 * (de `chance0` no giro mínimo a `chance1` no corte): a traseira é empurrada de lado com até
 * `guinada` rad/s² enquanto o turbo empurra, já andando (parado o giro se perdia e nada mudava).
 */
export const TURBO = { giro: 0.6, empurra: 5, dura: 0.6, chance0: 0.1, chance1: 0.6, guinada: 4 }

/**
 * O carro de arrancada: motor acertado. Lote 5: pneu ×1,15 e motor ×1,35, e nem sem controle de
 * tração a roda patinava. Arrancada 3 (09/12) tentou pneu ×0,95 e motor ×1,6 com o volante cru: o
 * dono achou impossível ("pior que drift… o ZÊNITE é muito forte"); um robô com 0,18 s de reação
 * rodava 180° em todos. Agora pneu ×1,0 e motor ×1,35, com a direção do jogador: pé no fundo sem
 * volante sai da faixa; corrigindo, escorrega 1–2 vezes e chega; o rival fica 0,1–0,3 s perto.
 * Depois o dono pediu "um pouquinho mais… sensação de sabão até uns 120 km/h, depois gruda":
 * atrás a aderência sai a 75% e sobe até a inteira aos 120 km/h (`sabao`), com o pneu ×1,05. A
 * deriva corrigindo vai a 8–19° (era 4–7°); a 65% o TAIFU saía da faixa mesmo corrigindo.
 */
export const PREPARADO: { aderencia: number; torque: number; sabao?: { mu: number; ate: number } } = { aderencia: 1.05, torque: 1.35, sabao: { mu: 0.75, ate: 120 / 3.6 } }

/** O mesmo carro, preparado para a arrancada (só na arrancada; a física dos outros modos não muda). */
export function preparado(d: CarroDef): CarroDef {
  if (d.preparada) return d // a picape já sai de fábrica assim (carros.ts, VAQUEIRO)
  return { ...d, mu: d.mu * PREPARADO.aderencia, sabao: PREPARADO.sabao, motor: { ...d.motor, curva: d.motor.curva.map(([r, t]) => [r, t * PREPARADO.torque] as const) } }
}

export type FaseArrancada = "preparar" | "arvore" | "correndo" | "fim"

export type Falta = "faixa" | "frenagem"

export interface Corredor {
  /** Lado da faixa: +1 a esquerda (o jogador), -1 a direita (o rival). */
  lado: 1 | -1
  /** m andados desde onde ele largou (ao longo da reta). */
  s: number
  /** m da linha até onde ele parou para largar (no estágio do jogador; o rival larga na linha). */
  zero: number
  /** Fase das ondulações da faixa dele (0..1, `RABISCO`). */
  onda: number
  /** Instante (relógio da prova) em que saiu do lugar, e a reação (negativa: queimou). */
  saiuEm: number | null
  reacao: number | null
  queimou: boolean
  /** Tempos desde a saída (ET) em cada marca, e a velocidade (km/h) nos 402 m. */
  t60: number | null
  t201: number | null
  t402: number | null
  v402: number | null
  /** Desclassificado: saiu da faixa ou não parou na área de frenagem. */
  falta: Falta | null
  /** Escorregadas e os s que custaram. */
  escorregadas: number
  punicao: number
  escorregando: boolean
  /** Relógio da prova em que puxou o paraquedas. */
  paraquedas: number | null
  /** m depois da chegada em que parou. */
  parou: number | null
}

/** O que a prova precisa saber de cada carro a cada passo. */
export interface Medida {
  /** m desde a linha, m/s, m do meio da pista (> 0 à esquerda), deriva (rad) e largura do carro (m). */
  s: number; v: number; lado: number; deriva: number; largura: number
}

/** A medida do carro na reta. */
export const medir = (proj: Projecao, c: Carro): Medida => ({ s: andado(proj), v: velocidade(c), lado: proj.lado, deriva: deriva(c), largura: c.def.largura })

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
  /** A mão do rival nesta prova (0..1): quão rápido ele sente a traseira e alivia (`PE_RIVAL.mao`). */
  maoRival: number
  /** Quem ganhou, quando acabar ("empate" só se os dois queimarem ou ninguém sair). */
  vencedor: "jogador" | "rival" | "empate" | null
  /**
   * O estágio do jogador (lote 5; null na sala ao vivo, onde a árvore é a da sala): as luzes,
   * os s parado no estágio e o sorteio da espera até as amarelas.
   */
  estagio: { pre: boolean; stage: boolean; parado: number; sorte: number; passou: boolean; rivalPronto: boolean } | null
  /** O turbo da largada: até quando empurra e com que força (0..1); null antes de soltar. */
  turbo: { ate: number; forca: number; deLado: boolean; lado: number } | null
}

export type Quem = "jogador" | "rival"
export type EventoArrancada = { tipo: "amarela"; n: number } | { tipo: "verde" } | { tipo: "saiu"; quem: Quem; reacao: number; queimou: boolean } | { tipo: "chegou"; quem: Quem }
  | { tipo: "escorregou"; quem: Quem } | { tipo: "falta"; quem: Quem; falta: Falta } | { tipo: "paraquedas"; quem: Quem } | { tipo: "fim" }

const corredor = (lado: 1 | -1, onda = 0): Corredor => ({
  lado, s: 0, zero: 0, onda, saiuEm: null, reacao: null, queimou: false, t60: null, t201: null, t402: null, v402: null,
  falta: null, escorregadas: 0, punicao: 0, escorregando: false, paraquedas: null, parou: null,
})

/**
 * `sorte`, `sorteRival` e `sorteLargada` em [0, 1): a espera antes das amarelas, a reação do
 * rival (abaixo de `rivalQueima`, ele queima) e o pé dele na largada.
 */
export function novaArrancada(sorte = Math.random(), sorteRival = Math.random(), sorteLargada = Math.random(), comEstagio = false): Arrancada {
  const A = ARRANCADA, amarelaEm = A.prepararMin + sorte * (A.prepararMax - A.prepararMin)
  const q = A.rivalQueima, [r0, r1] = A.rivalReacao, H = A.rivalHesita
  const reacaoRival = sorteRival < q ? -0.24 - sorteRival * 2 : r0 + ((sorteRival - q) / (1 - q)) * (r1 - r0)
  const grande = sorteLargada < H.chanceGrande
  const hesitaRival = grande ? H.grande[0] + (sorteLargada / H.chanceGrande) * (H.grande[1] - H.grande[0]) : ((sorteLargada - H.chanceGrande) / (1 - H.chanceGrande)) * H.pequeno
  return {
    fase: "preparar", t: 0, amarelaEm, verdeEm: amarelaEm + A.amarelas * A.intervalo, acesas: 0, verde: false,
    jog: corredor(1, (sorte * 7.31) % 1), rival: corredor(-1, (sorteLargada * 3.77) % 1), reacaoRival, hesitaRival, vencedor: null,
    maoRival: (sorteRival * 5.13) % 1,
    turbo: null,
    // com estágio a árvore só arma quando o jogador estiver no estágio (o relógio dela ainda não existe)
    ...(comEstagio ? { amarelaEm: Infinity, verdeEm: Infinity, estagio: { pre: false, stage: false, parado: 0, sorte, passou: false, rivalPronto: false } } : { estagio: null }),
  }
}

/**
 * O estágio, a cada passo antes da árvore: as luzes pela frente do carro (s é o centro: a
 * frente fica `frente` m adiante) e, parado no estágio o bastante, a árvore arma.
 */
function estagiar(a: Arrancada, m: Medida, frente: number, dt: number) {
  const e = a.estagio
  if (!e || Number.isFinite(a.amarelaEm)) return
  if (a.jog.queimou) { // foi embora com a árvore apagada: ela arma para o outro, e a prova termina
    a.amarelaEm = a.t
    a.verdeEm = a.amarelaEm + ARRANCADA.amarelas * ARRANCADA.intervalo
    return
  }
  const bico = m.s + frente, E = ESTAGIO
  // passou do fundo do estágio: as duas luzes apagam (o feixe do pré-estágio ficou para trás),
  // como na árvore de verdade; dá ré e encosta de novo
  e.passou = bico > E.fundo
  e.pre = bico >= E.pre && !e.passou; e.stage = bico >= E.stage && !e.passou
  e.parado = e.stage && m.v < 0.3 ? e.parado + dt : 0
  // o rival encostando ainda: o jogador espera no estágio (a árvore arma com os dois prontos)
  if (e.parado >= E.parado && e.rivalPronto) {
    a.jog.zero = m.s
    a.amarelaEm = a.t + E.espera[0] + e.sorte * (E.espera[1] - E.espera[0])
    a.verdeEm = a.amarelaEm + ARRANCADA.amarelas * ARRANCADA.intervalo
  }
}

/**
 * O turbo da largada (lote 5): no passo em que a embreagem é solta parado, o giro decide a força
 * e se a traseira sai de lado (`sorte` em [0, 1) sorteia a chance e o lado). Depois empurra o
 * carro para a frente até acabar. Chamar a cada passo, depois da física.
 */
export function turboDaLargada(a: Arrancada, c: Carro, dt: number, sorte = Math.random()) {
  const T = TURBO
  if (!a.turbo) {
    // só a largada de verdade (depois da verde): soltar a embreagem para encostar no estágio não gasta o turbo
    if (a.fase !== "correndo" || c.cambio.kick <= 0 || c.cambio.kick < EMBREAGEM.janela - dt * 1.5 || velocidade(c) > 3 || a.jog.queimou) return
    // o giro de quando a embreagem foi solta: logo depois o motor já se juntou à roda e caiu
    const giro = Math.max(c.cambio.rpm, c.cambio.rpmSoltou ?? 0) / c.def.motor.rpmCorte
    const forca = Math.max(0, Math.min(1, (giro - T.giro) / (0.97 - T.giro)))
    const chance = forca > 0 ? T.chance0 + (T.chance1 - T.chance0) * forca : 0
    const deLado = sorte < chance
    // a traseira solta para um lado: o mesmo sorteio escolhe qual
    a.turbo = { ate: a.t + T.dura, forca, deLado, lado: sorte < chance / 2 ? 1 : -1 }
    return
  }
  const tb = a.turbo
  if (a.t < tb.ate && tb.forca > 0 && c.vx > 0) {
    // empurra para onde o carro aponta (com a traseira de lado, empurra torto)
    c.vx += T.empurra * tb.forca * dt * Math.cos(deriva(c))
    if (tb.deLado && c.vx > 3) c.r += tb.lado * T.guinada * (0.5 + 0.5 * tb.forca) * dt
  }
}

/**
 * O rabisco (arrancada 3): com a traseira patinando e o carro andando, a ondulação da faixa
 * debaixo dele empurra a traseira de lado. Chamar a cada passo, depois da física.
 */
export function rabisco(c: Carro, quem: Corredor, s: number, dt: number) {
  if (!c.patinouR || c.vx < 3) return
  const [l1, l2] = RABISCO.ondas, f = 2 * Math.PI * quem.onda
  const onda = 0.6 * Math.sin((2 * Math.PI * s) / l1 + f) + 0.4 * Math.sin((2 * Math.PI * s) / l2 + 2.3 * f)
  c.r += RABISCO.guinada * onda * dt
}

/** Total de quem correu (reação + ET + escorregadas), ou Infinity se queimou, foi desclassificado ou não chegou. */
export const total = (c: Corredor) => c.queimou || c.falta !== null || c.t402 === null || c.reacao === null ? Infinity : c.reacao + c.t402 + c.punicao

/** O corredor já fez a parte dele: chegou e parou, ou está fora (queimou ou desclassificado). */
const feito = (c: Corredor) => c.queimou || c.falta !== null || (c.t402 !== null && c.parou !== null)

/** Puxa o paraquedas (uma vez, depois de sair do lugar). */
export function abrirParaquedas(a: Arrancada, c: Corredor, quem: Quem): EventoArrancada | null {
  if (c.paraquedas !== null || c.saiuEm === null || a.fase === "fim") return null
  c.paraquedas = a.t
  return { tipo: "paraquedas", quem }
}

/** m² de arrasto do paraquedas agora (0 fechado; enche depois do atraso). */
export function arrastoDoParaquedas(a: Arrancada, c: Corredor): number {
  if (c.paraquedas === null) return 0
  const P = ARRANCADA.paraquedas, t = a.t - c.paraquedas - P.atraso
  return t <= 0 ? 0 : P.cda * Math.min(1, t / P.enche)
}

/** O pedal do freio na arrancada: o freio leve depois da saída. */
export const freioDaArrancada = (c: Corredor, freio: number) => c.saiuEm === null ? freio : freio * ARRANCADA.freio

/**
 * O comando do jogador na arrancada: depois de sair do lugar o freio de mão puxa o paraquedas
 * (e não trava a traseira) e o pedal do freio é o leve; o arrasto do paraquedas vai para o carro.
 */
export function comandoDaArrancada(a: Arrancada, c: Carro, cmd0: Comando, ev: EventoArrancada[] = []): Comando {
  const j = a.jog
  // arrancada é sem controle de tração. A direção assistida fica como o jogador deixou: sem ela,
  // no teclado, ninguém segurava (robô com 0,18 s de reação rodava 180° em todos os carros)
  const cmd: Comando = { ...cmd0, tc: false }
  if (j.saiuEm === null) return cmd
  if (cmd.mao) { const e = abrirParaquedas(a, j, "jogador"); if (e) ev.push(e) }
  c.paraquedas = arrastoDoParaquedas(a, j)
  return { ...cmd, mao: false, freio: freioDaArrancada(j, cmd.freio) }
}

/** Avança o corredor (`m`: onde está e como anda) e marca saída, parciais, punições e a parada. */
function andar(a: Arrancada, c: Corredor, quem: Quem, m: Medida, dt: number, ev: EventoArrancada[]) {
  const antes = c.s, s = m.s - c.zero, v = m.v
  c.s = s
  // antes de a árvore armar (estágio) a verde ainda não tem hora: só passar do fundo do estágio queima
  const armada = Number.isFinite(a.verdeEm)
  // (passou do estágio sem armar: as luzes apagam e ele pode voltar de ré; só `desiste` m adiante é ir embora)
  if (c.saiuEm === null && (armada ? s > ARRANCADA.saiu : m.s > ESTAGIO.desiste)) {
    c.saiuEm = a.t; c.reacao = Number.isFinite(a.verdeEm) ? a.t - a.verdeEm : -(a.t > 0 ? 1 : 0); c.queimou = c.reacao < 0 || !Number.isFinite(a.verdeEm)
    ev.push({ tipo: "saiu", quem, reacao: c.reacao, queimou: c.queimou })
  }
  if (c.saiuEm === null) return
  // o instante exato em que passou cada marca, pela fração do passo. Quem queimou não tem
  // tempo (a prova é do outro), e um salto da projeção (o carro fora da faixa, perto da volta de
  // retorno) não conta como passar: antes os 201 m e os 402 m saíam iguais no mesmo passo
  const salto = s - antes > Math.max(v, 1) * dt * 3 + 1
  const marca = (m: number) => !c.queimou && !salto && antes < m && s >= m ? a.t - dt * ((s - m) / Math.max(1e-9, s - antes)) - c.saiuEm! : null
  c.t60 ??= marca(ARRANCADA.pes60)
  c.t201 ??= marca(ARRANCADA.oitavo)
  if (c.t402 === null) {
    const t = marca(ARRANCADA.distancia)
    if (t !== null) { c.t402 = t; c.v402 = v * 3.6; ev.push({ tipo: "chegou", quem }) }
  }
  if (c.queimou || c.falta !== null) return
  const falta = (f: Falta) => { c.falta = f; ev.push({ tipo: "falta", quem, falta: f }) }
  const A = ARRANCADA
  if (c.t402 === null) {
    // a faixa: do meio da pista (a linha) até a borda, com o carro inteiro dentro
    const dentro = c.lado * m.lado, meia = PISTA_ARRANCADA.largura / 2
    if (dentro - m.largura / 2 < 0 || dentro + m.largura / 2 > meia) { falta("faixa"); return }
    const graus = Math.abs(m.deriva) * 180 / Math.PI
    if (!c.escorregando && graus > A.escorrega.graus && v * 3.6 > A.escorrega.kmh) {
      c.escorregando = true; c.escorregadas++; c.punicao += A.escorrega.s
      ev.push({ tipo: "escorregou", quem })
    } else if (graus < A.escorrega.solta) c.escorregando = false
  } else if (c.parou === null) {
    if (v < A.parado) c.parou = s - A.distancia
    else if (s > A.distancia + A.frenagem) falta("frenagem")
  }
}

/**
 * Um passo da prova: a árvore, e onde está e como anda cada um. Devolve o que aconteceu (para
 * o som e o HUD). `soEu` (sala ao vivo): a prova acaba quando o jogador termina a parte dele; o
 * outro é gente, mede a própria prova, e quem ganhou vem do resultado da sala.
 */
export function passoArrancada(a: Arrancada, dt: number, jog: Medida, riv: Medida, soEu = false, frente = 0): EventoArrancada[] {
  const ev: EventoArrancada[] = []
  if (a.fase === "fim") return ev
  a.t += dt
  const A = ARRANCADA
  estagiar(a, jog, frente, dt)
  if (!a.verde) {
    const n = a.t < a.amarelaEm ? 0 : Math.min(A.amarelas, 1 + Math.floor((a.t - a.amarelaEm) / A.intervalo))
    if (n > 0 && a.fase === "preparar") a.fase = "arvore"
    while (a.acesas < n) { a.acesas++; ev.push({ tipo: "amarela", n: a.acesas }) }
    if (a.t >= a.verdeEm) { a.verde = true; a.acesas = 0; a.fase = "correndo"; ev.push({ tipo: "verde" }) }
  }
  andar(a, a.jog, "jogador", jog, dt, ev)
  andar(a, a.rival, "rival", riv, dt, ev)
  // o jogador chega e para (o paraquedas e o freio são parte da prova); o rival só precisa chegar
  const acabou = feito(a.jog) && (soEu || a.rival.t402 !== null || a.rival.falta !== null)
  if (acabou || (a.verde && a.t - a.verdeEm > A.limite)) {
    a.fase = "fim"
    const tj = total(a.jog), tr = total(a.rival)
    a.vencedor = soEu ? null : tj === tr ? "empate" : tj < tr ? "jogador" : "rival"
    ev.push({ tipo: "fim" })
  }
  return ev
}

/**
 * O automático não engata a ré segurando o freio (controle.ts, `semRe`): no estágio e com a árvore
 * armada, esperando a verde com o pé no freio, o carro não pode sair de ré. Antes de encostar
 * (ou passado do estágio) a ré engata, para ajeitar o carro.
 */
export function semReNaArrancada(a: Arrancada): boolean {
  if (a.fase === "fim" || a.jog.saiuEm !== null) return false
  const e = a.estagio
  return !e || Number.isFinite(a.amarelaEm) || e.stage
}

/**
 * Burnout (dono, 23/12: "burnout é legal, só tem que subir o nível da fumaça"): antes do
 * estágio, freio e gás juntos parado travam a frente e giram a traseira na caixa molhada
 * (carro.ts, `travaLinha`). A roda girando `patina` m/s além do chão esquenta o pneu em
 * `esquenta` s; parado ele esfria em `esfria` s. Quente, tira `tira` do pneu frio da largada
 * (`PREPARADO.sabao`): sem burnout, a largada de sempre. O rival faz o dele por `rival` s.
 */
export const BURNOUT = { patina: 4, esquenta: 2.5, esfria: 45, tira: 0.4, rival: 1.6 }

/** Pode fazer o burnout: na arrancada solo, antes do estágio, com a árvore apagada e antes de sair. */
export function burnoutNaArrancada(a: Arrancada): boolean {
  const e = a.estagio
  return !!e && a.fase !== "fim" && a.jog.saiuEm === null && !Number.isFinite(a.amarelaEm) && !e.stage
}

/** Esquenta (roda girando) ou esfria o pneu de trás do carro, e passa o calor à física (`quente`). */
export function esquentarPneu(c: Carro, dt: number): number {
  const calor = (c.quente ?? 0) / BURNOUT.tira
  const gira = c.girando && (c.vRoda ?? 0) - Math.max(0, c.vx) > BURNOUT.patina
  const novo = Math.max(0, Math.min(1, calor + (gira ? dt / BURNOUT.esquenta : -dt / BURNOUT.esfria)))
  c.quente = novo * BURNOUT.tira
  return novo
}

/** Onde cada faixa começa: amostra da linha de largada e o lado (m, > 0 à esquerda). */
export function pontoDeLargada(p: Pista, lado: number) {
  const i = Math.round(ARRANCADA.largada / PASSO), h = p.rumo[i]
  return { i, x: p.x[i] - Math.sin(h) * lado, y: p.y[i] + Math.cos(h) * lado, psi: h }
}

/** Põe o carro parado na linha, na faixa `lado`. */
export function porNaFaixa(p: Pista, c: Carro, lado: number, recua = 0): Projecao {
  const g = pontoDeLargada(p, lado)
  c.x = g.x - Math.cos(g.psi) * recua; c.y = g.y - Math.sin(g.psi) * recua; c.psi = g.psi
  c.vx = 0; c.vy = 0; c.r = 0; c.delta = 0; c.ax = 0; c.ay = 0; c.paraquedas = 0
  c.cambio.marcha = 1; c.cambio.re = false; c.cambio.rpm = c.def.motor.rpmLenta; c.cambio.trocando = 0; c.cambio.pedido = 0; c.cambio.kick = 0
  return projetar(p, c.x, c.y, g.i)
}

let comprimento = 0
/**
 * m andados desde a linha, ao longo da reta (a projeção, que não conta o zigue-zague). Atrás do
 * começo da reta (dando ré para ajeitar o carro, arrancada 4) a projeção dá a volta para o fim
 * do traçado: lá o número fica negativo, e não 3 km adiante (antes a ré longa contava como
 * ir embora e queimava).
 */
export function andado(proj: Projecao): number {
  comprimento ||= montarPista(PISTA_ARRANCADA).comprimento
  const s = proj.s - ARRANCADA.largada
  return s > comprimento / 2 ? s - comprimento : s
}

/**
 * O rival: o mesmo carro, câmbio automático e controle de tração, na faixa da direita. Fica no
 * freio até a verde mais a reação dele (às vezes chuta e sai antes); aí gás, com o pé errado
 * no começo por `hesitaRival` s, e no fundo, mirando o meio da faixa.
 */
export class RivalArrancada {
  carro: Carro
  proj: Projecao
  /** O pé dele no gás agora (0..1): o som do motor dele. */
  gas = 0
  /** O pé que ele dosa (arrancada 3): alivia quando a traseira patina. */
  private pe = 1
  private pista: Pista
  /** `encosta`: começa atrás da linha e anda até ela antes da árvore (com o estágio do jogador). */
  private encosta: boolean
  constructor(pista: Pista, def: CarroDef, encosta = false) {
    this.pista = pista; this.encosta = encosta
    this.carro = novoCarro(def)
    this.proj = porNaFaixa(pista, this.carro, -ARRANCADA.faixa, encosta ? ESTAGIO.recua : 0)
  }

  /**
   * Encostando no estágio (arrancada 4): devagar até a linha, freia e fica. Pronto, avisa a
   * prova (a árvore espera por ele) e larga de onde parou.
   */
  private encostar(a: Arrancada, dt: number) {
    const c = this.carro, e = a.estagio!, falta = -this.s, v = velocidade(c)
    // chega devagar e freia nos últimos centímetros (para no meio do estágio, sem passar)
    const alvo = falta > 0.05 ? Math.min(ESTAGIO.rivalEncosta, 0.15 + falta * 0.8) : 0
    const cmd: Comando = v < alvo ? { volante: 0, gas: 0.18, freio: 0, mao: false, tc: false } : { volante: 0, gas: 0, freio: alvo === 0 ? 1 : 0.3, mao: false, tc: false }
    this.gas = cmd.gas
    passoCarro(c, cmd, ASFALTO, dt)
    this.proj = projetar(this.pista, c.x, c.y, this.proj.i, this.proj)
    if (alvo === 0 && v < 0.05) { e.rivalPronto = true; a.rival.zero = this.s }
  }

  /** Quanto do burnout dele já foi (s). */
  private queimou = 0

  /** O burnout do rival: a fumaça e o pneu que esquenta (como o do jogador; o calor não entra nele). */
  private burnout(dt: number) {
    const cmd: Comando = { volante: 0, gas: 1, freio: 1, mao: false, tc: false, travaLinha: true }
    this.gas = 1
    this.queimou += dt
    passoCarro(this.carro, cmd, ASFALTO, dt)
    this.proj = projetar(this.pista, this.carro.x, this.carro.y, this.proj.i, this.proj)
  }

  passo(a: Arrancada, dt: number) {
    if (a.estagio && !a.estagio.rivalPronto) {
      if (this.encosta && a.fase !== "fim" && this.queimou < BURNOUT.rival) { this.burnout(dt); return }
      if (this.encosta && a.fase !== "fim") { this.encostar(a, dt); return }
      a.estagio.rivalPronto = true // já está na linha
    }
    const c = this.carro, p = this.pista
    // vai na reação dele (que pode ser antes da verde: queima), com o pé errado no começo
    const pe = a.verdeEm + a.reacaoRival, vai = a.acesas + (a.verde ? 1 : 0) > 0 && a.t >= pe && a.fase !== "fim"
    const gas = a.t < pe + a.hesitaRival ? ARRANCADA.rivalHesitaGas : 1
    const R = a.rival, passou = R.t402 !== null, P = ARRANCADA.paraquedas
    if (passou && R.v402! > P.rivalKmh && a.t - (R.saiuEm! + R.t402!) > P.rival) abrirParaquedas(a, R, "rival")
    c.paraquedas = arrastoDoParaquedas(a, R)
    // segue o meio da faixa: erro de lado e de rumo, como um volante de verdade
    const erroLado = this.proj.lado - -ARRANCADA.faixa
    const erroRumo = Math.atan2(Math.sin(c.psi - p.rumo[this.proj.i]), Math.cos(c.psi - p.rumo[this.proj.i]))
    const volante = Math.max(-1, Math.min(1, -0.08 * erroLado - 2.5 * erroRumo))
    // sem controle de tração, como o jogador: ele sente a traseira e dosa o pé (cada prova com uma mão)
    const PE = PE_RIVAL, mao = PE.mao[0] + a.maoRival * (PE.mao[1] - PE.mao[0])
    this.pe = c.patinouR ? Math.max(PE.min, this.pe - PE.alivia * mao * dt) : Math.min(1, this.pe + PE.volta * mao * dt)
    const cmd: Comando = vai && !passou ? { volante, gas: gas * this.pe, freio: 0, mao: false, tc: false } : { volante, gas: 0, freio: freioDaArrancada(R, passou || !vai ? 1 : 0), mao: false, tc: false }
    this.gas = cmd.gas
    passoCarro(c, cmd, ASFALTO, dt)
    this.proj = projetar(p, c.x, c.y, this.proj.i, this.proj)
    if (R.saiuEm !== null && !passou) rabisco(c, R, R.s, dt)
  }

  get s() { return andado(this.proj) }
  get v() { return velocidade(this.carro) }
  get medida() { return medir(this.proj, this.carro) }
}

/** O que fica salvo da melhor arrancada (por carro e acerto). */
export interface RecordeArrancada { et: number; reacao: number; t60: number; t201: number; v402: number }

export function recordeDe(c: Corredor): RecordeArrancada | null {
  if (c.queimou || c.falta !== null || c.t402 === null || c.reacao === null || c.t60 === null || c.t201 === null || c.v402 === null) return null
  return { et: c.t402, reacao: c.reacao, t60: c.t60, t201: c.t201, v402: c.v402 }
}

export function lerRecordeArrancada(txt: string | null): RecordeArrancada | null {
  try {
    const r = JSON.parse(txt ?? "null") as RecordeArrancada | null
    return r && Number.isFinite(r.et) && Number.isFinite(r.v402) ? r : null
  } catch { return null }
}
