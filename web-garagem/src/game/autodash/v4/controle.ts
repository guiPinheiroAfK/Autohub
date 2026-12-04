// AutoDash V4 — do teclado para o comando do carro.
//
// Tecla é liga/desliga, e o modelo de pneu pede dosagem. Por isso:
//  - volante, gás e freio sobem em rampa: um toque curto é meio comando;
//  - sem tecla de direção, a ajuda de contraesterço aponta as rodas para onde o
//    carro está indo (segura uma derrapagem pequena sozinha; uma grande, não);
//  - controle de tração e ABS ficam no carro (carro.ts), ligados por padrão.
import { type Carro, type Comando, deriva } from "./carro"

export const RAMPA = {
  volanteSobe: 3.2,   // 1/s com a tecla apertada
  volanteVolta: 6,    // 1/s soltando
  gasSobe: 6, gasDesce: 10,
  freioSobe: 7, freioDesce: 12,
  contra: 2.2,        // volante por rad de deriva na ajuda de contraesterço
}

export interface Ajudas { tc: boolean; abs: boolean; contra: boolean }
export const AJUDAS_PADRAO: Ajudas = { tc: true, abs: true, contra: true }

export interface Teclas { esq: boolean; dir: boolean; gas: boolean; freio: boolean; mao: boolean }

export interface Controle { volante: number; gas: number; freio: number }
export const novoControle = (): Controle => ({ volante: 0, gas: 0, freio: 0 })

const rampa = (v: number, alvo: number, sobe: number, desce: number, dt: number) =>
  v < alvo ? Math.min(alvo, v + sobe * dt) : Math.max(alvo, v - desce * dt)

/** Um passo: teclas → comando do carro. `ct` guarda as rampas entre os passos. */
export function lerTeclas(ct: Controle, t: Teclas, carro: Carro, aj: Ajudas, dt: number): Comando {
  const dir = (t.esq ? 1 : 0) - (t.dir ? 1 : 0) // > 0 à esquerda
  let alvo = dir
  if (dir === 0 && aj.contra) alvo = Math.max(-1, Math.min(1, deriva(carro) * RAMPA.contra))
  const voltando = Math.abs(alvo) < Math.abs(ct.volante) || Math.sign(alvo) !== Math.sign(ct.volante)
  ct.volante = rampa(ct.volante, alvo, voltando ? RAMPA.volanteVolta : RAMPA.volanteSobe, voltando ? RAMPA.volanteVolta : RAMPA.volanteSobe, dt)
  ct.gas = rampa(ct.gas, t.gas ? 1 : 0, RAMPA.gasSobe, RAMPA.gasDesce, dt)
  ct.freio = rampa(ct.freio, t.freio ? 1 : 0, RAMPA.freioSobe, RAMPA.freioDesce, dt)
  return { volante: ct.volante, gas: ct.freio > 0.05 ? 0 : ct.gas, freio: ct.freio, mao: t.mao, tc: aj.tc, abs: aj.abs }
}
