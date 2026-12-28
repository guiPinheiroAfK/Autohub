// AutoDash V4 — o champanhe do pódio (estudo 22, frente 7; dono, 26/12: "dps o vencedor estourando
// um champanhe").
//
// O jato é um punhado de gotas que saem da boca da garrafa e voam em arco; a espuma é o respingo
// onde a gota cai (no degrau, no chão). Movimento analítico, como recomenda a pesquisa
// (22-briefs/pesquisa-podio-cenario.md, seção 2): cada gota guarda só onde e quando nasceu e a
// velocidade de saída, e o vertex shader calcula onde ela está agora (gravidade com o arrasto do
// ar, que freia a espuma fina). A CPU só escreve as gotas novas de cada quadro, e o ponto e a hora
// em que cada uma vai cair (resolvido uma vez, ao nascer) viram o respingo de espuma: nada é lido
// de volta da placa de vídeo, nada é criado por quadro. Duas chamadas (gotas e espuma) e uma para
// as três rolhas.
//
// Eixos: os do grupo do pódio (+y para cima). O chão (`chao`) diz a altura onde a gota para.
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DynamicDrawUsage, Group, InstancedMesh, Matrix4, MeshLambertMaterial, NormalBlending,
  Points, Quaternion, ShaderMaterial, Vector2, Vector3, type WebGLRenderer,
} from "three"
import { SAIDA_CRUA } from "./graficos"

export const CHAMPANHE = {
  /**
   * Gotas no pool (o Leve usa `gotasLeve`) e quantas nascem por s com a garrafa no máximo. Eram 360
   * e 150/s: numa captura de 1456×819 o jato quase não aparecia (coordenador, 26/12).
   */
  gotas: 500, gotasLeve: 180, porS: 200,
  /** m/s do jato na boca (garrafa de 1,5 L, ~6 bar, com o polegar no gargalo) e o espalhar (rad). */
  jato: 8.5, abre: 0.16,
  /** s de vida máxima de uma gota; o arrasto do ar (1/s) e a gravidade (m/s²). */
  vida: 1.6, ar: 1.2, g: 9.81,
  /** A espuma do respingo: s de vida, o arrasto e a queda (escorre devagar), m/s de espalhar. */
  espuma: { vida: 1.1, ar: 3.2, g: 1.2, abre: 0.9 },
  /**
   * Tamanho (m) das gotas e da espuma; a espuma cresce `cresce` vezes até sumir. A 10 m, numa tela
   * de 819 px de altura, a gota tem 0,085 × 409 / 10 ≈ 3,5 px (era 0,06: 2,5 px, e o miolo
   * transparente a deixava em ~1 px). `piso`: px mínimos numa tela de 819 px (cresce com a tela).
   */
  tamanho: 0.085, tamanhoEspuma: 0.15, cresce: 2.4, piso: 3,
  /** As cores: a gota sai dourada clara e opaca da boca e escurece/esmaece no fim do arco; a espuma branca. */
  cor: { sai: 0xfff1b8, chega: 0xe6bd55, espuma: 0xffffff },
  /** Opacidade da gota na boca e no fim do arco, da espuma, e o brilho do miolo (0..1). */
  alfa: { sai: 1, chega: 0.6, espuma: 0.95 }, brilho: 0.45,
  /** A rolha: m/s de saída, rad para cima, e o tamanho (m). */
  rolha: { v: 11, sobe: 0.9, raio: 0.018, alto: 0.03 },
}

const VERT = /* glsl */ `
attribute vec3 aV0;
attribute vec2 aTV;
uniform float uT, uK, uG, uTam, uEscala, uCresce, uPiso;
varying float vU;
void main() {
  float tau = uT - aTV.x;
  if (tau < 0.0 || tau > aTV.y) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vU = 1.0; return; }
  // gravidade com arrasto linear: a velocidade vai para a terminal (0, -g/k, 0)
  vec3 vt = vec3(0.0, -uG / uK, 0.0);
  vec3 p = position + vt * tau + (aV0 - vt) * (1.0 - exp(-uK * tau)) / uK;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vU = tau / max(1e-3, aTV.y);
  // de longe a gota não some: nunca menor que o piso (px)
  gl_PointSize = max(uPiso, uTam * (1.0 + (uCresce - 1.0) * vU) * uEscala / max(0.2, -mv.z));
}`

