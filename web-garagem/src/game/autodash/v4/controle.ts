// AutoDash V4 — do teclado para o comando do carro.
//
// Tecla é liga/desliga, e o modelo de pneu pede dosagem. Por isso:
//  - volante, gás e freio sobem em rampa: um toque curto é meio comando;
//  - a ajuda de contraesterço aponta as rodas para onde o carro está indo: sem
//    tecla, segura uma derrapagem pequena sozinha; com a tecla apertada, tira
//    volante na medida em que a traseira sai (no playtest de 04/12 ela só agia com
//    as teclas soltas, e ninguém solta a tecla no meio da curva);
//  - controle de tração e ABS ficam no carro (carro.ts), ligados por padrão.
import { type Carro, type Comando, deriva } from "./carro"

export const RAMPA = {
  volanteSobe: 3.2,   // 1/s com a tecla apertada
  volanteVolta: 6,    // 1/s soltando
  gasSobe: 6, gasDesce: 10,
  freioSobe: 7, freioDesce: 12,
  contra: 2.2,        // volante por rad de deriva na ajuda de contraesterço
  contraTecla: 2.6,   // o mesmo com a tecla apertada, além da folga abaixo
  contraRapidez: 9,   // 1/s: a ajuda gira o volante para o contraesterço bem mais rápido que a tecla
  folga: 0.06,        // rad de deriva que a ajuda deixa passar com a tecla (o carro precisa escorregar um pouco para virar)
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
  const b = deriva(carro)
  if (aj.contra) {
    if (dir === 0) alvo = b * RAMPA.contra
    else if (Math.abs(b) > RAMPA.folga) alvo = dir + Math.sign(b) * (Math.abs(b) - RAMPA.folga) * RAMPA.contraTecla
    alvo = Math.max(-1, Math.min(1, alvo))
  }
  const voltando = Math.abs(alvo) < Math.abs(ct.volante) || Math.sign(alvo) !== Math.sign(ct.volante)
  // a ajuda pedindo contraesterço (alvo para o lado da deriva) gira rápido
  const contraesterco = aj.contra && Math.abs(b) > RAMPA.folga && Math.sign(alvo) === Math.sign(b) && alvo !== ct.volante
  const vel = contraesterco ? RAMPA.contraRapidez : voltando ? RAMPA.volanteVolta : RAMPA.volanteSobe
  ct.volante = rampa(ct.volante, alvo, vel, vel, dt)
  ct.gas = rampa(ct.gas, t.gas ? 1 : 0, RAMPA.gasSobe, RAMPA.gasDesce, dt)
  ct.freio = rampa(ct.freio, t.freio ? 1 : 0, RAMPA.freioSobe, RAMPA.freioDesce, dt)
  return { volante: ct.volante, gas: ct.freio > 0.05 ? 0 : ct.gas, freio: ct.freio, mao: t.mao, tc: aj.tc, abs: aj.abs }
}
