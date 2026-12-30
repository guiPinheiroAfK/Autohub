// AutoDash V4 — o céu carregado (dono, 28/12, do vídeo dos 12 termos: "nuvens volumétricas, céu
// pesado de tempestade"). Na chuva e na neve o céu era o degradê da esfera com uns blocos de nuvem
// lá no fundo, a 260 m de altura e a mais de 1 km: olhando para cima, céu liso. Agora um teto de
// nuvem baixo cobre tudo: uma placa grande que anda com a câmera (filha do céu), a `altura` m
// acima dela, com o desenho de ruído fractal no lugar de cada ponto do mundo (não anda junto com o
// carro: o carro passa por baixo das nuvens) e o vento levando devagar. Mais escuro onde a nuvem é
// grossa (a barriga dela, vista de baixo), mais ralo onde abre; longe some na cor do horizonte, sem
// borda. De noite pega a cor do horizonte (a luz da cidade batendo embaixo da nuvem).
//
// Custo: uma placa grande e uma leitura de textura por pixel, só no Médio e no Alto. Até 30/12 o
// ruído (três fbm de 4 oitavas, um torcendo o outro: ~48 sorteios por pixel) era feito no shader, em
// todo o céu e de novo no espelho da chuva e no retrovisor; o F4 no PC do dono dava 1,4 ms de placa
// só para o céu. Agora o mesmo desenho é feito uma vez, numa textura que se repete sem emenda
// (`texturaDasNuvens`), e o shader só lê.
import { CircleGeometry, Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, NormalBlending, RedFormat, RepeatWrapping, ShaderMaterial, UnsignedByteType, Vector2 } from "three"
import type { Ambiente } from "./ambiente"
import type { Tempo } from "./clima"

export const CEU_CARREGADO = {
  /** m acima da câmera e raio da placa (o céu é uma esfera de 2200 m). */
  altura: 170, raio: 2000,
  /** m por ladrilho do ruído grande (o formato das nuvens) e o vento (m/s, em x e z). */
  escala: 420, vento: [7, 3] as const,
  /** Quanto do céu fica coberto (0..1) e quão opaco é o grosso, por tempo. */
  cobre: { chuva: 0.78, neve: 0.7, nublado: 0.5 } as Partial<Record<Tempo, number>>,
  opaco: { chuva: 0.95, neve: 0.9, nublado: 0.8 } as Partial<Record<Tempo, number>>,
  /** A barriga (o grosso visto de baixo) escurece este tanto; o ralo clareia `ralo`. */
  barriga: 0.45, ralo: 0.15,
  /** Fração do raio onde começa a sumir no horizonte. */
  some: 0.45,
  /** De noite: quanto da cor do horizonte entra (a cidade acesa embaixo). */
  noite: 0.55,
  /** A textura do ruído: `px` de lado, cobrindo `periodo` ladrilhos de `escala` (8 × 420 m = 3,4 km, maior que a placa). */
  px: 256, periodo: 8,
}

/** O ruído das nuvens numa textura que emenda nas bordas (a rede de sorteio dá a volta no período). */
export function ruidoDasNuvens(px: number, periodo: number): Uint8Array {
  const h = (x: number, y: number) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296 }
  const ruido = (x: number, y: number, per: number) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy)
    const a = ((ix % per) + per) % per, b = ((iy % per) + per) % per, a1 = (a + 1) % per, b1 = (b + 1) % per
    const n0 = h(a, b) + (h(a1, b) - h(a, b)) * ux, n1 = h(a, b1) + (h(a1, b1) - h(a, b1)) * ux
    return n0 + (n1 - n0) * uy
  }
  const fbm = (x: number, y: number, per: number) => {
    let s = 0, a = 0.5
    for (let k = 0; k < 4; k++) { s += a * ruido(x, y, per); x = x * 2 + 1.7; y = y * 2 + 9.2; per *= 2; a *= 0.5 }
    return s
  }
  const out = new Uint8Array(px * px)
  for (let j = 0; j < px; j++) for (let i = 0; i < px; i++) {
    const x = (i / px) * periodo, y = (j / px) * periodo
    // um pouco torcido, como antes: sem cara de ladrilho (o meio período emenda junto)
    const n = fbm(x + 0.35 * fbm(x * 0.5 + 3, y * 0.5 + 3, periodo / 2), y + 0.35 * fbm(x * 0.5 + 7, y * 0.5 + 7, periodo / 2), periodo)
    out[j * px + i] = Math.max(0, Math.min(255, Math.round(n * 255)))
  }
  return out
}

