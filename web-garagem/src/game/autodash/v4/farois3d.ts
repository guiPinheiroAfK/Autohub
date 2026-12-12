// AutoDash V4 — os faróis dos carros: o facho no chão, o brilho nas lentes e o farol alto.
import { AdditiveBlending, BufferGeometry, CanvasTexture, CircleGeometry, DynamicDrawUsage, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, Points, PointsMaterial } from "three"
import type { CarroDef } from "./carro"

/** A mancha redonda dos faróis (branca no meio, sumindo na borda), numa textura de 64 px. */
export function haloDeFarol(): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = cv.height = 64
  const x = cv.getContext("2d")!, gr = x.createRadialGradient(32, 32, 0, 32, 32, 32)
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.4, "rgba(255,255,255,0.5)"); gr.addColorStop(1, "rgba(255,255,255,0)")
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64)
  return new CanvasTexture(cv)
}

/** O brilho de cada farol: um ponto aditivo por farol. */
function brilhoDeFarol(pos: Float32BufferAttribute): Points {
  const pg = new BufferGeometry(); pg.setAttribute("position", pos)
  const brilho = new Points(pg, new PointsMaterial({ map: haloDeFarol(), color: 0xfff6dc, size: 1.6, sizeAttenuation: true, transparent: true, opacity: 0.9, blending: AdditiveBlending, depthWrite: false }))
  brilho.frustumCulled = false
  return brilho
}

/** Onde ficam os dois faróis do carro, na frente (x), na altura e de cada lado (z). */
const ondeFarol = (def: CarroDef) => ({ x: def.comprimento / 2, y: 0.62, z: def.largura / 2 - 0.35 })

/**
 * Faróis acesos à noite, sem luz de verdade (frentes 1 e 5): o facho é uma mancha aditiva no
 * chão à frente do carro e cada farol ganha um brilho (ponto aditivo). Filhos do carro, andam
 * com ele: 2 chamadas. Os rivais levam só o facho (`comBrilho` false): o brilho de todos eles
 * é um Points só (`BrilhoRivais`).
 */
export function farois(def: CarroDef, comBrilho = true): Group {
  const g = new Group(), f = ondeFarol(def)
  const facho = new Mesh(new CircleGeometry(1, 24).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: haloDeFarol(), color: 0xfff1c8, transparent: true, opacity: 0.32, blending: AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }))
  facho.scale.set(9, 1, 4.2); facho.position.set(f.x + 7.5, 0.06, 0); facho.renderOrder = -1
  facho.frustumCulled = false
  g.add(facho)
  if (comBrilho) g.add(brilhoDeFarol(new Float32BufferAttribute([f.x, f.y, f.z, f.x, f.y, -f.z], 3)))
  return g
}

/** O facho alto da piscada de farol (sinais.ts): comprido, por cima do chão, só enquanto pisca. */
export function fachoAlto(def: CarroDef, escuro: boolean): Mesh {
  const m = new Mesh(new CircleGeometry(1, 24).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: haloDeFarol(), color: 0xfff6dc, transparent: true, opacity: escuro ? 0.5 : 0.22, blending: AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }))
  m.scale.set(19, 1, 5.5); m.position.set(def.comprimento / 2 + 16, 0.07, 0); m.renderOrder = -1
  m.frustumCulled = false; m.visible = false
  return m
}

/**
 * Os faróis dos rivais à noite (ABERTO, "só o jogador tem facho"): o brilho dos dois faróis de
 * cada rival num Points só, refeito a cada quadro em coordenadas do mundo (1 chamada para todos;
 * com 11 rivais, um Points por carro seriam 11). O facho no chão é filho de cada rival e só
 * aparece de perto (`FACHO_PERTO`), como a sombra.
 */
export class BrilhoRivais {
  readonly pontos: Points
  private readonly pos: Float32BufferAttribute
  constructor(n: number) {
    this.pos = new Float32BufferAttribute(new Float32Array(n * 6), 3)
    this.pos.setUsage(DynamicDrawUsage)
    for (let k = 1; k < n * 6; k += 3) (this.pos.array as Float32Array)[k] = -1000 // escondidos até o primeiro quadro
    this.pontos = brilhoDeFarol(this.pos)
  }
  /** Os faróis do rival `k` (grupo `g`, só com o giro em y: a rampa mexe centímetros); fora da prova, escondidos. */
  posar(k: number, g: Group, def: CarroDef) {
    const a = this.pos.array as Float32Array, o = k * 6
    if (!g.visible) { a.fill(0, o, o + 6); a[o + 1] = a[o + 4] = -1000; return }
    // as contas de ondeFarol, sem o objeto (é por rival e por quadro)
    const fx = def.comprimento / 2, fz = def.largura / 2 - 0.35, c = Math.cos(g.rotation.y), sn = Math.sin(g.rotation.y), p = g.position
    const x = p.x + fx * c, y = p.y + 0.62, z = p.z - fx * sn, dx = fz * sn, dz = fz * c
    a[o] = x + dx; a[o + 1] = y; a[o + 2] = z + dz
    a[o + 3] = x - dx; a[o + 4] = y; a[o + 5] = z - dz
  }
  pronto() { this.pos.needsUpdate = true }
}
