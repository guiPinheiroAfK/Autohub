// AutoDash V4 — a sombra de verdade do sol, só no Alto (PLANO.md, decisão 5; pacote E):
// shadow map de 2048 (1024 no toque) que segue o jogador (±18 m, encaixado no texel para não
// tremer andando), o jogador e até 3 rivais a menos de 30 m projetam, o asfalto, o chão e o
// terreno recebem. A sombra pintada continua para todos: no jogador do Alto ela cai para 45% e
// fica como o miolo de contato embaixo do carro (onde o mapa de 2048 não chega a escurecer).
//
// O custo: uma passada de profundidade só com quem projeta (o jogador ~15 chamadas e até 3
// rivais de ≤7), feita uma vez por quadro: o retrovisor e o cubo do reflexo reaproveitam o mapa
// (`autoUpdate` desligado, `needsUpdate` ligado em `quadro`). Fora do Alto, nada muda: o
// shadow map fica desligado e ninguém recebe (o programa do Baixo e do Médio é o de antes).
import { AdditiveBlending, type DirectionalLight, type Material, type Mesh, type Object3D, PCFShadowMap, type Scene, Vector3, type WebGLRenderer } from "three"
import type { Ambiente } from "./ambiente"
import { NIVEIS, type NivelGrafico } from "./graficos"

export interface SombrasReais {
  /** Troca de nível ao vivo (liga ou desliga o shadow map). */
  ligar(n: NivelGrafico): void
  /** Um carro da cena (o do jogador com `jogador`): quem projeta sombra. */
  marcarCarro(g: Object3D, jogador: boolean): void
  /** Uma malha de chão que recebe sombra. */
  marcarChao(m: Mesh): void
  /** Um quadro: a luz segue `alvo` (a posição do jogador no Three); os rivais perto projetam. */
  quadro(alvo: Vector3, rivais: readonly Object3D[]): void
  destruir(): void
}

/** Os números da sombra do Alto (PLANO.md, pacote E). */
export const SOMBRA_REAL = {
  /** Lado do mapa (px): computador e toque. */
  mapa: { mesa: 2048, toque: 1024 },
  /** Meia largura da caixa da luz (m): a sombra existe a até ~18 m do jogador. */
  meia: 18,
  perto: 1, longe: 220,
  /** Distância da luz até o jogador, na direção do sol (m). */
  distancia: 90,
  bias: -0.0004, normalBias: 0.03,
  /** Borda macia do PCF (texels). O PCFSoftShadowMap saiu do Three 0.187 (avisa e cai no PCF). */
  raio: 3,
  /** De noite e nos interiores a luz "do sol" é a das lâmpadas: a sombra fica mais clara. */
  noite: 0.55,
  /** Rivais que projetam: os mais perto, até este raio (m). */
  rivais: 3, alcanceRival: 30,
  /** A sombra pintada do jogador no Alto (a de verdade faz o resto). */
  pintada: 0.45,
} as const

/** O shadow map existe neste renderer (os testes usam um de mentira, sem `shadowMap`). */
const temMapa = (r: WebGLRenderer) => !!(r as Partial<WebGLRenderer>).shadowMap

/** Projeta sombra: malha opaca, que não é a sombra pintada nem um brilho somado. */
function projeta(m: Mesh): boolean {
  if (m.userData.sombra || m.userData.semSombra) return false
  const mats = (Array.isArray(m.material) ? m.material : [m.material]) as Material[]
  return mats.every((x) => x && !x.transparent && x.blending !== AdditiveBlending && x.visible !== false)
}

/** As malhas de um carro que projetam (a lista fica guardada: o quadro não percorre o carro). */
function malhasQueProjetam(g: Object3D): Mesh[] {
  const sb = g.userData.sombra as Object3D | undefined
  const fora: Mesh[] = []
  g.traverse((o) => {
    const m = o as Mesh
    if (!m.isMesh || o === sb || !projeta(m)) return
    fora.push(m)
  })
  return fora
}

const ligarMalhas = (ms: readonly Mesh[], sim: boolean) => { for (const m of ms) m.castShadow = sim }

