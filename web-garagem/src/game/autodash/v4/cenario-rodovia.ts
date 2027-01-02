// AutoDash V4 — o cenário da rodovia do Trânsito (dono, 12/12: "o modo de trânsito tá vazio
// demais o ambiente, só grama, tem que fazer o cenário tipo o AutoDash 2D").
//
// Como no 2D (world/cenario.ts do motor antigo), a estrada é dividida em TRECHOS que se
// alternam, cada um com os seus enfeites:
// - cidade (a entrada da cidade): prédios baixos com janelas, posto de gasolina, galpões,
//   postes de luz e outdoors;
// - subúrbio: casinhas coloridas de telhado de duas águas, muros baixos, bar e borracharia
//   com placa, postes;
// - campo: cerca dos dois lados, plantações (milho e trigo), celeiro com silo, fardos de feno,
//   vacas e outdoors de beira de estrada ("PAMONHA QUENTINHA");
// - mata: só a mata fechada (as árvores do ambiente vão para lá, o campo fica aberto).
// Em toda a estrada: pórticos verdes de saída por cima das pistas e o marco de km.
//
// Custo: tudo que é cor lisa vai numa malha só (cores por vértice), os prédios noutra (a
// textura das janelas), as plantações noutra, as placas num atlas e as estacas da cerca e as
// vacas instanciadas. ~8 chamadas de desenho para a estrada inteira.
//
// De noite (dono, 12/12: "acende"), como na Rua do Porto: nada é luz de verdade. Janelas,
// lâmpadas e a cobertura do posto são cor própria; a luz no chão é uma mancha aditiva e o
// brilho da lâmpada, um ponto aditivo. São mais 3 chamadas, e de dia nada disso é montado.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute,
  InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, RepeatWrapping, type Scene, Vector3,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { type Altura, type Lampada, type Mancha, type PocaDeLuz, acenderLampadas } from "./cenario-pecas"
import { MARCOS, RADARES } from "./marcos-rodovia"
import { obrasDaRodovia } from "./obras-rodovia3d"
import { type Pista, pontoLateral } from "./pista"
import { PECAS, type VidaDaTerra } from "./fundo-vivo"

export type TipoTrecho = "cidade" | "suburbio" | "campo" | "mata"

export const RODOVIA_CENARIO = {
  /** Comprimento de cada trecho (m), sorteado entre os dois. */
  trecho: [650, 1250] as const,
  /** A ordem em que os trechos se alternam (repete); a largada é na cidade. */
  ordem: ["cidade", "suburbio", "campo", "mata", "campo", "suburbio", "campo", "mata"] as TipoTrecho[],
  /** Um pórtico de saída a cada tantos metros. */
  porticoCada: 2100,
  /** Fração das árvores do ambiente que NÃO nasce no campo e na cidade (vão para a mata e o subúrbio). */
  semArvore: { campo: 0.85, cidade: 0.9, suburbio: 0.35, mata: 0 } as Record<TipoTrecho, number>,
}

/** Os trechos ao longo da estrada: [início, fim) em amostras da pista e o tipo. */
export function trechosDaRodovia(p: Pista, semente = 41): { a: number; b: number; tipo: TipoTrecho }[] {
  const rnd = sorteio(semente), passo = p.comprimento / p.n, [m0, m1] = RODOVIA_CENARIO.trecho
  const out: { a: number; b: number; tipo: TipoTrecho }[] = []
  for (let i = 0, k = 0; i < p.n; k++) {
    const len = Math.round((m0 + rnd() * (m1 - m0)) / passo)
    out.push({ a: i, b: Math.min(p.n, i + len), tipo: RODOVIA_CENARIO.ordem[k % RODOVIA_CENARIO.ordem.length] })
    i += len
  }
  // o último trecho não pode ser curtinho: junta com o anterior
  if (out.length > 1 && out[out.length - 1].b - out[out.length - 1].a < m0 / passo / 2) { out[out.length - 2].b = p.n; out.pop() }
  return out
}

function sorteio(semente: number) {
  let s = semente
  return () => ((s = (s * 16807) % 2147483647) / 2147483647)
}

/** Grade das amostras da pista (células de 24 m): "longe da pista?" e "qual a amostra mais perto?" rápidos. */
function gradeDaPista(p: Pista) {
  const C = 24, grade = new Map<number, number[]>()
  const chave = (cx: number, cy: number) => cx * 100003 + cy
  for (let i = 0; i < p.n; i += 2) {
    const k = chave(Math.floor(p.x[i] / C), Math.floor(p.y[i] / C))
    let l = grade.get(k); if (!l) grade.set(k, l = []); l.push(i)
  }
  /** A amostra mais perto de (x, y) até `raio` m, ou -1; e a distância. */
  const maisPerto = (x: number, y: number, raio: number): [number, number] => {
    const r = Math.ceil(raio / C), cx = Math.floor(x / C), cy = Math.floor(y / C)
    let melhor = -1, d2 = raio * raio
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
      const l = grade.get(chave(cx + a, cy + b)); if (!l) continue
      for (const i of l) { const d = (p.x[i] - x) ** 2 + (p.y[i] - y) ** 2; if (d < d2) { d2 = d; melhor = i } }
    }
    return [melhor, Math.sqrt(d2)]
  }
  return { longe: (x: number, y: number, folga: number) => maisPerto(x, y, folga)[0] < 0, maisPerto }
}

/** Pinta a geometria toda de uma cor (cor por vértice) e tira o índice (para juntar tudo numa malha). */
function pinta(g: BufferGeometry, cor: number): BufferGeometry {
  const ng = g.index ? g.toNonIndexed() : g, n = ng.getAttribute("position").count, c = new Color(cor), cs = new Float32Array(n * 3)
  for (let k = 0; k < n; k++) { cs[3 * k] = c.r; cs[3 * k + 1] = c.g; cs[3 * k + 2] = c.b }
  ng.setAttribute("color", new BufferAttribute(cs, 3))
  if (ng.getAttribute("uv")) ng.deleteAttribute("uv")
  return ng
}

/** Telhado de duas águas: cumeeira ao longo de x, largura W (x), fundo D (z), altura R; a base em y = 0. */
function telhado(W: number, D: number, R: number, beiral = 0.4): BufferGeometry {
  const w = W / 2 + beiral, d = D / 2 + beiral
  const v = [
    // água da frente (+z) e de trás (-z)
    -w, 0, d, w, 0, d, w, R, 0, -w, 0, d, w, R, 0, -w, R, 0,
    w, 0, -d, -w, 0, -d, -w, R, 0, w, 0, -d, -w, R, 0, w, R, 0,
    // oitões (os triângulos das pontas)
    w, 0, d, w, 0, -d, w, R, 0,
    -w, 0, -d, -w, 0, d, -w, R, 0,
  ]
  const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(v, 3)); g.computeVertexNormals()
  return g
}

