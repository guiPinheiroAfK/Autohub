// AutoDash V4 — o que fica em volta da pista: céu, morros no horizonte, nuvens,
// arquibancada e boxes na reta, pneus nas curvas fechadas e placas de patrocínio.
// Só desenho, montado uma vez. Tudo de geometria simples e materiais sem textura
// pesada: o quadro seguia em ~1 ms e precisa continuar perto disso.
import {
  BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry,
  InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, PlaneGeometry, RepeatWrapping, type Scene, SphereGeometry,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { type Pista, pontoLateral } from "./pista"

export const CEU = { zenite: 0x4f8fd6, horizonte: 0xcfe4f4, morro: 0x7f9fae, morroLonge: 0xa9c2cf }

/** Gerador com semente: o cenário sai igual em toda visita. */
function sorteio(semente: number) {
  let s = semente
  return () => ((s = (s * 16807) % 2147483647) / 2147483647)
}

/** Centro e raio da pista (para pôr o horizonte em volta dela). */
function caixa(p: Pista) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (let i = 0; i < p.n; i++) { x0 = Math.min(x0, p.x[i]); x1 = Math.max(x1, p.x[i]); y0 = Math.min(y0, p.y[i]); y1 = Math.max(y1, p.y[i]) }
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, raio: Math.hypot(x1 - x0, y1 - y0) / 2 }
}

/** O ponto (x, y) está longe de todo trecho da pista? */
function livre(p: Pista, x: number, y: number, folga: number) {
  for (let j = 0; j < p.n; j += 3) if ((p.x[j] - x) ** 2 + (p.y[j] - y) ** 2 < folga * folga) return false
  return true
}

/** Céu: esfera por dentro com degradê do horizonte ao zênite. */
function ceu(raio: number): Mesh {
  const g = new SphereGeometry(raio, 32, 16)
  const pos = g.getAttribute("position"), cores = new Float32Array(pos.count * 3)
  const a = new Color(CEU.horizonte), b = new Color(CEU.zenite), c = new Color()
  for (let i = 0; i < pos.count; i++) {
    const h = Math.max(0, pos.getY(i) / raio)
    c.copy(a).lerp(b, Math.pow(h, 0.6))
    cores.set([c.r, c.g, c.b], i * 3)
  }
  g.setAttribute("color", new BufferAttribute(cores, 3))
  return new Mesh(g, new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false, depthWrite: false }))
}

/** Anel de morros baixos no horizonte, em duas camadas (a de trás mais clara). */
function morros(cx: number, cy: number, raio: number, cor: number, alt: number, semente: number): Mesh {
  const rnd = sorteio(semente), N = 96
  const alturas = Array.from({ length: N }, () => rnd())
  // suaviza: morro, não serra
  const h = alturas.map((_, i) => (alturas[(i + N - 1) % N] + 2 * alturas[i] + alturas[(i + 1) % N]) / 4)
  const pos: number[] = [], idx: number[] = []
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * Math.PI * 2, k = i % N
    const x = cx + Math.cos(t) * raio, z = -(cy + Math.sin(t) * raio)
    pos.push(x, -5, z, x, alt * (0.35 + h[k] * 1.1), z)
    if (i < N) { const v = i * 2; idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2) }
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3))
  g.setIndex(idx)
  return new Mesh(g, new MeshBasicMaterial({ color: cor, side: DoubleSide, fog: false }))
}

/** Nuvens: bolas brancas achatadas, em grupos. */
function nuvens(cx: number, cy: number, raio: number): InstancedMesh {
  const rnd = sorteio(91), N = 70
  const m = new InstancedMesh(new IcosahedronGeometry(1, 1), new MeshBasicMaterial({ color: 0xffffff, fog: false, transparent: true, opacity: 0.92 }), N)
  const o = new Object3D()
  let k = 0
  for (let n = 0; n < 14; n++) {
    const t = rnd() * Math.PI * 2, d = raio * (0.6 + rnd() * 1.4), y = 260 + rnd() * 160
    const x = cx + Math.cos(t) * d, z = -(cy + Math.sin(t) * d)
    for (let q = 0; q < 5 && k < N; q++, k++) {
      const s = 30 + rnd() * 40
      o.position.set(x + (rnd() - 0.5) * 120, y + rnd() * 15, z + (rnd() - 0.5) * 60)
      o.scale.set(s * 1.6, s * 0.45, s)
      o.updateMatrix(); m.setMatrixAt(k, o.matrix)
    }
  }
  m.count = k
  return m
}

