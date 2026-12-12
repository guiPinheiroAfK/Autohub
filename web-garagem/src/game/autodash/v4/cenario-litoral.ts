// AutoDash V4 — o cenário do Litoral: praia, mar, passarela e mirante.
import {
  BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, PlaneGeometry, type Scene,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import type { Pista } from "./pista"
import { type Altura, type Mancha, direcaoDaSombra, fora, outdoor, sorteio, texRuido } from "./cenario-pecas"

/** Passarela de pedestres atravessando a pista, com faixa de patrocínio dos dois lados. */
export function passarela(p: Pista, i: number): Group {
  const g = new Group(), vao = 2 * p.muro + 4
  const metal = new MeshLambertMaterial({ color: 0x9ca3af }), escuro = new MeshLambertMaterial({ color: 0x374151 })
  const pilares = mergeGeometries([-1, 1].map((l) => new BoxGeometry(1.2, 7, 1.2).translate(0, 3.5, l * (vao / 2))))!
  const deck = new BoxGeometry(3, 1.1, vao + 1.2).translate(0, 7.4, 0)
  const corrimao = mergeGeometries([-1, 1].map((l) => new BoxGeometry(0.12, 1.1, vao + 1.2).translate(l * 1.45, 8.5, 0)))!
  g.add(new Mesh(pilares, escuro), new Mesh(deck, metal), new Mesh(corrimao, escuro))
  for (const l of [-1, 1]) {
    const faixa = outdoor(p.def.nome.toUpperCase(), "#111827", "#f59e0b")
    faixa.scale.set(vao / 10.4, 0.55, 1)
    faixa.position.set(l * 1.52, 7.4, 0); faixa.rotation.y = l * Math.PI / 2 // cada face lida de quem vem por ela
    g.add(faixa)
  }
  const q = { x: p.x[i], y: p.y[i] }
  g.position.set(q.x, p.z[i], -q.y)
  g.rotation.y = p.rumo[i]
  return g
}

/** Torre do mirante: base de pedra, cabine com telhado e bandeira. */
export function mirante(): Group {
  const g = new Group()
  const pedra = new MeshLambertMaterial({ color: 0x8a8378 }), madeira = new MeshLambertMaterial({ color: 0x7a4f2a }), telha = new MeshLambertMaterial({ color: 0x9b2c2c })
  g.add(new Mesh(new CylinderGeometry(3, 3.6, 8, 8).translate(0, 4, 0), pedra))
  g.add(new Mesh(new BoxGeometry(6, 3, 6).translate(0, 9.5, 0), madeira))
  g.add(new Mesh(new CylinderGeometry(0, 5.2, 3, 4).rotateY(Math.PI / 4).translate(0, 12.5, 0), telha))
  g.add(new Mesh(new CylinderGeometry(0.08, 0.08, 6).translate(0, 16, 0), new MeshLambertMaterial({ color: 0xd1d5db })))
  const b = new Mesh(new PlaneGeometry(2, 1.2).translate(1, 0, 0), new MeshLambertMaterial({ color: 0xfacc15, side: DoubleSide })); b.position.set(0, 18.3, 0)
  g.add(b)
  return g
}

/**
 * O que só o Litoral tem: o mar por fora da Orla até o horizonte (a textura do rio num
 * plano), a espuma na beira, o píer de madeira entrando no mar perto do Pier e guarda-sóis
 * na areia entre o muro e a água. 4 chamadas (mar, espuma, píer, guarda-sóis em 2).
 */
export function litoral(s: Scene, p: Pista, alt: Altura, manchas: Mancha[], sol: readonly [number, number, number]): ((x: number, y: number) => boolean)[] {
  const orla = p.retas.find((r) => r.nome === "Orla")
  if (!orla) return []
  const ladoFora = fora(p), h = p.rumo[orla.ini], ux = Math.cos(h), uy = Math.sin(h)
  // normal da Orla para o mar (física), e a distância da beira da água até a linha central
  const nx = -uy * ladoFora, ny = ux * ladoFora, PRAIA = p.muro + 42
  const ox = p.x[orla.ini], oy = p.y[orla.ini]
  const noMar = (x: number, y: number) => (x - ox) * nx + (y - oy) * ny > PRAIA - 4
  const meio = (orla.ini + orla.fim) >> 1, cx = p.x[meio], cy = p.y[meio]
  const LONGO = 6000, LARGO = 3000
  const agua = texRuido("#1f5f86", "#5aa0c4", "#174a6c", 47, true); agua.repeat.set(LARGO / 24, LONGO / 24)
  const mar = new Mesh(new PlaneGeometry(LARGO, LONGO).rotateX(-Math.PI / 2), new MeshLambertMaterial({ map: agua, emissive: 0x2a2030, polygonOffset: true, polygonOffsetFactor: -1 }))
  // o plano deitado tem o eixo x (LARGO) na direção da normal e o z (LONGO) ao longo da Orla
  const c = { x: cx + nx * (PRAIA + LARGO / 2), y: cy + ny * (PRAIA + LARGO / 2) }
  mar.position.set(c.x, alt(cx, cy) - 0.02, -c.y); mar.rotation.y = Math.atan2(ny, nx) // x local → normal (Three: z = -y)
  const espuma = new Mesh(new PlaneGeometry(2.2, LONGO).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0xfff6e8, transparent: true, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }))
  espuma.position.set(cx + nx * (PRAIA + 0.6), alt(cx, cy) - 0.01, -(cy + ny * (PRAIA + 0.6))); espuma.rotation.y = mar.rotation.y
  s.add(mar, espuma)

  // píer de madeira: sai da areia em frente ao fim da Orla e entra 90 m no mar
  const pier = p.curvas.find((q) => q.nome === "Pier"), rnd = sorteio(808)
  if (pier) {
    const i = (pier.ini - 40 + p.n) % p.n, base = { x: p.x[i] + nx * (PRAIA - 8), y: p.y[i] + ny * (PRAIA - 8) }
    const COMP = 100, pecas: BufferGeometry[] = [new BoxGeometry(COMP, 0.3, 4).translate(COMP / 2, 1.4, 0)]
    for (let d = 4; d < COMP; d += 8) for (const l of [-1.7, 1.7]) pecas.push(new BoxGeometry(0.35, 2.4, 0.35).translate(d, 0.2, l))
    for (const l of [-1.9, 1.9]) pecas.push(new BoxGeometry(COMP, 0.1, 0.1).translate(COMP / 2, 2.4, l))
    const g = new Mesh(mergeGeometries(pecas)!, new MeshLambertMaterial({ color: 0x8b6a4a }))
    g.position.set(base.x, alt(base.x, base.y), -base.y); g.rotation.y = Math.atan2(ny, nx) // x local → para o mar
    s.add(g)
    manchas.push({ x: base.x + nx * COMP / 2, y: base.y + ny * COMP / 2, z: alt(base.x, base.y) + 0.03, larg: COMP, comp: 5, angulo: Math.atan2(ny, nx) })
  }

  // guarda-sóis na areia, ao longo da Orla, entre o muro e a água
  const sois: { x: number; y: number }[] = []
  for (let k = 0; k < 90 && sois.length < 36; k++) {
    const i = orla.ini + Math.floor(rnd() * (orla.fim - orla.ini)), d = p.muro + 8 + rnd() * (PRAIA - p.muro - 14)
    sois.push({ x: p.x[i] + nx * d, y: p.y[i] + ny * d })
  }
  if (sois.length) {
    const hastes = new InstancedMesh(new CylinderGeometry(0.05, 0.05, 2.4, 5).translate(0, 1.2, 0), new MeshLambertMaterial({ color: 0xe5e7eb }), sois.length)
    const lonas = new InstancedMesh(new ConeGeometry(1.5, 0.6, 8).translate(0, 2.4, 0), new MeshLambertMaterial({ color: 0xffffff, flatShading: true }), sois.length)
    const cores = [0xe23b3b, 0xf5c518, 0x2f7fd6, 0xffffff, 0x18a39a, 0xf07b2a], o = new Object3D(), luz = direcaoDaSombra(sol)
    sois.forEach((q, k) => {
      o.position.set(q.x, alt(q.x, q.y), -q.y); o.rotation.set((rnd() - 0.5) * 0.25, 0, (rnd() - 0.5) * 0.25); o.updateMatrix()
      hastes.setMatrixAt(k, o.matrix); lonas.setMatrixAt(k, o.matrix); lonas.setColorAt(k, new Color(cores[k % cores.length]))
      const d = Math.min(3, 2.4 * luz.porMetro) / 2
      manchas.push({ x: q.x + luz.dx * d, y: q.y - luz.dz * d, z: alt(q.x, q.y) + 0.03, larg: 3 + 2 * d, comp: 3, angulo: luz.angulo })
    })
    s.add(hastes, lonas)
  }
  return [noMar]
}
