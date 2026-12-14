// AutoDash V4 — a carroceria por seções (dono, 14/12: "o KITSUNE igual ao carro original de
// formato, detalhes diferentes e marca fictícia, tipo GTA").
//
// A carroceria extrudada (modelo.ts) é o perfil de lado empurrado na largura: um biscoito
// cortado no molde. Vista de cima e de frente ela é um retângulo de cantos chanfrados, e é
// isso que a deixa com cara de brinquedo. Aqui a mesma silhueta de lado (o `perfilCorpo`
// traçado sobre a foto) vira uma série de seções ao longo do comprimento, e cada seção tem
// forma própria:
// - a lateral entra um pouco embaixo (a saia) e o ombro arredonda até o meio do teto do capô;
// - sobre cada roda o para-lama salta para fora (o quadril largo atrás do esportivo);
// - a lataria se abre em arco em volta da roda, em vez de um meio cilindro colado por cima;
// - o bico e a traseira arredondam nas quinas, como o chanfro da extrusão fazia.
// O afinamento da planta, o ombro e o capô fundo entre os para-lamas vêm do moldador
// (feicao.ts), que vale para tudo o que é da lataria, então faróis e adesivos acompanham.
import { BufferGeometry, Float32BufferAttribute } from "three"
import { cortesY } from "./adesivos"
import type { FormaCarro } from "./visual"

/** As medidas da carroceria por seções (FormaCarro.secoes). */
export interface Secoes {
  /** m que o para-lama salta para fora, de cada lado, sobre a roda da frente e a de trás. */
  paraLama: readonly [number, number]
  /** Até onde o para-lama vai, para a frente e para trás do eixo (× o raio do arco). */
  paraLamaComprido: readonly [number, number]
  /** Altura da linha de cintura, em fração da saia até o alto da lataria. */
  cintura: number
  /** Quão quadrado é o ombro: 2 é um quarto de elipse, 4 já é quase uma quina arredondada. */
  ombro: number
  /** Largura na saia, em fração da largura na cintura (a lateral entrando embaixo). */
  saia: number
  /** m que o meio do capô fica abaixo dos para-lamas; negativo, o capô sobe no meio (o domo do muscle car). O moldador aplica (feicao.ts). */
  vale: number
  /** Raio das quinas do bico e da traseira vistas de cima (m; o moldador aplica, feicao.ts). */
  quina: readonly [number, number]
}

/** Um arco de roda: centro (x, y no chassi) e raio da abertura (m). */
export interface Arco { x: number; y: number; r: number }

/** Passo entre seções, em fração do comprimento (além dos cantos do perfil). */
const PASSO = 0.02
/** Pontos de cada meia seção: a saia, a cintura e os do ombro até o meio do teto. */
const OMBRO = 5
/** Anéis do arredondado das pontas (o chanfro da extrusão). */
const PONTA = 3

const liso = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u) }

/** Quanto a lataria salta para fora em `x` (m), pelos para-lamas das duas rodas. */
function salto(s: Secoes, arcos: readonly Arco[], x: number, alarga: number): number {
  let f = 0
  arcos.forEach((a, i) => {
    const comprido = s.paraLamaComprido[i] ?? s.paraLamaComprido[0]
    const u = Math.abs(x - a.x) / (comprido * a.r)
    if (u < 1) f = Math.max(f, ((s.paraLama[i] ?? s.paraLama[0]) + alarga) * (1 - u * u) ** 2)
  })
  return f
}

/**
 * A borda de baixo (`y0`, que sobe até o arco perto da roda) e a linha de cintura (`yb`) da
 * seção em `x`, da saia `sill` ao alto `topo`.
 */
function cintaDaSecao(s: Secoes, arcos: readonly Arco[], x: number, sill: number, topo: number): { y0: number; yb: number } {
  let y0 = sill
  for (const a of arcos) { const dx = x - a.x; if (Math.abs(dx) < a.r) y0 = Math.max(y0, a.y + Math.sqrt(a.r * a.r - dx * dx)) }
  let yb = Math.max(sill + s.cintura * (topo - sill), y0 + 0.02)
  yb = Math.min(yb, topo - 0.03); y0 = Math.min(y0, yb - 0.01)
  return { y0, yb }
}

