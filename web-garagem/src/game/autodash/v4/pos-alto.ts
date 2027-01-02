// AutoDash V4 — os passes que só o Alto tem (PLANO.md, decisão 5; pacote E), postos pelo
// acabamento.ts entre a cena e o passe final:
//
// - a oclusão de ambiente na tela (GTAO do próprio Three): escurece o pé dos muros, os cantos e o
//   contato do carro com o chão. Lê a profundidade que a cena já deixou na textura do acabamento
//   (nada de desenhar a cena de novo: as normais saem da profundidade), em meia resolução, e NÃO
//   compõe nada: o passe final multiplica a cor pela oclusão (`tAO`), e esmaece de longe e nas
//   luzes fortes (o neon continua puro);
// - o brilho (bloom), atrás de `NIVEIS.alto.bloom` (ligado no Alto, 28/12).
import type { Camera, DepthTexture, Scene, Texture, WebGLRenderer, WebGLRenderTarget } from "three"
import { Vector2 } from "three"
import { Pass } from "three/examples/jsm/postprocessing/Pass.js"
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js"
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js"

/** A oclusão de uma pista: raio de busca (m) e onde ela some de longe (m). */
export interface ParamAO {
  raio: number
  /** Começa a sumir a `de` metros da câmera e some de vez em `ate`. */
  de: number
  ate: number
  /** Quanto escurece (0..1) no passe final. */
  forca: number
}

/** Ao ar livre: o carro tem 4–5 m, o muro ~1 m (PLANO.md: raio 0,6, some depois de ~60 m). */
export const AO_PADRAO: ParamAO = { raio: 0.6, de: 35, ate: 60, forca: 0.6 }
/**
 * Nos interiores a escala é a do brinquedo (o quarto é 64 vezes maior: a cama e a escrivaninha têm
 * dezenas de metros): o raio cresce para os cantos dos móveis aparecerem, e some mais longe.
 */
export const AO_INTERIOR: ParamAO = { raio: 1.6, de: 70, ate: 140, forca: 0.55 }

/**
 * O tamanho da textura da oclusão: meia resolução, mas no máximo ~800×450 de pixels (o custo é
 * por pixel: numa tela de 2400×1350 a meia resolução sozinha custava ~4 ms numa Radeon integrada;
 * com o teto, ~1,5 ms). A oclusão é macia: de mais longe não se nota a resolução. 30/12: o teto foi
 * de 800×450 para 560×315 e as amostras de 12/8 para 8/4 (o GTAO e o filtro custavam 2,2 ms de
 * placa por quadro na Internacional; agora ~0,3 ms).
 */
export const AO_TETO_PIXELS = 560 * 315
export function tamanhoDoAO(w: number, h: number): [number, number] {
  const k = Math.min(0.5, Math.sqrt(AO_TETO_PIXELS / Math.max(1, w * h)))
  return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))]
}

/** Amostras do GTAO e do filtro que tira o chuvisco dele. */
export const AO_AMOSTRAS = { gtao: 8, filtro: 4 }

/**
 * O brilho (UnrealBloomPass): só o que passa de 0,85 (linear). Dono, 28/12 ("não mudou nada"): o
 * Alto tem que se ver de cara; a força foi de 0,25 para 0,45.
 */
export const BRILHO = { limiar: 0.85, forca: 0.45, raio: 0.4 }

/**
 * O GTAO lendo a profundidade da textura do acabamento. A textura de leitura alterna a cada
 * quadro (o passe final troca as duas do compositor), então a profundidade é trocada no `render`.
 * Não troca as texturas (`needsSwap` falso): o passe seguinte lê a mesma cena.
 */
export class PasseAO extends Pass {
  readonly gtao: GTAOPass

  constructor(scene: Scene, camera: Camera, w: number, h: number, profundidade: DepthTexture, p: ParamAO = AO_PADRAO) {
    super()
    this.needsSwap = false
    const [aw, ah] = tamanhoDoAO(w, h)
    this.gtao = new GTAOPass(scene, camera, aw, ah, { depthTexture: profundidade })
    this.gtao.output = GTAOPass.OUTPUT.Off // só calcula: quem compõe é o passe final
    // 12 amostras no GTAO e 8 no filtro (o padrão é 16 e 16): na meia resolução não se vê a
    // diferença e o Alto cabe no orçamento (Radeon integrada, 1280×720: ~1 ms)
    this.gtao.updateGtaoMaterial({ samples: AO_AMOSTRAS.gtao })
    this.gtao.updatePdMaterial({ samples: AO_AMOSTRAS.filtro })
    this.usar(p)
  }

  /** A oclusão da pista (raio em metros). */
  usar(p: ParamAO) {
    // só o raio (um uniforme): `distanceFallOff` e `samples` recompilam o shader
    this.gtao.updateGtaoMaterial({ radius: p.raio })
  }

  /** A oclusão (branco = nada), na meia resolução. */
  get mapa(): Texture { return this.gtao.gtaoMap }

  setSize(w: number, h: number) {
    const [aw, ah] = tamanhoDoAO(w, h)
    this.gtao.setSize(aw, ah)
  }

  render(renderer: WebGLRenderer, writeBuffer: WebGLRenderTarget, readBuffer: WebGLRenderTarget, dt: number, mask: boolean) {
    const d = readBuffer.depthTexture
    if (!d) return
    this.gtao.gtaoMaterial.uniforms.tDepth.value = d
    this.gtao.pdMaterial.uniforms.tDepth.value = d
    this.gtao.render(renderer, writeBuffer, readBuffer, dt, mask)
  }

  dispose() { this.gtao.dispose() }
}

/** O brilho das luzes fortes (só quando ligado na tabela e na pista de noite). */
export function passeBrilho(w: number, h: number): UnrealBloomPass {
  const b = new UnrealBloomPass(new Vector2(Math.max(1, w), Math.max(1, h)), BRILHO.forca, BRILHO.raio, BRILHO.limiar)
  // um pixel NaN na cena (o facho do farol já fez isso na Shibuya) o borrão do brilho espalha pela
  // tela inteira: o filtro das luzes fortes lê com clamp (max/min da GPU devolvem o número)
  const m = b.materialHighPassFilter, de = "vec4 texel = texture2D( tDiffuse, vUv );"
  if (m.fragmentShader.includes(de)) m.fragmentShader = m.fragmentShader.replace(de, "vec4 texel = clamp( texture2D( tDiffuse, vUv ), 0.0, 60000.0 );")
  return b
}
