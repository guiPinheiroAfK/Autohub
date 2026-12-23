// AutoDash V4 — o desenho da reta de arrancada (dono, 08/12: "Arrancada falta estética, pista
// própria, design própria… divisões de track… freiada bruta com paraquedas"). Tudo num grupo
// no referencial da reta: x ao longo dela (0 no começo da pista), z para a direita (o lado da
// física com sinal trocado), y para cima. Só desenho: a física não vê nada daqui.
// - o chão: a placa de concreto da largada com a borracha das saídas, a caixa de burnout
//   molhada, a linha do meio entre as faixas, as linhas da largada, do oitavo e da chegada
//   (quadriculada) e a do fim da área de frenagem;
// - a árvore de Natal no meio, logo depois da largada: pré-estágio, estágio, três amarelas,
//   verde e vermelha, uma coluna por faixa;
// - as placas de distância (60 pés, 100 m, 1/8, 305 m, 1/4) e a contagem da área de frenagem;
// - os placares da chegada, um por faixa (ET e km/h), e as arquibancadas da largada;
// - o paraquedas, preso atrás de cada carro, que enche com o arrasto (carro.ts `paraquedas`).
import {
  BoxGeometry, CanvasTexture, CircleGeometry, CylinderGeometry, DoubleSide, Group, LineBasicMaterial, LineSegments, BufferGeometry, Float32BufferAttribute,
  type Material, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshPhongMaterial, PlaneGeometry, RepeatWrapping, type Scene, SphereGeometry,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { ARRANCADA } from "./arrancada"
import type { Carro } from "./carro"
import { arquibancada } from "./cenario-pecas"
import type { Pista } from "./pista"

/** O que a cena da arrancada mexe a cada quadro: a árvore e os placares. */
export interface CenaArrancada {
  /** Luzes da árvore; os pares são [faixa da esquerda (jogador), da direita (rival)]. */
  arvore(e: EstadoArvore): void
  /** Placar de uma faixa (0 esquerda, 1 direita): ET (s) e km/h, ou null para apagar. */
  placar(faixa: 0 | 1, et: number | null, kmh: number | null): void
}

export interface EstadoArvore {
  /** Amarelas acesas (0..3), nas duas colunas. */
  acesas: number
  /** As lâmpadas do estágio (as de baixo) e, se vier, as do pré-estágio (as de cima; sem ele, iguais às do estágio). */
  estagio: readonly [boolean, boolean]
  pre?: readonly [boolean, boolean]
  verde: readonly [boolean, boolean]
  vermelha: readonly [boolean, boolean]
}

/** Medidas do desenho (m). */
export const DESENHO_ARRANCADA = {
  /** A árvore: m depois da linha de largada, no meio. */
  arvore: 6,
  /** Placa de concreto: de antes da caixa de burnout até aqui depois da linha. */
  concreto: 110,
  /** Caixa de burnout: de `burnout[0]` a `burnout[1]` m antes da linha. */
  burnout: [40, 14] as const,
  /** Borracha das saídas: até aqui depois da linha. */
  borracha: 150,
  /** Placas de distância (m da linha) e o texto delas. */
  placas: [[ARRANCADA.pes60, "60 PÉS"], [100, "100 m"], [ARRANCADA.oitavo, "1/8 · 201 m"], [305, "305 m"], [ARRANCADA.distancia, "1/4 · 402 m"]] as const,
  /** Contagem antes do fim da área de frenagem (m que faltam). */
  contagem: [200, 150, 100, 50] as const,
}

/** Textura de texto: linhas centradas num fundo. */
function texto(linhas: readonly string[], w: number, h: number, fundo: string, cor: string, borda?: string): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h
  const x = cv.getContext("2d")!
  x.fillStyle = fundo; x.fillRect(0, 0, w, h)
  if (borda) { x.strokeStyle = borda; x.lineWidth = Math.max(4, h * 0.05); x.strokeRect(0, 0, w, h) }
  x.fillStyle = cor; x.textAlign = "center"; x.textBaseline = "middle"
  const alto = (h * 0.8) / linhas.length
  linhas.forEach((l, k) => {
    x.font = `bold ${Math.floor(alto * (k === 0 ? 0.8 : 0.62))}px system-ui, sans-serif`
    let tam = Number.parseInt(x.font.split("px")[0].split(" ").pop()!, 10)
    while (x.measureText(l).width > w * 0.92 && tam > 8) { tam -= 2; x.font = `bold ${tam}px system-ui, sans-serif` }
    x.fillText(l, w / 2, h * 0.1 + alto * (k + 0.5))
  })
  return new CanvasTexture(cv)
}