/**
 * Um ponto do ombro da lataria por seções (antes do moldador), em `x` e na fração `u` (0 no
 * meio, 1 na cintura) da meia largura: onde assentar uma peça que segue a lataria, como o
 * farol deitado no para-lama. Null fora do comprimento.
 */
export function pontoNoOmbro(forma: FormaCarro, s: Secoes, L: number, desloca: number, Wc: number, arcos: readonly Arco[], alarga: number, x: number, u: number): { y: number; z: number } | null {
  const xn = (x - desloca) / L
  const c = cortesY(forma.perfilCorpo, Math.min(0.4999, Math.max(-0.4999, xn)))
  if (!c || Math.abs(xn) > 0.5) return null
  const sill = c[0] - forma.chanfro, topo = c[1] + forma.chanfro, Wh = Wc / 2 + salto(s, arcos, x, alarga)
  const { yb } = cintaDaSecao(s, arcos, x, sill, topo)
  // o mesmo quarto de superelipse da seção: z = Wh·cos^e, y = yb + (topo − yb)·sen^e
  const e = 2 / s.ombro, cos = Math.min(1, Math.max(0, u)) ** (1 / e), sen = Math.sqrt(Math.max(0, 1 - cos * cos))
  return { y: yb + (topo - yb) * sen ** e, z: u * Wh }
}

/** As frações do comprimento onde vai uma seção: o passo e os cantos do perfil de lado. */
function estacoes(forma: FormaCarro): number[] {
  const xs = new Set<number>()
  for (let x = -0.5; x <= 0.5 + 1e-9; x += PASSO) xs.add(Math.round(x * 1e4) / 1e4)
  for (const [x] of forma.perfilCorpo) xs.add(Math.min(0.5, Math.max(-0.5, x)))
  const ord = [...xs].sort((a, b) => a - b), out: number[] = []
  for (const x of ord) if (!out.length || x - out[out.length - 1] > 0.004) out.push(x)
  out[out.length - 1] = 0.5
  return out
}

/**
 * A carroceria por seções, no chassi (x para a frente, centro em `desloca`), do mesmo tamanho
 * que a extrusão teria: de −L/2 − chanfro a L/2 + chanfro e com `Wc` de largura na cintura
 * fora dos para-lamas. `alarga`: o widebody (KITS), que estica o para-lama para fora.
 */
