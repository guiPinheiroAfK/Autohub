// AutoDash V4 — o cenário da Rua do Porto: cais, galpões e prédios acesos à noite.
import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, IcosahedronGeometry, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, Points, PointsMaterial, RepeatWrapping, type Scene,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { type Pista, pontoLateral } from "./pista"
import { type Altura, estender, fita, fora, livre, sorteio, texHalo, texRuido } from "./cenario-pecas"
import { type FundoVivo, MOV, PECAS, type VidaDaTerra } from "./fundo-vivo"

/**
 * A Rua do Porto à noite: prédios dos dois lados da rua, postes de luz de sódio, letreiros
 * de neon, a água do porto por fora da Beira do Cais, contêineres e um guindaste. Tudo o
 * que se repete é `InstancedMesh` (estudo 01-cenarios.md; teto da V5: até +20 chamadas).
 * Nada é luz de verdade: janela, lâmpada e neon são cor própria; a luz do poste no chão é
 * uma mancha aditiva, e o brilho em volta da lâmpada, um ponto aditivo (halo no lugar de bloom).
 */
export function porto(s: Scene, p: Pista, alt: Altura): ((x: number, y: number) => boolean)[] {
  const evitar: ((x: number, y: number) => boolean)[] = []
  const rnd = sorteio(2024), o = new Object3D(), ladoFora = fora(p)
  // longe de todo trecho da pista, olhando cada metro (a cada 3 m uma quina passava)
  const longe = (x: number, y: number, folga: number) => { for (let j = 0; j < p.n; j++) if ((p.x[j] - x) ** 2 + (p.y[j] - y) ** 2 < folga * folga) return false; return true }

  // a água do porto, por fora do Guindaste e da Beira do Cais, seguindo para longe
  const reta = p.retas.find((r) => r.nome === "Beira do Cais"), gd = p.curvas.find((c) => c.nome === "Guindaste")
  const agua = aguaDoPorto(p)
  if (reta && gd) {
    if (agua.length > 1) {
      const lamina = new Mesh(fita(agua, 80, 0.02, alt), new MeshLambertMaterial({ map: texRuido("#0b1a33", "#1d3a66", "#060d1c", 43, true), emissive: 0x050b18, side: DoubleSide }))
      lamina.userData.agua = 0.7 // reflexo e marolas no Médio/Alto (molhado3d.ts refletirAgua)
      s.add(lamina)
      evitar.push((x, y) => agua.some((q) => (q.x - x) ** 2 + (q.y - y) ** 2 < 44 ** 2))
    }
  }
  const naAgua = (x: number, y: number) => evitar.some((f) => f(x, y))

  // prédios: três alturas (uma malha instanciada cada), janelas acesas no emissiveMap.
  // A textura tem 6×4 janelas; a altura repete por andar e a largura estica com a instância
  const [fachada, acesas] = texJanelas(), ANDAR = 3.2
  const tipos = [9, 16, 28].map((h) => {
    const g = new BoxGeometry(1, h, 1).translate(0, h / 2, 0)
    const uv = g.getAttribute("uv") as BufferAttribute
    for (let k = 0; k < uv.count; k++) uv.setY(k, uv.getY(k) * h / ANDAR / 4)
    return { h, g, lista: [] as { x: number; y: number; rumo: number; larg: number; fundo: number; cor: number }[] }
  })
  const material = new MeshLambertMaterial({ map: fachada, emissiveMap: acesas, emissive: 0xffffff })
  const CORES = [0x8a90a6, 0x9c8f86, 0x7c8aa0, 0xa29a8e, 0x6f7891]
  const fachadas: { x: number; y: number; rumo: number; larg: number; h: number }[] = []
  for (let i = 0; i < p.n; i += 13) for (const lado of [1, -1]) {
    const larg = 10 + rnd() * 10, fundo = 10 + rnd() * 12, r = rnd(), tipo = tipos[r < 0.45 ? 0 : r < 0.8 ? 1 : 2]
    const c = pontoLateral(p, i, lado * (p.muro + 5 + fundo / 2)), h = p.rumo[i]
    // o meio, os quatro cantos e o meio de cada face precisam ficar longe de todo trecho
    const ux = Math.cos(h), uy = Math.sin(h), vx = -uy, vy = ux
    let ok = longe(c.x, c.y, p.muro + 4) && !naAgua(c.x, c.y)
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!ok) break
      ok = longe(c.x + ux * a * larg / 2 + vx * b * fundo / 2, c.y + uy * a * larg / 2 + vy * b * fundo / 2, p.muro + 2.5)
    }
    if (!ok) continue
    tipo.lista.push({ x: c.x, y: c.y, rumo: h, larg, fundo, cor: CORES[Math.floor(rnd() * CORES.length)] })
    fachadas.push({ ...pontoLateral(p, i, lado * (p.muro + 4.9)), rumo: h, larg, h: tipo.h })
  }
  for (const t of tipos) {
    if (!t.lista.length) continue
    const m = new InstancedMesh(t.g, material, t.lista.length)
    t.lista.forEach((b, k) => {
      o.position.set(b.x, alt(b.x, b.y), -b.y); o.rotation.set(0, b.rumo, 0); o.scale.set(b.larg, 1, b.fundo); o.updateMatrix()
      m.setMatrixAt(k, o.matrix); m.setColorAt(k, new Color(b.cor))
    })
    s.add(m)
  }

  // letreiros de neon nas fachadas viradas para a rua (magenta e ciano da paleta)
  const neon = fachadas.filter(() => rnd() < 0.4)
  if (neon.length) {
    const m = new InstancedMesh(new BoxGeometry(1, 0.5, 0.15), new MeshBasicMaterial({ color: 0xffffff }), neon.length)
    neon.forEach((f, k) => {
      o.position.set(f.x, alt(f.x, f.y) + 3.6 + rnd() * Math.min(4, f.h - 5), -f.y); o.rotation.set(0, f.rumo, 0); o.scale.set(f.larg * (0.35 + rnd() * 0.4), 1 + rnd(), 1); o.updateMatrix()
      m.setMatrixAt(k, o.matrix); m.setColorAt(k, new Color(rnd() < 0.5 ? 0xff2e88 : 0x19e3ff))
    })
    s.add(m)
  }

  // postes de sódio atrás do muro, com o braço por cima da calçada
  const ALTO = 8, BRACO = 3
  const postes: { x: number; y: number; cx: number; cy: number; rumo: number }[] = []
  let lado = 1
  for (let i = 8; i < p.n; i += 32, lado = -lado) {
    const pe = pontoLateral(p, i, lado * (p.muro + 0.8)), cab = pontoLateral(p, i, lado * (p.muro + 0.8 - BRACO))
    if (!longe(pe.x, pe.y, p.muro + 0.5)) continue
    postes.push({ x: pe.x, y: pe.y, cx: cab.x, cy: cab.y, rumo: p.rumo[i] + (lado > 0 ? 0 : Math.PI) })
  }
  if (postes.length) {
    // o braço sai para +z local; a instância gira para ele apontar para a pista
    const haste = mergeGeometries([new CylinderGeometry(0.09, 0.14, ALTO, 6).translate(0, ALTO / 2, 0), new BoxGeometry(0.1, 0.1, BRACO).translate(0, ALTO - 0.1, BRACO / 2)])!
    const hastes = new InstancedMesh(haste, new MeshLambertMaterial({ color: 0x3a3f4a }), postes.length)
    const cabecas = new InstancedMesh(new BoxGeometry(0.8, 0.16, 0.35), new MeshBasicMaterial({ color: 0xffd08a }), postes.length)
    const halo = texHalo()
    const poca = new InstancedMesh(new CircleGeometry(1, 24).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: halo, color: 0xffb347, transparent: true, opacity: 0.4, blending: AdditiveBlending, depthWrite: false }), postes.length)
    poca.renderOrder = -1 // no chão, antes da sombra dos carros (como a linha)
    const pontos: number[] = []
    postes.forEach((q, k) => {
      const h = alt(q.x, q.y)
      o.position.set(q.x, h, -q.y); o.rotation.set(0, q.rumo, 0); o.scale.setScalar(1); o.updateMatrix(); hastes.setMatrixAt(k, o.matrix)
      o.position.set(q.cx, h + ALTO - 0.25, -q.cy); o.updateMatrix(); cabecas.setMatrixAt(k, o.matrix)
      o.position.set(q.cx, h + 0.06, -q.cy); o.scale.set(7.5, 1, 7.5); o.updateMatrix(); poca.setMatrixAt(k, o.matrix)
      pontos.push(q.cx, h + ALTO - 0.4, -q.cy)
    })
    const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(pontos, 3))
    const brilho = new Points(g, new PointsMaterial({ map: halo, color: 0xffb347, size: 4.5, sizeAttenuation: true, transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false }))
    s.add(hastes, cabecas, poca, brilho)
  }

  // contêineres empilhados e um guindaste no cais, entre a água e a rua
  if (agua.length > 1 && gd) {
    const caixas: { x: number; y: number; z: number; rumo: number }[] = []
    for (let k = 0; k < 160 && caixas.length < 48; k++) {
      const i = (gd.ini + Math.floor(rnd() * 220) + p.n) % p.n
      const q = pontoLateral(p, i, ladoFora * (p.muro + 12 + rnd() * 14))
      if (!longe(q.x, q.y, p.muro + 7) || naAgua(q.x, q.y)) continue
      const pilha = 1 + Math.floor(rnd() * 3)
      for (let andar = 0; andar < pilha; andar++) caixas.push({ x: q.x, y: q.y, z: andar * 2.6, rumo: p.rumo[i] })
    }
    if (caixas.length) {
      const m = new InstancedMesh(new BoxGeometry(12, 2.6, 2.5).translate(0, 1.3, 0), new MeshLambertMaterial({ color: 0xffffff }), caixas.length)
      const cores = [0xb3412e, 0x2e6fb3, 0x3f8f4a, 0xc9a227, 0x7a3fa0]
      caixas.forEach((c, k) => { o.position.set(c.x, alt(c.x, c.y) + c.z, -c.y); o.rotation.set(0, c.rumo, 0); o.scale.setScalar(1); o.updateMatrix(); m.setMatrixAt(k, o.matrix); m.setColorAt(k, new Color(cores[k % cores.length])) })
      s.add(m)
    }
    const meio = agua[agua.length >> 1], torre = pontoLateral(p, (gd.ini + gd.fim) >> 1, ladoFora * (p.muro + 30))
    if (longe(torre.x, torre.y, p.muro + 8)) {
      const g = mergeGeometries([
        ...[[-3, -3], [3, -3], [-3, 3], [3, 3]].map(([a, b]) => new BoxGeometry(0.6, 30, 0.6).translate(a, 15, b)),
        new BoxGeometry(7, 3, 7).translate(0, 31, 0),
        new BoxGeometry(70, 1.4, 1.6).translate(22, 33, 0),
        new BoxGeometry(0.3, 14, 0.3).translate(48, 26, 0),
      ])!
      const guindaste = new Mesh(g, new MeshLambertMaterial({ color: 0xd9a400 }))
      // a lança (+x local) aponta para a água
      guindaste.position.set(torre.x, alt(torre.x, torre.y), -torre.y); guindaste.rotation.y = Math.atan2(meio.y - torre.y, meio.x - torre.x)
      s.add(guindaste)
    }
  }
  return evitar
}