/** Plantação: atlas de duas faixas (milho verde e trigo dourado), linhas de plantio ao longo de v. */
function texPlantacao(): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = 64; cv.height = 128
  const x = cv.getContext("2d")!
  // de longe a faixa vira a média das cores: linhas largas e fundo escuro, para ler verde e dourado
  // (o milho em linhas verde-amarelas sobre a terra marrom; o trigo dourado: os dois longe do verde da grama)
  for (const [y0, fundo, linha, larg] of [[0, "#5a3d22", "#a3d13a", 5], [64, "#b8892c", "#f0cf5a", 6]] as const) {
    x.fillStyle = fundo; x.fillRect(0, y0, 64, 64)
    x.fillStyle = linha; for (let c = 0; c < 64; c += 8) x.fillRect(c + 1, y0, larg, 64)
  }
  const t = new CanvasTexture(cv); t.wrapS = RepeatWrapping
  return t
}

/** Fachada de dia: parede clara e janelas de vidro em grade (4 por largura, 1 andar por repetição). */
function texFachada(): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = 128; cv.height = 32
  const x = cv.getContext("2d")!
  x.fillStyle = "#ffffff"; x.fillRect(0, 0, 128, 32)
  for (let c = 0; c < 4; c++) { x.fillStyle = "#5b6b80"; x.fillRect(c * 32 + 7, 8, 18, 15); x.fillStyle = "#93a7bf"; x.fillRect(c * 32 + 8, 9, 7, 6) }
  const t = new CanvasTexture(cv); t.wrapS = t.wrapT = RepeatWrapping
  return t
}

/**
 * O que acende nos prédios: 16 janelas × 8 andares (cada repetição da fachada é uma célula de
 * 4 × 1), perto da metade acesa, quentes e frias. Cada prédio começa numa célula diferente.
 */
const ACESAS = { colunas: 4, andares: 8 }
function texJanelasAcesas(): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = 128 * ACESAS.colunas; cv.height = 32 * ACESAS.andares
  const x = cv.getContext("2d")!, rnd = sorteio(23), cores = ["#ffd58a", "#ffe2a8", "#fff1cf", "#a9dcff", "#ffb347"]
  x.fillStyle = "#000000"; x.fillRect(0, 0, cv.width, cv.height)
  for (let a = 0; a < ACESAS.andares; a++) for (let c = 0; c < 4 * ACESAS.colunas; c++) {
    const r = rnd(), cor = cores[Math.floor(rnd() * cores.length)]
    if (r > 0.55) continue
    x.fillStyle = r < 0.45 ? cor : "#22304a" // tevê ligada, fraca
    x.fillRect(c * 32 + 7, a * 32 + 8, 18, 15)
  }
  const t = new CanvasTexture(cv); t.wrapS = t.wrapT = RepeatWrapping
  t.repeat.set(1 / ACESAS.colunas, 1 / ACESAS.andares) // o uv é o da fachada
  return t
}

/** Placas (marcas inventadas): outdoors de beira de estrada, letreiros de loja e pórticos de saída. */
const OUTDOORS = [
  ["PAMONHA QUENTINHA · 2 km", "#facc15", "#14532d"], ["PNEUS CARCARÁ", "#d11a2a", "#ffffff"], ["HOTEL FAZENDA BOA VISTA", "#0f766e", "#ffffff"],
  ["CHURRASCARIA RODEIO", "#7c2d12", "#fde68a"], ["AUTOHUB · SUA GARAGEM", "#111827", "#facc15"], ["ÓLEO TORMENTA", "#1d4ed8", "#ffffff"],
  ["CAFÉ DA SERRA", "#3f2a1d", "#f5deb3"], ["ZEBRA SEGUROS", "#f8fafc", "#111827"],
] as const
const LETREIROS = [["BAR DO ZÉ", "#b91c1c", "#ffffff"], ["BORRACHARIA 24h", "#facc15", "#111827"], ["MERCADINHO", "#15803d", "#ffffff"], ["LANCHONETE", "#ea580c", "#ffffff"]] as const
const SAIDAS = [["SAÍDA 12", "Vila Esperança"], ["SAÍDA 18", "São Jerônimo do Campo"], ["SAÍDA 23", "Porto das Águas"], ["SAÍDA 31", "Serra Alta"], ["SAÍDA 37", "Centro · Rodoviária"]] as const
const POSTO = [["POSTO ESTRELA", "#1d4ed8", "#facc15"]] as const

const OBRAS = [["PONTE DO RIO PARDO", "180 m"], ["TÚNEL DA SERRA", "400 m · acenda os faróis"], ["RADAR", "máxima 110 km/h"]] as const

/** As placas pequenas, quatro numa faixa: 110, 80, curva à esquerda e curva à direita. */
function quadrinhos(x: CanvasRenderingContext2D, y: number) {
  x.textAlign = "center"; x.textBaseline = "middle"
  ;["110", "80"].forEach((t, k) => {
    x.fillStyle = "#ffffff"; x.beginPath(); x.arc(64 + k * 128, y + 64, 60, 0, 7); x.fill()
    x.strokeStyle = "#d11a2a"; x.lineWidth = 13; x.beginPath(); x.arc(64 + k * 128, y + 64, 53, 0, 7); x.stroke()
    x.fillStyle = "#111827"; x.font = `bold ${t.length > 2 ? 48 : 58}px system-ui, sans-serif`; x.fillText(t, 64 + k * 128, y + 68)
  })
  ;[-1, 1].forEach((l, k) => {
    const c = 320 + k * 128
    const losango = (r: number) => { x.beginPath(); x.moveTo(c, y + 64 - r); x.lineTo(c + r, y + 64); x.lineTo(c, y + 64 + r); x.lineTo(c - r, y + 64); x.closePath(); x.fill() }
    x.fillStyle = "#111827"; losango(62); x.fillStyle = "#facc15"; losango(55)
    x.strokeStyle = "#111827"; x.lineWidth = 10; x.beginPath(); x.moveTo(c - l * 12, y + 94); x.quadraticCurveTo(c - l * 12, y + 56, c + l * 14, y + 52); x.stroke()
    x.fillStyle = "#111827"; x.beginPath(); x.moveTo(c + l * 30, y + 50); x.lineTo(c + l * 10, y + 36); x.lineTo(c + l * 12, y + 68); x.closePath(); x.fill()
  })
}

