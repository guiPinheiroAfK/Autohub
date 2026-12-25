// AutoDash V4 — o neon embaixo do carro (estudo 19, 24/12; dono: "nível NFS", a cidade à noite).
// Duas partes, sem luz de verdade (luz custa um programa de shader em tudo da cena):
// - o tubo: duas réguas finas sob as soleiras, acesas (vão com as luzes do carro: 0 chamada);
// - a luz no chão: a camada de contato da sombra (modelo.ts), com a mesma posição de cada
//   vértice (o atributo é o mesmo: assenta no chão do jeito que a sombra assenta, rampa e
//   inclinação), somando cor (aditivo) mais forte no meio. 1 chamada, 4 triângulos a mais.
import { AdditiveBlending, BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshBasicMaterial } from "three"
import { peca } from "./feicao"

/** Força da luz no chão: no meio, nas bordas e nos cantos da camada (0 a 1). */
export const NEON = { meio: 0.95, borda: 0.38, canto: 0.08, alturaTubo: 0.13 }

/**
 * A luz no chão. `sombra`: a malha da sombra (as duas camadas de `grade` × `grade` vértices; a de
 * contato começa em `ini`). Divide o atributo de posição com ela (orientarSombra o mexe).
 */
export function luzNoChao(sombra: Mesh, ini: number, grade: number, cor: number): Mesh {
  const s = sombra.geometry, pos = s.getAttribute("position"), n = pos.count
  const g = new BufferGeometry()
  g.setAttribute("position", pos)
  const cores = new Float32Array(n * 3), c = new Color(cor), idx: number[] = []
  for (let b = 0; b < grade; b++) for (let a = 0; a < grade; a++) {
    const borda = (a === 0 || a === grade - 1 ? 1 : 0) + (b === 0 || b === grade - 1 ? 1 : 0)
    const f = borda === 0 ? NEON.meio : borda === 1 ? NEON.borda : NEON.canto, k = ini + b * grade + a
    cores.set([c.r * f, c.g * f, c.b * f], k * 3)
    if (a < grade - 1 && b < grade - 1) { const v00 = k, v10 = k + 1, v01 = k + grade, v11 = v01 + 1; idx.push(v00, v11, v10, v00, v01, v11) }
  }
  g.setAttribute("color", new Float32BufferAttribute(cores, 3))
  g.setIndex(idx)
  g.boundingSphere = s.boundingSphere?.clone() ?? null
  const m = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }))
  m.renderOrder = 1 // depois da sombra (que escurece), a luz por cima
  m.userData.neon = true
  return m
}

/** O tubo: uma régua acesa sob cada soleira, de eixo a eixo (só a face de baixo e a de fora). */
export function tuboNeon(x0: number, x1: number, meiaLargura: number, cor: number): BufferGeometry[] {
  const comp = Math.max(0.2, x1 - x0), xm = (x0 + x1) / 2
  return [-1, 1].map((s) => {
    const g = new BoxGeometry(comp, 0.02, 0.025), i = g.index!.array, fica: number[] = []
    // faces: 0 +x, 1 −x, 2 +y, 3 −y, 4 +z, 5 −z; fica o fundo (3) e o lado de fora
    g.groups.forEach((gr, k) => { if (k === 3 || k === (s > 0 ? 4 : 5)) for (let q = gr.start; q < gr.start + gr.count; q++) fica.push(i[q]) })
    g.setIndex(fica); g.clearGroups()
    return peca(g, [xm, NEON.alturaTubo, s * meiaLargura], { cor })
  })
}