/** O meio da água do porto: por fora do Guindaste e da Beira do Cais, seguindo para longe (vazio sem eles). */
export function aguaDoPorto(p: Pista): { x: number; y: number }[] {
  const reta = p.retas.find((r) => r.nome === "Beira do Cais"), gd = p.curvas.find((c) => c.nome === "Guindaste"), ladoFora = fora(p)
  if (!reta || !gd) return []
  const longe = (x: number, y: number, folga: number) => { for (let j = 0; j < p.n; j++) if ((p.x[j] - x) ** 2 + (p.y[j] - y) ** 2 < folga * folga) return false; return true }
  const agua: { x: number; y: number }[] = []
  for (let i = gd.ini - 30; i <= reta.fim + 40; i += 4) {
    const q = pontoLateral(p, (i + p.n) % p.n, ladoFora * (p.muro + 48))
    if (longe(q.x, q.y, p.muro + 40)) agua.push(q)
  }
  return estender(p, agua, 700)
}

/**
 * A vida do Porto (estudo 22, frente 8; dono: "cenário vivo… que cria uma história daquela terra"),
 * sempre de noite: do outro lado do canal o terminal de contêineres, com os pórticos (o carrinho
 * correndo na lança), as pilhas de contêiner, as empilhadeiras indo e vindo e a fila de caminhões
 * de farol aceso com os motoristas em volta do bar; na água os barcos de pesca e os navios
 * fundeados balançando; o farol na boca do canal girando o facho; e o morro com a favela acesa,
 * a antena piscando lá no alto.
 */