/** Quadriculado preto e branco (a linha de chegada). */
function quadriculado(): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = cv.height = 64
  const x = cv.getContext("2d")!
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? "#111" : "#f4f4f4"; x.fillRect(i * 16, j * 16, 16, 16) }
  const t = new CanvasTexture(cv); t.wrapS = t.wrapT = RepeatWrapping
  return t
}

/** Faixa de borracha: preta, some aos poucos ao longo de u (a saída queima mais no começo). */
function texBorracha(): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = 128; cv.height = 4
  const x = cv.getContext("2d")!, g = x.createLinearGradient(0, 0, 128, 0)
  g.addColorStop(0, "rgba(255,255,255,0.15)"); g.addColorStop(0.08, "rgba(255,255,255,0.95)"); g.addColorStop(0.35, "rgba(255,255,255,0.55)"); g.addColorStop(1, "rgba(255,255,255,0)")
  x.fillStyle = g; x.fillRect(0, 0, 128, 4)
  return new CanvasTexture(cv)
}

/** Material pintado no chão: por cima do asfalto sem brigar com ele. */
const noChao = <M extends Material>(m: M, puxa = -1): M => { m.polygonOffset = true; m.polygonOffsetFactor = puxa; m.polygonOffsetUnits = puxa; m.depthWrite = false; return m }

/** Retângulo deitado no chão do referencial da reta: de x0 a x1, de z0 a z1. */
const deitado = (x0: number, x1: number, z0: number, z1: number, y: number) =>
  new PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2)

/** Placa em dois postes, de frente para quem chega (−x). */
function placa(tex: CanvasTexture, larg: number, alt: number, pe: number): Group {
  const g = new Group()
  const quadro = new Mesh(new PlaneGeometry(larg, alt).rotateY(-Math.PI / 2), new MeshBasicMaterial({ map: tex, side: DoubleSide }))
  quadro.position.y = pe + alt / 2
  const poste = new MeshLambertMaterial({ color: 0x4b5563 })
  for (const z of [-larg * 0.35, larg * 0.35]) {
    const p = new Mesh(new BoxGeometry(0.12, pe + alt, 0.12), poste); p.position.set(0.05, (pe + alt) / 2, z); g.add(p)
  }
  g.add(quadro)
  return g
}

