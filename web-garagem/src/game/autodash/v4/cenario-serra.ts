// AutoDash V4 — o cenário da Serra: rio, pontes, mata e o que há em volta.
import { BoxGeometry, DoubleSide, IcosahedronGeometry, InstancedMesh, Mesh, MeshLambertMaterial, Object3D, type Scene } from "three"
import { type Pista, pontoLateral } from "./pista"
import { type Altura, type Mancha, direcaoDaSombra, estender, fita, fora, livre, sorteio, texRuido } from "./cenario-pecas"
import { mirante, passarela } from "./cenario-litoral"
import { MOV, PECAS, type VidaDaTerra } from "./fundo-vivo"

/**
 * O que só a Serra tem: o rio ao lado da Reta do Rio, a passarela sobre a pista antes
 * da Curva da Ponte, o morro do mirante na chicane e pedras grandes por fora da
 * Curvona. Devolve as áreas onde não se planta árvore.
 */
/**
 * O leito do rio da Serra: acompanha a Reta do Rio por fora, começando antes e
 * terminando depois dela, e nas pontas segue para longe. O terreno usa para cavar o vale.
 */
export function leitoDoRio(p: Pista): { x: number; y: number }[] {
  const reta = p.retas.find((r) => r.nome === "Reta do Rio")
  if (!reta) return []
  const meio = p.muro + 26, leito: { x: number; y: number }[] = [], ladoFora = fora(p)
  for (let i = reta.ini - 120; i <= reta.fim + 50; i += 4) {
    const q = pontoLateral(p, (i + p.n) % p.n, ladoFora * meio)
    if (livre(p, q.x, q.y, p.muro + 18)) leito.push(q)
  }
  return estender(p, leito, 900)
}

export function serra(s: Scene, p: Pista, alt: Altura, manchas: Mancha[], sol: readonly [number, number, number]): ((x: number, y: number) => boolean)[] {
  const evitar: ((x: number, y: number) => boolean)[] = []
  const ladoFora = fora(p)

  // rio por fora da Reta do Rio, no fundo do vale que o terreno cava
  const pontos = leitoDoRio(p)
  if (pontos.length) {
    s.add(
      new Mesh(fita(pontos, 26, 0.01, alt), new MeshLambertMaterial({ color: 0x9c8f72, side: DoubleSide })),
      new Mesh(fita(pontos, 20, 0.05, alt), new MeshLambertMaterial({ map: texRuido("#1f5a7d", "#4f8fb4", "#164560", 41, true), side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, emissive: 0x0b2a3d })),
    )
    evitar.push((x, y) => pontos.some((q) => (q.x - x) ** 2 + (q.y - y) ** 2 < 16 ** 2))
  }

  // passarela sobre a pista, na reta antes da Curva da Ponte
  const ponte = p.curvas.find((c) => c.nome === "Curva da Ponte")
  if (ponte) {
    const i = (ponte.ini - 30 + p.n) % p.n
    s.add(passarela(p, i))
    // a faixa de sombra do tabuleiro (7,4 m de altura) atravessando a pista; com o sol
    // baixo ela andaria 20 m: fica a até 5 m, para cair no asfalto, que é onde se vê
    const luz = direcaoDaSombra(sol), d = Math.min(5, 7.4 * luz.porMetro)
    manchas.push({ x: p.x[i] + luz.dx * d, y: p.y[i] - luz.dz * d, z: p.z[i] + 0.03, larg: 4.2, comp: 2 * p.muro + 3, angulo: p.rumo[i] })
  }

  // morro do mirante, por fora da chicane, com a torre em cima
  const ch = p.curvas.find((c) => c.nome === "Chicane do Mirante")
  if (ch) {
    const i = (ch.ini + ch.fim) >> 1, q = pontoLateral(p, i, ladoFora * (p.muro + 60))
    if (livre(p, q.x, q.y, p.muro + 50)) {
      const morro = new Mesh(new IcosahedronGeometry(1, 2), new MeshLambertMaterial({ color: 0x6f6a5c, flatShading: true }))
      const h = alt(q.x, q.y)
      morro.scale.set(42, 30, 36); morro.position.set(q.x, h - 4, -q.y); morro.rotation.y = 0.6
      const torre = mirante(); torre.position.set(q.x, h + 24, -q.y)
      s.add(morro, torre)
      evitar.push((x, y) => (q.x - x) ** 2 + (q.y - y) ** 2 < 46 ** 2)
    }
  }

  // pedras grandes por fora da Curvona
  const cv = p.curvas.find((c) => c.nome === "Curvona")
  if (cv) {
    const rnd = sorteio(77), N = 26
    const pedras = new InstancedMesh(new IcosahedronGeometry(1, 0), new MeshLambertMaterial({ color: 0x7d776b, flatShading: true }), N)
    const o = new Object3D()
    let k = 0
    for (let t = 0; t < N * 3 && k < N; t++) {
      const i = cv.ini + Math.floor(rnd() * (cv.fim - cv.ini)), q = pontoLateral(p, i, -cv.lado * (p.muro + 6 + rnd() * 40))
      if (!livre(p, q.x, q.y, p.muro + 4)) continue
      const e = 2 + rnd() * 5
      o.position.set(q.x, alt(q.x, q.y) + e * 0.3, -q.y); o.scale.set(e * (1 + rnd()), e, e * (1 + rnd())); o.rotation.set(rnd(), rnd() * 6, rnd())
      o.updateMatrix(); pedras.setMatrixAt(k++, o.matrix)
    }
    pedras.count = k
    s.add(pedras)
  }
  return evitar
}

