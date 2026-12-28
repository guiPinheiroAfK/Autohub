// AutoDash V4 — os raios de luz (dono, 28/12, do vídeo: "raios crepusculares: o sol passa entre os
// picos"). Três peças, todas aditivas e sem luz de verdade (nada de sombra nova, nada de passe a mais):
// - o facho da lua entrando pela janela do Quarto até o taco, azulado, mais forte perto da janela;
// - a poeira que flutua no facho e no cone do abajur (pontinhos que só aparecem dentro da luz);
// - no pôr do sol ao ar livre, o leque de raios saindo do sol, que só se vê olhando para ele.
import { AdditiveBlending, BufferAttribute, CanvasTexture, BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial, type PerspectiveCamera, Points, PointsMaterial, type Scene, Vector3 } from "three"

export const RAIOS = {
  /** A lua pela janela: a direção (cena, para dentro do quarto), a cor e o brilho na janela e no chão. */
  lua: { dir: [0.28, -0.62, -1] as const, cor: [0.55, 0.68, 1.0] as const, janela: 0.2, chao: 0.04 },
  /** A poeira: quantos grãos por facho, o tamanho (m) e quanto ela anda (m). */
  poeira: { graos: 260, tamanho: 0.7, anda: 3, brilho: 0.4 },
  /** O pôr do sol: a distância do leque, quantos raios, o comprimento e o brilho; a altura máxima
   *  do sol (seno) em que ainda há raios. */
  leque: { longe: 900, raios: 9, comprimento: 520, brilho: 0.13, solBaixo: 0.42, cor: [1.0, 0.78, 0.5] as const },
}

function quad(pos: number[], cor: number[], a: Vector3, b: Vector3, c: Vector3, d: Vector3, ca: number[], cc: number[]) {
  // a, b na janela; c, d no chão (b-c e a-d são as arestas compridas)
  pos.push(...a.toArray(), ...b.toArray(), ...c.toArray(), ...a.toArray(), ...c.toArray(), ...d.toArray())
  cor.push(...ca, ...ca, ...cc, ...ca, ...cc, ...cc)
}

/** O facho da lua pela janela (x do meio, largura, peitoril e altura em m; `S` a parede; `chao` a altura). */
export function fachoDaJanela(s: Scene, j: { x: number; larg: number; pe: number; alto: number }, S: number, chao: number): Mesh {
  const R = RAIOS.lua, d = new Vector3(...R.dir).normalize()
  const cantos = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([sx, sy]) => new Vector3(j.x + sx * j.larg / 2, chao + j.pe + sy * j.alto, -S - 0.5))
  const noChao = cantos.map((p) => p.clone().addScaledVector(d, (p.y - chao - 0.05) / -d.y))
  const pos: number[] = [], cor: number[] = []
  const ca = [R.cor[0] * R.janela, R.cor[1] * R.janela, R.cor[2] * R.janela], cc = [R.cor[0] * R.chao, R.cor[1] * R.chao, R.cor[2] * R.chao]
  for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; quad(pos, cor, cantos[k], cantos[n], noChao[n], noChao[k], ca, cc) }
  // a mancha da janela no taco
  quad(pos, cor, noChao[0], noChao[1], noChao[2], noChao[3], cc.map((v) => v * 2.5), cc.map((v) => v * 2.5))
  const g = new BufferGeometry()
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute("color", new BufferAttribute(new Float32Array(cor), 3))
  const m = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false }))
  m.name = "facho-da-lua"; m.renderOrder = 2
  s.add(m)
  return m
}

/** O grão redondo e macio (sem ele o ponto é um quadrado). */
let grao: CanvasTexture | null = null
function texGrao() {
  if (grao) return grao
  const c = document.createElement("canvas"); c.width = c.height = 32
  const x = c.getContext("2d")!, g = x.createRadialGradient(16, 16, 0, 16, 16, 16)
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.4, "rgba(255,255,255,.5)"); g.addColorStop(1, "rgba(255,255,255,0)")
  x.fillStyle = g; x.fillRect(0, 0, 32, 32)
  return (grao = new CanvasTexture(c))
}