/** Monta a reta de arrancada na cena. */
export function montarArrancada(s: Scene, p: Pista): CenaArrancada {
  const D = DESENHO_ARRANCADA, A = ARRANCADA
  const g = new Group()
  g.position.set(p.x[0], p.z[0], -p.y[0])
  g.rotation.y = p.rumo[0]
  s.add(g)
  const L = A.largada, meia = p.meia, fimArea = L + A.distancia + A.frenagem
  const larg = meia * 2 - 0.8 // por dentro das linhas da borda

  // o concreto da largada e a borracha das saídas (duas trilhas por faixa)
  g.add(new Mesh(deitado(L - D.burnout[0] - 8, L + D.concreto, -larg / 2, larg / 2, 0.012), noChao(new MeshLambertMaterial({ color: 0xa3a7ad }))))
  const borracha = noChao(new MeshBasicMaterial({ color: 0x0d0d0f, transparent: true, opacity: 0.7, alphaMap: texBorracha() }), -2)
  const trilhas: BufferGeometry[] = []
  for (const lado of [1, -1]) for (const roda of [-0.8, 0.8]) {
    const z = -lado * A.faixa + roda
    trilhas.push(deitado(L - 3, L + D.borracha, z - 0.28, z + 0.28, 0.016))
  }
  g.add(new Mesh(mergeGeometries(trilhas)!, borracha))

  // a caixa de burnout: água no asfalto, uma por faixa, com o nome pintado
  const agua = noChao(new MeshPhongMaterial({ color: 0x2b3a4a, specular: 0x9fb4c8, shininess: 80, transparent: true, opacity: 0.6 }), -2)
  const nome = noChao(new MeshBasicMaterial({ map: texto(["BURNOUT"], 256, 64, "rgba(0,0,0,0)", "#f8fafc"), transparent: true }), -3)
  for (const lado of [1, -1]) {
    const z = -lado * A.faixa
    g.add(new Mesh(deitado(L - D.burnout[0], L - D.burnout[1], z - 3, z + 3, 0.018), agua))
    // o texto se lê de quem chega: em cima para +x, a direita para +z
    const t = new Mesh(new PlaneGeometry(4.5, 1.1).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2).translate(L - D.burnout[1] - 3, 0.022, z), nome)
    g.add(t)
  }

  // linhas: o meio entre as faixas (amarela), a largada e o oitavo (brancas), a chegada
  // (quadriculada) e o fim da área de frenagem (vermelha)
  const branca = noChao(new MeshBasicMaterial({ color: 0xf4f4f4 }), -3)
  g.add(new Mesh(deitado(0, fimArea + 80, -0.14, 0.14, 0.02), noChao(new MeshBasicMaterial({ color: 0xfacc15 }), -3)))
  g.add(new Mesh(mergeGeometries([deitado(L - 0.2, L + 0.2, -larg / 2, larg / 2, 0.02), deitado(L + A.oitavo - 0.15, L + A.oitavo + 0.15, -larg / 2, larg / 2, 0.02)])!, branca))
  const xadrez = quadriculado(); xadrez.repeat.set(1, larg / 2)
  g.add(new Mesh(deitado(L + A.distancia - 1, L + A.distancia + 1, -larg / 2, larg / 2, 0.021), noChao(new MeshBasicMaterial({ map: xadrez }), -3)))
  const listras = document.createElement("canvas"); listras.width = 64; listras.height = 8
  const lx = listras.getContext("2d")!
  for (let k = 0; k < 8; k++) { lx.fillStyle = k % 2 ? "#f4f4f4" : "#d11a2a"; lx.fillRect(k * 8, 0, 8, 8) }
  const texListras = new CanvasTexture(listras); texListras.wrapS = texListras.wrapT = RepeatWrapping; texListras.repeat.set(1, larg / 8)
  g.add(new Mesh(new PlaneGeometry(larg, 1.2).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).translate(fimArea, 0.021, 0), noChao(new MeshBasicMaterial({ map: texListras }), -3)))

  // placas de distância dos dois lados, por fora do muro; e a contagem da área de frenagem
  const fora = p.muro + 1.4
  for (const [m, t] of D.placas) {
    const tex = texto([t], 256, 96, m === A.distancia ? "#111827" : "#1f2937", m === A.distancia ? "#facc15" : "#f8fafc", "#facc15")
    for (const lado of [1, -1]) { const pl = placa(tex, 3.2, 1.2, 1.4); pl.position.set(L + m, 0, -lado * fora); g.add(pl) }
  }
  for (const m of D.contagem) {
    const tex = texto([String(m)], 128, 96, "#b91c1c", "#ffffff", "#ffffff")
    for (const lado of [1, -1]) { const pl = placa(tex, 1.6, 1.2, 0.9); pl.position.set(fimArea - m, 0, -lado * fora); g.add(pl) }
  }
  const fim = texto(["FIM DA FRENAGEM"], 512, 96, "#b91c1c", "#ffffff", "#ffffff")
  for (const lado of [1, -1]) { const pl = placa(fim, 5, 1, 1.4); pl.position.set(fimArea, 0, -lado * fora); g.add(pl) }

  // as arquibancadas da largada, dos dois lados, de frente para a pista
  for (const lado of [1, -1]) {
    const a = arquibancada(140)
    a.position.set(L + 110, 0, -lado * (p.muro + 6))
    a.rotation.y = lado === 1 ? Math.PI : 0 // o +z da arquibancada aponta para longe da pista
    g.add(a)
  }

  // a árvore de Natal
  const arv = montarArvore()
  arv.grupo.position.set(L + D.arvore, 0, 0)
  g.add(arv.grupo)

  // os placares da chegada: um por faixa, do lado dela, de frente para quem chega
  const placares = ([0, 1] as const).map((k) => {
    const cv = document.createElement("canvas"); cv.width = 256; cv.height = 128
    const tex = new CanvasTexture(cv)
    const pl = placa(tex, 5, 2.5, 3.2)
    pl.position.set(L + A.distancia + 12, 0, (k === 0 ? -1 : 1) * (p.muro + 3))
    g.add(pl)
    return { cv, tex, ultimo: "" }
  })
  const pintarPlacar = (k: 0 | 1, et: number | null, kmh: number | null) => {
    const pl = placares[k], chave = `${et}|${kmh}`
    if (chave === pl.ultimo) return
    pl.ultimo = chave
    const x = pl.cv.getContext("2d")!
    x.fillStyle = "#050505"; x.fillRect(0, 0, 256, 128)
    x.strokeStyle = "#374151"; x.lineWidth = 6; x.strokeRect(0, 0, 256, 128)
    x.textAlign = "center"; x.textBaseline = "middle"
    x.fillStyle = "#fbbf24"; x.font = "bold 46px ui-monospace, monospace"
    x.fillText(et === null ? "-.---" : et.toFixed(3).replace(".", ","), 128, 44)
    x.fillStyle = "#f87171"; x.font = "bold 32px ui-monospace, monospace"
    x.fillText(kmh === null ? "--- km/h" : `${Math.round(kmh)} km/h`, 128, 96)
    pl.tex.needsUpdate = true
  }
  pintarPlacar(0, null, null); pintarPlacar(1, null, null)

  return { arvore: arv.acender, placar: pintarPlacar }
}

