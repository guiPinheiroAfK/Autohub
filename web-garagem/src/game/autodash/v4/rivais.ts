// AutoDash V4 — rivais: carros na pista guiados pelo piloto automático.
//
// Até a rodada 6 a V4 era uma volta sozinho numa pista vazia ("a emoção ainda não
// existe"). Os rivais dão alguém para alcançar e passar, e disputa pela mesma curva.
// Cada um segue a linha de corrida a uma fração da aderência (mais baixa = mais lento e
// mais seguro), nasce adiante do jogador já andando, e volta para a pista sozinho se
// rodar ou ficar preso. A física é a mesma do jogador (carro.ts), com o mesmo vento.
//
// Desde a C2 (estudo 08, passos 5 e 6) cada rival tem uma mente (disputa.ts): enxerga os
// vizinhos a 20 Hz, segue, ataca, emparelha, defende e cede, tem personalidade e erra de
// um jeito crível. Largam em fila dupla logo à frente do jogador, os mais rápidos atrás.
//
// Largada parada (estudo 12, passo 1): na corrida do jogo os rivais nascem parados numa
// grade alternada atrás da linha, com o jogador numa das casas, e cada um sai do verde com
// uma reação sorteada pela semente. A largada lançada (já andando, à frente do jogador)
// tirava 6 s do jogador antes da primeira curva; ela continua só para os testes antigos.
//
// Colisão carro a carro (C3, estudo 09 passo 3): cada carro é a caixa do seu CarroDef. A
// sobreposição separa os dois pela massa e troca um impulso com atrito; o impulso fora do
// centro faz girar (um toque de lado na traseira roda o outro). Cada contato é um evento
// só, com tipo (raspão, toque, batida), e não invalida a volta: só o muro invalida.
import type { EstadoDRS } from "./efeitos-carro"
import { aderenciaDoPneu } from "./pneus"
import { entre, foraDoAsfalto } from "./pit"
import { type ParadaRival, passoDoBox } from "./boxRival"
import { type Ar, type Carro, type CarroDef, type Comando, deriva, novoCarro, passoCarro, velocidade } from "./carro"
import { linhaGuardada, perfilGuardado } from "./linha"
import { defNoTempo } from "./clima"
import { impactoDoToque, segurarNoMuro } from "./bordas"
import { aoLongo, chaoDaPista, superficie } from "./mundo"
import { DANO, bater, destruido, zonaDa } from "./dano"
import { type Corredor, type Jeito, type JeitoDosRivais, JEITO_DOS_RIVAIS_PADRAO, type Mente, conduzir, difS, hashSemente, livreAtras, novaMente, vacuoAtras } from "./disputa"
import { type Piloto, comandar } from "./piloto"
import { PASSO, type Pista, type Projecao, projetar } from "./pista"

export interface Rival {
  nome: string
  /** Saiu de guincho (carro destruído, dano.ts): longe da pista e fora da disputa. */
  guinchado?: boolean
  /** Indo ao box, trocando ou saindo dele (boxRival.ts), e quantas paradas já fez. */
  box?: ParadaRival
  paradas?: number
  /** s segurando atrás de alguém na pit lane (`seguraNaPitLane`): não conta como preso até `PIT_LANE_VE.espera`. */
  esperou?: number
  /** O carro do rival (carros.ts), se não for o do jogador. */
  idCarro?: string
  /** Número do carro (na etiqueta sobre ele); 0 sem número. */
  numero: number
  carro: Carro
  /** Gás pedido no último passo (0..1): o som do motor dele abre com o pé. */
  gas?: number
  proj: Projecao
  piloto: Piloto
  pintura: number
  /** Fração da aderência do perfil que ele segue (ritmo.ts converte em tempo de volta). */
  fator: number
  parado: number   // s quase parado ou rodado (para o resgate)
  impacto: number  // maior batida desde a última leitura (m/s): som e câmera
  /** O que ele enxerga e decide (disputa.ts). */
  mente: Mente
  /** A asa móvel dele (efeitos-carro.ts; o jogo abre e fecha, drs.ts). */
  drs?: EstadoDRS
  /** Para medir: toques no muro, saídas para a grama e resgates. */
  muros: number
  saidas: number
  resgates: number
  naGrama: boolean
  noMuro: boolean
  /** s depois do verde até ele soltar o freio (reação; 0 = já anda). */
  espera: number
}

