// AutoDash V4 — o desenho da estação e do tempo (clima.ts): o que a estação põe em volta da
// pista (bonecos e montes de neve, folhas caídas, canteiros de flores) e o que cai do céu
// perto da câmera (chuva, neve, folhas, pétalas). Só desenho: a física do tempo é a de clima.ts.
//
// Tudo instanciado (uma chamada de desenho por tipo de peça) e as partículas numa caixa que
// anda com a câmera: o custo não cresce com o tamanho da pista.
import {
  BufferAttribute, BufferGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DynamicDrawUsage, Float32BufferAttribute, IcosahedronGeometry,
  InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Mesh, MeshLambertMaterial, Object3D, PlaneGeometry, Points, PointsMaterial, type Scene,
  Matrix4, ShaderMaterial, SphereGeometry, TorusGeometry, DoubleSide, Vector3,
} from "three"
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js"
import type { Clima } from "./clima"
import { type Pista, pontoLateral } from "./pista"
import { type NivelGrafico, SAIDA_CRUA } from "./graficos"
import { variarChao } from "./variacao-chao"
import { emBlocos } from "./cenario-cidade"

type Altura = (x: number, y: number) => number
type Livre = (x: number, y: number) => boolean

export const ESTACAO3D = {
  /** Bonecos de neve por km de pista (no mínimo 6). */
  bonecosPorKm: 5,
  /** Folhas caídas por metro de pista (outono). */
  folhasPorMetro: 1.4,
  /** Canteiros de flores por km (primavera). */
  canteirosPorKm: 14,
  /** A neve em cima do guard-rail (beira3d.ts): o topo da lâmina de cima, a altura [base, sorteio], a largura e o recuo. */
  neveNoGuardRail: { topo: 0.95, alt: [0.09, 0.05], larg: 0.26, recuo: 0.05 },
}

function sorteio(semente: number) {
  let s = semente >>> 0 || 1
  return () => ((s = (s * 16807) % 2147483647) / 2147483647)
}

/** Longe de todo trecho da pista (não planta em cima de outra reta). */
function longeDaPista(p: Pista, x: number, y: number, folga: number) {
  for (let j = 0; j < p.n; j += 4) if ((p.x[j] - x) ** 2 + (p.y[j] - y) ** 2 < folga * folga) return false
  return true
}

/**
 * As peças da estação em volta da pista. Devolve onde não plantar árvore (os bonecos e os
 * canteiros têm o lugar deles).
 */
export function montarEstacao(s: Scene, p: Pista, c: Clima, alt: Altura, evitar: Livre, temMuro: (i: number, lado: number) => boolean = () => true, nivel: NivelGrafico = "baixo", noGuardRail?: (i: number, lado: number) => boolean): Livre {
  const ocupados: { x: number; y: number; r: number }[] = []
  if (c.tempo === "neve") { bonecos(s, p, alt, evitar, ocupados, nivel); montesDeNeve(s, p, alt, nivel); capaNoMuro(s, p, temMuro, nivel, noGuardRail) }
  else if (c.estacao === "outono") folhasCaidas(s, p, alt)
  else if (c.estacao === "primavera") canteiros(s, p, alt, evitar, ocupados)
  return (x, y) => ocupados.some((o) => (o.x - x) ** 2 + (o.y - y) ** 2 < o.r * o.r)
}

/**
 * Bonecos de neve (dono, 08/12: "na neve nós poderíamos ter bonecos de neve") atrás do muro,
 * virados para a pista, de tamanhos e chapéus diferentes, alguns em dupla. Corpo de três
 * bolas, nariz de cenoura, cachecol e chapéu: seis malhas instanciadas para todos.
 */