const FRAG = /* glsl */ `
uniform vec3 uCor0, uCor;
uniform float uAlfa0, uAlfa, uBrilho;
varying float vU;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r = dot(c, c);
  if (r > 0.25) discard;
  // borda firme (o ponto pequeno não vira um borrão transparente) e o miolo claro, um brilho leve
  float a = mix(uAlfa0, uAlfa, vU) * smoothstep(0.25, 0.14, r);
  vec3 cor = mix(uCor0, uCor, vU) + vec3(uBrilho * (1.0 - vU) * smoothstep(0.1, 0.0, r));
  gl_FragColor = vec4(min(cor, vec3(1.0)), a);
  // no Médio/Alto o pódio cai no alvo linear do acabamento: a cor sai como sairia na tela (graficos.ts)
  ${SAIDA_CRUA}
}`

const _tam = new Vector2()

/** As cores, opacidades e tamanhos de um pool. */
interface Visual { cor0: number; cor: number; alfa0: number; alfa: number; brilho: number; tam: number; cresce: number }

/** Um pool de pontos com movimento analítico (as gotas ou a espuma). */
function pool(n: number, v: Visual, k: number, g: number, somar: boolean): Points {
  const geo = new BufferGeometry()
  const pos = new BufferAttribute(new Float32Array(3 * n), 3), v0 = new BufferAttribute(new Float32Array(3 * n), 3), tv = new BufferAttribute(new Float32Array(2 * n).fill(-1e9), 2)
  for (const a of [pos, v0, tv]) a.setUsage(DynamicDrawUsage)
  geo.setAttribute("position", pos); geo.setAttribute("aV0", v0); geo.setAttribute("aTV", tv)
  const mat = new ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: somar ? AdditiveBlending : NormalBlending,
    uniforms: {
      uT: { value: 0 }, uK: { value: k }, uG: { value: g }, uTam: { value: v.tam }, uEscala: { value: 400 }, uCresce: { value: v.cresce }, uPiso: { value: CHAMPANHE.piso },
      uCor0: { value: new Color(v.cor0) }, uCor: { value: new Color(v.cor) }, uAlfa0: { value: v.alfa0 }, uAlfa: { value: v.alfa }, uBrilho: { value: v.brilho },
    },
  })
  const p = new Points(geo, mat)
  p.frustumCulled = false
  // o tamanho na tela depende da altura da imagem (como o sizeAttenuation do PointsMaterial); o
  // piso também (3 px numa tela de 819)
  p.onBeforeRender = (r: WebGLRenderer) => {
    r.getDrawingBufferSize(_tam)
    mat.uniforms.uEscala.value = _tam.y / 2
    mat.uniforms.uPiso.value = Math.max(2, CHAMPANHE.piso * _tam.y / 819)
  }
  return p
}

const ATRIBUTOS = ["position", "aV0", "aTV"] as const

// rascunhos (nada novo por quadro)
const _v = new Vector3(), _m = new Matrix4(), _q = new Quaternion(), _s = new Vector3(), _p = new Vector3()

/** A altura do chão em (x, z) no grupo: onde a gota para e vira espuma. */
export type Chao = (x: number, z: number) => number

/** Onde está, `tau` s depois de nascer, uma gota que saiu de `p0` a `v0` (a conta do shader). */
export function ondeEsta(p0x: number, p0y: number, p0z: number, v0x: number, v0y: number, v0z: number, tau: number, k: number, g: number, out: Vector3): Vector3 {
  const e = (1 - Math.exp(-k * tau)) / k, vt = -g / k
  return out.set(p0x + v0x * e, p0y + vt * tau + (v0y - vt) * e, p0z + v0z * e)
}

export class Champanhe {
  readonly obj = new Group()
  readonly gotas: Points
  readonly espuma: Points
  /** As três rolhas (uma instância por garrafa). */
  readonly rolhas: InstancedMesh
  private n: number
  private prox = 0
  private sobra: number[] = [0, 0, 0]
  private semente = 7
  private chao: Chao
  /** Rolha k: quando saiu (s; Infinity: ainda na garrafa), de onde e a que velocidade. */
  private rolha: { t: number; p: Vector3; v: Vector3 }[] = []
  /** Gotas lançadas desde o começo (para os testes). */
  lancadas = 0

