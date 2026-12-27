// AutoDash V4 — a rede do socorro (dono, 24/12: "quero que o guincho seja um carro de verdade,
// realmente tenha um lugar para levar a gente, toda a ambientação possível"). Três coisas que o
// caminhão do guincho (guincho3d.ts) usa, calculadas uma vez por pista:
//
// - a **faixa de serviço**: a estradinha de terra batida por fora do muro, dos dois lados. Ela
//   passa por trás das garagens e desvia do que o cenário já pôs lá (arquibancada, prédios);
// - os **portões de serviço** no muro, a cada ~`portao` m, por onde o caminhão entra na pista
//   (fechados, o muro da física segue lá: o carro bate no portão como bate no muro);
// - o **posto do guincho**: um galpão com dois portões de enrolar, pátio, a placa "SOCORRO", luz
//   e um segundo caminhão parado, perto da saída do box e por fora do muro.
//
// Tudo é só desenho e geometria: a física da pista não muda.
import { AdditiveBlending, BoxGeometry, BufferGeometry, CanvasTexture, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Quaternion, Vector3 } from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { pintarVertices } from "./feicao"
import { type Pista, pontoLateral } from "./pista"
import { muroDoLado, naFrenteDasGaragens, portaDasGaragens } from "./pit"

export const SOCORRO = {
  /** m além do muro até o meio da faixa de serviço, e a meia largura dela. */
  fora: 4.4, meiaFaixa: 1.9,
  /** m da porta das garagens até o fundo delas (garagens3d.ts GARAGEM_3D.fundo) e a folga atrás. */
  fundoGaragem: 9, folgaGaragem: 3,
  /** m entre os portões de um mesmo lado, e o vão de cada um (o caminhão entra em diagonal). */
  portao: 80, vao: 11,
  /** Altura (m) das folhas do portão (o muro de 0,9 m e a tela até 3,5 m). */
  altoPortao: 3.4,
  /** m livres da linha de chegada (a largada, a bandeirada e o fiscal dela) sem portão. */
  semPortaoNaLinha: 45,
  /** O galpão (m): largura ao longo da pista, fundo, altura do beiral, e quanto o pátio tem até a fachada. */
  galpao: { largo: 21, fundo: 14, alto: 6.4, patio: 14, porta: 5.6, altoPorta: 4.8, baia: 4.8 },
  /** Raio (m) da curva do caminhão saindo da faixa para a porta do galpão. */
  raioEntrada: 9,
}

/** Um portão de serviço: a amostra do meio, o s (m) e o lado. */
export interface Portao { i: number; s: number; lado: 1 | -1 }

/**
 * O posto do guincho. No quadro do galpão (`origem` no meio da faixa, girado `giro` no Three): X
 * ao longo da pista (`dirX` é o sentido da corrida), Z para longe dela (a fachada em `Z = patio`).
 */
export interface Posto {
  i: number; s: number; lado: 1 | -1
  origem: { x: number; y: number }; giro: number; dirX: 1 | -1
  /** Altura do chão (m) do pátio. */
  alto: number
  /** X da baia por onde o caminhão do socorro entra, e o da outra (o caminhão de reserva na frente). */
  trabalho: number; reserva: number
}

/** A faixa, os portões e o posto de uma pista. */
export interface Rede {
  /** Afastamento (m, sem sinal) do meio da faixa em cada amostra, de cada lado (NaN: sem faixa ali). */
  faixa: { [-1]: Float64Array; [1]: Float64Array }
  portoes: Portao[]
  posto: Posto | null
  /** Amostras do muro que são vão de portão (o muro e a tela do desenho param ali). */
  vaos: { [-1]: Uint8Array; [1]: Uint8Array }
  /** O ponto (x, y) cai na faixa, no posto ou no pátio (o resto do cenário não nasce ali). */
  ocupa: (x: number, y: number) => boolean
}

// ── perto da pista: uma grade das amostras (a busca é local) ──────────────────

const CELULA = 25
export interface Grade { p: Pista; celulas: Map<number, number[]> }
const chave = (ix: number, iy: number) => (ix + 4096) * 8192 + (iy + 4096)

export function gradeDaPista(p: Pista): Grade {
  const celulas = new Map<number, number[]>()
  for (let i = 0; i < p.n; i++) {
    const k = chave(Math.floor(p.x[i] / CELULA), Math.floor(p.y[i] / CELULA))
    let l = celulas.get(k)
    if (!l) { l = []; celulas.set(k, l) }
    l.push(i)
  }
  return { p, celulas }
}

