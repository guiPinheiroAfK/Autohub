// AutoDash V4 — o asfalto molhado que espelha (dono, 28/12, do vídeo dos 12 termos: "reflexo
// planar, o asfalto vira espelho"). Antes a película de água refletia o céu e o cubo capturado na
// largada (molhado3d.ts): o neon e os prédios parados, mas nunca os carros, os postes passando ou as
// árvores do lado. Agora, no Alto e com o chão molhado, a cena é desenhada de novo vista de baixo do
// plano da pista (a câmera espelhada, como o Reflector do Three), numa textura de meia tela, e o
// asfalto lê dela no lugar do céu: o que está em cima da pista aparece de cabeça para baixo na água.
//
// O plano é horizontal, na altura da pista embaixo do carro: na subida e na descida o reflexo de
// longe escorrega um pouco, o que a água mexida e o borrão vertical (o asfalto é áspero: o reflexo
// vira riscos de cima para baixo) escondem. O que fica abaixo do plano não entra (o plano de corte
// oblíquo da câmera espelhada), e o próprio asfalto sai do desenho do espelho.
//
// Custo: mais um desenho da cena por quadro, em meia resolução, sem sombra nova; só no Alto e só
// com a pista molhada de verdade (`ESPELHO.liga`). Ninguém mais paga.
import {
  HalfFloatType, type InstancedMesh, Sphere, Matrix4, type Points, Vector2, type Mesh, type Object3D, PerspectiveCamera, Plane, Quaternion, type Scene, UnsignedByteType, Vector3, Vector4, type WebGLRenderer, WebGLRenderTarget,
} from "three"

/**
 * Como o asfalto molhado espelha (Gráficos → Reflexo da chuva, só no Alto). Dono, 30/12: "saudades da
 * chuva no asfalto, era muito bonito, acho bom termos isso como configuração". O Bonito é o de antes
 * de 29/12 (forte, nítido, meia tela): com a placa folgada (FXAA e sem oclusão) ele cabe; o Leve é o
 * de 29/12, mais fraco e borrado; Desligado: o asfalto molhado reflete só o céu.
 */
export type EstiloReflexo = "bonito" | "leve" | "desligado"
export const ESTILOS_REFLEXO: Record<Exclude<EstiloReflexo, "desligado">, { escala: number; forca: number; foraDaPoca: number; borrao: number }> = {
  bonito: { escala: 0.5, forca: 0.9, foraDaPoca: 0.55, borrao: 0.035 },
  leve: { escala: 0.4, forca: 0.65, foraDaPoca: 0.35, borrao: 0.05 },
}

export const ESPELHO = {
  /**
   * Fração da tela do desenho espelhado (em cada lado). Dono, 29/12: o reflexo forte e nítido
   * ainda passava a sensação de imagem pobre; mais fraco e mais borrado (a água áspera), ele é
   * água em cima do asfalto e não um espelho de resolução baixa, e custa menos à placa.
   */
  /** A partir de quanto molhado (0..1) o espelho é desenhado. */
  liga: 0.05,
  /** m que o plano fica abaixo da pista (o asfalto não se espelha nele mesmo). */
  abaixo: 0.02,
  /** O borrão vertical do asfalto áspero: quantos toques e até onde (uv da tela). */
  toques: 5,
  /** Quanto as ondinhas das gotas entortam o espelho (m). */
  entorta: 0.25,
  /**
   * O miúdo que não entra no espelho (dono, 29/12: na chuva "parece que tá em 480p"): o espelho
   * desenhava a cena inteira de novo (+1,4 milhão de triângulos e ~100 chamadas na Internacional), o
   * quadro passava do limite e a escala automática baixava a resolução da tela toda. Tufos, arbustos,
   * torcida, pedras, postes, folhas e a chuva são instâncias pequenas (raio da peça abaixo de `raio`
   * m, mais de `copias` cópias) que no reflexo borrado do asfalto ninguém distingue; árvores, muros,
   * carros e o céu ficam.
   */
  miudo: { raio: 2.5, copias: 24 },
  /**
   * As peças soltas pequenas (raio abaixo de `raio` m: boxes, placas, postes, os planos dos letreiros)
   * só entram no espelho até `ate` m da câmera; os carros até `carros` m (29/12: no reflexo fraco e
   * borrado de longe ninguém distingue, e eram ~50 das ~90 chamadas do espelho).
   */
  soltas: { raio: 15, ate: 60, carros: 80 },
  /**
   * O espelho é redesenhado no máximo uma vez a cada `ms` (30/12, dono: "o reflexo puro cair para 30
   * a 60 fps, sempre assim": 40 por segundo, em qualquer fps; antes era um quadro sim, um não, 72 por
   * segundo a 144 fps). Nos outros quadros o asfalto lê a imagem anterior com a câmera dela
   * (`uEspelhoMat`), então o reflexo segue no lugar certo; só o que anda atrasa, e some no borrão.
   */
  ms: 25,
  /**
   * A câmera que andou mais que isto (m) ou girou mais que `giro` (rad) desde o último desenho
   * redesenha já (um corte, a troca de câmera). A 300 km/h, em 25 ms o carro anda ~2,1 m.
   */
  salto: 6, giro: 0.12,
}

