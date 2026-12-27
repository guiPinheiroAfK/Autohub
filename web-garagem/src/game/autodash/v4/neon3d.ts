// AutoDash V4 — o neon embaixo do carro (estudo 19, 24/12; dono: "nível NFS", a cidade à noite).
// Duas partes, sem luz de verdade (luz custa um programa de shader em tudo da cena):
// - o tubo: duas réguas finas sob as soleiras, acesas (vão com as luzes do carro: 0 chamada);
// - a luz: uma malha aditiva (1 chamada, 12 triângulos) com a poça no chão e o halo dos tubos.
// Dono, 26/12: "o neon é só um retângulo colorido embaixo dos carros, quando você presta atenção
// isso fica muito feio". Era a grade da sombra com cor por vértice (forte no meio, fraca na
// borda): a borda da grade era uma reta dura. Agora a poça é uma textura de queda macia (uma só,
// gerada e guardada; a cor vem do material), que chega a zero na borda e vai ~0,6 m além da
// lataria dos lados e da frente e de trás; e cada tubo tem um halo, uma faixa macia em volta dele.
import { AdditiveBlending, BoxGeometry, BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial } from "three"
import { peca } from "./feicao"

/**
 * O neon: a força da poça e do halo (0 a 1), a altura do tubo (m), o quanto a poça passa da
 * lataria (m, de cada lado e em cada ponta) e a altura do halo (m, para cima e para baixo do tubo).
 */
export const NEON = { meio: 0.95, halo: 0.75, alturaTubo: 0.13, alemLado: 0.7, alemPonta: 0.6, meiaAlturaHalo: 0.07 }

/** A forma da queda: o miolo cheio (fração do raio) e o expoente da superelipse (4: retângulo de cantos redondos). */
export const QUEDA = { miolo: 0.35, expoente: 4, curva: 1.3, lado: 64 }

/**
 * A força da luz em (u, v) da textura, de 0 a 1 (0,5; 0,5 é o meio): cheia no miolo, cai liso
 * (derivada zero nas duas pontas) e é zero na borda e fora dela.
 */
export function quedaDoNeon(u: number, v: number): number {
  const x = Math.abs(u * 2 - 1), y = Math.abs(v * 2 - 1), n = QUEDA.expoente
  const r = Math.pow(x ** n + y ** n, 1 / n)
  const t = Math.min(1, Math.max(0, (r - QUEDA.miolo) / (1 - QUEDA.miolo)))
  return Math.pow(1 - t * t * (3 - 2 * t), QUEDA.curva)
}

let textura: CanvasTexture | null = null

/** A textura da queda (branca, a força no alfa), feita uma vez para todos os carros. */
export function texturaDoNeon(): CanvasTexture {
  if (textura) return textura
  const lado = QUEDA.lado, cv = document.createElement("canvas"); cv.width = lado; cv.height = lado
  const ctx = cv.getContext("2d")!, img = ctx.createImageData(lado, lado)
  for (let py = 0; py < lado; py++) for (let px = 0; px < lado; px++) {
    const k = (py * lado + px) * 4
    img.data[k] = img.data[k + 1] = img.data[k + 2] = 255
    img.data[k + 3] = Math.round(255 * quedaDoNeon((px + 0.5) / lado, (py + 0.5) / lado))
  }
  ctx.putImageData(img, 0, 0)
  return (textura = new CanvasTexture(cv))
}

/** Onde vai o halo: o tubo de x0 a x1, a |z| `meia`, na altura `y` (m, no referencial do carro). */
export interface HaloDoNeon { x0: number; x1: number; meia: number; y: number }

/**
 * A luz do neon. `sombra`: a malha da sombra (as duas camadas de `grade` × `grade` vértices; a de
 * contato começa em `ini`); a poça copia a pegada dela, esticada para fora (`assentarNeon`, a cada
 * vez que a sombra assenta no chão), e o halo fica preso ao carro. `meio`: o meio comprimento e a
 * meia largura do carro (m).
 */
