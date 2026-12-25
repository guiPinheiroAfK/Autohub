// AutoDash V4 — mais coisas em volta da pista (dono, 15/12: "coisas em volta da pista"), além do
// que arredores.ts já põe (placas no muro, arquibancadas, tendas e postos de fiscal):
// - paddock: atrás de cada garagem, o caminhão e o motorhome da equipe, nas cores dela;
// - estacionamento do público, com carros de todas as cores;
// - torres de TV na saída das curvas lentas, com o cinegrafista e a câmera mirando a curva;
// - telões antes das curvas, virados para quem chega, com o mapa da pista e um ponto
//   amarelo mostrando onde você está;
// - uma roda-gigante girando devagar na área de lazer;
// - o helicóptero da TV, dando voltas por cima da pista (de dia).
// Cada coisa é uma malha com cor por vértice (10 chamadas de desenho ao todo), montada uma vez.
// Por quadro só giram a roda e o helicóptero e andam os pontos dos telões. Só desenho: a física
// não vê nada daqui.
import {
  BoxGeometry, type BufferGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, PlaneGeometry, SRGBColorSpace, type Scene, SphereGeometry, TorusGeometry,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import type { Ambiente } from "./ambiente"
import { type Altura, caixa, livre, sorteio } from "./cenario-pecas"
import { peca } from "./feicao"
import { GARAGEM_3D, identidade } from "./garagens3d"
import { GARAGENS, type Pit, portaDasGaragens } from "./pit"
import { type Pista, pontoLateral } from "./pista"

/** Medidas e quantidades (m, s). */
export const ENTORNO = {
  /** Estacionamentos: quantos no máximo, o tamanho (meio comprimento × meio fundo) e o afastamento do muro. */
  estacionamentos: 2, estacionamento: [30, 14] as const, afastaEstacionamento: 18,
  torres: 6, teloes: 3,
  /** Roda-gigante: raio, altura do eixo e quanto ela gira (rad/s, uma volta em ~80 s). */
  roda: { raio: 14, eixo: 16.5, giro: 0.08, cabines: 12 },
  /** Helicóptero: altura sobre o chão, velocidade (m/s) e o raio mínimo da volta. */
  heli: { altura: 55, velocidade: 18, raio: 90 },
}

/** Retângulo no chão (coordenadas da física): centro, eixo (ao longo da pista) e meias medidas. */
export interface Area { x: number; y: number; eixo: number; meioC: number; meioF: number }

/** O ponto (x, y) cai dentro da área (com folga)? */
export function naArea(a: Area, x: number, y: number, folga = 0): boolean {
  const dx = x - a.x, dy = y - a.y, c = Math.cos(a.eixo), s = Math.sin(a.eixo)
  return Math.abs(dx * c + dy * s) < a.meioC + folga && Math.abs(-dx * s + dy * c) < a.meioF + folga
}

/** A área ao lado da pista na amostra `i`: do lado `lado`, começando a `dist` m do meio dela. */
export function areaAoLado(p: Pista, i: number, lado: number, dist: number, meioC: number, meioF: number): Area {
  const q = pontoLateral(p, i, lado * (dist + meioF))
  return { x: q.x, y: q.y, eixo: p.rumo[((i % p.n) + p.n) % p.n], meioC, meioF }
}

/** Pontos de uma grade sobre a área (a cada ~`passo` m, bordas incluídas). */
function pontosDa(a: Area, passo: number): { x: number; y: number }[] {
  const c = Math.cos(a.eixo), s = Math.sin(a.eixo), lista: { x: number; y: number }[] = []
  const nc = Math.max(1, Math.ceil(2 * a.meioC / passo)), nf = Math.max(1, Math.ceil(2 * a.meioF / passo))
  for (let i = 0; i <= nc; i++) for (let j = 0; j <= nf; j++) {
    const u = -a.meioC + 2 * a.meioC * i / nc, v = -a.meioF + 2 * a.meioF * j / nf
    lista.push({ x: a.x + c * u - s * v, y: a.y + s * u + c * v })
  }
  return lista
}

/**
 * A área cabe ali? Nada do que já está montado (`ocupado`) nem do que este arquivo já pôs, longe
 * de todo trecho da pista (`folgaPista` m do meio dela) e no plano (o chão não sobe nem desce
 * mais que `desnivel` m nela).
 */
export function cabe(a: Area, p: Pista, ocupado: (x: number, y: number) => boolean, alt: Altura, postas: readonly Area[], folgaPista: number, desnivel = 1.2): boolean {
  const z0 = alt(a.x, a.y)
  for (const q of pontosDa(a, 6)) {
    if (ocupado(q.x, q.y) || postas.some((b) => naArea(b, q.x, q.y, 3))) return false
    if (Math.abs(alt(q.x, q.y) - z0) > desnivel) return false
  }
  // a pista por último (é o teste mais caro)
  return pontosDa(a, 10).every((q) => livre(p, q.x, q.y, folgaPista))
}

/** Matriz que põe uma peça montada em volta da origem no meio da área, com o +z local para longe da pista. */
function naAreaM(a: Area, lado: number, z: number, longeDaPista = true): Matrix4 {
  const giro = a.eixo + ((lado > 0) === longeDaPista ? Math.PI : 0)
  return new Matrix4().makeRotationY(giro).setPosition(a.x, z, -a.y)
}

const caixaG = (sx: number, sy: number, sz: number) => new BoxGeometry(sx, sy, sz)
const roda = (r: number, larg: number, pos: [number, number, number]) => peca(new CylinderGeometry(r, r, larg, 10), pos, { rz: Math.PI / 2, cor: 0x1a1a1a })
const mover = (gs: BufferGeometry[], m: Matrix4) => gs.map((g) => g.applyMatrix4(m))

/** O caminhão da equipe (cabine na frente, -z, para a garagem), uns 16 m de comprimento. */
export function caminhao(corpo: number, detalhe: number): BufferGeometry[] {
  return [
    peca(caixaG(2.2, 0.4, 16), [0, 0.55, -0.6], { cor: 0x2b2b2b }),
    peca(caixaG(2.5, 3.0, 2.4), [0, 2.0, -7.2], { cor: detalhe }),
    peca(caixaG(2.3, 1.0, 0.05), [0, 2.7, -8.43], { cor: 0x1f2937 }),
    peca(caixaG(2.55, 3.6, 13), [0, 2.6, 1.0], { cor: corpo }),
    peca(caixaG(2.57, 0.5, 12.6), [0, 2.0, 1.0], { cor: detalhe }),
    ...[-7.4, 4.6, 5.9, 7.1].flatMap((z) => [roda(0.5, 0.35, [-1.1, 0.5, z]), roda(0.5, 0.35, [1.1, 0.5, z])]),
  ]
}

/** O motorhome da equipe: branco com a faixa dela, janelas e o toldo aberto do lado. */
export function motorhome(corpo: number, detalhe: number): BufferGeometry[] {
  return [
    peca(caixaG(2.5, 3.3, 12), [0, 2.05, 0], { cor: 0xf3f4f6 }),
    peca(caixaG(2.52, 0.6, 11.6), [0, 1.5, 0], { cor: corpo }),
    peca(caixaG(2.52, 0.7, 10), [0, 2.75, 0.5], { cor: 0x1f2937 }),
    peca(caixaG(2.3, 1.2, 0.05), [0, 2.5, -6.02], { cor: 0x1f2937 }),
    peca(caixaG(3, 0.08, 8), [2.75, 3.3, 0], { cor: detalhe }),
    ...[-3.8, 3.8].map((z) => peca(new CylinderGeometry(0.04, 0.04, 3.3, 5), [4.1, 1.65, z], { cor: 0xd1d5db })),
    ...[-4, 4].flatMap((z) => [roda(0.5, 0.35, [-1.1, 0.5, z]), roda(0.5, 0.35, [1.1, 0.5, z])]),
  ]
}

/** Atrás de cada garagem, o caminhão e o motorhome da equipe, de frente para ela. */
function paddock(p: Pista, pit: Pit, doJogador: number, alt: Altura, ocupado: (x: number, y: number) => boolean, postas: Area[]): BufferGeometry[] {
  const partes: BufferGeometry[] = [], atras = portaDasGaragens(p) + GARAGEM_3D.fundo + 5
  pit.garagens.forEach((s, k) => {
    const i = ((Math.round(s / (p.comprimento / p.n)) % p.n) + p.n) % p.n
    const a = areaAoLado(p, i, pit.lado, atras, Math.min(9, pit.largura / 2 - 1), 9)
    if (!cabe(a, p, ocupado, alt, postas, atras - 1, 2)) return
    postas.push(a)
    const id = identidade(GARAGENS.equipes[k], doJogador), m = naAreaM(a, pit.lado, alt(a.x, a.y) - 0.05)
    partes.push(...mover(caminhao(id.corpo, id.detalhe), new Matrix4().makeTranslation(-3.6, 0, 0.6).premultiply(m)))
    partes.push(...mover(motorhome(id.corpo, id.detalhe), new Matrix4().makeTranslation(3.4, 0, -1.5).premultiply(m)))
  })
  return partes
}

/** Um carro de passeio (4,3 m), branco: a cor vem de cada instância. Vidros e pneus ficam escuros. */
function carroDePasseio(): BufferGeometry {
  return mergeGeometries([
    peca(caixaG(1.8, 0.7, 4.3), [0, 0.6, 0], { cor: 0xffffff }),
    peca(caixaG(1.6, 0.6, 2.2), [0, 1.2, 0.2], { cor: 0x2a2f38 }),
    peca(caixaG(1.62, 0.12, 2.0), [0, 1.52, 0.2], { cor: 0xffffff }),
    ...[-1.35, 1.35].flatMap((z) => [roda(0.33, 0.25, [-0.82, 0.33, z]), roda(0.33, 0.25, [0.82, 0.33, z])]),
  ])!
}

const CORES_CARROS = [0xf4f4f4, 0xc0c4ca, 0x1f2328, 0xb91c1c, 0x1d4ed8, 0x6b7280, 0xe5e7eb, 0x14532d, 0xd97706, 0x7c2d12]

/** Estacionamentos do público: o chão com as vagas pintadas (em `chao`) e onde vai cada carro. */
function estacionamentos(p: Pista, alt: Altura, ocupado: (x: number, y: number) => boolean, postas: Area[], rnd: () => number): { chao: BufferGeometry[]; carros: { m: Matrix4; cor: number }[] } {
  const E = ENTORNO, [mc, mf] = E.estacionamento, chao: BufferGeometry[] = [], carros: { m: Matrix4; cor: number }[] = []
  const passo = Math.max(1, Math.round(p.n / 30)), feitos: Area[] = []
  // de perto da largada para longe dela: o primeiro fica perto da reta dos boxes
  const ordem: number[] = []
  for (let k = 0; k * passo < p.n / 2; k++) ordem.push(k * passo, p.n - k * passo)
  for (const i of ordem) {
    if (feitos.length >= E.estacionamentos) break
    for (const lado of [1, -1]) {
      const a = areaAoLado(p, i, lado, p.muro + E.afastaEstacionamento, mc, mf)
      if (feitos.some((b) => Math.hypot(b.x - a.x, b.y - a.y) < 150) || !cabe(a, p, ocupado, alt, postas, p.muro + E.afastaEstacionamento - 2)) continue
      feitos.push(a); postas.push(a)
      const m = naAreaM(a, lado, alt(a.x, a.y))
      // o chão escuro e as linhas das vagas: duas fileiras viradas para o corredor do meio
      const partes = [peca(caixaG(2 * mc, 0.1, 2 * mf), [0, 0.02, 0], { cor: 0x4a4f57 })]
      for (let x = -mc + 2; x <= mc - 2; x += 2.8) for (const z of [-mf + 3.5, mf - 3.5]) partes.push(peca(caixaG(0.12, 0.02, 5), [x, 0.08, z], { cor: 0xe5e7eb }))
      chao.push(...mover(partes, m))
      for (let x = -mc + 3.4; x < mc - 2; x += 2.8) for (const z of [-mf + 3.5, mf - 3.5]) {
        if (rnd() < 0.25) continue
        const c = new Matrix4().makeRotationY((z < 0 ? 0 : Math.PI) + (rnd() - 0.5) * 0.1).setPosition(x + (rnd() - 0.5) * 0.3, 0.05, z).premultiply(m)
        carros.push({ m: c, cor: CORES_CARROS[Math.floor(rnd() * CORES_CARROS.length)] })
      }
      break
    }
  }
  return { chao, carros }
}

/** Torre de TV: andaime de 6 m, plataforma com guarda-corpo, o cinegrafista e a câmera (para -z). */
export function torreDeTV(): BufferGeometry[] {
  const ferro = 0x9ca3af, partes: BufferGeometry[] = []
  for (const x of [-1, 1]) for (const z of [-1, 1]) partes.push(peca(caixaG(0.12, 6, 0.12), [x, 3, z], { cor: ferro }))
  for (const y of [1.5, 3, 4.5]) for (const s of [-1, 1]) {
    partes.push(peca(caixaG(2, 0.08, 0.08), [0, y, s], { cor: ferro }), peca(caixaG(0.08, 0.08, 2), [s, y, 0], { cor: ferro }))
  }
  partes.push(
    peca(caixaG(2.6, 0.15, 2.6), [0, 6.05, 0], { cor: 0x6b7280 }),
    peca(caixaG(2.6, 0.06, 0.06), [0, 7, 1.27], { cor: 0xfacc15 }),
    peca(caixaG(0.06, 0.06, 2.6), [-1.27, 7, 0], { cor: 0xfacc15 }), peca(caixaG(0.06, 0.06, 2.6), [1.27, 7, 0], { cor: 0xfacc15 }),
    ...[[-1.27, 1.27], [1.27, 1.27], [-1.27, -1.27], [1.27, -1.27]].map(([x, z]) => peca(caixaG(0.06, 0.9, 0.06), [x, 6.55, z], { cor: 0xfacc15 })),
    // o cinegrafista atrás da câmera
    peca(caixaG(0.38, 0.8, 0.26), [0.1, 6.53, 0.35], { cor: 0x1f2937 }),
    peca(caixaG(0.46, 0.62, 0.3), [0.1, 7.24, 0.35], { cor: 0x111827 }),
    peca(new SphereGeometry(0.14, 10, 8), [0.1, 7.7, 0.35], { cor: 0xd8a27a }),
    peca(caixaG(0.3, 0.12, 0.3), [0.1, 7.86, 0.35], { cor: 0x1d4ed8 }),
    // a câmera no tripé, mirando a curva
    peca(new CylinderGeometry(0.04, 0.06, 1.05, 5), [0.1, 6.65, -0.3], { cor: 0x374151 }),
    peca(caixaG(0.3, 0.36, 0.75), [0.1, 7.35, -0.35], { cor: 0x111827 }),
    peca(new CylinderGeometry(0.13, 0.11, 0.45, 10), [0.1, 7.35, -0.92], { rx: Math.PI / 2, cor: 0x0b0b0b }),
  )
  return partes
}

/** Giro (rotation.y) que vira o -z local de (x, y) para o alvo (coordenadas da física). */
const mirando = (x: number, y: number, ax: number, ay: number) => Math.atan2(-(ax - x), ay - y)

/** Torres de TV na saída das curvas lentas, por fora delas, com a câmera mirando a tangência. */
function torres(p: Pista, alt: Altura, ocupado: (x: number, y: number) => boolean, postas: Area[]): BufferGeometry[] {
  const partes: BufferGeometry[] = [], passo = p.comprimento / p.n
  let n = 0
  for (const c of p.curvas) {
    if (n >= ENTORNO.torres) break
    if (c.raio > 90 || c.nome.endsWith("(saída)")) continue
    const i = (c.fim + Math.round(25 / passo)) % p.n, lado = -c.lado
    const a = areaAoLado(p, i, lado, p.muro + 4, 1.8, 1.8)
    if (!cabe(a, p, ocupado, alt, postas, p.muro + 3, 2)) continue
    postas.push(a)
    const meio = Math.floor((c.ini + c.fim) / 2) % p.n
    const m = new Matrix4().makeRotationY(mirando(a.x, a.y, p.x[meio], p.y[meio])).setPosition(a.x, alt(a.x, a.y) - 0.1, -a.y)
    partes.push(...mover(torreDeTV(), m)); n++
  }
  return partes
}

/** Tela dos telões: o mapa da pista (norte para cima) com o nome dela e o "AO VIVO". */
export const TELA = { larg: 9, alto: 5, px: [512, 288] as const, mapa: [24, 54, 464, 214] as const }

/** Onde o ponto (x, y) da pista cai na tela (m, a partir do meio dela, y para cima). */
export function noMapa(p: Pista): (x: number, y: number) => [number, number] {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (let i = 0; i < p.n; i++) { x0 = Math.min(x0, p.x[i]); x1 = Math.max(x1, p.x[i]); y0 = Math.min(y0, p.y[i]); y1 = Math.max(y1, p.y[i]) }
  const [W, H] = TELA.px, [mx, my, mw, mh] = TELA.mapa
  const e = Math.min(mw / Math.max(1, x1 - x0), mh / Math.max(1, y1 - y0))
  const ox = mx + (mw - (x1 - x0) * e) / 2, oy = my + (mh - (y1 - y0) * e) / 2
  return (x, y) => [((ox + (x - x0) * e) / W - 0.5) * TELA.larg, (0.5 - (oy + (y1 - y) * e) / H) * TELA.alto]
}

function texTela(p: Pista): CanvasTexture {
  const [W, H] = TELA.px, cv = document.createElement("canvas"); cv.width = W; cv.height = H
  const x = cv.getContext("2d")!, g = x.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, "#0b1a33"); g.addColorStop(1, "#13284d")
  x.fillStyle = g; x.fillRect(0, 0, W, H)
  const mapa = noMapa(p), px = (q: [number, number]): [number, number] => [(q[0] / TELA.larg + 0.5) * W, (0.5 - q[1] / TELA.alto) * H]
  x.lineJoin = "round"; x.lineCap = "round"
  for (const [cor, larg] of [["#f8fafc", 9], ["#334155", 4]] as const) {
    x.strokeStyle = cor; x.lineWidth = larg; x.beginPath()
    for (let i = 0; i <= p.n; i += 2) { const [a, b] = px(mapa(p.x[i % p.n], p.y[i % p.n])); if (i) x.lineTo(a, b); else x.moveTo(a, b) }
    x.closePath(); x.stroke()
  }
  // a largada: um traço quadriculado na linha
  const [lx, ly] = px(mapa(p.x[0], p.y[0]))
  for (let k = 0; k < 4; k++) { x.fillStyle = (k & 1) ^ (k >> 1) ? "#111827" : "#f8fafc"; x.fillRect(lx - 6 + (k % 2) * 6, ly - 6 + (k >> 1) * 6, 6, 6) }
  x.fillStyle = "#f8fafc"; x.font = "bold 26px system-ui, sans-serif"; x.textBaseline = "middle"
  const titulo = `AUTODASH · ${p.def.nome.toUpperCase()}`
  if (x.measureText(titulo).width > 360) x.font = `bold ${Math.floor(26 * 360 / x.measureText(titulo).width)}px system-ui, sans-serif`
  x.fillText(titulo, 20, 28)
  x.fillStyle = "#dc2626"; x.beginPath(); x.arc(W - 118, 28, 8, 0, Math.PI * 2); x.fill()
  x.fillStyle = "#f8fafc"; x.font = "bold 22px system-ui, sans-serif"; x.fillText("AO VIVO", W - 104, 29)
  const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace
  return t
}