/**
 * Os rivais: nome, fração da aderência, pintura, onde largam (metros adiante da linha e
 * lado, > 0 à esquerda) e o jeito (disputa.ts). O fator aqui é o de quando não há tabela de
 * ritmo; o jogo pede cada um em tempo de volta (ritmo.ts, tecla O), o primeiro o mais
 * rápido. Largam em fila dupla, o mais rápido atrás (grade invertida: assim há disputa nas
 * primeiras voltas, e não uma perseguição de carros espalhados pela pista).
 * ROCHA ataca de longe e defende; VIDAL é constante e quase não erra; KATO erra.
 * O `estilo` (estudo 22) diz o que cada um faz quando os rivais não são "educados": ROCHA e SOUZA
 * são os sujos, PRADO e TANAKA os kamikazes, KATO, BRAGA e MORI os duros e o resto, limpo
 * (a personalidade de carreira-rivais.ts).
 */
export const RIVAIS: readonly RivalDef[] = [
  { nome: "ROCHA", numero: 7, fator: 0.86, pintura: 1, adiante: 40, lado: -2.2, jeito: { constancia: 0.006, erro: 0.1, agressao: 0.9, linha: { entrada: 0.8, apice: 0, saida: 0.6, amp: 0.35 }, vagueia: 1.6, estilo: "sujo" } },
  { nome: "VIDAL", numero: 22, fator: 0.83, pintura: 2, adiante: 52, lado: 2.2, jeito: { constancia: 0.003, erro: 0.03, agressao: 0.4, linha: { entrada: 0.2, apice: -0.1, saida: 0.2, amp: 0.3 }, vagueia: 0.5, estilo: "limpo" } },
  { nome: "KATO", numero: 11, fator: 0.8, pintura: 4, adiante: 64, lado: -2.2, jeito: { constancia: 0.015, erro: 0.3, agressao: 0.6, linha: { entrada: 0, apice: -0.8, saida: 0.3, amp: 0.45 }, vagueia: 1.8, estilo: "duro" } },
  // estudo 12: até 7 na pista (lobby). Cada um com o seu jeito de errar, atacar e fazer a curva
  { nome: "BRAGA", numero: 5, fator: 0.84, pintura: 5, adiante: 76, lado: 2.2, jeito: { constancia: 0.004, erro: 0.08, agressao: 0.7, linha: { entrada: 0.4, apice: -0.3, saida: 0.4, amp: 0.3 }, vagueia: 1.2, estilo: "duro" } },
  { nome: "NUNES", numero: 31, fator: 0.82, pintura: 3, adiante: 88, lado: -2.2, jeito: { constancia: 0.008, erro: 0.15, agressao: 0.3, linha: { entrada: 0.1, apice: -0.5, saida: 0.1, amp: 0.35 }, vagueia: 0.8, estilo: "limpo" } },
  { nome: "IKEDA", numero: 18, fator: 0.85, pintura: 10, adiante: 100, lado: 2.2, jeito: { constancia: 0.002, erro: 0.05, agressao: 0.5, linha: { entrada: 0.5, apice: 0, saida: 0.3, amp: 0.2 }, vagueia: 0.4, estilo: "limpo" } },
  { nome: "SOUZA", numero: 9, fator: 0.81, pintura: 6, adiante: 112, lado: -2.2, jeito: { constancia: 0.012, erro: 0.2, agressao: 0.8, linha: { entrada: 0.6, apice: -0.2, saida: 0.5, amp: 0.4 }, vagueia: 1.6, estilo: "sujo" } },
  // 06/12 (pedido do dono: "mais NPCs na corrida"): até 11
  { nome: "MORI", numero: 3, fator: 0.83, pintura: 9, adiante: 124, lado: 2.2, jeito: { constancia: 0.003, erro: 0.06, agressao: 0.6, linha: { entrada: 0.3, apice: -0.2, saida: 0.4, amp: 0.25 }, vagueia: 1.0, estilo: "duro" } },
  { nome: "PRADO", numero: 27, fator: 0.82, pintura: 11, adiante: 136, lado: -2.2, jeito: { constancia: 0.01, erro: 0.18, agressao: 0.85, linha: { entrada: 0.7, apice: -0.1, saida: 0.6, amp: 0.45 }, vagueia: 1.7, estilo: "kamikaze" } },
  { nome: "LIMA", numero: 44, fator: 0.81, pintura: 7, adiante: 148, lado: 2.2, jeito: { constancia: 0.006, erro: 0.12, agressao: 0.35, linha: { entrada: 0.2, apice: -0.4, saida: 0.2, amp: 0.3 }, vagueia: 0.7, estilo: "limpo" } },
  { nome: "TANAKA", numero: 88, fator: 0.8, pintura: 0, adiante: 160, lado: -2.2, jeito: { constancia: 0.014, erro: 0.25, agressao: 0.65, linha: { entrada: 0.5, apice: -0.6, saida: 0.4, amp: 0.4 }, vagueia: 1.7, estilo: "kamikaze" } },
]

