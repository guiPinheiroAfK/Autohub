// AutoDash V4 — os faróis dos carros: o facho no chão, o brilho nas lentes e o farol alto.
import {
  AdditiveBlending, BufferGeometry, CanvasTexture, CircleGeometry, DynamicDrawUsage, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedBufferGeometry,
  Mesh, MeshBasicMaterial, type Object3D, Points, PointsMaterial, ShaderMaterial,
} from "three"
import type { CarroDef } from "./carro"

/** A mancha redonda dos faróis (branca no meio, sumindo na borda), numa textura de 64 px. */
export function haloDeFarol(): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = cv.height = 64
  const x = cv.getContext("2d")!, gr = x.createRadialGradient(32, 32, 0, 32, 32, 32)
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.4, "rgba(255,255,255,0.5)"); gr.addColorStop(1, "rgba(255,255,255,0)")
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64)
  return new CanvasTexture(cv)
}

/** O brilho de cada farol: um ponto aditivo por farol. */
function brilhoDeFarol(pos: Float32BufferAttribute): Points {
  const pg = new BufferGeometry(); pg.setAttribute("position", pos)
  const brilho = new Points(pg, new PointsMaterial({ map: haloDeFarol(), color: 0xfff6dc, size: 1.6, sizeAttenuation: true, transparent: true, opacity: 0.9, blending: AdditiveBlending, depthWrite: false }))
  brilho.frustumCulled = false
  return brilho
}

/** Onde ficam os dois faróis do carro, na frente (x), na altura e de cada lado (z). */
const ondeFarol = (def: CarroDef) => ({ x: def.comprimento / 2, y: 0.62, z: def.largura / 2 - 0.35 })

/**
 * Faróis acesos à noite, sem luz de verdade (frentes 1 e 5): o facho é uma mancha aditiva no
 * chão à frente do carro e cada farol ganha um brilho (ponto aditivo). Filhos do carro, andam
 * com ele: 2 chamadas. Os rivais levam só o facho (`comBrilho` false): o brilho de todos eles
 * é um Points só (`BrilhoRivais`).
 */
export function farois(def: CarroDef, comBrilho = true): Group {
  const g = new Group(), f = ondeFarol(def)
  const facho = new Mesh(new CircleGeometry(1, 24).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: haloDeFarol(), color: 0xfff1c8, transparent: true, opacity: 0.32, blending: AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }))
  facho.scale.set(9, 1, 4.2); facho.position.set(f.x + 7.5, 0.06, 0); facho.renderOrder = -1
  facho.frustumCulled = false
  g.add(facho)
  if (comBrilho) g.add(brilhoDeFarol(new Float32BufferAttribute([f.x, f.y, f.z, f.x, f.y, -f.z], 3)))
  return g
}

/** O facho alto da piscada de farol (sinais.ts): comprido, por cima do chão, só enquanto pisca. */
export function fachoAlto(def: CarroDef, escuro: boolean): Mesh {
  const m = new Mesh(new CircleGeometry(1, 24).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: haloDeFarol(), color: 0xfff6dc, transparent: true, opacity: escuro ? 0.5 : 0.22, blending: AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }))
  m.scale.set(19, 1, 5.5); m.position.set(def.comprimento / 2 + 16, 0.07, 0); m.renderOrder = -1
  m.frustumCulled = false; m.visible = false
  return m
}

/**
 * Os faróis dos rivais à noite (ABERTO, "só o jogador tem facho"): o brilho dos dois faróis de
 * cada rival num Points só, refeito a cada quadro em coordenadas do mundo (1 chamada para todos;
 * com 11 rivais, um Points por carro seriam 11). O facho no chão é filho de cada rival e só
 * aparece de perto (`FACHO_PERTO`), como a sombra.
 */
