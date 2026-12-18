// AutoDash V4 — quando os efeitos novos de som e desenho disparam (pedido do dono, 18/12: DRS,
// estouro na redução, faísca do assoalho, pedrinha da brita, marca de pneu e calor do escape).
// Só as contas, sem Three nem Web Audio: render3d.ts e som.ts leem daqui. Nada disto mexe
// na física: o carro anda igual com ou sem eles.
import { type Carro, escorrega, velocidade } from "./carro"

export const EFEITOS = {
  drs: {
    /** Freio (0..1) que fecha a asa, como no carro de verdade: o piloto pisa e ela cai. */
    freio: 0.2,
    /** Mais que isto de amostras num passo é salto (rebobinar, reset, box): fecha sem clack. */
    salto: 50,
  },
  estouro: {
    /** Só estoura com o giro acima desta fração do corte depois da redução, e andando. */
    giro: 0.55, vMin: 8,
    /** Pipocos de cada redução: de `min` (giro baixo) a `max` (perto do corte). */
    min: 2, max: 5,
  },
  assoalho: {
    /** Compressão (g a mais pelo vale da pista) a partir da qual a prancha encosta no chão. */
    gMin: 0.3, gCheio: 0.9,
    /** Abaixo disto o carro não abaixa o bastante (m/s, ~90 km/h). */
    vMin: 25,
    /** Zebra em alta: um fio de faísca (a prancha bate nos blocos). */
    zebra: 0.25, vZebra: 35,
    /** Pisou na salsicha: jorro. */
    salsicha: 0.8,
    /** Faíscas por segundo com tudo cheio. */
    porS: 220,
  },
  brita: {
    /** Fração das rodas na brita e velocidade mínima para jogar pedra. */
    min: 0.4, vMin: 4, vCheio: 25,
    porS: 90,
  },
  calor: {
    /** 1/s: quanto esquenta no giro alto com o pé embaixo e quanto esfria (mais rápido andando). */
    esquenta: 0.35, esfria: 0.05, esfriaPorMs: 0.012,
    /** Fração do corte a partir da qual o escape esquenta. */
    giro: 0.45,
    /** O vapor só aparece devagar (o vento leva embora antes de se ver). */
    vSome: 18,
    porS: 20,
  },
  zebra: {
    /** m entre blocos (dois baques por bloco de 3 m) e o teto da batida (Hz). */
    bloco: 1.5, hzMin: 6, hzMax: 70,
    /** Abaixo disto (m/s) a zebra quase não soa. */
    vCheio: 12,
  },
} as const

// ---------- DRS
export interface EstadoDRS { aberta: boolean; iAntes: number }
export const novoDRS = (): EstadoDRS => ({ aberta: false, iAntes: -1 })

/** Se `i` está no arco que vai de `a` a `b` (inclusive), andando para a frente numa volta de `n`. */
const noArco = (i: number, a: number, b: number, n: number) => ((i - a + n) % n) <= ((b - a + n) % n)

/**
 * Um passo da asa móvel (só som e HUD: a física não tem DRS). Abre ao cruzar a linha de
 * ativação para a frente; fecha no freio ou no fim da reta. `linha`/`fim` em amostras da pista
 * (drs3d.ts linhaDoDRS e retaDoDRS); null: a pista não tem zona. Devolve o clack a tocar.
 */
export function passoDRS(e: EstadoDRS, i: number, n: number, zona: { linha: number; fim: number } | null, freio: number): "abre" | "fecha" | null {
  const antes = e.iAntes
  e.iAntes = i
  if (!zona || antes < 0) return null
  const anda = (i - antes + n) % n
  if (anda > EFEITOS.drs.salto) { e.aberta = false; return null } // salto ou ré: fecha calado
  if (e.aberta) {
    if (freio > EFEITOS.drs.freio || !noArco(i, zona.linha, zona.fim, n)) { e.aberta = false; return "fecha" }
    return null
  }
  // cruzou a linha neste passo (antes dela, agora nela ou depois), sem frear
  if (anda > 0 && ((zona.linha - antes + n) % n) > 0 && ((zona.linha - antes + n) % n) <= anda && freio <= EFEITOS.drs.freio) {
    e.aberta = true
    return "abre"
  }
  return null
}

