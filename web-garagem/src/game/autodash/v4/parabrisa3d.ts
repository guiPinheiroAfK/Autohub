// AutoDash V4 — o para-brisa na chuva e na neve, visto de dentro (câmera 3). As cabines são de
// 18/12 e as estações de 08/12; o dono pediu (19/12) que as estações ornassem com o que veio
// depois: na chuva as gotas vão juntando no vidro e o limpador passa e limpa; na neve, flocos.
//
// Duas malhas: o vidro (as gotas são todas do shader, que sabe onde o limpador acabou de passar:
// estudo 22, frente 6) e as duas palhetas juntas. Nada disso existe no seco nem nas câmeras de fora.
import {
  BoxGeometry, type BufferGeometry, type Camera, Color, Float32BufferAttribute, FramebufferTexture, Group, Mesh, PlaneGeometry, ShaderMaterial, UnsignedByteType, Vector2,
  Vector3, type WebGLRenderer,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { SAIDA_CRUA } from "./graficos"

export interface Vidro { base: Vector3; topo: Vector3; largura: number }

export const LIMPADOR = {
  /** Ida e volta da palheta (s) e a pausa parada embaixo (s): na garoa devagar, na pancada sem pausa. */
  ida: [1.1, 0.85] as const, pausa: [1.6, 0.15] as const,
  /** Do ângulo de descanso (deitada para a direita) ao de cima (rad). */
  de: 0.12, ate: 2.75,
  /** Segundos de chuva forte para o vidro ficar cheio de novo depois de limpo. */
  enche: 1.4,
  /**
   * s com o vidro cheio antes da primeira passada: a corrida na chuva começa com o vidro molhado
   * (coordenador, 26/12: logo depois da largada não se via gota nenhuma; o limpador passava no
   * primeiro quadro e a força subia de zero em ~2 s).
   */
  espera: 1.5,
  /** A neve junta mais devagar. */
  encheNeve: 3.2,
}

/**
 * Onde a palheta está (rad) no instante `tau` do ciclo de ida e volta de `ida` s: sai do descanso,
 * sobe até `ate` e volta, com velocidade de cosseno (para nas pontas, como o motor do limpador).
 */
export function anguloDoLimpador(tau: number, ida: number): number {
  const L = LIMPADOR
  if (tau >= ida || tau <= 0) return L.de
  return L.de + (L.ate - L.de) * (1 - Math.cos(2 * Math.PI * tau / ida)) / 2
}

/**
 * Há quanto tempo (s) a palheta passou pelo ângulo `ang` (rad), no instante `tau` de um ciclo de
 * `ciclo` s (ida e volta de `ida` s mais a pausa). A conta que o shader faz por pixel. Antes da
 * passada deste ciclo, conta desde a volta do ciclo de antes (`idaAntes`, `cicloAntes`; o primeiro
 * ciclo tem um "antes" sem fim: o vidro começa cheio).
 */
export function desdeQuePassou(ang: number, tau: number, ida: number, ciclo: number, idaAntes = ida, cicloAntes = ciclo): number {
  const L = LIMPADOR, x = Math.min(1, Math.max(0, (ang - L.de) / (L.ate - L.de)))
  const a = Math.acos(1 - 2 * x) / (2 * Math.PI), t1 = ida * a, t2 = ida - t1
  if (tau < t1) return tau + cicloAntes - (idaAntes - idaAntes * a)
  if (tau < t2) return tau - t1
  return tau - t2
}

/**
 * As gotas no vidro (estudo 22, frente 6; dono, 26/12: "mais real, chuva de vdd, não aquele png, e
 * com limpador de vdd"). Tudo no shader, sem textura parada. Medidas em m no plano do vidro:
 * - `paradas`: as gotículas que caem e ficam (célula de `cel` m, raio de `raio` da célula);
 * - `escorre`: as gotas grandes que correm, numa grade de `cel` m que anda com a água: paradas, a
 *   gota desce devagar (`desce` m/s, aos trancos); rápido, o vento a empurra para cima (`sobe` m/s
 *   de `de` a `ate` m/s do carro) e a curva para o lado (`lado` m/s por m/s²); atrás dela fica o
 *   rastro com gotículas;
 * - uma gota só existe se caiu depois da última passada da palheta (`desde()`): a palheta limpa e a
 *   chuva volta a encher sozinha; cada gotícula vive LIMPADOR.enche × `enche` s (na neve, encheNeve)
 *   e cai de novo, e a gota que escorre, `vida` s;
 * - `veu`: s do filme de água que a borracha deixa e evapora; `empurra`: a faixa de água na frente
 *   da palheta (rad⁻¹: quanto mais, mais fina);
 * - `refrata`: px (fração da altura da tela) que a lente da gota desloca o que está atrás (cópia do
 *   quadro; no Gráficos Leve, um fundo falso: céu embaixo e chão em cima, a lente invertida).
 * Na neve as paradas são flocos que derretem em `derrete` da vida e viram gota.
 */
export const GOTAS = {
  paradas: { cel: 0.026, raio: [0.15, 0.4] as const, densidade: 0.7 },
  escorre: { cel: [0.07, 0.16] as const, densidade: 0.5, vida: 4.5, desce: 0.035, sobe: 0.45, de: 8, ate: 30, lado: 0.004 },
  enche: 1.85, veu: 0.35, empurra: 40, refrata: 0.035, derrete: 0.6,
  /** As cores do fundo falso (céu, chão), de dia e de noite. */
  falso: { dia: [0xa9b4bf, 0x3b3f45] as const, noite: [0x1d2230, 0x0a0b0e] as const },
}

const FRAG = /* glsl */ `
  uniform vec2 uTam;
  uniform vec2 uPiv0;
  uniform vec2 uPiv1;
  uniform float uR;
  uniform float uTau;
  uniform float uIda;
  uniform float uCiclo;
  uniform float uIdaAntes;
  uniform float uCicloAntes;
  uniform float uForca;
  uniform float uLuz;
  uniform float uT;
  uniform float uVida1;
  uniform float uFluxo;
  uniform float uDeriva;
  uniform float uVelY;
  uniform float uAng;
  uniform float uGira;
  uniform float uNeve;
  uniform float uUsaQuadro;
  uniform sampler2D uQuadro;
  uniform vec2 uOrigem;
  uniform vec2 uTamQuadro;
  uniform float uQuadroLinear;
  uniform float uRefrPx;
  uniform vec3 uCeu;
  uniform vec3 uChao;
  varying vec2 vUv;
  float desde(vec2 p, vec2 piv) {
    vec2 d = p - piv;
    if (length(d) > uR || d.y < -0.01) return 1e3;
    float x = clamp((atan(d.y, d.x) - ${LIMPADOR.de.toFixed(3)}) / ${(LIMPADOR.ate - LIMPADOR.de).toFixed(3)}, 0.0, 1.0);
    float a = acos(1.0 - 2.0 * x) / 6.2832, t1 = uIda * a, t2 = uIda - t1;
    if (uTau < t1) return uTau + uCicloAntes - uIdaAntes * (1.0 - a);
    if (uTau < t2) return uTau - t1;
    return uTau - t2;
  }
  // a sorte de cada célula (repete a cada 256 células: a água que anda dá a volta sem pular)
  vec4 sorte(vec2 c) {
    c = mod(c, 256.0);
    return fract(sin(vec4(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)), dot(c, vec2(419.2, 371.9)), dot(c, vec2(57.3, 97.1)))) * 43758.5453);
  }
  // a faixa de água empurrada na frente da palheta (o lado para onde ela vai)
  float naFrente(vec2 p, vec2 piv) {
    vec2 d = p - piv;
    if (length(d) > uR || d.y < -0.01) return 0.0;
    float a = (atan(d.y, d.x) - uAng) * uGira;
    return a > 0.0 ? exp(-a * ${GOTAS.empurra.toFixed(1)}) : 0.0;
  }
  void main() {
    vec2 p = vUv * uTam;
    float s = min(desde(p, uPiv0), desde(p, uPiv1));
    vec2 n = vec2(0.0);   // a lente: para onde a gota entorta o que está atrás
    float cob = 0.0;      // quanto do pixel é água
    float neve = 0.0;     // quanto é floco (ainda não derreteu)

    // 1. as gotículas que caem e ficam (na neve, flocos que derretem)
    vec2 g1 = p / ${GOTAS.paradas.cel.toFixed(3)};
    vec2 id1 = floor(g1), f1 = fract(g1) - 0.5;
    vec4 h1 = sorte(id1);
    float vida1 = uVida1;
    float idade1 = fract(uT / vida1 + h1.z) * vida1;
    float vivo1 = step(idade1, s) * step(h1.w, uForca * ${GOTAS.paradas.densidade.toFixed(2)});
    float r1 = mix(${GOTAS.paradas.raio[0].toFixed(2)}, ${GOTAS.paradas.raio[1].toFixed(2)}, h1.x * h1.y);
    vec2 d1 = f1 - (h1.xy - 0.5) * 0.5;
    float q1 = length(d1) / r1;
    if (uNeve > 0.5) q1 /= 0.8 + 0.2 * sin(atan(d1.y, d1.x) * 6.0 + h1.z * 6.28); // o floco é estrelado
    float m1 = vivo1 * (1.0 - smoothstep(0.75, 1.0, q1)) * smoothstep(0.0, 0.15, idade1);
    n += d1 / r1 * m1;
    cob = max(cob, m1);
    neve = uNeve * m1 * (1.0 - smoothstep(${GOTAS.derrete.toFixed(2)}, 1.0, idade1 / vida1));

    // 2. as gotas que escorrem, com o rastro (na neve, poucas: a água do floco derretido)
    vec2 cel = vec2(${GOTAS.escorre.cel[0].toFixed(3)}, ${GOTAS.escorre.cel[1].toFixed(3)});
    vec2 g2 = vec2(p.x + uDeriva, p.y - uFluxo) / cel;
    vec2 id2 = floor(g2), f2 = fract(g2) - 0.5;
    vec4 h2 = sorte(id2 + 17.0);
    float vida2 = ${GOTAS.escorre.vida.toFixed(2)};
    float idade2 = fract(uT / vida2 + h2.z) * vida2;
    float vivo2 = step(idade2, s) * step(h2.w, uForca * ${GOTAS.escorre.densidade.toFixed(2)} * (1.0 - 0.7 * uNeve));
    vivo2 *= smoothstep(0.0, 0.2, idade2) * (1.0 - smoothstep(vida2 * 0.85, vida2, idade2));
    float zig = 0.1 * sin(f2.y * 4.0 + h2.z * 6.28);
    vec2 cab = vec2((h2.x - 0.5) * 0.5, -0.25 + 0.5 * h2.y);
    vec2 d2 = (f2 - cab - vec2(zig, 0.0)) * cel;          // em m
    float r2 = 0.005 + 0.004 * h2.w;
    float q2 = length(d2 * vec2(1.0, 0.8)) / r2;
    float m2 = vivo2 * (1.0 - smoothstep(0.8, 1.0, q2));
    n += d2 / r2 * m2;
    cob = max(cob, m2);
    // o rastro: atrás da gota (contra o sentido em que ela anda), fino, só onde ela já passou depois da palheta
    float sentido = uVelY >= 0.0 ? 1.0 : -1.0;
    float atras = (cab.y - f2.y) * sentido * cel.y;       // m atrás da cabeça
    float compR = cel.y * 0.4 * clamp(abs(uVelY) * 3.0 + 0.3, 0.0, 1.0);
    float tR = vivo2 * step(0.0, atras) * (1.0 - smoothstep(0.0, compR, atras)) * step(atras / max(abs(uVelY), 0.02), s);
    float lado = abs(d2.x);
    float fio = tR * (1.0 - smoothstep(0.0, r2 * 0.35, lado)) * 0.5;
    // as gotículas que o rastro deixa
    float gg = fract(atras / 0.011 + h2.x * 3.0) - 0.5;
    float gota = tR * (1.0 - smoothstep(0.18, 0.42, length(vec2(lado / (r2 * 0.6), gg * 2.0)))) * step(0.004, atras);
    cob = max(cob, max(fio, gota * 0.9));
    n += vec2(d2.x / r2, gg) * gota * 0.6;

    // 3. a palheta: o filme que ela deixa e a água que ela empurra
    float veu = 1.0 - smoothstep(0.0, ${GOTAS.veu.toFixed(2)}, s);
    float frente = max(naFrente(p, uPiv0), naFrente(p, uPiv1)) * step(0.001, abs(uGira)) * uForca;
    cob = max(cob, max(veu * 0.25, frente * 0.8));
    n += vec2(0.0, frente * 0.5) + veu * 0.1 * vec2(sin(p.x * 90.0), cos(p.y * 70.0));

    if (cob < 0.01) discard;
    // o que se vê através da água: a cópia do quadro deslocada pela lente (imagem invertida) ou o fundo falso
    vec3 fundo;
    if (uUsaQuadro > 0.5) {
      vec2 sc = (gl_FragCoord.xy - uOrigem - n * uRefrPx) / uTamQuadro;
      fundo = texture2D(uQuadro, clamp(sc, vec2(0.001), vec2(0.999))).rgb;
      // a textura do acabamento é linear: volta para o sRGB cru em que este shader pensa
      if (uQuadroLinear > 0.5) fundo = sRGBTransferOETF(vec4(fundo, 1.0)).rgb;
    } else {
      fundo = mix(uChao, uCeu, clamp(0.5 - n.y * 0.6, 0.0, 1.0));
    }
    float borda = smoothstep(0.45, 1.0, length(n));
    float brilho = pow(max(0.0, dot(normalize(n + vec2(1e-4)), vec2(-0.45, 0.89))), 6.0) * borda;
    vec3 cor = fundo * (1.0 - 0.5 * borda) + vec3(0.35 * brilho) * uLuz;
    cor = mix(cor, vec3(0.93, 0.95, 0.98) * uLuz, neve);
    gl_FragColor = vec4(cor, clamp(cob, 0.0, 1.0) * (uUsaQuadro > 0.5 ? 0.97 : 0.8));
    ${SAIDA_CRUA}
  }
`
const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`

/**
 * As duas palhetas numa malha (uma chamada; eram duas): braço, mola e borracha de cada uma, giradas
 * no vertex shader pelo mesmo ângulo, cada uma no pivô dela (`aQual` 0 ou 1).
 */
const VERT_PALHETA = /* glsl */ `
  attribute float aQual;
  uniform float uAng;
  uniform vec2 uPiv0;
  uniform vec2 uPiv1;
  varying float vLuz;
  void main() {
    float c = cos(uAng), s = sin(uAng);
    vec2 piv = mix(uPiv0, uPiv1, aQual);
    vec3 q = vec3(c * position.x - s * position.y + piv.x, s * position.x + c * position.y + piv.y, position.z);
    vLuz = 0.35 + 0.65 * max(0.0, normal.z);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.0);
  }