export class BrilhoRivais {
  readonly pontos: Points
  private readonly pos: Float32BufferAttribute
  constructor(n: number) {
    this.pos = new Float32BufferAttribute(new Float32Array(n * 6), 3)
    this.pos.setUsage(DynamicDrawUsage)
    for (let k = 1; k < n * 6; k += 3) (this.pos.array as Float32Array)[k] = -1000 // escondidos até o primeiro quadro
    this.pontos = brilhoDeFarol(this.pos)
  }
  /** Os faróis do rival `k` (grupo `g`, só com o giro em y: a rampa mexe centímetros); fora da prova, escondidos. */
  posar(k: number, g: Group, def: CarroDef) {
    const a = this.pos.array as Float32Array, o = k * 6
    if (!g.visible) { a.fill(0, o, o + 6); a[o + 1] = a[o + 4] = -1000; return }
    // as contas de ondeFarol, sem o objeto (é por rival e por quadro)
    const fx = def.comprimento / 2, fz = def.largura / 2 - 0.35, c = Math.cos(g.rotation.y), sn = Math.sin(g.rotation.y), p = g.position
    const x = p.x + fx * c, y = p.y + 0.62, z = p.z - fx * sn, dx = fz * sn, dz = fz * c
    a[o] = x + dx; a[o + 1] = y; a[o + 2] = z + dz
    a[o + 3] = x - dx; a[o + 4] = y; a[o + 5] = z - dz
  }
  pronto() { this.pos.needsUpdate = true }
}

// ── na chuva (estudo 22, frente 6) ──────────────────────────────────────────────────────────

/**
 * As luzes na chuva (dono, 26/12: "faróis que iluminam e passam pela chuva com aquela sensação").
 * `paradas`: teto de luzes paradas da cena (postes, neon, lanternas), no normal e no Leve;
 * `dosCarros`: teto de quadrados dos carros. `longe`: m da câmera até onde o risco de uma luz
 * parada aparece; `carroLonge`: até onde um carro acende. `facho`: comprimento (m) do facho, e
 * `comFacho` quantos carros o levam (o jogador e os mais perto; no Leve, só o jogador). As cores
 * já com a força (RGB 0..1) e os tamanhos (m) do halo do farol e da lanterna.
 */
export const LUZ_NA_CHUVA = {
  paradas: [900, 150] as const, dosCarros: 180, longe: 110, carroLonge: 160,
  facho: 17, comFacho: [4, 1] as const, baixa: 0.03,
  farol: [1, 0.93, 0.8] as const, lanterna: [0.95, 0.07, 0.04] as const,
  halo: { farol: 0.5, lanterna: 0.26 }, reflexo: { farol: 0.75, lanterna: 0.65 }, forcaFacho: 0.16,
}
/** O tipo de cada quadrado: o risco no asfalto, o facho no ar e o halo na lente. */
export const TIPO_LUZ = { reflexo: 0, facho: 1, halo: 2 } as const