/**
 * O visual de cada rival (06/12): bodykit, capô, adesivo e cor do detalhe, além do número na
 * porta. Índices de KITS, CAPOS, ADESIVOS e PINTURAS (visual.ts). Pela ordem de `RIVAIS`.
 */
export const VISUAIS_RIVAIS: readonly { kit: number; capo: number; adesivo: number; detalhe: number; equipe: number }[] = [
  // lote 4: em dupla por equipe (EQUIPES de visual.ts), como na F1; a equipe manda nas cores
  { kit: 3, capo: 2, adesivo: 1, detalhe: 5, equipe: 0 }, // ROCHA: Escuderia Ipê
  { kit: 1, capo: 0, adesivo: 3, detalhe: 6, equipe: 0 }, // VIDAL
  { kit: 2, capo: 3, adesivo: 6, detalhe: 6, equipe: 1 }, // KATO: Tucano Racing
  { kit: 0, capo: 1, adesivo: 4, detalhe: 0, equipe: 1 }, // BRAGA
  { kit: 1, capo: 3, adesivo: 2, detalhe: 5, equipe: 2 }, // NUNES: Maré Alta GP
  { kit: 3, capo: 2, adesivo: 7, detalhe: 6, equipe: 2 }, // IKEDA
  { kit: 2, capo: 1, adesivo: 5, detalhe: 4, equipe: 3 }, // SOUZA: Pampa Corse
  { kit: 1, capo: 2, adesivo: 1, detalhe: 2, equipe: 3 }, // MORI
  { kit: 3, capo: 0, adesivo: 3, detalhe: 5, equipe: 4 }, // PRADO: Jaguatirica Motorsport
  { kit: 0, capo: 3, adesivo: 4, detalhe: 6, equipe: 4 }, // LIMA
  { kit: 2, capo: 2, adesivo: 6, detalhe: 6, equipe: 5 }, // TANAKA: Cerrado Racing
]

/** Quantos rivais na pista (lobby); os primeiros de `RIVAIS`. */
export const QUANTOS_RIVAIS = [3, 5, 7, 11] as const
export type QuantosRivais = (typeof QUANTOS_RIVAIS)[number]

/** Colisão entre carros e resgate. */
export const CONTATO = {
  quica: 0.2,     // restituição entre carros (estudo 09: 0,2–0,25)
  atrito: 0.2,    // μ do impulso de lado sobre o normal
  giro: 0.5,      // fração do giro que o impulso daria a um corpo livre
  giroMax: 2.5,   // rad/s: teto do giro que o toque pode dar
  raspao: 2,      // m/s: abaixo disto o contato é raspão
  batida: 6,      // m/s: acima disto é batida (entre os dois, toque)
  solta: 0.15,    // s separados para o próximo contato contar como novo
  resgate: 2.5,   // s parado ou rodado até o rival voltar à pista
}

export interface RivalDef {
  nome: string; numero?: number; fator: number; pintura: number; adiante: number; lado?: number; jeito?: Jeito
  /** O carro do rival (carros.ts): sem dizer, o mesmo do jogador. */
  idCarro?: string; def?: CarroDef
}

/**
 * A grade de largada (estudo 12): casas alternadas, `entre` m uma da outra, a primeira
 * `primeira` m antes da linha, `lado` m para cada lado do centro. A casa 0 é a pole.
 */
export const GRADE = { primeira: 14, entre: 7, lado: 2.6 }

/** Onde fica a casa k: metros da linha (< 0, antes dela) e lado (m, > 0 à esquerda). */
export function casaDaGrade(k: number): { s: number; lado: number } {
  return { s: -(GRADE.primeira + GRADE.entre * k), lado: k % 2 ? -GRADE.lado : GRADE.lado }
}

