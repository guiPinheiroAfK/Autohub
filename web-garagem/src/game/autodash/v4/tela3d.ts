// AutoDash V4 — a tela de proteção em cima do muro (dono, 15/12: "ainda parece que falta a
// própria tela em cima dos muros dividindo tudo"). Como nos autódromos de verdade: o alambrado
// de 2,8 m sobre o muro, com o alto inclinado para dentro da pista, preso em postes a cada 5 m,
// com um cabo grosso embaixo e outro em cima. Só desenho: a física segue com o muro.
//
// Três chamadas de desenho: a tela dos dois lados (uma faixa com textura de losangos, meio
// transparente, que de longe vira um véu cinza), os cabos de cima e de baixo e os postes.
import { BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, RepeatWrapping, Vector3 } from "three"
import { type Pista, pontoLateral } from "./pista"

/** Medidas (m): o muro, a altura da tela acima dele, quanto o alto entra na pista, o vão dos postes e o tamanho do losango. */
export const TELA_MURO = { muro: 0.9, alto: 2.8, inclina: 0.45, poste: 5, malha: 0.45 }

/** O losango do alambrado, com os cabos de baixo e de cima (a textura se repete pela tela). */
function texAlambrado(): CanvasTexture {
  const N = 64, cv = document.createElement("canvas"); cv.width = N; cv.height = N
  const x = cv.getContext("2d")!
  x.clearRect(0, 0, N, N)
  x.strokeStyle = "rgba(150,157,165,0.95)"; x.lineWidth = 5
  x.beginPath()
  // duas diagonais em cada sentido: os losangos fecham na emenda da repetição
  for (const d of [-N, 0, N]) { x.moveTo(d, 0); x.lineTo(d + N, N); x.moveTo(d + N, 0); x.lineTo(d, N) }
  x.stroke()
  const t = new CanvasTexture(cv)
  t.wrapS = t.wrapT = RepeatWrapping
  return t
}

/**
 * Onde vai a tela: os trechos de muro de cada lado (`temMuro(i, lado)`: na frente das garagens o
 * muro dá lugar a elas). Devolve a malha da tela e as posições dos postes (pé e topo, na cena).
 */
export function geometriaDaTela(p: Pista, temMuro: (i: number, lado: number) => boolean): { tela: BufferGeometry; cabos: BufferGeometry; postes: { pe: Vector3; topo: Vector3; rumo: number }[] } {
  const T = TELA_MURO, pos: number[] = [], uv: number[] = [], idx: number[] = [], postes: { pe: Vector3; topo: Vector3; rumo: number }[] = []
  // os cabos: uma fita de 7 cm no alto e outra no pé da tela (de longe, é o que desenha a linha dela)
  const cpos: number[] = [], cidx: number[] = []
  let cv = 0
  const passo = p.comprimento / p.n, cada = Math.max(1, Math.round(T.poste / passo))
  let v = 0
  for (const lado of [1, -1]) {
    let s = 0 // m andados ao longo do muro (a textura não estica nas curvas)
    for (let i = 0; i < p.n; i += 2) {
      const j = (i + 2) % p.n
      if (!temMuro(i, lado) || !temMuro(j, lado)) { s += 2 * passo; continue }
      const a0 = pontoLateral(p, i, lado * p.muro), a1 = pontoLateral(p, i, lado * (p.muro - T.inclina))
      const b0 = pontoLateral(p, j, lado * p.muro), b1 = pontoLateral(p, j, lado * (p.muro - T.inclina))
      const comp = Math.hypot(b0.x - a0.x, b0.y - a0.y)
      const za = p.z[i] + T.muro, zb = p.z[j] + T.muro
      pos.push(a0.x, za, -a0.y, a1.x, za + T.alto, -a1.y, b0.x, zb, -b0.y, b1.x, zb + T.alto, -b1.y)
      uv.push(s / T.malha, 0, s / T.malha, T.alto / T.malha, (s + comp) / T.malha, 0, (s + comp) / T.malha, T.alto / T.malha)
      idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3)
      v += 4
      for (const f of [0, 0.97]) {
        const h0 = T.alto * f, h1 = h0 + 0.07, ax = a0.x + (a1.x - a0.x) * f, ay = a0.y + (a1.y - a0.y) * f, bx = b0.x + (b1.x - b0.x) * f, by = b0.y + (b1.y - b0.y) * f
        cpos.push(ax, za + h0, -ay, ax, za + h1, -ay, bx, zb + h0, -by, bx, zb + h1, -by)
        cidx.push(cv, cv + 2, cv + 1, cv + 1, cv + 2, cv + 3)
        cv += 4
      }
      for (const k of [i, i + 1]) if (k % cada === 0) {
        const q0 = pontoLateral(p, k, lado * p.muro), q1 = pontoLateral(p, k, lado * (p.muro - T.inclina))
        postes.push({ pe: new Vector3(q0.x, p.z[k % p.n] + T.muro - 0.05, -q0.y), topo: new Vector3(q1.x, p.z[k % p.n] + T.muro + T.alto + 0.08, -q1.y), rumo: p.rumo[k % p.n] })
      }
      s += comp
    }
  }
  const tela = new BufferGeometry()
  tela.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3))
  tela.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2))
  tela.setIndex(idx)
  tela.computeVertexNormals()
  const cabos = new BufferGeometry()
  cabos.setAttribute("position", new BufferAttribute(new Float32Array(cpos), 3))
  cabos.setIndex(cidx)
  cabos.computeVertexNormals()
  return { tela, cabos, postes }
}

/** Monta a tela e os postes (`aniso`: a filtragem da textura, nítida de lado). */
export function montarTela(p: Pista, temMuro: (i: number, lado: number) => boolean, aniso = 1): Group {
  const g = new Group(), { tela, cabos, postes } = geometriaDaTela(p, temMuro)
  const tex = texAlambrado(); tex.anisotropy = aniso
  const malha = new Mesh(tela, new MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false, side: DoubleSide, alphaTest: 0.02 }))
  malha.renderOrder = 1
  g.add(malha, new Mesh(cabos, new MeshLambertMaterial({ color: 0x6b7280, side: DoubleSide })))
  if (postes.length) {
    // o poste: um cano fino de 1 m de pé, esticado do pé ao topo (inclinado com a tela)
    const m = new InstancedMesh(new BoxGeometry(0.08, 1, 0.08).translate(0, 0.5, 0), new MeshLambertMaterial({ color: 0x8b9299 }), postes.length)
    const x = new Vector3(), y = new Vector3(), z = new Vector3(), M = new Matrix4()
    postes.forEach((q, k) => {
      x.set(Math.cos(q.rumo), 0, -Math.sin(q.rumo))
      y.subVectors(q.topo, q.pe)
      z.crossVectors(x, y).normalize().multiplyScalar(1)
      M.makeBasis(x, y, z).setPosition(q.pe)
      m.setMatrixAt(k, M)
    })
    g.add(m)
  }
  return g
}
