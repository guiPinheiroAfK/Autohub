// AutoDash V4 — disputa: o rival enxerga quem está perto e decide o que fazer.
//
// Estudo 08-npcs.md, passos 5 e 6 (linha C2 da consolidação V5). Até aqui os rivais seguiam
// a linha sozinhos: batiam por trás de quem ia mais devagar e nunca disputavam. Agora:
//
// - **Percepção a 20 Hz** (a cada 12 passos de física, contados pelo relógio da física,
//   nunca pelo do computador): quem está até 60 m à frente e 20 m atrás, de que lado e
//   a que velocidade. A física e o `comandar` continuam a 240 Hz.
// - **Regras**, como os robôs do TORCS: *seguir* (o carro da frente na mesma faixa limita a
//   velocidade pela distância de frenagem), *atacar* (mais rápido e preso atrás: muda de
//   faixa pelo lado de dentro da próxima curva, se couber), *lado a lado* (nunca fecha
//   quem está emparelhado; quem precisa abre), *defender* (um movimento por reta, antes da
//   freada), *ceder* (o retardatário abre para o líder) e *resgate seguro* (só volta à
//   pista sem ninguém chegando atrás).
// - **Deslocamento lateral suave**: o rival segue a linha de corrida deslocada `desloc`
//   metros, que muda a no máximo 2 m/s; por dentro da curva a velocidade alvo cai com o
//   raio menor (e o freio já começa antes, porque o alvo olha a curva adiante).
// - **Personalidade** (passo 6): quatro números por rival. `ritmo` é o fator do perfil
//   (ritmo.ts o tira do tempo pedido); `constancia` sorteia, a cada volta, um desvio do
//   ritmo em cada curva; `erro` é a chance de um erro por volta (frear tarde, gás cedo ou
//   pegar zebra demais: um pedido errado ao piloto, e a física faz o resto); `agressao`
//   diz de quão longe ele ataca, quanto espaço deixa ao lado e se defende.
// - **Erro sob pressão**: com um carro a menos de 1 s atrás, a chance de erro dobra. É a
//   única coisa que muda com quem está perto, e só com quem está perto (< 60 m). Nada aqui
//   olha para onde o jogador está longe: sem rubber band.
//
// Estudo 12 (bots), queixa do dono: "empurram, passam reto, não desviam". O jogador já
// entrava na percepção; faltavam três regras:
// - **Não cruzar a frente de ninguém:** além de quem está emparelhado, quem está no canto
//   (logo à frente ou logo atrás, de lado) também bloqueia o movimento lateral para o lado
//   dele, em qualquer estado (ataque, defesa, volta para a linha). A folga lateral é a largura
//   dos dois carros mais 0,6 m.
// - **Ver longe o bastante:** a percepção à frente cresce com a distância de frenagem, e o teto
//   de seguir olha cada carro adiante na faixa dele, não só o mais perto.
// - **Desviar de obstáculo:** carro parado ou muito mais lento adiante, na faixa dele ou para
//   onde ele vai, vira obstáculo. Ele escolhe um lado fixo do asfalto que caiba, vai para lá
//   devagar (também na curva) e passa a passo se precisar. A largura conta o carro atravessado.
//
// Tudo é sorteado por uma semente (por corrida e por rival), sem Math.random nem relógio do
// computador: a mesma semente dá a mesma corrida, o que o online (frente 6) vai precisar.
import { type Carro, G, velocidade } from "./carro"
import { FREADA, K_CURVA, type Trajeto, curvatura } from "./linha"
import type { Pilotado, Piloto } from "./piloto"
import type { Pista } from "./pista"

/** Os números da disputa (estudo 08, "Regras propostas"; ajustados nos testes de disputa). */
export const DISPUTA = {
  decide: 12,          // passos de física entre duas decisões (240/12 = 20 Hz)
  frente: 60,          // m à frente que ele enxerga
  tras: 20,            // m atrás
  faixa: 2.2,          // |Δlado| abaixo disto: mesma faixa (segue em vez de passar ao lado)
  folga: 3,            // m entre para-choques que ele mantém seguindo
  freada: 6,           // m/s² que ele supõe para frear atrás de alguém (sobra sobre o pneu)
  // ... e atrás de outro rival (21/12): os dois sabem frear como um carro de corrida (16 a 22 no
  // seco). Com 6, ou com a freada que o da frente fazia naquela hora, quem chegava num carro já
  // lento na curva freava 40 a 60 m antes do ponto dele e a fila inteira freava junto. A
  // aderência da pista e do pneu desconta; atrás do jogador continua `freada`
  freadaRival: 12,
  jogadorPerto: 20,    // m: com o jogador a menos disto, a conta cautelosa de fora da linha
  ataque: 25,          // m: de quão perto ele ataca (× 0,6 + 0,8·agressão)
  freadaTeto: 0.97,    // fração da aderência que o mergulho pode pedir na freada (mergulhoQueCabe)
  mergulho: 0.1,       // atacando outro rival, ele pede este tanto a mais na freada (freia por último; era 0,05)
  // ... e atacando o jogador, já na outra faixa. Menos: o jogador fecha a curva sem olhar. Medido
  // (zz de 08/12, jogador-robô a 80 e 86% que nunca abre espaço): 0,02 quase não passava; 0,05
  // passava mais, mas deu uma batida; 0,035 passou em todas a 80% e em metade a 86%, só com
  // raspões e toques
  mergulhoJogador: 0.035,
  // por s que o mergulho entra (um degrau no alvo freava de repente). Era o mergulho
  // inteiro em 1 s; com o de 0,10 entre rivais a rampa dobrava também contra o jogador (deu um
  // toque de 4 m/s no teste de 7 rivais): fica no ritmo de antes
  mergulhoVel: 0.05,
  // por s que ele sai (21/12; era a mesma rampa da entrada): em 2 s o carro já estava virando com
  // o excesso, sem pneu para frear, e saía pela grama até o muro (Planalto, freada em S)
  mergulhoSai: 0.2,
  ataqueMax: 14,       // s: um ataque que não dá em nada desiste (era 10; com a renovação na saída, 14)
  limpo: 8,            // m de folga à frente de quem ele passou antes de voltar para a linha (não fecha a porta na freada)
  renova: 10,          // m além do comprimento: na saída da curva ainda tão perto, o ataque segue para a próxima
  preso: 0.3,          // m/s: mais rápido que o da frente por isto (no ritmo dele) já é "preso atrás"
  foraDaLinha: 0.5,    // quanto andar fora da linha fecha a curva: v·√(1 − k·|desl|·|κ|)
  porFora: 2,          // ... e emparelhado por fora (a faixa que sobra é estreita): k maior
  apertado: 1.5,       // m de deslocamento que quem vai por fora perde, no mínimo
  curvaPerto: 300,     // m: a próxima curva decide qual é o lado de dentro
  margem0: 3.1,        // m entre os centros, de lado, para emparelhar (agressão 0)
  margem1: 2.8,        //   ... e com agressão 1
  deslocMax: 3.5,      // m de deslocamento da linha para atacar
  vLado: 2,            // m/s de lado ao mudar de faixa (na reta)
  vVolta: 1,           // m/s voltando para a linha
  vCurva: 0.6,         // m/s de lado, no máximo, dentro da curva (mudar de faixa na curva roda o carro)
  vAfasta: 4,          // m/s de lado ao abrir para quem está emparelhado
  emparelha: 1.5,      // m além do comprimento: sobreposição
  defende: 15,         // m: carro atrás que faz defender
  defesaMov: 1.8,      // m do movimento de defesa
  cede: 30,            // m: o retardatário abre para o líder
  livre: 40,           // m livres atrás para o resgate pôr o carro de volta
  pressao: 1,          // s: carro atrás a menos disto dobra a chance de erro
  cautela: 2,          // s sem atacar depois de um toque
  retaK: 1 / 250,      // |κ| abaixo disto é reta
  curvaK: 1 / 150,     // |κ| acima disto é curva (zera as defesas da reta)
  borda: 0.8,          // m entre a roda e a borda do asfalto, no máximo (a linha deixa 0,85)
  // estudo 12 (bots que enxergam o jogador como enxergam os outros)
  zona: 3,             // m além do comprimento: o canto da frente e o de trás (não cruza a frente de ninguém)
  folgaLado: 0.6,      // m entre as laterais dos dois carros, lado a lado
  alcanceMais: 20,     // m além da distância de frenagem (v²/2·freada) que ele enxerga à frente
  lento: 10,           // m/s: abaixo disto (ou de 35% da velocidade dele) o da frente é obstáculo: desvia
  vDesvia: 1.5,        // m/s de lado desviando de um obstáculo dentro da curva
  folgaObstaculo: 8,   // m que ele para atrás de um obstáculo (espaço para esterçar e contornar)
  passo: 1.8,          // m/s: contornando o obstáculo, nunca abaixo disto
  largada: 6,          // s: na arrancada da grade ninguém é obstáculo
  bravo: 8,            // s de irritação depois de levar um toque do jogador
  bravoMais: 0.2,      // quanto a agressão sobe nesse tempo
  aliviaPressao: 0.93, // correção de um erro com alguém a menos de 1 s atrás: só tira o pé
}

