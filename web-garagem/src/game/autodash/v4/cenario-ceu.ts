// AutoDash V4 — o que fica longe: céu, estrelas, lua, nuvens, balões, morros e a cidade no horizonte.
import {
  BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, ConeGeometry, DoubleSide, IcosahedronGeometry, Float32BufferAttribute, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, Points, PointsMaterial, ShaderMaterial, SphereGeometry, Vector3,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import type { Ambiente } from "./ambiente"
import { sorteio } from "./cenario-pecas"
import { EFEITOS } from "./efeitos"

/**
 * O céu e o sol (dono, 29/12: "céu também precisa dar um UP"). A esfera por dentro com o degradê
 * do horizonte ao zênite (as mesmas cores de antes, que a névoa também usa: o horizonte do céu é a
 * cor da névoa) e, de dia, o sol no rumo da luz da cena: o disco, o halo em volta e o céu mais
 * claro do lado dele, perto do horizonte (o sol baixo do fim de tarde acende o horizonte todo dali).
 * Com o céu fechado o disco some e fica só a claridade; de noite e dentro de casa, sem sol.
 */
export const CEU = {
  /** Tamanho do disco (graus de raio) e o brilho dele (acima de 1: o bloom do Alto pega). */
  disco: 1.1, brilhoDisco: 2.4,
  /** O halo: o largo (expoente baixo) e o justo em volta do disco. */
  haloLargo: [10, 0.16] as const, haloJusto: [120, 0.5] as const,
  /** A claridade do horizonte do lado do sol (expoente no ângulo e força), mais forte com o sol baixo. */
  horizonte: [2.5, 0.22] as const,
  /** Quanto do sol fica por tempo (o disco; a claridade fica mais). */
  tempo: { seco: [1, 1], nublado: [0, 0.45], chuva: [0, 0.18], neve: [0, 0.3] } as Record<string, readonly [number, number]>,
}

const CEU_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`
const CEU_FRAG = /* glsl */ `
uniform vec3 uZenite;
uniform vec3 uHorizonte;
uniform vec3 uSolDir;
uniform vec3 uSolCor;
uniform float uDisco;
uniform float uClaro;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = max(d.y, 0.0);
  vec3 c = mix(uHorizonte, uZenite, pow(h, 0.6));
  float a = max(dot(d, uSolDir), 0.0);
  float baixo = 1.0 - smoothstep(0.0, 0.6, uSolDir.y); // o sol baixo acende mais o horizonte
  float perto = pow(1.0 - h, 4.0);
  c += uSolCor * uClaro * (pow(a, ${CEU.haloLargo[0].toFixed(1)}) * ${CEU.haloLargo[1].toFixed(2)} + pow(a, ${CEU.haloJusto[0].toFixed(1)}) * ${CEU.haloJusto[1].toFixed(2)});
  c += uSolCor * uClaro * pow(a, ${CEU.horizonte[0].toFixed(1)}) * perto * ${CEU.horizonte[1].toFixed(2)} * (0.5 + baixo);
  float disco = smoothstep(${Math.cos((CEU.disco * 1.25 * Math.PI) / 180).toFixed(6)}, ${Math.cos((CEU.disco * Math.PI) / 180).toFixed(6)}, a) * uDisco;
  c = mix(c, uSolCor * ${CEU.brilhoDisco.toFixed(2)}, disco);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

/** Céu: esfera por dentro com degradê do horizonte ao zênite e o sol (de dia, ao ar livre). */
export function ceu(raio: number, amb: Ambiente): Mesh {
  const g = new SphereGeometry(raio, 32, 16)
  const sol = EFEITOS.sol && !amb.escuro && !amb.interior
  const [disco, claro] = sol ? CEU.tempo[amb.clima?.tempo ?? "seco"] ?? [1, 1] : [0, 0]
  const mat = new ShaderMaterial({
    vertexShader: CEU_VERT, fragmentShader: CEU_FRAG, side: BackSide, fog: false, depthWrite: false,
    uniforms: {
      uZenite: { value: new Color(amb.zenite) }, uHorizonte: { value: new Color(amb.horizonte) },
      uSolDir: { value: new Vector3(...amb.sol.pos).normalize() }, uSolCor: { value: new Color(amb.sol.cor) },
      uDisco: { value: disco }, uClaro: { value: claro },
    },
  })
  const m = new Mesh(g, mat)
  m.name = "ceu"
  return m
}

/** Anel de morros baixos no horizonte, em duas camadas (a de trás mais clara). */
/**
 * O pé do morro (dono, 16/12: "o fundo fundo é aquele verde plano eterno"): sem ele o morro era
 * uma parede em pé no fim do plano. Com `pe`, o morro desce até o chão numa rampa de `pe.largura`
 * metros, da cor `pe.cor` embaixo (a do chão já com a névoa daquela distância) à do morro em
 * cima, e tem costas (cai um pouco depois do cume): visto de longe, o plano sobe e vira morro.
 */
export interface PeDoMorro { cor: number; largura: number }

/**
 * Como pintar a montanha de verdade (dono, 29/12, melhoria 2): `neve` é a fração da altura do
 * cume onde começa a neve (null: sem neve), `rocha` a cor da pedra, `sol` a direção do sol (as faces
 * viradas para ele mais claras), `ar` a cor do horizonte e quanto dela entra (a camada mais longe é
 * mais apagada), `noite` deixa o lado do sol quase igual ao outro.
 */
export interface EstiloMorro { neve: number | null; rocha: number; sol: readonly [number, number, number]; ar: [number, number]; noite?: boolean }

export function morros(cx: number, cy: number, raio: number, cor: number, alt: number, semente: number, aspero = 0, predios = false, pe?: PeDoMorro, chapada = false, estilo?: EstiloMorro): Mesh {
  if (predios) return skyline(cx, cy, raio, cor, alt, semente)
  if (pe && estilo && EFEITOS.montanhas) { const m = morrosDeRelevo(cx, cy, raio, cor, alt, semente, aspero, pe, chapada, estilo); m.name = "morros"; return m }
  if (pe) { const m = morrosComPe(cx, cy, raio, cor, alt, semente, aspero, pe, chapada); m.name = "morros"; return m }
  const rnd = sorteio(semente), N = aspero > 0 ? 180 : 96
  const alturas = Array.from({ length: N }, () => rnd())
  // suaviza: morro; com `aspero`, mistura picos (serra)
  const h = alturas.map((_, i) => {
    const suave = (alturas[(i + N - 1) % N] + 2 * alturas[i] + alturas[(i + 1) % N]) / 4
    const onda = 0.5 + 0.5 * Math.sin((i / N) * Math.PI * 2 * 5 + semente) // cadeias de montanha
    return suave * (1 - aspero) + aspero * (0.55 * onda + 0.45 * Math.pow(alturas[i], 1.6))
  })
  if (chapada) achatar(h, semente)
  const pos: number[] = [], idx: number[] = []
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * Math.PI * 2, k = i % N
    const x = cx + Math.cos(t) * raio, z = -(cy + Math.sin(t) * raio)
    pos.push(x, -5, z, x, alt * (0.35 + h[k] * 1.1), z)
    if (i < N) { const v = i * 2; idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2) }
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3))
  g.setIndex(idx)
  const m = new Mesh(g, new MeshBasicMaterial({ color: cor, side: DoubleSide, fog: false }))
  m.name = "morros" // rayleigh.ts acha os morros pelo nome
  return m
}