/** Textura de torcida: pontinhos coloridos em fileiras. */
function texTorcida(): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 64
  const x = cv.getContext("2d")!, rnd = sorteio(5)
  x.fillStyle = "#5b6470"; x.fillRect(0, 0, 256, 64)
  const cores = ["#ef4444", "#facc15", "#3b82f6", "#f8fafc", "#22c55e", "#f97316", "#a855f7", "#111827"]
  for (let f = 0; f < 8; f++) for (let c = 0; c < 64; c++) {
    if (rnd() < 0.18) continue
    x.fillStyle = cores[Math.floor(rnd() * cores.length)]
    x.fillRect(c * 4 + 1, f * 8 + 1, 3, 5)
  }
  return new CanvasTexture(cv)
}

/** Arquibancada de degraus com torcida e cobertura, ao longo de `comp` metros. */
function arquibancada(comp: number): Group {
  const g = new Group(), degraus = 8
  const concreto = new MeshLambertMaterial({ color: 0x9aa1a9 })
  const torcida = texTorcida(); torcida.repeat.set(comp / 40, 1); torcida.wrapS = RepeatWrapping
  const gente = new MeshLambertMaterial({ map: torcida })
  // as peças de cada material juntas numa geometria (poucas chamadas de desenho)
  const deConcreto: BufferGeometry[] = [], deGente: BufferGeometry[] = []
  for (let d = 0; d < degraus; d++) (d % 2 ? deConcreto : deGente).push(new BoxGeometry(comp, 0.9, 1.4).translate(0, 0.45 + d * 0.9, d * 1.4))
  const alto = degraus * 0.9 + 3
  deConcreto.push(new BoxGeometry(comp, alto, 0.4).translate(0, alto / 2, degraus * 1.4))
  for (let x = -comp / 2 + 5; x < comp / 2; x += 15) deConcreto.push(new BoxGeometry(0.3, alto, 0.3).translate(x, alto / 2, -0.4))
  g.add(new Mesh(mergeGeometries(deConcreto)!, concreto), new Mesh(mergeGeometries(deGente)!, gente))
  const teto = new Mesh(new BoxGeometry(comp, 0.3, degraus * 1.4 + 2), new MeshLambertMaterial({ color: 0xe5e7eb })); teto.position.set(0, alto, degraus * 0.7)
  teto.rotation.x = -0.08
  g.add(teto)
  return g
}

/** Prédio dos boxes: bloco comprido com portas de garagem e uma faixa de vidro. */
function boxes(comp: number): Group {
  const g = new Group()
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 64
  const x = cv.getContext("2d")!
  x.fillStyle = "#e5e7eb"; x.fillRect(0, 0, 256, 64)
  for (let i = 0; i < 4; i++) { x.fillStyle = "#374151"; x.fillRect(i * 64 + 8, 18, 48, 46); x.fillStyle = "#4b5563"; for (let l = 0; l < 6; l++) x.fillRect(i * 64 + 8, 20 + l * 7, 48, 2) }
  x.fillStyle = "#1d4ed8"; x.fillRect(0, 0, 256, 10)
  const t = new CanvasTexture(cv); t.wrapS = RepeatWrapping; t.repeat.set(comp / 24, 1)
  const frente = new Mesh(new PlaneGeometry(comp, 6), new MeshLambertMaterial({ map: t })); frente.position.set(0, 3, -0.01)
  frente.rotation.y = Math.PI // de frente para a pista (-z)
  const bloco = new Mesh(new BoxGeometry(comp, 6, 14), new MeshLambertMaterial({ color: 0xd1d5db })); bloco.position.set(0, 3, 7)
  const vidro = new Mesh(new BoxGeometry(comp, 2.4, 10), new MeshLambertMaterial({ color: 0x1f2937 })); vidro.position.set(0, 7.2, 7)
  const laje = new Mesh(new BoxGeometry(comp + 2, 0.4, 16), new MeshLambertMaterial({ color: 0xf3f4f6 })); laje.position.set(0, 8.6, 7)
  g.add(bloco, frente, vidro, laje)
  return g
}

/** Placa de patrocínio (só marcas da casa). */
function outdoor(texto: string, fundo: string, cor: string): Mesh {
  const cv = document.createElement("canvas"); cv.width = 512; cv.height = 96
  const x = cv.getContext("2d")!
  x.fillStyle = fundo; x.fillRect(0, 0, 512, 96)
  x.fillStyle = cor; x.font = "bold 64px system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"
  x.fillText(texto, 256, 52)
  return new Mesh(new PlaneGeometry(10, 1.9), new MeshBasicMaterial({ map: new CanvasTexture(cv), side: DoubleSide }))
}

const MARCAS = [["AUTOHUB", "#111827", "#facc15"], ["AUTODASH", "#d11a2a", "#ffffff"], ["V4", "#1d4ed8", "#ffffff"], ["GARAGEM", "#f8fafc", "#111827"]] as const