  constructor(chao: Chao, leve = false) {
    const C = CHAMPANHE
    this.chao = chao
    this.n = leve ? C.gotasLeve : C.gotas
    this.gotas = pool(this.n, { cor0: C.cor.sai, cor: C.cor.chega, alfa0: C.alfa.sai, alfa: C.alfa.chega, brilho: C.brilho, tam: C.tamanho, cresce: 1.3 }, C.ar, C.g, false)
    this.espuma = pool(this.n, { cor0: C.cor.espuma, cor: C.cor.espuma, alfa0: C.alfa.espuma, alfa: 0, brilho: 0, tam: C.tamanhoEspuma, cresce: C.cresce }, C.espuma.ar, C.espuma.g, false)
    this.rolhas = new InstancedMesh(new CylinderGeometry(C.rolha.raio, C.rolha.raio * 1.15, C.rolha.alto, 8), new MeshLambertMaterial({ color: 0xb08a5a }), 3)
    this.rolhas.frustumCulled = false
    for (let k = 0; k < 3; k++) this.rolha.push({ t: Infinity, p: new Vector3(), v: new Vector3() })
    this.obj.add(this.gotas, this.espuma, this.rolhas)
  }

  private sorte() { return (this.semente = (this.semente * 16807) % 2147483647) / 2147483647 }

  /** Tudo de volta à garrafa (a cerimônia recomeçou ou pulou para trás). */
  zerar() {
    for (const p of [this.gotas, this.espuma]) {
      const tv = p.geometry.getAttribute("aTV") as BufferAttribute
      ;(tv.array as Float32Array).fill(-1e9); tv.needsUpdate = true
    }
    for (const r of this.rolha) r.t = Infinity
    this.sobra[0] = this.sobra[1] = this.sobra[2] = 0
    this.lancadas = 0
  }

  /** O relógio dos shaders (o mesmo `t` das gotas lançadas). */
  relogio(t: number) {
    ;(this.gotas.material as ShaderMaterial).uniforms.uT.value = t
    ;(this.espuma.material as ShaderMaterial).uniforms.uT.value = t
  }

  /**
   * Lança as gotas da garrafa `k` neste quadro: da `boca`, na direção `dir` (unitária), com a
   * força 0..1 (a pressão que sobra), entre `t - dt` e `t`.
   */
  jato(k: number, boca: Vector3, dir: Vector3, forca: number, t: number, dt: number) {
    const C = CHAMPANHE
    if (forca <= 0.02 || dt <= 0) return
    let sobra = this.sobra[k] + C.porS * forca * Math.min(dt, 0.1)
    const gp = this.gotas.geometry, P = (gp.getAttribute("position") as BufferAttribute).array as Float32Array
    const V = (gp.getAttribute("aV0") as BufferAttribute).array as Float32Array, TV = (gp.getAttribute("aTV") as BufferAttribute).array as Float32Array
    const ge = this.espuma.geometry, EP = (ge.getAttribute("position") as BufferAttribute).array as Float32Array
    const EV = (ge.getAttribute("aV0") as BufferAttribute).array as Float32Array, ETV = (ge.getAttribute("aTV") as BufferAttribute).array as Float32Array
    let novas = 0
    while (sobra >= 1) {
      sobra -= 1
      const i = this.prox
      this.prox = (i + 1) % this.n
      const v = C.jato * forca * (0.7 + 0.3 * this.sorte())
      const vx = (dir.x + (this.sorte() - 0.5) * 2 * C.abre) * v, vy = (dir.y + (this.sorte() - 0.5) * 2 * C.abre) * v, vz = (dir.z + (this.sorte() - 0.5) * 2 * C.abre) * v
      // nasce em algum instante do quadro (sem isso o jato saía em "contas" de um quadro)
      const t0 = t - dt * this.sorte()
      P[3 * i] = boca.x; P[3 * i + 1] = boca.y; P[3 * i + 2] = boca.z
      V[3 * i] = vx; V[3 * i + 1] = vy; V[3 * i + 2] = vz
      let vida = C.vida * (0.75 + 0.25 * this.sorte())
      // onde ela cai: o primeiro passo de 50 ms abaixo do chão, e meio passo de volta
      let cai = -1
      for (let tau = 0.05; tau <= vida; tau += 0.05) {
        ondeEsta(boca.x, boca.y, boca.z, vx, vy, vz, tau, C.ar, C.g, _p)
        if (_p.y <= this.chao(_p.x, _p.z)) { cai = tau - 0.025; break }
      }
      TV[2 * i] = t0
      if (cai > 0) {
        vida = cai
        ondeEsta(boca.x, boca.y, boca.z, vx, vy, vz, cai, C.ar, C.g, _p)
        const a = this.sorte() * Math.PI * 2, e = C.espuma.abre * (0.4 + 0.6 * this.sorte())
        EP[3 * i] = _p.x; EP[3 * i + 1] = Math.max(_p.y, this.chao(_p.x, _p.z)) + 0.02; EP[3 * i + 2] = _p.z
        EV[3 * i] = Math.cos(a) * e; EV[3 * i + 1] = 0.25 * e; EV[3 * i + 2] = Math.sin(a) * e
        ETV[2 * i] = t0 + cai; ETV[2 * i + 1] = C.espuma.vida * (0.7 + 0.3 * this.sorte())
      } else ETV[2 * i] = -1e9
      TV[2 * i + 1] = vida
      novas++
    }
    this.sobra[k] = sobra
    if (novas) {
      this.lancadas += novas
      for (let a = 0; a < ATRIBUTOS.length; a++) { gp.getAttribute(ATRIBUTOS[a]).needsUpdate = true; ge.getAttribute(ATRIBUTOS[a]).needsUpdate = true }
    }
  }