/** Alguma amostra da linha central está a menos de `r` m de (x, y)? */
export function pertoDaPista(g: Grade, x: number, y: number, r: number): boolean {
  const p = g.p, n = Math.ceil(r / CELULA), ix = Math.floor(x / CELULA), iy = Math.floor(y / CELULA), r2 = r * r
  for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) {
    const l = g.celulas.get(chave(ix + a, iy + b))
    if (l) for (const i of l) if ((p.x[i] - x) ** 2 + (p.y[i] - y) ** 2 < r2) return true
  }
  return false
}

// ── a faixa de serviço ───────────────────────────────────────────────────────

const LADOS = [-1, 1] as const
const idx = (p: Pista, i: number) => ((i % p.n) + p.n) % p.n

/** O mínimo da faixa num lado: o muro (recuado nas garagens) mais `fora`, e atrás das garagens. */
function baseDaFaixa(p: Pista, i: number, lado: 1 | -1): number {
  const S = SOCORRO, s = i * (p.comprimento / p.n)
  let d = muroDoLado(p, s, lado) + S.fora
  if (p.pit && naFrenteDasGaragens(p.pit, s, lado, 8)) d = Math.max(d, portaDasGaragens(p) + S.fundoGaragem + S.folgaGaragem + S.meiaFaixa)
  return d
}

/**
 * O afastamento da faixa em cada amostra: a base e, onde o cenário ocupa o chão (`ocupa`) ou a
 * faixa cairia em cima de outro trecho da pista, mais para fora, até 24 m. Depois ela é alisada
 * (o caminhão não dá zigue-zague). NaN onde não cabe.
 */
function faixaDoLado(p: Pista, g: Grade, lado: 1 | -1, ocupa: (x: number, y: number) => boolean): Float64Array {
  const S = SOCORRO, N = p.n, PULO = 3, bruta = new Float64Array(N).fill(NaN)
  const cabe = (i: number, d: number) => {
    for (const e of [-S.meiaFaixa, 0, S.meiaFaixa]) {
      const q = pontoLateral(p, i, lado * (d + e))
      if (ocupa(q.x, q.y) || pertoDaPista(g, q.x, q.y, p.muro + 1.6)) return false
    }
    return true
  }
  for (let i = 0; i < N; i += PULO) {
    const b = baseDaFaixa(p, i, lado)
    for (let d = b; d <= b + 24; d += 1.5) if (cabe(i, d)) { bruta[i] = d; break }
  }
  // o máximo em ±25 m (desvia com folga) e a média em ±15 m (sem quina)
  const max = new Float64Array(N).fill(NaN), out = new Float64Array(N).fill(NaN)
  const W = Math.round(25 / (p.comprimento / N)), M = Math.round(15 / (p.comprimento / N))
  for (let i = 0; i < N; i += PULO) {
    let m = -Infinity, buraco = false
    for (let o = -W; o <= W; o += PULO) {
      const v = bruta[idx(p, Math.round((i + o) / PULO) * PULO)]
      if (Number.isNaN(v)) { if (Math.abs(o) <= 6) buraco = true } else m = Math.max(m, v)
    }
    max[i] = buraco || m === -Infinity ? NaN : m
  }
  for (let i = 0; i < N; i += PULO) {
    let soma = 0, k = 0, buraco = false
    for (let o = -M; o <= M; o += PULO) {
      const v = max[idx(p, Math.round((i + o) / PULO) * PULO)]
      if (Number.isNaN(v)) buraco = true; else { soma += v; k++ }
    }
    out[i] = buraco ? NaN : soma / k
  }
  // entre as amostras calculadas, em linha reta
  for (let i = 0; i < N; i++) {
    if (i % PULO === 0) continue
    const a = Math.floor(i / PULO) * PULO, b = idx(p, a + PULO), u = (i - a) / PULO
    out[i] = out[a] + (out[b] - out[a]) * u
  }
  return out
}

// ── os portões ───────────────────────────────────────────────────────────────