function bonecos(s: Scene, p: Pista, alt: Altura, evitar: Livre, ocupados: { x: number; y: number; r: number }[], nivel: NivelGrafico) {
  const rnd = sorteio(71 + p.n), N = Math.max(6, Math.round(p.comprimento / 1000 * ESTACAO3D.bonecosPorKm)) * 2
  const branco = new MeshLambertMaterial({ color: 0xf4f7fa, emissive: 0x6a7078 })
  variarChao(branco, "neve", nivel)
  const base = new InstancedMesh(new SphereGeometry(0.62, 12, 9), branco, N)
  const meio = new InstancedMesh(new SphereGeometry(0.45, 12, 9), branco, N)
  const cabeca = new InstancedMesh(new SphereGeometry(0.32, 12, 9), branco, N)
  const nariz = new InstancedMesh(new ConeGeometry(0.06, 0.32, 6).rotateX(Math.PI / 2), new MeshLambertMaterial({ color: 0xf97316 }), N)
  const chapeu = new InstancedMesh(new CylinderGeometry(0.22, 0.24, 0.32, 10), new MeshLambertMaterial({ color: 0x1f2937 }), N)
  const cachecol = new InstancedMesh(new TorusGeometry(0.33, 0.07, 6, 14).rotateX(Math.PI / 2), new MeshLambertMaterial({ color: 0xffffff }), N)
  const coresCachecol = [0xdc2626, 0x2563eb, 0x16a34a, 0xfacc15, 0x9333ea]
  const o = new Object3D(), cor = new Color()
  let k = 0
  for (let t = 0; t < N * 6 && k < N; t++) {
    const i = Math.floor(rnd() * p.n), lado = (rnd() < 0.5 ? -1 : 1), d = p.muro + 3 + rnd() * 10
    const q = pontoLateral(p, i, lado * d)
    if (evitar(q.x, q.y) || !longeDaPista(p, q.x, q.y, p.muro + 2.5)) continue
    // às vezes um segundo do lado, como quem fez dois
    const dupla = rnd() < 0.3 && k + 1 < N
    for (const [n, dx] of (dupla ? [[0, -0.9], [1, 0.9]] : [[0, 0]]) as [number, number][]) {
      const r = p.rumo[i], x = q.x + Math.cos(r) * dx, y = q.y + Math.sin(r) * dx
      const esc = (n ? 0.75 : 0.85 + rnd() * 0.4), h = alt(x, y) - 0.1
      // de frente para a pista: o nariz (+z local) aponta para o eixo
      const ang = Math.atan2(p.x[i] - x, -(p.y[i] - y)) + (rnd() - 0.5) * 0.5
      const por = (m: InstancedMesh, dy: number, fz = 0) => {
        o.position.set(x + Math.sin(ang) * fz * esc, h + dy * esc, -y + Math.cos(ang) * fz * esc)
        o.rotation.set(0, ang, (rnd() - 0.5) * 0.08); o.scale.setScalar(esc); o.updateMatrix(); m.setMatrixAt(k, o.matrix)
      }
      por(base, 0.55); por(meio, 1.28); por(cabeca, 1.82); por(nariz, 1.82, 0.38); por(chapeu, 2.18); por(cachecol, 1.6)
      cachecol.setColorAt(k, cor.setHex(coresCachecol[Math.floor(rnd() * coresCachecol.length)]))
      ocupados.push({ x, y, r: 2.5 })
      k++
    }
  }
  for (const m of [base, meio, cabeca, nariz, chapeu, cachecol]) { m.count = k; s.add(m) }
}

/**
 * A neve "fofinha" (dono, 06/12: "podia ser mais fofinha, neve bem feita, estilo blocos macios"):
 * um bloco de quinas bem redondas, a almofada de neve. Um só, instanciado nos montes e no muro.
 */
const NEVE_FOFA = { cor: 0xf8fafc, emissivo: 0x7c8794 }
// no Baixo a quina tem 2 gomos em vez de 3 (300 triângulos em vez de 588): são ~1 900 almofadas
// na Proto-1 com neve, ~1,1 milhão de triângulos que iam inteiros para a placa (a malha
// instanciada tem a esfera do tamanho da pista); de longe a quina parece a mesma (pacote I, 28/12).
// A capa do muro (`chata`, 22–36 cm de altura e a maioria das almofadas) leva um gomo a menos
const almofada = (nivel: NivelGrafico, chata = false) => new RoundedBoxGeometry(1, 1, 1, (nivel === "baixo" ? 2 : 3) - (chata ? 1 : 0), 0.42)
const materialNeve = (nivel: NivelGrafico) => {
  const m = new MeshLambertMaterial({ color: NEVE_FOFA.cor, emissive: NEVE_FOFA.emissivo })
  variarChao(m, "neve", nivel) // o azulado na quina e o brilho dos cristais
  return m
}