const VERT_LUZES = /* glsl */ `
  attribute vec4 aPos;
  attribute vec4 aDir;
  attribute vec4 aCor;
  uniform float uMolhado;
  uniform float uChuva;
  uniform float uLonge;
  varying vec3 vCor;
  varying vec2 vQ;
  varying vec2 vAux;
  varying float vTipo;
  void main() {
    vec3 L = aPos.xyz, cam = cameraPosition, w;
    float tipo = aDir.w, k;
    vQ = position.xy;
    if (tipo < 0.5) {
      // o risco no chão: o ponto do asfalto entre a câmera e a luz (semelhança de triângulos),
      // esticado na direção da câmera (o asfalto é áspero: o reflexo vira uma faixa)
      float yc = aPos.w, hl = max(L.y - yc, 0.05), hc = max(cam.y - yc, 0.2);
      vec2 c = mix(cam.xz, L.xz, hc / (hc + hl)), d = c - cam.xz;
      float dc = length(d);
      vec2 ver = dc > 0.01 ? d / dc : vec2(0.0, 1.0), lado = vec2(-ver.y, ver.x);
      float comp = clamp(0.3 * dc + 0.6, 0.8, 16.0) * (0.6 + 0.4 * min(1.0, hl / 4.0));
      float larg = clamp(0.02 * dc + 0.18, 0.18, 1.4) * aCor.w;
      float ao = position.y < 0.0 ? position.y * comp : position.y * comp * 0.35;
      vec2 p = c + lado * position.x * larg + ver * ao;
      w = vec3(p.x, yc + 0.035, p.y);
      k = uMolhado * (1.0 - smoothstep(uLonge * 0.6, uLonge, length(L.xz - cam.xz)));
      vAux = p;
    } else if (tipo < 1.5) {
      // o facho: um trapézio ao longo do eixo do farol, virado para a câmera só em volta do eixo;
      // de frente para ele vira uma linha e some (o halo cobre), e some de perto (dentro dele)
      vec3 ax = aDir.xyz;
      float comp = aCor.w, t = position.y * 0.5 + 0.5;
      vec3 ver = normalize(cam - (L + ax * comp * 0.5)), lado = cross(ax, ver);
      float ll = length(lado);
      lado = ll > 1e-4 ? lado / ll : vec3(0.0, 1.0, 0.0);
      w = L + ax * comp * t + lado * position.x * mix(0.12, comp * 0.14, t);
      k = (1.0 - smoothstep(0.75, 0.97, abs(dot(ax, ver)))) * smoothstep(1.5, 4.0, length(cam - L)) * (0.2 + 0.8 * uChuva);
      vAux = vec2(t, w.y - aPos.w);
    } else {
      // o halo: de frente para a câmera e um palmo para a frente da lente; o farol só ofusca de frente
      vec3 ver = normalize(cam - L);
      vec3 dx = normalize(cross(vec3(0.0, 1.0, 0.0), ver)), dy = cross(ver, dx);
      float s = aCor.w * (1.0 + 0.6 * uChuva);
      w = L + ver * 0.25 + dx * position.x * s * 3.0 + dy * position.y * s;
      k = smoothstep(-0.1, 0.6, dot(aDir.xyz, ver));
      vAux = vec2(0.0);
    }
    vCor = aCor.rgb * k;
    vTipo = tipo;
    gl_Position = k < 0.002 ? vec4(0.0, 0.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(w, 1.0);
  }
`
const FRAG_LUZES = /* glsl */ `
  uniform float uT;
  uniform float uChuva;
  varying vec3 vCor;
  varying vec2 vQ;
  varying vec2 vAux;
  varying float vTipo;
  void main() {
    float a;
    if (vTipo < 0.5) {
      a = exp(-vQ.x * vQ.x * 5.0) * (1.0 - vQ.y * vQ.y);
      // quebrado pela água que mexe (senão parece adesivo no chão)
      a *= 0.6 + 0.4 * sin(vAux.x * 5.3 + uT * 3.1) * sin(vAux.y * 4.7 - uT * 2.3);
    } else if (vTipo < 1.5) {
      float t = vAux.x;
      a = (1.0 - vQ.x * vQ.x) * pow(max(1.0 - t, 0.0), 1.6) * smoothstep(0.0, 0.08, t);
      a *= 0.7 + 0.3 * sin(t * 23.0 - uT * 9.0 + vQ.x * 3.0); // a chuva passando pelo facho
      a *= smoothstep(0.0, 0.5, vAux.y); // some no asfalto, sem a linha dura onde entra no chão
    } else {
      vec2 q = vQ * vec2(3.0, 1.0);
      float r2 = dot(q, q);
      a = exp(-r2 * 6.0) * 1.4 + exp(-r2 * 1.2) * (0.2 + 0.25 * uChuva); // núcleo e cauda enevoada
      a += exp(-vQ.y * vQ.y * 90.0) * (1.0 - abs(vQ.x)) * 0.3 * (0.4 + uChuva); // o risco de lado
      a *= (1.0 - vQ.y * vQ.y) * (1.0 - vQ.x * vQ.x * 0.5); // sem borda no fim do quadrado
    }
    gl_FragColor = vec4(vCor * a, 1.0);
  }
`