/** Estrutura do telão (pés e moldura), para +z: a tela fica na frente, em z = 0. */
function moldura(): BufferGeometry[] {
  return [
    ...[-3.6, 3.6].map((x) => peca(caixaG(0.4, 7.5, 0.4), [x, 3.75, -0.35], { cor: 0x374151 })),
    peca(caixaG(TELA.larg + 0.6, TELA.alto + 0.6, 0.5), [0, 7.5, -0.3], { cor: 0x1f2937 }),
    peca(caixaG(TELA.larg + 0.6, 0.5, 0.06), [0, 7.5 + TELA.alto / 2 + 0.55, -0.05], { cor: 0xd11a2a }),
  ]
}

/** Telões antes das curvas lentas, por fora, virados para quem chega. Devolve onde fica cada tela. */
function teloes(p: Pista, alt: Altura, ocupado: (x: number, y: number) => boolean, postas: Area[]): { partes: BufferGeometry[]; telas: Matrix4[] } {
  const partes: BufferGeometry[] = [], telas: Matrix4[] = [], passo = p.comprimento / p.n
  for (const c of p.curvas) {
    if (telas.length >= ENTORNO.teloes) break
    if (c.raio > 120 || c.nome.endsWith("(saída)")) continue
    const i = (c.ini - Math.round(15 / passo) + p.n) % p.n, lado = -c.lado
    const a = areaAoLado(p, i, lado, p.muro + 6, 5.2, 2)
    if (!cabe(a, p, ocupado, alt, postas, p.muro + 5, 2.5)) continue
    postas.push(a)
    // a frente (+z) para um ponto 90 m antes, no meio da pista: quem chega lê a tela
    const j = (i - Math.round(90 / passo) + p.n) % p.n
    const m = new Matrix4().makeRotationY(mirando(a.x, a.y, p.x[j], p.y[j]) + Math.PI).setPosition(a.x, alt(a.x, a.y) - 0.1, -a.y)
    partes.push(...mover(moldura(), m))
    telas.push(new Matrix4().makeTranslation(0, 7.5, 0).premultiply(m))
  }
  return { partes, telas }
}

