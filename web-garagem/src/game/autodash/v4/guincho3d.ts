// AutoDash V4 — o caminhão do guincho (lote 3, dono 09/12: "sai de guincho, tem que ficar uns
// 15 s esperando um guincho vir por fora e pegar ele"). Só desenho: quem decide que o carro
// quebrou e quando sai da prova é o jogo (dano.ts, jogo.ts `GUINCHO`).
//
// O caminhão vem por fora do muro, do lado em que o carro parou, entra até ficar à frente
// dele, recolhe o carro na prancha e vai embora por fora. Tudo pelo tempo desde que o carro
// quebrou, então o mesmo roteiro serve ao jogador e aos rivais.
import { BoxGeometry, type BufferGeometry, CylinderGeometry, Group, Mesh, MeshLambertMaterial } from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { type Pista, pontoLateral } from "./pista"

export const GUINCHO_3D = {
  /** s até chegar por fora ao lado do carro, até ficar à frente dele, e até levantar o carro. */
  chega: 9, encosta: 12.5, levanta: 15,
  /** s em que vai embora e some. */
  some: 28,
  /** m antes do carro em que ele aparece, e m além do muro por onde anda. */
  vemDe: 110, fora: 7,
  /** m à frente do carro em que para para recolher (a prancha fica sobre o carro). */
  frente: 4.2,
  /** Altura da prancha (m) e onde o carro fica nela (m atrás do centro do caminhão). */
  prancha: 1.05, carroAtras: 1.6,
}

/** O caminhão: cabine laranja com o giroflex, prancha inclinada e seis rodas. */
export function montarGuincho(): Group {
  const g = new Group()
  const peca = (geo: BufferGeometry, x: number, y: number, z: number) => geo.translate(x, y, z)
  // frente do caminhão é +x, como os carros
  const cabine = mergeGeometries([peca(new BoxGeometry(2.0, 1.9, 2.3), 2.6, 1.55, 0), peca(new BoxGeometry(0.6, 0.6, 2.2), 3.8, 0.95, 0)])!
  const prancha = mergeGeometries([peca(new BoxGeometry(5.4, 0.18, 2.4), -1.0, GUINCHO_3D.prancha - 0.1, 0), peca(new BoxGeometry(6.6, 0.4, 1.2), 0, 0.75, 0)])!
  const vidro = peca(new BoxGeometry(0.05, 0.75, 1.9), 3.61, 1.95, 0)
  const giroflex = peca(new BoxGeometry(0.35, 0.2, 1.4), 2.6, 2.6, 0)
  const rodas = mergeGeometries([2.7, -1.2, -2.5].flatMap((x) => [-1, 1].map((s) => peca(new CylinderGeometry(0.5, 0.5, 0.35, 12).rotateX(Math.PI / 2), x, 0.5, s * 1.05))))!
  g.add(new Mesh(cabine, new MeshLambertMaterial({ color: 0xf97316 })))
  g.add(new Mesh(prancha, new MeshLambertMaterial({ color: 0x3f444c })))
  g.add(new Mesh(vidro, new MeshLambertMaterial({ color: 0x1e293b })))
  g.add(new Mesh(giroflex, new MeshLambertMaterial({ color: 0xfbbf24, emissive: 0xf59e0b })))
  g.add(new Mesh(rodas, new MeshLambertMaterial({ color: 0x111111 })))
  g.userData.giroflex = g.children[3]
  return g
}

/** Onde o carro quebrou (o roteiro do caminhão parte dele). */
export interface Quebra { x: number; y: number; psi: number; i: number; s: number; lado: number }

export interface PoseGuincho {
  x: number; y: number; psi: number; i: number
  /** O carro já está na prancha. */
  levou: boolean
  /** O caminhão já foi embora. */
  sumiu: boolean
}

const suave = (u: number) => { const v = Math.min(1, Math.max(0, u)); return v * v * (3 - 2 * v) }

/**
 * A pose do caminhão `t` s depois de o carro quebrar em `q`. Anda pela faixa de fora do muro
 * (do lado do carro), entra até ficar à frente do carro, e sai de novo para fora.
 */
export function poseDoGuincho(p: Pista, q: Quebra, t: number): PoseGuincho {
  const G = GUINCHO_3D, passo = p.comprimento / p.n
  const ladoFora = (Math.sign(q.lado) || 1) * (p.muro + G.fora)
  let s: number, lado: number
  if (t < G.chega) { s = q.s - G.vemDe * (1 - suave(t / G.chega)) + G.frente * suave(t / G.chega); lado = ladoFora }
  else if (t < G.encosta) { s = q.s + G.frente; lado = ladoFora + (q.lado - ladoFora) * suave((t - G.chega) / (G.encosta - G.chega)) }
  else if (t < G.levanta + 2) { s = q.s + G.frente; lado = q.lado }
  else { const u = (t - G.levanta - 2) / (G.some - G.levanta - 2); s = q.s + G.frente + u * 120; lado = q.lado + (ladoFora - q.lado) * suave(u * 3) }
  const i = ((Math.round(s / passo) % p.n) + p.n) % p.n
  const pt = pontoLateral(p, i, lado)
  return { x: pt.x, y: pt.y, psi: p.rumo[i], i, levou: t >= G.levanta, sumiu: t >= G.some }
}
