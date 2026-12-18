// AutoDash V4 — os painéis de luz dos fiscais no muro (como os da F1): a cada ~200 m, uma caixa
// escura com o painel virado para quem chega. Acende amarelo no trecho da amarela e verde
// quando a pista libera (bandeiras.ts). Duas chamadas de desenho: as caixas e os painéis.
import { BoxGeometry, Color, Group, InstancedMesh, Matrix4, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Quaternion, Vector3 } from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { livre } from "./cenario-pecas"
import { naFrenteDasGaragens } from "./pit"
import { type Pista, pontoLateral } from "./pista"

/** m entre um painel e o seguinte, altura do poste (o painel fica acima da tela do muro, tela3d.ts, ~4,4 m) e a cor de cada estado (apagado é quase preto). */
export const PAINEIS = { espaco: 200, altura: 4.6, cores: { amarela: 0xffc21a, verde: 0x22e05a, apagado: 0x16181c } }

export type CorDoPainel = "amarela" | "verde" | null

export class PaineisDeBandeira {
  readonly grupo = new Group()
  /** O metro da volta de cada painel. */
  readonly s: number[] = []
  private readonly luz: InstancedMesh | null = null
  private readonly agora: CorDoPainel[] = []
  private readonly cor = new Color()

  constructor(p: Pista) {
    const n = Math.max(6, Math.round(p.comprimento / PAINEIS.espaco)), passo = p.n / n
    // do lado contrário ao dos boxes (lá o muro é a mureta da pit lane)
    const lado = p.pit ? -p.pit.lado : 1, matrizes: Matrix4[] = []
    for (let k = 0; k < n; k++) {
      const i = Math.round(k * passo + passo / 2) % p.n, s = i * (p.comprimento / p.n)
      const q = pontoLateral(p, i, lado * (p.muro + 0.7))
      if (!livre(p, q.x, q.y, p.muro + 0.3) || naFrenteDasGaragens(p.pit, s, lado, 6)) continue
      matrizes.push(new Matrix4().compose(new Vector3(q.x, p.z[i], -q.y), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), p.rumo[i]), new Vector3(1, 1, 1)))
      this.s.push(s)
    }
    if (!matrizes.length) return
    // a caixa num poste; o painel na face de trás (o x local é o rumo da pista: quem chega vê o −x)
    const caixa = mergeGeometries([
      new BoxGeometry(0.12, PAINEIS.altura, 0.12).translate(0.1, PAINEIS.altura / 2, 0),
      new BoxGeometry(0.3, 1.1, 1.5).translate(0, PAINEIS.altura + 0.4, 0),
    ])!
    const corpo = new InstancedMesh(caixa, new MeshLambertMaterial({ color: 0x202329 }), matrizes.length)
    const painel = new PlaneGeometry(1.3, 0.85).rotateY(-Math.PI / 2).translate(-0.16, PAINEIS.altura + 0.4, 0)
    const luz = new InstancedMesh(painel, new MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), matrizes.length)
    matrizes.forEach((m, k) => { corpo.setMatrixAt(k, m); luz.setMatrixAt(k, m); luz.setColorAt(k, this.cor.setHex(PAINEIS.cores.apagado)); this.agora.push(null) })
    corpo.matrixAutoUpdate = luz.matrixAutoUpdate = false
    this.grupo.add(corpo, luz)
    this.luz = luz
  }

  /** Acende cada painel com a cor do trecho dele (só manda para a placa o que mudou). */
  acender(corEm: (s: number) => CorDoPainel, pisca: boolean) {
    const luz = this.luz
    if (!luz) return
    let mudou = false
    for (let k = 0; k < this.s.length; k++) {
      // a amarela pisca, como no painel de verdade
      const c = corEm(this.s[k]), aceso = c === "amarela" && !pisca ? null : c
      if (aceso === this.agora[k]) continue
      this.agora[k] = aceso
      luz.setColorAt(k, this.cor.setHex(aceso ? PAINEIS.cores[aceso] : PAINEIS.cores.apagado))
      mudou = true
    }
    if (mudou && luz.instanceColor) luz.instanceColor.needsUpdate = true
  }
}
