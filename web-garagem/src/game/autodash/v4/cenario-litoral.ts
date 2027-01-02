// AutoDash V4 — o cenário do Litoral: praia, mar, passarela e mirante.
import {
  BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, PlaneGeometry, type Scene,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import type { Clima } from "./clima"
import type { Pista } from "./pista"
import { type Altura, type Mancha, direcaoDaSombra, fora, livre, outdoor, sorteio, texRuido } from "./cenario-pecas"
import { MOV, PECAS, type VidaDaTerra } from "./fundo-vivo"
import { texAreia } from "./texturas"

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
 * plano), a espuma na beira, a faixa de areia da praia entre o muro e a água, o píer de
 * madeira entrando no mar perto do Pier, guarda-sóis na areia e, para dentro, moitas de mata
 * na restinga (dono, 18/12: "por que só tem deserto?"). 7 chamadas (mar, espuma, praia, píer,
 * guarda-sóis em 2, moitas).
 *
 * A estação e o tempo mudam a praia: o mar fica cinza no céu fechado, a areia escurece na
 * chuva e some sob a neve, os guarda-sóis rareiam fora do verão (e somem na chuva e na neve)
 * e as moitas secam no outono e no inverno e ganham neve por cima.
 */
export const SOIS_NO_CLIMA = (c: Clima) => (c.tempo === "chuva" || c.tempo === "neve" ? 0 : c.tempo === "nublado" ? 14 : c.estacao === "inverno" ? 6 : c.estacao === "outono" ? 16 : 36)

const MOITAS: Record<Clima["estacao"] | "neve", number[]> = {
  verao: [0x3d6b2f, 0x4f7d36, 0x2f5a2a, 0x5f8a3c],
  primavera: [0x447a32, 0x5a8f3c, 0x356a2c, 0x6a9a44],
  outono: [0x4f6a2e, 0x6b6a34, 0x3a5a2a, 0x7a6a3a],
  inverno: [0x3f5a32, 0x55603a, 0x34502e, 0x5e6440],
  // a moita fica branca por cima: o verde aparece pouco
  neve: [0xcfd8de, 0xdfe6ea, 0xb9c6cc, 0xe8edf0],
}

