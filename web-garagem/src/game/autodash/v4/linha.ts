// AutoDash V4 — linha de corrida e velocidade alvo em cada metro da pista.
// Os pilotos automáticos dos testes correm nela, e o jogo a desenha na pista com a
// cor da freada (render3d.ts), para quem joga ver onde frear.
import { type CarroDef, G, aderencia } from "./carro"
import { forcaMaxMotor } from "./motor"
import { type Pista, PASSO, pontoLateral } from "./pista"

/** Pontos do trajeto, um por amostra da pista, e o relevo dela (sem relevo, plano). */
export interface Trajeto { x: Float64Array; y: Float64Array; n: Float64Array; inclina?: Float64Array; kv?: Float64Array }

const relevoDe = (p: Pista) => (p.plana ? {} : { inclina: p.inclina, kv: p.kv })

/** Linha central (deslocamento zero). */
export function centro(p: Pista): Trajeto {
  return { x: Float64Array.from(p.x), y: Float64Array.from(p.y), n: new Float64Array(p.n), ...relevoDe(p) }
}

/**
 * Linha de corrida de menor curvatura: a que deixa passar mais rápido em cada curva.
 * Abre na entrada, toca a tangência e abre na saída, e numa sequência de curvas acha o
 * meio-termo entre elas.
 *
 * Até 05/12 era um elástico (cada ponto ia para o meio dos vizinhos), que acha o caminho
 * mais curto, não o mais aberto: na Chicane do Mirante e na Esquina a linha ficava com
 * raio menor que o da própria pista, e o piloto a 92% passava a 76 e 98 km/h onde o dono
 * passou a 127–155 e 131–161 (relatorios/voltas-2026-12-05.md). Agora cada ponto anda de
 * lado para igualar a curvatura à dos vizinhos (Gauss-Seidel em Σcurvatura²), do grosso
 * (um ponto a cada 32 m) para o fino (a cada 2 m), preso a `margem` m da borda. O
 * piloto antigo seguia a linha com ~1,5 m de folga para dentro, e 1,8 m de margem deixava
 * o carro com as rodas no máximo na zebra; o de hoje (piloto.ts) fica a ~1 m dela.
 */
export function linhaDeCorrida(p: Pista, margem = 1.8): Trajeto {
  const lim = p.meia - margem, N = p.n
  const n = new Float64Array(N)
  for (const h of [32, 16, 8, 4, 2]) {
    const M = Math.round(N / h), idx = Int32Array.from({ length: M }, (_, m) => Math.round((m * N) / M) % N)
    const nn = Float64Array.from(idx, (i) => n[i])
    const px = new Float64Array(M), py = new Float64Array(M)
    // seno e cosseno do rumo uma vez só: são ~2 milhões de contas por pista, e montar o jogo
    // esperava por elas (12/12)
    const sn = Float64Array.from(idx, (i) => Math.sin(p.rumo[i])), cs = Float64Array.from(idx, (i) => Math.cos(p.rumo[i]))
    const pos = (m: number) => { px[m] = p.x[idx[m]] - sn[m] * nn[m]; py[m] = p.y[idx[m]] + cs[m] * nn[m] }
    for (let m = 0; m < M; m++) pos(m)
    // d: quanto o ponto está à esquerda do meio dos vizinhos (curvatura ≈ 2d/h²)
    const d = (m: number) => {
      const a = m ? m - 1 : M - 1, b = m + 1 < M ? m + 1 : 0
      return -(px[m] - (px[a] + px[b]) / 2) * sn[m] + (py[m] - (py[a] + py[b]) / 2) * cs[m]
    }
    for (let it = 0; it < 300; it++) {
      for (let m = 0; m < M; m++) {
        // mover o ponto 1 m de lado muda o seu d em 1 m e o dos vizinhos em -1/2 m
        const passo = -(d(m) - (d(m ? m - 1 : M - 1) + d(m + 1 < M ? m + 1 : 0)) / 2) / 1.5
        nn[m] = Math.max(-lim, Math.min(lim, nn[m] + passo))
        pos(m)
      }
    }
    // de volta para todas as amostras, interpolando
    for (let m = 0; m < M; m++) {
      const i0 = idx[m], i1 = m + 1 < M ? idx[m + 1] : N, a = nn[m], b = nn[(m + 1) % M]
      for (let i = i0; i < i1; i++) n[i] = a + (b - a) * (i - i0) / (i1 - i0)
    }
  }
  const x = new Float64Array(N), y = new Float64Array(N)
  for (let i = 0; i < N; i++) { const q = pontoLateral(p, i, n[i]); x[i] = q.x; y[i] = q.y }
  return { x, y, n, ...relevoDe(p) }
}

const linhas = new WeakMap<Pista, Trajeto>()
const perfis = new WeakMap<Trajeto, WeakMap<CarroDef, Map<number, Float64Array>>>()

/**
 * A linha de corrida da pista (margem padrão), calculada uma vez por pista: recomeçar
 * chamava `linhaDeCorrida` de novo e travava ~100 ms. É compartilhada (rivais e desenho):
 * não mexer nos arrays.
 */
