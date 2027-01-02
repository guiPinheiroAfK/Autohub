// AutoDash V4 — o azul da distância (dono, 28/12, do vídeo: "dispersão de Rayleigh: deixa azul o
// que tá longe"). A neblina era uma cor só que cobria tudo de uma vez perto do fim; o ar de verdade
// espalha mais o azul, então muito antes de sumir o longe já puxa para a cor do céu, o canal azul
// primeiro. Vale no pedaço de neblina de todo material (o ShaderChunk), mas só onde o material tem
// o `RAYLEIGH` (a força) nos defines: render3d.ts marca a cena da pista ao ar livre.
import { type Material, type Object3D, ShaderChunk } from "three"

export const RAYLEIGH = {
  /** De onde começa (fração do perto da neblina) até onde chega no máximo (fração do caminho até o longe). */
  de: 1.0, ate: 0.6,
  /** Quanto cada canal anda para a cor do céu no máximo (o azul mais). */
  canais: [0.34, 0.5, 0.7] as const,
  /** Força de noite (o céu escuro espalha pouco). */
  noite: 0.5,
  /** Os morros do horizonte (sem neblina: estão além do longe dela): o azul cresce com a distância
   *  até `longe` (m), por canal, e a camada de trás fica mais apagada que a da frente. */
  morros: { longe: 2600, canais: [0.34, 0.46, 0.62] as const },
}

const R = RAYLEIGH
const TRECHO = /* glsl */ `
	#ifdef RAYLEIGH_MORRO
		gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(0.0, ${R.morros.longe.toFixed(1)}, vFogDepth) * float(RAYLEIGH_MORRO) * vec3(${R.morros.canais.map((c) => c.toFixed(2)).join(", ")}));
	#elif defined( RAYLEIGH )
		float rayleighF = smoothstep(fogNear * ${R.de.toFixed(2)}, fogNear + (fogFar - fogNear) * ${R.ate.toFixed(2)}, vFogDepth) * float(RAYLEIGH);
		gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, rayleighF * vec3(${R.canais.map((c) => c.toFixed(2)).join(", ")}));
	#endif
	#ifndef RAYLEIGH_MORRO
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
	#endif`

if (!ShaderChunk.fog_fragment.includes("RAYLEIGH")) ShaderChunk.fog_fragment = ShaderChunk.fog_fragment.replace("gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );", TRECHO)

/** Marca os materiais da cena com a força do azul (0 tira). Material novo depois disto fica sem. */
export function marcarRayleigh(raiz: Object3D, forca: number) {
  const feitos = new Set<Material>()
  raiz.traverse((o) => {
    const m = (o as { material?: Material | Material[] }).material
    // os morros (cenario-ceu.ts): passam a ler a neblina só para o azul (RAYLEIGH_MORRO pula a dela)
    if (o.name === "morros") {
      for (const x of Array.isArray(m) ? m : m ? [m] : []) {
        if (feitos.has(x)) continue
        feitos.add(x)
        const d = (x.defines ??= {}), f = x as Material & { fog?: boolean }
        if (forca > 0) { d.RAYLEIGH_MORRO = forca.toFixed(2); f.fog = true } else if (d.RAYLEIGH_MORRO) { delete d.RAYLEIGH_MORRO; f.fog = false }
        x.needsUpdate = true
      }
      return
    }
    for (const x of Array.isArray(m) ? m : m ? [m] : []) {
      if (feitos.has(x) || !(x as { fog?: boolean }).fog) continue
      feitos.add(x)
      const d = (x.defines ??= {})
      if (forca > 0) d.RAYLEIGH = forca.toFixed(2); else delete d.RAYLEIGH
      x.needsUpdate = true
    }
  })
}
