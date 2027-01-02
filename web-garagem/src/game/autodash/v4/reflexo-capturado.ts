// AutoDash V4 — o reflexo capturado da própria cena (PLANO.md, decisão 4; pacote B).
// No Médio e no Alto, uma CubeCamera tira o cubo da pista uma vez ao montar (sem os carros), e a
// lataria, o vidro, as poças e o asfalto molhado refletem o céu, os morros e o skyline de verdade.
// No Baixo fica o cubo pintado de 64 px (reflexo.ts). Nada disto custa por quadro.
import {
  BackSide, CubeCamera, type CubeTexture, Fog, HalfFloatType, Mesh, MeshBasicMaterial, MixOperation,
  type Object3D, type Scene, SphereGeometry, type Vector3, WebGLCubeRenderTarget, type WebGLRenderer,
} from "three"
import type { Ambiente } from "./ambiente"
import { escurecer, largarReflexo, usarReflexo } from "./reflexo"

/** O que se esconde na foto: o plano do chão, o terreno (a saia escura faz o papel deles) e as poças. */
export const FORA_DA_FOTO = ["chao", "terreno", "pocas"]
/** Quanto a poça d'água e a de gelo refletem o cubo. */
export const REFLEXO_DA_POCA = { agua: 0.35, gelo: 0.25 }
/**
 * A partir de quantos metros a foto enxerga, ao ar livre: longe, para o muro e a pista ali do lado
 * não tomarem o cubo (sobram o céu, os morros e o skyline). Dentro de casa, a parede é o que se
 * reflete; na rua de neon (Shibuya), as fachadas e os letreiros ficam a poucos metros.
 */
export const PERTO_DA_FOTO = { fora: 60, dentro: 2, neon: 9 }

/** O cubo do último que capturou (o que o carro e as poças montados agora pegam). */
let rt: WebGLCubeRenderTarget | null = null
/** O cubo de cada renderer vivo: com duas cenas na tela (a página de comparação), soltar o de uma
 *  não pode apagar o da outra (o carro dela ficava sem reflexo, fosco). */
const porRenderer = new Map<WebGLRenderer, WebGLCubeRenderTarget>()

/**
 * O lugar do chão na foto: meia esfera escura abaixo do horizonte. Sem ela a metade de baixo do
 * cubo seria a cor do horizonte (o chão de verdade fica quase todo antes do plano `perto`), e a
 * lateral do carro não mostraria a linha do horizonte.
 */
function saia(amb: Ambiente, origem: Vector3): Mesh {
  const g = new SphereGeometry(1500, 24, 6, 0, Math.PI * 2, Math.PI / 2 + 0.01, Math.PI / 2 - 0.01)
  const m = new Mesh(g, new MeshBasicMaterial({ color: escurecer(amb.morro, 0.3), side: BackSide, fog: false }))
  m.position.copy(origem)
  return m
}

/** A esfera do céu (cenario-ceu.ts) segue a câmera no jogo; na foto também precisa estar em volta dela. */
const eCeu = (o: Object3D) => {
  const g = (o as Mesh).geometry as SphereGeometry | undefined
  return g?.type === "SphereGeometry" && g.parameters.radius > 2000
}

/**
 * Tira o cubo da cena em `origem` (Three) com `px` de lado. render3d.ts chama uma vez, com a
 * cena montada e antes dos carros, só no Médio/Alto e com renderer de verdade.
 */