export function litoral(s: Scene, p: Pista, alt: Altura, manchas: Mancha[], sol: readonly [number, number, number], _escuro = false, clima: Clima = { estacao: "verao", tempo: "seco" }): ((x: number, y: number) => boolean)[] {
  const orla = p.retas.find((r) => r.nome === "Orla")
  if (!orla) return []
  const ladoFora = fora(p), h = p.rumo[orla.ini], ux = Math.cos(h), uy = Math.sin(h)
  // normal da Orla para o mar (física), e a distância da beira da água até a linha central
  const nx = -uy * ladoFora, ny = ux * ladoFora, PRAIA = p.muro + 42
  const ox = p.x[orla.ini], oy = p.y[orla.ini]
  const noMar = (x: number, y: number) => (x - ox) * nx + (y - oy) * ny > PRAIA - 4
  const meio = (orla.ini + orla.fim) >> 1, cx = p.x[meio], cy = p.y[meio]
  const LONGO = 6000, LARGO = 3000
  const fechado = clima.tempo !== "seco"
  const agua = fechado ? texRuido("#3b5a68", "#71909c", "#2c4652", 47, true) : texRuido("#1f5f86", "#5aa0c4", "#174a6c", 47, true); agua.repeat.set(LARGO / 24, LONGO / 24)
  const mar = new Mesh(new PlaneGeometry(LARGO, LONGO).rotateX(-Math.PI / 2), new MeshLambertMaterial({ map: agua, emissive: 0x2a2030, polygonOffset: true, polygonOffsetFactor: -1 }))
  // o plano deitado tem o eixo x (LARGO) na direção da normal e o z (LONGO) ao longo da Orla
  const c = { x: cx + nx * (PRAIA + LARGO / 2), y: cy + ny * (PRAIA + LARGO / 2) }
  mar.position.set(c.x, alt(cx, cy) - 0.02, -c.y); mar.rotation.y = Math.atan2(ny, nx) // x local → normal (Three: z = -y)
  const espuma = new Mesh(new PlaneGeometry(2.2, LONGO).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0xfff6e8, transparent: true, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }))
  espuma.position.set(cx + nx * (PRAIA + 0.6), alt(cx, cy) - 0.01, -(cy + ny * (PRAIA + 0.6))); espuma.rotation.y = mar.rotation.y
  mar.userData.agua = 0.6 // reflexo e marolas no Médio/Alto (molhado3d.ts refletirAgua)
  s.add(mar, espuma)
  // a praia: só a faixa entre o muro da Orla e a água é areia (o resto do chão é restinga)
  const areia = texAreia(clima.tempo); areia.repeat.set((PRAIA - p.muro) / 24, LONGO / 24)
  const praia = new Mesh(new PlaneGeometry(PRAIA - p.muro + 2, LONGO).rotateX(-Math.PI / 2), new MeshLambertMaterial({ map: areia, polygonOffset: true, polygonOffsetFactor: -1 }))
  const mp = (p.muro + PRAIA) / 2
  praia.position.set(cx + nx * mp, alt(cx, cy) + 0.005, -(cy + ny * mp)); praia.rotation.y = mar.rotation.y
  s.add(praia)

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
  const quantos = SOIS_NO_CLIMA(clima)
  for (let k = 0; k < 90 && sois.length < quantos; k++) {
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

  // moitas de mata na restinga, para dentro: longe do muro, fora da praia e da frente dos boxes
  const LONGE = 220, N = 700, moitas: { x: number; y: number; r: number }[] = []
  for (let t = 0; t < N * 4 && moitas.length < N; t++) {
    const i = Math.floor(rnd() * p.n), d = (rnd() < 0.5 ? -1 : 1) * (p.muro + 10 + rnd() * LONGE)
    const x = p.x[i] - Math.sin(p.rumo[i]) * d, y = p.y[i] + Math.cos(p.rumo[i]) * d
    const n = (x - ox) * nx + (y - oy) * ny
    if (n > -p.muro - 70) continue // nem na praia nem colado na Orla (boxes, arquibancadas)
    let livre = true
    for (let j = 0; j < p.n && livre; j += 5) if ((p.x[j] - x) ** 2 + (p.y[j] - y) ** 2 < (p.muro + 8) ** 2) livre = false
    if (livre) moitas.push({ x, y, r: 1.2 + rnd() * 2.6 })
  }
  if (moitas.length) {
    const m = new InstancedMesh(new IcosahedronGeometry(1, 0), new MeshLambertMaterial({ color: 0xffffff, flatShading: true }), moitas.length)
    const verdes = MOITAS[clima.tempo === "neve" ? "neve" : clima.estacao], o = new Object3D(), c = new Color()
    moitas.forEach((q, k) => {
      o.position.set(q.x, alt(q.x, q.y) + q.r * 0.35, -q.y); o.scale.set(q.r * (1 + rnd() * 0.4), q.r * 0.75, q.r * (1 + rnd() * 0.4)); o.rotation.set(0, rnd() * 6.3, 0); o.updateMatrix()
      m.setMatrixAt(k, o.matrix); m.setColorAt(k, c.setHex(verdes[k % verdes.length]).multiplyScalar(0.85 + rnd() * 0.3))
    })
    s.add(m)
  }
  return [noMar]
}

/** A Orla e o mar (as mesmas contas de `litoral`): a direção da Orla (u), a normal para o mar (n) e a beira da água. */
export function praiaDe(p: Pista) {
  const orla = p.retas.find((r) => r.nome === "Orla")
  if (!orla) return null
  const ladoFora = fora(p), h = p.rumo[orla.ini], ux = Math.cos(h), uy = Math.sin(h)
  return { orla, ux, uy, nx: -uy * ladoFora, ny: ux * ladoFora, PRAIA: p.muro + 42, ox: p.x[orla.ini], oy: p.y[orla.ini], comp: (orla.fim - orla.ini) * (p.comprimento / p.n) }
}

