// AutoDash V4 — volante de verdade (dono, 16/12: "criar controles para G29 / MOZA R3, só que
// sem o force feedback… adaptar TC, ABS, direção assistida e acertos para ornar com um volante
// real, e mexer na animação do volante, porque tem que fazer sentido").
//
// O navegador vê o volante como um controle sem o mapeamento "standard": o volante, o acelerador,
// o freio e a embreagem são eixos, e qual eixo é qual muda de marca para marca (e de driver para
// driver). Por isso a calibração (Controles e som): o jogador vira o volante e pisa cada pedal, e
// o jogo acha o eixo, o sentido e o curso de cada um. Sem calibrar, só o eixo 0 vira (é o volante
// em todo modelo que vimos) e os pedais não valem: um pedal lido no sentido errado ficaria pisado.
//
// Com o volante, a direção é 1:1 como num carro: girar o volante de verdade X graus gira o do
// carro X graus, e as rodas viram X dividido pela relação de direção do carro. A direção
// assistida (K) não mexe nas rodas: ela endireita o carro sozinha, e aí o volante da tela não
// seria mais o da mão. Controle de tração e ABS são do carro e ficam como estão. Sem force
// feedback o volante de verdade não trava no batente do carro: passando dele, as rodas ficam no
// batente.

import type { CarroDef } from "./carro"
import { type Classe, GARAGEM } from "./carros"

/** Um pedal: o eixo e a leitura dele solto e no fundo (cada marca tem o seu sentido). */
export interface Pedal { eixo: number; solto: number; fundo: number }

export interface MapaVolante {
  /** O `Gamepad.id` do volante calibrado: com ele ligado, o mapa vale. */
  id: string
  /** Eixo do volante; `inverte` quando virar para a esquerda sobe o eixo. */
  eixo: number
  inverte: boolean
  gas: Pedal | null
  freio: Pedal | null
  embreagem: Pedal | null
  /** Giro do volante de verdade, de batente a batente (o do G HUB ou do Pit House). */
  graus: number
}

/** O G29 sai de fábrica com 900°; o R3 vem com o que o Pit House mandar (900° é o comum). */
export const GRAUS_PADRAO = 900
export const GRAUS_MIN = 180, GRAUS_MAX = 2520

/**
 * Giro do volante do carro, de batente a batente (graus): carro de rua ~2,5 voltas, GT de
 * corrida ~1,5, protótipo ~1 volta. Com o batente das rodas (`esterco`), dá a relação de direção:
 * o carro de rua (34°) fica em 13:1, o GT (31,5°) em 8,6:1 e o protótipo (28,6°) em 6,3:1.
 */
export const GIRO_DO_CARRO: Record<Classe, number> = { rua: 900, gt: 540, prototipo: 360 }

const RAD = Math.PI / 180

/** Giro do volante do carro (rad, de batente a batente); os acertos de asa usam o do carro. */
export function giroDoCarro(def: CarroDef): number {
  const m = GARAGEM.find((g) => g.def.id === def.id || g.acertos.some((a) => a.def.id === def.id))
  return GIRO_DO_CARRO[m?.classe ?? "gt"] * RAD
}

/** Relação de direção: graus de volante por grau de roda. */
export const relacaoDeDirecao = (def: CarroDef) => giroDoCarro(def) / 2 / def.esterco

/** Nomes que o navegador dá aos volantes (Logitech, MOZA, Fanatec, Thrustmaster, Simagic…). */
const NOME_DE_VOLANTE = /wheel|volante|driving force|g2[79]\b|g9[23]\d?\b|g920|g923|moza|gudsen|fanatec|thrustmaster|t150|t248|t300|tmx|simagic|simucube|vendor: 046d product: c2[4-6]|346e/i
export const ehVolante = (id: string) => NOME_DE_VOLANTE.test(id)

/** Pedal de 0 a 1, com folga de 3% no começo e de 2% no fim (o pedal solto às vezes não volta a zero). */
export function lerPedal(v: number | undefined, p: Pedal | null): number {
  if (!p || v === undefined || p.fundo === p.solto) return 0
  const f = (v - p.solto) / (p.fundo - p.solto)
  return Math.max(0, Math.min(1, (f - 0.03) / 0.95))
}

/** O volante de verdade: ângulo (rad, > 0 à esquerda) e os pedais de 0 a 1. */
export interface Leitura { giro: number; gas: number; freio: number; embreagem: number }

/** Lê os eixos com o mapa (sem zona morta nem curva: a mão é a medida). */
export function lerVolante(eixos: readonly number[], m: MapaVolante): Leitura {
  const x = Math.max(-1, Math.min(1, eixos[m.eixo] ?? 0))
  return {
    giro: (m.inverte ? x : -x) * (m.graus / 2) * RAD,
    gas: lerPedal(eixos[m.gas?.eixo ?? -1], m.gas),
    freio: lerPedal(eixos[m.freio?.eixo ?? -1], m.freio),
    embreagem: lerPedal(eixos[m.embreagem?.eixo ?? -1], m.embreagem),
  }
}

/**
 * Do volante de verdade para o carro: o ângulo do volante do carro (rad, preso ao batente dele) e
 * o das rodas. Com o volante de verdade girando menos que o do carro (o R3 em 540° num carro de
 * rua de 900°), o giro é esticado para chegar ao batente; com ele girando mais, é 1:1 e para no
 * batente.
 */