/** A árvore: poste, caixa preta e as lâmpadas de cada faixa, de frente para a largada (−x). */
function montarArvore(): { grupo: Group; acender: (e: EstadoArvore) => void } {
  const g = new Group()
  const escuro = new MeshLambertMaterial({ color: 0x15171a })
  const poste = new Mesh(new CylinderGeometry(0.08, 0.11, 2.1, 8), new MeshLambertMaterial({ color: 0x6b7280 })); poste.position.y = 1.05
  const caixa = new Mesh(new BoxGeometry(0.26, 2.3, 0.95), escuro); caixa.position.y = 3.2
  const base = new Mesh(new BoxGeometry(0.6, 0.3, 0.6), new MeshLambertMaterial({ color: 0xfacc15 })); base.position.y = 0.15
  g.add(poste, caixa, base)
  const lampada = (r: number, y: number, z: number, apagada: number, acesa: number) => {
    const m = new MeshBasicMaterial({ color: apagada })
    const brilho = new MeshBasicMaterial({ color: acesa, transparent: true, opacity: 0, depthWrite: false })
    const l = new Mesh(new CircleGeometry(r, 18).rotateY(-Math.PI / 2), m); l.position.set(-0.135, y, z)
    const h = new Mesh(new CircleGeometry(r * 2.3, 18).rotateY(-Math.PI / 2), brilho); h.position.set(-0.132, y, z)
    g.add(h, l)
    return (on: boolean) => { m.color.setHex(on ? acesa : apagada); brilho.opacity = on ? 0.35 : 0 }
  }
  type Liga = (on: boolean) => void
  const colunas: { estagio: Liga[]; amarelas: Liga[]; verde: Liga; vermelha: Liga }[] = []
  for (const z of [-0.24, 0.24]) {
    colunas.push({
      estagio: [lampada(0.055, 4.18, z - 0.07, 0x2b2610, 0xfff4b0), lampada(0.055, 4.18, z + 0.07, 0x2b2610, 0xfff4b0), lampada(0.055, 4.02, z - 0.07, 0x2b2610, 0xfff4b0), lampada(0.055, 4.02, z + 0.07, 0x2b2610, 0xfff4b0)],
      amarelas: [3.7, 3.4, 3.1].map((y) => lampada(0.12, y, z, 0x3a2a06, 0xffc21a)),
      verde: lampada(0.12, 2.75, z, 0x06260f, 0x2bff5f),
      vermelha: lampada(0.12, 2.42, z, 0x2a0707, 0xff2a1a),
    })
  }
  const acender = (e: EstadoArvore) => colunas.forEach((c, k) => {
    // as duas de cima são o pré-estágio, as duas de baixo o estágio
    c.estagio.forEach((l, n) => l(n < 2 ? (e.pre ?? e.estagio)[k] : e.estagio[k]))
    c.amarelas.forEach((l, n) => l(e.acesas > n))
    c.verde(e.verde[k]); c.vermelha(e.vermelha[k])
  })
  acender({ acesas: 0, estagio: [true, true], verde: [false, false], vermelha: [false, false] })
  return { grupo: g, acender }
}

