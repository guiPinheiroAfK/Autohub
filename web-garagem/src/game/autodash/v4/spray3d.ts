// AutoDash V4 — a cauda de água atrás dos carros no molhado (estudo 22, frente 6; dono, 26/12:
// "chuva de vdd"). O spray de partículas (particulas3d.ts) é só do jogador e só perto; nos jogos de
// corrida o que pesa na chuva é a parede de água que o carro da frente levanta. Cada carro leva
// duas nuvens viradas para a câmera atrás das rodas de trás (perto, pequena e densa; longe, grande
// e rala): de trás vira a névoa que tapa a vista, de lado, o rabo. Todas numa chamada, só no
// gráfico normal; a força sobe com a velocidade e com a pista molhada.
import { DynamicDrawUsage, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, type Object3D, ShaderMaterial, Vector3 } from "three"
import type { CarroDef } from "./carro"
import { SAIDA_CRUA } from "./graficos"

/**
 * `carros`: teto de carros com cauda. `de`/`ate`: m/s em que a água começa a subir e chega ao
 * máximo. As duas nuvens: m atrás da traseira, meia largura e altura (m) por fração da largura do
 * carro, e a opacidade. As cores de dia e de noite (RGB 0..1).
 */
export const SPRAY3D = {
  carros: 16, de: 12, ate: 48,
  nuvens: [{ atras: 1.2, larg: 0.75, alto: 0.9, alfa: 0.42 }, { atras: 4.2, larg: 1.25, alto: 1.7, alfa: 0.22 }] as const,
  dia: [0.8, 0.83, 0.87] as const, noite: [0.2, 0.22, 0.27] as const,
}

const VERT = /* glsl */ `
  attribute vec4 aPos;
  attribute vec4 aTam;
  varying vec2 vQ;
  varying float vA;
  varying float vSem;
  void main() {
    vec3 ver = normalize(cameraPosition - aPos.xyz);
    vec3 dx = normalize(cross(vec3(0.0, 1.0, 0.0), ver)), dy = vec3(0.0, 1.0, 0.0);
    vec3 w = aPos.xyz + dx * position.x * aTam.x + dy * (position.y * 0.5 + 0.5) * aTam.y;
    vQ = position.xy;
    // perto da câmera some (a nuvem não cobre a tela inteira quando se cola)
    vA = aPos.w * smoothstep(2.0, 7.0, length(cameraPosition - aPos.xyz));
    vSem = aTam.z;
    gl_Position = vA < 0.002 ? vec4(0.0, 0.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(w, 1.0);
  }
`
const FRAG = /* glsl */ `
  uniform float uT;
  uniform vec3 uCor;
  varying vec2 vQ;
  varying float vA;
  varying float vSem;
  void main() {
    vec2 q = vQ * vec2(1.0, 0.5) + vec2(0.0, 0.5);   // 0 no chão, 1 no alto
    float r = length(vec2(vQ.x, q.y * 1.3 - 0.35));
    float nuvem = max(0.0, 1.0 - r * r);
    // a água rolando: ondas que sobem e se espalham (sem textura)
    float mexe = 0.6 + 0.2 * sin(vQ.x * 7.0 + uT * 6.0 + vSem) + 0.2 * sin(q.y * 9.0 - uT * 11.0 + vSem * 2.0);
    float a = vA * nuvem * mexe * smoothstep(0.0, 0.15, q.y);
    if (a < 0.004) discard;
    gl_FragColor = vec4(uCor, a);
    ${SAIDA_CRUA}
  }
`

/** As caudas de água de todos os carros (uma chamada). */
export class CaudasDeAgua {
  readonly malha: Mesh
  private readonly geo: InstancedBufferGeometry
  private readonly pos: InstancedBufferAttribute
  private readonly tam: InstancedBufferAttribute
  private n = 0
  private readonly cap = SPRAY3D.carros * SPRAY3D.nuvens.length
  /** A posição de cada carro no quadro antes (a velocidade dos rivais sai dela). */
  private readonly antes = new WeakMap<Object3D, Vector3>()

  constructor(escuro: boolean) {
    const g = new InstancedBufferGeometry()
    g.setAttribute("position", new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3))
    g.setIndex([0, 1, 2, 1, 3, 2])
    this.pos = new InstancedBufferAttribute(new Float32Array(this.cap * 4), 4).setUsage(DynamicDrawUsage)
    this.tam = new InstancedBufferAttribute(new Float32Array(this.cap * 4), 4).setUsage(DynamicDrawUsage)
    g.setAttribute("aPos", this.pos); g.setAttribute("aTam", this.tam)
    g.instanceCount = 0
    this.geo = g
    this.malha = new Mesh(g, new ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
      uniforms: { uT: { value: 0 }, uCor: { value: new Vector3(...(escuro ? SPRAY3D.noite : SPRAY3D.dia)) } },
    }))
    this.malha.frustumCulled = false
    this.malha.visible = false
  }

  get quantas() { return this.n }
  get uniforms() { return (this.malha.material as ShaderMaterial).uniforms }

  comecar() { this.n = 0 }

  /**
   * A velocidade (m/s) do carro do grupo `g` pela posição do quadro antes (`dt` s). Volta 0 no
   * primeiro quadro e depois de um pulo (resgate, troca de volta no replay).
   */
  velocidade(g: Object3D, dt: number): number {
    let a = this.antes.get(g)
    if (!a) { a = g.position.clone(); this.antes.set(g, a); return 0 }
    const d = Math.hypot(g.position.x - a.x, g.position.z - a.z)
    a.copy(g.position)
    const v = dt > 0 ? d / dt : 0
    return v > 120 ? 0 : v
  }

  /** As duas nuvens atrás do carro `g` a `v` m/s, com a pista `molhada` (0..1). */
  carro(g: Object3D, def: CarroDef, v: number, molhada: number) {
    const S = SPRAY3D, f = Math.min(1, Math.max(0, (v - S.de) / (S.ate - S.de))) * molhada
    if (f < 0.02 || this.n + S.nuvens.length > this.cap) return
    const c = Math.cos(g.rotation.y), sn = Math.sin(g.rotation.y), tras = def.comprimento / 2, P = this.pos.array as Float32Array, T = this.tam.array as Float32Array
    for (let k = 0; k < S.nuvens.length; k++) {
      const nu = S.nuvens[k], o = this.n * 4, d = tras + nu.atras * (0.6 + 0.4 * f)
      P[o] = g.position.x - d * c; P[o + 1] = g.position.y; P[o + 2] = g.position.z + d * sn; P[o + 3] = nu.alfa * f
      T[o] = def.largura * nu.larg * (0.7 + 0.3 * f); T[o + 1] = nu.alto * (0.5 + 0.5 * f); T[o + 2] = (this.n % 7) * 1.3; T[o + 3] = 0
      this.n++
    }
  }

  pronto(t: number) {
    this.geo.instanceCount = this.n
    if (this.n) {
      this.pos.clearUpdateRanges(); this.pos.addUpdateRange(0, this.n * 4); this.pos.needsUpdate = true
      this.tam.clearUpdateRanges(); this.tam.addUpdateRange(0, this.n * 4); this.tam.needsUpdate = true
    }
    this.uniforms.uT.value = t
    this.malha.visible = this.n > 0
  }

  destruir() { this.geo.dispose(); (this.malha.material as ShaderMaterial).dispose() }
}
