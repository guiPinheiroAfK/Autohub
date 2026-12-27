// AutoDash V4 — a primeira aula, logo depois da abertura. Dono, 27/12, a ideia: "dá um zoom e cai
// numa transição para você dirigindo o carro [...] ensinando como vira, onde freia e onde acelera
// [...] e aí ele já continua uma corrida a partir da penúltima volta e depois que finalizar vai pro
// lobby". E, testada a primeira versão (lições paradas numa avenida e "errou? recomece"): "tem que
// ser mais fluido, menos 'errou? recomece.' e coisas mais simples: no começo o carro vai sozinho, só
// curva básica, e não PARA e começa a corrida, ele só continua como se já fosse a corrida".
//
// Então a aula É a 1ª volta da corrida de Shibuya: o filme acaba com os quatro lançados no fim da
// Avenida Expressa, o mergulho cai no TAIFU e o jogo segue dali, no mesmo lugar, na mesma
// velocidade, com o KITSUNE, o RAIJIN e o ONI em volta (jogo-aula.ts). Na 1ª volta o carro anda
// sozinho (gás, freio e volante do piloto da linha) e as dicas aparecem na hora certa da pista:
// guiar, frear antes da curva, acelerar na saída, as marchas (uma dica só) e o freio de mão na curva
// fechada (se quiser). Quem faz ganha um "Isso!"; quem não faz não perde nada: o carro faz por ele e
// a dica seguinte vem quando a pista pedir. A ajuda vai saindo aos poucos e, perto da linha, "agora
// é com você". Cruzou: 2ª volta de 3, valendo, sem parar. O Tab pula a aula (a ajuda sai na hora).
// Este arquivo é só a conta (sem tela): o jogo mistura os comandos e desenha (hud-aula.ts).
import type { Comando } from "./carro"
import type { AcaoControle } from "./controles"

/** A aula (a 1ª volta, com ajuda e dicas) e a corrida (o resto, sem ajuda). */
export type Parte = "aula" | "corrida"
export const PARTES: readonly Parte[] = ["aula", "corrida"]

export type IdDica = "guiar" | "frear" | "acelerar" | "marchas" | "mao" | "solta"

export interface Dica {
  id: IdDica
  titulo: string
  linha: string
  /** Os comandos que ela mostra (as teclas do aparelho de agora; no toque, os botões piscam). */
  acoes: readonly AcaoControle[]
  /** O elogio de quem fez (null: a dica só informa). */
  boa: string | null
}

/** As dicas, na ordem em que a pista as pede. Nenhuma espera: passada a hora, vem a próxima. */
export const DICAS: readonly Dica[] = [
  { id: "guiar", titulo: "O carro vai sozinho", linha: "Guie você também: um pouco para cada lado. O carro ajuda.", acoes: ["esq", "dir"], boa: "Isso! Você guia, o carro ajuda" },
  { id: "frear", titulo: "Freie antes da curva", linha: "Onde a linha fica vermelha: freie com o carro reto.", acoes: ["freio"], boa: "Boa freada!" },
  { id: "acelerar", titulo: "Acelere na saída", linha: "Passou do meio da curva: volante abrindo, pé no fundo.", acoes: ["gas"], boa: "Isso, pé embaixo!" },
  { id: "marchas", titulo: "O câmbio é automático", linha: "Quer trocar você? Estas sobem e descem a marcha (Z volta ao automático).", acoes: ["sobe", "reduz"], boa: null },
  { id: "mao", titulo: "Curva fechada: freio de mão", linha: "Se quiser, um toque rápido no meio da curva faz a traseira girar.", acoes: ["mao"], boa: "Isso! Traseira girando" },
  { id: "solta", titulo: "Agora é com você", linha: "A ajuda sai aos poucos. Na linha, a corrida vale: 2ª volta de 3.", acoes: ["gas", "freio", "esq", "dir"], boa: null },
]
export const indiceDaDica = (id: IdDica) => DICAS.findIndex((d) => d.id === id)