/**
 * As luzes na chuva numa chamada só: cada luz é um quadrado instanciado de um tipo (TIPO_LUZ) e o
 * vertex shader monta a forma dele a partir da câmera:
 * - reflexo: o risco esticado que a luz deixa no asfalto molhado (Tatarchuk 2006, ToyShop), das
 *   luzes paradas da cena (dadas ao montar, nenhuma conta por quadro) e das dos carros;
 * - facho: o cone falso de cada farol, um trapézio que só gira no eixo dele (aditivo, some na ponta);
 * - halo: o brilho da lente, maior na chuva, com o risco de lado.
 * As paradas ficam no começo do buffer; os carros, depois, refeitos a cada quadro (só esse trecho
 * sobe para a placa). Sem luz nenhuma, a malha some (0 chamada).
 */
export class LuzesNaChuva {
  readonly malha: Mesh
  private readonly geo: InstancedBufferGeometry
  private readonly at: [InstancedBufferAttribute, InstancedBufferAttribute, InstancedBufferAttribute]
  private readonly fixas: number
  private readonly cap: number
  private n = 0
  readonly leve: boolean
  /** Quantos carros já levaram facho neste quadro. */
  private fachos = 0

  /** `paradas`: 8 números por luz (x, y, z, y do chão, r, g, b, largura do risco), já no mundo do Three. */
  constructor(paradas: ArrayLike<number>, leve: boolean) {
    this.leve = leve
    const teto = LUZ_NA_CHUVA.paradas[leve ? 1 : 0], total = Math.floor(paradas.length / 8)
    // passou do teto: uma a cada tantas (espalhadas pela pista, não só as primeiras)
    const passo = total > teto ? total / teto : 1
    this.fixas = Math.min(total, teto)
    this.cap = this.fixas + LUZ_NA_CHUVA.dosCarros
    const g = new InstancedBufferGeometry()
    g.setAttribute("position", new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3))
    g.setIndex([0, 1, 2, 1, 3, 2])
    const mk = () => new InstancedBufferAttribute(new Float32Array(this.cap * 4), 4).setUsage(DynamicDrawUsage)
    this.at = [mk(), mk(), mk()]
    g.setAttribute("aPos", this.at[0]); g.setAttribute("aDir", this.at[1]); g.setAttribute("aCor", this.at[2])
    for (let k = 0; k < this.fixas; k++) {
      const o = Math.floor(k * passo) * 8
      this.por(k, TIPO_LUZ.reflexo, paradas[o], paradas[o + 1], paradas[o + 2], paradas[o + 3], 0, 0, 0, paradas[o + 4], paradas[o + 5], paradas[o + 6], paradas[o + 7])
    }
    g.instanceCount = this.n = this.fixas
    this.geo = g
    this.malha = new Mesh(g, new ShaderMaterial({
      vertexShader: VERT_LUZES, fragmentShader: FRAG_LUZES, transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uMolhado: { value: 0 }, uChuva: { value: 0 }, uLonge: { value: LUZ_NA_CHUVA.longe }, uT: { value: 0 } },
    }))
    this.malha.frustumCulled = false
    this.malha.renderOrder = 1
    this.malha.visible = this.fixas > 0
  }

  get uniforms() { return (this.malha.material as ShaderMaterial).uniforms }
  /** Quantas luzes paradas a cena deu (depois do teto) e quantos quadrados há neste quadro. */
  get paradas() { return this.fixas }
  get quantas() { return this.n }

  private por(k: number, tipo: number, x: number, y: number, z: number, yc: number, dx: number, dy: number, dz: number, r: number, gr: number, b: number, tam: number) {
    const [p, d, c] = this.at, o = k * 4, P = p.array as Float32Array, D = d.array as Float32Array, C = c.array as Float32Array
    P[o] = x; P[o + 1] = y; P[o + 2] = z; P[o + 3] = yc
    D[o] = dx; D[o + 1] = dy; D[o + 2] = dz; D[o + 3] = tipo
    C[o] = r; C[o + 1] = gr; C[o + 2] = b; C[o + 3] = tam
  }

  /** Começa o quadro: só as paradas. */
  comecar() { this.n = this.fixas; this.fachos = 0 }

  /** Uma luz a mais neste quadro (passou do teto, fica de fora). */
  luz(tipo: number, x: number, y: number, z: number, yc: number, dx: number, dy: number, dz: number, r: number, g: number, b: number, tam: number) {
    if (this.n >= this.cap) return
    this.por(this.n++, tipo, x, y, z, yc, dx, dy, dz, r, g, b, tam)
  }

  /**
   * As luzes de um carro (grupo `g`, girado só em y como em BrilhoRivais): faróis (halo e risco no
   * chão) se `farol`, o facho se `facho` e ainda houver vaga, e as lanternas (halo e risco, `lanterna`
   * de força: 0 apagadas, 1 acesas, mais na freada).
   */
  carro(g: Object3D, def: CarroDef, farol: boolean, facho: boolean, lanterna: number) {
    const L = LUZ_NA_CHUVA, f = ondeFarol(def), c = Math.cos(g.rotation.y), sn = Math.sin(g.rotation.y), p = g.position
    const yc = p.y, fx = f.x, fz = f.z, sx = fz * sn, sz = fz * c
    if (farol) {
      const x = p.x + fx * c, y = p.y + f.y, z = p.z - fx * sn, [r, gr, b] = L.farol
      const comFacho = facho && this.fachos < L.comFacho[this.leve ? 1 : 0]
      if (comFacho) this.fachos++
      const cb = Math.cos(L.baixa), sb = Math.sin(L.baixa)
      for (let s = 1; s >= -1; s -= 2) {
        const lx = x + s * sx, lz = z + s * sz
        this.luz(TIPO_LUZ.halo, lx, y, lz, yc, c, 0, -sn, r, gr, b, L.halo.farol)
        this.luz(TIPO_LUZ.reflexo, lx, y, lz, yc, 0, 0, 0, r * L.reflexo.farol, gr * L.reflexo.farol, b * L.reflexo.farol, 1)
        if (comFacho) this.luz(TIPO_LUZ.facho, lx, y, lz, yc, c * cb, -sb, -sn * cb, r * L.forcaFacho, gr * L.forcaFacho, b * L.forcaFacho, L.facho)
      }
    }
    if (lanterna > 0) {
      const x = p.x - (def.comprimento / 2) * c, y = p.y + 0.7, z = p.z + (def.comprimento / 2) * sn, [r, gr, b] = L.lanterna, k = lanterna
      for (let s = 1; s >= -1; s -= 2) {
        const lx = x + s * sx, lz = z + s * sz
        this.luz(TIPO_LUZ.halo, lx, y, lz, yc, -c, 0, sn, r * k, gr * k, b * k, L.halo.lanterna)
        this.luz(TIPO_LUZ.reflexo, lx, y, lz, yc, 0, 0, 0, r * k * L.reflexo.lanterna, gr * k * L.reflexo.lanterna, b * k * L.reflexo.lanterna, 0.7)
      }
    }
  }

  /** Fecha o quadro: sobe só o trecho dos carros (na primeira vez, tudo) e some sem nada para desenhar. */
  pronto() {
    this.geo.instanceCount = this.n
    for (const a of this.at) {
      a.clearUpdateRanges()
      if (!this.subiu) a.needsUpdate = true
      else if (this.n > this.fixas) { a.addUpdateRange(this.fixas * 4, (this.n - this.fixas) * 4); a.needsUpdate = true }
    }
    this.subiu = true
    this.malha.visible = this.n > 0
  }
  private subiu = false

  destruir() { this.geo.dispose(); (this.malha.material as ShaderMaterial).dispose() }
}