function portoesDa(p: Pista, faixa: Rede["faixa"]): Portao[] {
  const S = SOCORRO, passo = p.comprimento / p.n, L = p.comprimento, lista: Portao[] = []
  const meio = Math.ceil(S.vao / 2 / passo) + 6
  for (const lado of LADOS) {
    for (let s = S.semPortaoNaLinha; s < L - S.semPortaoNaLinha; s += S.portao) {
      // procura em volta de s um lugar bom (reta ou curva aberta, faixa colada no muro)
      let achou = -1
      for (let o = 0; o < S.portao * 0.4 && achou < 0; o += 3) for (const sg of [1, -1]) {
        const i = idx(p, Math.round((s + sg * o) / passo))
        if (achou >= 0 || i * passo < S.semPortaoNaLinha || i * passo > L - S.semPortaoNaLinha) continue
        if (p.pit && lado === p.pit.lado && i * passo > p.pit.entra - 40 && i * passo < p.pit.sai + 40) continue
        let bom = true
        for (let k = -meio; k <= meio && bom; k++) {
          const j = idx(p, i + k), f = faixa[lado][j]
          if (Number.isNaN(f) || f > baseDaFaixa(p, j, lado) + 0.5 || Math.abs(p.k[j]) > 1 / 140) bom = false
        }
        if (bom) achou = i
      }
      if (achou >= 0 && !lista.some((g) => g.lado === lado && Math.abs(g.i - achou) * passo < S.portao * 0.5)) lista.push({ i: achou, s: achou * passo, lado })
    }
  }
  return lista
}

// ── o posto ──────────────────────────────────────────────────────────────────

/** Do quadro do galpão (X ao longo, Z para fora) para a física. */
export function noPosto(q: Posto, X: number, Z: number): { x: number; y: number } {
  const a = q.giro, ox = q.origem.x, oz = -q.origem.y
  return { x: ox + X * Math.cos(a) + Z * Math.sin(a), y: -(oz - X * Math.sin(a) + Z * Math.cos(a)) }
}
/** O rumo (física) de quem olha para o +Z do galpão (para o fundo) e para o +X. */
export const rumoParaDentro = (q: Posto) => Math.atan2(-Math.cos(q.giro), Math.sin(q.giro))
export const rumoAoLongo = (q: Posto) => Math.atan2(Math.sin(q.giro), Math.cos(q.giro))

/** O retângulo que o posto ocupa no quadro dele (o pátio, o galpão e as sobras). */
function areaDoPosto() {
  const G = SOCORRO.galpao
  return { x0: -G.largo / 2 - 6, x1: G.largo / 2 + 6, z0: SOCORRO.meiaFaixa + 0.4, z1: G.patio + G.fundo + 2 }
}

function montarPostoEm(p: Pista, i: number, lado: 1 | -1, faixa: number, alto: number): Posto {
  const o = pontoLateral(p, i, lado * faixa), h = p.rumo[i]
  // rotation.y = rumo (o +x local na direção da corrida) e, do lado esquerdo, meia volta: o +Z
  // local aponta sempre para longe da pista
  const giro = h + (lado > 0 ? Math.PI : 0), dirX = (lado < 0 ? 1 : -1) as 1 | -1
  const b = SOCORRO.galpao.baia
  return { i, s: i * (p.comprimento / p.n), lado, origem: o, giro, dirX, alto, trabalho: -dirX * b, reserva: dirX * b }
}

/**
 * Onde fica o posto: logo depois da saída do box, do lado dele, por fora do muro; sem pit lane,
 * depois da linha. A faixa tem de estar colada no muro em volta (sem desvio), a pista reta, e o
 * pátio e o galpão inteiros fora de tudo (`ocupa`) e longe de outro trecho da pista.
 */
function acharPosto(p: Pista, g: Grade, faixa: Rede["faixa"], ocupa: (x: number, y: number) => boolean, alt: (x: number, y: number) => number): Posto | null {
  const passo = p.comprimento / p.n, L = p.comprimento, A = areaDoPosto()
  const ini = p.pit ? p.pit.sai + 25 : 80
  const lados: (1 | -1)[] = p.pit ? [p.pit.lado, -p.pit.lado as 1 | -1] : [-1, 1]
  for (const lado of lados) {
    for (let s = ini; s < Math.min(L - 60, ini + 900); s += 6) {
      const i = idx(p, Math.round(s / passo))
      let bom = true
      for (let k = -50; k <= 50 && bom; k += 2) {
        const j = idx(p, i + Math.round(k / passo)), f = faixa[lado][j]
        if (Number.isNaN(f) || f > baseDaFaixa(p, j, lado) + 0.5 || Math.abs(p.k[j]) > 1 / 400) bom = false
      }
      if (!bom) continue
      const q = montarPostoEm(p, i, lado, faixa[lado][i], 0)
      for (let X = A.x0; X <= A.x1 && bom; X += 3) for (let Z = A.z0; Z <= A.z1 && bom; Z += 3) {
        const w = noPosto(q, X, Z)
        if (ocupa(w.x, w.y) || pertoDaPista(g, w.x, w.y, p.muro + 3.5)) bom = false
      }
      if (!bom) continue
      const c = noPosto(q, 0, A.z1 / 2)
      q.alto = alt(c.x, c.y)
      return q
    }
  }
  return null
}

