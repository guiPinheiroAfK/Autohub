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
// 3. O Alto (pacote E, pos-alto.ts): a textura ganha a profundidade, o GTAO lê dela em meia
//    resolução e o passe final multiplica a cor pela oclusão; o brilho (bloom) fica pronto atrás
//    de `NIVEIS.alto.bloom` (ligado no Alto desde 28/12).
import { CustomToneMapping, DepthTexture, HalfFloatType, UnsignedByteType, type PerspectiveCamera, RawShaderMaterial, type Scene, ShaderChunk, Vector2, Vector3, Vector4, type WebGLRenderer, WebGLRenderTarget } from "three"
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js"
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js"
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js"
import type { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js"
import { NIVEIS, type NivelGrafico } from "./graficos"
import type { NomeAmbiente } from "./pista"
import { QUARTO_GRADE } from "./cenario-quarto"
import { SUBSOLO_GRADE } from "./cenario-subsolo"
import { AO_INTERIOR, AO_PADRAO, type ParamAO, PasseAO, passeBrilho } from "./pos-alto"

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
  /** A oclusão do Alto nesta pista (sem: `AO_PADRAO`, a do ar livre). */
  ao?: ParamAO
  /** Pista de noite com luz forte (neon, postes): leva o brilho, se o nível tiver. */
  brilho?: boolean
}

/**
 * O Alto com a cor mais viva que o Médio (dono, 28/12: "não mudou nada"): um pouco mais de contraste
 * e de cor, e os cantos mais escuros, por cima da cor de cada pista.
 */
export const REALCE_ALTO = { contraste: 1.06, saturacao: 1.12, vinheta: 1.25 }

const g = (exposicao: number, contraste: number, saturacao: number, sombra: Grade["sombra"], luz: Grade["luz"], vinheta: number): Grade => ({ exposicao, contraste, saturacao, sombra, luz, vinheta })
const DIA = g(1, 1.05, 1.08, [0, 0, 0.01], [1, 1, 1], 0.18)

