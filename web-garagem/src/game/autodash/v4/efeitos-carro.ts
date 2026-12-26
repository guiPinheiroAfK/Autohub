// AutoDash V4 — quando os efeitos novos de som e desenho disparam (pedido do dono, 18/12: DRS,
// estouro na redução, faísca do assoalho, pedrinha da brita, marca de pneu e calor do escape).
// Só as contas, sem Three nem Web Audio: render3d.ts e som.ts leem daqui. Nada disto mexe
// na física (o carro anda igual com ou sem eles), menos a asa do DRS, que o jogo põe em
// `Carro.drs` (drs.ts).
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
/**
 * A asa móvel de um carro: `liberado` diz se a regra (drs.ts) deixou abrir nesta zona, medido
 * ao cruzar a linha de detecção; `aberta` é a aba deitada agora.
 */
export interface EstadoDRS { aberta: boolean; iAntes: number; liberado: boolean }
export const novoDRS = (): EstadoDRS => ({ aberta: false, iAntes: -1, liberado: false })

/** Se `i` está no arco que vai de `a` a `b` (inclusive), andando para a frente numa volta de `n`. */
const noArco = (i: number, a: number, b: number, n: number) => ((i - a + n) % n) <= ((b - a + n) % n)

/** O carro cruza a linha de detecção neste passo (de `e.iAntes` para `i`, andando para a frente)? */
export function cruzaALinha(e: EstadoDRS, i: number, n: number, zona: { linha: number } | null): boolean {
  const antes = e.iAntes
  if (!zona || antes < 0) return false
  const anda = (i - antes + n) % n
  if (anda === 0 || anda > EFEITOS.drs.salto) return false
  const ate = (zona.linha - antes + n) % n
  return ate > 0 && ate <= anda
}

/**
 * Um passo da asa móvel (dono, 24/12: agora com física, drs.ts). Na linha de detecção a regra
 * diz se libera (`liberarNaLinha`, só lido no passo em que cruza); liberada, a asa abre quando o
 * piloto pede (`pedir`: o botão do jogador, ou o rival sozinho) dentro da zona e sem frear; fecha
 * no freio, no fim da reta ou quando a prova neutraliza (`pode` falso). Devolve o clack a tocar.
 */
export function passoDRS(e: EstadoDRS, i: number, n: number, zona: { linha: number; fim: number } | null, freio: number, pedir = true, liberarNaLinha = true, pode = true): "abre" | "fecha" | null {
  const cruzou = cruzaALinha(e, i, n, zona)
  const antes = e.iAntes
  e.iAntes = i
  if (!zona || antes < 0) return null
  const anda = (i - antes + n) % n
  if (anda > EFEITOS.drs.salto) { e.liberado = false; e.aberta = false; return null } // salto ou ré: fecha calado
  if (cruzou) e.liberado = liberarNaLinha && pode
  const naZona = noArco(i, zona.linha, zona.fim, n)
  if (!naZona || !pode) e.liberado = false
  if (e.aberta) {
    // fechou no freio: só reabre na próxima zona (cruzando a linha de novo)
    if (freio > EFEITOS.drs.freio || !naZona || !pode) { e.aberta = false; e.liberado = false; return "fecha" }
    return null
  }
  if (e.liberado && pedir && naZona && freio <= EFEITOS.drs.freio) { e.aberta = true; return "abre" }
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

/**
 * A chama do nitro (frente 4 → 5, estudo 19): com `nitroAceso` o escape solta uma chama azul
 * contínua (o óxido nitroso queima mais quente e mais limpo: a chama fica azulada, não laranja
 * de mistura rica). `forca` de 0 a 1 é o tamanho; null sem nitro (a chama laranja de sempre).
 * Rival não tem nitro.
 */
export const CHAMA_NITRO = { cor: 0x4aa8ff, forca: 0.85, treme: 0.15 }
export function chamaDoNitro(c: Pick<Carro, "nitroAceso">, tempo: number): number | null {
  if (!c.nitroAceso) return null
  return CHAMA_NITRO.forca * (1 - CHAMA_NITRO.treme + CHAMA_NITRO.treme * Math.sin(tempo * 63))
}