/**
 * A rede do socorro de uma pista. `ocupa` é o que o cenário já pôs no chão (cenario.ts `evitar`
 * e as garagens); `alt`, a altura do terreno. Fora dos circuitos (`circuito` false: a reta de
 * arrancada, a rodovia) só a faixa: sem portão nem posto, o caminhão vem e vai pela própria pista.
 */
export function redeDeSocorro(p: Pista, ocupa: (x: number, y: number) => boolean = () => false, alt: (x: number, y: number) => number = () => 0, circuito = true): Rede {
  const g = gradeDaPista(p)
  const faixa = { [-1]: faixaDoLado(p, g, -1, ocupa), [1]: faixaDoLado(p, g, 1, ocupa) } as Rede["faixa"]
  const portoes = circuito ? portoesDa(p, faixa) : []
  const posto = circuito ? acharPosto(p, g, faixa, ocupa, alt) : null
  const vaos = { [-1]: new Uint8Array(p.n), [1]: new Uint8Array(p.n) } as Rede["vaos"]
  const passo = p.comprimento / p.n, meio = Math.round(SOCORRO.vao / 2 / passo)
  for (const pt of portoes) for (let k = -meio; k <= meio; k++) vaos[pt.lado][idx(p, pt.i + k)] = 1
  // o que a rede ocupa: a faixa (por amostra, pelo afastamento) e o retângulo do posto
  const A = areaDoPosto()
  const ocupaRede = (x: number, y: number) => {
    if (posto) {
      const a = posto.giro, dx = x - posto.origem.x, dz = -y + posto.origem.y
      const X = dx * Math.cos(a) - dz * Math.sin(a), Z = dx * Math.sin(a) + dz * Math.cos(a)
      if (X > A.x0 - 2 && X < A.x1 + 2 && Z > -SOCORRO.meiaFaixa - 1 && Z < A.z1 + 2) return true
    }
    // na faixa: perto de uma amostra, com o afastamento lateral dentro dela
    const ix = Math.floor(x / CELULA), iy = Math.floor(y / CELULA)
    let melhor = -1, d2 = Infinity
    const n = Math.ceil((p.muro + 30) / CELULA)
    for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) {
      const l = g.celulas.get(chave(ix + a, iy + b))
      if (l) for (const i of l) { const d = (p.x[i] - x) ** 2 + (p.y[i] - y) ** 2; if (d < d2) { d2 = d; melhor = i } }
    }
    if (melhor < 0) return false
    const h = p.rumo[melhor], lat = -(x - p.x[melhor]) * Math.sin(h) + (y - p.y[melhor]) * Math.cos(h)
    const f = faixa[lat > 0 ? 1 : -1][melhor]
    return !Number.isNaN(f) && Math.abs(Math.abs(lat) - f) < SOCORRO.meiaFaixa + 1.2
  }
  return { faixa, portoes, posto, vaos, ocupa: ocupaRede }
}

/** A amostra `i` do muro do lado `lado` é vão de portão (ali o muro e a tela do desenho param)? */
export const noVao = (r: Rede, i: number, lado: number) => r.vaos[lado > 0 ? 1 : -1][i] === 1

/** O ponto (física) do meio da faixa na amostra i, do lado `lado` (null sem faixa). */
export function naFaixa(p: Pista, r: Rede, i: number, lado: 1 | -1): { x: number; y: number } | null {
  const f = r.faixa[lado][idx(p, i)]
  return Number.isNaN(f) ? null : pontoLateral(p, i, lado * f)
}

// ── o desenho ────────────────────────────────────────────────────────────────

/** Um bloco de cor no quadro local (cor por vértice, para juntar tudo numa malha). */
export function bloco(w: number, h: number, d: number, x: number, y: number, z: number, cor: number, ry = 0): BufferGeometry {
  const g = new BoxGeometry(w, h, d)
  if (ry) g.rotateY(ry)
  g.translate(x, y, z)
  pintarVertices(g, cor)
  return g
}
export function cilindro(r: number, h: number, x: number, y: number, z: number, cor: number, lados = 10): BufferGeometry {
  const g = new CylinderGeometry(r, r, h, lados).translate(x, y, z)
  pintarVertices(g, cor)
  return g
}
export const juntar = (gs: BufferGeometry[]) => mergeGeometries(gs.map((g) => (g.index ? g.toNonIndexed() : g)))!

const COR_POSTO = {
  concreto: 0xb9bcbf, faixaAmarela: 0xf2c14e, parede: 0xe4e6e8, listra: 0xf97316, telhado: 0x4b5563,
  dentro: 0x3a3d42, piso: 0x55595f, janela: 0x24384d, aco: 0x6b7280, vermelho: 0xb91c1c, preto: 0x1f2328, terra: 0x8a7a63,
}