/** A roda-gigante: o pé (parado) e a roda (gira em z, com o eixo na origem). Plano da roda: xy. */
export function rodaGigante(): { pe: BufferGeometry[]; roda: BufferGeometry[]; cabine: BufferGeometry } {
  const R = ENTORNO.roda, h = R.eixo, abre = 7.5, perna = Math.hypot(abre, h)
  const pe = [
    peca(caixaG(19, 0.4, 7), [0, 0.2, 0], { cor: 0x9ca3af }),
    ...[-2.4, 2.4].flatMap((z) => [-1, 1].map((s) => peca(caixaG(0.5, perna, 0.5), [s * abre / 2, h / 2, z], { rz: s * Math.atan2(abre, h), cor: 0xf8fafc }))),
    peca(new CylinderGeometry(0.45, 0.45, 5.4, 12), [0, h, 0], { rx: Math.PI / 2, cor: 0x6b7280 }),
    // a bilheteria
    peca(caixaG(3, 2.4, 2.2), [9, 1.4, 3.6], { cor: 0xfacc15 }),
    peca(caixaG(3.4, 0.25, 2.6), [9, 2.7, 3.6], { cor: 0xd11a2a }),
  ]
  const roda: BufferGeometry[] = []
  for (const z of [-1.6, 1.6]) {
    roda.push(peca(new TorusGeometry(R.raio, 0.22, 6, 48), [0, 0, z], { cor: 0xf8fafc }))
    roda.push(peca(new TorusGeometry(R.raio * 0.55, 0.12, 5, 32), [0, 0, z], { cor: 0xf8fafc }))
    for (let k = 0; k < 16; k++) {
      const a = k * Math.PI / 8
      roda.push(peca(caixaG(0.14, R.raio, 0.14), [Math.cos(a) * R.raio / 2, Math.sin(a) * R.raio / 2, z], { rz: a - Math.PI / 2, cor: k % 2 ? 0xdc2626 : 0xf8fafc }))
    }
  }
  for (let k = 0; k < R.cabines; k++) {
    const a = k * 2 * Math.PI / R.cabines
    roda.push(peca(caixaG(0.12, 0.12, 3.4), [Math.cos(a) * R.raio, Math.sin(a) * R.raio, 0], { cor: 0x6b7280 }))
  }
  roda.push(peca(new CylinderGeometry(0.9, 0.9, 3.6, 12), [0, 0, 0], { rx: Math.PI / 2, cor: 0xdc2626 }))
  // a cabine pendurada: o gancho em cima (no aro, y = 0), a caixa embaixo. Branca: a cor vem da instância
  const cabine = mergeGeometries([
    peca(caixaG(0.1, 1.1, 0.1), [0, -0.55, 0], { cor: 0x6b7280 }),
    peca(caixaG(1.9, 0.18, 1.9), [0, -1.15, 0], { cor: 0xffffff }),
    peca(caixaG(1.6, 1.0, 1.6), [0, -1.75, 0], { cor: 0x9fb8cc }),
    peca(caixaG(1.7, 0.5, 1.7), [0, -2.45, 0], { cor: 0xffffff }),
  ])!
  return { pe, roda, cabine }
}

