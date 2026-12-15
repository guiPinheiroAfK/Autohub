// AutoDash V4 — modo Drift (dono, 07/12: "modos novos/customizações novas (Arrancada, Drift…)").
// Três voltas em qualquer pista: andar de lado soma pontos. Cada derrapagem é uma sequência:
// enquanto o carro escorrega, os pontos crescem com o ângulo e a velocidade, e o multiplicador
// sobe com o tempo de lado e com cada troca de lado (o "vai e volta" do drift). A sequência só
// vale quando o carro endireita: aí os pontos entram no placar. Bater no muro, pôr as quatro
// rodas fora ou ficar de costas perde a sequência inteira. Rodar e voltar (o 360) não perde:
// sobe o multiplicador (dono, 07/12: "por que quando eu faço um 360… eu perco sequência?"); o
// 180 com gás, parando de costas e saindo de novo, também não.
// Sem desenho e sem Three: roda igual no teste e no jogo.
import { type Carro, type CarroDef, deriva, velocidade } from "./carro"
import { type Mundo, piso } from "./mundo"
import { forcaMaxMotor } from "./motor"
import type { PistaDef } from "./pista"

/**
 * Parque de Drift (dono, 08/12: "drift melhorou, só estamos sem espaço por causa do mapa"): as
 * pistas de corrida têm 10–14 m de asfalto e muro perto, e andar de lado pede espaço. Aqui são
 * 26 m de asfalto e 14 m de escape de cada lado, ~1 km com uma curva longa, um S para trocar
 * de lado, um grampo e uma onda. Fica fora de PISTAS (não tem metas nem rivais): o modo Drift
 * corre nele quando o lobby escolhe o Parque (`CHAVE_DRIFT_PARQUE`). O traçado saiu de uma busca
 * entre combinações de curvas que fecham sem o traçado chegar a menos de 60 m de si mesmo.
 */
export const PISTA_PARQUE: PistaDef = {
  id: "parque-drift",
  nome: "Parque de Drift",
  largura: 26,
  grama: 14,
  pecas: [
    { tipo: "reta", m: 0, livre: true, nome: "Reta de Entrada" },
    { tipo: "arco", raio: 60, graus: 140, nome: "Primeira" },
    { tipo: "reta", m: 0, livre: true, nome: "Reta do Meio" },
    { tipo: "arco", raio: 50, graus: -50, nome: "Esse" },
    { tipo: "arco", raio: 50, graus: 50, nome: "Esse (volta)" },
    { tipo: "reta", m: 40 },
    { tipo: "arco", raio: 38, graus: 140, nome: "Grampo" },
    { tipo: "reta", m: 50 },
    { tipo: "arco", raio: 70, graus: -90, nome: "Onda" },
    { tipo: "arco", raio: 60, graus: 170, nome: "Onda (volta)" },
    { tipo: "reta", m: 60 },
  ],
}

export const DRIFT = {
  /** rad de deriva para contar como drift (~10°). */
  anguloMin: 0.17,
  /** m/s mínimos (30 km/h): parado de lado não vale. */
  vMin: 30 / 3.6,
  /** rad: passou disso (~100°) o carro está rodando: não pontua, e se ficar assim por `costas`
   * s ou parar, perde a sequência. Volta para a frente e segue valendo. */
  rodou: 1.75,
  costas: 1.5,
  /** m/s: rodando abaixo disso, parou de costas (perde). */
  vParou: 2,
  /** s depois de rodar em que trocar de lado não sobe o multiplicador (o 360 já subiu). */
  posGiro: 0.6,
  /** Pontos por segundo = graus × m/s × base. 30° a 90 km/h ≈ 750 por segundo. */
  base: 1,
  /** s de lado para o multiplicador subir um. */
  multCada: 1.5,
  multMax: 5,
  /** s com o carro reto para a sequência fechar e os pontos entrarem. */
  janela: 0.8,
  voltas: 3,
}

/**
 * Acerto de drift (dono, 07/12: "falta uma parte de setup pra drift… falta esterçar mais"): o
 * modo põe por cima do acerto do carro o que um carro de drift tem: volante de 52° de roda
 * (contra 31° de pista), tração só atrás (os de Rua com tração integral não saíam de lado), o
 * freio de mão que solta mais a traseira (sobram 35% de aderência de lado, contra 60%) e a
 * traseira que o jogador escolhe, igual em todo carro (aderência de trás ÷ da frente): presa
 * pede mais braço para sair de lado, solta sai com pouco. Com a média, o piloto de teste faz a
 * lição "entrar de lado" do tutorial com os oito carros; com a presa, seis (drift-tutorial.test).
 */