/** A cor de cada pista (PLANO.md, decisão 2; o pacote I afina olhando as fotos). */
export const GRADES: Record<NomeAmbiente, Grade> = {
  dia: DIA,
  rodovia: DIA,
  serra: g(1, 1.08, 1.1, [0.01, 0, 0.02], [1.04, 1, 0.94], 0.22),
  porto: { ...g(1, 1.06, 1.12, [0, 0.005, 0.02], [0.98, 1, 1.05], 0.28), brilho: true },
  litoral: g(1, 1.05, 1.12, [0, 0, 0.01], [1.05, 1, 0.95], 0.2),
  sertao: g(0.97, 1.1, 1.05, [0, 0, 0], [1.06, 1, 0.9], 0.2),
  cidade: { ...g(1, 1.08, 1.15, [0.005, 0, 0.025], [1, 1, 1.03], 0.3), brilho: true },
  toquio: { ...g(1, 1.1, 1.18, [0.01, 0, 0.03], [1, 1, 1.02], 0.3), brilho: true },
  // a oclusão na escala do brinquedo entra antes: se o pacote F puser a dele no QUARTO_GRADE, vale a dele
  quarto: { ao: AO_INTERIOR, brilho: true, ...QUARTO_GRADE },
  subsolo: { brilho: true, ...SUBSOLO_GRADE },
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

/**
 * O desfoque de velocidade (Alto): nada até 150 km/h, cresce (smoothstep) até o máximo em 290 km/h;
 * (dono, 29/12: o borrão forte dava a sensação de imagem "comendo bits": os 8 toques em passos
 * iguais deixavam cópias em degrau; agora cada pixel começa num ponto do passo, pelo ruído, e o
 * desfoque fica liso, e mais fraco)
 * o nitro aceso põe +30% e de dentro do carro vale a metade (o painel parado na frente borra mal).
 * `max` é o passo de cada um dos 8 toques em direção ao centro (fração da tela).
 */
/** Quanto o passe final realça a cena desenhada abaixo da resolução da tela (`NIVEIS.*.cena`). */
export const NITIDEZ = 0.6

export const BORRAO = {
  de: 150 / 3.6, ate: 290 / 3.6, max: 0.008, nitro: 0.3, cabine: 0.5,
  /** O centro do borrão na câmera de trás: o ponto de fuga da pista, um pouco acima do meio (uv, y para cima). */
  centro: [0.5, 0.56] as const,
  /** Onde o carro fica na câmera de trás (centro e raios, uv): ali não borra (ele anda com a câmera). */
  carro: [0.5, 0.3, 0.2, 0.15] as const,
  /** Quanto o uniforme corre atrás do alvo (1/s): sobe macio, desce rápido (pausa, câmera parada). */
  sobe: 6, desce: 14,
}

/** O borrão alvo, sem a suavização: a velocidade (m/s), o nitro (0..1) e se a câmera é a de dentro. */
export function borraoDe(vel: number, nitro = 0, cabine = false): number {
  const k = Math.min(1, Math.max(0, (vel - BORRAO.de) / (BORRAO.ate - BORRAO.de)))
  if (k <= 0) return 0
  return BORRAO.max * k * k * (3 - 2 * k) * (1 + BORRAO.nitro * Math.min(1, Math.max(0, nitro))) * (cabine ? BORRAO.cabine : 1)
}

/** Os raios de sol na tela (Alto): amostras do pixel ao sol, quanto cada uma vale a menos, até onde
 *  chegam (1/tela) e a força. `solAlto` (seno da altura do sol) acima do qual não há raios. */
/**
 * As gotas na lente (dono, 28/12, do vídeo dos 12 termos: "refração na lente, a gota escorre na
 * câmera"): na chuva, com a câmera de fora, gotas grudam na lente, ficam um tempo, escorrem e
 * somem; cada uma entorta a imagem atrás dela (lente de água: a cena aparece de cabeça para baixo
 * e encolhida dentro da gota). Duas camadas (`celulas`: quantas gotas cabem na altura da tela), só
 * em `cobre` das células; `vida` s de cada gota; `entorta`: quanto a gota desloca a imagem (uv);
 * `sobe`/`desce`: s para aparecer na chuva e para secar no túnel ou de dentro do carro. Andando
 * rápido o vento estica as gotas e elas correm para fora (`vento` m/s até o máximo).
 */
export const GOTAS_LENTE = { celulas: [13, 27] as const, cobre: 0.32, vida: 5, entorta: 0.018, sobe: 2.5, desce: 0.8, vento: 60 }

export const RAIOS_TELA = { amostras: 48, decai: 0.97, alcance: 3.2, forca: 1.6, solAlto: 0.55 }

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
uniform vec4 uCarro; // centro e raios (uv) de onde o carro fica na câmera de trás: ele anda junto, não borra
#if defined( AO ) || defined( RAIOS )
uniform sampler2D tProf;
#endif
#ifdef GOTAS
uniform vec4 uGotas; // força, tempo (s), vento (0..1), largura da tela sobre a altura
#endif
#ifdef RAIOS
uniform vec4 uSol; // onde o sol cai na tela (uv), a força e a largura da tela sobre a altura
uniform vec3 uSolCor;
#endif
#ifdef AO
uniform sampler2D tAO;
uniform float uAO;
uniform vec2 uCamera; // perto, longe
uniform vec2 uAOLonge; // começa a sumir, some
#endif
varying vec2 vUv;
#include <tonemapping_pars_fragment>
#include <colorspace_pars_fragment>
float pontilha( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
// um pixel NaN (um shader que errou a conta) na tela vira um ponto preto; no borrão viraria um
// risco preto: o clamp (max/min da GPU devolvem o número, não o NaN) segura antes de misturar
vec3 cena( vec2 p ) { return clamp( texture2D( tDiffuse, p ).rgb, 0.0, 60000.0 ); }
uniform vec3 uNitidez; // 1/largura e 1/altura da textura da cena, e a força (0: sem)
// a cena desenhada abaixo da resolução da tela volta nítida: realça o pixel contra os quatro
// vizinhos, preso entre o menor e o maior deles (sem halo no neon; como o CAS dos jogos)
vec3 nitida( vec2 p ) {
	vec3 c = cena( p );
	if ( uNitidez.z <= 0.0 ) return c;
	vec3 n = cena( p + vec2( 0.0, uNitidez.y ) ), s = cena( p - vec2( 0.0, uNitidez.y ) );
	vec3 l = cena( p + vec2( uNitidez.x, 0.0 ) ), o = cena( p - vec2( uNitidez.x, 0.0 ) );
	vec3 menor = min( c, min( min( n, s ), min( l, o ) ) ), maior = max( c, max( max( n, s ), max( l, o ) ) );
	return clamp( c + ( c - 0.25 * ( n + s + l + o ) ) * uNitidez.z, menor, maior );
}
uniform vec3 uFxaa; // 1/largura e 1/altura da textura da cena, e ligado (sem MSAA na textura)
// a luma para achar a borda vem da cor já "dobrada" (c / (1 + c)): o neon e o sol, em HDR, não viram borda em tudo
float lumaFxaa( vec3 c ) { return dot( c / ( 1.0 + c ), vec3( 0.299, 0.587, 0.114 ) ); }
// FXAA (o de Timothy Lottes, a versão curta): mede a borda nos quatro cantos e borra só ao longo dela
vec3 fxaa( vec2 p ) {
	vec2 px = uFxaa.xy;
	vec3 cM = cena( p ), cNO = cena( p + vec2( -1.0, 1.0 ) * px ), cNE = cena( p + vec2( 1.0, 1.0 ) * px );
	vec3 cSO = cena( p + vec2( -1.0, -1.0 ) * px ), cSE = cena( p + vec2( 1.0, -1.0 ) * px );
	float lM = lumaFxaa( cM ), lNO = lumaFxaa( cNO ), lNE = lumaFxaa( cNE ), lSO = lumaFxaa( cSO ), lSE = lumaFxaa( cSE );
	float lMin = min( lM, min( min( lNO, lNE ), min( lSO, lSE ) ) ), lMax = max( lM, max( max( lNO, lNE ), max( lSO, lSE ) ) );
	if ( lMax - lMin < max( 0.0312, lMax * 0.125 ) ) return cM; // sem borda: o pixel como está
	vec2 dir = vec2( ( lSO + lSE ) - ( lNO + lNE ), ( lNO + lSO ) - ( lNE + lSE ) );
	float reduz = max( ( lNO + lNE + lSO + lSE ) * 0.03125, 1.0 / 128.0 );
	dir = clamp( dir / ( min( abs( dir.x ), abs( dir.y ) ) + reduz ), -8.0, 8.0 ) * px;
	vec3 a = 0.5 * ( cena( p + dir * ( 1.0 / 3.0 - 0.5 ) ) + cena( p + dir * ( 2.0 / 3.0 - 0.5 ) ) );
	vec3 b = a * 0.5 + 0.25 * ( cena( p - dir * 0.5 ) + cena( p + dir * 0.5 ) );
	float lB = lumaFxaa( b );
	return ( lB < lMin || lB > lMax ) ? a : b;
}
vec3 base( vec2 p ) { return uFxaa.z > 0.0 ? fxaa( p ) : nitida( p ); }
#ifdef GOTAS
// uma camada de gotas: devolve o desvio da imagem (xy) e quanto tem de gota no pixel (z)
vec3 camadaDeGotas( vec2 uv, float n, float semente ) {
	vec2 p = vec2( ( uv.x - 0.5 ) * uGotas.w, uv.y ) * n;
	vec2 id = floor( p ), f = fract( p ) - 0.5;
	float h = pontilha( id + semente ), h2 = fract( h * 17.31 ), h3 = fract( h * 31.77 );
	if ( h3 > ${GOTAS_LENTE.cobre.toFixed(2)} ) return vec3( 0.0 );
	float vida = fract( uGotas.y / ${GOTAS_LENTE.vida.toFixed(1)} * ( 0.7 + 0.6 * h2 ) + h );
	// pousa, fica e, no fim da vida, escorre para baixo (e para fora com o vento)
	float escorre = smoothstep( 0.55, 1.0, vida );
	vec2 c0 = ( vec2( h, h2 ) - 0.5 ) * 0.5;
	c0.y -= escorre * 0.45;
	c0.x += escorre * 0.3 * uGotas.z * sign( uv.x - 0.5 );
	vec2 d = f - c0;
	d.y *= 1.0 / ( 1.0 + escorre * 0.8 + uGotas.z * 1.2 ); // estica escorrendo e no vento
	float r = 0.08 + 0.14 * fract( h * 5.13 );
	float k = 1.0 - smoothstep( r * 0.55, r, length( d ) ); // borda macia: água, não vidro
	k *= smoothstep( 0.0, 0.06, vida ) * ( 1.0 - smoothstep( 0.92, 1.0, vida ) );
	return vec3( d / r, k );
}
#endif
void main() {
#ifdef GOTAS
	vec2 uvG = vUv;
	float gota = 0.0;
	if ( uGotas.x > 0.001 ) {
		vec3 a = camadaDeGotas( vUv, ${GOTAS_LENTE.celulas[0].toFixed(1)}, 3.1 ), b = camadaDeGotas( vUv, ${GOTAS_LENTE.celulas[1].toFixed(1)}, 7.7 );
		vec3 g = a.z > b.z ? a : b;
		gota = g.z * uGotas.x;
		// a lente de água: a imagem atrás dela vem do outro lado da gota, invertida
		uvG = clamp( vUv - g.xy * gota * ${GOTAS_LENTE.entorta.toFixed(3)} * ( 1.0 + 0.5 * dot( g.xy, g.xy ) ), 0.0, 1.0 );
	}
	vec3 c = mix( base( vUv ), cena( uvG ), smoothstep( 0.0, 0.6, gota ) );
	// o alto da gota pega um brilho pequeno (a luz da cena batendo na água)
	c += vec3( 0.06 ) * gota * smoothstep( 0.5, 0.9, -dot( normalize( uvG - vUv + 1e-5 ), vec2( 0.7, -0.7 ) ) );
#else
	vec3 c = base( vUv );
#endif
	// desfoque radial: 8 toques puxando para o centro, mais forte longe dele (pacote E dirige)
	if ( uBorrao > 0.001 ) {
		vec2 d = uCentro - vUv;
		float peso = smoothstep( 0.08, 0.6, length( d ) );
		if ( uCarro.z > 0.0 ) peso *= smoothstep( 0.9, 1.5, length( ( vUv - uCarro.xy ) / uCarro.zw ) );
		// o passo começa num ponto diferente em cada pixel (ruído de gradiente intercalado): sem degraus
		float salto = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
		for ( int i = 1; i < 8; i ++ ) c += cena( vUv + d * ( uBorrao * ( float( i ) - salto ) * peso ) );
		c /= 8.0;
	}
#ifdef AO
	// a oclusão (pos-alto.ts): some de longe (lá a profundidade não tem precisão) e nas luzes fortes
	// (o neon e as janelas acesas continuam puros)
	float prof = texture2D( tProf, vUv ).x;
	float dist = uCamera.x * uCamera.y / ( uCamera.y - ( uCamera.y - uCamera.x ) * prof );
	float claro = smoothstep( 0.9, 2.5, max( c.r, max( c.g, c.b ) ) );
	float k = uAO * ( 1.0 - smoothstep( uAOLonge.x, uAOLonge.y, dist ) ) * ( 1.0 - claro );
	c *= mix( 1.0, texture2D( tAO, vUv ).r, k );
#endif
#ifdef RAIOS
	// os raios de sol (raios3d.ts, dono 28/12): a luz do céu escorre do sol até o pixel e o que
	// está na frente dele (morro, árvore, arquibancada: o que escreveu profundidade) faz a sombra.
	// O céu não escreve profundidade, então "é céu" é a profundidade no fundo (1).
	if ( uSol.z > 0.0 ) {
		vec2 passo = ( uSol.xy - vUv ) / float( RAIOS );
		vec2 p = vUv + passo * pontilha( gl_FragCoord.xy + 7.0 );
		float soma = 0.0, peso = 1.0;
		for ( int i = 0; i < RAIOS; i ++ ) {
			p += passo;
			soma += step( 0.99999, texture2D( tProf, clamp( p, 0.0, 1.0 ) ).x ) * peso;
			peso *= ${RAIOS_TELA.decai.toFixed(3)};
		}
		soma /= float( RAIOS );
		soma *= soma; // o contraste do raio: a luz que passa entre os morros vale mais que o céu aberto
		float longe = length( ( vUv - uSol.xy ) * vec2( uSol.w, 1.0 ) );
		c += uSolCor * soma * uSol.z * exp( -longe * ${RAIOS_TELA.alcance.toFixed(2)} );
	}
#endif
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
      uVinheta: { value: 0 }, uBorrao: { value: 0 }, uCentro: { value: new Vector2(...BORRAO.centro) },
      uCarro: { value: new Vector4(...BORRAO.carro) },
      tAO: { value: null }, tProf: { value: null }, uAO: { value: 0 }, uCamera: { value: new Vector2(0.3, 2500) },
      uAOLonge: { value: new Vector2(AO_PADRAO.de, AO_PADRAO.ate) },
      uSol: { value: new Vector4() }, uSolCor: { value: new Vector3(1, 0.8, 0.55) },
      uGotas: { value: new Vector4(0, 0, 0, 1) }, uNitidez: { value: new Vector3() }, uFxaa: { value: new Vector3() },
    },
  })
}