  /** A rolha k saiu agora (`t`), da boca, na direção do gargalo (um pouco mais para cima). */
  estourar(k: number, boca: Vector3, dir: Vector3, t: number) {
    const r = this.rolha[k], R = CHAMPANHE.rolha
    if (!r) return
    r.t = t; r.p.copy(boca)
    r.v.set(dir.x, dir.y + R.sobe, dir.z).normalize().multiplyScalar(R.v)
  }

  /**
   * As rolhas neste quadro: presas na boca (`bocas[k]`, null: sem garrafa na mão) ou voando em
   * arco até o chão, onde ficam.
   */
  posarRolhas(t: number, bocas: readonly (Vector3 | null)[], dirs: readonly Vector3[]) {
    const C = CHAMPANHE
    for (let k = 0; k < 3; k++) {
      const r = this.rolha[k], boca = bocas[k]
      if (t < r.t) {
        if (!boca) { this.rolhas.setMatrixAt(k, _m.makeScale(0, 0, 0)); continue }
        _q.setFromUnitVectors(_v.set(0, 1, 0), dirs[k])
        this.rolhas.setMatrixAt(k, _m.compose(_p.copy(boca).addScaledVector(dirs[k], C.rolha.alto / 2), _q, _s.set(1, 1, 1)))
        continue
      }
      // sem arrasto (a rolha é pesada para o tamanho): até o chão e para lá, deitada
      let tau = t - r.t
      ondeEsta(r.p.x, r.p.y, r.p.z, r.v.x, r.v.y, r.v.z, tau, 1e-3, C.g, _p)
      const h = this.chao(_p.x, _p.z)
      if (_p.y < h) {
        // a hora em que bateu (meia em meia, poucas vezes: só para não afundar)
        let a = 0, b = tau
        for (let n = 0; n < 12; n++) { const m = (a + b) / 2; ondeEsta(r.p.x, r.p.y, r.p.z, r.v.x, r.v.y, r.v.z, m, 1e-3, C.g, _p); if (_p.y < this.chao(_p.x, _p.z)) b = m; else a = m }
        tau = a
        ondeEsta(r.p.x, r.p.y, r.p.z, r.v.x, r.v.y, r.v.z, tau, 1e-3, C.g, _p)
        _q.setFromAxisAngle(_v.set(1, 0, 0), Math.PI / 2)
      } else _q.setFromAxisAngle(_v.set(1, 0, 0), tau * 25) // gira no ar
      this.rolhas.setMatrixAt(k, _m.compose(_p, _q, _s.set(1, 1, 1)))
    }
    this.rolhas.instanceMatrix.needsUpdate = true
  }

  /** Gotas vivas no instante `t` (para os testes e o letreiro). */
  vivas(t: number): number {
    const TV = (this.gotas.geometry.getAttribute("aTV") as BufferAttribute).array as Float32Array
    let n = 0
    for (let i = 0; i < this.n; i++) { const tau = t - TV[2 * i]; if (tau >= 0 && tau <= TV[2 * i + 1]) n++ }
    return n
  }

  /** Respingos de espuma vivos no instante `t`. */
  respingos(t: number): number {
    const TV = (this.espuma.geometry.getAttribute("aTV") as BufferAttribute).array as Float32Array
    let n = 0
    for (let i = 0; i < this.n; i++) { const tau = t - TV[2 * i]; if (tau >= 0 && tau <= TV[2 * i + 1]) n++ }
    return n
  }

  get tamanhoDoPool() { return this.n }
}