/** O helicóptero da TV (o nariz para -z): o corpo, o rotor de cima e o do rabo. */
export function helicoptero(): { corpo: BufferGeometry; rotor: BufferGeometry; cauda: BufferGeometry } {
  const azul = 0x1d4ed8
  const corpo = mergeGeometries([
    peca(new SphereGeometry(1.1, 14, 10).scale(1, 0.95, 1.7), [0, 0, 0], { cor: azul }),
    peca(new SphereGeometry(0.9, 12, 8).scale(1, 0.8, 1), [0, 0.2, -0.95], { cor: 0x1f2937 }),
    peca(new CylinderGeometry(0.12, 0.26, 4.6, 8), [0, 0.3, 3.6], { rx: Math.PI / 2, cor: azul }),
    peca(caixaG(0.1, 1.2, 0.8), [0, 0.85, 5.75], { cor: 0xf8fafc }),
    peca(caixaG(1.4, 0.08, 0.5), [0, 0.35, 5.2], { cor: azul }),
    peca(new CylinderGeometry(0.1, 0.12, 0.5, 6), [0, 1.2, 0], { cor: 0x374151 }),
    ...[-0.8, 0.8].flatMap((x) => [
      peca(caixaG(0.1, 0.1, 3.2), [x, -1.35, 0], { cor: 0x374151 }),
      ...[-0.8, 0.8].map((z) => peca(caixaG(0.08, 0.6, 0.08), [x, -1.05, z], { cor: 0x374151 })),
    ]),
  ])!
  const rotor = mergeGeometries([peca(caixaG(10, 0.05, 0.3), [0, 0, 0], { cor: 0x111827 }), peca(caixaG(0.3, 0.05, 10), [0, 0, 0], { cor: 0x111827 })])!
  const cauda = mergeGeometries([peca(caixaG(0.04, 1.6, 0.16), [0, 0, 0], { cor: 0x111827 }), peca(caixaG(0.04, 0.16, 1.6), [0, 0, 0], { cor: 0x111827 })])!
  return { corpo, rotor, cauda }
}