/**
 * As chapadas (Sertão): onde uma onda lenta passa do meio o morro vira mesa, de topo plano e
 * paredes em pé; no resto, só um pé baixo. Muda o perfil `h` no lugar.
 */
function achatar(h: number[], semente: number) {
  const N = h.length
  for (let i = 0; i < N; i++) {
    const lenta = 0.5 + 0.5 * Math.sin((i / N) * Math.PI * 2 * 4 + semente * 1.7) * Math.cos((i / N) * Math.PI * 2 * 1.5 + semente)
    const v = 0.65 * lenta + 0.35 * h[i], t = Math.min(1, Math.max(0, (v - 0.47) / 0.06))
    const mesa = t * t * (3 - 2 * t)
    h[i] = 0.12 * h[i] + mesa * (0.8 + 0.06 * Math.sin(i * 0.9))
  }
}

function morrosComPe(cx: number, cy: number, raio: number, cor: number, alt: number, semente: number, aspero: number, pe: PeDoMorro, chapada = false): Mesh {
  const rnd = sorteio(semente), N = aspero > 0 ? 180 : 96
  const alturas = Array.from({ length: N }, () => rnd())
  const h = alturas.map((_, i) => {
    const suave = (alturas[(i + N - 1) % N] + 2 * alturas[i] + alturas[(i + 1) % N]) / 4
    const onda = 0.5 + 0.5 * Math.sin((i / N) * Math.PI * 2 * 5 + semente)
    return suave * (1 - aspero) + aspero * (0.55 * onda + 0.45 * Math.pow(alturas[i], 1.6))
  })
  if (chapada) achatar(h, semente)
  // quatro anéis: o pé no chão, o meio da encosta, o cume e as costas
  const base = new Color(pe.cor), topo = new Color(cor), c = new Color()
  const aneis: { r: number; y: (k: number) => number; t: number }[] = [
    { r: raio - pe.largura, y: () => -2, t: 0 },
    { r: raio - pe.largura * 0.45, y: (k) => alt * (0.35 + h[k] * 1.1) * 0.42, t: 0.55 },
    { r: raio, y: (k) => alt * (0.35 + h[k] * 1.1), t: 1 },
    { r: raio + pe.largura * 0.6, y: (k) => alt * (0.35 + h[k] * 1.1) * 0.75, t: 1 },
  ]
  const pos: number[] = [], cores: number[] = [], idx: number[] = [], A = aneis.length
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * Math.PI * 2, k = i % N
    // o pé ondula um pouco (os morros não começam todos na mesma linha)
    const recua = 1 + 0.06 * Math.sin(t * 7 + semente) * (pe.largura / raio)
    for (const a of aneis) {
      const r = a === aneis[0] ? a.r * recua : a.r
      pos.push(cx + Math.cos(t) * r, a.y(k), -(cy + Math.sin(t) * r))
      c.copy(base).lerp(topo, a.t); cores.push(c.r, c.g, c.b)
    }
    if (i < N) for (let a = 0; a < A - 1; a++) { const v = i * A + a, w = v + A; idx.push(v, w, v + 1, v + 1, w, w + 1) }
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute("color", new BufferAttribute(new Float32Array(cores), 3))
  g.setIndex(idx)
  return new Mesh(g, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, fog: false }))
}

