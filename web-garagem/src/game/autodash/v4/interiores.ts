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
  /**
   * O que tem dentro (dono, 28/12: "os prédios não parecem ter nada de verdade por dentro"): cada
   * sala sorteia (pela célula) a lâmpada — quente, branca, fria ou a TV que pisca —, um móvel no
   * fundo (sofá ou mesa, `movel` da altura), um quadro, a persiana (`persiana` das salas, descida
   * de 30 a 80%) e, em `gente` delas, alguém que atravessa a sala na metade do fundo (`passo` de
   * larguras de janela por segundo, cada um no seu ritmo).
   */
  lampadas: { quente: [1.0, 0.8, 0.58], branca: [1.0, 0.97, 0.9], fria: [0.74, 0.87, 1.0], tv: [0.5, 0.66, 1.0] },
  sorteio: { quente: 0.45, branca: 0.72, fria: 0.88 },
  movel: 0.3, quadro: 0.45, persiana: 0.3, gente: 0.4, passo: 0.12,
}

/** O relógio das salas (a TV que pisca, quem anda): render3d.ts avança a cada quadro. */
export const RELOGIO_DAS_SALAS = { value: 0 }

const f = (x: number) => x.toFixed(3)
const v3 = (c: number[]) => `vec3(${c.map(f).join(", ")})`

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
			vec3 d = vec3(dot(V, Tu) / (lu * lu), dot(V, Tv) / (lv * lv), -dot(V, N) / (lu * ${f(INTERIOR.fundo)}));
			vec3 o = vec3(fract(uvI), 0.0);
			vec3 tt = vec3(
				(d.x > 0.0 ? 1.0 - o.x : -o.x) / (abs(d.x) < 1e-5 ? 1e-5 : d.x),
				(d.y > 0.0 ? 1.0 - o.y : -o.y) / (abs(d.y) < 1e-5 ? 1e-5 : d.y),
				1.0 / max(d.z, 1e-4));
			float t = min(tt.x, min(tt.y, tt.z)), z = clamp(d.z * t, 0.0, 1.0);
			vec3 hp = o + d * t;
			float sala = tt.z <= t ? ${INTERIOR.sombra.fundo} : tt.y <= t ? (d.y > 0.0 ? ${INTERIOR.sombra.teto} : ${INTERIOR.sombra.chao}) : ${INTERIOR.sombra.parede};
			// o sorteio da sala, pela célula
			vec2 cel = floor(uvI);
			float h = fract(sin(dot(cel, vec2(12.9898, 78.233))) * 43758.5453), h2 = fract(h * 17.31), h3 = fract(h * 31.77), h4 = fract(h * 7.13);
			vec3 luz = h < ${f(INTERIOR.sorteio.quente)} ? ${v3(INTERIOR.lampadas.quente)} : h < ${f(INTERIOR.sorteio.branca)} ? ${v3(INTERIOR.lampadas.branca)} : h < ${f(INTERIOR.sorteio.fria)} ? ${v3(INTERIOR.lampadas.fria)} : ${v3(INTERIOR.lampadas.tv)} * (0.7 + 0.3 * sin(uSalasT * 7.0 + h * 40.0) * sin(uSalasT * 2.3 + h * 11.0));
			if (tt.z <= t) {
				// no fundo: o sofá ou a mesa (a silhueta escura embaixo) e o quadro na parede
				if (hp.y < ${f(INTERIOR.movel)} && hp.x > 0.12 + 0.2 * h3 && hp.x < 0.6 + 0.3 * h4) sala *= h2 < 0.5 ? 0.32 : 0.5;
				if (h3 < ${f(INTERIOR.quadro)} && abs(hp.x - 0.3 - 0.4 * h4) < 0.11 && abs(hp.y - 0.62) < 0.09) sala *= 1.35;
			} else if (tt.x <= t && hp.y > 0.35 && hp.y < 0.8 && fract(hp.z * 3.0) < 0.25) sala *= 0.55; // a estante na parede
			// alguém atravessando a sala, na metade do fundo (vai e volta)
			if (h2 > ${f(1 - INTERIOR.gente)}) {
				float tp = 0.55 / max(d.z, 1e-4);
				if (tp < t) {
					vec2 ph = o.xy + d.xy * tp;
					float ida = fract(uSalasT * ${f(INTERIOR.passo)} * (0.6 + 0.8 * h4) + h * 5.0);
					float px = abs(ida * 2.0 - 1.0) * 1.3 - 0.15, dx = ph.x - px;
					float corpo = step(abs(dx), 0.075 - 0.02 * step(0.48, ph.y)) * step(ph.y, 0.6);
					float cabeca = step(length(vec2(dx, ph.y - 0.68)), 0.06);
					sala = mix(sala, 0.1, max(corpo, cabeca));
				}
			}
			salaI = luz * sala * (1.0 - ${f(INTERIOR.apaga)} * z);
			// a persiana, colada no vidro: listras na parte de cima
			if (h3 > ${f(1 - INTERIOR.persiana)} && o.y > 1.0 - (0.3 + 0.5 * h4)) salaI = luz * (0.5 + 0.25 * step(0.5, fract(o.y * 14.0)));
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
    s.uniforms.uSalasT = RELOGIO_DAS_SALAS
    const fr = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vMundoI;\nuniform float uSalasT;")
    s.fragmentShader = alvo === "emissivo"
      ? fr.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
	vec3 salaI = vec3(1.0);${conta("vEmissiveMapUv", celulas)}
	totalEmissiveRadiance *= salaI;`)
      : fr.replace("#include <map_fragment>", `#include <map_fragment>
	vec3 salaI = vec3(1.0);${conta("vMapUv", celulas)}
	diffuseColor.rgb *= mix(vec3(1.0), salaI, smoothstep(0.35, 0.6, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))));`)
  }
  m.customProgramCacheKey = () => `${chaveAntes()}|interiores2-${alvo}-${celulas.join("x")}`
  m.needsUpdate = true
  return m
}
