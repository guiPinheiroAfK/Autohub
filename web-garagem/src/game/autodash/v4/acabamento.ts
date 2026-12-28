// AutoDash V4 — o acabamento da imagem (dono, 28/12: "passar sensação de finalizado e profissional,
// não um jogo hiper realista"). Duas partes:
//
// 1. O tom (todos os níveis): o renderer comprime só as luzes fortes, com o "ombro" do Khronos PBR
//    Neutral (`OMBRO_NEUTRO`). O Neutral inteiro do Three tira 0,04 de todo pixel (o "pé" feito
//    para o Fresnel do PBR): nas nossas cores, afinadas sem tom, os meios-tons ficavam ~9% mais
//    escuros e as sombras da noite ~30%. Só o ombro deixa tudo abaixo de 0,76 idêntico ao de antes
//    e segura o estouro do sol forte (Sertão, Serra) e o neon empilhado (PLANO.md, decisão 1).
//    Vai como CustomToneMapping (o remendo no chunk do Three é feito uma vez, ao carregar).
// 2. O acabamento (Médio e Alto): a cena numa textura HalfFloat com MSAA (EffectComposer do
//    próprio Three) e um passe final que faz exposição → ombro → sRGB → saturação → contraste →
//    sombra/luz (tinta) → vinheta → pontilhado de 1/255 (tira as faixas do céu da noite). A cor de
//    cada pista é `GRADES`. O desfoque de velocidade é um uniforme do mesmo passe (pacote E).
import { CustomToneMapping, HalfFloatType, UnsignedByteType, type PerspectiveCamera, RawShaderMaterial, type Scene, ShaderChunk, Vector2, Vector3, type WebGLRenderer, WebGLRenderTarget } from "three"
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js"
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js"
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js"
import { NIVEIS, type NivelGrafico } from "./graficos"
import type { NomeAmbiente } from "./pista"
import { QUARTO_GRADE } from "./cenario-quarto"
import { SUBSOLO_GRADE } from "./cenario-subsolo"

/** A cor de uma pista no passe final. `sombra` sobe o preto (tinta nas sombras) e `luz` multiplica o branco. */
export interface Grade {
  /** Multiplica a luz antes do ombro (1 = como está). */
  exposicao: number
  /** Contraste em volta do cinza 0,5 (em sRGB). */
  contraste: number
  /** Saturação (1 = como está). */
  saturacao: number
  /** RGB somado ao preto (lift), 0..~0,05. */
  sombra: readonly [number, number, number]
  /** RGB que multiplica o branco (gain), ~0,9..1,1. */
  luz: readonly [number, number, number]
  /** Quanto escurecem os cantos (0 = nada). */
  vinheta: number
}

const g = (exposicao: number, contraste: number, saturacao: number, sombra: Grade["sombra"], luz: Grade["luz"], vinheta: number): Grade => ({ exposicao, contraste, saturacao, sombra, luz, vinheta })
const DIA = g(1, 1.05, 1.08, [0, 0, 0.01], [1, 1, 1], 0.18)

/** A cor de cada pista (PLANO.md, decisão 2; o pacote I afina olhando as fotos). */
export const GRADES: Record<NomeAmbiente, Grade> = {
  dia: DIA,
  rodovia: DIA,
  serra: g(1, 1.08, 1.1, [0.01, 0, 0.02], [1.04, 1, 0.94], 0.22),
  porto: g(1, 1.06, 1.12, [0, 0.005, 0.02], [0.98, 1, 1.05], 0.28),
  litoral: g(1, 1.05, 1.12, [0, 0, 0.01], [1.05, 1, 0.95], 0.2),
  sertao: g(0.97, 1.1, 1.05, [0, 0, 0], [1.06, 1, 0.9], 0.2),
  cidade: g(1, 1.08, 1.15, [0.005, 0, 0.025], [1, 1, 1.03], 0.3),
  toquio: g(1, 1.1, 1.18, [0.01, 0, 0.03], [1, 1, 1.02], 0.3),
  quarto: QUARTO_GRADE,
  subsolo: SUBSOLO_GRADE,
}

