// Desenho entre dois passos da física (dono, 17/12: "os carros ficam dando umas tremidinhas").
// A física roda a 240 Hz e a tela a 60, 144 ou 165 Hz: em cada quadro cabem 1 ou 2 passos (a
// 144 Hz), alternando, e o carro desenhado andava aos trancos de meio passo enquanto a câmera
// seguia lisa. Aqui o carro é desenhado na fração do passo em que o relógio está de fato: entre
// a pose de antes do último passo e a de agora, pela sobra do acumulador. A física não muda: a
// pose é trocada só durante o desenho e volta logo depois.

import type { Carro } from "./carro"

/** Saltos maiores que isto num passo são teletransporte (resgate, grade): sem misturar. */
const SALTO = 5

export class PoseDeDesenho {
  private carros: Carro[] = []
  private antes: number[] = []
  private agora: number[] = []

  /** Guarda a pose dos carros antes do último passo da física deste quadro. */
  guardar(carros: readonly Carro[]) {
    this.carros.length = 0
    let k = 0
    for (const c of carros) { this.carros.push(c); this.antes[k++] = c.x; this.antes[k++] = c.y; this.antes[k++] = c.psi }
  }

  /** Põe os carros na fração `a` (0 a 1) entre a pose guardada e a atual. Chame `voltar` depois. */
  misturar(a: number) {
    let k = 0
    for (const c of this.carros) {
      const x0 = this.antes[k], y0 = this.antes[k + 1], p0 = this.antes[k + 2]
      this.agora[k] = c.x; this.agora[k + 1] = c.y; this.agora[k + 2] = c.psi
      if (Math.abs(c.x - x0) + Math.abs(c.y - y0) < SALTO) {
        const b = 1 - a
        let dp = c.psi - p0
        dp -= Math.round(dp / (2 * Math.PI)) * 2 * Math.PI
        c.x = x0 * b + c.x * a; c.y = y0 * b + c.y * a; c.psi = p0 + dp * a
      }
      k += 3
    }
  }

  /** Devolve aos carros a pose da física. */
  voltar() {
    let k = 0
    for (const c of this.carros) { c.x = this.agora[k]; c.y = this.agora[k + 1]; c.psi = this.agora[k + 2]; k += 3 }
  }
}
