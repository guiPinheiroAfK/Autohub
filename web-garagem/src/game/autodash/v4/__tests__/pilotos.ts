// Pilotos automáticos da V4, só para os testes: medem se pilotar bem vale tempo.
import { forcaMaxMotor } from "../motor"
import { type CarroDef, type Comando, G, HZ, deriva, estercoMax, velocidade } from "../carro"
import { type Pista, PASSO, pontoLateral } from "../pista"
import { type Mundo, novoMundo, passoMundo, resgatar } from "../mundo"

export interface Trajeto { x: Float64Array; y: Float64Array; n: Float64Array }

/** Linha central (deslocamento zero). */
export function centro(p: Pista): Trajeto {
  return { x: Float64Array.from(p.x), y: Float64Array.from(p.y), n: new Float64Array(p.n) }
}

/**
 * Linha de corrida aproximada por elástico: cada ponto anda para o meio dos
 * vizinhos (tira curvatura) e fica preso à pista. Resultado perto da linha de
 * menor curvatura: abre na entrada, toca a tangência e abre na saída.
 */
export function linhaDeCorrida(p: Pista, margem = 1.4): Trajeto {
  const lim = p.meia - margem, N = p.n
  const n = new Float64Array(N)
  const ponto = (i: number) => pontoLateral(p, i, n[((i % N) + N) % N])
  for (const k of [40, 20, 10, 5, 2]) {
    for (let it = 0; it < 150; it++) {
      for (let i = 0; i < N; i++) {
        const a = ponto(i - k), b = ponto(i + k)
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2
        const h = p.rumo[i]
        // quanto o meio dos vizinhos está à esquerda da linha central neste ponto
        const alvo = -(mx - p.x[i]) * Math.sin(h) + (my - p.y[i]) * Math.cos(h)
        n[i] = Math.max(-lim, Math.min(lim, n[i] + (alvo - n[i]) * 0.5))
      }
    }
  }
  const x = new Float64Array(N), y = new Float64Array(N)
  for (let i = 0; i < N; i++) { const q = pontoLateral(p, i, n[i]); x[i] = q.x; y[i] = q.y }
  return { x, y, n }
}

/** Curvatura do trajeto (1/m) pelos três pontos em volta. */
export function curvatura(t: Trajeto, i: number, k = 3): number {
  const N = t.x.length, a = (i - k + N) % N, c = (i + k) % N
  const ax = t.x[a], ay = t.y[a], bx = t.x[i], by = t.y[i], cx = t.x[c], cy = t.y[c]
  const cruz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
  const dab = Math.hypot(bx - ax, by - ay), dbc = Math.hypot(cx - bx, cy - by), dca = Math.hypot(ax - cx, ay - cy)
  return 2 * cruz / Math.max(dab * dbc * dca, 1e-9)
}

/**
 * Velocidade alvo em cada ponto: o limite da curva (μ·g·fator / κ), e as
 * passagens para frente (aceleração do motor) e para trás (freada de `freada` m/s²
 * na reta, que cai junto com o que a curva já usa). `freada` mexe só no ponto de freada.
 */
export function perfil(t: Trajeto, def: CarroDef, opt: { fator?: number; freada?: number } = {}): Float64Array {
  const N = t.x.length, fator = opt.fator ?? 0.92, aMax = def.mu * G * fator
  const v = new Float64Array(N)
  const k = new Float64Array(N)
  for (let i = 0; i < N; i++) { k[i] = Math.abs(curvatura(t, i)); v[i] = Math.min(95, Math.sqrt(aMax / Math.max(k[i], 1e-6))) }
  const lateral = (vv: number, i: number) => vv * vv * k[i]
  for (let volta = 0; volta < 2; volta++) {
    for (let j = 0; j < N; j++) { // acelerando
      const i = (j + 1) % N, a = j
      const sobra = Math.sqrt(Math.max(0, aMax * aMax - lateral(v[a], a) ** 2))
      const motor = forcaMaxMotor(def.motor, v[a]) / def.massa - 0.6 * def.cda * v[a] * v[a] / def.massa
      v[i] = Math.min(v[i], Math.sqrt(v[a] * v[a] + 2 * PASSO * Math.max(0, Math.min(sobra, motor))))
    }
    for (let j = N - 1; j >= 0; j--) { // freando de trás para frente
      const i = j, b = (j + 1) % N
      const sobra = Math.sqrt(Math.max(0, aMax * aMax - lateral(v[b], b) ** 2))
      // `freada` acima do que o pneu dá = freia tarde demais (a curva não deixa)
      const desacel = opt.freada === undefined ? sobra : opt.freada * (sobra / aMax)
      v[i] = Math.min(v[i], Math.sqrt(v[b] * v[b] + 2 * PASSO * desacel))
    }
  }
  return v
}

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
