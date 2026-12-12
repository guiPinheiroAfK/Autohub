// A ficha de cada carro para o lobby e a garagem (11/12, lobby novo): potência, peso, tração e
// o que o carro faz de pé no fundo (máxima e 0–100). Os carros da mesma classe empatam na
// volta (balanco.test), então a ficha mostra o caráter, não quem é mais rápido.
// A máxima e o 0–100 vêm de 60 s de simulação por carro: caro demais para o lobby fazer na hora,
// então ficam na tabela FICHAS, que o ficha.test confere (FICHA_TABELA=1 imprime a tabela nova).
import { ASFALTO, type CarroDef, HZ, novoCarro, passoCarro, velocidade } from "./carro"
import { AJUDAS_PADRAO, lerTeclas, novoControle } from "./controle"
import { torque } from "./motor"

export interface Medida {
  /** km/h de pé no fundo, em 60 s. */
  maxima: number
  /** s de 0 a 100 km/h. */
  zeroCem: number
}

export interface Ficha extends Medida {
  cv: number
  rpmCv: number
  kg: number
  /** Fração do peso na frente (0–1). */
  frente: number
  tracao: "traseira" | "dianteira" | "integral"
  diferencial: "aberto" | "autoblocante"
  /** Com turbo (motor.ts): a potência é a de pressão cheia. */
  turbo: boolean
  /** kg por cv. */
  kgPorCv: number
}

/** Mede o que a tabela guarda: 60 s de gás no asfalto, com as ajudas de fábrica. */
export function medir(def: CarroDef): Medida {
  const c = novoCarro(def), ct = novoControle(), gas = { esq: false, dir: false, gas: true, freio: false, mao: false }
  let maxima = 0, zeroCem = Number.NaN
  for (let i = 0; i < 60 * HZ; i++) {
    passoCarro(c, lerTeclas(ct, gas, c, AJUDAS_PADRAO, 1 / HZ), ASFALTO)
    const v = velocidade(c) * 3.6
    if (v > maxima) maxima = v
    if (Number.isNaN(zeroCem) && v >= 100) zeroCem = (i + 1) / HZ
  }
  return { maxima: Math.round(maxima), zeroCem: Math.round(zeroCem * 10) / 10 }
}

/** cv de pico pela curva de torque (cv = N·m × rpm / 7023), olhando de 100 em 100 rpm. */
export function potencia(def: CarroDef): { cv: number; rpm: number } {
  let cv = 0, rpm = 0
  for (let r = def.motor.curva[0][0]; r <= def.motor.rpmCorte; r += 100) {
    const p = torque(def.motor, r) * r / 7023
    if (p > cv) { cv = p; rpm = r }
  }
  return { cv: Math.round(cv), rpm }
}

/**
 * Tabela gerada (FICHA_TABELA=1 npx vitest run ficha), com o acerto de fábrica (asa média) de
 * cada carro. O ficha.test falha se um carro mudar e a tabela não.
 */
export const FICHAS: Readonly<Record<string, Medida>> = {
  carcara: { maxima: 310, zeroCem: 3.2 },
  tormenta: { maxima: 290, zeroCem: 3.6 },
  sucuarana: { maxima: 290, zeroCem: 3.3 },
  brasa: { maxima: 304, zeroCem: 3.4 },
  cangaceiro: { maxima: 288, zeroCem: 3.2 },
  zenite: { maxima: 299, zeroCem: 2.3 },
  estrela: { maxima: 300, zeroCem: 2.2 },
  raijin: { maxima: 256, zeroCem: 3.6 },
  hayate: { maxima: 236, zeroCem: 3.4 },
  kitsune: { maxima: 250, zeroCem: 3.7 },
  taifu: { maxima: 282, zeroCem: 3.7 },
  faisca: { maxima: 228, zeroCem: 4.9 },
  tropeiro: { maxima: 258, zeroCem: 3.6 },
  oni: { maxima: 228, zeroCem: 3.9 },
  vaqueiro: { maxima: 306, zeroCem: 2.4 },
}

/** A ficha do carro: a parte da tabela e a parte que sai da definição. */
export function fichaDe(id: string, def: CarroDef): Ficha {
  const { cv, rpm } = potencia(def), tf = def.tracaoFrente ?? 0
  return {
    ...(FICHAS[id] ?? medir(def)),
    cv, rpmCv: rpm, kg: def.massa, kgPorCv: def.massa / cv,
    frente: def.b / (def.a + def.b),
    tracao: tf >= 1 ? "dianteira" : tf > 0 ? "integral" : "traseira",
    diferencial: def.diferencial ?? "autoblocante",
    turbo: !!def.motor.turbo,
  }
}