export function carroceriaPorSecoes(forma: FormaCarro, s: Secoes, L: number, desloca: number, Wc: number, arcos: readonly Arco[], alarga = 0): BufferGeometry {
  const CH = forma.chanfro
  const aneis: [number, number, number][][] = []
  const meia = (x: number, sill: number, topo: number, Wh: number) => {
    const { y0, yb } = cintaDaSecao(s, arcos, x, sill, topo)
    const pts: [number, number][] = [[Wh * s.saia, y0], [Wh, yb]]
    for (let j = 1; j <= OMBRO; j++) {
      const th = (j / OMBRO) * Math.PI / 2, e = 2 / s.ombro
      pts.push([Wh * Math.cos(th) ** e, yb + (topo - yb) * Math.sin(th) ** e])
    }
    pts[pts.length - 1][0] = 0
    return pts
  }
  // um anel: a meia seção espelhada, da saia da esquerda por cima até a saia da direita
  const anel = (x: number, pts: [number, number][]): [number, number, number][] => [
    ...pts.map(([z, y]) => [x, y, -z] as [number, number, number]),
    ...pts.slice(0, -1).reverse().map(([z, y]) => [x, y, z] as [number, number, number]),
  ]
  for (const xn of estacoes(forma)) {
    const c = cortesY(forma.perfilCorpo, Math.min(0.4999, Math.max(-0.4999, xn))) ?? cortesY(forma.perfilCorpo, xn)
    if (!c) continue
    const x = desloca + xn * L
    aneis.push(anel(x, meia(x, c[0] - CH, c[1] + CH, Wc / 2 + salto(s, arcos, x, alarga))))
  }
  // as pontas arredondadas: anéis que avançam o chanfro e encolhem para o meio da seção
  const ponta = (base: [number, number, number][], lado: 1 | -1) => {
    const ys = base.map((p) => p[1]), yc = (Math.min(...ys) + Math.max(...ys)) / 2
    const meiaAlt = (Math.max(...ys) - Math.min(...ys)) / 2, meiaLarg = Math.max(...base.map((p) => Math.abs(p[2])))
    const out: [number, number, number][][] = []
    for (let j = 1; j <= PONTA; j++) {
      const fi = (j / PONTA) * Math.PI / 2 * 0.85, entra = CH * (1 - Math.cos(fi))
      const ky = Math.max(0, 1 - entra / meiaAlt), kz = Math.max(0, 1 - entra / meiaLarg)
      out.push(base.map(([x, y, z]) => [x + lado * CH * Math.sin(fi), yc + (y - yc) * ky, z * kz]))
    }
    return out
  }
  const todos = [...ponta(aneis[0], -1).reverse(), ...aneis, ...ponta(aneis[aneis.length - 1], 1)]

  const n = todos[0].length, pos: number[] = [], idx: number[] = []
  for (const a of todos) for (const p of a) pos.push(...p)
  for (let k = 0; k + 1 < todos.length; k++) for (let i = 0; i + 1 < n; i++) {
    const a = k * n + i, b = a + 1, c = a + n, d = c + 1
    idx.push(a, b, c, b, d, c)
  }
  // as tampas das pontas (um leque do meio): a da frente olha para +x, a de trás para −x
  for (const [k, lado] of [[todos.length - 1, 1], [0, -1]] as const) {
    const a = todos[k], m = pos.length / 3
    pos.push(a[0][0], a.reduce((t, p) => t + p[1], 0) / n, 0)
    for (let i = 0; i < n; i++) {
      const p = k * n + i, q = k * n + ((i + 1) % n)
      if (lado > 0) idx.push(m, p, q); else idx.push(m, q, p)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new Float32BufferAttribute(pos, 3))
  // uv vazio: as outras peças da lataria têm, e só se juntam malhas com os mesmos atributos
  g.setAttribute("uv", new Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/**
 * As quinas arredondadas do bico e da traseira (Secoes.quina): o fator da largura em `xm` (m
 * do centro do perfil), para quem tem meia largura `meia`. Vale para tudo o que é da lataria
 * (faróis e lanternas encolhem junto com a ponta e ficam nela).
 */
export function quinaDaPonta(forma: FormaCarro, L: number, xm: number, meia: number): number {
  const s = forma.secoes
  if (!s || meia <= 0) return 1
  const fim = L / 2 + forma.chanfro
  let k = 1
  for (const [lado, r] of [[1, s.quina[0]], [-1, s.quina[1]]] as const) {
    const d = lado * xm - (fim - r)
    if (r > 0 && d > 0) { const u = Math.min(1, d / r); k = Math.min(k, 1 - (r / meia) * (1 - Math.sqrt(1 - u * u))) }
  }
  return k
}

/** Onde começa o para-brisa (fração do comprimento), por forma: o moldador pergunta a cada vértice. */
const paraBrisa = new WeakMap<FormaCarro, number>()

/** O capô fundo entre os para-lamas (Secoes.vale): quanto `y` desce, em m. */
export function valeDoCapo(forma: FormaCarro, xn: number, y: number, zRel: number): number {
  const s = forma.secoes
  if (!s || s.vale === 0) return 0
  // só na frente do para-brisa (a cabine pousa no resto) e só perto do alto da lataria
  let xPara = paraBrisa.get(forma)
  if (xPara === undefined) { xPara = Math.max(...forma.perfilCabine.map((p) => p[0])); paraBrisa.set(forma, xPara) }
  const naFrente = liso((xn - xPara) / 0.05)
  if (naFrente <= 0) return 0
  const c = cortesY(forma.perfilCorpo, Math.min(0.4999, Math.max(-0.4999, xn)))
  if (!c) return 0
  const topo = c[1] + forma.chanfro, alto = liso((y - (topo - 0.14)) / 0.14)
  const u = Math.abs(zRel) / 0.62, sino = u < 1 ? (1 - u * u) ** 2 : 0
  return s.vale * naFrente * alto * sino
}