/**
 * A vida da Serra (estudo 22, frente 8; dono: "cenário vivo… que cria uma história daquela terra"):
 * a vila serrana de casas com telha de barro e a caixa d'água azul, a igreja matriz branca, a fumaça
 * do fogão a lenha, a roupa no varal; o bananal e o cafezal em socalco; o trem de minério descendo a
 * serra; a estrada de terra com o ônibus escolar amarelo e o caminhão de leite; o gado e o cavalo na
 * cerca; as antenas no alto piscando; a fumaça de uma queimada lá longe; andorinhas e gaviões.
 */
export const vidaDaSerra: VidaDaTerra = (f) => {
  const r = f.rnd
  const c = f.longe(60, 360, 30)
  if (c) {
    const CORES = [0xf4efe2, 0xf2d7b8, 0xe9e2cf, 0xd9e6da, 0xf6e7c1, 0xe7d0c0]
    f.por(PECAS.igreja(), c.x, c.y, { giro: r() * 6.3, r: 12 })
    const casas = f.vila(c, 22, 90, (k) => PECAS.casa(CORES[k % CORES.length], [0xa3552f, 0x9a3412, 0x8a3a1a][k % 3], r() < 0.75, 6 + r() * 3, 5 + r() * 2))
    for (const k of [1, 5, 9]) if (casas[k]) f.fumaca(casas[k].x, casas[k].y, 4.6, { cor: 0xdcdcdc, tam: 0.9, sobe: 16, puffs: 5, periodo: 8 })
    for (const k of [0, 4]) if (casas[k]) f.varal(casas[k].x + 5, casas[k].y - 5, casas[k].giro)
    f.gente(c, 7, 35, [0x7a3a2a, 0x2f5a8a, 0xf4f4f4, 0x4a6a3a, 0xd9a400])
    // o bananal e o cafezal em socalco, na encosta perto da vila
    for (let k = 0; k < 30; k++) { const q = f.perto(c, 150, 2); if (q) f.por(PECAS.bananeira(), q.x, q.y, { giro: r() * 6.3, escala: 0.9 + r() * 0.4, mov: [MOV.balanco, 1 + r() * 0.6, r() * 6.3, 0.05], eixo: [1, 0, 0], r: 2 }) }
    const cafe = f.perto(c, 160, 22)
    if (cafe) for (let k = 0; k < 7; k++) {
      const giro = r() * 0.2
      f.por([{ g: new BoxGeometry(38, 0.9, 1.6).translate(0, 0.45, k * 4.5 - 13), cor: k % 2 ? 0x2f5a2a : 0x3a6a30 }, { g: new BoxGeometry(38, 0.3, 2.9).translate(0, 0.15 - 0.9, k * 4.5 - 13 + 0.6), cor: 0x7a5a3a }], cafe.x, cafe.y, { giro, dz: k * 0.9, r: k ? 0 : 22 })
    }
  }
  // o trem de minério numa linha reta lá longe
  f.estrada(700, 4, 0x5e584e, [PECAS.trem(12)], 11, { de: 120, ate: 520 })
  // a estrada de terra com o escolar, o caminhão de leite e um carro
  f.estrada(460, 6, 0x8a6a4a, [PECAS.onibus(0xf2b705, 0x2a2a2a), PECAS.tanque(0xd8d8d8, 0xe9edf0), PECAS.carro(0x7a1d1d), PECAS.carro(0xe2e8f0)], 9, { de: 50, ate: 380 })
  // o povoado de baixo, com a capela
  const b = f.longe(60, 360, 20)
  if (b) { f.por(PECAS.capela(), b.x, b.y, { giro: r() * 6.3, r: 10 }); f.vila(b, 9, 55, (k) => PECAS.casa([0xf4efe2, 0xf6e7c1, 0xd9e6da][k % 3], 0x9a3412, r() < 0.7)); f.gente(b, 4, 25, [0xf4f4f4, 0x2f5a8a, 0x7a3a2a]) }
  f.sitios(f.quantos(12), { casa: (k) => PECAS.casa([0xf4efe2, 0xf2d7b8, 0xe9e2cf][k % 3], 0xa3552f, true), bicho: (k) => PECAS.vaca(k === 0 ? 0x5a3a22 : 0xf5f5f4), de: 60, ate: 520, fumaca: 0.7 })
  // o pasto: o gado e o cavalo
  const pasto = f.longe(40, 300, 10)
  if (pasto) for (let k = 0; k < 7; k++) { const q = f.perto(pasto, 40, 1.5); if (q) f.por(PECAS.vaca(k === 0 ? 0x5a3a22 : [0xf5f5f4, 0x3f3f46, 0x8b5a2b][k % 3]), q.x, q.y, { giro: r() * 6.3, r: 1.5 }) }
  for (let k = 0; k < 2; k++) { const q = f.longe(200, 700, 4); if (q) f.por(PECAS.antena(40 + k * 8), q.x, q.y, { r: 4 }) }
  const qm = f.longe(400, 800, 0)
  if (qm) f.fumaca(qm.x, qm.y, 2, { cor: 0x8a8580, tam: 7, sobe: 90, puffs: 7, periodo: 16, opacidade: 0.4, vento: [0.6, 0.2] })
  f.bandos(f.quantos(4), 10, 0x2a2a30, { altura: [25, 70], raio: [25, 55], vel: 12 })
  f.bandos(1, 3, 0x3a2a20, { altura: [80, 130], raio: [40, 80], vel: 8, envergadura: 1.9 })
}