/** O que acompanha cada quadro: a roda-gigante, o helicóptero e os pontos dos telões. */
export class Entorno {
  /** O chão das áreas que este arquivo ocupou (as árvores e a estação não nascem dentro). */
  readonly areas: Area[] = []
  private roda: { giro: Mesh; cabines: InstancedMesh; base: Matrix4 } | null = null
  private heli: { g: Group; rotor: Mesh; cauda: Mesh; cx: number; cy: number; r: number } | null = null
  private pontos: InstancedMesh | null = null
  private telas: Matrix4[] = []
  private mapa: ((x: number, y: number) => [number, number]) | null = null
  private alt: Altura
  private m = new Matrix4()
  private m2 = new Matrix4()

  constructor(s: Scene, p: Pista, amb: Ambiente, alt: Altura, ocupado: (x: number, y: number) => boolean, doJogador = -1) {
    this.alt = alt
    const postas = this.areas, rnd = sorteio(1515), cidade = amb.boxes === false
    const material = new MeshLambertMaterial({ vertexColors: true })
    const fixas: BufferGeometry[] = []
    if (p.pit) fixas.push(...paddock(p, p.pit, doJogador, alt, ocupado, postas))
    // num interior (o quarto, o subsolo: estudo 19) não há torre de TV, telão nem helicóptero: não
    // cabem embaixo do teto e não fazem sentido dentro de casa
    const dentro = amb.interior === true
    if (!dentro) fixas.push(...torres(p, alt, ocupado, postas))
    const tv = dentro ? { partes: [], telas: [] } : teloes(p, alt, ocupado, postas)
    fixas.push(...tv.partes)
    if (!cidade) {
      const e = estacionamentos(p, alt, ocupado, postas, rnd)
      fixas.push(...e.chao)
      if (e.carros.length) {
        const carros = new InstancedMesh(carroDePasseio(), material, e.carros.length), c = new Color()
        e.carros.forEach((q, k) => { carros.setMatrixAt(k, q.m); carros.setColorAt(k, c.setHex(q.cor)) })
        s.add(carros)
      }
      this.montarRoda(s, p, alt, ocupado, postas, material, fixas)
    }
    if (fixas.length) s.add(new Mesh(mergeGeometries(fixas)!, material))
    if (tv.telas.length) {
      const tela = new PlaneGeometry(TELA.larg, TELA.alto)
      const geo = mergeGeometries(tv.telas.map((m) => tela.clone().applyMatrix4(m)))!
      s.add(new Mesh(geo, new MeshBasicMaterial({ map: texTela(p) })))
      this.telas = tv.telas; this.mapa = noMapa(p)
      this.pontos = new InstancedMesh(new CircleGeometry(0.2, 16), new MeshBasicMaterial({ color: 0xfacc15 }), tv.telas.length)
      this.pontos.frustumCulled = false
      s.add(this.pontos)
    }
    if (!amb.escuro && !dentro) this.montarHeli(s, p, material)
  }