export const AULA = {
  /** Voltas da corrida; a aula é a 1ª (a volta de chegada do filme até a linha conta junto). */
  voltas: 3,
  /** s antes da primeira dica (a tela acabou de sair do mergulho). */
  primeira: 0.8,
  /** s que uma dica de informação fica e o máximo que a de ação espera (depois, segue sem ela). */
  mostra: 5, espera: 6,
  /** s do elogio na tela. */
  elogio: 1.4,
  /** O que conta como "fez": volante (fração), pedal e por quantos s. */
  volante: 0.2, pedal: 0.3, segura: 0.3,
  /** A freada da pista: m/s² que a conta usa, m que ela olha adiante e s de aviso antes do ponto. */
  desacelera: 8, olha: 320, aviso: 1.6,
  /** km/h: a curva fechada (a do freio de mão) é a que pede menos que isto. */
  fechada: 75,
  /** m antes da linha em que a ajuda começa a sair (se o freio de mão já passou). */
  soltaAntes: 550,
  /** A ajuda do volante e dos pedais depois de cada dica (1: o carro faz tudo; 0: o jogador). */
  ajuda: { guiando: 0.35, freou: 0.6, acelerou: 0.35 },
  /** Por s: quanto a ajuda anda até o alvo e quanto ela volta quando o jogador larga o comando. */
  sai: 0.15, solta: 0.3, volta: 1.5,
  /** s sem mexer no comando para o carro voltar a fazer por ele (só na aula: na corrida, não). */
  parado: 0.8,
  /** m da beira da pista em que o volante volta para o carro (quem vai sair da pista é ajudado). */
  beira: 2,
}

/** O que a pista pede adiante (jogo-aula.ts mede a cada passo): onde frear e para quanto. */
export interface Adiante {
  /** m até o ponto em que a freada tem de começar (≤ 0: já; Infinity: nada adiante). */
  freada: number
  /** km/h que a curva da freada pede. */
  alvoKmh: number
}

export interface Aula {
  parte: Parte
  /** A dica de agora (DICAS.length: acabaram). */
  dica: number
  /** "espera": a pista ainda não pediu; "mostra": na tela; "boa": o elogio. */
  fase: "espera" | "mostra" | "boa"
  desde: number
  /** s fazendo o que a dica pede (volante, pedal). */
  fazendo: number
  /** A dica de freada (ou do freio de mão) viu a freada começar: quando ela acaba, a dica acaba. */
  naFreada: boolean
  /** s seguidos sem o piloto da linha frear (a freada dele pulsa no ABS: só acaba de verdade depois de um tempo). */
  livre: number
  /** Elogios ganhos (o HUD mostra; ninguém perde nada). */
  feitas: number
  /** A ajuda de agora: o alvo de cada uma e a que vale (volta a 1 quando o jogador larga o comando). */
  alvo: { volante: number; pedais: number }
  base: { volante: number; pedais: number }
  ajuda: { volante: number; pedais: number }
  /** s desde o último toque no volante e nos pedais. */
  semVolante: number
  semPedal: number
  /** A ajuda está saindo de vez ("agora é com você"). */
  soltando: boolean
}

export function novaAula(parte: Parte, t = 0): Aula {
  const corrida = parte === "corrida"
  const um = corrida ? 0 : 1
  return {
    parte, dica: corrida ? DICAS.length : 0, fase: "espera", desde: t, fazendo: 0, naFreada: false, livre: 0, feitas: 0,
    alvo: { volante: um, pedais: um }, base: { volante: um, pedais: um }, ajuda: { volante: um, pedais: um },
    semVolante: 0, semPedal: 0, soltando: corrida,
  }
}

/** A dica na tela agora (null esperando a pista, ou fora da aula). */
export const dicaAtual = (a: Aula): Dica | null => (a.parte === "aula" && a.fase !== "espera" ? DICAS[a.dica] ?? null : null)

/** Entrada de um passo: o comando do jogador (antes da ajuda), a pista adiante e a volta. */
export interface PassoDaAula {
  t: number
  dt: number
  kmh: number
  /** m de corrida do jogador desde a largada (disputa.ts distanciaCorrida) e o comprimento da volta. */
  m: number
  L: number
  /** m até a beira da pista (o menor dos dois lados). */
  beira: number
  /** O piloto da linha está freando agora (a freada da dica começou). */
  carroFreia: boolean
}

/**
 * Um passo da aula: as dicas pela pista e a ajuda indo ao alvo. Devolve "boa" no elogio, "corrida"
 * quando a 1ª volta acabou (a ajuda já saiu) e null no resto. Não cria nada.
 */