/** O que o render3d.ts passa a cada quadro (`nitro` e `cabine` são opcionais: sem eles, 0 e de fora). */
export interface QuadroDoAcabamento {
  /** Velocidade do carro (m/s). */
  vel: number
  /** Câmera calma, replay, olhar de fora (o filme) ou a foto: sem borrão. */
  calma: boolean
  dt: number
  /** 0..1 do nitro aceso. */
  nitro?: number
  /** A câmera de dentro do carro (o borrão vale a metade). */
  cabine?: boolean
}

/**
 * A cena pela textura e o passe final. Só existe no Médio e no Alto, com WebGL2 de verdade
 * (`possivel`); quem usa (render3d.ts) cai no `renderer.render` de sempre se não houver. No Alto
 * a textura leva a profundidade e entram os passes de pos-alto.ts (a oclusão; o brilho, se ligado).
 */
export class Acabamento {
  readonly composer: EffectComposer
  readonly passeCena: RenderPass
  readonly passeFinal: ShaderPass
  private nivel: NivelGrafico
  private toque: boolean
  private renderer: WebGLRenderer
  private scene: Scene
  private camera: PerspectiveCamera
  private tela = new Vector2()
  private grade: Grade | null = null
  /** A oclusão do Alto (pos-alto.ts); null nos outros. */
  private passeAO: PasseAO | null = null
  /** O brilho (só com `NIVEIS[n].bloom` e pista com `brilho`). */
  private passeBrilho: UnrealBloomPass | null = null
  /** O borrão de agora (corre atrás do alvo) e onde a câmera estava no quadro anterior. */
  private borrao = 0
  private camAntes = new Vector3()
  private temCamAntes = false
  /** Os raios de sol (só com a profundidade do Alto): a direção do sol, ou null. */
  private dirSol: Vector3 | null = null
  private olho = new Vector3()