export function noCarro(giro: number, grausReais: number, def: CarroDef): { volante: number; roda: number } {
  const meio = giroDoCarro(def) / 2, real = (grausReais * RAD) / 2
  const v = Math.max(-meio, Math.min(meio, giro * Math.max(1, meio / real)))
  return { volante: v, roda: (v / meio) * def.esterco }
}

/** Mapa sem calibrar: só o eixo 0, que é o volante em todo modelo que vimos; pedais desligados. */
export const mapaSemCalibrar = (id: string): MapaVolante => ({ id, eixo: 0, inverte: false, gas: null, freio: null, embreagem: null, graus: GRAUS_PADRAO })

/** O mapa salvo, conferido (o que não vale cai no sem calibrar). */
export function lerMapaVolante(txt: string | null): MapaVolante | null {
  try {
    const s = JSON.parse(txt ?? "null") as Partial<MapaVolante> | null
    if (!s || typeof s.id !== "string" || !Number.isInteger(s.eixo)) return null
    const pedal = (p: unknown): Pedal | null => {
      const q = p as Pedal | null
      return q && Number.isInteger(q.eixo) && Number.isFinite(q.solto) && Number.isFinite(q.fundo) && q.solto !== q.fundo ? { eixo: q.eixo, solto: q.solto, fundo: q.fundo } : null
    }
    const graus = Number.isFinite(s.graus) ? Math.max(GRAUS_MIN, Math.min(GRAUS_MAX, Math.round(s.graus!))) : GRAUS_PADRAO
    return { id: s.id, eixo: s.eixo!, inverte: !!s.inverte, gas: pedal(s.gas), freio: pedal(s.freio), embreagem: pedal(s.embreagem), graus }
  } catch { return null }
}

// ---- calibração: o jogador mexe numa coisa por vez e o eixo que mais andou é o dela

export type PassoCalibra = "centro" | "volante" | "gas" | "freio" | "embreagem" | "pronto"
export const ORDEM_CALIBRA: readonly PassoCalibra[] = ["centro", "volante", "gas", "freio", "embreagem", "pronto"]

export const PEDE_CALIBRA: Record<PassoCalibra, string> = {
  centro: "Deixe o volante reto e os pedais soltos, e clique em Seguir.",
  volante: "Vire o volante para a esquerda, uns 90°.",
  gas: "Pise o acelerador até o fundo e solte.",
  freio: "Pise o freio até o fundo e solte.",
  embreagem: "Pise a embreagem até o fundo e solte (ou pule, se não tiver).",
  pronto: "Pronto: volante e pedais calibrados.",
}

/** O eixo que mais saiu do repouso, fora os já usados (null se nenhum andou `minimo`). */
export function eixoQueAndou(repouso: readonly number[], agora: readonly number[], usados: readonly number[], minimo: number): number | null {
  let melhor: number | null = null, d = minimo
  for (let i = 0; i < agora.length; i++) {
    if (usados.includes(i)) continue
    const a = Math.abs(agora[i] - (repouso[i] ?? 0))
    if (a >= d) { d = a; melhor = i }
  }
  return melhor
}

/**
 * Calibração em andamento: `ver` recebe os eixos a cada quadro e anda sozinha. No volante, basta
 * o eixo sair 0,1 (uns 45° num de 900°); no pedal, o eixo tem que ir longe (0,6 do curso) e voltar
 * perto do repouso: aí o fundo é o mais longe que ele foi.
 */
export class Calibracao {
  passo: PassoCalibra = "centro"
  private repouso: number[] = []
  private mapa: MapaVolante
  private pedal: { eixo: number; fundo: number } | null = null

  constructor(id: string, graus = GRAUS_PADRAO) { this.mapa = { ...mapaSemCalibrar(id), graus } }

  get resultado(): MapaVolante { return this.mapa }

  /** O jogador disse que está tudo solto e reto (o passo "centro"), ou pulou a embreagem. */
  seguir(eixos: readonly number[]) {
    if (this.passo === "centro") { this.repouso = [...eixos]; this.passo = "volante" } else if (this.passo === "embreagem") this.passo = "pronto"
  }

  private usados() {
    const m = this.mapa
    return [m.eixo, m.gas?.eixo, m.freio?.eixo].filter((e): e is number => e !== undefined && this.passo !== "volante")
  }

  ver(eixos: readonly number[]) {
    if (this.passo === "volante") {
      const e = eixoQueAndou(this.repouso, eixos, [], 0.1)
      if (e !== null) { this.mapa.eixo = e; this.mapa.inverte = eixos[e] > this.repouso[e]; this.passo = "gas" }
      return
    }
    if (this.passo !== "gas" && this.passo !== "freio" && this.passo !== "embreagem") return
    if (!this.pedal) {
      const e = eixoQueAndou(this.repouso, eixos, this.usados(), 0.6)
      if (e !== null) this.pedal = { eixo: e, fundo: eixos[e] }
      return
    }
    const p = this.pedal, solto = this.repouso[p.eixo], v = eixos[p.eixo]
    if (Math.abs(v - solto) > Math.abs(p.fundo - solto)) p.fundo = v
    if (Math.abs(v - solto) < 0.1) {
      this.mapa[this.passo] = { eixo: p.eixo, solto, fundo: p.fundo }
      this.pedal = null
      this.passo = ORDEM_CALIBRA[ORDEM_CALIBRA.indexOf(this.passo) + 1]
    }
  }
}
