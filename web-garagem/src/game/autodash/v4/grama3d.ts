// AutoDash V4 — os tufos de grama (dono, 28/12: "a grama também poderia ter um up de qualidade").
// No Médio e no Alto, na grama entre a pista e o muro e logo depois dele: touceiras de folhas
// (seis folhas em leque, o pé escuro e a ponta clara), em grupos de duas a cinco, cada uma
// num tom. Só desenho, em blocos pelo chão (cenario-cidade.ts `emBlocos`): os blocos fora da
// câmera não vão para a placa. No Baixo e na neve não há tufo.
import { BufferAttribute, BufferGeometry, DoubleSide, Matrix4, MeshLambertMaterial, Object3D, type Scene } from "three"
import type { Altura } from "./cenario-pecas"
import { emBlocos } from "./cenario-cidade"
import type { Clima } from "./clima"
import type { NivelGrafico } from "./graficos"
import { temCalcada } from "./mundo"
import { naPitLane } from "./pit"
import { type Pista, pontoLateral } from "./pista"

export const TUFOS = {
  /** Grupos de touceiras por metro de pista, de cada lado. */
  porMetro: { medio: 0.45, alto: 1.0 } as Record<Exclude<NivelGrafico, "baixo">, number>,
  /** Touceiras por grupo (de, até) e o raio do grupo (m). */
  grupo: [3, 6] as const, raio: 0.6,
  /** Onde nascem: m além da beira do asfalto (dentro do muro) e m além do muro (fora). */
  dentro: 1.4, fora: [0.8, 14] as const,
  /** Altura das folhas (m), de, até. */
  alto: [0.3, 0.55] as const,
}

/**
 * Os tufos dos outros biomas (dono, 28/12: "melhorar a qualidade do terreno dos outros biomas;
 * quanto mais imersivo melhor"): o capim da restinga no Litoral e o capim seco da caatinga no
 * Sertão, que só verdeja na chuva. `densidade`: fração da da grama (o Sertão é ralo).
 */
export const TUFOS_DO_BIOMA = {
  restinga: { densidade: 0.8, tom: { verao: [0x4a6e2a, 0xb8c46a], primavera: [0x4a742c, 0xc0d070], outono: [0x6a6a34, 0xd6c27a], inverno: [0x5e6440, 0xc4b88a] } },
  terra: { densidade: 0.45, tom: { verao: [0x7a5a34, 0xd8bd7c], primavera: [0x6a6a34, 0xc8c070], outono: [0x80603a, 0xdcc084], inverno: [0x76603e, 0xcdb88a] }, chuva: [0x3e6a26, 0x9cc85a] },
} as const satisfies Record<string, { densidade: number; tom: Record<Clima["estacao"], readonly [number, number]>; chuva?: readonly [number, number] }>

/** O tom da folha por estação: o pé e a ponta. */
const TOM: Record<Clima["estacao"], [number, number]> = {
  verao: [0x3c7a2a, 0xa6d86a], primavera: [0x40822c, 0xb0e070], outono: [0x6a6a2c, 0xcfc06a], inverno: [0x55603e, 0xa8b088],
}

function sorteio(semente: number) {
  let s = semente >>> 0 || 1
  return () => ((s = (s * 16807) % 2147483647) / 2147483647)
}

/** Uma touceira de 1 m de alto: seis folhas largas em leque, cada uma um triângulo, o pé escuro e a ponta clara. */
function touceira([pe, ponta]: [number, number]): BufferGeometry {
  const pos: number[] = [], cor: number[] = []
  const rgb = (c: number) => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255]
  const cp = rgb(pe), cq = rgb(ponta)
  for (let k = 0; k < 6; k++) {
    const a = k * 2.4, w = 0.11, inc = 0.35 + (k % 3) * 0.12, h = 0.75 + (k % 2) * 0.25
    const ca = Math.cos(a), sa = Math.sin(a)
    // a base em volta do pé, a ponta caída para fora
    pos.push(-sa * w, 0, ca * w, sa * w, 0, -ca * w, ca * inc * h, h, sa * inc * h)
    cor.push(...cp, ...cp, ...cq)
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute("color", new BufferAttribute(new Float32Array(cor), 3))
  g.computeVertexNormals()
  return g
}

/** Planta os tufos em volta da pista. `evitar`: onde já há alguma coisa no chão. */
export function plantarTufos(s: Scene, p: Pista, c: Clima, alt: Altura, evitar: (x: number, y: number) => boolean, nivel: NivelGrafico, chao: "grama" | "restinga" | "terra" = "grama") {
  if (nivel === "baixo" || c.tempo === "neve" || temCalcada(p)) return
  const bioma = chao === "grama" ? null : TUFOS_DO_BIOMA[chao]
  const tom: [number, number] = bioma ? [...((chao === "terra" && c.tempo === "chuva" ? TUFOS_DO_BIOMA.terra.chuva : bioma.tom[c.estacao]))] : TOM[c.estacao]
  const rnd = sorteio(4021 + p.n), T = TUFOS, passo = p.comprimento / p.n
  const n = Math.round(p.comprimento * T.porMetro[nivel] * (bioma?.densidade ?? 1))
  const longe = (x: number, y: number, folga: number) => { for (let j = 0; j < p.n; j += 4) if ((p.x[j] - x) ** 2 + (p.y[j] - y) ** 2 < folga * folga) return false; return true }
  const itens: { m: Matrix4; cor: number }[] = [], o = new Object3D()
  for (let k = 0; k < n * 2; k++) {
    const i = Math.floor(rnd() * p.n), lado = k % 2 ? 1 : -1
    // dentro do muro (na grama da área de escape, se não for brita) ou fora dele
    const dentro = rnd() < 0.55
    const d = dentro ? p.meia + T.dentro + rnd() * Math.max(0, p.muro - 0.5 - p.meia - T.dentro) : p.muro + T.fora[0] + rnd() * (T.fora[1] - T.fora[0])
    if (dentro && ((p.brita[i] !== 0 && lado === p.brita[i]) || (p.escape[i] !== 0 && lado === p.escape[i]))) continue
    if (p.pit && naPitLane(p.pit, i * passo, lado * d)) continue
    const q = pontoLateral(p, i, lado * d)
    if (evitar(q.x, q.y) || !longe(q.x, q.y, (dentro ? p.meia + T.dentro : p.muro + T.fora[0]) - 0.2)) continue
    const em = T.grupo[0] + Math.floor(rnd() * (T.grupo[1] - T.grupo[0] + 1))
    for (let t = 0; t < em; t++) {
      const x = q.x + (rnd() - 0.5) * 2 * T.raio, y = q.y + (rnd() - 0.5) * 2 * T.raio
      const h = T.alto[0] + rnd() * (T.alto[1] - T.alto[0])
      // dentro do muro o chão é a faixa que segue a pista (render3d.ts `faixa`), não o terreno
      o.position.set(x, (dentro ? Math.max(alt(x, y), p.z[i]) : alt(x, y)) - 0.02, -y); o.rotation.set(0, rnd() * 6.28, 0); o.scale.set(h * (0.9 + rnd() * 0.4), h, h * (0.9 + rnd() * 0.4)); o.updateMatrix()
      // um tom por touceira: mais clara ou mais escura que a cor da folha
      const v = Math.round(200 + rnd() * 55)
      itens.push({ m: o.matrix.clone(), cor: (v << 16) | (v << 8) | Math.round(v * (0.85 + rnd() * 0.15)) })
    }
  }
  emBlocos(s, touceira(tom), new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }), itens)
}