/** Onde o jogador larga: sorteado pela semente, na pole, no meio ou em último. */
export type PosicaoLargada = "sorteio" | "pole" | "meio" | "ultimo"
export const POSICOES_LARGADA: readonly PosicaoLargada[] = ["sorteio", "pole", "meio", "ultimo"]

/** A casa do jogador numa grade de `n` carros (ele incluído). */
export function casaDoJogador(pos: PosicaoLargada, n: number, semente: number): number {
  if (n <= 1 || pos === "pole") return 0
  if (pos === "ultimo") return n - 1
  if (pos === "meio") return Math.floor((n - 1) / 2)
  return hashSemente(semente, "grade") % n
}

/**
 * Os rivais nas casas da grade que sobram, o mais lento na frente (grade invertida: o mais
 * rápido vem de trás, e há disputa). `quais` vem do mais rápido para o mais lento (ritmo.ts).
 */
export function naGrade<T extends RivalDef>(quais: readonly T[], casaJogador: number): T[] {
  const casas = Array.from({ length: quais.length + 1 }, (_, k) => k).filter((k) => k !== casaJogador)
  return quais.map((q, k) => {
    const c = casaDaGrade(casas[quais.length - 1 - k])
    return { ...q, adiante: c.s, lado: c.lado }
  })
}

/** Reação dos rivais ao verde (s), sorteada por rival e corrida. */
export const REACAO = { min: 0.15, max: 0.35 }

/** Jeito de quem não diz o seu: no meio de todos. */
export const JEITO_PADRAO: Jeito = { constancia: 0.005, erro: 0.1, agressao: 0.5 }

/**
 * Os rivais da corrida. `semente` decide a personalidade em cada volta (a mesma semente dá a
 * mesma corrida). Sem `lado`, o rival larga na linha de corrida. `parada`: largam parados
 * (grade do jogo, `naGrade`) e cada um espera a sua reação depois do verde; sem ela, largada
 * lançada (já andando a 80% do perfil). `nivel`: o dos rivais (estudo 22; a prova ou o lobby dizem).
 */
export function novosRivais(p: Pista, def: CarroDef, quais: readonly RivalDef[] = RIVAIS, semente = 1, parada = false, nivel: JeitoDosRivais = JEITO_DOS_RIVAIS_PADRAO): Rival[] {
  const t = linhaGuardada(p) // uma vez por pista: recomeçar não recalcula
  return quais.map((q) => {
    const dq = q.def ?? def
    // na chuva e na neve o rival planeja com o pneu de lá (a pior aderência da chuva)
    const v = perfilGuardado(t, defNoTempo(dq, p.tempo?.planejada ?? 1), q.fator)
    const i = ((Math.round(q.adiante / PASSO) % p.n) + p.n) % p.n
    const lado = q.lado ?? t.n[i], h = p.rumo[i]
    const carro = novoCarro(dq, p.x[i] - Math.sin(h) * lado, p.y[i] + Math.cos(h) * lado, h)
    if (!parada) carro.vx = v[i] * 0.8 // já andando: largada lançada
    const espera = parada ? REACAO.min + (REACAO.max - REACAO.min) * (hashSemente(semente, q.nome, "reacao") / 4294967296) : 0
    const mente = novaMente(t, v, q.fator, q.jeito ?? JEITO_PADRAO, hashSemente(semente, q.nome), carro, lado - t.n[i], nivel)
    return {
      nome: q.nome, numero: q.numero ?? 0, idCarro: q.idCarro, carro, proj: projetar(p, carro.x, carro.y, i), pintura: q.pintura, fator: q.fator, parado: 0, impacto: 0,
      piloto: { trajeto: t, alvo: (_w, k) => v[k] }, mente, muros: 0, saidas: 0, resgates: 0, naGrama: false, noMuro: false, espera,
    }
  })
}

const NO_FREIO: Comando = { volante: 0, gas: 0, freio: 1, mao: false }