/** A personalidade (estudo 08, passo 6). O `ritmo` é o fator do rival (Rival.fator). */
export interface Jeito {
  /** Desvio do ritmo por curva, sorteado por volta (fração: 0,003 = 0,3%). */
  constancia: number
  /** Chance de um erro por volta (0..1); dobra sob pressão. */
  erro: number
  /** 0..1: gap para atacar, espaço que deixa ao lado e se defende (≥ 0,5). */
  agressao: number
  /**
   * Traçado (estudo 12): metros para dentro da curva (> 0) ou para fora (< 0) na entrada, no
   * ápice e na saída de cada curva, mais um sorteio de até `amp` m em cada ponto, por volta.
   * Sem ele, o traçado padrão (`TRACADO_PADRAO`).
   */
  linha?: Tracado
  /**
   * Vagueio nas retas (m): até quanto ele sai da linha, devagar e sem sorteio por passo (uma
   * onda por rival), quando nada o obriga a ir para um lado. Sem ele, todos andavam em cima da
   * linha nas retas, colados no mesmo risco (o dono, 08/12). 0 ou ausente: não vagueia.
   */
  vagueia?: number
}

export interface Tracado { entrada: number; apice: number; saida: number; amp: number }
/** Quem não diz o seu: a linha de corrida, variando até 0,3 m por volta. */
export const TRACADO_PADRAO: Tracado = { entrada: 0, apice: 0, saida: 0, amp: 0.3 }
/**
 * Teto do deslocamento do traçado (m): andar mais fora da linha custa caro e chega na borda.
 * Era 0,8 até os muscle cars (07/12): pesados, eles seguem o desvio pedido com menos folga e
 * os traçados dos rivais ficavam parecidos demais (bots.test).
 */
const TRACADO_MAX = 0.85

export type Estado = "livre" | "segue" | "ataca" | "lado" | "defende" | "cede" | "desvia"
export type TipoErro = "freiaTarde" | "gasCedo" | "zebra"

/** Quem está na pista: rivais e o jogador (qualquer coisa com carro e projeção). */
export type Corredor = Pilotado

/** Rival tem mente; o jogador (e o fantasma do amigo) não. */
const ehRival = (c: Corredor) => "mente" in c

interface Curva { ini: number; apice: number; fim: number; sinal: number }

/** O plano de erro desta volta (sorteado na linha) e se ele aconteceu. */
interface PlanoErro { curva: number; tipo: TipoErro; u: number; mais: number; decidido: boolean; ativo: boolean }

/** O que o rival pensa: estado, deslocamento, quem ele segue, o sorteio da volta. */
export interface Mente {
  jeito: Jeito
  estado: Estado
  /** m da linha de corrida (> 0 à esquerda) que ele segue agora e para onde vai. */
  desloc: number
  deslocAlvo: number
  /** Lado do ataque em curso (+1 esquerda, −1 direita, 0 nenhum), quem ele ataca e desde quando (passo). */
  ladoAtaque: number
  atacado: Corredor | null
  ataqueIni: number
  /** Amostra até onde vale o ataque (a saída da curva onde ele tenta passar). */
  ataqueAte: number
  /** Até onde (m do centro da pista) ele vai, pela largura do carro. */
  lim: number
  /** Desviando de um obstáculo: o lado da pista (m do centro) onde ele passa, fixo no asfalto. */
  ladoDesvio: number
  /** O lado do asfalto que ele segue agora, indo para `ladoDesvio` devagar. */
  ladoVai: number
  /** De quem ele está desviando (até passar dele). */
  obstaculo: Corredor | null
  /** Emparelhado por fora da curva que vem: a curva é de quem está por dentro. */
  porFora: boolean
  frente: Corredor | null
  /** Todos à frente até onde ele enxerga (o teto de seguir olha cada um na faixa dele). */
  adiante: Corredor[]
  perto: Corredor[]
  /** 0..1: o quanto ele vagueia agora (sobe sozinho na pista, some com alguém perto). */
  solto: number
  defesas: number
  cautela: number
  /** Segundos desde a largada (a mente nasce na grade). */
  andou: number
  /** s que ainda faltam de irritação depois de levar um toque do jogador (agressão + 0,2). */
  bravo: number
  pressao: boolean
  /**
   * Na zona de uma bandeira amarela (bandeiras.ts; o jogo avisa dez vezes por segundo): não
   * começa ataque e larga o que estiver em curso. Desviar do carro parado continua valendo.
   */
  amarela?: boolean
  /**
   * Com o safety car (safetycar.ts): o carro logo à frente dele na ordem da corrida (o safety
   * car, para o primeiro). Ele segura atrás deste mesmo de lado, em outra faixa: em fila não se
   * passa (só a amarela não bastava: ele não atacava, mas passava pela outra faixa sem frear).
   */
  fila?: Corredor | null
  /** Teto de velocidade de quem ele segue neste passo (m/s; Infinity sem ninguém). */
  teto: number
  /** Piso do teto (m/s): contornando um obstáculo ele anda a passo, não para. */
  tetoMin: number
  /** Para o teto adiante: o espaço até o da frente (m), a velocidade dele e onde ele estava. */
  gap: number
  vF: number
  /** O jogador está a menos de `DISPUTA.jogadorPerto` m (à frente ou atrás). */
  jogador: boolean
  /** Freada que ele vê no da frente (m/s², ≥ DISPUTA.freada). */
  aF: number
  /** Freada que ele supõe para si mesmo atrás do da frente (m/s², ≥ DISPUTA.freada). */
  aEu: number
  /** Atacando outro rival e já fora da faixa dele: freia por último (`DISPUTA.mergulho`). */
  mergulha: boolean
  /** O quanto ele está freando por último agora (sobe e desce em rampa até `DISPUTA.mergulho`). */
  mergulho: number
  /** Até onde vai o mergulho deste ataque (`DISPUTA.mergulho`, ou `mergulhoJogador` contra o jogador). */
  mergulhoMax: number
  iTeto: number
  passo: number
  volta: number
  ultS: number
  /** Deslocamento do traçado em cada curva nesta volta: entrada, ápice e saída (m, > 0 para dentro). */
  tracado: Float64Array
  /** Multiplicador do ritmo em cada curva nesta volta (constância). */
  mult: Float64Array
  /** √ da aderência do pneu (pneus.ts): o alvo de velocidade acompanha o composto e o desgaste. */
  pneu: number
  erro: PlanoErro
  /** Erros que aconteceram (para medir). */
  erros: number
  semente: number
  /** Semente do traçado (fixa por rival e corrida). */
  sementeTracado: number
  // fixos por pista e fator
  trajeto: Trajeto
  v: Float64Array
  kap: Float64Array
  curvas: Curva[]
  prox: Int32Array
  fator: number
  /** O piloto que o `comandar` recebe (alvo com personalidade, erro, faixa e teto). */
  piloto: Piloto
  /** O carro visto pelo piloto: a projeção com o deslocamento já descontado. */
  vista: Pilotado
}

