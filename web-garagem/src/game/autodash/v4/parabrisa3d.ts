// AutoDash V4 — o para-brisa na chuva e na neve, visto de dentro (câmera 3). As cabines são de
// 18/12 e as estações de 08/12; o dono pediu (19/12) que as estações ornassem com o que veio
// depois: na chuva as gotas vão juntando no vidro e o limpador passa e limpa; na neve, flocos.
//
// Uma malha (o vidro, com um shader que sabe onde o limpador acabou de passar) e as duas palhetas.
// Nada disso existe no seco nem nas câmeras de fora.
import {
  BoxGeometry, CanvasTexture, Group, Mesh, MeshLambertMaterial, PlaneGeometry, RepeatWrapping, ShaderMaterial, Vector2, type Vector3,
} from "three"

export interface Vidro { base: Vector3; topo: Vector3; largura: number }

export const LIMPADOR = {
  /** Ida e volta da palheta (s) e a pausa parada embaixo (s): na garoa devagar, na pancada sem pausa. */
  ida: [1.1, 0.85] as const, pausa: [1.6, 0.15] as const,
  /** Do ângulo de descanso (deitada para a direita) ao de cima (rad). */
  de: 0.12, ate: 2.75,
  /** Segundos de chuva forte para o vidro ficar cheio de novo depois de limpo. */
  enche: 1.4,
  /** A neve junta mais devagar. */
  encheNeve: 3.2,
}

/**
 * Onde a palheta está (rad) no instante `tau` do ciclo de ida e volta de `ida` s: sai do descanso,
 * sobe até `ate` e volta, com velocidade de cosseno (para nas pontas, como o motor do limpador).
 */
export function anguloDoLimpador(tau: number, ida: number): number {
  const L = LIMPADOR
  if (tau >= ida) return L.de
  return L.de + (L.ate - L.de) * (1 - Math.cos(2 * Math.PI * tau / ida)) / 2
}

/**
 * Há quanto tempo (s) a palheta passou pelo ângulo `ang` (rad), no instante `tau` de um ciclo de
 * `ciclo` s (ida e volta de `ida` s mais a pausa). A conta que o shader faz por pixel.
 */
export function desdeQuePassou(ang: number, tau: number, ida: number, ciclo: number): number {
  const L = LIMPADOR, x = Math.min(1, Math.max(0, (ang - L.de) / (L.ate - L.de)))
  const t1 = ida / (2 * Math.PI) * Math.acos(1 - 2 * x), t2 = ida - t1
  if (tau < t1) return tau + ciclo - t2
  if (tau < t2) return tau - t1
  return tau - t2
}

function texGotas(neve: boolean): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = cv.height = 256
  const x = cv.getContext("2d")!
  let s = 9
  const a = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  for (let k = 0; k < (neve ? 160 : 260); k++) {
    const cx = a() * 256, cy = a() * 256, r = neve ? 2 + a() * 6 : 2 + a() * a() * 9
    const g = x.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 0, cx, cy, r)
    if (neve) { g.addColorStop(0, "rgba(255,255,255,.95)"); g.addColorStop(0.6, "rgba(240,245,250,.8)"); g.addColorStop(1, "rgba(220,230,240,0)") }
    else { g.addColorStop(0, "rgba(240,246,252,.9)"); g.addColorStop(0.5, "rgba(170,185,200,.5)"); g.addColorStop(0.82, "rgba(25,32,42,.6)"); g.addColorStop(1, "rgba(25,32,42,0)") }
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill()
    if (!neve && r > 4 && a() < 0.5) { // um risco escorrido abaixo das gotas maiores
      x.fillStyle = "rgba(170,185,200,.25)"; x.fillRect(cx - 0.6, cy, 1.2, 6 + a() * 14)
    }
  }
  const t = new CanvasTexture(cv)
  t.wrapS = t.wrapT = RepeatWrapping
  return t
}

