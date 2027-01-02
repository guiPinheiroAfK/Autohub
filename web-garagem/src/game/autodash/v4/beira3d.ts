// AutoDash V4 — a beira da pista com cara de autódromo de verdade (dono, 29/12, melhoria 4): o
// guard-rail triplo de aço nas curvas, no lugar do muro de concreto, e as placas de freada
// 300/200/100 num atlas e numa malha só. Só desenho: a física segue com o muro onde ele estava
// (bordas.ts), e a face do guard-rail fica exatamente na linha do muro.
import { BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshPhongMaterial, Object3D, PlaneGeometry, SRGBColorSpace } from "three"
import type { Clima } from "./clima"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { placasDoMuro } from "./arredores"
import { type Pista, pontoLateral } from "./pista"

export const BEIRA = {
  /** Curvatura (1/m) a partir da qual o trecho leva guard-rail, olhando `janela` amostras para cada lado. */
  curva: 1 / 260,
  janela: 18,
  /** Trechos de guard-rail mais curtos que isto (m) ficam concreto (não vira remendo). */
  minimo: 24,
  /** As três lâminas: o pé da primeira (m), a altura de cada uma e o passo entre elas. */
  laminas: { pe: 0.1, alt: 0.27, passo: 0.28, n: 3 },
  /** O perfil da lâmina em W: [fração da altura, recuo (m) para fora da pista]. */
  perfil: [[0, 0.07], [0.22, 0], [0.5, 0.085], [0.78, 0], [1, 0.07]] as const,
  /** O poste: a cada quantos m, o recuo atrás da lâmina e a altura. */
  poste: { cada: 4, recuo: 0.2, alt: 0.95 },
  cor: { lamina: 0xb9c0c6, poste: 0x5f666d },
  /** Na chuva o aço molhado brilha: o brilho especular da lâmina (MeshPhong). */
  molhado: { especular: 0x8a9098, brilho: 70 },
  /** As placas de freada, da maior para a menor, e o espaço que pedem antes da curva (m). */
  freada: [[[300, 200, 100], 330], [[150, 100, 50], 170], [[100, 50], 0]] as const,
}

/**
 * Onde vai guard-rail, por lado (`[lado 1, lado -1]`, uma marca por amostra): nas curvas, onde há
 * muro e não há placa de patrocínio colada nele.
 */
export function trechosDeGuardRail(p: Pista, temMuro: (i: number, lado: number) => boolean): [Uint8Array, Uint8Array] {
  const B = BEIRA, passo = p.comprimento / p.n, nPlaca = Math.round(12 / passo)
  const curva = new Uint8Array(p.n)
  for (let i = 0; i < p.n; i++) {
    for (let j = -B.janela; j <= B.janela; j++) if (Math.abs(p.k[(i + j + p.n) % p.n]) > B.curva) { curva[i] = 1; break }
  }
  const lados: [Uint8Array, Uint8Array] = [new Uint8Array(p.n), new Uint8Array(p.n)]
  const comPlaca = [new Uint8Array(p.n), new Uint8Array(p.n)]
  for (const { i, lado } of placasDoMuro(p)) for (let j = -2; j <= nPlaca + 2; j++) comPlaca[lado > 0 ? 0 : 1][(i + j + p.n) % p.n] = 1
  const minimo = Math.round(B.minimo / passo)
  lados.forEach((m, k) => {
    const lado = k === 0 ? 1 : -1
    for (let i = 0; i < p.n; i++) m[i] = curva[i] && !comPlaca[k][i] && temMuro(i, lado) ? 1 : 0
    // tira os trechos curtos (dá a volta na pista: o fim encosta no começo)
    const visto = new Uint8Array(p.n)
    for (let i = 0; i < p.n; i++) {
      if (!m[i] || visto[i]) continue
      let a = i; while (m[(a - 1 + p.n) % p.n] && (a - 1 + p.n) % p.n !== i) a = (a - 1 + p.n) % p.n
      const trecho: number[] = []
      for (let j = a; m[j] && !visto[j]; j = (j + 1) % p.n) { visto[j] = 1; trecho.push(j) }
      if (trecho.length < minimo) for (const j of trecho) m[j] = 0
    }
  })
  return lados
}

/** As lâminas (uma malha) e os postes (instanciados) do guard-rail dos dois lados. */
/** Quanto a cor escurece molhada (aço, pedra, brita): a água tira o pó claro da superfície. */
export const MOLHADO = 0.72