/** A placa "SOCORRO · GUINCHO 24 h" (uma textura, usada na fachada e no totem). */
function texPlaca(): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = 512; cv.height = 128
  const x = cv.getContext("2d")!
  x.fillStyle = "#f97316"; x.fillRect(0, 0, 512, 128)
  x.fillStyle = "#111827"; x.fillRect(0, 100, 512, 28)
  x.fillStyle = "#ffffff"; x.font = "bold 78px system-ui"; x.textAlign = "center"; x.textBaseline = "middle"
  x.fillText("SOCORRO", 256, 52)
  x.fillStyle = "#fbbf24"; x.font = "bold 20px system-ui"
  x.fillText("GUINCHO · RESGATE DE PISTA 24 h", 256, 115)
  return new CanvasTexture(cv)
}

/** A mancha de luz no chão, à noite (aditiva). */
function texMancha(): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = cv.height = 64
  const x = cv.getContext("2d")!, gr = x.createRadialGradient(32, 32, 0, 32, 32, 32)
  gr.addColorStop(0, "rgba(255,236,200,0.85)"); gr.addColorStop(0.5, "rgba(255,226,180,0.35)"); gr.addColorStop(1, "rgba(255,220,170,0)")
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64)
  return new CanvasTexture(cv)
}

/** O posto na cena: o galpão, as duas portas (a do socorro abre: `abrirPorta`) e as luzes. */
export interface PostoNaCena { grupo: Group; porta: Mesh; outra: Mesh; abrir: (u: number) => void }

/**
 * O galpão com o pátio: duas baias com portão de enrolar (a do socorro e a do caminhão de
 * reserva), a faixa amarela no chão, a placa na fachada e no totem, o poste de luz, cones,
 * tambores e pneus; por dentro, piso, armários e a luz do teto. Quatro chamadas de dia (a malha
 * parada, as portas, as luzes e a placa) e uma a mais à noite (as manchas de luz).
 */
