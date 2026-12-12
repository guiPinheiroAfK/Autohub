// AutoDash V4 — os sinais do carro: buzina, piscada de farol, pisca-alerta e setas (dono, 12/12:
// "poder piscar farol e, às vezes, até ligar pisca, buzina… em todos os modos"). Aqui só a regra,
// sem desenho e sem som: teclado, controle e toque mexem nos mesmos `SinaisJogador`, a sala ao
// vivo leva tudo em quatro bits do pacote e o trânsito (trafego.ts) reage a quem pede passagem.

/** O que um carro mostra agora. `seta`: 1 esquerda, -1 direita (como o volante). */
export interface Sinais { buzina: boolean; farol: boolean; alerta: boolean; seta: -1 | 0 | 1 }

export const SEM_SINAIS: Readonly<Sinais> = { buzina: false, farol: false, alerta: false, seta: 0 }
/** Só o pisca-alerta: o rival tocado, o carro parado na pista. */
export const ALERTA: Readonly<Sinais> = { ...SEM_SINAIS, alerta: true }

export const SINAL = {
  /** Piscadas por segundo da seta e do alerta (carro de rua: 1 a 2). */
  hz: 1.5,
  /** A seta desliga sozinha: a roda virou mais que `virou` rad para o lado dela e voltou a menos de `reta` por `volta` s. */
  virou: 0.035, reta: 0.015, volta: 0.5,
  /** Na rodovia a troca de faixa mal vira a roda: passado este tempo a seta desliga de qualquer jeito (s). */
  maximo: 6,
}

/** As luzes que piscam estão acesas neste instante `t` (s)? */
export const pisca = (t: number) => (t * SINAL.hz) % 1 < 0.5

/** De onde vem o dedo: a buzina só para quando todas as fontes soltam. */
export type FonteSinal = "tecla" | "pad" | "toque"
export type Segurado = "buzina" | "farol"

export class SinaisJogador implements Sinais {
  alerta = false
  seta: -1 | 0 | 1 = 0
  private segura: Record<Segurado, Set<FonteSinal>> = { buzina: new Set(), farol: new Set() }
  private virou = false
  private reta = 0
  private ligada = 0

  get buzina() { return this.segura.buzina.size > 0 }
  get farol() { return this.segura.farol.size > 0 }

  segurar(qual: Segurado, fonte: FonteSinal, sim: boolean) {
    if (sim) this.segura[qual].add(fonte)
    else this.segura[qual].delete(fonte)
  }

  /** Apertar de novo a mesma seta desliga; a outra troca de lado. */
  alternarSeta(lado: -1 | 1) {
    this.seta = this.seta === lado ? 0 : lado
    this.virou = false; this.reta = 0; this.ligada = 0
  }
  alternarAlerta() { this.alerta = !this.alerta }

  /** Janela sem foco ou pausa: ninguém está segurando nada (alerta e seta ficam). */
  soltar() { this.segura.buzina.clear(); this.segura.farol.clear() }
  zerar() { this.soltar(); this.alerta = false; this.seta = 0 }

  /** Um quadro de `dt` s com as rodas a `delta` rad (> 0 à esquerda): a seta desliga depois da curva. */
  passo(delta: number, dt: number) {
    if (!this.seta) return
    this.ligada += dt
    const paraOLado = delta * this.seta
    if (paraOLado > SINAL.virou) { this.virou = true; this.reta = 0 }
    else if (this.virou) this.reta = paraOLado < SINAL.reta ? this.reta + dt : 0
    if (this.reta >= SINAL.volta || (!this.virou && this.ligada >= SINAL.maximo)) this.seta = 0
  }
}

// ── no pacote da sala ao vivo (online/protocolo.ts): quatro bits livres do byte de avisos ──
// as duas setas juntas são o alerta, como no carro de verdade

const BIT = { buzina: 4, farol: 8, esq: 16, dir: 32 }

export function bitsDosSinais(s: Sinais): number {
  return (s.buzina ? BIT.buzina : 0) | (s.farol ? BIT.farol : 0)
    | (s.alerta || s.seta === 1 ? BIT.esq : 0) | (s.alerta || s.seta === -1 ? BIT.dir : 0)
}

export function sinaisDosBits(b: number): Sinais {
  const esq = (b & BIT.esq) !== 0, dir = (b & BIT.dir) !== 0
  return { buzina: (b & BIT.buzina) !== 0, farol: (b & BIT.farol) !== 0, alerta: esq && dir, seta: esq === dir ? 0 : esq ? 1 : -1 }
}