/** Põe o rival de volta na linha, um pouco adiante, parado e de frente. */
function resgatarRival(p: Pista, r: Rival, i: number) {
  const t = r.piloto.trajeto, c = r.carro
  c.x = t.x[i]; c.y = t.y[i]; c.psi = p.rumo[i]
  c.vx = 0; c.vy = 0; c.r = 0; c.delta = 0; c.ax = 0
  r.proj = projetar(p, c.x, c.y, i)
  r.parado = 0
  r.mente.desloc = r.mente.deslocAlvo = 0
  // na linha de corrida, a parada no box que ele fazia acabou: decide de novo (jogo-box.ts)
  r.box = undefined
  r.resgates++
}

/**
 * O rival na pit lane enxerga quem está na frente dele na mesma faixa (dono, 23/12: o bot do box
 * não via o jogador, era empurrado para além da vaga e travava). Antes o piloto do box só seguia o
 * traçado e a velocidade da fase, e passava por cima de quem estivesse parado ou mais devagar.
 */
export const PIT_LANE_VE = {
  /** m à frente que ele olha. */
  olha: 40,
  /** m de lado em que o outro conta como na mesma faixa (os carros têm ~2 m). */
  largo: 2.4,
  /** m de centro a centro em que ele para atrás do outro (o carro tem ~4,5 m). */
  folga: 6.5,
  /** m/s² da freada para não chegar nele. */
  freada: 6,
  /** s esperando atrás do outro até contar como preso (e o resgate o tirar dali). */
  espera: 20,
}

/** O comando do box, freando se o carro da frente (na mesma faixa da pit lane) está perto. */
export function seguraNaPitLane(cmd: Comando, eu: Corredor, todos: readonly Corredor[], L: number): Comando {
  const P = PIT_LANE_VE
  let vMax = Infinity
  for (const o of todos) {
    if (o === eu) continue
    const ds = difS(o.proj.s - eu.proj.s, L)
    if (ds <= 0 || ds > P.olha || Math.abs(o.proj.lado - eu.proj.lado) > P.largo) continue
    vMax = Math.min(vMax, Math.max(0, aoLongoDoOutro(o)) + Math.sqrt(2 * P.freada * Math.max(0, ds - P.folga)))
  }
  const v = velocidade(eu.carro)
  if (v <= vMax) return cmd
  return { ...cmd, gas: 0, freio: Math.min(1, 0.4 + (v - vMax) / 4) }
}

// a velocidade do outro para a frente (o carro anda em x no referencial dele)
const aoLongoDoOutro = (o: Corredor) => o.carro.vx

/** s de corrida antes de o vácuo valer para os rivais. */
export const VACUO_LARGADA = 30

/**
 * Um passo de física dos rivais (disputa, pista, muro, resgate). `outros` são os carros que
 * não são rivais (o jogador): os rivais os enxergam do mesmo jeito que se enxergam.
 */