export function capturarReflexo(renderer: WebGLRenderer, scene: Scene, origem: Vector3, amb: Ambiente, px: number): void {
  soltarReflexo(renderer)
  const alvo = new WebGLCubeRenderTarget(px, { type: HalfFloatType, generateMipmaps: false })
  const perto = amb.interior ? PERTO_DA_FOTO.dentro : amb.neonNoReflexo ? PERTO_DA_FOTO.neon : PERTO_DA_FOTO.fora
  const camera = new CubeCamera(perto, 3000, alvo)
  camera.position.copy(origem)

  const escondidos: Object3D[] = [], movidos: { o: Object3D; x: number; y: number; z: number }[] = []
  scene.traverse((o) => {
    if (FORA_DA_FOTO.includes(o.name) && o.visible) escondidos.push(o)
    else if (eCeu(o)) movidos.push({ o, x: o.position.x, y: o.position.y, z: o.position.z })
  })
  for (const o of escondidos) o.visible = false
  for (const { o } of movidos) o.position.copy(origem)
  // a névoa sai empurrada para longe, e não tirada (`fog = null` recompilaria todos os materiais)
  const nevoa = scene.fog instanceof Fog ? scene.fog : null, de = nevoa?.near ?? 0, ate = nevoa?.far ?? 0
  if (nevoa) { nevoa.near = 1e6; nevoa.far = 2e6 }
  const chao = amb.interior ? null : saia(amb, origem)
  if (chao) scene.add(chao)

  try {
    camera.update(renderer, scene)
  } catch (erro) {
    alvo.dispose()
    renderer.setRenderTarget(null)
    throw erro
  } finally {
    for (const o of escondidos) o.visible = true
    for (const { o, x, y, z } of movidos) o.position.set(x, y, z)
    if (nevoa) { nevoa.near = de; nevoa.far = ate }
    if (chao) { scene.remove(chao); chao.geometry.dispose(); (chao.material as MeshBasicMaterial).dispose() }
  }
  rt = alvo; porRenderer.set(renderer, alvo)
  // na rua de neon (Shibuya) o carro fica com o cubo pintado (reflexo.ts): os letreiros inventados
  // dão muito mais cor à lataria do que a foto da rua, escura na maior parte. A foto serve ao chão.
  // Na garagem escura (o Subsolo, interior e escuro) também: a 2 m a foto pega pilar, tubo e vaga
  // em 128 px, e o para-choque curvo ficava marmorizado (pacote I, 28/12); o pintado é liso
  if (!amb.neonNoReflexo && !(amb.interior && amb.escuro)) usarReflexo(alvo.texture)
  molharPocas(scene, alvo.texture)
}

/** As poças (cenario3d.ts `montarPocas`) nascem antes da foto: ganham o cubo aqui. Sem chamada a mais. */
function molharPocas(scene: Scene, cubo: CubeTexture) {
  scene.traverse((o) => {
    if (o.name !== "pocas") return
    const m = (o as Mesh).material as MeshBasicMaterial
    m.envMap = cubo; m.combine = MixOperation
    m.reflectivity = o.userData.gelo ? REFLEXO_DA_POCA.gelo : REFLEXO_DA_POCA.agua
    m.needsUpdate = true
  })
}

/** O cubo capturado (flip 1: de render target) ou null (vale o pintado). */
export function reflexoDaCena(): { tex: CubeTexture; flip: 1 | -1 } | null {
  return rt ? { tex: rt.texture, flip: 1 } : null
}

/**
 * Uma cena nova vai nascer: o que ela montar antes da foto dela pega o cubo pintado, e não o da
 * última cena (com duas na tela, a segunda pegava o cubo da primeira e, ao ser desmontada, apagava
 * ele: o asfalto molhado da outra ficava preto). Não solta nada: o cubo continua da cena dele.
 */
export function esquecerReflexo(): void {
  if (rt) largarReflexo(rt.texture)
  rt = null
}

/** Solta o cubo capturado do renderer (render3d.ts `destruir`; sem renderer, todos): o lobby volta ao pintado. */
export function soltarReflexo(renderer?: WebGLRenderer): void {
  const lista = renderer ? [porRenderer.get(renderer)] : [...porRenderer.values(), rt]
  for (const alvo of new Set(lista)) {
    if (!alvo) continue
    largarReflexo(alvo.texture)
    alvo.dispose()
    if (rt === alvo) rt = null
  }
  if (renderer) porRenderer.delete(renderer); else porRenderer.clear()
}