export type Traseira = "presa" | "media" | "solta"
export const TRASEIRAS: readonly Traseira[] = ["presa", "media", "solta"]
export const NOME_TRASEIRA: Record<Traseira, string> = { presa: "Presa", media: "Média", solta: "Solta" }
export const ACERTO_DRIFT = {
  /** rad de roda no batente (52°). */
  esterco: 0.9,
  /** Aderência de trás ÷ da frente (no lugar da do carro: o ONI de 1,22 não saía de lado). */
  equilibrio: { presa: 1, media: 0.94, solta: 0.87 } as Record<Traseira, number>,
  /** Aderência de lado que sobra atrás com o freio de mão (0,6 no carro de pista). */
  mao: 0.35,
  /**
   * Motor de drift (dono, 08/12: "o ZÊNITE parece 0 controle"). No teclado o gás é tudo ou
   * nada, e o ZÊNITE (920 kg) empurra a 60 km/h 0,91 do que o pneu segura: com o gás no
   * fundo ele rodava em meio segundo. O acerto tira torque de quem passa de `forca` × peso ×
   * aderência a `aKmh` (até `min`; ninguém ganha motor): o ZÊNITE fica com ~77%. Com 0,6 o piloto
   * de teste do tutorial não segurava o ZÊNITE nem o TAIFU de lado. Junto vêm o pé de drift no
   * teclado (controle.ts, gasDeDrift) e a inércia mínima abaixo.
   */
  motor: { forca: 0.7, aKmh: 60, min: 0.6, max: 1 },
  /**
   * Inércia de giro mínima, por kg (kg·m² / kg). O ZÊNITE (1,25, protótipo leve) girava rápido
   * demais para quem corrige no teclado; os outros ficam entre 1,38 e 1,51.
   */
  inerciaPorKg: 1.42,
}

/** Quanto o acerto de drift multiplica o torque do carro (ACERTO_DRIFT.motor). */
export function escalaMotorDrift(def: CarroDef): number {
  const M = ACERTO_DRIFT.motor, f = forcaMaxMotor(def.motor, M.aKmh / 3.6) / (def.massa * 9.81 * def.mu)
  return Math.max(M.min, Math.min(M.max, M.forca / f))
}

/** O carro com o acerto de drift. O id muda: fantasma e telemetria não se misturam com os de pista. */
export function defDrift(def: CarroDef, traseira: Traseira): CarroDef {
  // a força extra da corrida (MotorDef.reforco) não vale no drift
  const r = def.motor.reforco
  if (r) def = { ...def, motor: { ...def.motor, reforco: undefined, curva: def.motor.curva.map(([rpm, nm]) => [rpm, nm / r] as const) } }
  const k = escalaMotorDrift(def)
  // o acerto de drift troca a tração para trás e fecha o diferencial (o FAÍSCA vem aberto)
  const motor = { ...def.motor, curva: def.motor.curva.map(([rpm, nm]) => [rpm, nm * k] as const) }
  return { ...def, id: `${def.id}~drift-${traseira}`, esterco: Math.max(def.esterco, ACERTO_DRIFT.esterco), maoLat: ACERTO_DRIFT.mao, maoComGas: true, tracaoFrente: 0, diferencial: "autoblocante", equilibrio: ACERTO_DRIFT.equilibrio[traseira], motor, inercia: Math.max(def.inercia, def.massa * ACERTO_DRIFT.inerciaPorKg) / k }
}

export interface Drift {
  /** Pontos já garantidos (sequências fechadas). */
  pontos: number
  /** Pontos da sequência em andamento (ainda sem o multiplicador). */
  atual: number
  mult: number
  /** s de lado desde o último degrau do multiplicador. */
  deLado: number
  /** s com o carro reto (fecha a sequência em DRIFT.janela). */
  reto: number
  /** Lado da derrapagem agora (−1, 0 reto, +1) e o da última, para contar a troca. */
  lado: number
  ultimoLado: number
  /** Ângulo de agora em graus (o HUD mostra). */
  angulo: number
  sequencias: number
  perdidas: number
  /** A maior sequência fechada (pontos já multiplicados). */
  maior: number
  voltas: number[]
  fim: boolean
  /** A última sequência que fechou ou se perdeu (o HUD mostra um instante). */
  ultimo: { pontos: number; mult: number; perdeu: boolean; t: number } | null
  /** rad que a deriva já girou na sequência (desenrolada): uma volta inteira é um 360. */
  rot: number
  bAntes: number
  /** s seguidos rodando (além de `DRIFT.rodou`). */
  rodando: number
  /** s desde que parou de rodar (troca de lado logo depois não conta). */
  desdeGiro: number
  /** 360s feitos na prova e o instante do último (o HUD mostra "360!"). */
  giros: number
  ultimoGiro: number | null
  /** O carro quebrou antes da hora (dano ligado): a prova acabou ali. */
  quebrou: boolean
}

export const novoDrift = (): Drift => ({
  pontos: 0, atual: 0, mult: 1, deLado: 0, reto: 0, lado: 0, ultimoLado: 0, angulo: 0,
  sequencias: 0, perdidas: 0, maior: 0, voltas: [], fim: false, ultimo: null,
  rot: 0, bAntes: 0, rodando: 0, desdeGiro: Infinity, giros: 0, ultimoGiro: null, quebrou: false,
})

/** O que pode acabar com a sequência neste passo. */
export interface Falta { fora: boolean; muro: boolean }

/** O que o mundo diz neste passo: quatro rodas na grama ou na brita, ou um toque novo no muro. */
export function faltaDe(w: Mundo, murosAntes: number): Falta {
  const chao = piso(w)
  return { fora: chao.grama >= 1 || chao.brita >= 1, muro: w.toquesMuro > murosAntes }
}