export function passoAula(a: Aula, e: PassoDaAula, j: Comando, ad: Adiante): "boa" | "corrida" | null {
  if (a.parte === "corrida") return null
  // o jogador mexendo (para a ajuda voltar quando ele larga). O volante é o pedido dele (-1..1);
  // o `angulo` da direção assistida vem até sem mão nenhuma, não conta
  a.semVolante = Math.abs(j.volante) > 0.05 ? 0 : a.semVolante + e.dt
  a.semPedal = j.gas > 0.05 || j.freio > 0.05 ? 0 : a.semPedal + e.dt
  let ev: "boa" | "corrida" | null = null
  if (a.dica < DICAS.length) ev = passoDaDica(a, e, j, ad)
  // a ajuda: o alvo de cada uma anda devagar; quem larga o comando (ou vai sair da pista) tem o
  // carro de volta até a linha, até depois do "agora é com você": ninguém fica parado na aula
  const rumo = a.soltando ? AULA.solta : AULA.sai
  a.base.volante = ir(a.base.volante, a.alvo.volante, rumo * e.dt)
  a.base.pedais = ir(a.base.pedais, a.alvo.pedais, rumo * e.dt)
  const ajudaV = a.semVolante > AULA.parado || e.beira < AULA.beira ? 1 : a.base.volante
  const ajudaP = a.semPedal > AULA.parado ? 1 : a.base.pedais
  a.ajuda.volante = ir(a.ajuda.volante, ajudaV, (ajudaV > a.ajuda.volante ? AULA.volta : 1) * e.dt)
  a.ajuda.pedais = ir(a.ajuda.pedais, ajudaP, (ajudaP > a.ajuda.pedais ? AULA.volta : 1) * e.dt)
  // a linha: acabou a aula (com a ajuda saindo, se ainda não tinha saído)
  if (e.m >= e.L) { acabarAula(a, e.t); return "corrida" }
  return ev
}

/** A dica de agora: quando a pista a pede, o que conta como feito e quando ela acaba sem ninguém fazer. */
function passoDaDica(a: Aula, e: PassoDaAula, j: Comando, ad: Adiante): "boa" | null {
  const d = DICAS[a.dica], desde = e.t - a.desde, v = e.kmh / 3.6
  if (a.fase === "boa") { if (desde >= AULA.elogio) proxima(a, e.t); return null }
  if (a.fase === "espera") {
    if (pede(a, d.id, e, ad, v)) {
      a.fase = "mostra"; a.desde = e.t; a.fazendo = 0; a.naFreada = false; a.livre = 0
      if (d.id === "solta") soltar(a)
    }
    return null
  }
  // na tela: fez?
  const fez = d.id === "guiar" ? Math.abs(j.volante) > AULA.volante
    : d.id === "frear" ? j.freio > AULA.pedal
      : d.id === "acelerar" ? j.gas > AULA.pedal
        : d.id === "mao" ? j.mao
          : false
  a.fazendo = fez ? a.fazendo + e.dt : Math.max(0, a.fazendo - e.dt / 2)
  if (d.boa && (a.fazendo >= AULA.segura || (d.id === "mao" && fez))) {
    a.fase = "boa"; a.desde = e.t; a.feitas++
    depoisDe(a, d.id)
    return "boa"
  }
  // acabou a hora dela (sem ninguém fazer, o carro fez)
  if (d.id === "frear" || d.id === "mao") {
    if (e.carroFreia) { a.naFreada = true; a.livre = 0 } else a.livre += e.dt
    // a freada passou (o carro chegou na curva; o freio de mão fica até o meio dela), ou nunca veio
    if ((a.naFreada && a.livre > (d.id === "mao" ? 1.5 : 0.6)) || desde > AULA.espera * 1.5) { depoisDe(a, d.id); proxima(a, e.t) }
  } else if (desde > (d.boa ? AULA.espera : AULA.mostra)) { depoisDe(a, d.id); proxima(a, e.t) }
  return null
}

/** A pista pede a dica agora? */
function pede(a: Aula, id: IdDica, e: PassoDaAula, ad: Adiante, v: number): boolean {
  const perto = ad.freada < Math.max(25, v * AULA.aviso)
  switch (id) {
    case "guiar": return e.t - a.desde >= AULA.primeira
    case "frear": return perto && ad.alvoKmh < e.kmh - 15
    // acelerar: logo depois da freada (proxima já marca a hora)
    case "acelerar": return ad.freada > v * AULA.aviso || e.t - a.desde > 2
    // as marchas numa reta (nada para frear nos próximos segundos)
    case "marchas": return ad.freada > v * 3.5 || e.t - a.desde > 8
    case "mao":
      // sem curva fechada antes do fim da volta: a dica não vem
      if (e.m >= e.L - AULA.soltaAntes && !perto) { proxima(a, e.t); return false }
      return perto && ad.alvoKmh <= AULA.fechada
    case "solta": return e.m >= e.L - AULA.soltaAntes
  }
}