/**
 * A vida do Litoral (estudo 22, frente 8; dono: "cenário vivo… que cria uma história daquela terra"):
 * no mar as jangadas e os barcos de pesca balançando, os surfistas na arrebentação e o cargueiro
 * passando lá no fundo; na areia os quiosques de coco com as mesas, a torre do salva-vidas com a
 * bandeira, gente andando, o ambulante com o carrinho e pipa no céu; o farol na ponta da praia; a
 * vila de pescadores na restinga, com a roupa no varal e o barco puxado na areia; as gaivotas em
 * cima da água e, do outro lado da baía, a orla de prédios acendendo à noite.
 */
export const vidaDoLitoral: VidaDaTerra = (f) => {
  const pr = praiaDe(f.p), r = f.rnd
  if (!pr) return
  const { ux, uy, nx, ny, PRAIA, ox, oy, comp } = pr
  // um ponto a `s` m ao longo da Orla (do começo dela) e `d` m da linha central para o mar
  const em = (s: number, d: number) => ({ x: ox + ux * s + nx * d, y: oy + uy * s + ny * d })
  const giroOrla = Math.atan2(uy, ux), giroMar = Math.atan2(ny, nx)
  const ao = (g: number): [number, number, number] => [Math.cos(g), 0, -Math.sin(g)]
  const livreNoMar = (q: { x: number; y: number }) => livre(f.p, q.x, q.y, f.p.muro + 30)
  // jangadas e barcos de pesca
  for (let k = 0; k < 14; k++) {
    const q = em(-300 + r() * (comp + 600), PRAIA + 40 + r() * 340), g = r() * 6.3
    if (livreNoMar(q)) f.por(k < 9 ? PECAS.jangada([0xf4f4f4, 0xf2d0a0, 0xd11a2a][k % 3]) : PECAS.barco([0x2f6fbf, 0x18a39a, 0xf5c518][k % 3]), q.x, q.y, { giro: g, dz: 0.15, mov: [MOV.boia, 0.9 + r() * 0.5, r() * 6.3, 0.25], eixo: ao(g) })
  }
  // o cargueiro passando lá longe
  { const q = em(comp / 2, PRAIA + 1150), L = 3200; f.por(PECAS.navio(), q.x, q.y, { giro: giroOrla, mov: [MOV.linha, 6 / L, r(), 0], eixo: [ux * L, 0, -uy * L] }) }
  // surfistas na arrebentação, deitados ou de pé na prancha
  for (let k = 0; k < 6; k++) {
    const q = em(r() * comp, PRAIA + 14 + r() * 30), g = giroMar + Math.PI + (r() - 0.5)
    if (livreNoMar(q)) f.por([{ g: new BoxGeometry(2.1, 0.12, 0.55), cor: [0xf4f4f4, 0xf5c518, 0x2f7fd6][k % 3] }, ...PECAS.pessoa([0x1f2937, 0xd11a2a][k % 2], 0x1f2937).map((q2) => ({ ...q2, g: q2.g.translate(0, 0.08, 0) }))], q.x, q.y, { giro: g, mov: [MOV.boia, 1.4 + r() * 0.4, r() * 6.3, 0.3], eixo: ao(g) })
  }
  // na areia: quiosques com mesas e gente, a torre do salva-vidas, o ambulante
  const areia = (s: number) => em(s, f.p.muro + 14 + r() * (PRAIA - f.p.muro - 22))
  const CAMISAS = [0xf4f4f4, 0xd11a2a, 0xf5c518, 0x2f7fd6, 0x18a39a, 0xe86fa0, 0x1f2937]
  for (let k = 0; k < 6; k++) {
    const q = areia((k + 0.3 + r() * 0.4) * comp / 6)
    if (!f.cabe(q.x, q.y, 3, 8)) continue
    f.por(PECAS.quiosque([0xd11a2a, 0x2f7fd6, 0x18a39a, 0xf07b2a, 0xf5c518, 0x7a3fa0][k]), q.x, q.y, { giro: giroOrla, r: 3 })
    for (let m = 0; m < 3; m++) f.por(PECAS.mesa([0xf4f4f4, 0xf5c518, 0xd11a2a][k % 3]), q.x + nx * (4 + m * 0.4) + ux * (m * 2.4 - 2.4), q.y + ny * (4 + m * 0.4) + uy * (m * 2.4 - 2.4), { giro: giroOrla, viva: false })
    f.gente({ x: q.x + nx * 6, y: q.y + ny * 6 }, 8, 12, CAMISAS, 0.4)
  }
  for (const s of [0.25, 0.7]) {
    const q = areia(s * comp)
    if (!f.cabe(q.x, q.y, 2, 8)) continue
    f.por(PECAS.salvaVidas(), q.x, q.y, { giro: giroMar, r: 2 })
    const gb = r() * 6.3
    f.por(PECAS.bandeira(0xd11a2a).concat(PECAS.bandeira(0xf5c518).map((b) => ({ ...b, g: b.g.translate(0, -0.8, 0) }))), q.x + nx * 1 + ux * 1, q.y + ny * 1 + uy * 1, { giro: gb, dz: 7.6, mov: [MOV.balanco, 2.2, r() * 6.3, 0.5], eixo: [0, 1, 0], ceu: true })
  }
  for (let k = 0; k < 2; k++) {
    const q = areia(r() * comp), L = 40
    f.por([...PECAS.pessoa(0xf4f4f4), { g: new BoxGeometry(1.2, 0.9, 0.7).translate(0.9, 0.45, 0), cor: 0xf5c518 }], q.x, q.y, { giro: giroOrla, mov: [MOV.vaivem, 0.05, r() * 6.3, 0], eixo: [ux * L, 0, -uy * L] })
  }
  f.pipas(em(comp / 2, f.p.muro + 30), 4, comp / 2)
  // o farol na ponta da praia (depois do fim da Orla, ou antes do começo)
  for (const s of [comp + 260, comp + 420, -260, -420]) {
    const q = em(s, PRAIA - 6)
    if (f.cabe(q.x, q.y, 4, 15)) { f.por(PECAS.farol(26), q.x, q.y, { r: 4 }); break }
  }
  // a vila de pescadores na restinga (para dentro, longe da Orla), com o barco puxado na areia
  for (let t = 0; t < 30; t++) {
    const c = em(r() * comp, -(f.p.muro + 110 + r() * 120))
    if (!f.cabe(c.x, c.y, 12)) continue
    const casas = f.vila(c, 7, 40, (k) => PECAS.casa([0x6fb3d9, 0xf5c518, 0xe8a0a0, 0x9ac09a, 0xf4f4f4, 0xf07b2a, 0xd9e6da][k], 0x9a3412, k % 2 === 0, 5.5, 4.5, 2.6), 5)
    for (const k of [0, 3]) if (casas[k]) f.varal(casas[k].x + 4, casas[k].y + 4, casas[k].giro)
    f.gente(c, 4, 25, CAMISAS)
    break
  }
  for (let k = 0; k < 3; k++) { const q = em(r() * comp, PRAIA - 3); if (f.cabe(q.x, q.y, 3, 8)) f.por(PECAS.barco([0x2f6fbf, 0xd11a2a, 0x18a39a][k]), q.x, q.y, { giro: giroMar + (r() - 0.5) * 0.4, dz: 0.4, r: 3 }) }
  f.sitios(f.quantos(6), { casa: (k) => PECAS.casa([0x6fb3d9, 0xf5c518, 0xe8a0a0][k], 0x9a3412, true, 5.5, 4.5, 2.6), de: 60, ate: 400, fumaca: 0.3 })
  // gaivotas em cima do mar e a orla de prédios do outro lado da baía
  f.bandos(4, 8, 0xf4f4f4, { altura: [12, 40], raio: [20, 60], vel: 10, onde: () => em(r() * comp, PRAIA + 60 + r() * 300) })
  const a = Math.atan2(oy + uy * comp / 2 + ny * 2000 - f.cy, ox + ux * comp / 2 + nx * 2000 - f.cx)
  f.silhueta(f.raio + 1700, a - 0.32, a + 0.32, 0x5a6478, [10, 36], 0.12)
}