/** Atlas: uma faixa de 512×128 por placa, de cima para baixo. Devolve a textura e o v (0..1) de cada faixa. */
function atlasDePlacas() {
  const faixas: ((x: CanvasRenderingContext2D, y: number) => void)[] = []
  const texto = (t: string, fundo: string, cor: string) => (x: CanvasRenderingContext2D, y: number) => {
    x.fillStyle = fundo; x.fillRect(0, y, 512, 128)
    x.strokeStyle = cor; x.lineWidth = 6; x.strokeRect(6, y + 6, 500, 116)
    x.fillStyle = cor; x.textAlign = "center"; x.textBaseline = "middle"
    let tam = 58; x.font = `bold ${tam}px system-ui, sans-serif`
    while (x.measureText(t).width > 470 && tam > 20) x.font = `bold ${--tam}px system-ui, sans-serif`
    x.fillText(t, 256, y + 66)
  }
  for (const [t, f, c] of OUTDOORS) faixas.push(texto(t, f, c))
  for (const [t, f, c] of LETREIROS) faixas.push(texto(t, f, c))
  for (const [t, f, c] of POSTO) faixas.push(texto(t, f, c))
  for (const [saida, nome] of SAIDAS) faixas.push((x, y) => {
    x.fillStyle = "#0b6b3a"; x.fillRect(0, y, 512, 128)
    x.strokeStyle = "#ffffff"; x.lineWidth = 5; x.strokeRect(8, y + 8, 496, 112)
    x.fillStyle = "#ffffff"; x.textAlign = "left"; x.textBaseline = "middle"
    x.font = "bold 30px system-ui, sans-serif"; x.fillText(saida, 26, y + 36)
    let tam = 46; x.font = `bold ${tam}px system-ui, sans-serif`
    while (x.measureText(nome).width > 400 && tam > 20) x.font = `bold ${--tam}px system-ui, sans-serif`
    x.fillText(nome, 26, y + 84)
    x.font = "bold 64px system-ui, sans-serif"; x.textAlign = "right"; x.fillText("↗", 492, y + 64)
  })
  for (const [nome, det] of OBRAS) faixas.push((x, y) => {
    x.fillStyle = "#0b6b3a"; x.fillRect(0, y, 512, 128); x.strokeStyle = "#ffffff"; x.lineWidth = 5; x.strokeRect(8, y + 8, 496, 112)
    x.fillStyle = "#ffffff"; x.textAlign = "center"; x.textBaseline = "middle"
    x.font = "bold 48px system-ui, sans-serif"; x.fillText(nome, 256, y + 48); x.font = "bold 28px system-ui, sans-serif"; x.fillText(det, 256, y + 96)
  })
  faixas.push(quadrinhos)
  const cv = document.createElement("canvas"); cv.width = 512; cv.height = 128 * faixas.length
  const x = cv.getContext("2d")!
  faixas.forEach((f, k) => f(x, k * 128))
  const n = faixas.length, faixa = (k: number): [number, number] => [1 - (k + 1) / n, 1 - k / n]
  return {
    tex: new CanvasTexture(cv),
    outdoor: (k: number) => faixa(k % OUTDOORS.length),
    letreiro: (k: number) => faixa(OUTDOORS.length + (k % LETREIROS.length)),
    posto: () => faixa(OUTDOORS.length + LETREIROS.length),
    obra: (k: number) => faixa(n - 1 - OBRAS.length + k),
    quadro: (k: number): [number, number, number, number] => [k / 4, (k + 1) / 4, ...faixa(n - 1)],
    saida: (k: number) => faixa(OUTDOORS.length + LETREIROS.length + POSTO.length + (k % SAIDAS.length)),
  }
}

/** Placa quadrada com o pedaço [u0, u1, v0, v1] do atlas (o resto do desenho é transparente). */
function quadro(lado: number, [u0, u1, v0, v1]: [number, number, number, number]): BufferGeometry {
  const g = new PlaneGeometry(lado, lado), uv = g.getAttribute("uv") as BufferAttribute
  for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) * (u1 - u0), v0 + uv.getY(k) * (v1 - v0))
  return g
}

/** Plano de placa com a faixa [v0, v1] do atlas; a frente olha para +z. */
function placa(larg: number, alt: number, [v0, v1]: [number, number]): BufferGeometry {
  const g = new PlaneGeometry(larg, alt), uv = g.getAttribute("uv") as BufferAttribute
  for (let k = 0; k < uv.count; k++) uv.setY(k, v0 + uv.getY(k) * (v1 - v0))
  return g
}

/**
 * Monta o cenário da rodovia (o `extras` do ambiente). Devolve onde não plantar árvore: em
 * cima do que foi construído e, por sorteio, no campo e na cidade (que ficam abertos).
 * `escuro`: de noite, com as luzes acesas (o desenho de dia é o mesmo, peça por peça).
 */