/**
 * Montes de neve encostados no muro, por fora (a neve tirada da pista): cada monte são duas a
 * quatro almofadas amontoadas, a de baixo larga e as de cima menores e tortas.
 */
function montesDeNeve(s: Scene, p: Pista, alt: Altura, nivel: NivelGrafico) {
  const rnd = sorteio(19 + p.n), lista: { x: number; y: number; z: number; r: number; e: [number, number, number] }[] = []
  for (const lado of [-1, 1]) {
    for (let i = Math.floor(rnd() * 8); i < p.n; i += 6 + Math.floor(rnd() * 14)) {
      const q = pontoLateral(p, i, lado * (p.muro + 1.3 + rnd() * 1.2))
      if (!longeDaPista(p, q.x, q.y, p.muro + 0.6)) continue
      const z = alt(q.x, q.y), r = p.rumo[i], L = 2 + rnd() * 2.4, A = 0.7 + rnd() * 0.5
      lista.push({ x: q.x, y: q.y, z: z + A * 0.3, r, e: [L, A, 1.4 + rnd() * 0.9] })
      // as de cima, menores, um pouco para os lados
      for (let k = 0, n = 1 + Math.floor(rnd() * 3); k < n; k++) {
        const u = (rnd() - 0.5) * L * 0.6, v = (rnd() - 0.5) * 0.5, x = q.x + Math.cos(r) * u - Math.sin(r) * v, y = q.y + Math.sin(r) * u + Math.cos(r) * v
        lista.push({ x, y, z: z + A * (0.75 + 0.15 * k), r: r + (rnd() - 0.5) * 0.8, e: [L * (0.35 + rnd() * 0.25), A * (0.5 + rnd() * 0.2), 0.8 + rnd() * 0.5] })
      }
    }
  }
  // em blocos pelo chão (cenario-cidade.ts `emBlocos`): os montes fora da câmera saem pelo frustum
  // (numa malha só, os ~1 000 montes da Serra iam todos para a placa em todo quadro; pacote I, 28/12)
  const o = new Object3D()
  emBlocos(s, almofada(nivel), materialNeve(nivel), lista.map((q) => { o.position.set(q.x, q.z, -q.y); o.rotation.set(0, q.r, 0); o.scale.set(...q.e); o.updateMatrix(); return { m: o.matrix.clone() } }))
}

/**
 * A capa de neve em cima do muro, dos dois lados: almofadas de ~2,5 m enfileiradas, cada uma de
 * uma altura, um pouco mais largas que o muro (a neve que se acumula e sobra para os lados).
 */
function capaNoMuro(s: Scene, p: Pista, temMuro: (i: number, lado: number) => boolean, nivel: NivelGrafico, noGuardRail?: (i: number, lado: number) => boolean) {
  const rnd = sorteio(71 + p.n), passo = p.comprimento / p.n, cada = Math.max(1, Math.round(2.6 / passo))
  const o = new Object3D(), mats: number[][] = []
  for (const lado of [-1, 1]) {
    for (let i = 0; i < p.n; i += cada) {
      if (!temMuro(i, lado)) continue
      // no guard-rail (melhoria 5) a neve é a tira fina em cima da lâmina de cima, um pouco para fora
      const rail = noGuardRail?.(i, lado), G = ESTACAO3D.neveNoGuardRail
      const q = pontoLateral(p, i, lado * (p.muro + (rail ? G.recuo : 0))), h = rail ? G.alt[0] + rnd() * G.alt[1] : 0.22 + rnd() * 0.14
      o.position.set(q.x, p.z[i] + (rail ? G.topo : 0.9) + h * 0.32, -q.y)
      o.rotation.set(0, p.rumo[i] + (rnd() - 0.5) * 0.06, 0)
      o.scale.set(cada * passo * (1.02 + rnd() * 0.12), h, rail ? G.larg + rnd() * 0.05 : 0.5 + rnd() * 0.16)
      o.updateMatrix(); mats.push(o.matrix.toArray())
    }
  }
  // em blocos, como os montes (só a capa à vista vai para a placa)
  emBlocos(s, almofada(nivel, true), materialNeve(nivel), mats.map((a) => ({ m: new Matrix4().fromArray(a) })))
}