  /** Liga os raios de sol (direção do sol na cena e a cor, 0..1) ou desliga (null). */
  raiosDeSol(dir: Vector3 | null, cor?: [number, number, number]) {
    this.dirSol = dir && dir.clone().normalize()
    if (cor) (this.passeFinal.uniforms.uSolCor.value as Vector3).set(...cor)
    this.arrumarPasses()
  }

  /** WebGL2 de verdade (os testes usam um renderer de mentira, sem `getContext`). */
  static possivel(renderer: WebGLRenderer): boolean {
    const r = renderer as Partial<WebGLRenderer>
    return typeof r.getContext === "function" && !!r.capabilities?.isWebGL2
  }

  constructor(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, nivel: NivelGrafico, toque: boolean) {
    this.renderer = renderer; this.nivel = nivel; this.toque = toque; this.scene = scene; this.camera = camera
    this.composer = new EffectComposer(renderer, this.novoAlvo())
    this.passeCena = new RenderPass(scene, camera)
    this.passeFinal = new ShaderPass(materialDoAcabamento())
    this.composer.addPass(this.passeCena)
    this.composer.addPass(this.passeFinal)
    const t = renderer.getSize(this.tela)
    this.tamanho(t.x, t.y, renderer.getPixelRatio())
    this.arrumarPasses()
  }