`
const FRAG_PALHETA = /* glsl */ `
  uniform float uLuz;
  varying float vLuz;
  void main() { gl_FragColor = vec4(vec3(0.07, 0.075, 0.08) * vLuz * uLuz + vec3(0.015), 1.0); ${SAIDA_CRUA} }
`

/** Uma palheta deitada em +x a partir do pivô: a mola no pivô, o braço até a ponta e a borracha. */
function pecasDaPalheta(R: number, qual: number): BufferGeometry[] {
  const pecas = [
    new BoxGeometry(0.04, 0.04, 0.026).translate(0, 0, 0.013), // a mola no pivô
    new BoxGeometry(R * 0.97, 0.011, 0.009).translate(R * 0.485, 0, 0.016), // o braço
    new BoxGeometry(R * 0.68, 0.02, 0.012).translate(R * 0.64, -0.004, 0.006), // a borracha
    new BoxGeometry(R * 0.68, 0.006, 0.02).translate(R * 0.64, 0.006, 0.012), // a lâmina de cima da borracha
  ]
  for (const g of pecas) g.setAttribute("aQual", new Float32BufferAttribute(new Float32Array(g.getAttribute("position").count).fill(qual), 1))
  return pecas
}

/**
 * O vidro molhado de uma cabine (`cabine.userData.parabrisa`). Vai no grupo da cabine: rola e
 * mergulha com o carro e só aparece quando ela aparece. `refrata`: as gotas mostram a cópia do
 * quadro deslocada (gráfico normal); sem, um fundo falso (Leve).
 */
export class ParaBrisaMolhado {
  readonly grupo = new Group()
  private readonly mat: ShaderMaterial
  private readonly matPalhetas: ShaderMaterial
  private readonly palhetas: Mesh
  /** Começa antes do ciclo (negativo): a palheta descansa `LIMPADOR.espera` s com o vidro cheio. */
  private tau = -LIMPADOR.espera
  private ida: number = LIMPADOR.ida[0]
  private ciclo: number = LIMPADOR.ida[0] + LIMPADOR.pausa[0]
  /** O primeiro quadro põe a força da chuva direto (sem subir de zero). */
  private primeiro = true
  private readonly neve: boolean
  /** A água que anda no vidro (m, com a volta a cada 256 células) e o ângulo da palheta no quadro antes. */
  private fluxo = 0
  private deriva = 0
  private angAntes: number = LIMPADOR.de
  private t = 0
  private refrata: boolean
  private quadro: FramebufferTexture | null = null
  private readonly cantos = [new Vector3(), new Vector3(), new Vector3(), new Vector3()]
  private readonly tela = new Vector2()
  private readonly vidro: Mesh

  constructor(v: Vidro, neve: boolean, escuro = false, refrata = false) {
    this.neve = neve
    this.refrata = refrata
    const W = v.largura, dx = v.base.x - v.topo.x, dy = v.topo.y - v.base.y, H = Math.hypot(dx, dy)
    // pivôs das palhetas embaixo (em metros no plano do vidro, da beira esquerda), e o comprimento
    const piv0 = new Vector2(W * 0.1, 0), piv1 = new Vector2(W * 0.55, 0), R = Math.min(W * 0.48, H * 0.95)
    const [ceu, chao] = escuro ? GOTAS.falso.noite : GOTAS.falso.dia
    this.mat = new ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
      uniforms: {
        uTam: { value: new Vector2(W, H) }, uPiv0: { value: piv0 }, uPiv1: { value: piv1 }, uR: { value: R },
        uTau: { value: this.tau }, uIda: { value: this.ida }, uCiclo: { value: this.ciclo }, uIdaAntes: { value: this.ida }, uCicloAntes: { value: 1e4 },
        uForca: { value: 0 }, uLuz: { value: escuro ? 0.45 : 1 }, uT: { value: 0 }, uVida1: { value: (neve ? LIMPADOR.encheNeve : LIMPADOR.enche) * GOTAS.enche }, uFluxo: { value: 0 }, uDeriva: { value: 0 }, uVelY: { value: -GOTAS.escorre.desce },
        uAng: { value: LIMPADOR.de }, uGira: { value: 0 }, uNeve: { value: neve ? 1 : 0 },
        uUsaQuadro: { value: 0 }, uQuadro: { value: null }, uOrigem: { value: new Vector2() }, uTamQuadro: { value: new Vector2(1, 1) }, uQuadroLinear: { value: 0 }, uRefrPx: { value: 20 },
        uCeu: { value: new Color(ceu) }, uChao: { value: new Color(chao) },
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
    // a cópia do quadro sai na hora de desenhar o vidro: o mundo e a chuva de fora já estão na tela
    vidro.onBeforeRender = (r, _s, cam) => this.copiar(r, cam)
    plano.add(vidro)
    this.vidro = vidro
    // as palhetas: rente ao vidro e por cima das gotas que empurram
    this.matPalhetas = new ShaderMaterial({
      vertexShader: VERT_PALHETA, fragmentShader: FRAG_PALHETA,
      uniforms: {
        uAng: { value: LIMPADOR.de }, uLuz: { value: escuro ? 0.6 : 1 },
        uPiv0: { value: new Vector2(piv0.x - W / 2, piv0.y - H / 2 + 0.01) }, uPiv1: { value: new Vector2(piv1.x - W / 2, piv1.y - H / 2 + 0.01) },
      },
    })
    const geo = mergeGeometries([...pecasDaPalheta(R, 0), ...pecasDaPalheta(R * 0.94, 1)], false)!
    this.palhetas = new Mesh(geo, this.matPalhetas)
    this.palhetas.position.z = 0.004
    this.palhetas.frustumCulled = false
    plano.add(this.palhetas)
    deitado.add(plano)
    this.grupo.add(deitado)
    this.grupo.visible = false
  }

  /**
   * A cópia do que já foi desenhado, só no retângulo do vidro na tela (o vidro de dentro quase não
   * mexe na tela: a textura só muda de tamanho se o vidro passar dela). Falhou, segue com o fundo falso.
   */
  private copiar(r: WebGLRenderer, cam: Camera) {
    const u = this.mat.uniforms
    // no Médio e no Alto a cena vai para a textura do acabamento (acabamento.ts). Com MSAA o WebGL2
    // não copia do framebuffer multiamostrado: o vidro lê a textura já resolvida do quadro anterior
    // (a cena de agora vai para o renderbuffer, não para ela; um quadro de atraso não se vê). Com o
    // "multisampled render to texture" do celular a textura é a do desenho: fundo falso. Sem MSAA, a
    // cópia sai no tipo dela (HalfFloat). Outro alvo qualquer (o retrovisor): fundo falso
    const alvo = r.getRenderTarget(), doAcabamento = alvo?.texture?.name === "Acabamento.cena"
    if (!this.refrata || (alvo !== null && !doAcabamento) || (u.uForca.value as number) < 0.02) { u.uUsaQuadro.value = 0; return }
    u.uQuadroLinear.value = alvo ? 1 : 0
    if (alvo && alvo.samples > 0) {
      if (r.extensions.has("WEBGL_multisampled_render_to_texture")) { u.uUsaQuadro.value = 0; return }
      u.uQuadro.value = alvo.texture
      ;(u.uOrigem.value as Vector2).set(0, 0)
      ;(u.uTamQuadro.value as Vector2).set(alvo.width, alvo.height)
      u.uRefrPx.value = alvo.height * GOTAS.refrata
      u.uUsaQuadro.value = 1
      return
    }
    const tipo = alvo ? alvo.texture.type : UnsignedByteType
    try {
      const buf = r.getDrawingBufferSize(this.tela), W = buf.x, H = buf.y
      const g = this.vidro.geometry as PlaneGeometry, a = g.parameters.width / 2, b = g.parameters.height / 2
      let x0 = W, y0 = H, x1 = 0, y1 = 0, atras = false
      for (let k = 0; k < 4; k++) {
        const c = this.cantos[k].set(k & 1 ? a : -a, k & 2 ? b : -b, 0).applyMatrix4(this.vidro.matrixWorld).project(cam)
        if (c.z > 1) atras = true
        const px = (c.x * 0.5 + 0.5) * W, py = (c.y * 0.5 + 0.5) * H
        x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py)
      }
      if (atras) { x0 = 0; y0 = 0; x1 = W; y1 = H }
      const folga = 16
      x0 = Math.max(0, Math.floor(x0 - folga)); y0 = Math.max(0, Math.floor(y0 - folga))
      x1 = Math.min(W, Math.ceil(x1 + folga)); y1 = Math.min(H, Math.ceil(y1 + folga))
      if (x1 - x0 < 8 || y1 - y0 < 8) { u.uUsaQuadro.value = 0; return }
      // a textura em degraus de 64 px: muda pouco, e nunca maior que a tela
      const tw = Math.min(W, Math.ceil((x1 - x0) / 64) * 64), th = Math.min(H, Math.ceil((y1 - y0) / 64) * 64)
      const q = this.quadro
      if (!q || q.type !== tipo || q.image.width < tw || q.image.height < th || q.image.width > tw * 1.6 || q.image.height > th * 1.6) {
        q?.dispose()
        this.quadro = new FramebufferTexture(tw, th)
        this.quadro.type = tipo
      }
      const t = this.quadro!, ox = Math.min(x0, W - t.image.width), oy = Math.min(y0, H - t.image.height)
      ;(u.uOrigem.value as Vector2).set(ox, oy)
      r.copyFramebufferToTexture(t, (u.uOrigem.value as Vector2))
      u.uQuadro.value = t
      ;(u.uTamQuadro.value as Vector2).set(t.image.width, t.image.height)
      u.uRefrPx.value = H * GOTAS.refrata
      u.uUsaQuadro.value = 1
    } catch { this.refrata = false; u.uUsaQuadro.value = 0 }
  }

  /**
   * Um quadro: `forca` (0..1) quanta chuva cai; `coberto` no túnel não chove (as gotas ficam,
   * o limpador para no próximo descanso). Na garoa o limpador dá uma passada e espera; na
   * pancada, vai e volta sem parar. `cai` (0..1): no "Vai chover" seco, nada no vidro. `vel` (m/s)
   * e `lateral` (m/s²) do carro: rápido, a água sobe e abre para o lado da curva.
   */
  atualizar(dt: number, forca: number, coberto = false, cai = 1, vel = 0, lateral = 0) {
    if (cai < 0.05) coberto = true
    const L = LIMPADOR, E = GOTAS.escorre, f = coberto ? 0 : Math.min(1, Math.max(0, forca))
    this.tau += dt
    this.t += dt
    const u = this.mat.uniforms
    if (this.tau >= this.ciclo) {
      // o próximo ciclo segue a chuva de agora (na neve, sempre o ritmo do meio); o de agora vira o "antes"
      const k = this.neve ? 0.5 : f
      u.uIdaAntes.value = this.ida; u.uCicloAntes.value = this.ciclo
      this.tau = coberto ? this.ciclo : 0
      this.ida = L.ida[0] + (L.ida[1] - L.ida[0]) * k
      this.ciclo = this.ida + L.pausa[0] + (L.pausa[1] - L.pausa[0]) * k
    }
    // a água no vidro: parado desce aos trancos; rápido o vento a leva para cima e a curva, para o lado
    const rapido = Math.min(1, Math.max(0, (vel - E.de) / (E.ate - E.de))), suave = rapido * rapido * (3 - 2 * rapido)
    const tranco = 0.5 + 0.5 * Math.sin(this.t * 1.7) ** 2
    const velY = (-E.desce * tranco * (1 - suave) + E.sobe * suave) * (this.neve ? 0.4 : 1)
    const volta = (x: number, m: number) => ((x % m) + m) % m
    this.fluxo = volta(this.fluxo + velY * dt, E.cel[1] * 256)
    this.deriva = volta(this.deriva + Math.max(-0.12, Math.min(0.12, lateral * E.lado)) * suave * dt, E.cel[0] * 256)
    u.uTau.value = this.tau; u.uIda.value = this.ida; u.uCiclo.value = this.ciclo
    u.uT.value = this.t; u.uFluxo.value = this.fluxo; u.uDeriva.value = this.deriva; u.uVelY.value = velY
    const alvo = (this.neve ? 0.9 : 0.35 + 0.65 * f) * Math.min(1, cai)
    u.uForca.value = this.primeiro ? alvo : (u.uForca.value as number) + (alvo - (u.uForca.value as number)) * Math.min(1, dt * 0.5)
    this.primeiro = false
    const ang = anguloDoLimpador(this.tau, this.ida)
    u.uAng.value = ang
    u.uGira.value = ang > this.angAntes + 1e-5 ? 1 : ang < this.angAntes - 1e-5 ? -1 : 0
    this.angAntes = ang
    this.matPalhetas.uniforms.uAng.value = ang
  }

  /** As chamadas de desenho que o para-brisa custa de dentro (o vidro e as palhetas). */
  get chamadas() { return 2 }

  destruir() {
    this.quadro?.dispose()
    this.mat.dispose()
    this.matPalhetas.dispose()
    this.vidro.geometry.dispose()
    this.palhetas.geometry.dispose()
  }
}