export function luzNoChao(sombra: Mesh, ini: number, grade: number, cor: number, meio: readonly [number, number], halo: HaloDoNeon | null = null): Mesh {
  const nPoca = grade * grade, nHalo = halo ? 8 : 0
  const pos = new Float32Array((nPoca + nHalo) * 3), uv = new Float32Array((nPoca + nHalo) * 2), cores = new Float32Array((nPoca + nHalo) * 3), idx: number[] = []
  for (let b = 0; b < grade; b++) for (let a = 0; a < grade; a++) {
    const k = b * grade + a
    uv.set([a / (grade - 1), b / (grade - 1)], k * 2)
    cores.set([NEON.meio, NEON.meio, NEON.meio], k * 3)
    if (a < grade - 1 && b < grade - 1) { const v00 = k, v10 = k + 1, v01 = k + grade, v11 = v01 + 1; idx.push(v00, v11, v10, v00, v01, v11) }
  }
  if (halo) {
    // uma faixa de pé por fora de cada tubo, 15 cm além das pontas dele, com a textura inteira
    // (cheia no meio da faixa, some nas bordas): de lado, o tubo acende a soleira e o ar em volta
    const x0 = halo.x0 - 0.15, x1 = halo.x1 + 0.15, y0 = halo.y - NEON.meiaAlturaHalo, y1 = halo.y + NEON.meiaAlturaHalo
    ;[-1, 1].forEach((s, h) => {
      const z = s * (halo.meia + 0.012), k = nPoca + h * 4
      pos.set([x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z], k * 3)
      uv.set([0, 0, 1, 0, 1, 1, 0, 1], k * 2)
      for (let q = 0; q < 4; q++) cores.set([NEON.halo, NEON.halo, NEON.halo], (k + q) * 3)
      idx.push(k, k + 1, k + 2, k, k + 2, k + 3)
    })
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new Float32BufferAttribute(pos, 3))
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2))
  g.setAttribute("color", new Float32BufferAttribute(cores, 3))
  g.setIndex(idx)
  g.boundingSphere = sombra.geometry.boundingSphere?.clone() ?? null
  const m = new Mesh(g, new MeshBasicMaterial({
    color: new Color(cor), map: texturaDoNeon(), vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  }))
  m.renderOrder = 1 // depois da sombra (que escurece), a luz por cima
  // o quanto a poça estica a pegada da sombra de contato (que é um pouco maior que o carro)
  const p = sombra.geometry.getAttribute("position")
  let mx = 0, mz = 0
  for (let k = ini; k < ini + nPoca; k++) { mx = Math.max(mx, Math.abs(p.getX(k))); mz = Math.max(mz, Math.abs(p.getZ(k))) }
  m.userData.neon = true
  m.userData.estica = [mx > 0 ? Math.max(1, (meio[0] + NEON.alemPonta) / mx) : 1, mz > 0 ? Math.max(1, (meio[1] + NEON.alemLado) / mz) : 1]
  m.userData.ini = ini
  m.userData.nPoca = nPoca
  assentarNeon(m, sombra)
  return m
}

/**
 * A poça na pegada da sombra de contato, esticada para fora até `NEON.alemLado` e `NEON.alemPonta`
 * além da lataria (cada vértice leva a altura do chão do vértice da sombra de onde saiu). Sem lista nova.
 */
export function assentarNeon(neon: Mesh, sombra: Mesh) {
  const s = sombra.geometry.getAttribute("position"), d = neon.geometry.getAttribute("position") as Float32BufferAttribute
  const ini = neon.userData.ini as number, n = neon.userData.nPoca as number, [sx, sz] = neon.userData.estica as [number, number]
  for (let k = 0; k < n; k++) d.setXYZ(k, s.getX(ini + k) * sx, s.getY(ini + k), s.getZ(ini + k) * sz)
  d.needsUpdate = true
}

/** O tubo: uma régua fina acesa sob cada soleira, de eixo a eixo (só a face de baixo e a de fora). */
export function tuboNeon(x0: number, x1: number, meiaLargura: number, cor: number): BufferGeometry[] {
  const comp = Math.max(0.2, x1 - x0), xm = (x0 + x1) / 2
  return [-1, 1].map((s) => {
    const g = new BoxGeometry(comp, 0.012, 0.016), i = g.index!.array, fica: number[] = []
    // faces: 0 +x, 1 −x, 2 +y, 3 −y, 4 +z, 5 −z; fica o fundo (3) e o lado de fora
    g.groups.forEach((gr, k) => { if (k === 3 || k === (s > 0 ? 4 : 5)) for (let q = gr.start; q < gr.start + gr.count; q++) fica.push(i[q]) })
    g.setIndex(fica); g.clearGroups()
    return peca(g, [xm, NEON.alturaTubo, s * meiaLargura], { cor })
  })
}