/**
 * Folhas caídas no outono: na faixa entre a zebra e o muro e logo além dele, juntando mais
 * em alguns trechos (onde o vento leva). Uma malha instanciada, cada folha com sua cor.
 */
function folhasCaidas(s: Scene, p: Pista, alt: Altura) {
  const rnd = sorteio(31 + p.n), N = Math.round(p.comprimento * ESTACAO3D.folhasPorMetro)
  const m = new InstancedMesh(new PlaneGeometry(0.32, 0.2).rotateX(-Math.PI / 2), new MeshLambertMaterial({ side: DoubleSide }), N)
  const cores = [0xc2410c, 0xea580c, 0xd97706, 0xb45309, 0x991b1b, 0xca8a04]
  const o = new Object3D(), cor = new Color()
  let k = 0
  for (let t = 0; t < N * 2 && k < N; t++) {
    const i = Math.floor(rnd() * p.n)
    // juntam mais onde a onda de vento (um seno lento ao longo da pista) é alta
    if (rnd() > 0.35 + 0.65 * Math.max(0, Math.sin(i / 37))) continue
    const lado = rnd() < 0.5 ? -1 : 1, d = p.meia + 1.3 + rnd() * (p.muro - p.meia + 6)
    const q = pontoLateral(p, i, lado * d)
    const dentro = d < p.muro
    if (!dentro && !longeDaPista(p, q.x, q.y, p.muro + 0.5)) continue
    const h = dentro ? p.z[i] + 0.025 : alt(q.x, q.y) + 0.04
    o.position.set(q.x, h, -q.y); o.rotation.set((rnd() - 0.5) * 0.3, rnd() * 6.3, (rnd() - 0.5) * 0.3); o.scale.setScalar(0.7 + rnd() * 0.8)
    o.updateMatrix(); m.setMatrixAt(k, o.matrix)
    m.setColorAt(k, cor.setHex(cores[Math.floor(rnd() * cores.length)]))
    k++
  }
  m.count = k
  s.add(m)
}

/** Canteiros de flores na primavera: tufos coloridos atrás do muro, nas retas. */
function canteiros(s: Scene, p: Pista, alt: Altura, evitar: Livre, ocupados: { x: number; y: number; r: number }[]) {
  const rnd = sorteio(53 + p.n), C = Math.max(8, Math.round(p.comprimento / 1000 * ESTACAO3D.canteirosPorKm)), porCanteiro = 40
  const m = new InstancedMesh(new IcosahedronGeometry(0.13, 0), new MeshLambertMaterial({ flatShading: true }), C * porCanteiro)
  const cores = [[0xf472b6, 0xfbcfe8], [0xfacc15, 0xfef08a], [0xffffff, 0xf1f5f9], [0xa78bfa, 0xddd6fe], [0xef4444, 0xfca5a5]]
  const o = new Object3D(), cor = new Color()
  let k = 0, feitos = 0
  for (let t = 0; t < C * 8 && feitos < C; t++) {
    const i = Math.floor(rnd() * p.n)
    if (Math.abs(p.k[i]) > 1 / 300) continue // nas retas, onde se vê de passagem
    const lado = rnd() < 0.5 ? -1 : 1, q = pontoLateral(p, i, lado * (p.muro + 2.5 + rnd() * 5))
    if (evitar(q.x, q.y) || !longeDaPista(p, q.x, q.y, p.muro + 1.5)) continue
    const [a, b] = cores[Math.floor(rnd() * cores.length)], r = p.rumo[i]
    for (let f = 0; f < porCanteiro; f++) {
      const u = (rnd() - 0.5) * 6, v = (rnd() - 0.5) * 1.6
      const x = q.x + Math.cos(r) * u - Math.sin(r) * v, y = q.y + Math.sin(r) * u + Math.cos(r) * v
      o.position.set(x, alt(x, y) + 0.12 + rnd() * 0.2, -y); o.rotation.set(rnd(), rnd(), rnd()); o.scale.setScalar(0.7 + rnd() * 0.7)
      o.updateMatrix(); m.setMatrixAt(k, o.matrix); m.setColorAt(k, cor.setHex(rnd() < 0.7 ? a : b)); k++
    }
    ocupados.push({ x: q.x, y: q.y, r: 4 })
    feitos++
  }
  m.count = k
  s.add(m)
}