/**
 * O ombro do Khronos PBR Neutral, sem o pé: idêntico abaixo de 0,76, comprime o que passa disso
 * até 1 e tira um pouco da cor do que estoura (o branco do sol não fica amarelo-gema).
 */
export const OMBRO_NEUTRO = /* glsl */ `
vec3 OmbroNeutro( vec3 color ) {
	const float inicio = 0.76;
	const float dessatura = 0.15;
	float pico = max( color.r, max( color.g, color.b ) );
	if ( pico < inicio ) return color;
	float d = 1.0 - inicio;
	float novo = 1.0 - d * d / ( pico + d - inicio );
	color *= novo / pico;
	float g = 1.0 - 1.0 / ( dessatura * ( pico - novo ) + 1.0 );
	return mix( color, vec3( novo ), g );
}
`
/** O tom do renderer em todos os níveis (o CustomToneMapping remendado com o ombro). */
export const TOM = CustomToneMapping
const CUSTOM_DO_THREE = "vec3 CustomToneMapping( vec3 color ) { return color; }"
/** O remendo entrou no chunk do Three (0.187)? O teste falha alto se uma versão nova mudar o texto. */
export const OMBRO_NO_THREE = (() => {
  const c = ShaderChunk.tonemapping_pars_fragment
  if (c.includes("OmbroNeutro")) return true
  if (!c.includes(CUSTOM_DO_THREE)) return false
  ShaderChunk.tonemapping_pars_fragment = c.replace(CUSTOM_DO_THREE, `${OMBRO_NEUTRO}\nvec3 CustomToneMapping( vec3 color ) { return OmbroNeutro( color * toneMappingExposure ); }`)
  return true
})()

/** O desfoque de velocidade (Alto): TODO(E) a fórmula e o máximo; com `max` 0 o passe pula os 8 toques. */
export const BORRAO = { de: 120 / 3.6, ate: 270 / 3.6, max: 0 }

const VERT = /* glsl */ `
precision highp float;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
attribute vec3 position;
attribute vec2 uv;
varying vec2 vUv;
void main() {
	vUv = uv;
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tDiffuse;
uniform float uContraste;
uniform float uSat;
uniform vec3 uLift;
uniform vec3 uGain;
uniform float uVinheta;
uniform float uBorrao;
uniform vec2 uCentro;
varying vec2 vUv;
#include <tonemapping_pars_fragment>
#include <colorspace_pars_fragment>
float pontilha( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
void main() {
	vec3 c = texture2D( tDiffuse, vUv ).rgb;
	// desfoque radial: 8 toques puxando para o centro, mais forte longe dele (pacote E dirige)
	if ( uBorrao > 0.001 ) {
		vec2 d = uCentro - vUv;
		float peso = smoothstep( 0.08, 0.6, length( d ) );
		for ( int i = 1; i < 8; i ++ ) c += texture2D( tDiffuse, vUv + d * ( uBorrao * float( i ) * peso ) ).rgb;
		c /= 8.0;
	}
	c = CustomToneMapping( c ); // exposição e o ombro (o mesmo do Baixo)
	c = sRGBTransferOETF( vec4( c, 1.0 ) ).rgb;
	float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
	c = mix( vec3( l ), c, uSat );
	c = ( c - 0.5 ) * uContraste + 0.5;
	c = c * uGain + uLift * ( 1.0 - c );
	vec2 q = ( vUv - 0.5 ) * vec2( 1.0, 0.82 );
	c *= 1.0 - uVinheta * smoothstep( 0.18, 0.62, length( q ) );
	c += ( pontilha( gl_FragCoord.xy ) - 0.5 ) / 255.0;
	gl_FragColor = vec4( c, 1.0 );
}`

/** O material do passe final (exportado para o teste ver os uniformes). */
export function materialDoAcabamento(): RawShaderMaterial {
  return new RawShaderMaterial({
    name: "Acabamento", vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false,
    uniforms: {
      tDiffuse: { value: null }, toneMappingExposure: { value: 1 },
      uContraste: { value: 1 }, uSat: { value: 1 }, uLift: { value: new Vector3() }, uGain: { value: new Vector3(1, 1, 1) },
      uVinheta: { value: 0 }, uBorrao: { value: 0 }, uCentro: { value: new Vector2(0.5, 0.55) },
    },
  })
}

