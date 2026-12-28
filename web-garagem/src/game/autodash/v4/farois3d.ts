// AutoDash V4 — os faróis dos carros: o facho no chão, o brilho nas lentes e o farol alto.
import {
  AdditiveBlending, BufferGeometry, CanvasTexture, CircleGeometry, Color, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedBufferGeometry,
  Mesh, MeshBasicMaterial, type Object3D, Points, ShaderMaterial,
} from "three"
import type { CarroDef } from "./carro"
import { SAIDA_CRUA } from "./graficos"

/** A mancha redonda dos faróis (branca no meio, sumindo na borda), numa textura de 64 px. */
export function haloDeFarol(): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = cv.height = 64
  const x = cv.getContext("2d")!, gr = x.createRadialGradient(32, 32, 0, 32, 32, 32)
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.4, "rgba(255,255,255,0.5)"); gr.addColorStop(1, "rgba(255,255,255,0)")
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64)
  return new CanvasTexture(cv)
}

// Dono, 26/12, na segunda gravação do filme: "os faróis estão estranhos. Parece que é um ponto de
// luz forte fixo e não um farol iluminando que mexe junto com o carro". O brilho era um ponto de
// 1,6 m igual de todo lado, num lugar de média (fora da lente de muitos carros), e o facho uma
// mancha redonda no chão. Agora:
// - o brilho sai da lente de verdade (modelo.ts, `userData.farol`), menor, e só ofusca de frente:
//   forte com o carro apontado para a câmera, some de lado e por trás (FAROL.brilho);
// - o facho é o de um farol baixo: a poça no chão que abre em leque à frente, mais forte perto,
//   com um lóbulo por farol, e o cone de luz no ar saindo de cada lente, que some de frente (vira o
//   brilho) e de perto (FAROL.poca, FAROL.cone). Uma malha só (10 triângulos, 1 chamada), filha do
//   carro: anda e vira com ele.

/** Os faróis: o brilho na lente (m, força), a poça no chão e o cone no ar (m, força). */
export const FAROL = {
  brilho: { tam: 0.95, forca: 0.95, cor: [1, 0.96, 0.86] as const },
  poca: { de: 0.4, ate: 16, perto: 2.2, longe: 8.5, forca: 0.5 },
  cone: { comp: 10, raio0: 0.12, raio1: 1.5, forca: 0.08 },
}

/** Onde fica o farol da esquerda do carro (z > 0; o da direita é o espelho): a lente do modelo, ou a média. */
export interface OndeFarol { x: number; y: number; z: number }
export const ondeFarol = (def: CarroDef, lente?: OndeFarol | null): OndeFarol =>
  lente ?? { x: def.comprimento / 2, y: 0.62, z: def.largura / 2 - 0.35 }
/** A lente do grupo do carro (montarCarro guarda em `userData.farol`). */
export const lenteDe = (g: Object3D | null | undefined): OndeFarol | null => (g?.userData.farol as OndeFarol | undefined) ?? null
/** A lanterna do grupo do carro (montarCarro guarda em `userData.lanterna`), ou a média: na traseira, a 0,7 m, no lado do farol. */
export const ondeLanterna = (def: CarroDef, g: Object3D | null | undefined): OndeFarol =>
  (g?.userData.lanterna as OndeFarol | undefined) ?? { x: -def.comprimento / 2, y: 0.7, z: ondeFarol(def, lenteDe(g)).z }

const VERT_BRILHO = /* glsl */ `
  attribute vec3 aDir;
  uniform float uTam;
  uniform float uEscala;
  varying float vK;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vec3 d = normalize(mat3(modelMatrix) * aDir), v = normalize(cameraPosition - w.xyz);
    // só de frente: cheio com a lente apontada para a câmera, nada de lado e por trás
    vK = pow(smoothstep(0.05, 0.95, dot(d, v)), 1.5);
    vec4 mv = viewMatrix * w;
    gl_Position = projectionMatrix * mv;
    gl_PointSize = vK < 0.003 ? 0.0 : uTam * (0.35 + 0.65 * vK) * uEscala / max(0.1, -mv.z);
  }
`
const FRAG_BRILHO = /* glsl */ `
  uniform sampler2D map;
  uniform vec3 uCor;
  varying float vK;
  void main() {
    float a = texture2D(map, gl_PointCoord).a;
    gl_FragColor = vec4(uCor * vK, a);
    ${SAIDA_CRUA}
  }
`

