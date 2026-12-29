// AutoDash V4 — o céu carregado (dono, 28/12, do vídeo dos 12 termos: "nuvens volumétricas, céu
// pesado de tempestade"). Na chuva e na neve o céu era o degradê da esfera com uns blocos de nuvem
// lá no fundo, a 260 m de altura e a mais de 1 km: olhando para cima, céu liso. Agora um teto de
// nuvem baixo cobre tudo: uma placa grande que anda com a câmera (filha do céu), a `altura` m
// acima dela, com o desenho de ruído fractal no lugar de cada ponto do mundo (não anda junto com o
// carro: o carro passa por baixo das nuvens) e o vento levando devagar. Mais escuro onde a nuvem é
// grossa (a barriga dela, vista de baixo), mais ralo onde abre; longe some na cor do horizonte, sem
// borda. De noite pega a cor do horizonte (a luz da cidade batendo embaixo da nuvem).
//
// Custo: uma placa (2 triângulos de tela grande) com um ruído de 4 oitavas, só no Médio e no Alto.
import { CircleGeometry, Color, Mesh, NormalBlending, ShaderMaterial, Vector2 } from "three"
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
varying vec3 vMundo;
varying float vR;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ruido(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int k = 0; k < 4; k++) { s += a * ruido(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return s;
}
void main() {
  vec2 p = (vMundo.xz + uVento) / ${CEU_CARREGADO.escala.toFixed(1)};
  float n = fbm(p + 0.35 * vec2(fbm(p * 0.6 + 3.1), fbm(p * 0.6 + 7.4))); // um pouco torcido: sem cara de ladrilho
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
      uniforms: { uCor: { value: cor }, uHorizonte: { value: hor }, uVento: { value: this.vento }, uCobre: { value: C.cobre[tempo] ?? 0 }, uOpaco: { value: C.opaco[tempo] ?? 0 } },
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
