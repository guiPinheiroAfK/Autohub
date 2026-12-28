// AutoDash V4 — o azul da distância (dono, 28/12, do vídeo: "dispersão de Rayleigh: deixa azul o
// que tá longe"). A neblina era uma cor só que cobria tudo de uma vez perto do fim; o ar de verdade
// espalha mais o azul, então muito antes de sumir o longe já puxa para a cor do céu, o canal azul
// primeiro. Vale no pedaço de neblina de todo material (o ShaderChunk), mas só onde o material tem
// o `RAYLEIGH` (a força) nos defines: render3d.ts marca a cena da pista ao ar livre.
import { type Material, type Object3D, ShaderChunk } from "three"

export const RAYLEIGH = {
  /** De onde começa (fração do perto da neblina) até onde chega no máximo (fração do caminho até o longe). */
  de: 0.2, ate: 0.55,
  /** Quanto cada canal anda para a cor do céu no máximo (o azul mais). */
  canais: [0.28, 0.42, 0.6] as const,
  /** Força de noite (o céu escuro espalha pouco). */
  noite: 0.5,
}

const R = RAYLEIGH
const TRECHO = /* glsl */ `
	#ifdef RAYLEIGH
		float rayleighF = smoothstep(fogNear * ${R.de.toFixed(2)}, fogNear + (fogFar - fogNear) * ${R.ate.toFixed(2)}, vFogDepth) * float(RAYLEIGH);
		gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, rayleighF * vec3(${R.canais.map((c) => c.toFixed(2)).join(", ")}));
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );`

if (!ShaderChunk.fog_fragment.includes("RAYLEIGH")) ShaderChunk.fog_fragment = ShaderChunk.fog_fragment.replace("gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );", TRECHO)

/** Marca os materiais da cena com a força do azul (0 tira). Material novo depois disto fica sem. */
export function marcarRayleigh(raiz: Object3D, forca: number) {
  const feitos = new Set<Material>()
  raiz.traverse((o) => {
    const m = (o as { material?: Material | Material[] }).material
    for (const x of Array.isArray(m) ? m : m ? [m] : []) {
      if (feitos.has(x) || !(x as { fog?: boolean }).fog) continue
      feitos.add(x)
      const d = (x.defines ??= {})
      if (forca > 0) d.RAYLEIGH = forca.toFixed(2); else delete d.RAYLEIGH
      x.needsUpdate = true
    }
  })
}
