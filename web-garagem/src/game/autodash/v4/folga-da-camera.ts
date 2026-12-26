// AutoDash V4 — a folga das câmeras do filme da abertura em volta do cenário.
//
// Dono, depois de ver o filme gravado: "tem umas horas que a câmera meio que entra dentro do carro"
// (e no vídeo dele: um boneco azul tampando a lente, os blocos da barreira enchendo o primeiro plano
// das câmeras do ápice). As câmeras do filme não sabiam do cenário, só da pista e do muro. Aqui o
// cenário de perto da pista vira uma nuvem de pontos (a superfície de cada triângulo, de `PASSO` em
// `PASSO` m, numa grade de 1 m): a câmera que chega a menos de `raio` m de um ponto é empurrada para
// longe dele. O chão (o asfalto, a calçada, a zebra, deitados e baixos) não conta. Só desenho e
// câmera: nada disto mexe na física.
import { type BufferAttribute, type InstancedMesh, Matrix4, type Mesh, type Object3D, Vector3 } from "three"
import type { Pista } from "./pista"

/** m entre os pontos de um triângulo; m da faixa em volta do muro em que o cenário conta; m de chão. */
export const OBSTACULOS = { passo: 0.4, alemDoMuro: 3, chao: 0.25, teto: 6, celula: 1 }

const chave = (x: number, y: number, z: number) => `${x},${y},${z}`

export class Obstaculos {
  private grade = new Map<string, number[]>()
  /** Quantos pontos há (para os testes e o relatório). */
  pontos = 0

