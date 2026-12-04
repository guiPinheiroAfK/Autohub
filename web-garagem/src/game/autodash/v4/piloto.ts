// AutoDash V4 — piloto automático: segue um trajeto numa velocidade alvo.
//
// Nasceu nos testes (medir se pilotar bem vale tempo) e veio para o jogo para guiar os
// rivais. Perseguição pura pela direção em que o carro anda (isso já contraesterça na
// derrapagem) e um alvo de velocidade por trecho, com freio proporcional ao excesso.
import { type Carro, type Comando, deriva, estercoMax, velocidade } from "./carro"
import type { Trajeto } from "./linha"
import { PASSO, type Projecao } from "./pista"

/** O que o piloto precisa ver: o carro e onde ele está na pista. */
export interface Pilotado { carro: Carro; proj: Projecao }

export interface Piloto { trajeto: Trajeto; alvo: (w: Pilotado, i: number) => number }

/** Comando do piloto neste passo. */
export function comandar(w: Pilotado, pil: Piloto): Comando {
  const c = w.carro, v = velocidade(c), t = pil.trajeto, N = t.x.length
  const L = c.def.a + c.def.b
  const ver = 4 + 0.3 * v
  const j = (w.proj.i + Math.round(ver / PASSO)) % N
  const rumoVel = c.psi + deriva(c)
  const ang = Math.atan2(t.y[j] - c.y, t.x[j] - c.x) - rumoVel
  const a = Math.atan2(Math.sin(ang), Math.cos(ang))
  const kappa = 2 * Math.sin(a) / ver
  const delta = Math.atan(L * kappa) + deriva(c)
  const volante = delta / estercoMax(c.def, Math.max(c.vx, 0))
  const vAlvo = pil.alvo(w, (w.proj.i + Math.round(Math.max(2, v * 0.12) / PASSO)) % N)
  const freio = v > vAlvo + 0.3 ? Math.min(1, (v - vAlvo) / 2.5) : 0
  return { volante: Math.max(-1, Math.min(1, volante)), gas: freio > 0 ? 0 : v < vAlvo ? 1 : 0.3, freio, mao: false }
}