// ── o que cai do céu ──────────────────────────────────────────────────────────

export type Queda = "chuva" | "neve" | "folhas" | "petalas"

export const QUEDA: Record<Queda, { n: number; caixa: [number, number]; vel: number; balanco: number; tam: number }> = {
  chuva: { n: 2400, caixa: [32, 16], vel: 19, balanco: 0, tam: 0 },
  neve: { n: 2600, caixa: [36, 18], vel: 1.4, balanco: 0.7, tam: 0.26 },
  folhas: { n: 140, caixa: [34, 14], vel: 0.9, balanco: 1.4, tam: 0.28 },
  petalas: { n: 220, caixa: [34, 14], vel: 0.7, balanco: 1.1, tam: 0.14 },
}

/** O que cai no clima (a chuva e a neve; sem elas, folhas no outono e pétalas na primavera). */
export function quedaDo(c: Clima): Queda | null {
  if (c.tempo === "chuva" || c.tempo === "neve") return c.tempo
  if (c.estacao === "outono") return "folhas"
  if (c.estacao === "primavera") return "petalas"
  return null
}

function texFloco(): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = cv.height = 32
  const x = cv.getContext("2d")!, g = x.createRadialGradient(16, 16, 0, 16, 16, 16)
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.5, "rgba(255,255,255,.7)"); g.addColorStop(1, "rgba(255,255,255,0)")
  x.fillStyle = g; x.fillRect(0, 0, 32, 32)
  return new CanvasTexture(cv)
}

/**
 * A chuva de verdade (estudo 22, frente 6; dono, 26/12: "chuva de vdd, não aquele png" e "faróis
 * que iluminam e passam pela chuva com aquela sensação"). Antes eram 2400 linhas de 1 px mexidas
 * na CPU; agora cada gota é um risco (dois triângulos) que o vertex shader põe na caixa em volta da
 * câmera, deita pela velocidade da gota menos a da câmera (a 200 km/h o risco quase deita na
 * direção do carro: é isso que vende a velocidade) e acende quando cai dentro do facho de um dos
 * `focos` faróis mais perto. Zero conta por gota na CPU, uma chamada de desenho.
 *
 * `n` riscos no gráfico normal; no Leve `leve` (2000 triângulos: com os riscos das luzes, o mesmo
 * tanto de primitivas das 2400 linhas de antes). `caixa`: meia largura e meia altura (m). `exposicao`: s de "obturador" (o
 * comprimento do risco é a velocidade relativa vezes isso, até `maxRisco` m). `perto`: m em volta
 * do olho sem gota (de dentro, `pertoDentro`: a chuva não atravessa o vidro).
 */
export const CHUVA3D = {
  n: 4200, leve: 1000, caixa: [24, 12] as const, exposicao: 0.022, maxRisco: 2.2,
  perto: 0.6, pertoDentro: 1.6, largura: 0.0035, focos: 4,
  /** Cor e opacidade da gota sem luz, de dia e de noite (de noite ela some no escuro e o farol a acende). */
  dia: { cor: [0.78, 0.82, 0.87], alfa: 0.36 }, noite: { cor: [0.42, 0.47, 0.56], alfa: 0.16 },
}