  /** Os pontos do cenário perto de onde as câmeras andam (`fora`: os carros, o céu, o que não é cenário). */
  static doCenario(raiz: Object3D, p: Pista, fora: readonly Object3D[]): Obstaculos {
    const o = new Obstaculos(), O = OBSTACULOS
    // a faixa da pista, em células de 4 m (para jogar fora logo o que está longe: os prédios do fundo)
    const faixa = new Set<string>(), C = 4, alcance = p.muro + O.alemDoMuro
    for (let i = 0; i < p.n; i++) {
      for (let a = -alcance; a <= alcance; a += C / 2) {
        const x = p.x[i] - Math.sin(p.rumo[i]) * a, y = p.y[i] + Math.cos(p.rumo[i]) * a
        faixa.add(`${Math.floor(x / C)},${Math.floor(y / C)}`)
      }
    }
    const nafaixa = (x: number, y: number) => faixa.has(`${Math.floor(x / C)},${Math.floor(y / C)}`)
    const chaoEm = (x: number, y: number) => {
      // o chão da pista mais perto (o filme é em Shibuya, quase plano; o relevo da pista basta)
      let melhor = 0, d2 = Infinity
      for (let i = 0; i < p.n; i += 4) { const d = (p.x[i] - x) ** 2 + (p.y[i] - y) ** 2; if (d < d2) { d2 = d; melhor = i } }
      return p.z[melhor] ?? 0
    }
    const pula = new Set<Object3D>()
    for (const f of fora) f.traverse((x) => pula.add(x))
    raiz.updateMatrixWorld(true)
    const a = new Vector3(), b = new Vector3(), c = new Vector3(), m = new Matrix4(), mi = new Matrix4()
    const zChao = new Map<string, number>()
    const chaoDaCelula = (x: number, y: number) => {
      const k = `${Math.floor(x / C)},${Math.floor(y / C)}`
      let z = zChao.get(k)
      if (z === undefined) { z = chaoEm(x, y); zChao.set(k, z) }
      return z
    }
    const triangulo = () => {
      // no mundo do Three: x, y para cima, -z é o y da física
      const ax = a.x, ay = -a.z, bx = b.x, by = -b.z, cx = c.x, cy = -c.z
      if (!nafaixa(ax, ay) && !nafaixa(bx, by) && !nafaixa(cx, cy)) return
      const z0 = chaoDaCelula((ax + bx + cx) / 3, (ay + by + cy) / 3)
      const alto = Math.max(a.y, b.y, c.y) - z0, baixo = Math.min(a.y, b.y, c.y) - z0
      if (alto < O.chao || baixo > O.teto) return // o chão, ou bem acima de qualquer câmera baixa
      const l = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)), n = Math.min(60, Math.ceil(l / O.passo))
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
        const u = i / n, v = j / n, w = 1 - u - v
        const x = a.x * w + b.x * u + c.x * v, y = -(a.z * w + b.z * u + c.z * v), z = a.y * w + b.y * u + c.y * v
        if (z - z0 < O.chao * 0.5) continue // a parte do triângulo encostada no chão
        o.por(x, y, z)
      }
    }
    raiz.traverse((x) => {
      if (pula.has(x) || !x.visible) return
      const malha = x as Mesh
      if (!malha.isMesh) return // os pontos (fumaça, chuva, brilhos) e as linhas não tampam a lente
      const g = malha.geometry as Mesh["geometry"] & { isInstancedBufferGeometry?: boolean }
      // as luzes montadas no shader (o quadrado na origem vira o risco, o facho, o halo) e os brilhos
      if (g.isInstancedBufferGeometry) return
      const mats = Array.isArray(malha.material) ? malha.material : [malha.material]
      if (mats.every((mt) => mt.transparent && !mt.depthWrite)) return
      const pos = g.getAttribute("position") as BufferAttribute | undefined
      if (!pos) return
      const idx = g.index, nt = idx ? idx.count / 3 : pos.count / 3
      const inst = (x as InstancedMesh).isInstancedMesh ? (x as InstancedMesh) : null
      const vezes = inst ? inst.count : 1
      // quem anda (a torcida de Shibuya atravessa a rua no sinal: torcida3d.ts, a pose sai do shader):
      // a pessoa em todo o caminho dela, uma coluna a cada meio metro para o -z dela
      const anda = g.getAttribute("aAnda") as BufferAttribute | undefined
      for (let q = 0; q < vezes; q++) {
        if (inst) { inst.getMatrixAt(q, mi); m.multiplyMatrices(x.matrixWorld, mi) } else m.copy(x.matrixWorld)
        const comp = anda ? anda.getX(q) : 0
        if (comp > 0) {
          for (let d = 0; d <= comp + 1e-6; d += 0.5) for (let h = 0.3; h <= 1.8; h += 0.5) {
            a.set(0, h, -d).applyMatrix4(m)
            if (nafaixa(a.x, -a.z)) o.por(a.x, -a.z, a.y)
          }
        }
        for (let t = 0; t < nt; t++) {
          const i0 = idx ? idx.getX(3 * t) : 3 * t, i1 = idx ? idx.getX(3 * t + 1) : 3 * t + 1, i2 = idx ? idx.getX(3 * t + 2) : 3 * t + 2
          a.fromBufferAttribute(pos, i0).applyMatrix4(m); b.fromBufferAttribute(pos, i1).applyMatrix4(m); c.fromBufferAttribute(pos, i2).applyMatrix4(m)
          triangulo()
        }
      }
    })
    return o
  }

  /** Um ponto do cenário (x, y da física, z para cima). */
  por(x: number, y: number, z: number) {
    const s = OBSTACULOS.celula, k = chave(Math.floor(x / s), Math.floor(y / s), Math.floor(z / s))
    let l = this.grade.get(k)
    if (!l) { l = []; this.grade.set(k, l) }
    l.push(x, y, z)
    this.pontos++
  }

  /** O ponto do cenário mais perto de (x, y, z) a menos de `raio` m, e a distância (Infinity: nenhum). */
  maisPerto(x: number, y: number, z: number, raio: number, em: number[] = [0, 0, 0]): number {
    const s = OBSTACULOS.celula, r = Math.ceil(raio / s)
    const cx = Math.floor(x / s), cy = Math.floor(y / s), cz = Math.floor(z / s)
    let d2 = raio * raio, achou = false
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) {
      const l = this.grade.get(chave(cx + i, cy + j, cz + k))
      if (!l) continue
      for (let q = 0; q < l.length; q += 3) {
        const d = (l[q] - x) ** 2 + (l[q + 1] - y) ** 2 + (l[q + 2] - z) ** 2
        if (d < d2) { d2 = d; em[0] = l[q]; em[1] = l[q + 1]; em[2] = l[q + 2]; achou = true }
      }
    }
    return achou ? Math.sqrt(d2) : Infinity
  }

  /**
   * A câmera em `de` (x, y, z) afastada do cenário até `raio` m: empurrada para longe do ponto mais
   * perto, umas vezes (um canto tem dois lados). Devolve o mesmo `de` se já estava longe.
   */
  afastar(de: [number, number, number], raio: number): [number, number, number] {
    const pt = [0, 0, 0]
    let x = de[0], y = de[1], z = de[2], mexeu = false
    for (let volta = 0; volta < 6; volta++) {
      const d = this.maisPerto(x, y, z, raio, pt)
      if (d >= raio) break
      let vx = x - pt[0], vy = y - pt[1], vz = z - pt[2]
      const l = Math.hypot(vx, vy, vz)
      if (l < 1e-6) { vx = 0; vy = 0; vz = 1 } else { vx /= l; vy /= l; vz /= l }
      // empurra um pouco além (o ponto mais perto muda depois do empurrão)
      const k = raio - d + 0.05
      // (nunca para baixo: a câmera baixa não afunda no chão)
      x += vx * k; y += vy * k; z += Math.max(vz * k, 0)
      mexeu = true
    }
    return mexeu ? [x, y, z] : de
  }
}