// ---------- estouro na redução
/**
 * Quantos pipocos o escape dá nesta troca: só na redução (marcha menor, sem ser a ré nem o
 * ponto morto), andando e com o giro alto depois dela (o "blip" do câmbio). 0: nenhum.
 */
export function estouroNaReducao(marchaAntes: number, marcha: number, rpm: number, rpmCorte: number, v: number): number {
  const E = EFEITOS.estouro
  if (!(marcha > 0 && marcha < marchaAntes) || v < E.vMin || rpmCorte <= 0) return 0
  const u = rpm / rpmCorte
  if (u < E.giro) return 0
  return Math.round(E.min + (E.max - E.min) * Math.min(1, (u - E.giro) / (1 - E.giro)))
}

// ---------- faísca do assoalho
/** Compressão (g a mais) de passar a `v` m/s num vale de curva vertical `kv` (1/m, > 0 no vale). */
export const compressao = (v: number, kv: number) => Math.max(0, (v * v * kv) / 9.81)

/**
 * Força (0..1) da faísca da prancha raspando no chão: compressão no fundo do vale em alta,
 * zebra em alta velocidade e o pulo na salsicha.
 */
export function faiscaDoAssoalho(v: number, kv: number, zebra: number, salsicha: boolean): number {
  const A = EFEITOS.assoalho
  if (v < A.vMin) return 0
  const g = compressao(v, kv)
  let f = g > A.gMin ? Math.min(1, (g - A.gMin) / (A.gCheio - A.gMin)) : 0
  if (zebra > 0.5 && v > A.vZebra) f = Math.max(f, A.zebra)
  if (salsicha) f = Math.max(f, A.salsicha)
  return f
}

// ---------- pedrinhas da brita
/** Força (0..1) das pedras que as rodas jogam na brita. */
export function pedrasDaBrita(brita: number, v: number): number {
  const B = EFEITOS.brita
  if (brita < B.min || v < B.vMin) return 0
  return Math.min(1, (v - B.vMin) / (B.vCheio - B.vMin)) * Math.min(1, brita)
}

// ---------- marcas de pneu
/**
 * Que eixo risca o asfalto: a frente quando trava no freio; a traseira quando patina, trava no
 * freio de mão, escorrega de lado ou passa do limite.
 */
export function marcasDoPneu(c: Carro): { frente: boolean; tras: boolean } {
  if (velocidade(c) < 3) return { frente: false, tras: false }
  return {
    frente: c.travouF,
    tras: c.patinouR || !!c.travouR || c.usoR > 0.97 || Math.abs(escorrega(c)) > 0.1,
  }
}

// ---------- calor do escape
/**
 * Um passo do calor do escape (0..1): esquenta com giro alto e pé embaixo, esfria pelo ar
 * (mais rápido andando). Devolve o calor novo.
 */
export function aquecerEscape(calor: number, rpm: number, rpmCorte: number, gas: number, v: number, dt: number): number {
  const C = EFEITOS.calor
  const u = rpmCorte > 0 ? rpm / rpmCorte : 0
  const entra = u > C.giro ? C.esquenta * gas * (u - C.giro) / (1 - C.giro) : 0
  const sai = (C.esfria + C.esfriaPorMs * v) * calor
  return Math.min(1, Math.max(0, calor + (entra * (1 - calor) - sai) * dt))
}

/** Vapor (partículas por segundo) do escape quente: parado ou devagar; o vento leva o resto. */
export function vaporDoEscape(calor: number, v: number): number {
  const C = EFEITOS.calor
  if (calor < 0.05 || v > C.vSome) return 0
  return C.porS * calor * (1 - v / C.vSome)
}

// ---------- zebra
/**
 * A batida da zebra: a frequência dos blocos passando (Hz) e o volume (0..1). Mais marcada:
 * o volume não cresce devagar com a velocidade, já bate forte a partir de ~40 km/h.
 */
export function somDaZebra(v: number, zebra: number): { hz: number; ganho: number } {
  const Z = EFEITOS.zebra
  return {
    hz: Math.max(Z.hzMin, Math.min(Z.hzMax, v / Z.bloco)),
    ganho: zebra <= 0 ? 0 : Math.min(1, zebra) * Math.min(1, v / Z.vCheio),
  }
}