/**
 * O paraquedas: cúpula listrada e cordas, montado para frente em +x (o referencial do carro).
 * Curto de propósito: com as cordas de verdade (~6 m) a cúpula ficava atrás da câmera.
 */
function montarParaquedas(): Group {
  const g = new Group()
  const cv = document.createElement("canvas"); cv.width = 128; cv.height = 8
  const x = cv.getContext("2d")!
  for (let k = 0; k < 8; k++) { x.fillStyle = k % 2 ? "#f4f4f4" : "#d11a2a"; x.fillRect(k * 16, 0, 16, 8) }
  const cupula = new Mesh(new SphereGeometry(0.95, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(Math.PI / 2).scale(0.8, 1, 1).translate(-2.7, 0, 0),
    new MeshLambertMaterial({ map: new CanvasTexture(cv), side: DoubleSide }))
  const pts: number[] = []
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; pts.push(0, 0, 0, -2.7, Math.cos(a) * 0.95, Math.sin(a) * 0.95) }
  const cordas = new LineSegments(new BufferGeometry().setAttribute("position", new Float32BufferAttribute(pts, 3)), new LineBasicMaterial({ color: 0xd1d5db }))
  g.add(cupula, cordas)
  g.visible = false
  return g
}

/** Põe (e enche) o paraquedas atrás do carro `g` conforme o arrasto dele; `t` balança o pano. */
export function posarParaquedas(g: Group, c: Carro, t: number) {
  const k = (c.paraquedas ?? 0) / ARRANCADA.paraquedas.cda
  let pq = g.userData.paraquedas as Group | undefined
  if (!pq) {
    if (k <= 0) return
    pq = montarParaquedas(); g.userData.paraquedas = pq
    g.add(pq)
  }
  pq.visible = k > 0
  if (!pq.visible) return
  pq.position.set(-c.def.comprimento / 2 + 0.1, 0.6, 0)
  const e = 0.3 + 0.7 * k
  pq.scale.set(0.5 + 0.5 * k, e, e)
  pq.rotation.set(0.05 * Math.sin(t * 5.3), 0.06 * Math.sin(t * 7.1), 0.04 * Math.sin(t * 6.2) - 0.06)
}