export function montarPosto(q: Posto, escuro: boolean): PostoNaCena {
  const G = SOCORRO.galpao, C = COR_POSTO, gs: BufferGeometry[] = [], luz: BufferGeometry[] = []
  const zF = G.patio, zB = G.patio + G.fundo, meioX = G.largo / 2, A = areaDoPosto()
  // o chão: o pátio de concreto (com a sapata que esconde o desnível do terreno) e a terra batida até a faixa
  gs.push(bloco(A.x1 - A.x0, 1.6, zB + 1 - A.z0, (A.x0 + A.x1) / 2, -0.76, (A.z0 + zB + 1) / 2, C.concreto))
  gs.push(bloco(A.x1 - A.x0, 0.04, A.z0 + 0.2, (A.x0 + A.x1) / 2, 0.02, A.z0 / 2 - 0.1, C.terra))
  // a faixa amarela do caminho até cada baia e a do limite do pátio
  for (const X of [q.trabalho, q.reserva]) for (const s of [-1, 1]) gs.push(bloco(0.15, 0.02, zF - 3, X + s * 1.6, 0.05, (zF + 3) / 2, C.faixaAmarela))
  gs.push(bloco(A.x1 - A.x0 - 1, 0.02, 0.18, (A.x0 + A.x1) / 2, 0.05, A.z0 + 0.6, C.faixaAmarela))
  // as paredes (de 25 cm: têm face de dentro e de fora) e o telhado de duas águas
  const ep = 0.25, P = G.porta
  gs.push(bloco(G.largo, G.alto, ep, 0, G.alto / 2, zB, C.parede))
  for (const s of [-1, 1]) gs.push(bloco(ep, G.alto, G.fundo, s * meioX, G.alto / 2, (zF + zB) / 2, C.parede))
  // a fachada: as colunas entre as portas e a verga em cima delas
  const bordas = [-meioX, q.trabalho - P / 2, q.trabalho + P / 2, q.reserva - P / 2, q.reserva + P / 2, meioX].sort((a, b) => a - b)
  for (let k = 0; k < bordas.length; k += 2) if (bordas[k + 1] - bordas[k] > 0.05) gs.push(bloco(bordas[k + 1] - bordas[k], G.altoPorta, ep, (bordas[k] + bordas[k + 1]) / 2, G.altoPorta / 2, zF, C.parede))
  gs.push(bloco(G.largo, G.alto - G.altoPorta, ep, 0, (G.alto + G.altoPorta) / 2, zF, C.parede))
  // a listra laranja da fachada e dos lados, os batentes amarelos e pretos das portas
  gs.push(bloco(G.largo + 0.04, 0.35, ep + 0.04, 0, G.altoPorta + 0.35, zF, C.listra))
  for (const s of [-1, 1]) gs.push(bloco(ep + 0.04, 0.35, G.fundo, s * meioX, G.altoPorta + 0.35, (zF + zB) / 2, C.listra))
  for (const X of [q.trabalho, q.reserva]) for (const s of [-1, 1]) for (let k = 0; k < 6; k++) gs.push(bloco(0.18, 0.4, ep + 0.06, X + s * (P / 2 + 0.09), 0.2 + k * 0.8, zF, k % 2 ? C.preto : C.faixaAmarela))
  const inc = Math.atan(1.4 / meioX), agua = Math.hypot(meioX, 1.4) + 0.4
  for (const s of [-1, 1]) {
    const t = new BoxGeometry(agua, 0.12, G.fundo + 1.2).translate(-s * agua / 2, 0, 0).rotateZ(s * inc).translate(s * (meioX + 0.3), G.alto + 0.06, (zF + zB) / 2)
    pintarVertices(t, C.telhado); gs.push(t)
  }
  // os oitões (o triângulo do telhado na frente e atrás), em degraus
  for (const z of [zF, zB]) for (let k = 0; k < 4; k++) gs.push(bloco(G.largo * (1 - k / 4), 0.35, ep, 0, G.alto + 0.17 + k * 0.35, z, C.parede))
  // janelas dos lados e a porta de gente
  for (const s of [-1, 1]) for (const z of [zF + 3.5, zF + 7, zF + 10.5]) gs.push(bloco(ep + 0.05, 1.1, 1.8, s * meioX, 3.2, z, C.janela))
  gs.push(bloco(1.0, 2.1, ep + 0.05, q.reserva + q.dirX * (P / 2 + 1.6), 1.05, zF, C.aco))
  // por dentro: piso, armários vermelhos, bancada, pneus e tambores (vê-se pela porta aberta)
  gs.push(bloco(G.largo - 0.5, 0.03, G.fundo - 0.5, 0, 0.03, (zF + zB) / 2, C.piso))
  for (let k = 0; k < 5; k++) gs.push(bloco(1.1, 1.9, 0.55, -meioX + 1.4 + k * 1.2, 0.95, zB - 0.5, C.vermelho))
  gs.push(bloco(3.2, 0.95, 0.8, meioX - 2.2, 0.48, zB - 0.6, C.aco))
  for (let k = 0; k < 4; k++) gs.push(cilindro(0.33, 0.24, meioX - 0.6, 0.14 + k * 0.25, zF + 3, C.preto, 12))
  // a divisória entre as baias (meia parede): de fora a de reserva fica fechada, a do socorro aberta
  gs.push(bloco(0.15, 3, G.fundo - 4, 0, 1.5, zF + 2 + (G.fundo - 4) / 2, C.dentro))
  // no pátio: cones, tambores de óleo e uma pilha de pneus, longe do caminho do caminhão
  const canto = q.dirX * (meioX + 3)
  for (let k = 0; k < 3; k++) gs.push(cilindro(0.29, 0.9, canto + q.dirX * (k % 2) * 0.7, 0.45, zF - 1 - k * 0.65, k === 1 ? 0x1d4ed8 : C.vermelho, 12))
  for (let k = 0; k < 5; k++) { const c = new CylinderGeometry(0.03, 0.2, 0.7, 8).translate(canto - q.dirX * 1.2 + k * 0.1 * q.dirX, 0.35, 4 + k * 1.3); pintarVertices(c, 0xf97316); gs.push(c) }
  for (let k = 0; k < 5; k++) gs.push(cilindro(0.34, 0.25, canto + q.dirX * 1.6, 0.14 + k * 0.26, zF - 1.5, C.preto, 12))
  // o poste de luz e o totem da placa (os dois do lado de lá do caminho)
  const poste = q.dirX * (meioX + 4.5)
  gs.push(cilindro(0.12, 9, poste, 4.5, zF - 4, C.aco, 8), bloco(1.4, 0.12, 0.12, poste - q.dirX * 0.6, 9, zF - 4, C.aco))
  gs.push(bloco(0.25, 4.2, 0.25, poste, 2.1, 3.2, C.aco))
  luz.push(bloco(0.5, 0.12, 0.35, poste - q.dirX * 1.2, 8.92, zF - 4, 0xfff4d6))
  // as luminárias sobre as portas e no teto por dentro
  for (const X of [q.trabalho, q.reserva]) luz.push(bloco(1.2, 0.18, 0.3, X, G.altoPorta + 0.85, zF - 0.25, 0xfff1c9))
  for (const z of [zF + 4, zF + 9]) for (const X of [q.trabalho, q.reserva]) luz.push(bloco(2.4, 0.06, 0.3, X, G.alto - 0.2, z, 0xf2f6ff))
  const grupo = new Group()
  grupo.position.set(q.origem.x, q.alto, -q.origem.y)
  grupo.rotation.y = q.giro
  grupo.add(new Mesh(juntar(gs), new MeshLambertMaterial({ vertexColors: true })))
  grupo.add(new Mesh(juntar(luz), new MeshBasicMaterial({ vertexColors: true })))
  // a placa: na fachada, acima da verga, e no totem (as duas faces)
  const tex = texPlaca()
  const placa = mergeGeometries([
    new PlaneGeometry(7, 1.75).rotateY(Math.PI).translate(0, G.alto - 0.9, zF - ep / 2 - 0.02),
    new PlaneGeometry(3.2, 0.8).rotateY(-Math.PI / 2 * q.dirX).translate(poste - q.dirX * 0.14, 3.6, 3.2),
    new PlaneGeometry(3.2, 0.8).rotateY(Math.PI / 2 * q.dirX).translate(poste + q.dirX * 0.14, 3.6, 3.2),
  ])!
  grupo.add(new Mesh(placa, new MeshLambertMaterial({ map: tex, emissive: 0x331a00 })))
  // as portas de enrolar: painéis com frisos; sobem por trás da verga
  const portaGeo = juntar([bloco(P - 0.1, G.altoPorta, 0.08, 0, G.altoPorta / 2, 0, 0xd4d7db), ...Array.from({ length: 9 }, (_, k) => bloco(P - 0.12, 0.05, 0.11, 0, 0.3 + k * 0.5, 0, 0x9aa0a6))])
  const matPorta = new MeshLambertMaterial({ vertexColors: true })
  const porta = new Mesh(portaGeo, matPorta), outra = new Mesh(portaGeo, matPorta)
  porta.position.set(q.trabalho, 0, zF + 0.25); outra.position.set(q.reserva, 0, zF + 0.25)
  grupo.add(porta, outra)
  if (escuro) {
    const t = texMancha(), m = new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: AdditiveBlending })
    const pocas = mergeGeometries([
      new PlaneGeometry(16, 16).rotateX(-Math.PI / 2).translate(poste - q.dirX * 3, 0.08, zF - 5),
      ...[q.trabalho, q.reserva].map((X) => new PlaneGeometry(7, 6).rotateX(-Math.PI / 2).translate(X, 0.09, zF - 2.5)),
    ])!
    grupo.add(new Mesh(pocas, m))
  }
  grupo.updateMatrixWorld(true)
  const abrir = (u: number) => { porta.position.y = Math.max(0, Math.min(1, u)) * (G.altoPorta - 0.25); porta.updateMatrix() }
  return { grupo, porta, outra, abrir }
}