  private amostras(n: NivelGrafico) { return NIVEIS[n].amostras[this.toque ? "toque" : "mesa"] }

  private novoAlvo() {
    const b = this.renderer.getDrawingBufferSize(this.tela)
    const w = Math.max(1, b.x), h = Math.max(1, b.y)
    // HalfFloat precisa poder desenhar em float (celular com WebGL2 às vezes não pode): sem isso, 8 bits
    const ext = this.renderer.extensions, flutua = ext.has("EXT_color_buffer_float") || ext.has("EXT_color_buffer_half_float")
    // no Alto a profundidade fica numa textura (o MSAA resolve ela junto com a cor): o GTAO lê dela
    const rt = new WebGLRenderTarget(w, h, {
      type: flutua ? HalfFloatType : UnsignedByteType, samples: this.amostras(this.nivel),
      depthTexture: NIVEIS[this.nivel].ao ? new DepthTexture(w, h) : null,
    })
    rt.texture.name = "Acabamento.cena"
    return rt
  }

  /**
   * Põe e tira os passes do Alto conforme o nível e a pista: a oclusão entre a cena e o passe
   * final (e o `#define AO` do passe final), o brilho depois dela.
   */
  private arrumarPasses() {
    const cfg = NIVEIS[this.nivel], gr = this.grade
    const querAO = cfg.ao && !!this.composer.readBuffer.depthTexture
    const querBrilho = cfg.bloom && !!gr?.brilho
    const b = this.renderer.getDrawingBufferSize(this.tela)
    if (querAO && !this.passeAO) {
      this.passeAO = new PasseAO(this.scene, this.camera, b.x, b.y, this.composer.readBuffer.depthTexture!, gr?.ao ?? AO_PADRAO)
      this.composer.insertPass(this.passeAO, 1)
    } else if (!querAO && this.passeAO) {
      this.composer.removePass(this.passeAO); this.passeAO.dispose(); this.passeAO = null
    }
    if (querBrilho && !this.passeBrilho) {
      this.passeBrilho = passeBrilho(b.x, b.y)
      this.composer.insertPass(this.passeBrilho, this.composer.passes.indexOf(this.passeFinal))
    } else if (!querBrilho && this.passeBrilho) {
      this.composer.removePass(this.passeBrilho); this.passeBrilho.dispose(); this.passeBrilho = null
    }
    const m = this.passeFinal.material, tem = "AO" in (m.defines ?? {})
    if (!!this.passeAO !== tem) {
      m.defines = { ...(m.defines ?? {}) }
      if (this.passeAO) m.defines.AO = 1; else delete m.defines.AO
      m.needsUpdate = true
    }
    const querRaios = !!this.dirSol && !!this.composer.readBuffer.depthTexture
    if (querRaios !== "RAIOS" in (m.defines ?? {})) {
      m.defines = { ...(m.defines ?? {}) }
      if (querRaios) m.defines.RAIOS = RAIOS_TELA.amostras; else delete m.defines.RAIOS
      m.needsUpdate = true
    }
    if (this.passeAO) {
      const ao = gr?.ao ?? AO_PADRAO, u = this.passeFinal.uniforms
      this.passeAO.usar(ao)
      u.uAO.value = ao.forca; (u.uAOLonge.value as Vector2).set(ao.de, ao.ate)
      u.tAO.value = this.passeAO.mapa
    } else this.passeFinal.uniforms.tAO.value = null
  }