/** O que muda na ajuda depois de cada dica (feita ou não). */
function depoisDe(a: Aula, id: IdDica) {
  if (id === "guiar") a.alvo.volante = AULA.ajuda.guiando
  else if (id === "frear") a.alvo.pedais = AULA.ajuda.freou
  else if (id === "acelerar") a.alvo.pedais = AULA.ajuda.acelerou
}

function proxima(a: Aula, t: number) {
  a.dica++; a.fase = "espera"; a.desde = t; a.fazendo = 0; a.naFreada = false; a.livre = 0
}

/** A dica "agora é com você" na tela: a ajuda sai de vez (devagar). */
export function soltar(a: Aula) {
  a.soltando = true; a.alvo.volante = 0; a.alvo.pedais = 0
}

/** A 1ª volta acabou (ou o Tab pulou a aula): sem ajuda, a corrida. */
export function acabarAula(a: Aula, t: number) {
  a.parte = "corrida"; a.dica = DICAS.length; a.fase = "espera"; a.desde = t
  a.soltando = true
  a.alvo.volante = a.alvo.pedais = a.base.volante = a.base.pedais = a.ajuda.volante = a.ajuda.pedais = 0
}

/**
 * O comando que vai para o carro: o do jogador misturado com o do piloto da linha (`auto`), pela
 * ajuda de agora. Na aula a freada é sempre do carro também (o jogador só soma: errar a freada não
 * existe); saindo a ajuda, a freada sai junto. Mexe em `j` (não cria nada). `esterco`: o ângulo
 * máximo das rodas agora (rad), para misturar com quem pede o ângulo direto (controle.ts).
 */
export function misturar(a: Aula, j: Comando, auto: Comando, esterco: number): Comando {
  if (a.parte === "corrida") return j
  const av = a.ajuda.volante, ap = a.ajuda.pedais
  if (av > 0) {
    if (j.angulo !== undefined) j.angulo += (auto.volante * esterco - j.angulo) * av
    else j.volante += (auto.volante - j.volante) * av
  }
  const freio = auto.freio * (a.soltando ? ap : 1)
  j.freio = Math.max(j.freio, freio)
  j.gas = freio > 0.05 ? j.gas * (1 - (a.soltando ? ap : 1)) : j.gas + (auto.gas - j.gas) * ap
  return j
}

/** Chega `v` em `alvo` andando no máximo `passo`. */
const ir = (v: number, alvo: number, passo: number) => (v < alvo ? Math.min(alvo, v + passo) : Math.max(alvo, v - passo))

/**
 * Onde a freada começa: olhando `AULA.olha` m adiante no perfil (m/s por ponto da pista, a cada
 * `passo` m), o primeiro ponto em que quem vem a `v` m/s tem de começar a frear (com
 * `AULA.desacelera`). Escreve em `ad` (não cria nada).
 */
export function medirAdiante(ad: Adiante, perfil: Float64Array, i: number, v: number, passo: number): Adiante {
  const n = perfil.length, k = Math.round(AULA.olha / passo)
  let melhor = Infinity, alvo = v
  for (let q = 1; q <= k; q++) {
    const vq = perfil[(i + q) % n]
    if (vq >= v - 0.5) continue
    const d = q * passo - (v * v - vq * vq) / (2 * AULA.desacelera)
    if (d < melhor) { melhor = d; alvo = vq }
  }
  ad.freada = melhor; ad.alvoKmh = alvo * 3.6
  return ad
}

// ---------- o progresso, para o lobby e a próxima visita ----------

export const CHAVE_AULA = "autodash_v4_aula_abertura"
type Armazem = Pick<Storage, "getItem" | "setItem">
const armazem = (): Armazem | null => { try { return globalThis.localStorage ?? null } catch { return null } }
export type ProgressoAula = Parte | "feita" | null
export function lerAula(a: Armazem | null = armazem()): ProgressoAula {
  try {
    const v = a?.getItem(CHAVE_AULA)
    if (v === "feita" || v === "aula" || v === "corrida") return v
    // a primeira versão (as lições paradas) guardava a parte: quem parou nelas volta para a aula
    return v === "reta" || v === "curvas" ? "aula" : null
  } catch { return null }
}
export function gravarAula(v: Parte | "feita", a: Armazem | null = armazem()) { try { a?.setItem(CHAVE_AULA, v) } catch { /* cheio ou bloqueado */ } }
/** A aula já foi até o fim (ou o jogador saiu dela pelo lobby): não abre sozinha de novo. */
export const aulaFeita = (a: Armazem | null = armazem()) => lerAula(a) === "feita"