export function passoRivais(rs: Rival[], p: Pista, ar: Ar | null, dt: number, outros: readonly Corredor[] = []) {
  // quem saiu de guincho não está mais na pista: ninguém o enxerga. A lista é a de rascunho
  // (240 Hz): a disputa só lê os carros dela, ninguém guarda a lista
  const todos = TODOS
  todos.length = 0
  for (const r of rs) if (!r.guinchado) todos.push(r)
  for (const o of outros) todos.push(o)
  for (let k = 0; k < rs.length; k++) {
    const r = rs[k]
    if (r.guinchado) continue
    const c = r.carro
    const grama = foraDoAsfalto(p, r.proj.s, r.proj.lado, c.def.largura / 2)
    if (grama && !r.naGrama) r.saidas++
    r.naGrama = grama
    // cada rival decide num passo diferente dos outros (a carga dos 20 Hz se espalha)
    const vista = conduzir(r.mente, r, todos, p, dt, k * 4)
    // na grade, preso no freio até a reação dele passar
    let cmd: Comando | null = r.espera > 0 ? NO_FREIO : null
    // no box (boxRival.ts): o piloto do box guia da entrada à saída da pit lane
    if (!cmd && r.box && p.pit) {
      const b = passoDoBox(r.box, { carro: c, proj: r.proj }, p, p.pit, dt)
      if (b.acabou) { if (!r.box.desistiu) r.paradas = (r.paradas ?? 0) + 1; r.box = undefined }
      else {
        cmd = b.cmd && r.box.fase !== "troca" && entre(r.proj.s, p.pit.entra, p.pit.sai) ? seguraNaPitLane(b.cmd, r, todos, p.comprimento) : b.cmd
        r.esperou = cmd !== b.cmd ? (r.esperou ?? 0) + dt : 0
      }
    }
    cmd ??= comandar(vista, r.mente.piloto)
    if (r.espera > 0) r.espera -= dt
    r.gas = cmd.gas
    // vácuo só depois do bolo da largada (como o DRS, que não abre na 1ª volta): com ele ali, o
    // bolo chegava rápido demais no primeiro grampo e um rodava no meio dos outros
    c.vacuo = r.mente.andou > VACUO_LARGADA ? vacuoAtras(r, todos, p.comprimento) : 0
    const sup = superficie(p, r.proj, grama)
    // o pneu muda a aderência: o rival anda no ritmo do que o pneu dele aguenta (a curva no
    // limite vai com √ da aderência). Lido no asfalto, não na grama: fora ele só volta.
    if (c.pneu && !grama) r.mente.pneu = Math.sqrt(aderenciaDoPneu(c.pneu, sup))
    passoCarro(c, cmd, sup, dt, ar, chaoDaPista(p, r.proj, c))
    r.proj = projetar(p, c.x, c.y, r.proj.i, r.proj)
    const m = segurarNoMuro(p, c, r.proj, dt)
    if (m.proj) r.proj = m.proj
    // a batida amassa o rival também (dano.ts; o carro dele só tem dano se a prova liga)
    if (c.dano && m.encostou && m.vn > DANO.minimo) bater(c.dano, zonaDa(-m.nx, -m.ny, c.psi), m.vn, aoLongo(c, m.x, m.y))
    if (m.encostou && !r.noMuro) r.muros++
    r.noMuro = m.encostou
    r.impacto = Math.max(r.impacto, impactoDoToque(m)) // a raspada rápida pesa na sensação (bordas.ts)
    // esperando atrás de alguém na pit lane não é estar preso (até `espera`: o outro pode não sair nunca)
    const esperando = !!r.box && (r.esperou ?? 0) > 0 && (r.esperou ?? 0) < PIT_LANE_VE.espera
    const preso = ((velocidade(c) < 1.5 && r.espera <= 0) || Math.abs(deriva(c)) > 1.2) && r.box?.fase !== "troca" && !esperando
    r.parado = preso ? r.parado + dt : 0
    // resgate seguro: só volta à pista sem ninguém chegando atrás do ponto
    // (estudo 12: com um carro parado logo à frente, o ponto de sempre nunca ficava livre e
    // ele esperava para sempre; tenta mais adiante, além do parado)
    // destruído não volta à pista: espera o guincho (jogo.ts)
    if (r.parado > CONTATO.resgate && !(c.dano && destruido(c.dano))) {
      for (const mais of RESGATE_ADIANTE) {
        const i = (r.proj.i + mais) % p.n
        if (livreAtras(p, i, c, todos)) { resgatarRival(p, r, i); break }
      }
    }
  }
  todos.length = 0 // não segura os carros da prova que acabou
}
const TODOS: Corredor[] = []
/** m adiante em que o resgate tenta pôr o rival, em ordem. */
const RESGATE_ADIANTE = [8, 30, 60] as const

// ---------- colisão carro × carro (estudo 09, passo 3) ----------

/** Raspão, toque ou batida, pela velocidade de aproximação (estudo 09): som, câmera e rival. */
export type TipoContato = "raspao" | "toque" | "batida"

export function tipoDoContato(vn: number): TipoContato {
  return vn > CONTATO.batida ? "batida" : vn >= CONTATO.raspao ? "toque" : "raspao"
}

/** Um contato entre dois carros neste passo. A normal aponta de `b` para `a`. */
export interface Contato {
  /** Velocidade de aproximação no ponto de contato (m/s), 0 se já se afastavam. */
  vn: number
  tipo: TipoContato
  x: number; y: number
  nx: number; ny: number
  /** Velocidade de um contra o outro ao longo do contato (m/s): faísca e som de raspagem. */
  raspa: number
  /** Quanto um entrava no outro antes de separar (m). */
  fundo: number
}

// velocidade de um ponto do carro, no mundo
function velPonto(c: Carro, px: number, py: number) {
  const cp = Math.cos(c.psi), sp = Math.sin(c.psi)
  const gx = c.vx * cp - c.vy * sp, gy = c.vx * sp + c.vy * cp
  return { x: gx - c.r * (py - c.y), y: gy + c.r * (px - c.x) }
}