/**
 * A faixa de serviço desenhada: terra batida dos dois lados, por fora do muro, na altura do
 * terreno (uma malha). Some onde a faixa não cabe.
 */
export function montarFaixa(p: Pista, r: Rede, alt: (x: number, y: number) => number): Mesh {
  const pos: number[] = [], cor: number[] = [], ind: number[] = [], C = SOCORRO
  const a = { r: 0.52, g: 0.47, b: 0.39 }, b = { r: 0.46, g: 0.41, b: 0.34 }
  let v = 0
  for (const lado of LADOS) {
    let antes = false
    for (let i = 0; i <= p.n; i += 2) {
      const f = r.faixa[lado][idx(p, i)]
      if (Number.isNaN(f)) { antes = false; continue }
      for (const e of [-C.meiaFaixa, C.meiaFaixa]) {
        const q = pontoLateral(p, i, lado * (f + e)), t = (i >> 1) % 2 ? a : b
        pos.push(q.x, alt(q.x, q.y) + 0.05, -q.y); cor.push(t.r, t.g, t.b)
      }
      if (antes) ind.push(v - 2, v - 1, v, v - 1, v + 1, v)
      v += 2; antes = true
    }
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new Float32BufferAttribute(pos, 3))
  g.setAttribute("color", new Float32BufferAttribute(cor, 3))
  g.setAttribute("normal", new Float32BufferAttribute(new Float32Array(pos.length).map((_, k) => (k % 3 === 1 ? 1 : 0)), 3))
  g.setIndex(ind)
  return new Mesh(g, new MeshLambertMaterial({ vertexColors: true, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))
}

/** As folhas dos portões na cena: uma InstancedMesh (duas por portão), os batentes e as luzes. */
export interface PortoesNaCena { grupo: Group; abrir: (k: number, u: number) => void }

/**
 * Os portões de serviço: em cada um, dois batentes com a luz âmbar em cima e duas folhas de
 * grade (chapa embaixo, na altura do muro, com a faixa vermelha, e barras até a tela). As folhas
 * abrem para fora da pista, girando no batente. Três chamadas para todos os portões.
 */
export function montarPortoes(p: Pista, r: Rede, baixo?: { cor: number }): PortoesNaCena {
  // `baixo`: nas pistas sem tela (o Centro) e dentro de casa o portão é só a chapa na altura do muro,
  // na cor dele, com os batentes baixos: as folhas de grade de 3,4 m pareciam pedaços de alambrado
  // soltos no meio da rua e do quarto (dono, 27/12: "o centro não deveria ter grades")
  const S = SOCORRO, w = S.vao / 2 - 0.08, H = baixo ? 0.9 : S.altoPortao, folha: BufferGeometry[] = []
  folha.push(bloco(w, 0.88, baixo ? 0.16 : 0.05, w / 2, 0.46, 0, baixo ? baixo.cor : 0xe5e7eb), bloco(w, 0.22, baixo ? 0.18 : 0.06, w / 2, 0.55, 0, 0xc81e1e))
  if (!baixo) {
    for (const y of [0.92, 2.1, H - 0.04]) folha.push(bloco(w, 0.07, 0.07, w / 2, y, 0, 0x8b9096))
    for (const x of [0.04, w - 0.04]) folha.push(bloco(0.08, H, 0.08, x, H / 2, 0, 0x8b9096))
    for (let x = 0.35; x < w - 0.2; x += 0.32) folha.push(bloco(0.03, H - 0.95, 0.03, x, (H + 0.92) / 2, 0, 0x9ca3af))
  }
  const geo = juntar(folha), n = r.portoes.length
  const folhas = new InstancedMesh(geo, new MeshLambertMaterial({ vertexColors: true }), Math.max(1, n * 2))
  folhas.count = n * 2
  const batentes: BufferGeometry[] = [], luzes: BufferGeometry[] = []
  const _m = new Matrix4(), _q = new Quaternion(), _v = new Vector3(), _u = new Vector3(1, 1, 1), Y = new Vector3(0, 1, 0)
  const base = r.portoes.map((g) => ({ g, pontas: pontasDoPortao(p, g), rumo: p.rumo[g.i] }))
  for (const b of base) for (const q of b.pontas) {
    batentes.push(bloco(0.24, H + 0.4, 0.24, q.x, q.z + (H + 0.4) / 2, -q.y, 0x4b5563))
    luzes.push(bloco(0.2, 0.16, 0.2, q.x, q.z + H + 0.5, -q.y, 0xffb020))
  }
  const posar = (k: number, u: number) => {
    const b = base[k], ab = Math.max(0, Math.min(1, u)) * Math.PI / 2 * 0.95
    for (let f = 0; f < 2; f++) {
      const q = b.pontas[f], ang = f === 0 ? b.rumo + b.g.lado * ab : b.rumo + Math.PI - b.g.lado * ab
      _q.setFromAxisAngle(Y, ang)
      folhas.setMatrixAt(k * 2 + f, _m.compose(_v.set(q.x, q.z, -q.y), _q, _u))
    }
    folhas.instanceMatrix.needsUpdate = true
  }
  const abertos = new Float32Array(n)
  for (let k = 0; k < n; k++) posar(k, 0)
  folhas.computeBoundingSphere()
  const grupo = new Group()
  grupo.add(folhas)
  if (batentes.length) grupo.add(new Mesh(juntar(batentes), new MeshLambertMaterial({ vertexColors: true })), new Mesh(juntar(luzes), new MeshBasicMaterial({ vertexColors: true })))
  return { grupo, abrir: (k, u) => { if (k >= 0 && k < n && Math.abs(abertos[k] - u) > 1e-3) { abertos[k] = u; posar(k, u) } } }
}

/** Os dois batentes de um portão (física x, y e a altura z do chão). */
export function pontasDoPortao(p: Pista, g: Portao): { x: number; y: number; z: number }[] {
  const meio = Math.round(SOCORRO.vao / 2 / (p.comprimento / p.n))
  return [-1, 1].map((sg) => {
    const j = idx(p, g.i + sg * meio), q = pontoLateral(p, j, g.lado * p.muro)
    return { x: q.x, y: q.y, z: p.z[j] }
  })
}