export const vidaDoPorto: VidaDaTerra = (f) => {
  const p = f.p, r = f.rnd, agua = aguaDoPorto(p), n = agua.length
  if (n > 8) {
    const dir = (k: number) => { const a = agua[Math.max(0, k - 1)], b = agua[Math.min(n - 1, k + 1)], d = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { ux: (b.x - a.x) / d, uy: (b.y - a.y) / d } }
    // a margem de lá: do meio da água, `d` m para o lado longe da pista; `w` aponta de volta para a água
    const margem = (k: number, d: number) => {
      const a = agua[k], u = dir(k), giro = Math.atan2(u.uy, u.ux)
      const sx = -u.uy, sy = u.ux, longeDe = (s: number) => livre(p, a.x + sx * s * 60, a.y + sy * s * 60, p.muro + 50)
      const s = longeDe(1) ? 1 : longeDe(-1) ? -1 : 0
      return { x: a.x + sx * s * d, y: a.y + sy * s * d, giro, u, w: { x: -sx * s, y: -sy * s }, ok: s !== 0 }
    }
    const eixoDe = (giro: number): [number, number, number] => [Math.cos(giro), 0, -Math.sin(giro)]
    // barcos de pesca e navios fundeados, na água
    for (let k = 0; k < 7; k++) {
      const j = Math.floor(n * (0.15 + r() * 0.7)), a = agua[j], u = dir(j), d = (r() - 0.5) * 50, g = Math.atan2(u.uy, u.ux) + (r() - 0.5) * 0.8
      f.por(PECAS.barco([0x2f6fbf, 0xd11a2a, 0x18a39a, 0xf4f4f4][k % 4]), a.x - u.uy * d, a.y + u.ux * d, { giro: g, mov: [MOV.boia, 1 + r() * 0.5, r() * 6.3, 0.22], eixo: eixoDe(g) })
    }
    for (const t of [0.82, 0.95]) {
      const j = Math.floor(n * t), a = agua[j], g = Math.atan2(dir(j).uy, dir(j).ux)
      f.por(PECAS.navio(), a.x, a.y, { giro: g, mov: [MOV.boia, 0.45, r() * 6.3, 0.35], eixo: eixoDe(g) })
    }
    // o farol na ponta, na margem de lá
    const fa = margem(n - 1, 52)
    if (fa.ok && f.cabe(fa.x, fa.y, 4, 30)) f.por(PECAS.farol(24), fa.x, fa.y, { r: 4 })
    // o terminal do outro lado do canal: pórticos com a lança (+z local) por cima da água
    for (let k = 0; k < 3; k++) {
      const q = margem(Math.floor(n * (0.2 + k * 0.18)), 60)
      if (!q.ok || !f.cabe(q.x, q.y, 14, 30)) continue
      const giro = Math.atan2(q.w.x, -q.w.y), L = 40
      f.por(PECAS.portico(), q.x, q.y, { giro, r: 14 })
      f.por([{ g: new BoxGeometry(3, 2, 3).translate(0, 31.5, 0), cor: 0x3a3a3a }, { g: new BoxGeometry(2.6, 0.3, 12).translate(0, 26, 0), cor: 0xd9a400 }], q.x + q.w.x * 16, q.y + q.w.y * 16, { mov: [MOV.vaivem, 0.18 + r() * 0.08, r() * 6.3, 0], eixo: [q.w.x * L, 0, -q.w.y * L] })
    }
    const CONT = [0xb3412e, 0x2e6fb3, 0x3f8f4a, 0xc9a227, 0x7a3fa0, 0x9a9a9a]
    for (let k = 0; k < 30; k++) {
      const q = margem(Math.floor(n * (0.15 + r() * 0.6)), 80 + r() * 40)
      if (!q.ok || !f.cabe(q.x, q.y, 6, 30)) continue
      for (let a = 0, h = 1 + Math.floor(r() * 4); a < h; a++) f.por([{ g: new BoxGeometry(12, 2.6, 2.5).translate(0, 1.3 + a * 2.6, 0), cor: CONT[Math.floor(r() * CONT.length)] }], q.x, q.y, { giro: q.giro, r: a ? 0 : 6 })
    }
    for (let k = 0; k < 3; k++) {
      const q = margem(Math.floor(n * (0.3 + r() * 0.4)), 100)
      if (q.ok && f.cabe(q.x, q.y, 10, 30)) f.por(PECAS.empilhadeira(), q.x, q.y, { giro: q.giro, mov: [MOV.vaivem, 0.35 + r() * 0.2, r() * 6.3, 0], eixo: [Math.cos(q.giro) * 16, 0, -Math.sin(q.giro) * 16], r: 9 })
    }
    // a fila de caminhões (de farol aceso), o bar e os motoristas
    const fila = margem(Math.floor(n * 0.6), 140)
    if (fila.ok) for (let k = 0; k < 6; k++) {
      const x = fila.x - fila.u.ux * k * 14, y = fila.y - fila.u.uy * k * 14
      if (f.cabe(x, y, 5, 30)) f.por(PECAS.caminhao([0xd11a2a, 0x1d4ed8, 0xf4f4f4, 0x2e7d32][k % 4], CONT[k % CONT.length], 2.8), x, y, { giro: fila.giro, r: 5 })
    }
    const bar = margem(Math.min(n - 1, Math.floor(n * 0.6) + 14), 160)
    if (bar.ok && f.cabe(bar.x, bar.y, 6, 30)) {
      f.por(PECAS.galpao(0x6f8a7a, 9, 6, 3.4), bar.x, bar.y, { giro: Math.atan2(bar.w.x, -bar.w.y), r: 6 })
      const frente = { x: bar.x + bar.w.x * 7, y: bar.y + bar.w.y * 7 }
      for (let k = 0; k < 4; k++) f.por(PECAS.mesa(0xd11a2a), frente.x + bar.u.ux * (k * 2.6 - 4), frente.y + bar.u.uy * (k * 2.6 - 4), { giro: bar.giro, viva: false })
      f.gente(frente, 7, 10, [0xf4f4f4, 0x2f5a8a, 0xd9a400, 0x3a3a3a], 0.3)
    }
  }
  morroDaFavela(f, 2)
}