/** Ruído de valor que fecha a volta (`f` pontos no círculo, interpolado em cosseno). */
function ruidoDaVolta(rnd: () => number, f: number): (t: number) => number {
  const v = Array.from({ length: f }, () => rnd())
  return (t) => {
    const x = ((t / (Math.PI * 2)) % 1 + 1) % 1 * f, i = Math.floor(x), u = x - i
    const w = (1 - Math.cos(u * Math.PI)) / 2
    return v[i % f] * (1 - w) + v[(i + 1) % f] * w
  }
}

/**
 * As montanhas de relevo (dono, 29/12: "um leve realismo"): o perfil das cristas em três escalas
 * (as cadeias, os picos e o recorte), com `aspero` virando aresta (o ruído "dobrado" faz pico de
 * serra), e na encosta os vales descendo do cume (cortes que afundam a encosta, mais fundos
 * embaixo). Faces chapadas (low poly): cada uma com a cor da altura dela — a mata embaixo, a encosta,
 * a rocha no alto e no que é muito em pé, a neve acima da linha da estação — e mais clara se virada
 * para o sol. O pé fica onde estava (fora da pista: o teste do horizonte confere).
 */
export const RELEVO = {
  /** Voltas do círculo (o detalhe do perfil) e os anéis da encosta (u: 0 no pé, 1 no cume). */
  voltas: 240, aneis: [0, 0.18, 0.38, 0.58, 0.76, 0.9, 1] as const,
  /** Cadeias, picos e recorte: quantos pontos no círculo e o peso de cada. */
  escalas: [[5, 0.45], [17, 0.33], [61, 0.22]] as const,
  /** Os vales: quantos na volta, quão fundos (fração da altura) e quão estreitos (expoente). */
  vales: [23, 0.22, 3] as const,
  /** A cor por altura (fração do cume): até onde vai a mata e de onde começa a rocha. */
  mata: 0.5, rocha: 0.78,
  /** Inclinação (1 - normal.y) acima da qual a face vira pedra (encosta em pé). */
  emPe: 0.82,
  /** A luz do sol nas faces: o escuro (de costas) e o ganho (de frente). */
  sombra: 0.86, luz: 0.22,
  neve: 0xf1f4f7,
}