// aplica um impulso (N·s, no mundo) num ponto do carro; só `CONTATO.giro` do giro que um
// corpo livre ganharia (como no muro), com teto, e o teto não freia quem já rodava sozinho
function empurrar(c: Carro, px: number, py: number, jx: number, jy: number) {
  const m = c.def.massa, cp = Math.cos(c.psi), sp = Math.sin(c.psi)
  // velocidade do centro, no mundo → muda → volta para o corpo
  let gx = c.vx * cp - c.vy * sp, gy = c.vx * sp + c.vy * cp
  gx += jx / m; gy += jy / m
  c.vx = gx * cp + gy * sp; c.vy = -gx * sp + gy * cp
  const r = c.r + CONTATO.giro * ((px - c.x) * jy - (py - c.y) * jx) / c.def.inercia
  const teto = Math.max(Math.abs(c.r), CONTATO.giroMax)
  c.r = Math.max(-teto, Math.min(teto, r))
}

// a caixa do carro: meio comprimento, meia largura e os eixos (frente e esquerda)
function caixa(c: Carro) {
  const ux = Math.cos(c.psi), uy = Math.sin(c.psi)
  return { x: c.x, y: c.y, hl: c.def.comprimento / 2, hw: c.def.largura / 2, ux, uy, vx: -uy, vy: ux }
}
type Caixa = ReturnType<typeof caixa>

const cantosDe = (k: Caixa) => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => ({
  x: k.x + a * k.hl * k.ux + b * k.hw * k.vx, y: k.y + a * k.hl * k.uy + b * k.hw * k.vy,
}))

/** Meia extensão da caixa ao longo do eixo (ex, ey). */
const raioNoEixo = (k: Caixa, ex: number, ey: number) => k.hl * Math.abs(ex * k.ux + ey * k.uy) + k.hw * Math.abs(ex * k.vx + ey * k.vy)

const dentro = (k: Caixa, px: number, py: number, folga: number) => {
  const dx = px - k.x, dy = py - k.y
  return Math.abs(dx * k.ux + dy * k.uy) <= k.hl + folga && Math.abs(dx * k.vx + dy * k.vy) <= k.hw + folga
}

/**
 * Colisão entre dois carros, cada um a caixa do seu `CarroDef` (largura × comprimento).
 * Acha o eixo de menor sobreposição (eixos separadores), separa os dois na proporção
 * inversa da massa e troca um impulso no ponto de contato: normal com `quica` e de lado com
 * atrito de Coulomb (no máximo `atrito` × o normal). Devolve null se não se tocam.
 */