/**
 * O morro com a favela (o Porto e o Centro): o morro redondo coberto de barracos de tijolo e reboco
 * colorido com a caixa d'água azul em cima, a janela acesa de noite, e a antena no alto.
 */
export function morroDaFavela(f: FundoVivo, quantos: number) {
  const r = f.rnd, CORES = [0xb5653a, 0xa85a34, 0xc9b28a, 0xe2d4b0, 0x6fa0c0, 0xe8a0a0, 0xf2e2a0, 0x9ac09a, 0xb8b2a8]
  for (let m = 0; m < quantos; m++) {
    const R = 95 + r() * 40, H = 45 + r() * 25, c = f.longe(140, 520, R)
    if (!c) continue
    f.por([{ g: new IcosahedronGeometry(1, 2).scale(R, H, R).translate(0, -H * 0.3, 0), cor: 0x3f5a3a }], c.x, c.y, { r: R, viva: false })
    const z0 = f.alt(c.x, c.y)
    for (let k = 0; k < 85; k++) {
      const a = r() * 6.3, u = R * 0.82 * Math.sqrt(r()), x = c.x + Math.cos(a) * u, y = c.y + Math.sin(a) * u
      const h = H * Math.sqrt(Math.max(0, 1 - (u / R) ** 2)) - H * 0.3, w = 4 + r() * 3
      f.por(PECAS.barraco(CORES[Math.floor(r() * CORES.length)], w, 2.8 + (r() < 0.3 ? 2.8 : 0)), x, y, { giro: a + Math.PI / 2 + (r() - 0.5) * 0.6, dz: z0 + h - 1.2 - f.alt(x, y), viva: false })
    }
    f.por(PECAS.antena(30), c.x, c.y, { dz: H * 0.7 - 0.5, viva: false })
  }
}