/** Fecha a sequência em andamento e põe os pontos no placar. */
function fechar(d: Drift, t: number) {
  if (d.atual > 0) {
    const pts = Math.round(d.atual * d.mult)
    d.pontos += pts
    d.sequencias++
    d.maior = Math.max(d.maior, pts)
    d.ultimo = { pontos: pts, mult: d.mult, perdeu: false, t }
  }
  zerar(d)
}

function perder(d: Drift, t: number) {
  if (d.atual > 0) {
    d.perdidas++
    d.ultimo = { pontos: Math.round(d.atual * d.mult), mult: d.mult, perdeu: true, t }
  }
  zerar(d)
}

function zerar(d: Drift) { d.atual = 0; d.mult = 1; d.deLado = 0; d.reto = 0; d.ultimoLado = 0; d.rot = 0; d.rodando = 0 }

/** Um passo do placar do drift. `t` é o relógio do mundo (para o HUD). */
export function passoDrift(d: Drift, c: Carro, falta: Falta, dt: number, t: number) {
  if (d.fim) { d.angulo = 0; return }
  // de ré engatada, andar "de costas" é o certo; fora isso, de costas é ter rodado
  const b = c.cambio.re ? 0 : deriva(c), v = velocidade(c), ang = Math.abs(b)
  d.angulo = (ang * 180) / Math.PI
  if (falta.fora || falta.muro) { d.lado = 0; perder(d, t); return }
  // a deriva desenrolada: dar a volta inteira (de frente → de costas → de frente) é um 360
  if (v <= DRIFT.vParou) d.rot = 0 // parado a deriva pula (a velocidade troca de sentido): não é giro
  else {
    const db = Math.atan2(Math.sin(b - d.bAntes), Math.cos(b - d.bAntes))
    if (d.atual > 0 || ang >= DRIFT.anguloMin) d.rot += db
    if (Math.abs(d.rot) >= 2 * Math.PI) {
      d.rot -= Math.sign(d.rot) * 2 * Math.PI
      d.giros++; d.ultimoGiro = t
      if (d.atual > 0) d.mult = Math.min(DRIFT.multMax, d.mult + 1)
    }
  }
  d.bAntes = b
  if (ang > DRIFT.rodou) {
    // rodando: não pontua; de costas por muito tempo, ou parado, perde. No 180 com gás (a roda
    // de trás patinando para a frente, freando o carro até ele parar e sair de novo) segura a
    // sequência (dono, 15/12: "cansado do jogo cortar meu multiplicador quando faço o 180")
    d.lado = 0; d.reto = 0; d.desdeGiro = 0
    if (c.patinouR) return
    d.rodando += dt
    if (d.rodando > DRIFT.costas || v < DRIFT.vParou) perder(d, t)
    return
  }
  d.rodando = 0; d.desdeGiro += dt
  const deLado = ang >= DRIFT.anguloMin && v >= DRIFT.vMin
  if (!deLado) {
    d.lado = 0
    if (d.atual > 0) { d.reto += dt; if (d.reto >= DRIFT.janela) fechar(d, t) }
    return
  }
  d.reto = 0
  d.lado = Math.sign(b)
  // trocou de lado no meio da sequência: o multiplicador sobe na hora
  if (d.ultimoLado !== 0 && d.lado !== d.ultimoLado && d.desdeGiro > DRIFT.posGiro) { d.mult = Math.min(DRIFT.multMax, d.mult + 1); d.deLado = 0 }
  d.ultimoLado = d.lado
  d.deLado += dt
  if (d.deLado >= DRIFT.multCada) { d.mult = Math.min(DRIFT.multMax, d.mult + 1); d.deLado = 0 }
  d.atual += d.angulo * v * DRIFT.base * dt
}

/** Fechou uma volta: na última, a sequência em andamento entra e a prova acaba. */
export function fecharVoltaDrift(d: Drift, tempo: number, t: number) {
  if (d.fim) return
  d.voltas.push(tempo)
  if (d.voltas.length >= DRIFT.voltas) { fechar(d, t); d.fim = true }
}

/** O carro quebrou (dano.ts): a sequência se perde e a prova acaba com o que já estava garantido. */
export function quebrarDrift(d: Drift, t: number) {
  if (d.fim) return
  perder(d, t)
  d.fim = true; d.quebrou = true
}

/** O que fica salvo do melhor drift. */
export interface RecordeDrift { pontos: number; tempo: number; maior: number; sequencias: number }

export function resumoDrift(d: Drift): RecordeDrift {
  return { pontos: d.pontos, tempo: d.voltas.reduce((a, b) => a + b, 0), maior: d.maior, sequencias: d.sequencias }
}

/** O recorde salvo, se for válido. */
export function lerRecordeDrift(txt: string | null): RecordeDrift | null {
  try {
    const r = JSON.parse(txt ?? "null") as RecordeDrift | null
    return r && Number.isFinite(r.pontos) && Number.isFinite(r.tempo) ? r : null
  } catch { return null }
}
