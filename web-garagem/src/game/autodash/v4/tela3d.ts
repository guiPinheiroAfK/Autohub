// AutoDash V4 — a tela de proteção em cima do muro (dono, 15/12: "ainda parece que falta a
// própria tela em cima dos muros dividindo tudo"). Como nos autódromos de verdade: o alambrado
// de 2,6 m sobre o muro e, no alto, o braço de 1,2 m dobrado a 45° para dentro da pista (a
// tela de segurar carro e pedaço), preso em postes a cada 5 m, com cabos no pé, na dobra e na ponta. Só desenho: a física segue com o muro.
//
// Três chamadas de desenho: a tela dos dois lados (uma faixa com textura de losangos, meio
// transparente, que de longe vira um véu cinza), os cabos de cima e de baixo e os postes.
import { BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, RepeatWrapping, Vector3 } from "three"
import { type Pista, pontoLateral } from "./pista"

/**
 * Medidas (m): o muro, a parte reta da tela acima dele, o braço dobrado no alto (dono, 18/12, com
 * a foto do Bahrein: "a grade não tem aquela envergada por cima... entortadinha em cima pro carro
 * não sair"), o ângulo do braço (graus a partir do de pé, para dentro da pista), o vão dos postes
 * e o tamanho do losango.
 */
export const TELA_MURO = { muro: 0.9, alto: 2.6, dobra: 1.2, angulo: 45, poste: 5, malha: 0.45 }

/** O perfil da tela visto de lado: [quanto entra na pista, altura acima do muro], do pé à ponta. */
export function perfilDaTela(): [number, number][] {
  const T = TELA_MURO, a = (T.angulo * Math.PI) / 180
  return [[0, 0], [0, T.alto], [T.dobra * Math.sin(a), T.alto + T.dobra * Math.cos(a)]]
}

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

/** Um poste: o pé no muro, o joelho onde a tela dobra e a ponta do braço (na cena). */
export interface PosteDaTela { pe: Vector3; joelho: Vector3; topo: Vector3; rumo: number }

/**
 * Onde vai a tela: os trechos de muro de cada lado (`temMuro(i, lado)`: na frente das garagens o
 * muro dá lugar a elas). Devolve a malha da tela (a parte reta e o braço dobrado), os cabos (no pé,
 * na dobra e na ponta) e os postes.
 */
export function geometriaDaTela(p: Pista, temMuro: (i: number, lado: number) => boolean): { tela: BufferGeometry; cabos: BufferGeometry; postes: PosteDaTela[] } {
  const T = TELA_MURO, perfil = perfilDaTela(), pos: number[] = [], uv: number[] = [], idx: number[] = [], postes: PosteDaTela[] = []
  // o comprimento da tela no perfil, até cada ponto (a textura não estica na dobra)
  const vAte = perfil.map((_, k) => perfil.slice(1, k + 1).reduce((s, q, m) => s + Math.hypot(q[0] - perfil[m][0], q[1] - perfil[m][1]), 0))
  const cpos: number[] = [], cidx: number[] = []
  let cv = 0
  const passo = p.comprimento / p.n, cada = Math.max(1, Math.round(T.poste / passo))
  let v = 0
  const ponto = (i: number, lado: number, q: [number, number]) => {
    const r = pontoLateral(p, i, lado * (p.muro - q[0]))
    return [r.x, p.z[i % p.n] + T.muro + q[1], -r.y] as const
  }
  for (const lado of [1, -1]) {
    let s = 0 // m andados ao longo do muro
    for (let i = 0; i < p.n; i += 2) {
      const j = (i + 2) % p.n
      if (!temMuro(i, lado) || !temMuro(j, lado)) { s += 2 * passo; continue }
      const a0 = pontoLateral(p, i, lado * p.muro), b0 = pontoLateral(p, j, lado * p.muro)
      const comp = Math.hypot(b0.x - a0.x, b0.y - a0.y)
      // uma faixa por trecho do perfil (a parte reta e o braço)
      for (let k = 0; k + 1 < perfil.length; k++) {
        pos.push(...ponto(i, lado, perfil[k]), ...ponto(i, lado, perfil[k + 1]), ...ponto(j, lado, perfil[k]), ...ponto(j, lado, perfil[k + 1]))
        uv.push(s / T.malha, vAte[k] / T.malha, s / T.malha, vAte[k + 1] / T.malha, (s + comp) / T.malha, vAte[k] / T.malha, (s + comp) / T.malha, vAte[k + 1] / T.malha)
        idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3)
        v += 4
      }
      // cabos de 7 cm: no pé, na dobra e na ponta
      for (const q of perfil) {
        const a = ponto(i, lado, q), b = ponto(j, lado, q)
        cpos.push(a[0], a[1], a[2], a[0], a[1] + 0.07, a[2], b[0], b[1], b[2], b[0], b[1] + 0.07, b[2])
        cidx.push(cv, cv + 2, cv + 1, cv + 1, cv + 2, cv + 3)
        cv += 4
      }
      for (const k of [i, i + 1]) if (k % cada === 0) {
        const [pe, joelho, ponta] = perfil.map((q) => new Vector3(...ponto(k, lado, q)))
        pe.y -= 0.05; ponta.y += 0.08
        postes.push({ pe, joelho, topo: ponta, rumo: p.rumo[k % p.n] })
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
    // dois canos por poste: o de pé até a dobra e o braço até a ponta (uma chamada só)
    const m = new InstancedMesh(new BoxGeometry(0.08, 1, 0.08).translate(0, 0.5, 0), new MeshLambertMaterial({ color: 0x8b9299 }), postes.length * 2)
    const x = new Vector3(), y = new Vector3(), z = new Vector3(), M = new Matrix4()
    postes.forEach((q, k) => {
      x.set(Math.cos(q.rumo), 0, -Math.sin(q.rumo))
      for (const [n, de, ate] of [[0, q.pe, q.joelho], [1, q.joelho, q.topo]] as const) {
        y.subVectors(ate, de)
        z.crossVectors(x, y).normalize()
        M.makeBasis(x, y, z).setPosition(de)
        m.setMatrixAt(k * 2 + n, M)
      }
    })
    g.add(m)
  }
  return g
}