export function guardRail(p: Pista, trechos: [Uint8Array, Uint8Array], tempo: Clima["tempo"] = "seco"): Object3D[] {
  const B = BEIRA, L = B.laminas, P = B.perfil.length, passo = p.comprimento / p.n
  const pos: number[] = [], idx: number[] = []
  const postes: { x: number; y: number; z: number; r: number }[] = []
  const cadaPoste = Math.max(1, Math.round(B.poste.cada / passo))
  let v = 0
  trechos.forEach((m, k) => {
    const lado = k === 0 ? 1 : -1
    for (let i = 0; i < p.n; i += 2) {
      const j = (i + 2) % p.n
      if (!m[i] || !m[j]) continue
      for (let r = 0; r < L.n; r++) {
        const pe = L.pe + r * L.passo
        for (const a of [i, j]) for (const [f, recuo] of B.perfil) {
          const q = pontoLateral(p, a, lado * (p.muro + recuo))
          pos.push(q.x, p.z[a] + pe + f * L.alt, -q.y)
        }
        // a face de dentro virada para a pista (o lado -1 tem o giro ao contrário)
        for (let s = 0; s < P - 1; s++) {
          const a0 = v + s, a1 = v + s + 1, b0 = v + P + s, b1 = v + P + s + 1
          idx.push(...(lado > 0 ? [a0, a1, b0, a1, b1, b0] : [a0, b0, a1, a1, b0, b1]))
        }
        v += 2 * P
      }
    }
    for (let i = 0; i < p.n; i += cadaPoste) {
      if (!m[i]) continue
      const q = pontoLateral(p, i, lado * (p.muro + B.poste.recuo))
      postes.push({ x: q.x, y: q.y, z: p.z[i], r: p.rumo[i] })
    }
  })
  if (!v) return []
  const g = new BufferGeometry()
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  // na chuva (melhoria 5) a lâmina escurece e ganha o brilho do aço molhado; o poste só escurece
  const chuva = tempo === "chuva"
  const laminas = new Mesh(g, chuva
    ? new MeshPhongMaterial({ color: new Color(B.cor.lamina).multiplyScalar(MOLHADO), specular: B.molhado.especular, shininess: B.molhado.brilho, side: 2 })
    : new MeshLambertMaterial({ color: B.cor.lamina, side: 2 }))
  laminas.name = "guard-rail"
  const ps = new InstancedMesh(new BoxGeometry(0.14, B.poste.alt + 1, 0.1).translate(0, (B.poste.alt - 1) / 2, 0), new MeshLambertMaterial({ color: new Color(B.cor.poste).multiplyScalar(chuva ? MOLHADO : 1) }), postes.length)
  const o = new Object3D()
  postes.forEach((q, k) => { o.position.set(q.x, q.z, -q.y); o.rotation.set(0, q.r, 0); o.updateMatrix(); ps.setMatrixAt(k, o.matrix) })
  return postes.length ? [laminas, ps] : [laminas]
}

const TEXTOS = ["300", "200", "150", "100", "50"]

/** Atlas das placas de freada: uma faixa por número, de cima para baixo (branca, borda e número pretos). */
function atlasDeFreada(): CanvasTexture {
  const W = 128, H = 96, cv = document.createElement("canvas")
  cv.width = W; cv.height = H * TEXTOS.length
  const x = cv.getContext("2d")!
  TEXTOS.forEach((t, k) => {
    const y = k * H
    x.fillStyle = "#f8fafc"; x.fillRect(0, y, W, H)
    x.strokeStyle = "#111"; x.lineWidth = 7; x.strokeRect(5, y + 5, W - 10, H - 10)
    x.fillStyle = "#111"; x.font = `bold ${t.length > 2 ? 52 : 60}px system-ui, sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"
    x.fillText(t, W / 2, y + H / 2 + 3)
  })
  const tex = new CanvasTexture(cv); tex.colorSpace = SRGBColorSpace; tex.generateMipmaps = false
  return tex
}

/** Quais placas cabem antes da curva: 300/200/100 numa reta longa, 150/100/50 numa média, 100/50 curta. */
export function distanciasDeFreada(espaco: number): readonly number[] {
  for (const [ds, precisa] of BEIRA.freada) if (espaco >= precisa) return ds
  return BEIRA.freada[BEIRA.freada.length - 1][0]
}

/**
 * As placas de freada por fora de cada curva fechada (raio ≤ 120, menos a saída das chicanes),
 * de frente para quem chega: as faces numa malha (atlas), os postes e o verso cinza em outra.
 * `d` é a distância da linha do meio onde ficam (por dentro do muro).
 */
export function placasDeFreada(p: Pista, d: number): Mesh[] {
  const passo = p.comprimento / p.n
  const fechadas = p.curvas.filter((c) => c.raio <= 120 && !c.nome.endsWith("(saída)"))
  if (!fechadas.length) return []
  const todas = [...p.curvas].sort((a, b) => a.ini - b.ini)
  const faces: BufferGeometry[] = [], resto: BufferGeometry[] = []
  const o = new Object3D(), N = TEXTOS.length
  for (const c of fechadas) {
    // o espaço até o fim da curva de antes (dando a volta na pista)
    const antes = todas.filter((k) => k !== c && !k.nome.startsWith(c.nome.replace(" (saída)", "")))
    let espaco = Infinity
    for (const k of antes) espaco = Math.min(espaco, ((c.ini - k.fim + p.n) % p.n) * passo)
    for (const m of distanciasDeFreada(espaco)) {
      const i = (c.ini - Math.round(m / passo) + p.n) % p.n
      const q = pontoLateral(p, i, -c.lado * d)
      o.position.set(q.x, p.z[i], -q.y)
      o.rotation.set(0, p.rumo[i] - Math.PI / 2, 0) // de frente para quem chega
      o.updateMatrix()
      const k = TEXTOS.indexOf(String(m)), face = new PlaneGeometry(1.9, 1.4).translate(0, 1.35, 0.03)
      const uv = face.getAttribute("uv") as BufferAttribute
      for (let u = 0; u < uv.count; u++) uv.setY(u, 1 - (k + 1 - uv.getY(u)) / N)
      faces.push(face.applyMatrix4(o.matrix))
      resto.push(
        new PlaneGeometry(1.94, 1.44).rotateY(Math.PI).translate(0, 1.35, 0).applyMatrix4(o.matrix),
        ...[-0.65, 0.65].map((x) => new BoxGeometry(0.08, 2.1, 0.06).translate(x, 0.65, -0.04).applyMatrix4(o.matrix)),
      )
    }
  }
  const mFaces = new Mesh(mergeGeometries(faces)!, new MeshBasicMaterial({ map: atlasDeFreada() }))
  const mResto = new Mesh(mergeGeometries(resto)!, new MeshLambertMaterial({ color: 0x6b7280 }))
  mFaces.name = "placas-de-freada"
  return [mFaces, mResto]
}