export function cenarioRodovia(s: Scene, p: Pista, alt: Altura, manchas: Mancha[], escuro = false): ((x: number, y: number) => boolean)[] {
  const rnd = sorteio(1207), { longe, maisPerto } = gradeDaPista(p), trechos = trechosDaRodovia(p)
  const passo = p.comprimento / p.n, M = (m: number) => Math.max(1, Math.round(m / passo))
  const atlas = atlasDePlacas()
  const lisas: BufferGeometry[] = [], placas: BufferGeometry[] = [], predios: BufferGeometry[] = [], roca: BufferGeometry[] = []
  const estacas: Matrix4[] = [], vacas: Matrix4[] = []
  const ocupado: { x: number; y: number; r: number }[] = []
  // as luzes têm o sorteio delas: acender não pode mudar uma casa de lugar
  const rndLuz = sorteio(3301), acesas: BufferGeometry[] = []
  const lampadas: Lampada[] = [], pocas: PocaDeLuz[] = []

  /** Matriz que põe o objeto em (x, y) no chão, com o +z local apontando para `olha` (rad, física). */
  // (Three: a rotação θ leva o +z local para a direção física (sin θ, -cos θ) e o +x para
  // (cos θ, sin θ); olhar para `olha` pede θ = olha + π/2)
  const em = (x: number, y: number, olha: number, dz = 0) => new Matrix4().makeRotationY(olha + Math.PI / 2).setPosition(x, alt(x, y) + dz, -y)
  const rumoParaPista = (i: number, lado: number) => p.rumo[i] + (lado > 0 ? -Math.PI / 2 : Math.PI / 2)
  /** O lote (centro c, largura ao longo da estrada `larg`, fundo `fundo`) fica longe de toda a estrada? */
  const cabe = (i: number, c: { x: number; y: number }, larg: number, fundo: number, folga: number) => {
    const h = p.rumo[i], ux = Math.cos(h), uy = Math.sin(h), vx = -uy, vy = ux
    if (!longe(c.x, c.y, p.muro + folga)) return false
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) if (!longe(c.x + ux * a * larg / 2 + vx * b * fundo / 2, c.y + uy * a * larg / 2 + vy * b * fundo / 2, p.muro + folga)) return false
    return !ocupado.some((o) => (o.x - c.x) ** 2 + (o.y - c.y) ** 2 < (o.r + Math.max(larg, fundo) / 2) ** 2)
  }
  const ocupar = (c: { x: number; y: number }, r: number) => ocupado.push({ x: c.x, y: c.y, r })
  const junta = (lista: BufferGeometry[], g: BufferGeometry, m: Matrix4) => lista.push(g.applyMatrix4(m))
  /** Peça que acende de noite: cor própria `noite` quando acesa; de dia (ou apagada), a cor lisa `dia`. */
  const luz = (g: BufferGeometry, dia: number, noite: number, m: Matrix4, acesa = true) => {
    if (escuro && acesa) junta(acesas, pinta(g, noite), m)
    else junta(lisas, pinta(g, dia), m)
  }
  /** Lâmpada no ponto local (x, y, z) da peça `m`, com a mancha de luz de `raio` m no chão embaixo. */
  const lampada = (m: Matrix4, x: number, y: number, z: number, cor: number, raio: number, chao?: number) => {
    if (!escuro) return
    const v = new Vector3(x, y, z).applyMatrix4(m)
    const lamp = { x: v.x, y: v.y, z: v.z, cor }
    lampadas.push(lamp)
    if (raio) pocas.push({ x: v.x, y: (chao ?? alt(v.x, -v.z)) + 0.07, z: v.z, raio, cor, de: lamp })
  }
  const sombra = (c: { x: number; y: number }, larg: number, comp: number, rumo: number) => manchas.push({ x: c.x, y: c.y, z: alt(c.x, c.y) + 0.04, larg, comp, angulo: rumo })

  // ---------- peças ----------
  const CASAS = [0xf5e6c8, 0xcfe3f0, 0xf2d0c4, 0xe6efc9, 0xe7d7f2, 0xf7f1e1, 0xfde68a]
  const TELHAS = [0x9a3412, 0x7c2d12, 0x475569, 0xb45309]
  const casa = (i: number, lado: number, d: number, comLetreiro: boolean) => {
    const W = 7 + rnd() * 4, D = 6 + rnd() * 3, H = 2.9 + rnd() * 0.5, c = pontoLateral(p, i, lado * d)
    if (!cabe(i, c, W + 2, D + 2, 6)) return
    const m = em(c.x, c.y, rumoParaPista(i, lado), -0.2)
    junta(lisas, pinta(new BoxGeometry(W, H + 0.2, D).translate(0, (H + 0.2) / 2, 0), CASAS[Math.floor(rnd() * CASAS.length)]), m)
    junta(lisas, pinta(telhado(W, D, 1.6 + rnd() * 0.6).translate(0, H + 0.2, 0), TELHAS[Math.floor(rnd() * TELHAS.length)]), m)
    junta(lisas, pinta(new BoxGeometry(1, 2.1, 0.1).translate(-W / 4, 1.15, D / 2 + 0.03), 0x5b3a22), m) // porta
    for (const x of [W / 8, W * 3 / 8 - 0.3]) luz(new BoxGeometry(1.2, 1, 0.1).translate(x, 1.7, D / 2 + 0.03), 0x334155, rndLuz() < 0.75 ? 0xffd58a : 0xa9dcff, m, rndLuz() < 0.6) // janelas
    if (comLetreiro) junta(placas, placa(W * 0.8, W * 0.2, atlas.letreiro(Math.floor(rnd() * 99))).translate(0, H + 0.9, D / 2 + 0.6), m)
    // muro baixo na frente (às vezes), com o portão aberto
    if (rnd() < 0.45) junta(lisas, pinta(new BoxGeometry(W + 3, 1.1, 0.2).translate(0, 0.45, D / 2 + 3), 0xe5e1d8), m)
    sombra(c, W + 2, D + 2, p.rumo[i]); ocupar(c, Math.max(W, D) / 2 + 3)
  }
  const predio = (i: number, lado: number, d: number) => {
    const W = 10 + rnd() * 12, D = 9 + rnd() * 8, andares = 2 + Math.floor(rnd() * 5), H = andares * 3.2, c = pontoLateral(p, i, lado * d)
    if (!cabe(i, c, W, D, 8)) return
    const g = new BoxGeometry(W, H, D).translate(0, H / 2 - 0.3, 0), uv = g.getAttribute("uv") as BufferAttribute
    // janelas: uma a cada ~3 m na largura e um andar por repetição; o teto (faces 2 e 3) fica liso
    // (o começo em células inteiras muda só quais janelas acendem; a fachada repete igual)
    const u0 = Math.floor(rndLuz() * ACESAS.colunas), v0 = Math.floor(rndLuz() * ACESAS.andares)
    for (let k = 0; k < uv.count; k++) {
      const face = Math.floor(k / 4), lateral = face === 0 || face === 1
      if (face === 2 || face === 3) { uv.setXY(k, 0.02, 0.05); continue }
      uv.setXY(k, uv.getX(k) * Math.max(1, Math.round((lateral ? D : W) / 3)) / 4 + u0, uv.getY(k) * andares + v0)
    }
    const cor = new Color([0xe2d6c3, 0xcbd5e1, 0xd6c7b2, 0xf1e4cf, 0xc7d2fe][Math.floor(rnd() * 5)]), ng = g.toNonIndexed()
    const cs = new Float32Array(ng.getAttribute("position").count * 3); for (let k = 0; k < cs.length; k += 3) { cs[k] = cor.r; cs[k + 1] = cor.g; cs[k + 2] = cor.b }
    ng.setAttribute("color", new BufferAttribute(cs, 3))
    const m = em(c.x, c.y, rumoParaPista(i, lado))
    junta(predios, ng, m)
    junta(lisas, pinta(new BoxGeometry(W + 0.3, 0.5, D + 0.3).translate(0, H - 0.05, 0), 0x6b7280), m) // platibanda
    if (rnd() < 0.5) junta(placas, placa(W * 0.7, W * 0.17, atlas.letreiro(Math.floor(rnd() * 99))).translate(0, 4, D / 2 + 0.08), m)
    sombra(c, W + 3, D + 3, p.rumo[i]); ocupar(c, Math.max(W, D) / 2 + 3)
  }
  const galpao = (i: number, lado: number, d: number) => {
    const W = 20 + rnd() * 10, D = 14 + rnd() * 6, H = 6, c = pontoLateral(p, i, lado * d)
    if (!cabe(i, c, W, D, 8)) return
    const m = em(c.x, c.y, rumoParaPista(i, lado), -0.2)
    junta(lisas, pinta(new BoxGeometry(W, H, D).translate(0, H / 2, 0), [0xd1d5db, 0x9ca3af, 0xe5e7eb][Math.floor(rnd() * 3)]), m)
    junta(lisas, pinta(telhado(W, D, 1.4, 0.2).translate(0, H, 0), 0x64748b), m)
    junta(lisas, pinta(new BoxGeometry(5, 4.2, 0.1).translate(0, 2.3, D / 2 + 0.03), 0x475569), m) // portão
    sombra(c, W + 3, D + 3, p.rumo[i]); ocupar(c, Math.max(W, D) / 2 + 3)
  }
  const posto = (i: number, lado: number) => {
    const c = pontoLateral(p, i, lado * (p.muro + 16))
    if (!cabe(i, c, 30, 22, 4)) return
    const m = em(c.x, c.y, rumoParaPista(i, lado))
    // cobertura branca com a faixa azul, em quatro colunas; as bombas embaixo; a loja atrás
    junta(lisas, pinta(new BoxGeometry(20, 0.8, 11).translate(0, 5.6, 0), 0xf8fafc), m)
    junta(lisas, pinta(new BoxGeometry(20.1, 0.35, 11.1).translate(0, 5.35, 0), 0x1d4ed8), m)
    for (const [x, z] of [[-8, -4], [8, -4], [-8, 4], [8, 4]]) junta(lisas, pinta(new BoxGeometry(0.5, 5.2, 0.5).translate(x, 2.6, z), 0xe5e7eb), m)
    for (const x of [-5, 0, 5]) {
      junta(lisas, pinta(new BoxGeometry(2.4, 0.3, 1.2).translate(x, 0.15, 0), 0x9ca3af), m)
      for (const z of [-0.3, 0.3]) junta(lisas, pinta(new BoxGeometry(0.7, 1.6, 0.45).translate(x + (z < 0 ? -0.6 : 0.6), 1.1, 0), 0xdc2626), m)
    }
    junta(lisas, pinta(new BoxGeometry(14, 3.6, 7).translate(0, 1.8, -10), 0xf1f5f9), m)
    junta(lisas, pinta(new BoxGeometry(10, 2, 0.1).translate(0, 1.6, -6.45), 0x60a5fa), m) // vitrine
    if (escuro) {
      // o forro da cobertura e a vitrine acesos, e o pátio claro embaixo
      junta(acesas, pinta(new BoxGeometry(18, 0.06, 9).translate(0, 5.13, 0), 0xf4f8ff), m)
      junta(acesas, pinta(new BoxGeometry(9.8, 1.8, 0.1).translate(0, 1.6, -6.4), 0xffe9b8), m)
      for (const x of [-6, 0, 6]) lampada(m, x, 5, 0, 0xe8f1ff, 8)
    }
    junta(placas, placa(14, 2.2, atlas.posto()).translate(0, 4.6, -6.4), m)
    // o totem do preço na beira da estrada
    const tq = pontoLateral(p, (i + M(16)) % p.n, lado * (p.muro + 3)), tm = em(tq.x, tq.y, rumoParaPista(i, lado))
    junta(lisas, pinta(new BoxGeometry(0.6, 6, 0.6).translate(0, 3, 0), 0x1d4ed8), tm)
    junta(placas, placa(3, 0.75, atlas.posto()).translate(0, 6.2, 0.35), tm)
    sombra(c, 24, 14, p.rumo[i]); ocupar(c, 17)
  }
  const outdoor = (i: number, lado: number, d: number) => {
    const c = pontoLateral(p, i, lado * d)
    if (!cabe(i, c, 13, 3, 6)) return
    // vira um pouco para quem vem (a frente da estrada é o rumo crescente)
    const m = em(c.x, c.y, rumoParaPista(i, lado) - lado * 0.45)
    for (const x of [-4, 4]) junta(lisas, pinta(new BoxGeometry(0.35, 5, 0.35).translate(x, 2.5, -0.3), 0x6b7280), m)
    junta(lisas, pinta(new BoxGeometry(12.4, 4.4, 0.3).translate(0, 6.6, -0.2), 0x374151), m)
    junta(placas, placa(12, 4, atlas.outdoor(Math.floor(rnd() * 99))).translate(0, 6.6, 0), m)
    ocupar(c, 7)
  }
  const celeiro = (i: number, lado: number, d: number) => {
    const c = pontoLateral(p, i, lado * d)
    if (!cabe(i, c, 22, 14, 10)) return
    const m = em(c.x, c.y, rumoParaPista(i, lado) + (rnd() - 0.5) * 0.6, -0.2)
    junta(lisas, pinta(new BoxGeometry(12, 6, 9).translate(0, 3, 0), 0xb91c1c), m)
    junta(lisas, pinta(telhado(12, 9, 3.2).translate(0, 6, 0), 0x3f3f46), m)
    junta(lisas, pinta(new BoxGeometry(3.6, 4, 0.12).translate(0, 2.2, 4.52), 0xf8fafc), m) // portão com o X branco
    junta(lisas, pinta(new BoxGeometry(3.2, 3.6, 0.14).translate(0, 2.2, 4.55), 0x7f1d1d), m)
    junta(lisas, pinta(new CylinderGeometry(2.2, 2.2, 11, 12).translate(9, 5.5, -1), 0xd4d4d8), m) // silo
    junta(lisas, pinta(new ConeGeometry(2.4, 1.6, 12).translate(9, 11.8, -1), 0x71717a), m)
    for (let k = 0; k < 5; k++) junta(lisas, pinta(new CylinderGeometry(0.75, 0.75, 1.3, 10).rotateX(Math.PI / 2).translate(-8 + rnd() * 4, 0.75, 6 + rnd() * 5), 0xd6b25e), m) // fardos
    sombra(c, 20, 14, p.rumo[i]); ocupar(c, 13)
  }
  const plantacao = (i: number, lado: number, d: number, comp: number) => {
    const fundo = 40 + rnd() * 50, larg = comp, c = pontoLateral(p, i, lado * (d + fundo / 2))
    if (!cabe(i, c, larg, fundo, 5)) return
    // uma grade que acompanha o chão (o terreno sobe e desce longe da estrada)
    const nx = Math.max(2, Math.round(larg / 10)), nz = Math.max(2, Math.round(fundo / 10)), faixa = rnd() < 0.5 ? 0.5 : 0 // metade de cima do atlas ou a de baixo
    const h = p.rumo[i], ux = Math.cos(h), uy = Math.sin(h), vx = -uy * lado, vy = ux * lado
    const pos: number[] = [], uvs: number[] = [], idx: number[] = []
    for (let a = 0; a <= nx; a++) for (let b = 0; b <= nz; b++) {
      const u = (a / nx - 0.5) * larg, v = (b / nz - 0.5) * fundo, x = c.x + ux * u + vx * v, y = c.y + uy * u + vy * v
      pos.push(x, alt(x, y) + 0.06, -y); uvs.push(u / 8, faixa + 0.02 + (b / nz) * 0.46)
    }
    for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) { const k = a * (nz + 1) + b; idx.push(...(lado > 0 ? [k, k + nz + 1, k + 1, k + 1, k + nz + 1, k + nz + 2] : [k, k + 1, k + nz + 1, k + 1, k + nz + 2, k + nz + 1])) }
    // (virada para cima: o Three tem z = -y, e o lado espelha a grade, então a ordem muda com ele)
    const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals()
    roca.push(g.toNonIndexed()); ocupar(c, Math.max(larg, fundo) / 2)
  }
  const cerca = (a: number, b: number, lado: number) => {
    // estaca a cada 3,5 m (instanciada); as duas tábuas são planos (o material tem os dois
    // lados) de 4 em 4 estacas: as curvas da rodovia são abertas, a reta de 14 m não aparece
    const d = p.muro + 5, cada = M(3.5), tabua = 4 * cada
    for (let i = a; i < b - cada; i += cada) {
      const q = pontoLateral(p, i, lado * d)
      if (!longe(q.x, q.y, p.muro + 3)) continue
      estacas.push(new Matrix4().setPosition(q.x, alt(q.x, q.y) + 0.6, -q.y))
      if ((i - a) % tabua !== 0 || i + tabua >= b) continue
      const q2 = pontoLateral(p, i + tabua, lado * d)
      const len = Math.hypot(q2.x - q.x, q2.y - q.y), ang = Math.atan2(q2.y - q.y, q2.x - q.x), mx = (q.x + q2.x) / 2, my = (q.y + q2.y) / 2
      const m = new Matrix4().makeRotationY(ang).setPosition(mx, alt(mx, my), -my)
      for (const y of [0.55, 1.0]) junta(lisas, pinta(new PlaneGeometry(len, 0.1).translate(0, y, 0), 0x8b6a4a), m)
    }
  }
  const pasto = (i: number, lado: number) => {
    for (let k = 0, n = 3 + Math.floor(rnd() * 5); k < n; k++) {
      const q = pontoLateral(p, (i + Math.floor(rnd() * M(60))) % p.n, lado * (p.muro + 10 + rnd() * 30))
      if (!longe(q.x, q.y, p.muro + 7)) continue
      vacas.push(new Matrix4().makeRotationY(rnd() * 6.3).setPosition(q.x, alt(q.x, q.y), -q.y))
    }
  }
  const poste = (i: number, lado: number) => {
    const pe = pontoLateral(p, i, lado * (p.muro + 1.2))
    if (!longe(pe.x, pe.y, p.muro + 0.8) || Math.abs(i * passo - MARCOS.viaduto.em) < MARCOS.viaduto.largura + 4) return
    const m = em(pe.x, pe.y, rumoParaPista(i, lado))
    junta(lisas, pinta(new CylinderGeometry(0.1, 0.16, 10, 6).translate(0, 5, 0), 0x6b7280), m)
    junta(lisas, pinta(new BoxGeometry(0.1, 0.1, 3.5).translate(0, 9.9, 1.75), 0x6b7280), m)
    luz(new BoxGeometry(0.9, 0.18, 0.4).translate(0, 9.8, 3.4), 0xfff4d6, 0xffd08a, m)
    lampada(m, 0, 9.6, 3.4, 0xffb347, 14, p.z[i])
  }
  const marcoKm = (i: number) => {
    const q = pontoLateral(p, i, -(p.muro + 0.8))
    if (!longe(q.x, q.y, p.muro + 0.4)) return
    const m = em(q.x, q.y, p.rumo[i] + Math.PI)
    junta(lisas, pinta(new BoxGeometry(0.08, 1.4, 0.08).translate(0, 0.7, 0), 0x9ca3af), m)
    junta(lisas, pinta(new BoxGeometry(0.6, 0.45, 0.05).translate(0, 1.35, 0.05), 0x0b6b3a), m)
  }
  const portico = (i: number, k: number) => {
    const L = p.muro + 0.6, a = pontoLateral(p, i, L), b = pontoLateral(p, i, -L)
    if (!longe(a.x, a.y, p.muro) || !longe(b.x, b.y, p.muro)) return
    // +z local para quem vem (rumo crescente: a placa olha para trás), x local para a direita
    const c = pontoLateral(p, i, 0), m = new Matrix4().makeRotationY(p.rumo[i] - Math.PI / 2).setPosition(c.x, p.z[i], -c.y)
    for (const x of [-L, L]) junta(lisas, pinta(new BoxGeometry(0.5, 7.6, 0.5).translate(x, 3.8, 0), 0x9ca3af), m)
    junta(lisas, pinta(new BoxGeometry(2 * L + 0.5, 0.9, 0.5).translate(0, 7.4, 0), 0x9ca3af), m)
    // duas placas: a saída à direita e o destino seguinte em cima das pistas da esquerda
    junta(placas, placa(8, 2.4, atlas.saida(k)).translate(L / 2, 7.4, 0.3), m)
    junta(placas, placa(8, 2.4, atlas.saida(k + 1)).translate(-L / 2, 7.4, 0.3), m)
  }

  /** Placa de beira de estrada (`q`: o quadradinho do atlas), de frente para quem vem. */
  const sinalizacao = (m: number, q: number) => {
    const i = Math.round(m / passo) % p.n, c = pontoLateral(p, i, -(p.muro + 1.1)), mt = new Matrix4().makeRotationY(p.rumo[i] - Math.PI / 2).setPosition(c.x, p.z[i], -c.y)
    junta(lisas, pinta(new BoxGeometry(0.1, 3.2, 0.1).translate(0, 1.6, -0.06), 0x9ca3af), mt)
    junta(placas, quadro(1.7, atlas.quadro(q)).translate(0, 3.1, 0.02), mt)
  }
  /** Placa verde com o nome da obra que vem aí. */
  const nomeDaObra = (m: number, k: number) => {
    const i = Math.round(m / passo) % p.n, c = pontoLateral(p, i, -(p.muro + 3.2)), mt = new Matrix4().makeRotationY(p.rumo[i] - Math.PI / 2 - 0.12).setPosition(c.x, p.z[i], -c.y)
    for (const x of [-2, 2]) junta(lisas, pinta(new BoxGeometry(0.14, 3.6, 0.14).translate(x, 1.8, -0.1), 0x9ca3af), mt)
    junta(placas, placa(6, 1.5, atlas.obra(k)).translate(0, 3.4, 0.02), mt)
  }

  // ---------- obras grandes (antes do resto: ninguém constrói em cima) ----------
  obrasDaRodovia(s, p, {
    lisa: (g, cor, m) => junta(lisas, pinta(g, cor), m), luz: (g, dia, noite, m) => luz(g, dia, noite, m), lampada: (m, x, y, z, cor, raio) => lampada(m, x, y, z, cor, raio),
    ocupar, manchas, escuro,
  })
  nomeDaObra(MARCOS.ponte.de - 160, 0); nomeDaObra(MARCOS.tunel.de - 220, 1)
  for (let m = 700; m < p.comprimento - 200; m += 1150) sinalizacao(m, m % 3 === 1 ? 1 : 0)
  for (const c of p.curvas) if (c.raio <= 700 && !c.nome.endsWith("(saída)")) sinalizacao(c.ini * passo - 130, c.lado > 0 ? 2 : 3)

  // radares (policia.ts): a placa antes, o poste com a câmera e a caixa de concreto
  for (const r of RADARES) {
    nomeDaObra(r - 220, 2); sinalizacao(r - 120, 0)
    const i = Math.round(r / passo) % p.n, c = pontoLateral(p, i, -(p.muro + 0.9)), mt = new Matrix4().makeRotationY(p.rumo[i] - Math.PI / 2).setPosition(c.x, p.z[i], -c.y)
    junta(lisas, pinta(new BoxGeometry(0.7, 1.2, 0.6).translate(0, 0.6, 0), 0xd1d5db), mt)
    junta(lisas, pinta(new CylinderGeometry(0.09, 0.12, 7, 6).translate(0, 3.5, -0.4), 0x9ca3af), mt)
    junta(lisas, pinta(new BoxGeometry(3.2, 0.12, 0.12).translate(-1.6, 6.9, -0.4), 0x9ca3af), mt)
    for (const x of [-1.6, -3.1]) { junta(lisas, pinta(new BoxGeometry(0.4, 0.36, 0.6).translate(x, 6.6, -0.35), 0xf5b301), mt); junta(lisas, pinta(new BoxGeometry(0.24, 0.22, 0.06).translate(x, 6.6, -0.02), 0x0b0f14), mt) }
    ocupar(pontoLateral(p, i, -(p.muro + 3)), 5)
  }

  // ---------- trechos ----------
  for (const t of trechos) {
    const dentro = (i: number) => i >= t.a && i < t.b
    for (const lado of [1, -1]) {
      if (t.tipo === "cidade") {
        for (let i = t.a + M(30) + (lado > 0 ? 0 : M(15)); dentro(i); i += M(28 + rnd() * 18)) {
          const r = rnd()
          if (r < 0.55) predio(i, lado, p.muro + 14 + rnd() * 10)
          else if (r < 0.75) galpao(i, lado, p.muro + 18 + rnd() * 10)
          else if (r < 0.85) casa(i, lado, p.muro + 12 + rnd() * 6, true)
        }
        for (let i = t.a + M(20); dentro(i); i += M(40)) poste(i, lado)
        for (let i = t.a + M(120); dentro(i); i += M(260 + rnd() * 120)) outdoor(i, lado, p.muro + 9 + rnd() * 5)
      } else if (t.tipo === "suburbio") {
        for (let i = t.a + M(15) + (lado > 0 ? 0 : M(10)); dentro(i); i += M(20 + rnd() * 14)) if (rnd() < 0.78) casa(i, lado, p.muro + 12 + rnd() * 10, rnd() < 0.1)
        for (let i = t.a + M(10); dentro(i); i += M(45)) poste(i, lado)
      } else if (t.tipo === "campo") {
        cerca(t.a, t.b, lado)
        for (let i = t.a + M(40); dentro(i); i += M(110 + rnd() * 80)) {
          const comp = 60 + rnd() * 80
          if (rnd() < 0.7) plantacao((i + M(comp / 2)) % p.n, lado, p.muro + 9 + rnd() * 10, comp)
          else pasto(i, lado)
          i += M(comp)
        }
        for (let i = t.a + M(200 + rnd() * 200); dentro(i); i += M(700 + rnd() * 400)) celeiro(i, lado, p.muro + 30 + rnd() * 25)
        for (let i = t.a + M(150 + rnd() * 150); dentro(i); i += M(350 + rnd() * 250)) outdoor(i, lado, p.muro + 9 + rnd() * 6)
      }
    }
    // um posto na entrada de cada cidade, do lado da mão (à direita de quem vem)
    if (t.tipo === "cidade") posto(Math.min(t.b - 1, t.a + M(160)), -1)
  }
  for (let i = M(500), k = 0; i < p.n - M(200); i += M(RODOVIA_CENARIO.porticoCada), k++) portico(i, k)
  for (let i = M(1000); i < p.n; i += M(1000)) marcoKm(i)

  // ---------- malhas ----------
  if (lisas.length) s.add(new Mesh(mergeGeometries(lisas)!, new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })))
  if (predios.length) s.add(new Mesh(mergeGeometries(predios)!, new MeshLambertMaterial({ map: texFachada(), vertexColors: true, ...(escuro ? { emissiveMap: texJanelasAcesas(), emissive: 0xffffff } : {}) })))
  if (roca.length) s.add(new Mesh(mergeGeometries(roca)!, new MeshLambertMaterial({ map: texPlantacao(), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })))
  if (placas.length) s.add(new Mesh(mergeGeometries(placas)!, new MeshBasicMaterial({ map: atlas.tex, side: DoubleSide, alphaTest: 0.5 })))
  if (acesas.length) s.add(new Mesh(mergeGeometries(acesas)!, new MeshBasicMaterial({ vertexColors: true })))
  acenderLampadas(s, lampadas, pocas)
  if (estacas.length) {
    const m = new InstancedMesh(new BoxGeometry(0.12, 1.3, 0.12), new MeshLambertMaterial({ color: 0x6b4f35 }), estacas.length)
    estacas.forEach((e, k) => m.setMatrixAt(k, e)); s.add(m)
  }
  if (vacas.length) {
    // vaca de blocos: corpo, cabeça e quatro pernas; malhada (a cor por instância)
    const g = mergeGeometries([
      new BoxGeometry(1.8, 0.9, 0.8).translate(0, 1.15, 0), new BoxGeometry(0.55, 0.55, 0.5).translate(1.1, 1.45, 0),
      ...[[-0.65, -0.28], [-0.65, 0.28], [0.65, -0.28], [0.65, 0.28]].map(([x, z]) => new BoxGeometry(0.2, 0.75, 0.2).translate(x, 0.37, z)),
    ])!
    const m = new InstancedMesh(g, new MeshLambertMaterial({ color: 0xffffff }), vacas.length), cores = [0xf5f5f4, 0x3f3f46, 0x8b5a2b, 0xe7e5e4]
    vacas.forEach((e, k) => { m.setMatrixAt(k, e); m.setColorAt(k, new Color(cores[k % cores.length])) }); s.add(m)
  }

  // árvores: não nascem em cima do que foi construído; no campo e na cidade quase nenhuma
  // (o sorteio é pela posição: o mesmo ponto dá sempre a mesma resposta)
  const tipoEm = (i: number) => trechos.find((t) => i >= t.a && i < t.b)?.tipo ?? "mata"
  const hash = (x: number, y: number) => { const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return v - Math.floor(v) }
  return [
    (x, y) => ocupado.some((o) => (o.x - x) ** 2 + (o.y - y) ** 2 < (o.r + 2) ** 2),
    (x, y) => { const [i] = maisPerto(x, y, 200); return i >= 0 && hash(x, y) < RODOVIA_CENARIO.semArvore[tipoEm(i)] },
  ]
}