export function contato(a: Carro, b: Carro): Contato | null {
  // o alcance antes das caixas: no bolo os pares perto passam aqui a cada passo, e a maioria não encosta
  const alcance = Math.hypot(a.def.comprimento / 2, a.def.largura / 2) + Math.hypot(b.def.comprimento / 2, b.def.largura / 2)
  let dx = a.x - b.x, dy = a.y - b.y
  if (dx * dx + dy * dy > alcance * alcance) return null
  const A = caixa(a), B = caixa(b)
  let fundo = Infinity, nx = 0, ny = 0
  // os quatro eixos separadores, sem lista nem seta por passo
  for (let q = 0; q < 4; q++) {
    const k = q < 2 ? A : B, ex = q % 2 ? k.vx : k.ux, ey = q % 2 ? k.vy : k.uy
    const d = dx * ex + dy * ey, pen = raioNoEixo(A, ex, ey) + raioNoEixo(B, ex, ey) - Math.abs(d)
    if (pen <= 0) return null // há uma fresta: não se tocam
    if (pen < fundo - 1e-9) { fundo = pen; const s = d < 0 ? -1 : 1; nx = ex * s; ny = ey * s }
  }
  // ponto de contato: a média dos cantos de um que estão dentro do outro (de lado dá o meio
  // da parte emparelhada; de bico, o meio do bico); se nenhum estiver, o canto mais fundo
  const ca = cantosDe(A), cb = cantosDe(B)
  let cx = 0, cy = 0, n = 0
  for (const q of ca) if (dentro(B, q.x, q.y, 0.02)) { cx += q.x; cy += q.y; n++ }
  for (const q of cb) if (dentro(A, q.x, q.y, 0.02)) { cx += q.x; cy += q.y; n++ }
  if (n) { cx /= n; cy /= n } else {
    const q = ca.reduce((m, p) => (p.x * nx + p.y * ny < m.x * nx + m.y * ny ? p : m))
    cx = q.x; cy = q.y
  }
  // separa: o mais leve anda mais
  const ma = a.def.massa, mb = b.def.massa, pa = fundo * mb / (ma + mb), pb = fundo * ma / (ma + mb)
  a.x += nx * pa; a.y += ny * pa
  b.x -= nx * pb; b.y -= ny * pb
  // impulso no ponto de contato (n aponta de b para a)
  const va = velPonto(a, cx, cy), vb = velPonto(b, cx, cy)
  const rx = va.x - vb.x, ry = va.y - vb.y
  const tx = -ny, ty = nx
  const vn = rx * nx + ry * ny, vt = rx * tx + ry * ty
  if (vn < 0) {
    dx = cx - a.x; dy = cy - a.y
    const ex = cx - b.x, ey = cy - b.y
    const Ia = a.def.inercia, Ib = b.def.inercia
    const cnA = dx * ny - dy * nx, cnB = ex * ny - ey * nx
    const ctA = dx * ty - dy * tx, ctB = ex * ty - ey * tx
    const jn = -(1 + CONTATO.quica) * vn / (1 / ma + 1 / mb + cnA * cnA / Ia + cnB * cnB / Ib)
    const jt = Math.max(-CONTATO.atrito * jn, Math.min(CONTATO.atrito * jn, -vt / (1 / ma + 1 / mb + ctA * ctA / Ia + ctB * ctB / Ib)))
    const jx = jn * nx + jt * tx, jy = jn * ny + jt * ty
    empurrar(a, cx, cy, jx, jy)
    empurrar(b, cx, cy, -jx, -jy)
  }
  const aprox = Math.max(0, -vn)
  return { vn: aprox, tipo: tipoDoContato(aprox), x: cx, y: cy, nx, ny, raspa: Math.abs(vt), fundo }
}

/** Colisão entre dois carros. Devolve a velocidade de aproximação (m/s), 0 se não encostaram. */
export function colidir(a: Carro, b: Carro): number {
  return contato(a, b)?.vn ?? 0
}

/** Um contato entre os carros `a` e `b` (índices na lista dada a `colisoes`). */
export interface Toque extends Contato {
  a: number; b: number
  /** Primeiro passo de um contato (estavam longe há `CONTATO.solta` s ou mais): o evento. */
  novo: boolean
}

/**
 * Todos os pares de carros num passo. `longe` guarda, por par, há quanto tempo não se tocam
 * (comece com []): um contato que dura vários passos é um evento só, como no muro.
 */
export function colisoes(cs: readonly Carro[], longe: number[], dt: number): Toque[] {
  const toques: Toque[] = []
  for (let a = 0; a < cs.length; a++) contraTodos(cs, a, longe, dt, toques)
  return toques
}

/** Só os contatos do primeiro de `cs` com os outros (na sala de trânsito, quem bate nos outros é o dono). */
export function colisoesDoPrimeiro(cs: readonly Carro[], longe: number[], dt: number): Toque[] {
  const toques: Toque[] = []
  contraTodos(cs, 0, longe, dt, toques)
  return toques
}

/** O contato do carro `a` com cada um dos que vêm depois dele na lista. */
function contraTodos(cs: readonly Carro[], a: number, longe: number[], dt: number, toques: Toque[]) {
  for (let b = a + 1; b < cs.length; b++) {
    const k = a * cs.length + b, c = longeDemais(cs[a], cs[b]) ? null : contato(cs[a], cs[b])
    if (c) { const t = c as Toque; t.a = a; t.b = b; t.novo = (longe[k] ?? Infinity) >= CONTATO.solta; toques.push(t); longe[k] = 0 }
    else longe[k] = (longe[k] ?? Infinity) + dt
  }
}

/** Descarte barato, sem seno nem cosseno: longe demais até para os para-choques se tocarem (o trânsito tem centenas de pares por passo). */
function longeDemais(a: Carro, b: Carro) {
  const r = (a.def.comprimento + a.def.largura + b.def.comprimento + b.def.largura) / 2
  return Math.abs(a.x - b.x) > r || Math.abs(a.y - b.y) > r
}