let textura: DataTexture | null = null
/** A textura das nuvens (uma por página: o desenho é o mesmo em toda pista). */
function texturaDasNuvens(): DataTexture {
  if (textura) return textura
  const C = CEU_CARREGADO
  const t = new DataTexture(ruidoDasNuvens(C.px, C.periodo), C.px, C.px, RedFormat, UnsignedByteType)
  t.wrapS = t.wrapT = RepeatWrapping
  t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true
  t.needsUpdate = true
  return (textura = t)
}

const VERT = /* glsl */ `
varying vec3 vMundo;
varying float vR;
void main() {
  vec4 m = modelMatrix * vec4(position, 1.0);
  vMundo = m.xyz;
  vR = length(position.xy) / ${CEU_CARREGADO.raio.toFixed(1)};
  gl_Position = projectionMatrix * viewMatrix * m;
}
`
const FRAG = /* glsl */ `
uniform vec3 uCor;
uniform vec3 uHorizonte;
uniform vec2 uVento;
uniform float uCobre;
uniform float uOpaco;
uniform sampler2D uRuido;
varying vec3 vMundo;
varying float vR;
void main() {
  vec2 p = (vMundo.xz + uVento) / ${CEU_CARREGADO.escala.toFixed(1)};
  float n = texture2D(uRuido, p / ${CEU_CARREGADO.periodo.toFixed(1)}).r; // o fbm torcido, feito uma vez (ruidoDasNuvens)
  float grosso = smoothstep(1.0 - uCobre - 0.12, 1.0 - uCobre + 0.28, n);
  float some = 1.0 - smoothstep(${CEU_CARREGADO.some.toFixed(2)}, 1.0, vR);
  vec3 c = uCor * mix(1.0 + ${CEU_CARREGADO.ralo.toFixed(2)}, 1.0 - ${CEU_CARREGADO.barriga.toFixed(2)}, grosso);
  c = mix(c, uHorizonte, smoothstep(0.2, 1.0, vR)); // longe a nuvem vira a cor do horizonte
  gl_FragColor = vec4(c, grosso * uOpaco * some);
}
`

/** O teto de nuvem de um tempo fechado, ou null se o tempo não fecha o céu. */
export class CeuCarregado {
  readonly malha: Mesh
  private readonly vento = new Vector2()

  static quer(tempo: Tempo, interior: boolean) { return !interior && CEU_CARREGADO.cobre[tempo] !== undefined }

  constructor(amb: Ambiente, tempo: Tempo) {
    const C = CEU_CARREGADO, noite = !!amb.escuro
    const hor = new Color(amb.horizonte), cor = new Color(amb.nuvem)
    if (noite) cor.lerp(hor, C.noite)
    const mat = new ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: false,
      blending: NormalBlending,
      uniforms: { uCor: { value: cor }, uHorizonte: { value: hor }, uVento: { value: this.vento }, uCobre: { value: C.cobre[tempo] ?? 0 }, uOpaco: { value: C.opaco[tempo] ?? 0 }, uRuido: { value: texturaDasNuvens() } },
    })
    const g = new CircleGeometry(C.raio, 48)
    g.rotateX(Math.PI / 2) // virada para baixo: vista de baixo
    this.malha = new Mesh(g, mat)
    this.malha.position.y = C.altura
    this.malha.renderOrder = -0.5 // logo depois do céu
    this.malha.frustumCulled = false
    this.malha.name = "ceu-carregado"
  }

  quadro(dt: number) {
    const [vx, vz] = CEU_CARREGADO.vento
    this.vento.x = (this.vento.x + vx * dt) % 100000; this.vento.y = (this.vento.y + vz * dt) % 100000
  }

  destruir() { this.malha.geometry.dispose(); (this.malha.material as ShaderMaterial).dispose() }
}