const VERT_CHUVA = /* glsl */ `
  attribute vec4 aSemente;
  uniform vec3 uCaixa;
  uniform vec3 uDesloc;
  uniform vec3 uVelRel;
  uniform float uPerto;
  uniform float uLargura;
  uniform float uExpo;
  uniform float uMaxRisco;
  uniform vec3 uCor;
  uniform float uAlfa;
  uniform vec3 uFocoPos[${CHUVA3D.focos}];
  uniform vec3 uFocoDir[${CHUVA3D.focos}];
  uniform vec3 uFocoCor[${CHUVA3D.focos}];
  varying vec3 vCor;
  varying float vAlfa;
  varying vec2 vQ;
  void main() {
    vec3 c2 = 2.0 * uCaixa;
    // 7 velocidades de queda (0,85 a 1,15): múltiplos de 1/20, e a queda acumulada dá a volta em
    // 20 caixas, então nenhuma gota pula quando ela dá a volta
    float fator = 0.85 + 0.05 * floor(aSemente.w * 7.0);
    vec3 bruto = aSemente.xyz * c2 + vec3(uDesloc.x, -uDesloc.y * fator, uDesloc.z);
    vec3 p = mod(bruto - cameraPosition + uCaixa, c2) - uCaixa + cameraPosition;
    vec3 rel = p - cameraPosition;
    float dist = length(rel);
    vec3 cauda = uVelRel * uExpo;
    float lc = length(cauda);
    if (lc > uMaxRisco) cauda *= uMaxRisco / lc;
    vec3 lado = cross(cauda, rel);
    float ll = length(lado);
    lado = ll > 1e-5 ? lado / ll : vec3(1.0, 0.0, 0.0);
    // ~1 px de largura perto e longe (mais fino que isso pisca)
    float larg = uLargura * (1.0 + dist * 0.25);
    vec3 w = p - cauda * position.y + lado * position.x * larg;
    // a gota dentro do facho de um farol acende (luz caindo com a distância, como o facho)
    vec3 luz = vec3(0.0);
    for (int i = 0; i < ${CHUVA3D.focos}; i++) {
      vec3 d = p - uFocoPos[i];
      float dd = length(d) + 1e-3;
      float cone = smoothstep(0.86, 0.97, dot(d / dd, uFocoDir[i]));
      luz += uFocoCor[i] * cone / (1.0 + 0.012 * dd * dd);
    }
    float some = smoothstep(uPerto, uPerto + 0.8, dist) * (1.0 - smoothstep(uCaixa.x * 0.7, uCaixa.x, dist));
    // a Tatarchuk (2006): a chuva certa fica fraca demais; puxar o aceso para o branco, como no cinema
    vCor = uCor + luz * 2.4;
    vAlfa = (uAlfa + min(1.0, dot(luz, vec3(0.4))) * 0.85) * some;
    vQ = position.xy;
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
  }
`
const FRAG_CHUVA = /* glsl */ `
  varying vec3 vCor;
  varying float vAlfa;
  varying vec2 vQ;
  void main() {
    float a = vAlfa * (1.0 - vQ.x * vQ.x) * (1.0 - 0.65 * vQ.y);
    if (a < 0.004) discard;
    gl_FragColor = vec4(min(vCor, vec3(1.0)), a);
    ${SAIDA_CRUA}
  }
`

/** O material e a malha da chuva em riscos (uma chamada); `n` gotas, sementes fixas. */
export function malhaDaChuva(n: number, escuro: boolean): Mesh {
  const g = new InstancedBufferGeometry()
  g.setAttribute("position", new Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3))
  g.setIndex([0, 2, 1, 1, 2, 3])
  const sem = new Float32Array(n * 4)
  const r = sorteio(4242)
  for (let k = 0; k < sem.length; k++) sem[k] = r()
  g.setAttribute("aSemente", new InstancedBufferAttribute(sem, 4))
  g.instanceCount = n
  const C = CHUVA3D, tom = escuro ? C.noite : C.dia
  const focos = () => Array.from({ length: C.focos }, () => new Vector3())
  const mat = new ShaderMaterial({
    vertexShader: VERT_CHUVA, fragmentShader: FRAG_CHUVA, transparent: true, depthWrite: false, side: DoubleSide,
    uniforms: {
      uCaixa: { value: new Vector3(C.caixa[0], C.caixa[1], C.caixa[0]) }, uDesloc: { value: new Vector3() }, uVelRel: { value: new Vector3(0, -QUEDA.chuva.vel, 0) },
      uPerto: { value: C.perto }, uLargura: { value: C.largura }, uExpo: { value: C.exposicao }, uMaxRisco: { value: C.maxRisco },
      uCor: { value: new Vector3(...tom.cor) }, uAlfa: { value: tom.alfa },
      uFocoPos: { value: focos() }, uFocoDir: { value: focos() }, uFocoCor: { value: focos() },
    },
  })
  const m = new Mesh(g, mat)
  m.frustumCulled = false
  return m
}

/**
 * As partículas numa caixa em volta da câmera: quem sai por um lado volta pelo outro (a chuva
 * não acaba nunca e não custa mais numa pista longa). A chuva são riscos no shader (`malhaDaChuva`);
 * o resto, pontos que balançam ao cair.
 */