/** Monta as sombras do nível (render3d.ts, logo depois do sol). */
export function montarSombras(renderer: WebGLRenderer, sol: DirectionalLight, scene: Scene, nivel: NivelGrafico, amb: Ambiente): SombrasReais {
  if (!temMapa(renderer)) return { ligar() {}, marcarCarro() {}, marcarChao() {}, quadro() {}, destruir() {} }
  const toque = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches
  const lado = SOMBRA_REAL.mapa[toque ? "toque" : "mesa"]
  const texel = (2 * SOMBRA_REAL.meia) / lado
  const sh = sol.shadow
  sh.mapSize.set(lado, lado)
  const cam = sh.camera
  cam.left = cam.bottom = -SOMBRA_REAL.meia; cam.right = cam.top = SOMBRA_REAL.meia
  cam.near = SOMBRA_REAL.perto; cam.far = SOMBRA_REAL.longe
  cam.updateProjectionMatrix()
  sh.bias = SOMBRA_REAL.bias; sh.normalBias = SOMBRA_REAL.normalBias; sh.radius = SOMBRA_REAL.raio
  if ("intensity" in sh && amb.escuro) sh.intensity = SOMBRA_REAL.noite
  scene.add(sol.target)

  // a base da luz (a mesma do lookAt da câmera da sombra: z para o sol, x = cima × z, y = z × x)
  const z = new Vector3(...amb.sol.pos).normalize()
  if (z.lengthSq() < 0.5) z.set(0, 1, 0)
  const x = new Vector3(0, 1, 0).cross(z)
  if (x.lengthSq() < 1e-8) x.set(1, 0, 0) // sol a pino: o Three também desempata
  x.normalize()
  const y = new Vector3().crossVectors(z, x)
  const p = new Vector3()

  const chaos: Mesh[] = []
  let jogador: Mesh[] = [], pintada: Mesh | null = null, opacidadePintada = 1
  const deRival = new WeakMap<Object3D, Mesh[]>()
  // os 3 rivais mais perto deste quadro (sem alocar)
  const perto: number[] = [-1, -1, -1], dist: number[] = [0, 0, 0]
  let ligado = false

  const ligar = (n: NivelGrafico) => {
    const sim = NIVEIS[n].sombras
    ligado = sim
    renderer.shadowMap.enabled = sim
    renderer.shadowMap.type = PCFShadowMap
    renderer.shadowMap.autoUpdate = false
    renderer.shadowMap.needsUpdate = sim
    sol.castShadow = sim
    for (const m of chaos) m.receiveShadow = sim
    ligarMalhas(jogador, sim)
    if (pintada) (pintada.material as Material).opacity = sim ? opacidadePintada * SOMBRA_REAL.pintada : opacidadePintada
  }

  const api: SombrasReais = {
    ligar,
    marcarCarro(g, eDoJogador) {
      const ms = malhasQueProjetam(g)
      if (eDoJogador) {
        jogador = ms
        ligarMalhas(ms, ligado)
        // a sombra pintada é de cada carro (modelo.ts `sombra`, material próprio): pode mexer sem clonar
        const sb = g.userData.sombra as Mesh | undefined
        if (sb) { pintada = sb; opacidadePintada = (sb.material as Material).opacity; (sb.material as Material).opacity = ligado ? opacidadePintada * SOMBRA_REAL.pintada : opacidadePintada }
      } else {
        ligarMalhas(ms, false)
        deRival.set(g, ms)
      }
    },
    marcarChao(m) {
      if (!chaos.includes(m)) chaos.push(m)
      m.receiveShadow = ligado
    },
    quadro(alvo, rivais) {
      if (!ligado) return
      // a luz anda com o jogador, encaixada no texel do mapa (sem o tremido da borda andando)
      const a = alvo.dot(x), b = alvo.dot(y)
      const da = Math.round(a / texel) * texel - a, db = Math.round(b / texel) * texel - b
      p.copy(alvo).addScaledVector(x, da).addScaledVector(y, db)
      sol.target.position.copy(p)
      sol.position.copy(p).addScaledVector(z, SOMBRA_REAL.distancia)
      sol.target.updateMatrixWorld()
      // os rivais: só os 3 mais perto, a menos de 30 m (o resto nem cabe na caixa de ±18 m)
      perto[0] = perto[1] = perto[2] = -1
      const lim = SOMBRA_REAL.alcanceRival * SOMBRA_REAL.alcanceRival
      for (let k = 0; k < rivais.length; k++) {
        const g = rivais[k]
        if (!g.visible) continue
        const d = g.position.distanceToSquared(alvo)
        if (d >= lim) continue
        // insere ordenado nas 3 vagas
        let j = SOMBRA_REAL.rivais - 1
        if (perto[j] >= 0 && d >= dist[j]) continue
        while (j > 0 && (perto[j - 1] < 0 || d < dist[j - 1])) { perto[j] = perto[j - 1]; dist[j] = dist[j - 1]; j-- }
        perto[j] = k; dist[j] = d
      }
      for (let k = 0; k < rivais.length; k++) {
        const ms = deRival.get(rivais[k])
        if (ms) ligarMalhas(ms, k === perto[0] || k === perto[1] || k === perto[2])
      }
      // um mapa por quadro: quem desenha depois (o retrovisor) usa o mesmo
      renderer.shadowMap.needsUpdate = true
    },
    destruir() {
      sol.castShadow = false
      scene.remove(sol.target)
      sh.map?.dispose()
      sh.map = null
      chaos.length = 0; jogador = []; pintada = null
    },
  }
  ligar(nivel)
  return api
}