/**
 * A cena pela textura e o passe final. Só existe no Médio e no Alto, com WebGL2 de verdade
 * (`possivel`); quem usa (render3d.ts) cai no `renderer.render` de sempre se não houver.
 */
export class Acabamento {
  readonly composer: EffectComposer
  readonly passeCena: RenderPass
  readonly passeFinal: ShaderPass
  private nivel: NivelGrafico
  private toque: boolean
  private renderer: WebGLRenderer
  private tela = new Vector2()

  /** WebGL2 de verdade (os testes usam um renderer de mentira, sem `getContext`). */
  static possivel(renderer: WebGLRenderer): boolean {
    const r = renderer as Partial<WebGLRenderer>
    return typeof r.getContext === "function" && !!r.capabilities?.isWebGL2
  }

  constructor(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, nivel: NivelGrafico, toque: boolean) {
    this.renderer = renderer; this.nivel = nivel; this.toque = toque
    this.composer = new EffectComposer(renderer, this.novoAlvo())
    this.passeCena = new RenderPass(scene, camera)
    this.passeFinal = new ShaderPass(materialDoAcabamento())
    this.composer.addPass(this.passeCena)
    this.composer.addPass(this.passeFinal)
    const t = renderer.getSize(this.tela)
    this.tamanho(t.x, t.y, renderer.getPixelRatio())
  }

  private amostras(n: NivelGrafico) { return NIVEIS[n].amostras[this.toque ? "toque" : "mesa"] }

  private novoAlvo() {
    const b = this.renderer.getDrawingBufferSize(this.tela)
    // HalfFloat precisa poder desenhar em float (celular com WebGL2 às vezes não pode): sem isso, 8 bits
    const ext = this.renderer.extensions, flutua = ext.has("EXT_color_buffer_float") || ext.has("EXT_color_buffer_half_float")
    const rt = new WebGLRenderTarget(Math.max(1, b.x), Math.max(1, b.y), { type: flutua ? HalfFloatType : UnsignedByteType, samples: this.amostras(this.nivel) })
    rt.texture.name = "Acabamento.cena"
    return rt
  }

  /** A cor da pista (e a exposição, que o renderer também usa no Baixo e no retrovisor). */
  usarGrade(gr: Grade) {
    const u = this.passeFinal.uniforms
    u.toneMappingExposure.value = gr.exposicao
    u.uContraste.value = gr.contraste; u.uSat.value = gr.saturacao
    ;(u.uLift.value as Vector3).set(...gr.sombra); (u.uGain.value as Vector3).set(...gr.luz)
    u.uVinheta.value = gr.vinheta
  }

  /** Tamanho da tela (px CSS) e pixels por px, como o renderer. */
  tamanho(w: number, h: number, pr: number) {
    this.composer.setPixelRatio(pr)
    this.composer.setSize(w, h)
  }

  /** Desenha o quadro na tela (no lugar de `renderer.render`). */
  desenhar() { this.composer.render(0) }

  /** Troca de nível ao vivo (Médio ↔ Alto): refaz a textura se as amostras mudam. */
  ligar(nivel: NivelGrafico) {
    const antes = this.amostras(this.nivel)
    this.nivel = nivel
    if (this.amostras(nivel) === antes) return
    const t = this.renderer.getSize(this.tela), pr = this.renderer.getPixelRatio()
    this.composer.reset(this.novoAlvo())
    this.tamanho(t.x, t.y, pr)
  }

  /** Um quadro: o desfoque de velocidade só no nível que tem (`calma` desliga). TODO(E): a fórmula de `BORRAO`. */
  quadro({ vel, calma }: { vel: number; calma: boolean; dt: number }) {
    const u = this.passeFinal.uniforms
    if (!NIVEIS[this.nivel].borrao || calma || BORRAO.max <= 0) { u.uBorrao.value = 0; return }
    const k = Math.min(1, Math.max(0, (vel - BORRAO.de) / (BORRAO.ate - BORRAO.de)))
    u.uBorrao.value = BORRAO.max * k * k * (3 - 2 * k)
  }

  destruir() {
    this.composer.dispose()
    this.passeFinal.dispose()
  }
}