export class Precipitacao {
  readonly obj: Mesh | Points
  private readonly tipo: Queda
  private readonly pos: Float32Array
  private readonly fase: Float32Array
  private t = 0
  private iniciou = false
  /** A chuva: quantas gotas no total, a queda e o vento acumulados e a velocidade da câmera (m/s, suavizada). */
  private readonly nChuva: number
  private readonly desloc = new Vector3()
  private readonly velCam = new Vector3()
  private readonly camAntes = new Vector3()
  private temCam = false
  /** De dentro do carro: a caixa começa depois do vidro (render3d liga junto com a cabine). */
  dentro = false

  constructor(s: Scene, tipo: Queda, escuro = false, leve = false) {
    this.tipo = tipo
    const d = QUEDA[tipo], n = d.n
    if (tipo === "chuva") {
      this.nChuva = leve ? CHUVA3D.leve : CHUVA3D.n
      this.pos = new Float32Array(0); this.fase = new Float32Array(0)
      this.obj = malhaDaChuva(this.nChuva, escuro)
      s.add(this.obj)
      return
    }
    this.nChuva = 0
    this.fase = new Float32Array(n).map(() => Math.random() * 6.3)
    const g = new BufferGeometry()
    this.pos = new Float32Array(n * 3)
    g.setAttribute("position", new BufferAttribute(this.pos, 3).setUsage(DynamicDrawUsage))
    const cores = new Float32Array(n * 3), cor = new Color()
    const paleta = tipo === "folhas" ? [0xc2410c, 0xea580c, 0xd97706, 0xb45309] : tipo === "petalas" ? [0xf9a8d4, 0xfbcfe8, 0xfce7f3] : [0xffffff]
    for (let k = 0; k < n; k++) cor.setHex(paleta[k % paleta.length]).toArray(cores, k * 3)
    g.setAttribute("color", new BufferAttribute(cores, 3))
    this.obj = new Points(g, new PointsMaterial({ size: d.tam, map: texFloco(), vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true, opacity: tipo === "neve" ? 0.95 : 0.9 }))
    this.obj.frustumCulled = false
    s.add(this.obj)
  }

  /**
   * Os faróis que acendem a chuva (no máximo CHUVA3D.focos; os outros apagados): posição, direção
   * (unitária) e cor já com a força. Só na chuva.
   */
  focar(k: number, px: number, py: number, pz: number, dx: number, dy: number, dz: number, r: number, g: number, b: number) {
    if (this.tipo !== "chuva" || k >= CHUVA3D.focos) return
    const u = (this.obj.material as ShaderMaterial).uniforms
    ;(u.uFocoPos.value as Vector3[])[k].set(px, py, pz)
    ;(u.uFocoDir.value as Vector3[])[k].set(dx, dy, dz)
    ;(u.uFocoCor.value as Vector3[])[k].set(r, g, b)
  }

  /** Apaga os faróis da chuva a partir do `k` (os que não acharam carro neste quadro). */
  apagarFocos(k = 0) {
    if (this.tipo !== "chuva") return
    const cor = (this.obj.material as ShaderMaterial).uniforms.uFocoCor.value as Vector3[]
    for (let j = k; j < cor.length; j++) cor[j].set(0, 0, 0)
  }

  /** Espalha na caixa em volta de `cam` (na primeira vez e depois de um resgate longe). */
  private espalhar(cam: Vector3) {
    const d = QUEDA[this.tipo], [L, A] = d.caixa, n = d.n
    for (let k = 0; k < n; k++) {
      const o = k * 3
      this.pos[o] = cam.x + (Math.random() * 2 - 1) * L
      this.pos[o + 1] = cam.y + (Math.random() * 2 - 1) * A
      this.pos[o + 2] = cam.z + (Math.random() * 2 - 1) * L
    }
  }