/**
 * A vida da Rodovia (estudo 22, frente 8; dono: "cenário vivo… que cria uma história daquela
 * terra"): a linha de alta tensão atravessando o campo, torre a torre com os cabos; a estrada
 * vicinal paralela com a carreta de grãos, o caminhão-tanque e o ônibus de linha; as vilas com a
 * igrejinha; a barraca de beira de estrada com a garrafa térmica; a fumaça das queimadas lá longe;
 * urubus e pássaros no céu.
 */
export const vidaDaRodovia: VidaDaTerra = (f) => {
  const p = f.p, r = f.rnd, passo = p.comprimento / p.n
  // a linha de alta tensão: de 280 em 280 m, a uns 160 m da estrada, num trecho comprido
  for (let linha = 0; linha < 2; linha++) {
    const i0 = Math.floor(r() * p.n), lado = linha ? 1 : -1, d = p.muro + 150 + r() * 60, H = 34
    let antes: { x: number; y: number; z: number } | null = null
    for (let k = 0; k < 14; k++) {
      const i = (i0 + Math.round((k * 280) / passo)) % p.n, q = pontoLateral(p, i, lado * d)
      if (!f.cabe(q.x, q.y, 4, 60)) { antes = null; continue }
      f.por(PECAS.torreAlta(H), q.x, q.y, { giro: p.rumo[i], r: 4 })
      const z = f.alt(q.x, q.y)
      if (antes) {
        const dx = q.x - antes.x, dy = q.y - antes.y, L = Math.hypot(dx, dy), g = Math.atan2(dy, dx), dz = z - antes.z
        const cabos = [-6.5, 0, 6.5].map((o) => ({ g: new BoxGeometry(L, 0.08, 0.08).rotateZ(Math.atan2(dz, L)).translate(0, H * 0.78 - 0.6, 0).translate(0, 0, o), cor: 0x3a3a3a }))
        f.por(cabos, (q.x + antes.x) / 2, (q.y + antes.y) / 2, { giro: g, dz: (z + antes.z) / 2 - f.alt((q.x + antes.x) / 2, (q.y + antes.y) / 2), ceu: true })
      }
      antes = { x: q.x, y: q.y, z }
    }
  }
  // as vicinais com o trânsito pesado
  for (let k = 0; k < 2; k++) f.estrada(650, 7, 0x4a4d52, [PECAS.caminhao(0x1d4ed8, 0xc9a227, 2.2), PECAS.tanque(0xd11a2a, 0xd6d8da), PECAS.onibus(0xf4f4f4, 0x1d4ed8), PECAS.carro(0xe2e8f0), PECAS.caminhao(0xf4f4f4, 0x6b7280)], 18, { de: 220, ate: 480 })
  // vilas com a igrejinha
  for (let k = 0; k < 5; k++) {
    const c = f.longe(180, 420, 14)
    if (!c) continue
    f.por(PECAS.igreja(), c.x, c.y, { giro: r() * 6.3, r: 12 })
    const casas = f.vila(c, 8, 60, (j) => PECAS.casa([0xf5e6c8, 0xcfe3f0, 0xf2d0c4, 0xe6efc9, 0xfde68a][j % 5], 0x9a3412, r() < 0.7))
    if (casas[0]) f.varal(casas[0].x + 5, casas[0].y + 5, casas[0].giro)
    if (casas[2]) f.fumaca(casas[2].x, casas[2].y, 4.4, { cor: 0xd8d8d8, tam: 0.9, sobe: 14, puffs: 5 })
  }
  f.sitios(f.quantos(12), { casa: (k) => PECAS.casa([0xf5e6c8, 0xcfe3f0, 0xf2d0c4, 0xe6efc9][k % 4], 0x9a3412, k % 2 === 0), bicho: (k) => PECAS.vaca([0xf5f5f4, 0x3f3f46, 0x8b5a2b][k % 3]), de: 120, ate: 420 })
  // barracas de beira de estrada, atrás do guard-rail
  for (let k = 0; k < 4; k++) {
    const q = f.aoLado(9, 16, 3, 8)
    if (!q) continue
    const giro = q.rumo + (q.lado > 0 ? -Math.PI / 2 : Math.PI / 2)
    f.por(PECAS.banca([0xd11a2a, 0x2f7fd6, 0xf5c518, 0x18a39a][k]), q.x, q.y, { giro, r: 3 })
    f.por(PECAS.pessoa(0xf4f4f4), q.x + Math.cos(q.rumo) * 2.5, q.y + Math.sin(q.rumo) * 2.5, { giro, viva: false })
  }
  for (let k = 0; k < 3; k++) { const q = f.longe(400, 900, 0); if (q) f.fumaca(q.x, q.y, 2, { cor: 0x8a8580, tam: 7, sobe: 90, puffs: 7, periodo: 16, opacidade: 0.4, vento: [0.6, 0.2] }) }
  f.bandos(3, 6, 0x141414, { altura: [80, 140], raio: [40, 90], vel: 6, envergadura: 2.2, de: 150, ate: 600 })
  f.bandos(3, 10, 0x2a2a30, { altura: [25, 60], raio: [25, 50], vel: 11, de: 100, ate: 500 })
}