const FRAG = /* glsl */ `
  uniform sampler2D uGotas;
  uniform vec2 uTam;
  uniform vec2 uPiv0;
  uniform vec2 uPiv1;
  uniform float uR;
  uniform float uTau;
  uniform float uIda;
  uniform float uCiclo;
  uniform float uEnche;
  uniform float uForca;
  uniform float uLuz;
  uniform vec2 uRepete;
  varying vec2 vUv;
  float desde(vec2 p, vec2 piv) {
    vec2 d = p - piv;
    if (length(d) > uR || d.y < -0.01) return 1e3;
    float x = clamp((atan(d.y, d.x) - ${LIMPADOR.de.toFixed(3)}) / ${(LIMPADOR.ate - LIMPADOR.de).toFixed(3)}, 0.0, 1.0);
    float t1 = uIda / 6.2832 * acos(1.0 - 2.0 * x), t2 = uIda - t1;
    if (uTau < t1) return uTau + uCiclo - t2;
    if (uTau < t2) return uTau - t1;
    return uTau - t2;
  }
  void main() {
    vec2 p = vUv * uTam;
    float s = min(desde(p, uPiv0), desde(p, uPiv1));
    vec4 g = texture2D(uGotas, vUv * uRepete);
    float a = g.a * clamp(s / uEnche, 0.0, 1.0) * uForca;
    if (a < 0.01) discard;
    gl_FragColor = vec4(g.rgb * uLuz, a);
  }
`
const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`

/**
 * O vidro molhado de uma cabine (`cabine.userData.parabrisa`). Vai no grupo da cabine: rola e
 * mergulha com o carro e só aparece quando ela aparece.
 */
export class ParaBrisaMolhado {
  readonly grupo = new Group()
  private readonly mat: ShaderMaterial
  private readonly palhetas: Group[] = []
  private tau = 0
  private ida: number = LIMPADOR.ida[0]
  private ciclo: number = LIMPADOR.ida[0] + LIMPADOR.pausa[0]
  private readonly neve: boolean

  constructor(v: Vidro, neve: boolean, escuro = false) {
    this.neve = neve
    const W = v.largura, dx = v.base.x - v.topo.x, dy = v.topo.y - v.base.y, H = Math.hypot(dx, dy)
    // pivôs das palhetas embaixo (em metros no plano do vidro, da beira esquerda), e o comprimento
    const piv0 = new Vector2(W * 0.1, 0), piv1 = new Vector2(W * 0.55, 0), R = Math.min(W * 0.48, H * 0.95)
    const tex = texGotas(neve)
    this.mat = new ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
      uniforms: {
        uGotas: { value: tex }, uTam: { value: new Vector2(W, H) }, uPiv0: { value: piv0 }, uPiv1: { value: piv1 }, uR: { value: R },
        uTau: { value: 0 }, uIda: { value: this.ida }, uCiclo: { value: this.ciclo }, uEnche: { value: neve ? LIMPADOR.encheNeve : LIMPADOR.enche },
        uForca: { value: 0 }, uLuz: { value: escuro ? 0.45 : 1 }, uRepete: { value: new Vector2(W / 0.6, H / 0.6) },
      },
    })
    // o vidro: um plano no espaço dele (x na largura, y subindo o vidro, normal +z), virado para o
    // motorista (-x da cabine) e deitado para trás como o para-brisa
    const deitado = new Group(), plano = new Group()
    deitado.position.set((v.base.x + v.topo.x) / 2 - 0.012, (v.base.y + v.topo.y) / 2, 0)
    deitado.rotation.z = Math.atan2(dx, dy)
    plano.rotation.y = -Math.PI / 2
    const vidro = new Mesh(new PlaneGeometry(W, H), this.mat)
    vidro.renderOrder = 2
    plano.add(vidro)
    // as palhetas: braço preto do pivô até a ponta, rente ao vidro e por cima das gotas que empurra
    const braco = new BoxGeometry(R, 0.018, 0.012).translate(R / 2, 0, 0)
    const preto = new MeshLambertMaterial({ color: 0x111111 })
    for (const pv of [piv0, piv1]) {
      const g = new Group(); g.position.set(pv.x - W / 2, pv.y - H / 2 + 0.01, 0.004)
      g.add(new Mesh(braco, preto))
      plano.add(g); this.palhetas.push(g)
    }
    deitado.add(plano)
    this.grupo.add(deitado)
    this.grupo.visible = false
  }

  /**
   * Um quadro: `forca` (0..1) quanta chuva cai; `coberto` no túnel não chove (as gotas ficam,
   * o limpador para no próximo descanso). Na garoa o limpador dá uma passada e espera; na
   * pancada, vai e volta sem parar. `cai` (0..1): no "Vai chover" seco, nada no vidro.
   */
  atualizar(dt: number, forca: number, coberto = false, cai = 1) {
    if (cai < 0.05) coberto = true
    const L = LIMPADOR, f = coberto ? 0 : Math.min(1, Math.max(0, forca))
    this.tau += dt
    if (this.tau >= this.ciclo) {
      // o próximo ciclo segue a chuva de agora (na neve, sempre o ritmo do meio)
      const k = this.neve ? 0.5 : f
      this.tau = coberto ? this.ciclo : 0
      this.ida = L.ida[0] + (L.ida[1] - L.ida[0]) * k
      this.ciclo = this.ida + L.pausa[0] + (L.pausa[1] - L.pausa[0]) * k
    }
    const u = this.mat.uniforms
    u.uTau.value = this.tau; u.uIda.value = this.ida; u.uCiclo.value = this.ciclo
    u.uForca.value += ((this.neve ? 0.9 : 0.35 + 0.65 * f) * Math.min(1, cai) - u.uForca.value) * Math.min(1, dt * 0.5)
    const ang = anguloDoLimpador(this.tau, this.ida)
    for (const g of this.palhetas) g.rotation.z = ang
  }

  destruir() {
    (this.mat.uniforms.uGotas.value as CanvasTexture).dispose()
    this.mat.dispose()
  }
}