  /** A força das gotas na lente agora (0..1), correndo atrás do alvo (GOTAS_LENTE.sobe/desce). */
  private gotas = 0
  /**
   * As gotas na lente neste quadro: `alvo` 0..1 (a chuva caindo, de fora, fora do túnel) e `vel`
   * (m/s) do carro. O `#define GOTAS` entra na primeira vez que precisa e fica (não recompila a cada pingo).
   */
  gotasNaLente(alvo: number, vel: number, dt: number) {
    const G = GOTAS_LENTE, u = this.passeFinal.uniforms.uGotas.value as Vector4
    this.gotas += (alvo - this.gotas) * Math.min(1, dt / (alvo > this.gotas ? G.sobe : G.desce))
    if (this.gotas < 1e-3) this.gotas = 0
    const m = this.passeFinal.material
    if (this.gotas > 0 && !("GOTAS" in (m.defines ?? {}))) { m.defines = { ...(m.defines ?? {}), GOTAS: 1 }; m.needsUpdate = true }
    u.set(this.gotas, (u.y + dt) % 3600, Math.min(1, Math.abs(vel) / G.vento), this.camera.aspect)
  }

  /** A cor da pista (e a exposição, que o renderer também usa no Baixo e no retrovisor). */
  usarGrade(gr: Grade) {
    this.grade = gr
    this.pintarGrade()
    this.arrumarPasses()
  }