  private montarRoda(s: Scene, p: Pista, alt: Altura, ocupado: (x: number, y: number) => boolean, postas: Area[], material: MeshLambertMaterial, fixas: BufferGeometry[]) {
    const R = ENTORNO.roda, passo = Math.max(1, Math.round(p.n / 40))
    for (let k = 0; k * passo < p.n; k++) {
      // perto da largada primeiro, andando para os dois lados
      const i = k % 2 ? (k >> 1) * passo + passo : (p.n - (k >> 1) * passo) % p.n
      for (const lado of [1, -1]) {
        const a = areaAoLado(p, i, lado, p.muro + 30, 11, 5)
        if (!cabe(a, p, ocupado, alt, postas, p.muro + 26, 1.5)) continue
        postas.push(a)
        const base = naAreaM(a, lado, alt(a.x, a.y), false)
        const r = rodaGigante()
        fixas.push(...mover(r.pe, base))
        const giro = new Mesh(mergeGeometries(r.roda)!, material)
        giro.matrixAutoUpdate = false
        s.add(giro)
        const cabines = new InstancedMesh(r.cabine, material, R.cabines), c = new Color()
        for (let n = 0; n < R.cabines; n++) cabines.setColorAt(n, c.setHex([0xdc2626, 0xfacc15, 0x1d4ed8, 0x16a34a][n % 4]))
        cabines.frustumCulled = false
        s.add(cabines)
        this.roda = { giro, cabines, base: new Matrix4().makeTranslation(0, R.eixo, 0).premultiply(base) }
        this.girarRoda(0)
        return
      }
    }
  }

