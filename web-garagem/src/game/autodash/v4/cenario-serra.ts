// AutoDash V4 — o cenário da Serra: rio, pontes, mata e o que há em volta.
import { DoubleSide, IcosahedronGeometry, InstancedMesh, Mesh, MeshLambertMaterial, Object3D, type Scene } from "three"
import { type Pista, pontoLateral } from "./pista"
import { type Altura, type Mancha, direcaoDaSombra, estender, fita, fora, livre, sorteio, texRuido } from "./cenario-pecas"
import { mirante, passarela } from "./cenario-litoral"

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
