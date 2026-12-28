// AutoDash V4 — a sala atrás de cada janela (dono, 28/12, do vídeo dos 12 termos: "mapeamento de
// interiores: uma sala atrás de cada janela"). A janela acesa era uma cor chapada na fachada; agora
// cada janela abre para uma sala de verdade: o raio da câmera entra pela janela e bate no fundo, nas
// paredes, no chão ou no teto de uma caixa do tamanho da célula da janela, e cada um leva a sua
// sombra (o teto, com a lâmpada, mais claro; o chão mais escuro; o fundo mais longe, mais apagado).
// Quando o carro passa, a sala muda de perspectiva como se tivesse fundo. Nenhum triângulo a mais:
// é só a conta no shader da fachada (as direções da fachada saem das derivadas da posição e do uv,
// então vale para caixa, prédio girado e instância).
//
// `celulas`: quantas janelas cabem em 1 de uv (depois do repeat do mapa), em u e em v. `alvo`: o que
// a sala escurece — a luz própria (`emissivo`, a fachada com janela acesa no emissiveMap) ou a cor
// do mapa onde ela é clara (`mapa`, fachada sem luz própria, MeshBasicMaterial).
import type { Material } from "three"
import { EFEITOS } from "./efeitos"

export const INTERIOR = {
  /** Fundo da sala, em larguras de janela. */
  fundo: 1.1,
  /** Sombra de cada face da sala (multiplica a luz da janela). */
  sombra: { fundo: 0.78, parede: 0.6, chao: 0.42, teto: 1.08 },
  /** Quanto o fundo escurece com a distância (0 na janela, isto no fundo). */
  apaga: 0.3,
}

const conta = (uv: string, k: [number, number]) => /* glsl */ `
	{
		vec2 uvI = ${uv} * vec2(${k[0].toFixed(1)}, ${k[1].toFixed(1)});
		vec3 dp1 = dFdx(vMundoI), dp2 = dFdy(vMundoI);
		vec2 du1 = dFdx(uvI), du2 = dFdy(uvI);
		float det = du1.x * du2.y - du1.y * du2.x;
		if (abs(det) > 1e-10) {
			vec3 Tu = (dp1 * du2.y - dp2 * du1.y) / det, Tv = (dp2 * du1.x - dp1 * du2.x) / det;
			vec3 V = normalize(vMundoI - cameraPosition), N = normalize(cross(Tu, Tv));
			if (dot(N, V) > 0.0) N = -N;
			float lu = length(Tu), lv = length(Tv);
			vec3 d = vec3(dot(V, Tu) / (lu * lu), dot(V, Tv) / (lv * lv), -dot(V, N) / (lu * ${INTERIOR.fundo.toFixed(2)}));
			vec3 o = vec3(fract(uvI), 0.0);
			vec3 tt = vec3(
				(d.x > 0.0 ? 1.0 - o.x : -o.x) / (abs(d.x) < 1e-5 ? 1e-5 : d.x),
				(d.y > 0.0 ? 1.0 - o.y : -o.y) / (abs(d.y) < 1e-5 ? 1e-5 : d.y),
				1.0 / max(d.z, 1e-4));
			float t = min(tt.x, min(tt.y, tt.z)), z = clamp(d.z * t, 0.0, 1.0);
			float sala = tt.z <= t ? ${INTERIOR.sombra.fundo} : tt.y <= t ? (d.y > 0.0 ? ${INTERIOR.sombra.teto} : ${INTERIOR.sombra.chao}) : ${INTERIOR.sombra.parede};
			salaI = sala * (1.0 - ${INTERIOR.apaga} * z);
		}
	}`

/** Liga a sala atrás das janelas no material (encadeia com o onBeforeCompile que ele já tinha). */
export function comInteriores<M extends Material>(m: M, celulas: [number, number], alvo: "emissivo" | "mapa"): M {
  if (!EFEITOS.interiores) return m
  const antes = m.onBeforeCompile.bind(m), chaveAntes = m.customProgramCacheKey.bind(m)
  m.onBeforeCompile = (s, r) => {
    antes(s, r)
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vMundoI;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
	{
		vec4 pI = vec4(transformed, 1.0);
		#ifdef USE_INSTANCING
			pI = instanceMatrix * pI;
		#endif
		vMundoI = (modelMatrix * pI).xyz;
	}`)
    const f = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vMundoI;")
    s.fragmentShader = alvo === "emissivo"
      ? f.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
	float salaI = 1.0;${conta("vEmissiveMapUv", celulas)}
	totalEmissiveRadiance *= salaI;`)
      : f.replace("#include <map_fragment>", `#include <map_fragment>
	float salaI = 1.0;${conta("vMapUv", celulas)}
	diffuseColor.rgb *= mix(1.0, salaI, smoothstep(0.35, 0.6, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))));`)
  }
  m.customProgramCacheKey = () => `${chaveAntes()}|interiores-${alvo}-${celulas.join("x")}`
  m.needsUpdate = true
  return m
}