/** O brilho dos faróis: um ponto por lente, aditivo, que só ofusca de frente (`aDir`: para onde a lente aponta). */
function brilhoDeFarol(pos: Float32BufferAttribute, dir: Float32BufferAttribute): Points {
  const pg = new BufferGeometry(); pg.setAttribute("position", pos); pg.setAttribute("aDir", dir)
  const B = FAROL.brilho
  const mat = new ShaderMaterial({
    vertexShader: VERT_BRILHO, fragmentShader: FRAG_BRILHO, transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { map: { value: haloDeFarol() }, uTam: { value: B.tam }, uEscala: { value: 360 }, uCor: { value: new Color(B.cor[0] * B.forca, B.cor[1] * B.forca, B.cor[2] * B.forca) } },
  })
  const brilho = new Points(pg, mat)
  // o tamanho na tela como o do PointsMaterial (metade da altura da imagem)
  brilho.onBeforeRender = (r) => { mat.uniforms.uEscala.value = ((r as { domElement?: { height?: number } }).domElement?.height ?? 720) / 2 }
  brilho.frustumCulled = false
  return brilho
}

const VERT_FACHO = /* glsl */ `
  attribute float aTipo;
  uniform float uCone;
  varying vec2 vQ;
  varying float vTipo;
  varying float vK;
  void main() {
    vQ = uv; vTipo = aTipo;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vK = 1.0;
    if (aTipo > 0.5) {
      // o cone no ar: some olhando ao longo dele (de frente vira o brilho) e de perto (dentro dele)
      vec3 ax = normalize(mat3(modelMatrix) * vec3(1.0, 0.0, 0.0)), ver = normalize(cameraPosition - w.xyz);
      vK = uCone * (1.0 - smoothstep(0.7, 0.96, abs(dot(ax, ver)))) * smoothstep(1.5, 4.0, length(cameraPosition - w.xyz));
    }
    gl_Position = vK < 0.001 ? vec4(0.0, 0.0, 2.0, 1.0) : projectionMatrix * viewMatrix * w;
  }
`
const FRAG_FACHO = /* glsl */ `
  uniform vec3 uCor;
  uniform float uPoca;
  uniform float uLado;
  varying vec2 vQ;
  varying float vTipo;
  varying float vK;
  #ifdef FAROL_VIVO
  uniform float uT;
  // a poeira no facho: ruído de valor barato, em duas oitavas
  float grao(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7)), dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7)), dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7)))) * 43758.5453);
    return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
  }
  #endif
  void main() {
    vec3 cor = uCor;
    float a;
    if (vTipo < 0.5) {
      // a poça: u adiante (0 no para-choque, 1 no fim), v de lado (-1..1, o leque já na forma)
      float u = vQ.x, v = vQ.y;
      float ida = smoothstep(0.0, 0.06, u) * pow(max(1.0 - u, 0.0), 1.2); // pow de base negativa dá NaN no ANGLE
      // um lóbulo por farol, que abre com a distância e se junta lá na frente
      float l = uLado * (1.0 - 0.6 * u), s = 0.35 + 0.45 * u;
      float da = (v - l) / s, db = (v + l) / s;
      float lobo = exp(-da * da) + exp(-db * db);
      a = uPoca * ida * min(1.0, lobo) * (1.0 - v * v);
    } else {
      // o cone: forte na lente, some na ponta; de lado, uma gaussiana macia (sem a borda do quadrado)
      float t = vQ.x, r = vQ.y;
      float borda = exp(-r * r * 2.5) * (1.0 - smoothstep(0.7, 1.0, abs(r)));
      a = vK * pow(max(1.0 - t, 0.0), 1.8) * smoothstep(0.0, 0.05, t) * borda;
  #ifdef FAROL_VIVO
      vec2 p = vec2(t * 7.0 - uT * 0.9, r * 3.0);
      a *= 0.85 + 0.3 * (grao(p) * 0.67 + grao(p * 2.3 + 11.0) * 0.33);
  #endif
      cor *= vec3(1.0, 0.97, 0.9);
    }
    gl_FragColor = vec4(cor * a, 1.0);
    ${SAIDA_CRUA}
  }
`