/** O pedaço de shader do asfalto que lê o espelho (entra depois do céu, antes da mistura). */
export const ESPELHO_FRAG = /* glsl */ `
uniform sampler2D uEspelho;
uniform mat4 uEspelhoMat;
uniform float uEspelhoK;
uniform vec2 uEspelhoP; // o borrão vertical (uv) e quanto espelha fora da poça (ESTILOS_REFLEXO)
`
export const ESPELHO_REFLEXO = /* glsl */ `
#ifdef MOLHADO_ESPELHO
  if (uEspelhoK > 0.001) {
    vec4 pe = uEspelhoMat * vec4(vMundoM + vec3(molhIncl.x, 0.0, molhIncl.y) * ${ESPELHO.entorta.toFixed(2)}, 1.0);
    vec2 ue = pe.xy / pe.w;
    if (pe.w > 0.0 && ue.x > 0.0 && ue.x < 1.0 && ue.y > 0.0 && ue.y < 1.0) {
      vec3 soma = vec3(0.0);
      for (int k = 0; k < ${ESPELHO.toques}; k++) {
        float t = float(k) / float(${ESPELHO.toques - 1}) - 0.5;
        soma += texture2D(uEspelho, clamp(ue + vec2(0.0, t * uEspelhoP.x * (0.35 + 0.65 * (1.0 - molhPoca))), 0.0, 1.0)).rgb; // a poça é mais lisa: espelha mais nítido
      }
      soma /= float(${ESPELHO.toques});
      // nas bordas da tela o espelho some devagar (lá não há o que espelhar)
      float borda = smoothstep(0.0, 0.06, ue.x) * smoothstep(1.0, 0.94, ue.x) * smoothstep(0.0, 0.06, ue.y) * smoothstep(1.0, 0.94, ue.y);
      ceu = mix(ceu, soma, uEspelhoK * borda * mix(uEspelhoP.y, 1.0, molhPoca));
    }
  }
#endif
`

/** O espelho de uma cena: a câmera espelhada, a textura e os uniformes que o asfalto lê. */
export class EspelhoMolhado {
  readonly uniforms = { uEspelho: { value: null as unknown }, uEspelhoMat: { value: new Matrix4() }, uEspelhoK: { value: 0 }, uEspelhoP: { value: new Vector2(ESTILOS_REFLEXO.bonito.borrao, ESTILOS_REFLEXO.bonito.foraDaPoca) } }
  /** O estilo (Gráficos → Reflexo da chuva); muda na hora. */
  estilo: EstiloReflexo = "bonito"
  private readonly alvo: WebGLRenderTarget
  private readonly cam = new PerspectiveCamera()
  private readonly esconder: Object3D[]
  /** As peças soltas pequenas (`ESPELHO.soltas`), com o centro no mundo; montadas no primeiro desenho. */
  private soltas: { o: Object3D; x: number; y: number; z: number; r: number }[] | null = null
  private readonly escondidas: Object3D[] = []
  /** Os carros (rivais, safety car): saem do espelho longe da câmera. */
  carros: () => readonly Object3D[] = () => []
  private readonly plano = new Plane()
  private desenhouEm = -Infinity
  private valido = false
  private readonly ultima = { pos: new Vector3(), rot: new Quaternion() }
  private readonly v = { pos: new Vector3(), olho: new Vector3(), alvo: new Vector3(), n: new Vector3(0, 1, 0), p: new Vector3(), rot: new Matrix4(), q: new Vector4(), corte: new Vector4(), frente: new Vector3(), olhar: new Vector3(), tela: new Vector2() }