export function linhaGuardada(p: Pista): Trajeto {
  let t = linhas.get(p)
  if (!t) { t = linhaDeCorrida(p); linhas.set(p, t) }
  return t
}

/** `perfil` guardado por trajeto, carro e fator (só sem `freada`). Compartilhado também. */
export function perfilGuardado(t: Trajeto, def: CarroDef, fator: number): Float64Array {
  let porDef = perfis.get(t)
  if (!porDef) { porDef = new WeakMap(); perfis.set(t, porDef) }
  let porFator = porDef.get(def)
  if (!porFator) { porFator = new Map(); porDef.set(def, porFator) }
  let v = porFator.get(fator)
  if (!v) { v = perfil(t, def, { fator }); porFator.set(fator, v) }
  return v
}

/**
 * Meia corda (amostras) da curvatura que o perfil e o piloto usam. Com 3 a linha mostrava
 * picos a cada poucos metros (a pista e a linha são feitas de pontos), e o perfil freava
 * por eles: na Esquina da Serra o pneu ficava em 40–90% do limite. Com 8 (corda de 16 m)
 * a curvatura de um arco continua exata e o ruído some (PROTOTIPO-V4.md, C1).
 */
export const K_CURVA = 8

/**
 * Quanto da aderência a freada do perfil usa. Em linha reta o carro freia ~95% do que o
 * pneu dá (o ABS de trás corta em 80%; o CARCARÁ a 250 km/h, ~81%), e entrando na curva
 * menos. Com 100% o piloto chegava rápido demais e rodava na descida para o Gancho; com
 * 95% o CARCARÁ ainda roda; 85% deixa margem (medido nos três carros e nas duas pistas).
 */
export const FREADA = 0.85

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
 * passagens para frente (aceleração do motor) e para trás (`FREADA` do que o pneu dá,
 * ou `freada` m/s² na reta, que cai junto com o que a curva já usa). `freada` mexe só no
 * ponto de freada. A curvatura é a de corda `K_CURVA`.
 * Com relevo, o pneu segura mais no vale e menos na crista (peso aparente 1 + v²·kv/g),
 * a subida come motor e ajuda a frear, e a descida o contrário.
 */
/**
 * `semMotor`: o perfil só com o pneu (curvas, freadas e a tração), sem o teto do motor e do
 * arrasto. O piloto vai de pé no fundo até a freada: assim o DRS e o híbrido aparecem no tempo
 * (demonstracao.ts), em vez de o piloto tirar o pé na velocidade do carro sem eles.
 */
export function perfil(t: Trajeto, def: CarroDef, opt: { fator?: number; freada?: number; semMotor?: boolean } = {}): Float64Array {
  const N = t.x.length, fator = opt.fator ?? 0.92
  const kvs = t.kv, inc = t.inclina
  const carga = (vv: number, i: number) => (kvs ? Math.max(0.15, 1 + vv * vv * kvs[i] / G) : 1)
  const rampa = (i: number) => (inc ? G * inc[i] : 0) // m/s² que a subida tira (a descida dá)
  // a asa dá mais aderência quanto mais rápido
  const aMaxEm = (vv: number, i: number) => aderencia(def, vv, carga(vv, i)) * fator
  const v = new Float64Array(N)
  const k = new Float64Array(N)
  for (let i = 0; i < N; i++) {
    k[i] = Math.abs(curvatura(t, i, K_CURVA))
    let vv = Math.sqrt(aMaxEm(0, i) / Math.max(k[i], 1e-6))
    for (let it = 0; it < 6; it++) vv = Math.min(95, Math.sqrt(aMaxEm(vv, i) / Math.max(k[i], 1e-6)))
    v[i] = vv
  }
  const lateral = (vv: number, i: number) => vv * vv * k[i]
  for (let volta = 0; volta < 2; volta++) {
    for (let j = 0; j < N; j++) { // acelerando
      const i = (j + 1) % N, a = j
      const aMax = aMaxEm(v[a], a)
      const sobra = Math.sqrt(Math.max(0, aMax * aMax - lateral(v[a], a) ** 2))
      const motor = opt.semMotor ? Infinity : forcaMaxMotor(def.motor, v[a]) / def.massa - 0.6 * def.cda * v[a] * v[a] / def.massa
      v[i] = Math.min(v[i], Math.sqrt(Math.max(0, v[a] * v[a] + 2 * PASSO * (Math.max(0, Math.min(sobra, motor)) - rampa(a)))))
    }
    for (let j = N - 1; j >= 0; j--) { // freando de trás para frente
      const i = j, b = (j + 1) % N
      const aMax = aMaxEm(v[b], b)
      const sobra = Math.sqrt(Math.max(0, aMax * aMax - lateral(v[b], b) ** 2))
      // `freada` acima do que o pneu dá = freia tarde demais (a curva não deixa)
      const desacel = opt.freada === undefined ? sobra * FREADA : opt.freada * (sobra / aMax)
      v[i] = Math.min(v[i], Math.sqrt(v[b] * v[b] + 2 * PASSO * Math.max(0, desacel + rampa(b))))
    }
  }
  return v
}