/**
 * A malha do facho (10 triângulos): a poça em leque no chão (u adiante, v de lado) e, se `cone`,
 * dois quadrados cruzados por farol (u ao longo, v de lado), no espaço do carro.
 */
function malhaDoFacho(f: OndeFarol, cone: boolean): BufferGeometry {
  const P = FAROL.poca, C = FAROL.cone, pos: number[] = [], uv: number[] = [], tipo: number[] = [], idx: number[] = []
  const quad = (a: number[], b: number[], c: number[], d: number[], t: number, uvs: number[][]) => {
    const o = pos.length / 3
    pos.push(...a, ...b, ...c, ...d); for (const q of uvs) uv.push(...q); tipo.push(t, t, t, t)
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3)
  }
  // a poça: um trapézio do para-choque para a frente (v fica na largura de cada ponta)
  const x0 = f.x + P.de, x1 = f.x + P.ate, y = 0.06
  quad([x0, y, P.perto / 2], [x0, y, -P.perto / 2], [x1, y, -P.longe / 2], [x1, y, P.longe / 2], 0, [[0, 1], [0, -1], [1, -1], [1, 1]])
  if (cone) for (const s of [1, -1]) {
    const lx = f.x, ly = f.y, lz = s * f.z, x2 = lx + C.comp, baixa = C.comp * 0.04 // o farol baixo aponta um pouco para o chão
    quad([lx, ly, lz + C.raio0], [lx, ly, lz - C.raio0], [x2, ly - baixa, lz - C.raio1], [x2, ly - baixa, lz + C.raio1], 1, [[0, 1], [0, -1], [1, -1], [1, 1]])
    quad([lx, ly + C.raio0, lz], [lx, ly - C.raio0, lz], [x2, ly - baixa - C.raio1 * 0.6, lz], [x2, ly - baixa + C.raio1 * 0.6, lz], 1, [[0, 1], [0, -1], [1, -1], [1, 1]])
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new Float32BufferAttribute(uv, 2)); g.setAttribute("aTipo", new Float32BufferAttribute(tipo, 1))
  g.setIndex(idx)
  return g
}

/**
 * Faróis acesos à noite, sem luz de verdade (frentes 1 e 5): o facho (a poça no chão e o cone no
 * ar, se `cone`) e, se `comBrilho`, o brilho das duas lentes. Filhos do carro, andam com ele: 2
 * chamadas (os rivais levam só o facho: o brilho de todos eles é um Points só, `BrilhoRivais`). Na
 * chuva o cone e o brilho são das LuzesNaChuva (`cone` e `comBrilho` false). `lente`: a do modelo.
 */
export function farois(def: CarroDef, comBrilho = true, cone = true, lente: OndeFarol | null = null): Group {
  const g = new Group(), f = ondeFarol(def, lente), [r, gr, b] = FAROL.brilho.cor
  const facho = new Mesh(malhaDoFacho(f, cone), new ShaderMaterial({
    vertexShader: VERT_FACHO, fragmentShader: FRAG_FACHO, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2,
    uniforms: { uCor: { value: new Color(r, gr * 0.98, b * 0.9) }, uPoca: { value: FAROL.poca.forca }, uCone: { value: FAROL.cone.forca }, uLado: { value: f.z / (FAROL.poca.perto / 2) }, uT: { value: 0 } },
  }))
  facho.renderOrder = -1
  facho.frustumCulled = false
  g.add(facho)
  if (comBrilho) g.add(brilhoDeFarol(new Float32BufferAttribute([f.x, f.y, f.z, f.x, f.y, -f.z], 3), new Float32BufferAttribute([1, 0, 0, 1, 0, 0], 3)))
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
 * com 11 rivais, um Points por carro seriam 11), cada um com o rumo dele (só ofusca de frente). O
 * facho no chão é filho de cada rival e só aparece de perto (`FACHO_PERTO`), como a sombra.
 */