// ---------- sorteio com semente (mulberry32), sem Math.random ----------

/** Um número de 32 bits a partir de texto e números (FNV-1a). */
export function hashSemente(...partes: (string | number)[]): number {
  let h = 2166136261
  for (const c of partes.join("|")) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) }
  return h >>> 0
}

function sortear(m: Mente): number {
  let t = (m.semente = (m.semente + 0x6d2b79f5) >>> 0)
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// ---------- o que é fixo por trajeto e perfil (guardado) ----------

const kapGuardado = new WeakMap<Trajeto, Float64Array>()
function curvaturas(t: Trajeto): Float64Array {
  let k = kapGuardado.get(t)
  if (!k) {
    k = new Float64Array(t.x.length)
    for (let i = 0; i < k.length; i++) k[i] = curvatura(t, i, K_CURVA)
    kapGuardado.set(t, k)
  }
  return k
}

const curvasGuardadas = new WeakMap<Float64Array, { curvas: Curva[]; prox: Int32Array }>()
/**
 * As curvas pelo perfil: cada mínimo de velocidade com freada antes (a velocidade cai ao
 * menos 8% nos 200 m anteriores). `ini` é onde a freada começa, `fim` onde ele volta a
 * não acelerar mais (ou 150 m depois). `prox[i]` é a curva que vem a seguir de i.
 */
function curvasDoPerfil(v: Float64Array, kap: Float64Array) {
  let g = curvasGuardadas.get(v)
  if (g) return g
  const N = v.length, at = (i: number) => v[((i % N) + N) % N]
  const curvas: Curva[] = []
  for (let i = 0; i < N; i++) {
    let minimo = true
    for (let o = -40; o <= 40 && minimo; o++) if (o !== 0 && (at(i + o) < v[i] || (at(i + o) === v[i] && o < 0))) minimo = false
    if (!minimo) continue
    let topo = 0
    for (let o = 1; o <= 200; o++) topo = Math.max(topo, at(i - o))
    if (topo < v[i] * 1.08) continue
    let ini = i
    while (i - ini < 400 && at(ini - 1) > at(ini)) ini--
    let fim = i
    while (fim - i < 150 && at(fim + 1) > at(fim)) fim++
    curvas.push({ ini: ((ini % N) + N) % N, apice: i, fim: fim % N, sinal: Math.sign(kap[i]) || 1 })
  }
  const prox = new Int32Array(N)
  // prox[i] = a curva de menor fim ≥ i (depois da última, a de menor fim da volta seguinte)
  let primeira = 0
  for (let k = 1; k < curvas.length; k++) if (curvas[k].fim < curvas[primeira].fim) primeira = k
  for (let i = 0; i < N; i++) {
    let melhor = -1
    for (let k = 0; k < curvas.length; k++) if (curvas[k].fim >= i && (melhor < 0 || curvas[k].fim < curvas[melhor].fim)) melhor = k
    prox[i] = melhor < 0 ? primeira : melhor
  }
  g = { curvas, prox }
  curvasGuardadas.set(v, g)
  return g
}

/** k está no trecho [a, b] da volta (com a volta passando pelo zero)? */
const noTrecho = (k: number, a: number, b: number) => (a <= b ? k >= a && k <= b : k >= a || k <= b)

/** Diferença de s (b − a) na volta, entre −L/2 e L/2. */
export function difS(d: number, L: number) {
  d %= L
  if (d > L / 2) d -= L
  if (d < -L / 2) d += L
  return d
}

/** Meia largura que o carro ocupa na pista (m): atravessado, ocupa mais (estudo 12). */
export function meiaLargura(o: Corredor): number {
  // até ~10° (o rumo de uma curva normal) conta só a largura; além disso, o comprimento
  const c = o.carro, a = Math.abs(Math.sin(c.psi - o.proj.rumo))
  return c.def.largura / 2 + Math.max(0, a - 0.17) * c.def.comprimento / 2
}

/** Distância lateral entre centros que deixa `folgaLado` entre os dois carros. */
const separacao = (eu: Corredor, o: Corredor) => meiaLargura(eu) + meiaLargura(o) + DISPUTA.folgaLado

/** A mesma faixa: um vai bater no outro se seguir reto (pela largura que cada um ocupa). */
const mesmaFaixa = (eu: Corredor, o: Corredor, dl: number) => dl < Math.max(DISPUTA.faixa, meiaLargura(eu) + meiaLargura(o) + 0.1)

/** Velocidade ao longo da pista (m/s). */
function vAoLongo(o: Corredor) {
  const c = o.carro, cp = Math.cos(c.psi), sp = Math.sin(c.psi)
  const gx = c.vx * cp - c.vy * sp, gy = c.vx * sp + c.vy * cp
  return gx * Math.cos(o.proj.rumo) + gy * Math.sin(o.proj.rumo)
}

// distância total de cada carro na corrida (voltas · L + s), para saber quem está uma volta à frente
const percorrido = new WeakMap<Carro, { s: number; total: number }>()
function totalDe(o: Corredor, L: number) {
  let e = percorrido.get(o.carro)
  if (!e) { e = { s: o.proj.s, total: o.proj.s > L / 2 ? o.proj.s - L : o.proj.s }; percorrido.set(o.carro, e) }
  e.total += difS(o.proj.s - e.s, L); e.s = o.proj.s
  return e.total
}

// ---------- criar ----------

/**
 * A mente de um rival. `v` é o perfil no fator dele, `semente` a da corrida misturada com o
 * nome (hashSemente), `desloc` onde ele larga em relação à linha.
 */
export function novaMente(t: Trajeto, v: Float64Array, fator: number, jeito: Jeito, semente: number, carro: Carro, desloc = 0): Mente {
  const kap = curvaturas(t), { curvas, prox } = curvasDoPerfil(v, kap)
  const m: Mente = {
    jeito, estado: "livre", desloc, deslocAlvo: 0, ladoAtaque: 0, atacado: null, ataqueIni: 0, ataqueAte: 0, lim: 4, ladoDesvio: 0, ladoVai: 0, obstaculo: null, porFora: false, frente: null, adiante: [], perto: [], solto: 0, defesas: 0, cautela: 0, andou: 0, bravo: 0, pressao: false,
    teto: Infinity, tetoMin: 0, jogador: false, gap: 0, vF: 0, aF: DISPUTA.freada, aEu: DISPUTA.freada, mergulha: false, mergulho: 0, mergulhoMax: DISPUTA.mergulho, iTeto: 0, passo: 0, volta: 0, ultS: -1, mult: new Float64Array(Math.max(1, curvas.length)).fill(1), pneu: 1, tracado: new Float64Array(3 * Math.max(1, curvas.length)),
    erro: { curva: -1, tipo: "freiaTarde", u: 1, mais: 1, decidido: true, ativo: false }, erros: 0, semente: semente >>> 0, sementeTracado: hashSemente(semente, "tracado"),
    trajeto: t, v, kap, curvas, prox, fator,
    piloto: { trajeto: t, alvo: () => 0 },
    vista: { carro, proj: { i: 0, s: 0, lado: 0, rumo: 0 } },
  }
  m.piloto.alvo = (_w, k) => alvoDaMente(m, k)
  novaVolta(m)
  return m
}

/** Sorteio de cada volta: o desvio por curva (constância) e o plano de erro. */
function novaVolta(m: Mente) {
  const J = m.jeito, teto = 1 / Math.max(m.fator, 0.5) // nunca acima de 100% do pneu
  for (let k = 0; k < m.mult.length; k++) {
    // uniforme com desvio padrão `constancia`
    const u = (sortear(m) * 2 - 1) * Math.sqrt(3)
    m.mult[k] = Math.min(teto, 1 + J.constancia * u)
  }
  // o traçado desta volta, num sorteio à parte (hash da semente da mente, da volta e da
  // curva): não mexe na sequência da constância e dos erros
  const T = J.linha ?? TRACADO_PADRAO, base = [T.entrada, T.apice, T.saida]
  for (let k = 0; k < m.curvas.length; k++) for (let p = 0; p < 3; p++) {
    const u = hashSemente(m.sementeTracado, m.volta, k, p) / 4294967296
    m.tracado[3 * k + p] = Math.max(-TRACADO_MAX, Math.min(TRACADO_MAX, base[p] + T.amp * (u * 2 - 1)))
  }
  // sempre os mesmos quatro sorteios: a sequência não depende do que aconteceu
  const u = sortear(m), qual = sortear(m), tipo = sortear(m), forca = sortear(m)
  const n = m.curvas.length
  m.erro = {
    curva: n ? Math.min(n - 1, Math.floor(qual * n)) : -1,
    tipo: tipo < 0.45 ? "freiaTarde" : tipo < 0.8 ? "gasCedo" : "zebra",
    // o pedido errado passa do limite do próprio carro (o perfil a 100%), não só do ritmo
    // dele: a 94% um "+8%" mal chegava ao limite e o erro não custava nada
    u, mais: (0.99 + 0.03 * forca) / Math.sqrt(Math.min(1, m.fator)), decidido: n === 0, ativo: false,
  }
}

// ---------- a velocidade alvo ----------

/**
 * Os trechos de cada erro, em metros a partir da tangência da curva: onde ele pede demais
 * (`mais`: até o limite do próprio carro, ou seja, além do ritmo dele) e onde ele corrige
 * (`corrige`: depois da tangência, alivia por `segura` s para segurar o carro que
 * alargou). A correção é o que dá ao erro um custo crível e parecido (0,5–3 s): sem ela,
 * pedir demais ou não custava nada ou rodava o carro. Ela fica fora da tangência porque
 * frear no meio de uma curva rápida roda o carro.
 */
export const ERROS: Record<TipoErro, { mais: [number, number]; corrige: number; segura: number; alivia: number }> = {
  freiaTarde: { mais: [-60, -10], corrige: 5, segura: 3.5, alivia: 0.8 },
  gasCedo: { mais: [-10, 40], corrige: 40, segura: 3.5, alivia: 0.8 },
  zebra: { mais: [-40, 10], corrige: 10, segura: 3.5, alivia: 0.8 },
}

function alvoBase(m: Mente, k: number): number {
  let v = m.v[k] * m.mult[m.prox[k]] * m.pneu
  const e = m.erro
  if (e.ativo && e.curva >= 0) {
    const c = m.curvas[e.curva], N = m.v.length, E = ERROS[e.tipo]
    if (noTrecho(k, (c.apice + E.mais[0] + N) % N, (c.apice + E.mais[1] + N) % N)) v *= e.tipo === "zebra" ? 1 + (e.mais - 1) / 2 : e.mais
    else {
      // a correção em rampa (um degrau no alvo freava forte com o carro de lado e rodava)
      const a = (c.apice + E.corrige) % N, len = E.segura * m.v[c.apice]
      const x = ((((k - a) % N) + N) % N) / len
      // com alguém a menos de 1 s atrás (pressão), a correção é só tirar o pé: frear forte na
      // saída da curva na frente dele era o "brake check" que o dono sentiu (estudo 12)
      const alivia = m.pressao ? DISPUTA.aliviaPressao : E.alivia
      if (x <= 1) v *= 1 - (1 - alivia) * Math.min(1, x / 0.3, (1 - x) / 0.3)
    }
  }
  return v
}

/**
 * O deslocamento do traçado na amostra k (m, > 0 à esquerda): sobe até a entrada nos 40 m
 * antes da freada da curva, vai ao ápice e à saída, e volta a zero 40 m depois.
 */
export function tracadoEm(m: Mente, k: number): number {
  const N = m.v.length, n = m.curvas.length
  if (!n) return 0
  const ci = m.prox[k], c = m.curvas[ci], tr = m.tracado
  // (amostrasAte e amostrasDesde soltas: as setas aqui eram dois objetos por rival a cada passo)
  const e = tr[3 * ci], a = tr[3 * ci + 1], s = tr[3 * ci + 2]
  let d = 0
  const dIni = amostrasAte(c.ini, k, N), dAp = amostrasAte(c.apice, k, N), dFim = amostrasAte(c.fim, k, N)
  if (dFim <= dAp) {
    // entre o ápice e a saída
    const L = Math.max(1, amostrasDesde(c.apice, k, N) + dFim)
    d = a + (s - a) * (amostrasDesde(c.apice, k, N) / L)
  } else if (dAp <= dIni || dIni > N / 2) {
    // entre a entrada (freada) e o ápice
    const L = Math.max(1, amostrasDesde(c.ini, k, N) + dAp)
    d = e + (a - e) * Math.min(1, amostrasDesde(c.ini, k, N) / L)
  } else if (dIni <= 40) {
    d = e * (1 - dIni / 40) // chegando na freada
  } else {
    // depois da saída da curva anterior: volta a zero
    const cp = m.curvas[(ci - 1 + n) % n]
    const fora = amostrasDesde(cp.fim, k, N)
    if (fora < 40) d = tr[3 * ((ci - 1 + n) % n) + 2] * (1 - fora / 40) * Math.sign(cp.sinal) * Math.sign(c.sinal)
  }
  return d * c.sinal
}

/** Amostras de k até a (adiante) e de a até k, numa volta de N. */
const amostrasAte = (a: number, k: number, N: number) => (((a - k) % N) + N) % N
const amostrasDesde = (a: number, k: number, N: number) => (((k - a) % N) + N) % N

/** O comprimento (m) da onda do vagueio: longa, para ser uma troca de faixa e não um zigue-zague. */
const VAGUEIO_ONDA = 420
/** Quanto do vagueio (por s) entra com a pista livre ou sai com alguém perto. */
const VAGUEIO_SOLTA = 0.4
/** Rampa (m) para o vagueio entrar depois da saída de uma curva e sumir antes da freada da próxima. */
const VAGUEIO_RAMPA = 60

/**
 * O vagueio (m, > 0 à esquerda) na amostra k: uma onda lenta (fase e comprimento da semente
 * dele) só nas retas, em rampa a partir da saída de uma curva e até a freada da próxima, para
 * não mexer no traçado de curva.
 */
export function vagueioEm(m: Mente, k: number): number {
  const A = m.jeito.vagueia ?? 0, N = m.v.length, n = m.curvas.length
  if (A <= 0 || !n) return 0
  const c = m.curvas[m.prox[k]], cp = m.curvas[(m.prox[k] - 1 + n) % n]
  const ate = (((c.ini - k) % N) + N) % N, desde = (((k - cp.fim) % N) + N) % N
  // dentro de uma curva (entre a freada e a saída) a "distância até a próxima freada" dá a
  // volta: ali não vagueia
  if (ate + desde > N - 1) return 0
  const w = Math.max(0, Math.min(1, ate / VAGUEIO_RAMPA, desde / VAGUEIO_RAMPA))
  if (w <= 0) return 0
  const h = m.sementeTracado, fase = (h % 6283) / 1000, onda = VAGUEIO_ONDA * (0.75 + ((h >>> 13) % 500) / 1000)
  return A * w * Math.sin((2 * Math.PI * k) / onda + fase)
}

/**
 * O maior mergulho que o pneu aguenta: o alvo `(1 + mergulho)` vezes mais rápido pede o quadrado
 * disso na freada, que no perfil já usa `FREADA` × `fator` da aderência. Com o mergulho cheio
 * (0,1) o rival a 100% pedia 103% na freada de 260 km/h do Planalto e rodava (24/12, depois da
 * 6ª longa); a `freadaTeto` da aderência deixa margem. Os rivais abaixo de ~95% não mudam.
 */
export const mergulhoQueCabe = (fator: number) => Math.max(0, Math.sqrt(DISPUTA.freadaTeto / (FREADA * Math.max(0.5, fator))) - 1)

/** Lado (m, > 0 à esquerda) que ele quer na amostra k, dentro do asfalto. */
function ladoAlvo(m: Mente, k: number, desloc: number, lim: number) {
  return Math.max(-lim, Math.min(lim, m.trajeto.n[k] + desloc))
}

/**
 * Velocidade alvo na amostra k: o perfil com a personalidade e o erro; fora da linha, o
 * raio menor por dentro da curva (com a freada já antes, olhando 60 m adiante); e o teto
 * de quem ele segue.
 */
export function alvoDaMente(m: Mente, k: number): number {
  const base = alvoBase(m, k)
  let v = base * (1 + m.mergulho)
  if (Math.abs(m.desloc) > 0.3 || m.porFora) {
    // fora da linha a faixa que sobra é mais estreita e a curva fica mais fechada: perde
    // velocidade quem anda deslocado de verdade (pouco). Emparelhado, a curva é de quem está
    // por dentro (regra das pistas): quem ficou por fora não usa a tangência e perde mais.
    const N = m.v.length, a = 0.6 * G * Math.min(1, m.fator), t = m.trajeto, D = DISPUTA
    for (let j = 0; j <= 60; j += 3) {
      const q = (k + j) % N, kap = Math.abs(m.kap[q])
      if (kap < D.retaK) continue
      let fora = Math.abs(ladoAlvo(m, q, m.desloc, m.lim) - t.n[q]), kk = D.foraDaLinha
      if (m.porFora) { fora = Math.max(fora, D.apertado); kk = D.porFora }
      if (fora < 0.3) continue
      const vq = alvoBase(m, q) * Math.sqrt(Math.max(0.3, 1 - kk * fora * kap))
      // até lá ele freia como o perfil freia (o quanto ele cai de k a q). Com `a` (0,6 g) sozinho,
      // quem saía da linha para atacar tirava o pé muito antes dos outros e o ataque morria ali;
      // perto do jogador fica assim, porque ele fecha a curva sem olhar (21/12)
      const queda = m.jogador ? 0 : base * base - alvoBase(m, q) ** 2
      v = Math.min(v, Math.sqrt(vq * vq + Math.max(2 * a * j, queda)))
    }
  }
  if (m.teto === Infinity) return v
  // o teto adiante: lá ele vai estar mais perto do outro (que anda vF enquanto ele anda v),
  // então o teto cai com a distância e o piloto já vê a freada que precisa
  const N = m.v.length, dist = ((k - m.iTeto) % N + N) % N
  const vv = Math.max(m.teto, 1), fecha = Math.max(0, 1 - m.vF / vv)
  const gap = m.gap - dist * fecha
  return Math.min(v, Math.max(m.tetoMin, gap > 0 ? Math.sqrt(m.vF * m.vF * m.aEu / m.aF + 2 * m.aEu * gap) : Math.max(0, m.vF - 2)))
}

// ---------- decidir (20 Hz) ----------

/** Lado de dentro da próxima curva (+1 esquerda, −1 direita), ou 0 sem curva perto. */
function ladoDeDentro(m: Mente, i: number): number {
  const N = m.v.length
  for (let j = 0; j < DISPUTA.curvaPerto; j += 4) {
    const k = m.kap[(i + j) % N]
    if (Math.abs(k) > DISPUTA.curvaK) return Math.sign(k)
  }
  return 0
}

/** A saída (amostra) da próxima curva do perfil depois de i, mais 30 m. */
function fimDaProxima(m: Mente, i: number): number {
  const N = m.v.length
  for (let j = 0; j < 400; j += 2) {
    const k = (i + j) % N
    if (Math.abs(m.kap[k]) > DISPUTA.curvaK) {
      // anda até a curvatura cair de novo
      let f = k
      while (Math.abs(m.kap[f % N]) > DISPUTA.retaK && f - k < 600) f++
      return (f + 30) % N
    }
  }
  return (i + 200) % N
}

/** Lado de dentro da curva em que ele está ou que chega nos próximos 60 m (0 na reta). */
function curvaJa(m: Mente, i: number): number {
  const N = m.v.length
  for (let j = 0; j < 60; j += 3) {
    const k = m.kap[(i + j) % N]
    if (Math.abs(k) > DISPUTA.curvaK) return Math.sign(k)
  }
  return 0
}

/**
 * Percepção e regras: quem está perto, quem ele segue, se ataca, defende ou cede.
 * Roda a cada `DISPUTA.decide` passos de física.
 */
export function decidir(m: Mente, eu: Corredor, todos: readonly Corredor[], p: Pista) {
  const D = DISPUTA, L = p.comprimento, t = m.trajeto, N = t.x.length, i = eu.proj.i
  const v = velocidade(eu.carro), hw = eu.carro.def.largura / 2, lim = p.meia - hw - D.borda
  // tocado pelo jogador há pouco: mais agressivo por `bravo` s (estudo 12, mais vida)
  const comp = eu.carro.def.comprimento, J = m.bravo > 0 ? { ...m.jeito, agressao: Math.min(1, m.jeito.agressao + DISPUTA.bravoMais) } : m.jeito
  m.lim = lim
  m.mergulha = false
  const meuTotal = totalDe(eu, L)
  // vê adiante o bastante para parar atrás de um carro parado (60 m não bastava a 160 km/h)
  const alcanceFrente = Math.max(D.frente, v * v / (2 * D.freada) + D.alcanceMais)
  m.perto.length = 0
  m.adiante.length = 0
  let frente: Corredor | null = null, dsFrente = Infinity
  // o obstáculo: o mais perto adiante, parado ou bem mais lento, na faixa onde ele está ou para
  // onde ele vai (atacando, ele ia para cima de um carro parado que o alvo do ataque escondia)
  let obst: Corredor | null = null, dsObst = Infinity
  const vaiPara = m.estado === "desvia" ? m.ladoDesvio - t.n[i] : m.deslocAlvo
  let atras: Corredor | null = null, dsAtras = Infinity, lider: Corredor | null = null
  m.pressao = false
  m.jogador = false
  for (const o of todos) {
    if (o === eu) continue
    const ds = difS(o.proj.s - eu.proj.s, L)
    const total = totalDe(o, L)
    // pressão: alguém a menos de 1 s atrás (pode estar além da janela de 20 m)
    if (ds < 0 && -ds / Math.max(v, 5) < D.pressao) m.pressao = true
    if (ds > alcanceFrente || ds < -D.tras) continue
    if (ds <= D.frente) m.perto.push(o)
    if (!ehRival(o) && Math.abs(ds) < D.jogadorPerto) m.jogador = true
    if (ds > 0) {
      m.adiante.push(o)
      // mesma faixa: perto de onde ele está ou de onde ele quer estar
      const meu = ladoAlvo(m, o.proj.i, m.desloc, lim)
      const mesma = mesmaFaixa(eu, o, Math.min(Math.abs(o.proj.lado - meu), Math.abs(o.proj.lado - eu.proj.lado)))
      if (mesma && ds < dsFrente) { frente = o; dsFrente = ds }
      const vO = vAoLongo(o)
      // (na largada todos estão parados ou abaixo de `lento`: ninguém é obstáculo)
      if (o !== m.fila && (m.andou > D.largada || v > D.lento) && (vO < D.lento || vO < 0.35 * v) && ds < dsObst &&
        (mesma || mesmaFaixa(eu, o, Math.abs(o.proj.lado - ladoAlvo(m, o.proj.i, vaiPara, lim))))) { obst = o; dsObst = ds }
    } else {
      if (-ds < dsAtras) { atras = o; dsAtras = -ds }
      if (total - meuTotal > L / 2 && -ds < D.cede) lider = o
    }
  }
  m.frente = frente
  const kAqui = Math.abs(m.kap[i])
  if (kAqui > D.curvaK) m.defesas = 0

  // ceder: o líder chegando atrás, uma volta à frente (bandeira azul) — abre para o outro lado
  if (lider) {
    const lado = Math.sign(eu.proj.lado - lider.proj.lado) || -ladoDeDentro(m, i) || 1
    m.deslocAlvo = Math.max(-D.deslocMax, Math.min(D.deslocMax, lider.proj.lado + lado * 3 - t.n[i]))
    m.estado = "cede"; m.ladoAtaque = 0; m.atacado = null
    return
  }

  // desviar (estudo 12): adiante há um carro parado ou bem mais lento (rodou, saiu do
  // resgate, largou mal). Vai para o lado do asfalto que cabe, na reta ou na curva; o teto de
  // seguir continua valendo até ele estar ao lado, então passa devagar, sem empurrar. Vem
  // antes do ataque: atacar para cima de um carro parado era o pior toque medido.
  const ob = m.obstaculo
  if (m.estado === "desvia" && ob) {
    // já desviando: segue no lado escolhido até passar (sem isto, ao sair da faixa do outro o
    // carro voltava para a linha, caía na faixa de novo e ia e vinha)
    const ds = difS(ob.proj.s - eu.proj.s, L)
    if (ds > -(comp + 2) && ds < alcanceFrente && vAoLongo(ob) < Math.max(D.lento, 0.35 * v) + 2) return
  }
  m.obstaculo = null
  if (obst && (v > vAoLongo(obst) + 3 || dsObst < 30)) {
    // o lado com mais espaço; empate, o lado em que ele já está
    const margemO = separacao(eu, obst)
    const lados = [1, -1].map((s) => {
      const lado = Math.max(-lim, Math.min(lim, obst.proj.lado + s * margemO))
      return { s, lado, sobra: Math.abs(lado - obst.proj.lado) - margemO + (Math.sign(eu.proj.lado - obst.proj.lado) === s ? 0.5 : 0) }
    }).sort((a, b) => b.sobra - a.sobra)
    for (const { s, lado, sobra } of lados) {
      if (sobra < -0.3) continue // não cabe
      if (fecha(m, eu, s, L, comp)) continue
      m.ladoDesvio = lado; m.ladoVai = ladoAlvo(m, i, m.desloc, lim); m.obstaculo = obst; m.estado = "desvia"; m.ladoAtaque = 0; m.atacado = null
      return
    }
  }

  // amarela: ali não se ultrapassa (pacote 3, 20/12; até aqui só o jogador levava a penalidade)
  if (m.amarela && m.atacado) { m.atacado = null; m.ladoAtaque = 0 }

  // atacar: preso atrás de alguém mais lento, perto, e cabe ao lado dele. Começado, o
  // ataque segue do mesmo lado até passar, ficar para trás ou dar `ataqueMax` s.
  const alcance = D.ataque * (0.6 + 0.8 * J.agressao)
  const margem = D.margem0 + (D.margem1 - D.margem0) * J.agressao
  const lugar = (o: Corredor, s: number) => Math.max(-D.deslocMax, Math.min(D.deslocMax, o.proj.lado - t.n[o.proj.i] + s * margem))
  if (m.atacado) {
    const o = m.atacado, ds = difS(o.proj.s - eu.proj.s, L)
    const depois = difS((m.ataqueAte - i) * (L / N), L) < 0 // passou da saída da curva do ataque
    const junto = Math.abs(ds) < comp + D.emparelha
    // na saída da curva ainda colado (no vácuo): o ataque segue até a próxima (dono, 08/12:
    // "depois que eu passo os NPCs uma vez, eles não têm mais chance")
    if (depois && !junto && ds > 0 && ds < comp + D.renova) m.ataqueAte = fimDaProxima(m, i)
    const acabou = difS((m.ataqueAte - i) * (L / N), L) < 0 && !junto
    if (ds < -(comp + D.emparelha + D.limpo) || ds > alcance * 1.5 || m.cautela > 0 || (m.passo - m.ataqueIni) / 240 > D.ataqueMax ||
      !m.perto.includes(o) || acabou) {
      m.atacado = null; m.ladoAtaque = 0
    } else {
      // na reta acompanha o outro; na curva mantém a faixa
      // (sem cruzar a frente de quem está no canto: com o vácuo e o ataque em qualquer reta, ir
      // atrás do alvo de lado fechava quem vinha logo atrás, e ele batia na traseira)
      if (kAqui < D.curvaK) {
        const alvo = lugar(o, m.ladoAtaque), s = Math.sign(alvo - m.desloc)
        if (s === 0 || !fecha(m, eu, s, L, comp)) m.deslocAlvo = alvo
      }
      m.estado = "ataca"
      // contra o jogador, só já na outra faixa, com folga de lado: ele não espera o mergulho de
      // quem vem atrás na mesma faixa (era o toque forte medido)
      const dl = Math.abs(o.proj.lado - eu.proj.lado)
      m.mergulha = !mesmaFaixa(eu, o, dl) && (ehRival(o) || dl > separacao(eu, o) + 0.4)
      m.mergulhoMax = Math.min(ehRival(o) ? D.mergulho : D.mergulhoJogador, mergulhoQueCabe(m.fator))
      return
    }
  }
  // começa só na reta: pelo lado de dentro da próxima curva, se ela está perto; numa reta
  // longa, pelo lado em que ele já está (no vácuo, emparelha antes da freada)
  const dentro = kAqui < D.curvaK ? (ladoDeDentro(m, i) || (frente ? Math.sign(eu.proj.lado - frente.proj.lado) || 1 : 0)) : 0
  if (frente && dsFrente < alcance && m.cautela <= 0 && dentro !== 0 && !m.amarela) {
    const vF = vAoLongo(frente)
    const segurado = alvoBase(m, frente.proj.i) > vF + D.preso || m.teto < alvoBase(m, i) - 0.5
    if (segurado && v > vF - 2) {
      for (const s of [dentro, -dentro]) {
        const alvo = lugar(frente, s)
        // cabe? (dentro do asfalto onde o outro está, e longe dele o bastante)
        if (Math.abs(ladoAlvo(m, frente.proj.i, alvo, m.lim) - frente.proj.lado) < D.faixa) continue
        if (fecha(m, eu, s, L, comp)) continue
        m.deslocAlvo = alvo; m.ladoAtaque = s; m.atacado = frente; m.ataqueIni = m.passo; m.estado = "ataca"
        m.ataqueAte = fimDaProxima(m, i)
        return
      }
    }
  }

  // defender: alguém chegando atrás numa reta, antes da freada; um movimento só
  if (m.estado === "defende" && kAqui < D.curvaK) return // segura o movimento até a curva
  const podeDefender = J.agressao >= 0.5 ? 1 : 0
  if (atras && dsAtras < D.defende && vAoLongo(atras) > v + 0.5 && m.defesas < podeDefender && kAqui < D.retaK) {
    const semFreada = alvoBase(m, (i + 60) % N) > 0.95 * v
    const dentro = ladoDeDentro(m, i)
    if (semFreada && dentro !== 0 && !fecha(m, eu, dentro, L, comp)) {
      m.deslocAlvo = dentro * D.defesaMov; m.defesas++; m.estado = "defende"
      return
    }
  }
  m.deslocAlvo = 0 // nada a fazer: volta para a linha, devagar
  m.estado = frente ? "segue" : "livre"
}

/** Mudar para o lado `s` fecharia alguém emparelhado desse lado? */
function fecha(m: Mente, eu: Corredor, s: number, L: number, comp: number) {
  for (const o of m.perto) {
    // emparelhado ou no canto (estudo 12: ir para o lado de quem está logo atrás ou logo à
    // frente cruza o bico dele)
    if (Math.abs(difS(o.proj.s - eu.proj.s, L)) > comp + DISPUTA.zona) continue
    if (Math.sign(o.proj.lado - eu.proj.lado) === s && Math.abs(o.proj.lado - eu.proj.lado) < separacao(eu, o) + 1.5) return true
  }
  return false
}

// ---------- conduzir (240 Hz) ----------

/**
 * Um passo: decide a cada 12, move o deslocamento suave (sem fechar quem está emparelhado),
 * calcula o teto de quem ele segue e devolve o carro visto pelo piloto. Também sorteia a
 * volta nova ao passar pela linha e liga o erro planejado ao chegar na curva dele.
 */
export function conduzir(m: Mente, eu: Corredor, todos: readonly Corredor[], p: Pista, dt: number, fase = 0): Pilotado {
  const D = DISPUTA, L = p.comprimento, t = m.trajeto, N = t.x.length, i = eu.proj.i
  const c = eu.carro, hw = c.def.largura / 2, comp = c.def.comprimento, lim = p.meia - hw - D.borda

  // volta nova (passou pela linha andando para a frente)
  if (m.ultS > L - 60 && eu.proj.s < 60) { m.volta++; novaVolta(m) }
  m.ultS = eu.proj.s
  // o erro desta volta: decide ao chegar na freada da curva dele (sob pressão, chance dobrada)
  const e = m.erro
  if (!e.decidido && noTrecho(i, (m.curvas[e.curva].apice + ERROS[e.tipo].mais[0] - 20 + N) % N, m.curvas[e.curva].apice)) {
    e.decidido = true
    e.ativo = e.u < m.jeito.erro * (m.pressao ? 2 : 1)
    if (e.ativo) m.erros++
  }
  if (e.ativo) {
    const cv = m.curvas[e.curva], E = ERROS[e.tipo]
    if (!noTrecho(i, (cv.apice + E.mais[0] - 20 + N) % N, Math.round(cv.apice + E.corrige + E.segura * m.v[cv.apice]) % N)) e.ativo = false
  }

  if ((m.passo++ + fase) % D.decide === 0) decidir(m, eu, todos, p)
  if (m.cautela > 0) m.cautela -= dt
  // o mergulho entra na reta e na freada e sai em rampa ao entrar na curva (no limite do pneu)
  { const alvoM = m.mergulha && Math.abs(m.kap[i]) < D.curvaK ? m.mergulhoMax : 0, passoM = D.mergulhoVel * dt
    m.mergulho = alvoM > m.mergulho ? Math.min(alvoM, m.mergulho + passoM) : Math.max(alvoM, m.mergulho - D.mergulhoSai * dt)
    // contra o jogador, o mergulho sai na hora quando ele volta para a faixa (em rampa, o rival
    // ainda chegava rápido demais e encostava atrás dele)
    if (!m.mergulha && m.mergulhoMax === D.mergulhoJogador) m.mergulho = 0 }
  m.andou += dt
  if (m.bravo > 0) m.bravo -= dt

  // deslocamento: vai para o alvo devagar (mais o erro de zebra, se for a hora dele)
  const desviando = m.estado === "desvia"
  let alvo = m.deslocAlvo
  if (e.ativo && e.tipo === "zebra") {
    const cv = m.curvas[e.curva]
    if (noTrecho(i, (cv.apice - 30 + N) % N, (cv.apice + 15) % N)) alvo += 1.2 * cv.sinal
  }
  // o deslocamento cabe na pista adiante? onde a linha vai para a borda, ele encolhe antes
  // (cortar o alvo na borda faz uma quina, e o carro que vinha de lado passa direto)
  const naCurva = Math.abs(m.kap[i]) > D.curvaK
  if (desviando) {
    // desviando, o alvo é um lugar fixo do asfalto, e é ele que anda devagar de lado: na
    // curva fechada a linha de corrida cruza a pista mais rápido que o deslocamento acompanha
    const vel = naCurva ? D.vDesvia : D.vLado
    m.ladoVai += Math.max(-vel * dt, Math.min(vel * dt, m.ladoDesvio - m.ladoVai))
    m.desloc = m.ladoVai - t.n[i]
  } else {
    const cabe = cabeAdiante(m, i, alvo, lim, velocidade(c))
    if (Math.abs(cabe) < Math.abs(alvo)) alvo = cabe
    const encolhe = Math.abs(cabe) < Math.abs(m.desloc) && Math.sign(cabe - m.desloc) === -Math.sign(m.desloc)
    const vel = encolhe ? D.vLado : Math.min(naCurva ? D.vCurva : Infinity, Math.abs(alvo) > Math.abs(m.desloc) ? D.vLado : D.vVolta)
    m.desloc += Math.max(-vel * dt, Math.min(vel * dt, alvo - m.desloc))
  }

  // lado a lado: nunca na direção de quem está emparelhado; se faltar espaço, abre
  let lado = ladoAlvo(m, i, m.desloc, lim)
  m.estado = m.estado === "lado" ? "segue" : m.estado
  m.porFora = false
  let aperto = Infinity // espremido contra a borda por quem vai na frente: a velocidade dele
  for (const o of m.perto) {
    const ds = Math.abs(difS(o.proj.s - eu.proj.s, L))
    if (ds > comp + D.zona) continue
    const dl = eu.proj.lado - o.proj.lado, s = Math.sign(dl) || 1
    const junto = ds <= comp + D.emparelha
    // no canto (logo à frente ou logo atrás, de lado): não chega mais perto do que já está
    // (cruzar o bico de quem vem atrás era o "empurram" do dono); na mesma faixa, quem
    // cuida é o seguir
    if (!junto && Math.abs(dl) < meiaLargura(eu) + meiaLargura(o)) continue
    if (junto && Math.abs(dl) < 4.5 && s === -curvaJa(m, i)) m.porFora = true
    // na curva fechada o lado medido em pontos diferentes da pista engana: o bico de quem vem
    // atrás varre ds²·κ/2 para o lado de fora (no grampo da Serra, 4 m atrás são 0,4 m)
    const sep = separacao(eu, o) + 0.5 * ds * ds * Math.abs(m.kap[i])
    const minimo = o.proj.lado + s * (junto ? sep : Math.min(sep, Math.abs(dl)))
    if (s * (lado - minimo) < 0) {
      // o mínimo do lado dele; anda para lá no máximo vAfasta (e nunca no sentido do outro)
      const quer = minimo - t.n[i]
      const passo = D.vAfasta * dt
      const novo = s > 0 ? Math.max(m.desloc, Math.min(quer, m.desloc + passo)) : Math.min(m.desloc, Math.max(quer, m.desloc - passo))
      m.desloc = novo
      lado = ladoAlvo(m, i, m.desloc, lim)
      if (m.estado === "segue" || m.estado === "livre") m.estado = "lado"
      // sem asfalto para abrir e o outro na frente: tira o pé e entra atrás dele (estudo 12:
      // na saída do grampo o dono abriu, o rival foi espremido para fora e voltou nele)
      if (Math.abs(lado) >= lim - 0.05 && s * (lado - minimo) < 0 && difS(o.proj.s - eu.proj.s, L) > 0) aperto = Math.min(aperto, Math.max(0, vAoLongo(o)))
    }
  }
  // o deslocamento não passa da borda (senão ele "enrola" além do asfalto)
  m.desloc = lado - t.n[i]

  // seguir: a velocidade que ainda deixa frear atrás de quem vai na frente na mesma faixa.
  // Cada um adiante conta, não só o mais perto (estudo 12: o da frente desviava de um carro
  // parado e o de trás, que só olhava para ele, descobria o parado tarde demais)
  m.teto = Infinity; m.tetoMin = 0
  const gripe = Math.min(1, m.pneu * m.pneu * (p.tempo?.planejada ?? 1))
  for (const f of m.adiante) {
    const ds = difS(f.proj.s - eu.proj.s, L)
    if (ds <= 0 || (f !== m.fila && !mesmaFaixa(eu, f, Math.min(Math.abs(f.proj.lado - lado), Math.abs(f.proj.lado - eu.proj.lado))))) continue
    // os dois podem estar freando: ele precisa parar no espaço que sobra além de onde o
    // outro para (√(vF² + 2·a·gap), não vF + √(2·a·gap), que supõe o outro sem frear)
    const gap = ds - comp - (f === m.obstaculo ? D.folgaObstaculo : D.folga), vF = Math.max(0, vAoLongo(f))
    // o da frente freando forte: ele para antes (vF²/2·aF) do que o teto supunha; o de trás
    // começa a frear junto, e não de repente quando o espaço acaba (estudo 12)
    // atrás de outro rival os dois contam com a mesma freada (`freadaRival`, ou a do da frente se
    // ele freia mais), então o espaço some só pela diferença de velocidade; atrás do jogador, não
    const rival = ehRival(f), supoe = rival && f !== m.obstaculo ? Math.max(D.freada, D.freadaRival * gripe) : D.freada
    const aF = m.estado === "ataca" && !rival ? D.freada : Math.max(supoe, -f.carro.ax)
    const aEu = rival ? aF : D.freada
    let teto = gap > 0 ? Math.sqrt(2 * aEu * (gap + vF * vF / (2 * aF))) : Math.max(0, vF - 2)
    // contornando quem está parado: anda a passo (raspar a isso é um raspão), senão ele para
    // atrás sem espaço para esterçar e fica ali
    // (só com espaço para esterçar ou já de lado: a passo, empurrando, ele também não passa)
    const passo = desviando && f === m.obstaculo && (ds > comp + 2 || Math.abs(eu.proj.lado - f.proj.lado) > meiaLargura(eu) + meiaLargura(f) - 0.3)
    if (passo) teto = Math.max(teto, D.passo)
    if (teto < m.teto) { m.teto = teto; m.gap = gap; m.vF = vF; m.aF = aF; m.aEu = aEu; m.iTeto = i; m.tetoMin = passo ? D.passo : 0 }
  }
  if (aperto - 5 < m.teto) { m.teto = Math.max(0, aperto - 5); m.gap = 0; m.vF = aperto - 3; m.aF = D.freada; m.aEu = D.freada; m.iTeto = i; m.tetoMin = 0 }

  const vp = m.vista.proj
  vp.i = i; vp.s = eu.proj.s; vp.rumo = eu.proj.rumo
  // o traçado dele (personalidade e volta), só sem disputa: suave (rampas de 40 m) e longe das
  // bordas (por dentro na entrada e na saída, por fora no ápice), então basta a borda daqui
  // o vagueio só com a pista livre ao redor, entrando e saindo devagar (VAGUEIO_SOLTA)
  const solta = m.estado === "livre" && m.perto.length === 0 ? 1 : 0
  m.solto += Math.max(-VAGUEIO_SOLTA * dt, Math.min(VAGUEIO_SOLTA * dt, solta - m.solto))
  const mira = m.estado === "livre" || m.estado === "segue" ? ladoAlvo(m, i, lado - t.n[i] + tracadoEm(m, i) + m.solto * vagueioEm(m, i), lim) : lado
  vp.lado = eu.proj.lado - (mira - t.n[i]) // o piloto mira a linha: desloca o carro ao contrário
  return m.vista
}

/**
 * O maior deslocamento (com o sinal de `d`) que ainda cabe no asfalto nos próximos
 * ~1,6 s: onde a linha de corrida encosta na borda do lado do deslocamento, não sobra nada.
 */
function cabeAdiante(m: Mente, i: number, d: number, lim: number, v: number): number {
  if (Math.abs(d) < 0.05) return d
  const N = m.v.length, n = m.trajeto.n, sg = Math.sign(d), ate = Math.max(40, 1.6 * v)
  let max = Math.abs(d)
  for (let j = 0; j <= ate; j += 4) max = Math.min(max, Math.max(0, lim - sg * n[(i + j) % N]))
  return sg * max
}

/** Onde o vácuo vale: cheio até `cheio` m atrás do outro, nada a `alcance`; de lado, cheio até `lado` m, nada a `ladoMax`. */
export const VACUO_ZONA = { cheio: 8, alcance: 45, lado: 1, ladoMax: 2.2, vMin: 15 }

/**
 * O vácuo (0..1) de `eu`: o melhor entre os carros logo à frente, na mesma faixa (carro.ts VACUO).
 * `vale` tira da conta quem não abre o ar (no trânsito, tudo que não é grande).
 */
export function vacuoAtras<T extends Pick<Corredor, "carro" | "proj">>(eu: Pick<Corredor, "carro" | "proj">, todos: readonly T[], L: number, vale?: (o: T) => boolean): number {
  const Z = VACUO_ZONA
  if (eu.carro.vx < Z.vMin) return 0
  let melhor = 0
  for (const o of todos) {
    if (o.carro === eu.carro || o.carro.vx < Z.vMin) continue
    const ds = difS(o.proj.s - eu.proj.s, L)
    if (ds <= 0 || ds >= Z.alcance) continue
    const dl = Math.abs(o.proj.lado - eu.proj.lado)
    if (dl >= Z.ladoMax || (vale && !vale(o))) continue
    const f = (ds <= Z.cheio ? 1 : 1 - (ds - Z.cheio) / (Z.alcance - Z.cheio)) * (dl <= Z.lado ? 1 : 1 - (dl - Z.lado) / (Z.ladoMax - Z.lado))
    if (f > melhor) melhor = f
  }
  return melhor
}

/** Ninguém chegando atrás (até `DISPUTA.livre` m) do ponto i da volta: o resgate pode pôr o carro ali. */
export function livreAtras(p: Pista, i: number, eu: Carro, todos: readonly Corredor[]): boolean {
  const s = i * (p.comprimento / p.n)
  for (const o of todos) {
    if (o.carro === eu) continue
    const ds = difS(o.proj.s - s, p.comprimento)
    if (ds < 8 && ds > -DISPUTA.livre) return false
  }
  return true
}

/** Avisa a mente de um toque (o rival alivia e não ataca por `DISPUTA.cautela` s). */
export function tocou(m: Mente) { m.cautela = DISPUTA.cautela; m.ladoAtaque = 0; m.atacado = null }

/** Levou um toque do jogador: fica bravo (mais agressivo) por `DISPUTA.bravo` s. */
export function irritou(m: Mente) { m.bravo = DISPUTA.bravo }

/** Metros percorridos desde a largada (voltas inteiras somadas): a ordem da corrida. */
export function distanciaCorrida(o: Corredor, L: number): number { return totalDe(o, L) }

// ---------- spotter ----------

/**
 * "Carro à esquerda / à direita": algum carro emparelhado com `c` (sobreposto no
 * comprimento e perto de lado). O mais perto manda.
 */
export function spotter(c: Carro, outros: readonly Carro[]): "esquerda" | "direita" | null {
  const cp = Math.cos(c.psi), sp = Math.sin(c.psi), comp = c.def.comprimento
  let melhor: "esquerda" | "direita" | null = null, perto = Infinity
  for (const o of outros) {
    const dx = o.x - c.x, dy = o.y - c.y
    const frente = dx * cp + dy * sp, lado = -dx * sp + dy * cp // > 0 à esquerda
    if (Math.abs(frente) > comp + 0.5 || Math.abs(lado) > 4.5 || Math.abs(lado) < 0.8) continue
    if (Math.abs(lado) < perto) { perto = Math.abs(lado); melhor = lado > 0 ? "esquerda" : "direita" }
  }
  return melhor
}
