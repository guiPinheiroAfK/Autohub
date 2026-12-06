// AutoDash V4 — piloto automático: segue um trajeto numa velocidade alvo.
//
// Nasceu nos testes (medir se pilotar bem vale tempo) e veio para o jogo para guiar os
// rivais. Também gera as medalhas e a tabela de ritmo (ritmo.ts).
//
// Até 05/12 era perseguição pura pela direção da velocidade, com freio proporcional ao
// excesso. Cortava 4–6 m para dentro da linha e só freava depois de passar do alvo: na
// Serra o mais rápido era a 92%, a 96% ficava mais lento e a 100% saía da pista
// (estudo 08-npcs.md). Agora (linha C1 da consolidação V5):
// - **direção por feedforward:** a curvatura da linha um pouco adiante, mais a correção do
//   erro de lado e de rumo (como um ímã com mola e amortecedor), vira o ângulo das rodas
//   pela geometria do carro (para onde a frente anda com a guinada pedida) mais a deriva
//   que o pneu da frente precisa para fazer a força da curva (a curva do pneu invertida).
//   O erro de traçado caiu para ~1 m;
// - **freio antecipado:** o alvo de velocidade é lido adiante e o freio já entra com a
//   desaceleração que o perfil pede ali, sem esperar passar do alvo;
// - **como um piloto alivia:** freando com a traseira saindo, solta o freio; saindo da
//   curva, só acelera o tanto que deixa peso na frente para virar (o gás tira peso dela).
import { type Carro, type Comando, G, PNEU, deriva, estercoMax, velocidade } from "./carro"
import { K_CURVA, type Trajeto, curvatura } from "./linha"
import { PASSO, type Projecao } from "./pista"

/** O que o piloto precisa ver: o carro e onde ele está na pista. */
export interface Pilotado { carro: Carro; proj: Projecao }

export interface Piloto { trajeto: Trajeto; alvo: (w: Pilotado, i: number) => number }

/**
 * Os números do piloto, medidos nos três carros e nas duas pistas (PROTOTIPO-V4.md, "Piloto
 * que chega a 100%"). `olhar0 + olhar1·v` (m) é a distância em que o erro de lado se corrige;
 * `antes` (s) é quanto adiante ele lê a curva e o alvo (a caixa de direção leva tempo para
 * virar as rodas); `excesso` é o freio por m/s acima do alvo.
 */
export const PILOTO = {
  olhar0: 6, olhar1: 0.25, antes: 0.1, excesso: 0.5,
  /** freando: acima de `deriva0` graus de deriva, solta `soltaFreio` do freio por grau */
  deriva0: 3, soltaFreio: 0.15, freioMin: 0.1,
  /** acelerando: fração do pneu da frente que pode ir para a curva; corte do gás por m/s² além */
  frente: 0.97, cortaGas: 1, gasMin: 0.2,
}

/** Comando do piloto neste passo. */
export function comandar(w: Pilotado, pil: Piloto): Comando {
  const c = w.carro, d = c.def, P = PILOTO, v = velocidade(c), t = pil.trajeto, N = t.x.length
  const L = d.a + d.b, i = w.proj.i
  // erro de lado e de rumo (o rumo é o da velocidade: na derrapagem conta para onde o carro vai)
  const ia = (i - 1 + N) % N, ib = (i + 1) % N
  const rumoLinha = Math.atan2(t.y[ib] - t.y[ia], t.x[ib] - t.x[ia])
  const e = w.proj.lado - t.n[i]
  const dr = c.psi + deriva(c) - rumoLinha
  const erroRumo = Math.atan2(Math.sin(dr), Math.cos(dr))
  const olhar = P.olhar0 + P.olhar1 * v
  const kLinha = curvatura(t, (i + Math.round(v * P.antes / PASSO)) % N, K_CURVA)
  const kappa = kLinha - 2 * Math.sin(erroRumo) / olhar - e / (olhar * olhar)
  // ângulo das rodas: para onde a frente anda com a guinada pedida, mais a deriva que o pneu
  // da frente precisa para a força da curva (forma do pneu invertida, carro.ts formaPneu)
  const fzF = d.massa * G * d.b / L + 0.6 * d.cla * v * v * d.aeroFrente
  const uso = Math.max(-0.98, Math.min(0.98, d.massa * v * v * kappa * d.b / L / (d.mu * fzF)))
  const alfa = Math.tan(Math.asin(uso) / PNEU.C) / PNEU.B
  const angulo = Math.atan2(c.vy + d.a * v * kappa, Math.max(c.vx, 1)) + alfa
  const volante = Math.max(-1, Math.min(1, angulo / estercoMax(d, Math.max(c.vx, 0))))
  // velocidade: o alvo um pouco adiante e a freada que o perfil pede ali
  const n = Math.max(1, Math.round(v * P.antes / PASSO))
  const vA = pil.alvo(w, (i + n) % N), vB = pil.alvo(w, (i + n + 4) % N)
  const desacel = (vA * vA - vB * vB) / (8 * PASSO)
  let freio = 0, gas = 0
  if (v > vA + 0.1 || (desacel > 0.5 && v > vA - 0.5)) {
    freio = Math.max(0, Math.min(1, Math.max(0, desacel) / (d.freio * G) + P.excesso * (v - vA)))
    // a traseira saindo na freada: alivia (o pneu de trás volta a segurar)
    freio *= Math.max(P.freioMin, 1 - P.soltaFreio * Math.max(0, Math.abs(deriva(c)) * 180 / Math.PI - P.deriva0))
  }
  if (freio <= 0) {
    // aceleração que ainda deixa pneu na frente para a curva
    const axMax = (d.mu * fzF - d.massa * v * v * Math.abs(kappa) * d.b / L / P.frente) * L / (d.massa * d.altura * d.mu)
    const dosa = Math.max(P.gasMin, Math.min(1, 1 - P.cortaGas * Math.max(0, c.ax - axMax)))
    gas = v < vA ? dosa : 0.3
  }
  return { volante, angulo, gas, freio, mao: false }
}