  /** Os uniformes da cor: a da pista, com o realce no Alto (`REALCE_ALTO`). */
  private pintarGrade() {
    const gr = this.grade
    if (!gr) return
    const u = this.passeFinal.uniforms, r = this.nivel === "alto" ? REALCE_ALTO : null
    u.toneMappingExposure.value = gr.exposicao
    u.uContraste.value = gr.contraste * (r?.contraste ?? 1); u.uSat.value = gr.saturacao * (r?.saturacao ?? 1)
    ;(u.uLift.value as Vector3).set(...gr.sombra); (u.uGain.value as Vector3).set(...gr.luz)
    u.uVinheta.value = gr.vinheta * (r?.vinheta ?? 1)
  }

  /**
   * Tamanho da tela (px CSS) e pixels por px, como o renderer. A cena é desenhada na fração
   * `NIVEIS[nivel].cena` disso, e o passe final amplia para a tela com nitidez.
   */
  tamanho(w: number, h: number, pr: number) {
    // a fração arredondada para pixels inteiros (a textura não tem meio pixel, e a nitidez lê o vizinho)
    const k0 = NIVEIS[this.nivel].cena[this.toque ? "toque" : "mesa"], k = w > 0 ? Math.round(w * pr * k0) / (w * pr) : k0
    this.composer.setPixelRatio(pr * k)
    this.composer.setSize(w, h)
    const rt = this.composer.readBuffer
    ;(this.passeFinal.uniforms.uNitidez.value as Vector3).set(1 / Math.max(1, rt.width), 1 / Math.max(1, rt.height), k0 < 0.999 ? NITIDEZ : 0)
    // sem MSAA na textura da cena, o antisserrilhado é o FXAA do passe final
    ;(this.passeFinal.uniforms.uFxaa.value as Vector3).set(1 / Math.max(1, rt.width), 1 / Math.max(1, rt.height), this.amostras(this.nivel) === 0 ? 1 : 0)
  }