function morrosDeRelevo(cx: number, cy: number, raio: number, cor: number, alt: number, semente: number, aspero: number, pe: PeDoMorro, chapada: boolean, e: EstiloMorro): Mesh {
  const R = RELEVO, rnd = sorteio(semente), N = R.voltas
  // o ar achata o longe: a camada de trás tem menos vale e menos diferença de luz entre as faces
  const longe = Math.max(0, 1 - e.ar[1] * 5), contraste = Math.max(0.25, 1 - e.ar[1] * 4)
  const escalas = R.escalas.map(([f, w]) => [ruidoDaVolta(rnd, f), w] as const)
  const vale = ruidoDaVolta(rnd, R.vales[0]), recorte = ruidoDaVolta(rnd, 97)
  const crista: number[] = []
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2
    let v = 0
    for (const [n, w] of escalas) { const x = n(t); v += w * (x * (1 - aspero) + aspero * (1 - Math.abs(2 * x - 1))) }
    // o recorte fino de cada ponto (o pico da serra) e o contraste: o ruído somado fica no meio
    v += aspero * 0.3 * (Math.pow(rnd(), 1.6) - 0.3)
    crista.push(Math.min(1, Math.max(0, (v - 0.2) / 0.62)))
  }
  if (chapada) achatar(crista, semente)
  // a encosta segue o perfil alisado; o recorte fino só aparece perto do cume (senão cada coluna
  // da encosta subia e descia inteira e virava nervura do pé ao cume)
  let liso = crista.slice()
  for (let v = 0; v < 3; v++) liso = liso.map((_, k) => (liso[(k + N - 1) % N] + 2 * liso[k] + liso[(k + 1) % N]) / 4)
  const alturaEm = (k: number, u: number) => alt * (0.35 + (liso[k] + (crista[k] - liso[k]) * Math.pow(Math.min(1, u), 2.2)) * 1.1)
  const altura = (k: number) => alturaEm(k, 1)
  const topoMax = alt * 1.45
  // o anel u da volta i: raio e altura (os vales afundam a encosta, mais no meio dela)
  const ponto = (i: number, u: number, out: Vector3) => {
    const k = i % N, t = (i / N) * Math.PI * 2
    const recua = u === 0 ? 1 + 0.06 * Math.sin(t * 7 + semente) * (pe.largura / raio) : 1
    const r = u === 0 ? (raio - pe.largura) * recua : raio - pe.largura * (1 - u) * (1 - u * 0.15) + (u > 0.5 ? (recorte(t) - 0.5) * pe.largura * 0.12 * u : 0)
    const corte = Math.pow(vale(t), R.vales[2]) * R.vales[1] * Math.sin(Math.PI * Math.min(1, u * 1.05)) * longe
    const forma = u <= 0 ? 0 : Math.pow(u, 1.25) * (3 - 2 * u) / (1 + 0) // sobe devagar no pé, mais em pé perto do cume
    const y = u === 0 ? -2 : alturaEm(k, u) * Math.min(1, forma) * (1 - corte)
    return out.set(cx + Math.cos(t) * r, y, -(cy + Math.sin(t) * r))
  }
  const costas = (i: number, out: Vector3) => { const k = i % N, t = (i / N) * Math.PI * 2, r = raio + pe.largura * 0.6; return out.set(cx + Math.cos(t) * r, altura(k) * 0.75, -(cy + Math.sin(t) * r)) }
  const aneis = R.aneis.length + 1 // mais as costas
  const pos = new Float32Array(N * (aneis - 1) * 6 * 3), cores = new Float32Array(pos.length)
  const mata = new Color(pe.cor), encosta = new Color(cor), rocha = new Color(e.rocha), neve = new Color(R.neve), ar = new Color(e.ar[0])
  const sol = new Vector3(...e.sol).normalize(), A = new Vector3(), B = new Vector3(), C = new Vector3(), D = new Vector3(), n = new Vector3(), ab = new Vector3(), ac = new Vector3(), c = new Color()
  const pega = (i: number, a: number, out: Vector3) => (a < R.aneis.length ? ponto(i, R.aneis[a], out) : costas(i, out))
  let o = 0
  // a normal é a do quadrado inteiro (os dois triângulos juntos): face a face, as tiras finas da
  // encosta alternavam claro e escuro e viravam listras verticais
  const face = (p: Vector3, q: Vector3, r: Vector3, s: Vector3) => {
    ab.subVectors(s, p); ac.subVectors(r, q); n.crossVectors(ab, ac).normalize()
    if (n.y < 0) n.negate()
    const hy = Math.max(0, (p.y + q.y + r.y + s.y) / 4) / topoMax, inclina = 1 - n.y
    // a cor da altura: mata → encosta → rocha → neve; o muito em pé é pedra
    if (hy < R.mata) c.copy(mata).lerp(encosta, hy / R.mata)
    else c.copy(encosta).lerp(rocha, 0.5 * Math.min(1, Math.max(0, (hy - R.mata) / (R.rocha - R.mata))))
    if (inclina > R.emPe) c.lerp(rocha, Math.min(1, (inclina - R.emPe) / 0.15) * 0.35)
    if (e.neve !== null && hy > e.neve && inclina < 0.75) c.lerp(neve, Math.min(1, (hy - e.neve) / 0.08))
    const l = Math.max(0, n.dot(sol)), k0 = e.noite ? 0.92 + 0.12 * l : R.sombra + R.luz * l, k = 1 + (k0 - 1) * contraste
    c.multiplyScalar(k).lerp(ar, e.ar[1])
    for (const v of [p, q, r, r, q, s]) { pos[o] = v.x; pos[o + 1] = v.y; pos[o + 2] = v.z; cores[o] = c.r; cores[o + 1] = c.g; cores[o + 2] = c.b; o += 3 }
  }
  for (let i = 0; i < N; i++) for (let a = 0; a < aneis - 1; a++) {
    pega(i, a, A); pega(i + 1, a, B); pega(i, a + 1, C); pega(i + 1, a + 1, D)
    face(A, B, C, D)
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new BufferAttribute(pos, 3))
  g.setAttribute("color", new BufferAttribute(cores, 3))
  return new Mesh(g, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, fog: false }))
}