  private montarHeli(s: Scene, p: Pista, material: MeshLambertMaterial) {
    const { cx, cy, raio } = caixa(p), h = helicoptero(), g = new Group()
    const rotor = new Mesh(h.rotor, material); rotor.position.y = 1.47
    const cauda = new Mesh(h.cauda, material); cauda.position.set(0.12, 0.85, 5.75)
    g.add(new Mesh(h.corpo, material), rotor, cauda)
    g.rotation.order = "YXZ"
    s.add(g)
    this.heli = { g, rotor, cauda, cx, cy, r: Math.max(ENTORNO.heli.raio, raio * 0.55) }
  }

  private girarRoda(t: number) {
    const R = ENTORNO.roda, r = this.roda!, th = t * R.giro
    r.giro.matrix.copy(r.base).multiply(this.m.makeRotationZ(th))
    for (let n = 0; n < R.cabines; n++) {
      const a = th + n * 2 * Math.PI / R.cabines
      // as cabines ficam de pé: só mudam de lugar, não giram
      r.cabines.setMatrixAt(n, this.m2.copy(r.base).multiply(this.m.makeTranslation(Math.cos(a) * R.raio, Math.sin(a) * R.raio, 0)))
    }
    r.cabines.instanceMatrix.needsUpdate = true
  }

