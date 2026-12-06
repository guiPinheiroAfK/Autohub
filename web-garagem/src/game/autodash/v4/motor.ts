// AutoDash V4 — motor e câmbio automático.
//
// Antes a força vinha de "potência ÷ velocidade": sem marcha, sem giro, cara de carro
// elétrico. Agora o motor tem curva de torque, as marchas multiplicam essa força, o
// câmbio troca sozinho (com um corte curto na troca) e o giro alimenta o som e o HUD.
// Ou, no sequencial (pedido do dono depois do vídeo de referência), quem troca é o
// jogador: uma marcha por vez, troca mais curta, e a redução que passaria do corte é
// recusada (proteção de motor, como nos carros de corrida).

export interface MotorDef {
  curva: readonly (readonly [number, number])[] // [rpm, N·m] do motor
  rpmLenta: number
  rpmCorte: number      // limitador
  rpmSobe: number       // o automático sobe a marcha aqui
  rpmReduz: number      // só reduz se a marcha de baixo cair abaixo disto (sem pular para o corte)
  marchas: readonly number[] // km/h no corte, da 1ª à última
  raioRoda: number      // m
  rendimento: number    // perda na transmissão
  troca: number         // s sem força durante a troca
  freioMotor: number    // N·m que o motor segura sem gás (no corte)
}

export const MOTOR_TESTE: MotorDef = {
  curva: [[900, 200], [2500, 330], [4500, 430], [5800, 450], [7000, 410], [7600, 360]],
  rpmLenta: 900, rpmCorte: 7600, rpmSobe: 7350, rpmReduz: 6200,
  marchas: [74, 110, 148, 188, 230, 278],
  raioRoda: 0.33, rendimento: 0.88, troca: 0.12, freioMotor: 90,
}

export interface Cambio {
  marcha: number    // 1..n
  rpm: number
  trocando: number  // s que faltam da troca
  desde: number     // s desde a última troca (evita trocar de novo logo em seguida)
  cortou: boolean   // bateu no limitador neste passo (som)
  manual: boolean   // sequencial: só troca quando o jogador pede
  pedido: number    // +1 sobe, -1 reduz, 0 nada (o próximo passo atende)
  recusou: number   // s mostrando que a redução foi recusada (giro alto demais)
  /** Marcha ré engatada (o gás empurra para trás, até `RE.kmh`). */
  re: boolean
}

/**
 * Marcha ré (pedido do dono, 05/12): parado, segurar o freio engata (controle.ts) ou, no
 * sequencial, reduzir da 1ª. A relação é a da 1ª, mais curta: corta a `kmh`.
 */
export const RE = { kmh: 42, engata: 0.35 /* s parado segurando o freio */, parado: 0.8 /* m/s */ }

/** Troca do sequencial: mais curta que a do automático. */
export const TROCA_SEQUENCIAL = 0.6 // fração de `troca`
/** A redução só entra se o giro na marcha de baixo ficar até aqui acima do corte. */
export const FOLGA_REDUCAO = 250

/** Câmbio novo em 1ª, com o motor na lenta (a de cada carro; sem dizer, a do motor de teste). */
export const novoCambio = (manual = false, lenta = MOTOR_TESTE.rpmLenta): Cambio => ({ marcha: 1, rpm: lenta, trocando: 0, desde: 1, cortou: false, manual, pedido: 0, recusou: 0, re: false })

/** Redução da ré: a da 1ª esticada para cortar a `RE.kmh`. */
const reducaoRe = (m: MotorDef) => (m.rpmCorte / RAD) * m.raioRoda / (RE.kmh / 3.6)

const RAD = 60 / (2 * Math.PI)

/** Redução total da marcha `g` (1..n): giro do motor ÷ giro da roda. */
export const reducao = (m: MotorDef, g: number) => (m.rpmCorte / RAD) * m.raioRoda / (m.marchas[g - 1] / 3.6)

/** O motor na ré: o gás empurra para trás, com corte em `RE.kmh`. */
function passoRe(m: MotorDef, cb: Cambio, vx: number, gas: number, dt: number): number {
  cb.marcha = 1; cb.pedido = 0
  if (cb.trocando > 0) cb.trocando = Math.max(0, cb.trocando - dt)
  const k = reducaoRe(m) / m.raioRoda * m.rendimento
  const alvo = Math.max(m.rpmLenta + (gas > 0 && Math.abs(vx) < 2 ? 2000 * gas : 0), Math.abs(vx) / m.raioRoda * reducaoRe(m) * RAD)
  cb.rpm += (alvo - cb.rpm) * Math.min(1, dt * 18)
  cb.cortou = false
  if (cb.trocando > 0) return 0
  if (gas > 0) {
    if (cb.rpm >= m.rpmCorte) { cb.cortou = true; return 0 }
    return -gas * torque(m, cb.rpm) * k
  }
  return Math.abs(vx) < 0.3 ? 0 : -m.freioMotor * (cb.rpm / m.rpmCorte) * k * Math.sign(vx)
}

