// AutoDash V4 — a variação do chão (dono, 28/12: acabamento): um ruído de mundo em 1 ou 2 escalas
// (graficos.ts `ruidoChao`) multiplica a cor do asfalto, da grama, da faixa e da neve, e a repetição
// do ladrilho de 24 m some da câmera de trás. Na neve ainda há o azulado nas quinas (a luz que
// atravessa) e, do Médio para cima, o brilho dos cristais; no asfalto molhado do Alto, o brilho em
// manchas. O shader é encadeado com o que o material já tinha (o molhado do asfalto, molhado3d.ts,
// entra depois deste) e o `#include <map_fragment>` continua no texto.
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, type MeshLambertMaterial, type MeshPhongMaterial, RepeatWrapping, RGBAFormat } from "three"
import { NIVEIS, type NivelGrafico } from "./graficos"

export type TipoDeChao = "asfalto" | "chao" | "faixa" | "neve"

/** Quanto o ruído clareia e escurece cada chão (±). */
export const VARIACAO: Record<TipoDeChao, number> = { asfalto: 0.08, chao: 0.16, faixa: 0.12, neve: 0.05 }

const LADO = 256

/** Ruído de valor que emenda nas bordas: `celulas` sorteios por lado, ligados em curva suave. */
function ruido(celulas: number, semente: number): Float32Array {
  let s = semente
  const grade = Float32Array.from({ length: celulas * celulas }, () => (s = (s * 16807) % 2147483647) / 2147483647)
  const de = (i: number, j: number) => grade[(j % celulas) * celulas + (i % celulas)]
  const suave = (t: number) => t * t * (3 - 2 * t)
  const out = new Float32Array(LADO * LADO)
  for (let y = 0; y < LADO; y++) {
    const v = (y / LADO) * celulas, j = Math.floor(v), fv = suave(v - j)
    for (let x = 0; x < LADO; x++) {
      const u = (x / LADO) * celulas, i = Math.floor(u), fu = suave(u - i)
      out[y * LADO + x] = (de(i, j) * (1 - fu) + de(i + 1, j) * fu) * (1 - fv) + (de(i, j + 1) * (1 - fu) + de(i + 1, j + 1) * fu) * fv
    }
  }
  return out
}

/** R = manchas largas, G = miúdas (cada uma esticada até ocupar de 0 a 255). Uma só para o jogo todo. */
let guardada: DataTexture | null = null
export function texRuidoDoChao(): DataTexture {
  if (guardada) return guardada
  const esticar = (a: Float32Array) => {
    let lo = 1, hi = 0
    for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v }
    return (k: number) => Math.round(((a[k] - lo) / (hi - lo)) * 255)
  }
  const a = ruido(6, 911), b = ruido(16, 377)
  const largo = esticar(a.map((v, k) => v * 0.65 + b[k] * 0.35)), miudo = esticar(ruido(32, 53))
  const d = new Uint8Array(LADO * LADO * 4)
  for (let k = 0; k < LADO * LADO; k++) { d[k * 4] = largo(k); d[k * 4 + 1] = miudo(k); d[k * 4 + 3] = 255 }
  const t = new DataTexture(d, LADO, LADO, RGBAFormat)
  t.wrapS = t.wrapT = RepeatWrapping
  t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return (guardada = t)
}

const VERT = /* glsl */ `#include <begin_vertex>
  vec4 posV = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    posV = instanceMatrix * posV;
  #endif
  vMundoV = (modelMatrix * posV).xyz;`

const COR = (k: number) => /* glsl */ `#include <map_fragment>
  float ruidoV = texture2D(uRuidoV, vMundoV.xz / 41.0).r;
  #ifdef RUIDO2
    ruidoV = mix(ruidoV, texture2D(uRuidoV, vMundoV.xz / 157.0).g, 0.5);
  #endif
  diffuseColor.rgb *= 1.0 + ${k.toFixed(3)} * (ruidoV - 0.5) * 2.0;`

/** O brilho do asfalto molhado em manchas (só Phong, no Alto). */
const BRILHO = /* glsl */ `#include <specularmap_fragment>
  specularStrength *= 0.6 + 0.8 * texture2D(uRuidoV, vMundoV.xz / 23.0).g;`

/** A neve: o azul da luz que entra e sai pelas quinas. */
const QUINA = /* glsl */ `outgoingLight += vec3(0.04, 0.07, 0.11) * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.0);`
/** Os cristais: um em 250 quadradinhos de 12 cm brilha, e pisca conforme o ponto de vista muda. */
const CRISTAIS = /* glsl */ `
  vec3 celula = mod(floor(vMundoV * 8.0), 289.0);
  float sorte = fract(sin(dot(celula, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  float pisca = 0.5 + 0.5 * sin(sorte * 6283.0 + dot(vViewPosition, vec3(3.1, 5.7, 2.3)));
  outgoingLight += vec3(0.35) * step(0.996, sorte) * pisca * (1.0 - smoothstep(25.0, 60.0, length(vViewPosition)));`

/** Põe o ruído no material do chão (render3d.ts chama no plano, no terreno, na faixa e no asfalto). */
export function variarChao(mat: MeshLambertMaterial | MeshPhongMaterial, tipo: TipoDeChao, nivel: NivelGrafico): void {
  const n = NIVEIS[nivel].ruidoChao
  const manchado = tipo === "asfalto" && nivel === "alto" && !!(mat as MeshPhongMaterial).isMeshPhongMaterial
  const uRuidoV = { value: texRuidoDoChao() }
  const antes = mat.onBeforeCompile, chave = mat.customProgramCacheKey()
  mat.customProgramCacheKey = () => `${chave}|ruido-${tipo}-${n}-${nivel}`
  mat.onBeforeCompile = (s, r) => {
    antes.call(mat, s, r)
    s.uniforms.uRuidoV = uRuidoV
    s.vertexShader = "varying vec3 vMundoV;\n" + s.vertexShader.replace("#include <begin_vertex>", VERT)
    let f = "uniform sampler2D uRuidoV;\nvarying vec3 vMundoV;\n" + (n === 2 ? "#define RUIDO2\n" : "") + s.fragmentShader.replace("#include <map_fragment>", COR(VARIACAO[tipo]))
    if (manchado) f = f.replace("#include <specularmap_fragment>", BRILHO)
    if (tipo === "neve") f = f.replace("#include <opaque_fragment>", `${QUINA}${nivel === "baixo" ? "" : CRISTAIS}\n#include <opaque_fragment>`)
    s.fragmentShader = f
  }
}
