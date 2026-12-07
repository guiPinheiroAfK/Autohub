// AutoDash V4 — modo Drift (dono, 07/12: "modos novos/customizações novas (Arrancada, Drift…)").
// Três voltas em qualquer pista: andar de lado soma pontos. Cada derrapagem é uma sequência:
// enquanto o carro escorrega, os pontos crescem com o ângulo e a velocidade, e o multiplicador
// sobe com o tempo de lado e com cada troca de lado (o "vai e volta" do drift). A sequência só
// vale quando o carro endireita: aí os pontos entram no placar. Rodar, bater no muro ou pôr as
// quatro rodas fora perde a sequência inteira.
// Sem desenho e sem Three: roda igual no teste e no jogo.
import { type Carro, deriva, velocidade } from "./carro"

export const DRIFT = {
  /** rad de deriva para contar como drift (~10°). */
  anguloMin: 0.17,
  /** m/s mínimos (30 km/h): parado de lado não vale. */
  vMin: 30 / 3.6,
  /** rad: passou disso, rodou (~75°) e perde a sequência. */
  rodou: 1.3,
  /** Pontos por segundo = graus × m/s × base. 30° a 90 km/h ≈ 750 por segundo. */
  base: 1,
  /** s de lado para o multiplicador subir um. */
  multCada: 1.5,
  multMax: 5,
  /** s com o carro reto para a sequência fechar e os pontos entrarem. */
  janela: 0.8,
  voltas: 3,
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
}

export const novoDrift = (): Drift => ({
  pontos: 0, atual: 0, mult: 1, deLado: 0, reto: 0, lado: 0, ultimoLado: 0, angulo: 0,
  sequencias: 0, perdidas: 0, maior: 0, voltas: [], fim: false, ultimo: null,
})

/** O que pode acabar com a sequência neste passo. */
export interface Falta { fora: boolean; muro: boolean }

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

function zerar(d: Drift) { d.atual = 0; d.mult = 1; d.deLado = 0; d.reto = 0; d.ultimoLado = 0 }

/** Um passo do placar do drift. `t` é o relógio do mundo (para o HUD). */
export function passoDrift(d: Drift, c: Carro, falta: Falta, dt: number, t: number) {
  if (d.fim) { d.angulo = 0; return }
  const b = c.vx > 0 ? deriva(c) : 0, v = velocidade(c), ang = Math.abs(b)
  d.angulo = (ang * 180) / Math.PI
  if (falta.fora || falta.muro || ang > DRIFT.rodou) { d.lado = 0; perder(d, t); return }
  const deLado = ang >= DRIFT.anguloMin && v >= DRIFT.vMin
  if (!deLado) {
    d.lado = 0
    if (d.atual > 0) { d.reto += dt; if (d.reto >= DRIFT.janela) fechar(d, t) }
    return
  }
  d.reto = 0
  d.lado = Math.sign(b)
  // trocou de lado no meio da sequência: o multiplicador sobe na hora
  if (d.ultimoLado !== 0 && d.lado !== d.ultimoLado) { d.mult = Math.min(DRIFT.multMax, d.mult + 1); d.deLado = 0 }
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