export class BrilhoRivais {
  readonly pontos: Points
  private readonly pos: Float32BufferAttribute
  private readonly dir: Float32BufferAttribute
  constructor(n: number) {
    this.pos = new Float32BufferAttribute(new Float32Array(n * 6), 3)
    this.pos.setUsage(DynamicDrawUsage)
    this.dir = new Float32BufferAttribute(new Float32Array(n * 6), 3)
    this.dir.setUsage(DynamicDrawUsage)
    for (let k = 1; k < n * 6; k += 3) (this.pos.array as Float32Array)[k] = -1000 // escondidos até o primeiro quadro
    this.pontos = brilhoDeFarol(this.pos, this.dir)
  }
  /** Os faróis do rival `k` (grupo `g`, só com o giro em y: a rampa mexe centímetros); fora da prova, escondidos. */
  posar(k: number, g: Group, def: CarroDef) {
    const a = this.pos.array as Float32Array, d = this.dir.array as Float32Array, o = k * 6
    if (!g.visible) { a.fill(0, o, o + 6); a[o + 1] = a[o + 4] = -1000; return }
    // as contas de ondeFarol, sem objeto novo (é por rival e por quadro)
    const L = lenteDe(g), fx = L ? L.x : def.comprimento / 2, fy = L ? L.y : 0.62, fz = L ? L.z : def.largura / 2 - 0.35
    const c = Math.cos(g.rotation.y), sn = Math.sin(g.rotation.y), p = g.position
    const x = p.x + fx * c, y = p.y + fy, z = p.z - fx * sn, dx = fz * sn, dz = fz * c
    a[o] = x + dx; a[o + 1] = y; a[o + 2] = z + dz
    a[o + 3] = x - dx; a[o + 4] = y; a[o + 5] = z - dz
    d[o] = d[o + 3] = c; d[o + 1] = d[o + 4] = 0; d[o + 2] = d[o + 5] = -sn
  }
  pronto() { this.pos.needsUpdate = true; this.dir.needsUpdate = true }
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
  halo: { farol: 0.26, lanterna: 0.15 }, reflexo: { farol: 0.75, lanterna: 0.65 }, forcaFacho: 0.16,
}
/** O tipo de cada quadrado: o risco no asfalto, o facho no ar e o halo na lente (o do farol só ofusca de frente). */
export const TIPO_LUZ = { reflexo: 0, facho: 1, halo: 2, haloFarol: 3 } as const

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
      // o halo: de frente para a câmera e um palmo para a frente da lente. O do farol (tipo 3) só
      // ofusca de frente e é menor e menos esticado (dono, 26/12: "parece um ponto de luz forte
      // fixo"); a lanterna se vê de mais ângulos
      vec3 ver = normalize(cam - L);
      vec3 dx = normalize(cross(vec3(0.0, 1.0, 0.0), ver)), dy = cross(ver, dx);
      bool farol = tipo > 2.5;
      float c = dot(aDir.xyz, ver);
      float s = aCor.w * (1.0 + (farol ? 0.3 : 0.6) * uChuva) * (farol ? 0.55 + 0.45 * max(c, 0.0) : 1.0);
      w = L + ver * (farol ? 0.12 : 0.25) + dx * position.x * s * (farol ? 1.8 : 3.0) + dy * position.y * s;
      k = farol ? pow(smoothstep(0.05, 0.95, c), 1.5) : smoothstep(-0.1, 0.6, c);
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
    ${SAIDA_CRUA}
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
    const L = LUZ_NA_CHUVA, f = ondeFarol(def, lenteDe(g)), c = Math.cos(g.rotation.y), sn = Math.sin(g.rotation.y), p = g.position
    const yc = p.y, fx = f.x, fz = f.z, sx = fz * sn, sz = fz * c
    if (farol) {
      const x = p.x + fx * c, y = p.y + f.y, z = p.z - fx * sn, [r, gr, b] = L.farol
      const comFacho = facho && this.fachos < L.comFacho[this.leve ? 1 : 0]
      if (comFacho) this.fachos++
      const cb = Math.cos(L.baixa), sb = Math.sin(L.baixa)
      for (let s = 1; s >= -1; s -= 2) {
        const lx = x + s * sx, lz = z + s * sz
        this.luz(TIPO_LUZ.haloFarol, lx, y, lz, yc, c, 0, -sn, r, gr, b, L.halo.farol)
        this.luz(TIPO_LUZ.reflexo, lx, y, lz, yc, 0, 0, 0, r * L.reflexo.farol, gr * L.reflexo.farol, b * L.reflexo.farol, 1)
        if (comFacho) this.luz(TIPO_LUZ.facho, lx, y, lz, yc, c * cb, -sb, -sn * cb, r * L.forcaFacho, gr * L.forcaFacho, b * L.forcaFacho, L.facho)
      }
    }
    if (lanterna > 0) {
      const t = ondeLanterna(def, g), tx = t.z * sn, tz = t.z * c
      const x = p.x + t.x * c, y = p.y + t.y, z = p.z - t.x * sn, [r, gr, b] = L.lanterna, k = lanterna
      for (let s = 1; s >= -1; s -= 2) {
        const lx = x + s * tx, lz = z + s * tz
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

/**
 * O facho vivo: render3d.ts chama a cada quadro com o grupo dos faróis do jogador (`farois`, montado
 * à noite, na névoa e na rodovia). `escuro`: noite; `nevoa`: a névoa do lobby; `coberto` (0..1):
 * dentro do túnel; `vivo`: o nível tem a poeira no facho (graficos.ts `farolVivo`). A força vai a
 * 1 no escuro, 0,55 na névoa e até 0,85 no túnel, em FACHO_VIVO.sobe segundos; apagado, o grupo
 * some (0 chamada).
 */
export const FACHO_VIVO = { sobe: 0.4, nevoa: 0.55, tunel: 0.85, coneNaNevoa: 1.3, pocaNaNevoa: 0.8 }
export function atualizarFarois(g: Object3D | null, ctx: { escuro: boolean; nevoa: boolean; coberto: number; chuva: boolean; vivo: boolean }, dt: number): void {
  if (!g) return
  const V = FACHO_VIVO, alvo = ctx.escuro ? 1 : Math.max(ctx.nevoa ? V.nevoa : 0, ctx.coberto * V.tunel)
  const antes = (g.userData.k as number | undefined) ?? alvo, passo = dt / V.sobe
  const k: number = antes + Math.min(passo, Math.max(-passo, alvo - antes))
  g.userData.k = k
  g.visible = k > 0.01
  if (!g.visible) return
  for (const o of g.children) {
    const mat = (o as Mesh).material as ShaderMaterial, u = mat.uniforms
    if (o instanceof Points) { const B = FAROL.brilho; (u.uCor.value as Color).setRGB(B.cor[0], B.cor[1], B.cor[2]).multiplyScalar(B.forca * k); continue }
    u.uPoca.value = FAROL.poca.forca * k * (ctx.nevoa ? V.pocaNaNevoa : 1)
    u.uCone.value = FAROL.cone.forca * k * (ctx.nevoa ? V.coneNaNevoa : 1)
    u.uT.value = (u.uT.value + dt) % 1000
    // a poeira é um define: compila de novo só quando o nível muda
    if (("FAROL_VIVO" in mat.defines) !== ctx.vivo) {
      if (ctx.vivo) mat.defines.FAROL_VIVO = ""
      else delete mat.defines.FAROL_VIVO
      mat.needsUpdate = true
    }
  }
}