/** Horizonte de cidade: blocos de alturas sorteadas em degraus, com algumas torres. */
function skyline(cx: number, cy: number, raio: number, cor: number, alt: number, semente: number): Mesh {
  const rnd = sorteio(semente), pos: number[] = [], idx: number[] = []
  let t = 0, v = 0
  while (t < Math.PI * 2) {
    const larg = (0.006 + rnd() * 0.02) * Math.PI * 2, t2 = Math.min(Math.PI * 2, t + larg)
    const h = alt * (rnd() < 0.12 ? 1.2 + rnd() * 1.3 : 0.25 + rnd() * 0.8)
    for (const a of [t, t2]) { const x = cx + Math.cos(a) * raio, z = -(cy + Math.sin(a) * raio); pos.push(x, -5, z, x, h, z) }
    idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2)
    v += 4; t = t2
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3))
  g.setIndex(idx)
  return new Mesh(g, new MeshBasicMaterial({ color: cor, side: DoubleSide, fog: false }))
}

/** Estrelas: pontos no alto do céu, presos à esfera do céu (andam com a câmera). Uma chamada. */
export function estrelas(raio: number): Points {
  const rnd = sorteio(301), pos: number[] = []
  for (let k = 0; k < 700; k++) {
    const t = rnd() * Math.PI * 2, h = 0.12 + Math.pow(rnd(), 0.7) * 0.88 // mais perto do zênite que do horizonte
    const r = Math.sqrt(1 - h * h)
    pos.push(Math.cos(t) * r * raio, h * raio, Math.sin(t) * r * raio)
  }
  const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(pos, 3))
  const m = new Points(g, new PointsMaterial({ color: 0xdfe6ff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85, depthWrite: false }))
  m.renderOrder = -1
  return m
}

