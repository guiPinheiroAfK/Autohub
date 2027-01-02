// AutoDash V4 — a rocha nas encostas (dono, 28/12, do vídeo: "mistura de texturas: espalha mata,
// rocha e rio"). O terreno era a mesma grama (ou terra, ou neve) no plano e no barranco de 45°; agora
// a cor vai para a rocha do bioma conforme a encosta fica íngreme (a normal do chão), com as camadas
// da pedra marcadas na altura. Na neve a rocha escura aparece no barranco, onde a neve não para.
import type { MeshLambertMaterial } from "three"
import { Color } from "three"

export const ENCOSTAS = {
  /** A normal (y) em que a rocha começa e em que ela cobre tudo (o relevo das pistas é manso: quase
   * todo abaixo de 28°; a rocha começa nos 14° e cobre nos 35°). */
  de: 0.97, ate: 0.82,
  /** Quanto da cor vai para a rocha no barranco de pé. */
  forca: 0.78,
  /** As camadas: m de altura por faixa e o quanto clareiam e escurecem. */
  camada: 2.3, listra: 0.08,
  /** A rocha de cada chão. */
  rocha: { grama: 0x77716a, terra: 0xa0603c, restinga: 0x8f8573, areia: 0x9a8c74, concreto: 0x7a7a7a, taco: 0x7a5a3a, neve: 0x5e626b },
}

/** Liga a rocha nas encostas no material do terreno (encadeia com o que ele já tinha). */
export function comEncostas(mat: MeshLambertMaterial, chao: keyof typeof ENCOSTAS.rocha) {
  const E = ENCOSTAS, antes = mat.onBeforeCompile.bind(mat), chave = mat.customProgramCacheKey.bind(mat)
  const uRocha = { value: new Color(E.rocha[chao]) }
  mat.customProgramCacheKey = () => `${chave()}|encostas`
  mat.onBeforeCompile = (s, r) => {
    antes(s, r)
    s.uniforms.uRocha = uRocha
    s.vertexShader = "varying vec3 vMundoE;\nvarying float vEmPe;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
	vMundoE = (modelMatrix * vec4(transformed, 1.0)).xyz;
	vEmPe = normalize(mat3(modelMatrix) * objectNormal).y;`)
    s.fragmentShader = "uniform vec3 uRocha;\nvarying vec3 vMundoE;\nvarying float vEmPe;\n" + s.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
	{
		float encosta = smoothstep(${E.de.toFixed(2)}, ${E.ate.toFixed(2)}, vEmPe) * ${E.forca.toFixed(2)};
		// as camadas tortas da pedra, em duas ondas; o grão da textura do chão continua (a pedra não fica lisa)
		float torto = sin(vMundoE.x * 0.05 + vMundoE.z * 0.03) * 2.0 + sin(vMundoE.x * 0.21 - vMundoE.z * 0.17) * 0.6;
		float camada = 1.0 + ${E.listra.toFixed(2)} * (sin(vMundoE.y / ${E.camada.toFixed(2)} * 6.283 + torto) + 0.5 * sin(vMundoE.y / ${E.camada.toFixed(2)} * 17.0 + torto * 1.7));
		float grao = 0.55 + 0.9 * dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) / max(0.05, dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) * 0.5 + 0.18);
		diffuseColor.rgb = mix(diffuseColor.rgb, uRocha * camada * clamp(grao, 0.7, 1.3), encosta);
	}`)
  }
  mat.needsUpdate = true
  return mat
}