  /** `esconder`: o que não entra no desenho espelhado (o asfalto, que é o próprio espelho). */
  constructor(renderer: WebGLRenderer, esconder: Object3D[]) {
    const ext = renderer.extensions, flutua = ext.has("EXT_color_buffer_float") || ext.has("EXT_color_buffer_half_float")
    this.alvo = new WebGLRenderTarget(1, 1, { type: flutua ? HalfFloatType : UnsignedByteType })
    this.alvo.texture.name = "Espelho.molhado"
    this.uniforms.uEspelho.value = this.alvo.texture
    this.esconder = esconder
  }

  /** Sem espelho neste quadro: o asfalto fica no céu de sempre. */
  desligar() { this.uniforms.uEspelhoK.value = 0; this.valido = false }

  /**
   * Desenha o espelho deste quadro no plano `y` (a pista embaixo do carro), com força `k` (0..1: o
   * molhado). Com `k` pequeno não desenha nada e o asfalto fica no céu de sempre. Devolve se desenhou
   * a cena de novo neste quadro (o retrovisor espera o quadro seguinte).
   */
  desenhar(renderer: WebGLRenderer, cena: Scene, camera: PerspectiveCamera, y: number, k: number): boolean {
    const u = this.uniforms
    if (this.estilo === "desligado") { this.desligar(); return false }
    const E = ESTILOS_REFLEXO[this.estilo]
    ;(u.uEspelhoP.value as Vector2).set(E.borrao, E.foraDaPoca)
    u.uEspelhoK.value = k > ESPELHO.liga ? Math.min(1, k) * E.forca : 0
    if (u.uEspelhoK.value === 0) { this.valido = false; return false }
    const V = this.v, c = this.cam, b = renderer.getDrawingBufferSize(V.tela)
    const w = Math.max(1, Math.round(b.x * E.escala)), h = Math.max(1, Math.round(b.y * E.escala))
    if (this.alvo.width !== w || this.alvo.height !== h) { this.alvo.setSize(w, h); this.valido = false }
    // no máximo um desenho a cada `ESPELHO.ms`: nos outros quadros fica a imagem e a câmera do anterior
    const L = this.ultima, pulou = camera.position.distanceTo(L.pos) > ESPELHO.salto || camera.quaternion.angleTo(L.rot) > ESPELHO.giro, agora = performance.now()
    if (this.valido && !pulou && agora - this.desenhouEm < ESPELHO.ms) return false
    this.desenhouEm = agora; L.pos.copy(camera.position); L.rot.copy(camera.quaternion)
    camera.updateMatrixWorld()
    const plano = V.alvo.set(camera.position.x, y - ESPELHO.abaixo, camera.position.z), olho = V.olho.setFromMatrixPosition(camera.matrixWorld)
    if (olho.y < plano.y) { u.uEspelhoK.value = 0; this.valido = false; return false } // a câmera embaixo do plano (no túnel, num corte): nada
    this.valido = true
    // a posição e o olhar espelhados no plano (as contas do Reflector do Three)
    V.pos.subVectors(plano, olho).reflect(V.n).negate().add(plano)
    V.rot.extractRotation(camera.matrixWorld)
    const frente = V.frente.set(0, 0, -1).applyMatrix4(V.rot).add(olho)
    const alvo = V.olhar.subVectors(plano, frente).reflect(V.n).negate().add(plano)
    c.position.copy(V.pos)
    c.up.set(0, 1, 0).applyMatrix4(V.rot).reflect(V.n)
    c.lookAt(alvo)
    c.far = camera.far; c.near = camera.near
    c.updateMatrixWorld()
    c.projectionMatrix.copy(camera.projectionMatrix)
    u.uEspelhoMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse)
    // o plano de corte oblíquo: o que está embaixo da pista não aparece no espelho
    this.plano.setFromNormalAndCoplanarPoint(V.n, plano).applyMatrix4(c.matrixWorldInverse)
    const P = c.projectionMatrix.elements, cp = V.corte.set(this.plano.normal.x, this.plano.normal.y, this.plano.normal.z, this.plano.constant)
    V.q.set((Math.sign(cp.x) + P[8]) / P[0], (Math.sign(cp.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14])
    cp.multiplyScalar(2 / cp.dot(V.q))
    P[2] = cp.x; P[6] = cp.y; P[10] = cp.z + 1; P[14] = cp.w
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
    // desenha sem o asfalto, sem refazer a sombra e com a névoa e o resto como estão
    const antes = renderer.getRenderTarget(), sombra = renderer.shadowMap.autoUpdate, vis = this.esconder.map((o) => o.visible)
    for (const o of this.esconder) o.visible = false
    const S = ESPELHO.soltas, e = this.escondidas, olhoC = camera.position
    for (const m of (this.soltas ??= soltasDoEspelho(cena))) {
      if (m.o.visible && Math.hypot(m.x - olhoC.x, m.y - olhoC.y, m.z - olhoC.z) - m.r > S.ate) { m.o.visible = false; e.push(m.o) }
    }
    for (const g of this.carros()) if (g.visible && g.position.distanceToSquared(olhoC) > S.carros * S.carros) { g.visible = false; e.push(g) }
    renderer.shadowMap.autoUpdate = false
    renderer.setRenderTarget(this.alvo)
    renderer.clear()
    renderer.render(cena, c)
    renderer.setRenderTarget(antes)
    renderer.shadowMap.autoUpdate = sombra
    this.esconder.forEach((o, i) => { o.visible = vis[i] })
    for (const o of e) o.visible = true
    e.length = 0
    return true
  }