  /** Um quadro: `t` em s; (x, y) é onde o jogador está (o ponto dos telões). */
  quadro(t: number, x: number, y: number) {
    if (this.roda) this.girarRoda(t)
    if (this.heli) {
      const H = this.heli, fi = t * ENTORNO.heli.velocidade / H.r
      const hx = H.cx + Math.cos(fi) * H.r, hy = H.cy + Math.sin(fi) * H.r
      H.g.position.set(hx, this.alt(hx, hy) + ENTORNO.heli.altura, -hy)
      // vai no sentido anti-horário: o nariz na tangente, inclinado para a frente e para dentro da volta
      H.g.rotation.set(-0.1, fi, 0.2)
      H.rotor.rotation.y = t * 28
      H.cauda.rotation.x = t * 40
    }
    if (this.pontos && this.mapa) {
      const [u, v] = this.mapa(x, y)
      this.telas.forEach((m, k) => this.pontos!.setMatrixAt(k, this.m2.copy(m).multiply(this.m.makeTranslation(u, v, 0.04))))
      this.pontos.instanceMatrix.needsUpdate = true
    }
  }

  /** O chão ocupado por paddock, estacionamentos, torres, telões e a roda (com folga). */
  ocupa(x: number, y: number): boolean {
    return this.areas.some((a) => naArea(a, x, y, 4))
  }
}