/** Monta tudo em volta da pista. Devolve o que precisa acompanhar a câmera (céu). */
export function montarCenario(s: Scene, p: Pista): { ceu: Mesh; bandeiras: Mesh[] } {
  const { cx, cy, raio } = caixa(p)
  const ceuM = ceu(2200); ceuM.renderOrder = -1
  s.add(ceuM)
  s.add(morros(cx, cy, Math.max(1500, raio + 900), CEU.morroLonge, 230, 3), morros(cx, cy, Math.max(1100, raio + 600), CEU.morro, 140, 11))
  s.add(nuvens(cx, cy, raio + 600))

  // reta dos boxes: arquibancada de um lado, boxes do outro (onde houver espaço)
  const rumo = p.rumo[0]
  for (const lado of [1, -1]) {
    const d = p.muro + 6
    const q = pontoLateral(p, 0, lado * d)
    if (!livre(p, pontoLateral(p, 0, lado * (d + 20)).x, pontoLateral(p, 0, lado * (d + 20)).y, p.muro + 4)) continue
    const obj = lado === 1 ? arquibancada(110) : boxes(140)
    obj.position.set(q.x, 0, -q.y)
    // o eixo +z do objeto aponta para longe da pista
    obj.rotation.y = rumo + (lado === 1 ? Math.PI : 0)
    s.add(obj)
  }

  // pneus empilhados por fora das curvas fechadas, encostados no muro
  const pneus: { x: number; y: number }[] = []
  for (const c of p.curvas) {
    if (c.raio > 120) continue
    for (let i = c.ini - 20; i < c.fim + 10; i += 2) {
      for (const camada of [0, 1]) {
        const q = pontoLateral(p, i, -c.lado * (p.muro + 0.5 + camada * 0.7))
        pneus.push(q)
      }
    }
  }
  const pilha = new InstancedMesh(new CylinderGeometry(0.33, 0.33, 0.9, 10), new MeshLambertMaterial({ color: 0x1a1a1a }), pneus.length)
  const faixa = new InstancedMesh(new CylinderGeometry(0.335, 0.335, 0.18, 10), new MeshLambertMaterial({ color: 0xf4f4f4 }), pneus.length)
  const o = new Object3D()
  pneus.forEach((q, k) => {
    o.position.set(q.x, 0.45, -q.y); o.updateMatrix(); pilha.setMatrixAt(k, o.matrix)
    o.position.y = 0.6; o.updateMatrix(); faixa.setMatrixAt(k, o.matrix)
  })
  s.add(pilha, faixa)

  // placas de patrocínio nas retas, por fora
  const rnd = sorteio(23), postes: BufferGeometry[] = []
  let n = 0
  for (let i = 30; i < p.n; i += 90) {
    if (Math.abs(p.k[i]) > 1 / 300) continue
    const lado = rnd() < 0.5 ? -1 : 1, q = pontoLateral(p, i, lado * (p.muro + 3))
    if (!livre(p, q.x, q.y, p.muro + 2)) continue
    const [t, f, c] = MARCAS[n++ % MARCAS.length]
    const m = outdoor(t, f, c)
    m.position.set(q.x, 1.6, -q.y)
    m.rotation.y = p.rumo[i] + (lado > 0 ? 0 : Math.PI) // ao longo da pista, a frente virada para ela
    s.add(m)
    for (const dx of [-4, 4]) postes.push(new BoxGeometry(0.15, 1.6, 0.15).translate(q.x + Math.cos(p.rumo[i]) * dx, 0.8, -(q.y + Math.sin(p.rumo[i]) * dx)))
  }
  if (postes.length) s.add(new Mesh(mergeGeometries(postes)!, new MeshLambertMaterial({ color: 0x4b5563 })))
  // bandeiras na reta, dos dois lados: mostram o vento (rodam e esticam com ele)
  const bandeiras: Mesh[] = []
  const cores = [0xd11a2a, 0xfacc15, 0x1d5fd6, 0xf4f4f4]
  const pano = new PlaneGeometry(1.8, 1.1, 6, 1).translate(0.9, 0, 0) // presa no mastro pela ponta
  const mastro = new CylinderGeometry(0.06, 0.08, 8, 6)
  const matMastro = new MeshLambertMaterial({ color: 0xd1d5db })
  for (let k = 0; k < 4; k++) {
    const i = (k * 18 + 10) % p.n, lado = k % 2 ? 1 : -1
    const q = pontoLateral(p, i, lado * (p.muro + 2))
    const m = new Mesh(mastro, matMastro); m.position.set(q.x, 4, -q.y)
    const b = new Mesh(pano, new MeshLambertMaterial({ color: cores[k], side: DoubleSide })); b.position.set(q.x, 7.3, -q.y)
    s.add(m, b); bandeiras.push(b)
  }
  return { ceu: ceuM, bandeiras }
}
