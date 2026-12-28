// AutoDash V4 — os diamantes de choque no fogo do nitro (dono, 28/12, do vídeo: "diamantes de
// choque: acendem as turbinas"). O gás que sai mais rápido que o som faz losangos de luz em fila no
// jato; no nitro aceso a chama do escape ganha essas faixas claras ao longo do comprimento, que
// tremem de leve. Sem triângulo a mais (o carro não tem folga: o BRASA fica a ~33 dos 5 mil): é a
// conta no shader da própria chama (modelo.ts). `uNitro` (0..1) vem do render3d a cada quadro.
import type { MeshBasicMaterial } from "three"
import { EFEITOS } from "./efeitos"

export const DIAMANTES = {
  /** Quantos diamantes cabem no comprimento da chama (0,55 m sem esticar) e o quanto clareiam. */
  quantos: 4, brilho: 2.4,
  /** Fora do nitro (o pipoco laranja) ficam assim (fração). */
  semNitro: 0.25,
}

export function comDiamantes(m: MeshBasicMaterial): MeshBasicMaterial {
  if (!EFEITOS.diamantes) return m
  const uNitro = { value: 0 }, uTempoD = { value: 0 }
  m.userData.uNitro = uNitro; m.userData.uTempoD = uTempoD
  const D = DIAMANTES
  m.onBeforeCompile = (s) => {
    s.uniforms.uNitro = uNitro; s.uniforms.uTempoD = uTempoD
    s.vertexShader = "varying float vLongo;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n\tvLongo = -position.x / 0.55;")
    s.fragmentShader = "uniform float uNitro;\nuniform float uTempoD;\nvarying float vLongo;\n" + s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
	{
		float fase = vLongo * ${D.quantos.toFixed(1)} * 6.283 - uTempoD * 3.0;
		float losango = pow(max(0.0, cos(fase)), 6.0) * (1.0 - smoothstep(0.55, 1.0, vLongo));
		diffuseColor.rgb *= 1.0 + ${D.brilho.toFixed(2)} * losango * mix(${D.semNitro.toFixed(2)}, 1.0, uNitro);
	}`)
  }
  m.customProgramCacheKey = () => "chama-diamantes"
  return m
}