  destruir() { this.alvo.dispose() }
}

/** O miúdo da cena que sai do desenho do espelho (`ESPELHO.miudo`): instâncias pequenas e as partículas. */
export function miudosDoEspelho(cena: Scene): Object3D[] {
  const out: Object3D[] = []
  cena.traverse((o) => {
    if ((o as Points).isPoints) { out.push(o); return }
    const m = o as InstancedMesh
    if (!m.isInstancedMesh || m.count <= ESPELHO.miudo.copias) return
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere()
    if (m.geometry.boundingSphere!.radius < ESPELHO.miudo.raio) out.push(o)
  })
  return out
}

/**
 * As peças soltas pequenas da cena (`ESPELHO.soltas`): malhas comuns (não instanciadas) com raio no
 * mundo abaixo do limite, fora dos carros. A cena é parada, então o centro é contado uma vez.
 */
function soltasDoEspelho(cena: Scene) {
  const out: { o: Object3D; x: number; y: number; z: number; r: number }[] = [], esfera = new Sphere()
  cena.updateMatrixWorld()
  const ver = (o: Object3D) => {
    if (o.userData.raioRoda !== undefined) return // um carro: vai por `carros`
    const m = o as Mesh
    if (m.isMesh && !(o as InstancedMesh).isInstancedMesh) {
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere()
      esfera.copy(m.geometry.boundingSphere!).applyMatrix4(m.matrixWorld)
      if (esfera.radius < ESPELHO.soltas.raio) out.push({ o, x: esfera.center.x, y: esfera.center.y, z: esfera.center.z, r: esfera.radius })
    }
    for (const c of o.children) ver(c)
  }
  for (const c of cena.children) ver(c)
  return out
}

/** As malhas da cena que usam o material `mat` (o asfalto): elas saem do desenho do espelho. */
export function malhasDoMaterial(cena: Scene, mat: unknown): Mesh[] {
  const out: Mesh[] = []
  cena.traverse((o) => { const m = o as Mesh; if (m.isMesh && (m.material === mat || (Array.isArray(m.material) && m.material.includes(mat as never)))) out.push(m) })
  return out
}