/** A poeira no ar, dentro de uma caixa (centro, meia-largura em x, y, z) da cena, com a cor da luz. */
export function poeira(s: Scene, centro: Vector3, meia: Vector3, cor: number): Points {
  const P = RAIOS.poeira, pos = new Float32Array(P.graos * 3), semente = new Float32Array(P.graos)
  let r = 9001
  const a = () => ((r = (r * 16807) % 2147483647) / 2147483647)
  for (let k = 0; k < P.graos; k++) {
    pos[k * 3] = centro.x + (a() * 2 - 1) * meia.x; pos[k * 3 + 1] = centro.y + (a() * 2 - 1) * meia.y; pos[k * 3 + 2] = centro.z + (a() * 2 - 1) * meia.z
    semente[k] = a() * 100
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new BufferAttribute(pos, 3)); g.setAttribute("semente", new BufferAttribute(semente, 1))
  const mat = new PointsMaterial({ map: texGrao(), color: cor, size: P.tamanho, sizeAttenuation: true, transparent: true, opacity: P.brilho, blending: AdditiveBlending, depthWrite: false, fog: false })
  const uTempo = { value: 0 }
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTempo = uTempo
    sh.vertexShader = "uniform float uTempo;\nattribute float semente;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
	transformed += vec3(sin(uTempo * 0.21 + semente), sin(uTempo * 0.13 + semente * 1.7), cos(uTempo * 0.17 + semente * 0.6)) * ${P.anda.toFixed(1)};`)
  }
  mat.customProgramCacheKey = () => "poeira"
  const p = new Points(g, mat)
  p.name = "poeira"; p.frustumCulled = false
  p.onBeforeRender = () => { uTempo.value = performance.now() / 1000 }
  s.add(p)
  return p
}

/** O leque de raios do sol baixo; `quadro` o põe atrás do sol, virado para a câmera, a cada quadro. */
export class LequeDoSol {
  readonly malha: Mesh
  private readonly dir: Vector3
  constructor(s: Scene, sol: readonly [number, number, number]) {
    const L = RAIOS.leque
    this.dir = new Vector3(...sol).normalize()
    const pos: number[] = [], cor: number[] = []
    let r = 31
    const a = () => ((r = (r * 16807) % 2147483647) / 2147483647)
    for (let k = 0; k < L.raios; k++) {
      // um raio: um triângulo fino do sol para fora, largo na ponta, apagando
      const ang = -Math.PI * 0.95 + (k + a() * 0.6) * (Math.PI * 1.9 / L.raios), abre = 0.04 + a() * 0.05, comp = L.comprimento * (0.6 + a() * 0.6)
      const b = L.brilho * (0.5 + a() * 0.7)
      const p1 = [Math.cos(ang - abre) * comp, Math.sin(ang - abre) * comp, 0], p2 = [Math.cos(ang + abre) * comp, Math.sin(ang + abre) * comp, 0]
      pos.push(0, 0, 0, ...p1, ...p2)
      cor.push(L.cor[0] * b, L.cor[1] * b, L.cor[2] * b, 0, 0, 0, 0, 0, 0)
    }
    const g = new BufferGeometry()
    g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("color", new BufferAttribute(new Float32Array(cor), 3))
    this.malha = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false }))
    this.malha.name = "leque-do-sol"; this.malha.frustumCulled = false; this.malha.renderOrder = -1
    s.add(this.malha)
  }

  /** O sol baixo o bastante para ter raios? */
  static quer(sol: readonly [number, number, number]) { const v = new Vector3(...sol).normalize(); return v.y > 0.02 && v.y < RAIOS.leque.solBaixo }

  quadro(cam: PerspectiveCamera, t: number) {
    const m = this.malha
    m.position.copy(cam.position).addScaledVector(this.dir, RAIOS.leque.longe)
    m.lookAt(cam.position)
    m.rotateZ(Math.sin(t * 0.05) * 0.04) // os raios mexem devagar, como a luz passando nas nuvens
  }
}