  /** Desenha o quadro na tela (no lugar de `renderer.render`). */
  desenhar() {
    const u0 = this.passeFinal.uniforms, sol = u0.uSol.value as Vector4
    sol.z = 0
    if (this.dirSol && this.composer.readBuffer.depthTexture) {
      u0.tProf.value = this.composer.readBuffer.depthTexture
      // o sol na tela: some quando a câmera vira as costas para ele e quando sai muito da tela
      const cam = this.camera, frente = cam.getWorldDirection(this.olho).dot(this.dirSol)
      const q = this.olho.copy(cam.position).addScaledVector(this.dirSol, 1000).project(cam)
      const fora = Math.max(Math.abs(q.x), Math.abs(q.y))
      const k = Math.max(0, Math.min(1, (frente - 0.15) / 0.35)) * Math.max(0, Math.min(1, (2.2 - fora) / 1.2))
      sol.set(q.x * 0.5 + 0.5, q.y * 0.5 + 0.5, RAIOS_TELA.forca * k, cam.aspect)
    }
    if (this.passeAO) {
      // a cena cai na textura de leitura (o RenderPass não troca): a profundidade dela é a deste quadro
      const u = this.passeFinal.uniforms
      u.tProf.value = this.composer.readBuffer.depthTexture
      ;(u.uCamera.value as Vector2).set(this.camera.near, this.camera.far)
    }
    this.composer.render(0)
  }

  /** Troca de nível ao vivo (Médio ↔ Alto): refaz a textura se as amostras ou a profundidade mudam. */
  ligar(nivel: NivelGrafico) {
    const antes = this.amostras(this.nivel), aoAntes = NIVEIS[this.nivel].ao
    this.nivel = nivel
    const t = this.renderer.getSize(this.tela), pr = this.renderer.getPixelRatio()
    if (this.amostras(nivel) !== antes || NIVEIS[nivel].ao !== aoAntes) {
      // a oclusão segura a profundidade da textura velha: sai antes e volta com a nova
      if (this.passeAO) { this.composer.removePass(this.passeAO); this.passeAO.dispose(); this.passeAO = null }
      this.composer.reset(this.novoAlvo())
    }
    this.tamanho(t.x, t.y, pr) // a fração da cena muda com o nível
    this.pintarGrade()
    this.arrumarPasses()
  }

  /**
   * Um quadro: o desfoque de velocidade só no nível que tem (`calma` desliga). Vale a velocidade
   * de quem anda menos, o carro ou a câmera: com o jogo pausado (a câmera parada) o borrão some, e
   * num corte de câmera não dá pico.
   */
  quadro({ vel, calma, dt, nitro = 0, cabine = false }: QuadroDoAcabamento) {
    const u = this.passeFinal.uniforms, cam = this.camera.position
    let alvo = 0
    if (NIVEIS[this.nivel].borrao && !calma && BORRAO.max > 0 && dt > 0) {
      const anda = this.temCamAntes ? cam.distanceTo(this.camAntes) / dt : 0
      alvo = borraoDe(Math.min(vel, anda), nitro, cabine)
    }
    this.camAntes.copy(cam); this.temCamAntes = true
    if (calma || dt <= 0 || !NIVEIS[this.nivel].borrao) this.borrao = alvo // a foto e a câmera calma: na hora
    else this.borrao += (alvo - this.borrao) * Math.min(1, dt * (alvo > this.borrao ? BORRAO.sobe : BORRAO.desce))
    if (this.borrao < 1e-4) this.borrao = 0
    u.uBorrao.value = this.borrao
    ;(u.uCarro.value as Vector4).z = cabine ? 0 : BORRAO.carro[2] // de dentro não há carro na frente
  }

  destruir() {
    if (this.passeAO) { this.passeAO.dispose(); this.passeAO = null }
    if (this.passeBrilho) { this.passeBrilho.dispose(); this.passeBrilho = null }
    this.composer.dispose()
    this.passeFinal.dispose()
  }
}
