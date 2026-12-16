// AutoDash V4 — o carro amassado no 3D (lote 3, dono 09/12: "amassado no 3D: sim, e os bots
// também"). Só desenho: a física do dano está em dano.ts.
//
// Cada zona do dano empurra os vértices da lataria daquele lado para dentro: a frente encolhe
// o bico e afunda o capô, a traseira o porta-malas, e os lados ganham mossas ao longo da
// porta. Um ruído pela posição de cada vértice deixa o amassado irregular (metal dobrado, não
// um corte reto), e vértices na mesma posição andam juntos, então a malha não racha.
// Só refaz quando o dano muda de verdade (em passos de 5%), e guarda a posição original.
import type { BufferAttribute, Group, Mesh } from "three"
import type { Dano, ZonaDano } from "./dano"

export const AMASSADO = {
  /** m que o bico (ou a traseira) encolhe com a zona destruída. */
  bico: 0.8,
  /** m do comprimento que a batida de frente (ou de trás) alcança. */
  alcance: 1.2,
  /** Fração do encolhimento que o capô afunda. */
  afunda: 0.35,
  /** m que a porta entra com o lado destruído. */
  lado: 0.4,
  /** Quanto o ruído varia o amassado (0 liso, 1 todo irregular). */
  ruido: 0.7,
  /** m que o metal enruga para cima e para baixo onde amassou. */
  enruga: 0.1,
}

/** Ruído fixo pela posição (o mesmo vértice repetido em faces vizinhas dá o mesmo valor). */
function ruido(x: number, y: number, z: number): number {
  const h = Math.sin(Math.round(x * 12) * 12.9898 + Math.round(y * 12) * 78.233 + Math.round(z * 12) * 37.719) * 43758.5453
  return h - Math.floor(h)
}

/** Ondas ao longo da porta: mossas, não uma parede reta empurrada. */
const mossa = (x: number) => 0.55 + 0.45 * Math.sin(x * 3.1 + 1.3) * Math.sin(x * 1.7)

interface Original { pos: Float32Array; normal: Float32Array | null }

/**
 * Amassa a lataria do carro `g` (montarCarro) pelo dano `d`; sem dano, volta ao original.
 * Frente é +x, a esquerda da física é -z (como no resto do desenho).
 */
export function amassarCarro(g: Group, d: Dano | undefined) {
  // a raiz faz a batida média já aparecer (uma pancada de 50 km/h é meia zona); a cicatriz que o
  // box deixa (`resto`) aparece pela metade: o carro volta consertado, mas não novo
  const zona = (z: ZonaDano) => (d ? Math.sqrt(Math.max(0, d[z] - 0.5 * (d.resto?.[z] ?? 0))) : 0)
  const f = zona("frente"), t = zona("traseira"), e = zona("esquerda"), di = zona("direita")
  const passo = (v: number) => Math.round(v * 20)
  const chave = `${passo(f)},${passo(t)},${passo(e)},${passo(di)}`
  if ((g.userData.amassado ?? "0,0,0,0") === chave) return
  g.userData.amassado = chave
  // só as malhas: a asa é um grupo (a equipe do box tira e põe) e não amassa
  const malhas = ((g.userData.carroceria as Mesh[] | undefined) ?? []).filter((m) => m.isMesh)
  // o tamanho da lataria (uma vez): de onde a onde vai cada zona
  let caixa = g.userData.caixaLataria as { x0: number; x1: number; z: number } | undefined
  if (!caixa) {
    let x0 = Infinity, x1 = -Infinity, z = 0
    for (const m of malhas) {
      m.geometry.computeBoundingBox()
      const b = m.geometry.boundingBox!
      x0 = Math.min(x0, b.min.x); x1 = Math.max(x1, b.max.x); z = Math.max(z, -b.min.z, b.max.z)
    }
    caixa = { x0, x1, z }
    g.userData.caixaLataria = caixa
  }
  const A = AMASSADO
  for (const m of malhas) {
    const geo = m.geometry, pos = geo.getAttribute("position") as BufferAttribute, nor = geo.getAttribute("normal") as BufferAttribute | undefined
    let orig = geo.userData.original as Original | undefined
    if (!orig) { orig = { pos: Float32Array.from(pos.array as Float32Array), normal: nor ? Float32Array.from(nor.array as Float32Array) : null }; geo.userData.original = orig }
    const O = orig.pos, P = pos.array as Float32Array
    for (let k = 0; k < O.length; k += 3) {
      const x = O[k], y = O[k + 1], z = O[k + 2]
      const r = 1 - A.ruido + A.ruido * 2 * ruido(x, y, z)
      let dx = 0, dy = 0, dz = 0
      // frente: o bico encolhe mais na ponta, e o capô afunda
      const uf = Math.min(1, Math.max(0, (x - (caixa.x1 - A.alcance)) / A.alcance))
      if (f > 0 && uf > 0) { const q = f * uf * uf * r; dx -= A.bico * q; dy -= A.bico * A.afunda * q * Math.min(1, y) }
      const ut = Math.min(1, Math.max(0, ((caixa.x0 + A.alcance) - x) / A.alcance))
      if (t > 0 && ut > 0) { const q = t * ut * ut * r; dx += A.bico * q; dy -= A.bico * A.afunda * 0.6 * q * Math.min(1, y) }
      // lados: só o que está perto da porta daquele lado entra
      const borda = Math.abs(z) / caixa.z, v = Math.max(0, (borda - 0.55) / 0.45)
      if (v > 0) {
        const lado = z < 0 ? e : di
        if (lado > 0) dz += -Math.sign(z) * A.lado * lado * v * v * mossa(x) * r
      }
      // o metal enruga onde amassou (sobe e desce pelo ruído, não só encolhe)
      const amassou = Math.min(1, Math.abs(dx) / A.bico + Math.abs(dz) / A.lado)
      dy += (ruido(z, x, y) - 0.5) * 2 * A.enruga * amassou
      P[k] = x + dx; P[k + 1] = y + dy; P[k + 2] = z + dz
    }
    pos.needsUpdate = true
    // a lataria amassada pega a luz em facetas (é o que faz parecer metal dobrado); inteira, volta
    // às normais lisas de fábrica
    if (nor && orig.normal) {
      if (chave === "0,0,0,0") (nor.array as Float32Array).set(orig.normal)
      else geo.computeVertexNormals()
      nor.needsUpdate = true
    }
    geo.computeBoundingSphere()
  }
}