/**
 * Fachada à noite: o desenho (concreto com o vão das janelas) e o que acende (só as
 * janelas acesas, quentes ou frias). 6 janelas por face na largura, 4 andares na altura.
 */
function texJanelas(): [CanvasTexture, CanvasTexture] {
  const rnd = sorteio(17), W = 192, H = 128
  const cvs = [0, 1].map(() => { const c = document.createElement("canvas"); c.width = W; c.height = H; return c })
  const [f, e] = cvs.map((c) => c.getContext("2d")!)
  f.fillStyle = "#6d7180"; f.fillRect(0, 0, W, H)
  e.fillStyle = "#000000"; e.fillRect(0, 0, W, H)
  const cores = ["#ffd58a", "#ffe2a8", "#fff1cf", "#a9dcff", "#ffb347"]
  for (let a = 0; a < 4; a++) for (let c = 0; c < 6; c++) {
    const x = c * 32 + 8, y = a * 32 + 9, r = rnd()
    f.fillStyle = "#1a1f2e"; f.fillRect(x, y, 16, 15)
    if (r < 0.4) { e.fillStyle = cores[Math.floor(rnd() * cores.length)]; e.fillRect(x, y, 16, 15) }
    else if (r < 0.5) { e.fillStyle = "#22304a"; e.fillRect(x, y, 16, 15) } // tevê ligada, fraca
  }
  return cvs.map((c) => { const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; return t }) as [CanvasTexture, CanvasTexture]
}
