// Pilotos automáticos da V4, só para os testes: medem se pilotar bem vale tempo.
import { type CarroDef, type Comando, HZ, deriva, estercoMax, velocidade } from "../carro"
import { type Trajeto, centro, curvatura, linhaDeCorrida, perfil } from "../linha"
import { type Pista, PASSO } from "../pista"
export { type Trajeto, centro, curvatura, linhaDeCorrida, perfil }
import { type Mundo, novoMundo, passoMundo, resgatar } from "../mundo"

export interface Piloto { trajeto: Trajeto; alvo: (w: Mundo, i: number) => number }

/**
 * Comando de um piloto: segue o trajeto (perseguição pura, pela direção em que o
 * carro anda, o que já contraesterça na derrapagem) e a velocidade alvo.
 */
export function comandar(w: Mundo, pil: Piloto): Comando {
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

export interface Resultado {
  tempos: number[]   // voltas lançadas (a primeira, saindo parado, fica de fora), valendo ou não
  melhor: number
  invalidas: number  // voltas com as quatro rodas fora ou batida
  erros: string[]    // motivos anunciados, na ordem
  mundo: Mundo
}

/** Corre até fechar `n` voltas lançadas com o piloto. */
export function correr(p: Pista, def: CarroDef, pil: Piloto, n = 2, limite = 400): Resultado {
  const w = novoMundo(p, def)
  const tempos: number[] = []
  let invalidas = 0, linhas = 0, parado = 0
  for (let q = 0; q < limite * HZ && tempos.length < n; q++) {
    const antes = w.voltaIni
    passoMundo(w, comandar(w, pil))
    // preso (no muro, de frente para fora): usa o [R], como o jogador faria
    parado = velocidade(w.carro) < 1.5 ? parado + 1 / HZ : 0
    if (parado > 1.5) { resgatar(w); parado = 0 }
    if (w.voltaIni !== antes) {
      linhas++
      if (linhas >= 3) { tempos.push(w.ultima!); if (!w.ultimaValida) invalidas++ }
    }
  }
  return { tempos, melhor: tempos.length ? Math.min(...tempos) : Infinity, invalidas, erros: w.eventos.map((e) => e.erro), mundo: w }
}