  /**
   * Um quadro: cai, balança, o vento empurra (física: x, y no plano; aqui x, -z) e quem sai
   * da caixa volta do outro lado. `forca` (0..1) diz quanto cai (a chuva aperta e alivia);
   * `cai` (0..1) tira gotas no "Vai chover" (0: seco, nenhuma).
   */
  atualizar(dt: number, cam: Vector3, ar: { x: number; y: number }, forca: number, cai = 1) {
    if (this.tipo === "chuva") { this.chover(dt, cam, ar, forca, cai); return }
    const d = QUEDA[this.tipo], [L, A] = d.caixa, n = d.n, P = this.pos
    if (!this.iniciou || Math.abs(P[1] - cam.y) > A * 3 || Math.abs(P[0] - cam.x) > L * 4) { this.espalhar(cam); this.iniciou = true }
    this.t += dt
    const vivos = Math.round(n * (0.3 + 0.7 * Math.min(1, Math.max(0, forca))) * Math.min(1, Math.max(0, cai)))
    const vx = ar.x * 0.35, vz = -ar.y * 0.35
    for (let k = 0; k < vivos; k++) {
      const o = k * 3, f = this.fase[k]
      const bal = d.balanco ? Math.sin(this.t * 1.3 + f) * d.balanco : 0
      P[o] += (vx + bal) * dt
      P[o + 1] -= d.vel * (0.7 + 0.6 * ((f * 7) % 1)) * dt
      P[o + 2] += (vz + (d.balanco ? Math.cos(this.t * 1.1 + f * 1.7) * d.balanco * 0.6 : 0)) * dt
      // de volta para a caixa
      if (P[o + 1] < cam.y - A) P[o + 1] += 2 * A
      else if (P[o + 1] > cam.y + A) P[o + 1] -= 2 * A
      if (P[o] < cam.x - L) P[o] += 2 * L
      else if (P[o] > cam.x + L) P[o] -= 2 * L
      if (P[o + 2] < cam.z - L) P[o + 2] += 2 * L
      else if (P[o + 2] > cam.z + L) P[o + 2] -= 2 * L
    }
    this.obj.geometry.setDrawRange(0, vivos)
    // só sobe para a placa de vídeo o trecho vivo (na chuva fraca, ~70% do buffer fica parado)
    const pos = this.obj.geometry.getAttribute("position") as BufferAttribute
    pos.clearUpdateRanges(); pos.addUpdateRange(0, vivos * 3)
    pos.needsUpdate = true
  }

  /**
   * A chuva em riscos: só uniforms. A queda e o vento acumulam aqui (com a volta na caixa, sem
   * perder precisão com o tempo) e a velocidade da câmera sai da diferença de posição, suavizada
   * (um resgate ou a troca de câmera que pula dezenas de metros não vira um risco gigante).
   */
  private chover(dt: number, cam: Vector3, ar: { x: number; y: number }, forca: number, cai: number) {
    const C = CHUVA3D, u = (this.obj.material as ShaderMaterial).uniforms, vel = QUEDA.chuva.vel
    const vivos = Math.round(this.nChuva * (0.3 + 0.7 * Math.min(1, Math.max(0, forca))) * Math.min(1, Math.max(0, cai)))
    ;(this.obj.geometry as InstancedBufferGeometry).instanceCount = vivos
    const vx = ar.x * 0.5, vz = -ar.y * 0.5, L2 = 2 * C.caixa[0], A2 = 2 * C.caixa[1]
    const d = this.desloc
    d.x = (d.x + vx * dt) % L2; d.z = (d.z + vz * dt) % L2
    d.y = (d.y + vel * dt) % (20 * A2)
    if (this.temCam && dt > 0) {
      const ix = (cam.x - this.camAntes.x) / dt, iy = (cam.y - this.camAntes.y) / dt, iz = (cam.z - this.camAntes.z) / dt
      if (ix * ix + iy * iy + iz * iz < 120 * 120) { const k = Math.min(1, dt * 12); this.velCam.x += (ix - this.velCam.x) * k; this.velCam.y += (iy - this.velCam.y) * k; this.velCam.z += (iz - this.velCam.z) * k }
    }
    this.camAntes.copy(cam); this.temCam = true
    ;(u.uDesloc.value as Vector3).copy(d)
    ;(u.uVelRel.value as Vector3).set(vx - this.velCam.x, -vel - this.velCam.y, vz - this.velCam.z)
    u.uPerto.value = this.dentro ? C.pertoDentro : C.perto
  }

  destruir() {
    this.obj.geometry.dispose()
    const m = this.obj.material as PointsMaterial | ShaderMaterial
    if (m instanceof PointsMaterial && m.map) m.map.dispose()
    m.dispose()
  }
}