/** Nuvens: bolas brancas achatadas, em grupos. */
/**
 * As nuvens de longe, iluminadas pelo sol (o lado dele mais claro e quente, a barriga mais escura)
 * e andando devagar em volta da pista com o vento (`NUVENS.gira` rad/s, render3d.ts as gira pelo
 * nome "nuvens"). Antes eram uma cor chapada e paradas no céu.
 */
export const NUVENS = { gira: 0.0016, sombra: 0.24, luz: 0.12, quente: 0.12 }

const NUVEM_VERT = /* glsl */ `
varying vec3 vN;
void main() {
  // a normal da nuvem achatada (a inversa da escala: sem isso o topo e a barriga viravam lado)
  mat3 mi = mat3(instanceMatrix);
  vec3 nn = normal / vec3(dot(mi[0], mi[0]), dot(mi[1], mi[1]), dot(mi[2], mi[2]));
  vN = normalize(mat3(modelMatrix) * mi * nn);
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}
`
const NUVEM_FRAG = /* glsl */ `
uniform vec3 uCor;
uniform vec3 uSolCor;
uniform vec3 uSolDir;
uniform float uOpaco;
varying vec3 vN;
void main() {
  vec3 n = normalize(vN);
  float l = max(dot(n, uSolDir), 0.0);
  // o branco de antes no lado do sol; a barriga mais escura; o lado de lá um pouco mais apagado
  vec3 c = uCor * (1.0 - ${NUVENS.sombra.toFixed(2)} * (0.5 - 0.5 * n.y) - ${NUVENS.luz.toFixed(2)} * (1.0 - l));
  c += uSolCor * ${NUVENS.quente.toFixed(2)} * l * l;
  gl_FragColor = vec4(c, uOpaco);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export function nuvens(cx: number, cy: number, raio: number, amb: Ambiente): InstancedMesh {
  const rnd = sorteio(91), N = 70
  // de noite o sol é a lua (fraca): quase sem lado iluminado
  const solK = amb.escuro ? 0.25 : 1
  const mat = new ShaderMaterial({
    vertexShader: NUVEM_VERT, fragmentShader: NUVEM_FRAG, transparent: true, fog: false,
    uniforms: { uCor: { value: new Color(amb.nuvem) }, uSolCor: { value: new Color(amb.sol.cor).multiplyScalar(solK) }, uSolDir: { value: new Vector3(...amb.sol.pos).normalize() }, uOpaco: { value: 0.92 } },
  })
  // com a chave desligada, a cor chapada de antes (a página de comparação)
  const m = new InstancedMesh(new IcosahedronGeometry(1, 1), EFEITOS.nuvensLonge ? mat : new MeshBasicMaterial({ color: amb.nuvem, fog: false, transparent: true, opacity: 0.92 }), N)
  if (!EFEITOS.nuvensLonge) mat.dispose()
  // o centro da malha no meio da pista: girar a malha leva as nuvens em volta dela
  m.position.set(cx, 0, -cy)
  const o = new Object3D()
  let k = 0
  for (let n = 0; n < amb.nuvens; n++) {
    const t = rnd() * Math.PI * 2, d = raio * (0.6 + rnd() * 1.4), y = 260 + rnd() * 160
    const x = Math.cos(t) * d, z = -Math.sin(t) * d
    for (let q = 0; q < 5 && k < N; q++, k++) {
      const s = 30 + rnd() * 40
      o.position.set(x + (rnd() - 0.5) * 120, y + rnd() * 15, z + (rnd() - 0.5) * 60)
      o.scale.set(s * 1.6, s * 0.45, s)
      o.updateMatrix(); m.setMatrixAt(k, o.matrix)
    }
  }
  m.count = k
  m.frustumCulled = false // as instâncias vão longe do centro da malha
  m.name = "nuvens"
  m.userData.gira = EFEITOS.nuvensLonge
  return m
}

/** Balões de ar quente parados ao longe (gota: esfera e cone), coloridos. Uma chamada. */
export function baloes(cx: number, cy: number, raio: number): InstancedMesh {
  const rnd = sorteio(515), N = 6
  const gota = mergeGeometries([new SphereGeometry(1, 12, 8).scale(1, 1.15, 1), new ConeGeometry(0.72, 1.3, 12).rotateX(Math.PI).translate(0, -1.25, 0), new BoxGeometry(0.3, 0.25, 0.3).translate(0, -2.1, 0)])!
  const m = new InstancedMesh(gota, new MeshLambertMaterial({ color: 0xffffff, flatShading: true }), N)
  const cores = [0xe23b3b, 0xf5c518, 0x2f7fd6, 0x18a39a, 0xf07b2a, 0x9333ea], o = new Object3D(), c = new Color()
  for (let k = 0; k < N; k++) {
    const t = rnd() * Math.PI * 2, d = raio + 250 + rnd() * 450
    o.position.set(cx + Math.cos(t) * d, 90 + rnd() * 140, -(cy + Math.sin(t) * d)); o.scale.setScalar(9 + rnd() * 5); o.updateMatrix()
    m.setMatrixAt(k, o.matrix); m.setColorAt(k, c.setHex(cores[k % cores.length]))
  }
  return m
}

/** A lua, na direção da luz da noite, com o brilho em volta; presa ao céu como as estrelas. */
export function lua(raio: number, sol: readonly [number, number, number]): Points {
  const cv = document.createElement("canvas"); cv.width = cv.height = 128
  const x = cv.getContext("2d")!, g = x.createRadialGradient(64, 64, 20, 64, 64, 64)
  g.addColorStop(0, "rgba(190,205,255,.5)"); g.addColorStop(1, "rgba(190,205,255,0)")
  x.fillStyle = g; x.fillRect(0, 0, 128, 128)
  x.fillStyle = "#eef1fb"; x.beginPath(); x.arc(64, 64, 24, 0, 7); x.fill()
  x.fillStyle = "rgba(150,160,190,.45)"
  for (const [a, b, r] of [[56, 56, 6], [72, 62, 4], [62, 74, 5], [75, 76, 3], [52, 70, 3]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill() }
  // mais baixa que a luz dela: assim aparece no alto da tela de quem dirige
  const l = Math.hypot(sol[0], sol[2]) || 1, e = 0.3, c = Math.cos(e) * raio
  const geo = new BufferGeometry(); geo.setAttribute("position", new Float32BufferAttribute([sol[0] / l * c, Math.sin(e) * raio, sol[2] / l * c], 3))
  const m = new Points(geo, new PointsMaterial({ map: new CanvasTexture(cv), size: 460, sizeAttenuation: true, fog: false, transparent: true, depthWrite: false }))
  m.renderOrder = -1; m.frustumCulled = false
  return m
}