export function torque(m: MotorDef, rpm: number): number {
  const c = m.curva
  if (rpm <= c[0][0]) return c[0][1]
  for (let i = 1; i < c.length; i++) {
    if (rpm <= c[i][0]) { const [r0, t0] = c[i - 1], [r1, t1] = c[i]; return t0 + (t1 - t0) * (rpm - r0) / (r1 - r0) }
  }
  return c[c.length - 1][1]
}

/** Giro na marcha `g` a `v` m/s; na 1ª a embreagem patina para o carro sair do lugar. */
function giro(m: MotorDef, g: number, v: number, gas: number): number {
  const r = Math.abs(v) / m.raioRoda * reducao(m, g) * RAD
  const piso = g === 1 && gas > 0 ? m.rpmLenta + 2600 * gas : m.rpmLenta
  return Math.max(piso, r)
}

/** Força na roda, pé no fundo, na marcha `g` a `v` m/s (0 acima do corte). */
function forcaNaMarcha(m: MotorDef, g: number, v: number): number {
  const rpm = giro(m, g, v, 1)
  if (rpm >= m.rpmCorte) return 0
  return torque(m, rpm) * reducao(m, g) / m.raioRoda * m.rendimento
}

/** A maior força que o motor dá a `v` m/s, na melhor marcha (para os pilotos dos testes). */
export function forcaMaxMotor(m: MotorDef, v: number): number {
  let f = 0
  for (let g = 1; g <= m.marchas.length; g++) f = Math.max(f, forcaNaMarcha(m, g, v))
  return f
}

/**
 * Um passo do câmbio e do motor. Devolve a força na roda (N, > 0 empurra para
 * frente do carro). O automático fica na marcha que mais empurra abaixo do giro de
 * troca: sobe no fim da faixa e reduz sozinho na freada (o freio-motor ajuda).
 */
export function passoMotor(m: MotorDef, cb: Cambio, vx: number, gas: number, dt: number, segura = false): number {
  const v = Math.abs(vx)
  cb.desde += dt
  if (cb.recusou > 0) cb.recusou = Math.max(0, cb.recusou - dt)
  // sequencial: da 1ª para baixo, parado, engata a ré; da ré para cima, a 1ª
  if (cb.manual && cb.pedido !== 0 && cb.trocando === 0) {
    if (cb.re && cb.pedido > 0) { cb.re = false; cb.marcha = 1; cb.pedido = 0; cb.trocando = m.troca * TROCA_SEQUENCIAL }
    else if (!cb.re && cb.pedido < 0 && cb.marcha === 1 && v < RE.parado) { cb.re = true; cb.pedido = 0; cb.trocando = m.troca * TROCA_SEQUENCIAL }
  }
  if (cb.re) return passoRe(m, cb, vx, gas, dt)
  if (cb.trocando > 0) cb.trocando = Math.max(0, cb.trocando - dt)
  else if (cb.manual) {
    if (cb.pedido !== 0) {
      const g = cb.marcha + cb.pedido
      if (g >= 1 && g <= m.marchas.length) {
        if (cb.pedido < 0 && giro(m, g, v, 0) > m.rpmCorte + FOLGA_REDUCAO) cb.recusou = 0.6
        else { cb.marcha = g; cb.trocando = m.troca * TROCA_SEQUENCIAL; cb.desde = 0 }
      }
    }
  } else if (cb.desde > 0.35 && !segura) { // `segura`: carro de lado, o câmbio não troca no meio da derrapagem
    let melhor = cb.marcha, fMelhor = -1
    for (let g = 1; g <= m.marchas.length; g++) {
      if (giro(m, g, v, 1) > (g < cb.marcha ? m.rpmReduz : m.rpmSobe)) continue
      const f = forcaNaMarcha(m, g, v) * (g === cb.marcha ? 1.04 : 1) // um pouco de preferência pela atual
      if (f > fMelhor) { fMelhor = f; melhor = g }
    }
    // sem gás, não sobe marcha à toa (o giro alto segura o carro na freada)
    if (melhor !== cb.marcha && !(gas === 0 && melhor > cb.marcha && giro(m, cb.marcha, v, 0) < m.rpmCorte)) {
      cb.marcha = melhor; cb.trocando = m.troca; cb.desde = 0
    }
  }
  cb.pedido = 0
  const alvo = giro(m, cb.marcha, v, gas)
  // na troca o giro acompanha a roda; parado com gás, sobe devagar (embreagem)
  cb.rpm += (alvo - cb.rpm) * Math.min(1, dt * (cb.trocando > 0 ? 25 : 18))
  cb.cortou = false
  const k = reducao(m, cb.marcha) / m.raioRoda * m.rendimento
  if (cb.trocando > 0) return 0
  if (gas > 0) {
    if (cb.rpm >= m.rpmCorte) { cb.cortou = true; return 0 }
    return gas * torque(m, cb.rpm) * k
  }
  if (v < 0.3) return 0
  return -m.freioMotor * (cb.rpm / m.rpmCorte) * k * Math.sign(vx)
}
