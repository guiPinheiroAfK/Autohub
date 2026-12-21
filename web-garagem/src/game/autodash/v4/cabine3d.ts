// AutoDash V4 — a cabine de cada carro (dono, 18/12: "um cockpit especial para cada"). Três jeitos,
// pela classe, e o acabamento de cada carro por cima:
//
// - rua: painel com porta-luvas e saídas de ar, console no meio com a alavanca em H, banco do
//   passageiro e volante redondo com o miolo;
// - gt: gaiola de proteção pintada, painel de botões no meio, extintor no lugar do passageiro,
//   alavanca sequencial e volante de corrida, cortado embaixo, com botões;
// - protótipo: cabine apertada (laterais altas), volante retangular com tela e borboletas, e o
//   ZÊNITE aberto: do banco dele se vê a própria lataria.
//
// Cada carro escolhe o forro, os bancos, a cor de destaque (gaiola, botões, costura), o macacão do
// piloto e o painel de instrumentos (ponteiro em arco ou barra digital, e a cor da luz). As peças
// de um material viram uma malha só: a cabine inteira fica em ~10 chamadas de desenho.

import { BoxGeometry, type BufferGeometry, CylinderGeometry, Euler, Group, type Material, Matrix4, Mesh, MeshLambertMaterial, Quaternion, TorusGeometry, Vector3 } from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import type { CarroDef } from "./carro"
import { type Classe, GARAGEM } from "./carros"
import { PainelDeBordo, type TemaPainel } from "./painel3d"

export type EstiloCabine = "rua" | "gt" | "prototipo"

export interface Cabine {
  estilo: EstiloCabine
  /** Painel e laterais; o forro do teto e das portas; os bancos. */
  painel: number
  forro: number
  banco: number
  /** Gaiola, botões, miolo do volante e a manopla. */
  destaque: number
  /** A faixa na frente do painel e em cima das portas. */
  faixa: number
  /** O aro do volante (couro preto, marrom, madeira). */
  aro: number
  /** Manga do macacão do piloto. */
  macacao: number
  /** Os instrumentos: ponteiro em arco ou barra digital, e a cor da luz deles. */
  instrumentos: TemaPainel
  /** Protótipo aberto (sem teto nem colunas): onde fica o olho, no banco da própria malha. */
  aberto?: { x: number; y: number; z: number }
}

const arco = (luz: string): TemaPainel => ({ estilo: "arco", luz })
const barra = (luz: string): TemaPainel => ({ estilo: "barra", luz })

/**
 * O acabamento de cada carro (pelo id de CARROS/GARAGEM). Dono, 18/12: "não vi diferença": as
 * cores agora são de verdade diferentes onde o olho bate (o painel, o teto, a faixa na frente do
 * painel e nas portas, e o aro do volante): couro, madeira, carbono, alcantara.
 */
export const CABINES: Record<string, Omit<Cabine, "estilo">> = {
  // GT: gaiola na cor de destaque
  carcara: { painel: 0x1b1d22, forro: 0x2f3237, banco: 0x1b1c1f, destaque: 0xc0c4cc, faixa: 0x2563eb, aro: 0x0c0c0e, macacao: 0x1f3b73, instrumentos: arco("#f97316") },
  tormenta: { painel: 0x111214, forro: 0x26272b, banco: 0x141416, destaque: 0xe5b81c, faixa: 0xe5b81c, aro: 0x0c0c0e, macacao: 0x3a1010, instrumentos: barra("#facc15") },
  sucuarana: { painel: 0x3b3f45, forro: 0x4a4e55, banco: 0x0f1113, destaque: 0x0ea5e9, faixa: 0x0ea5e9, aro: 0x23262b, macacao: 0x0f3b2e, instrumentos: barra("#22d3ee") },
  brasa: { painel: 0x6b2a1a, forro: 0x8a6a50, banco: 0x7a2416, destaque: 0xb91c1c, faixa: 0xd4a373, aro: 0x2a1a12, macacao: 0x7f1d1d, instrumentos: arco("#ef4444") },
  cangaceiro: { painel: 0x8a6a48, forro: 0xb8a88f, banco: 0x6b4a2e, destaque: 0x52525b, faixa: 0x2a2622, aro: 0x3a2a1e, macacao: 0x44403c, instrumentos: arco("#84cc16") },
  // protótipos: carbono
  zenite: { painel: 0x0e0f12, forro: 0x1c1d21, banco: 0x101114, destaque: 0xe11d48, faixa: 0xe11d48, aro: 0x0c0c0e, macacao: 0xf1f5f9, instrumentos: barra("#38bdf8"), aberto: { x: 0.36, y: 0.92, z: -0.24 } },
  estrela: { painel: 0x1d1f24, forro: 0x26282d, banco: 0x101114, destaque: 0xf59e0b, faixa: 0xf59e0b, aro: 0x0c0c0e, macacao: 0x111827, instrumentos: barra("#a78bfa") },
  // rua: teto claro, bancos e painel de carro de passeio
  raijin: { painel: 0x26282c, forro: 0x9a9aa0, banco: 0x6b1d1d, destaque: 0x9ca3af, faixa: 0x991b1b, aro: 0x18181b, macacao: 0x1f2937, instrumentos: arco("#f43f5e") },
  hayate: { painel: 0x1e2a3d, forro: 0x8b95a5, banco: 0x111827, destaque: 0xef4444, faixa: 0x60a5fa, aro: 0x111827, macacao: 0x1e3a8a, instrumentos: barra("#60a5fa") },
  kitsune: { painel: 0x3b2a4f, forro: 0x6b5b7b, banco: 0x3b1f5e, destaque: 0xc4b5fd, faixa: 0xc4b5fd, aro: 0x221a2e, macacao: 0x2e1065, instrumentos: arco("#e879f9") },
  taifu: { painel: 0x5a5a5e, forro: 0xc8c3b8, banco: 0x57534e, destaque: 0xd6d3d1, faixa: 0xa8a29e, aro: 0x27272a, macacao: 0x3f3f46, instrumentos: arco("#fbbf24") },
  faisca: { painel: 0x2f3a4a, forro: 0xb5b8bd, banco: 0x1e3a8a, destaque: 0xe5e7eb, faixa: 0x22c55e, aro: 0x18181b, macacao: 0x14532d, instrumentos: arco("#4ade80") },
  tropeiro: { painel: 0x5a3a1e, forro: 0xc9b48f, banco: 0x6b4f2a, destaque: 0xd4a373, faixa: 0x8b5a2b, aro: 0x5a3418, macacao: 0x713f12, instrumentos: arco("#fde68a") },
  oni: { painel: 0x111113, forro: 0x2a2a2d, banco: 0x991b1b, destaque: 0xf97316, faixa: 0xf97316, aro: 0x0c0c0e, macacao: 0x7c2d12, instrumentos: barra("#fb923c") },
  vaqueiro: { painel: 0x6b6f76, forro: 0xa8a29e, banco: 0x5b4636, destaque: 0x9ca3af, faixa: 0x4b5563, aro: 0x3f3f46, macacao: 0x374151, instrumentos: arco("#93c5fd") },
}

const PADRAO: Omit<Cabine, "estilo"> = { painel: 0x2a2c31, forro: 0x3a3c41, banco: 0x1f2125, destaque: 0xf2c014, faixa: 0x3a3c41, aro: 0x0c0c0e, macacao: 0x2b4a7a, instrumentos: arco("#f97316") }
const ESTILO: Record<Classe, EstiloCabine> = { gt: "gt", prototipo: "prototipo", rua: "rua" }

/** A cabine de um carro pela física dele (o carro de teste e os desconhecidos: a de rua). */
export function cabineDe(def: CarroDef): Cabine {
  const c = GARAGEM.find((g) => g.def.id === def.id || g.acertos.some((a) => a.def === def))
  return { estilo: c ? ESTILO[c.classe] : "rua", ...((c && CABINES[c.id]) ?? PADRAO) }
}

/** Junta as peças por material: uma malha (uma chamada) por material. */
class Pecas {
  private readonly mapa = new Map<Material, BufferGeometry[]>()
  private readonly alvo: Group
  constructor(alvo: Group) { this.alvo = alvo }
  /** Uma caixa de w×h×d em (x, y, z), girada (x, y, z) antes de ir para lá. */
  caixa(m: Material, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
    this.por(m).push(new BoxGeometry(w, h, d).applyMatrix4(new Matrix4().makeRotationFromEuler(new Euler(rx, ry, rz))).translate(x, y, z))
  }
  /** Um tubo de raio r de `a` até `b`. */
  tubo(m: Material, a: Vector3, b: Vector3, r: number) {
    const d = b.clone().sub(a), q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.clone().normalize())
    const c = a.clone().add(b).multiplyScalar(0.5)
    this.por(m).push(new CylinderGeometry(r, r, d.length(), 8).applyQuaternion(q).translate(c.x, c.y, c.z))
  }
  geo(m: Material, g: BufferGeometry) { this.por(m).push(g) }
  private por(m: Material) { let l = this.mapa.get(m); if (!l) this.mapa.set(m, l = []); return l }
  montar() {
    for (const [m, gs] of this.mapa) this.alvo.add(new Mesh(gs.length === 1 ? gs[0] : mergeGeometries(gs)!, m))
    this.mapa.clear()
  }
}

/**
 * O protótipo aberto (dono, 21/12: "a interna do zênite… me incomoda"): antes era uma caixa com
 * paredes vermelhas altas, com o olho 80 cm atrás do banco de verdade. Agora o olho fica no banco
 * do carro e o que se vê em volta é a própria lataria (capô, para-lamas, espelhos: render3d.ts,
 * `verPorFora`); aqui só o que falta nela: o forro do vão, o painel baixo e os botões.
 */
function vaoDoBanco(p: Pecas, olho: Vector3, m: Record<"painel" | "preto" | "destaque" | "faixa" | "forro", Material>) {
  const x = olho.x, z = olho.z
  p.caixa(m.preto, 1.1, 0.03, 0.42, x + 0.1, 0.24, z) // o assoalho
  p.caixa(m.painel, 0.1, 0.34, 0.42, x + 0.62, 0.46, z) // a parede da frente do vão
  for (const s of [-1, 1]) p.caixa(m.forro, 0.7, 0.3, 0.03, x + 0.24, 0.44, z + s * 0.205)
}

/**
 * Monta a cabine (câmera de dentro, pedido do dono em 05/12) no jeito do carro. Vai dentro do
 * `chassi`, então rola, mergulha e sobe a rampa com o carro. `userData`: volante (grupo que gira
 * em x), olho (posição do olho no chassi) e painel (os instrumentos, painel3d.ts).
 */
export function montarCabine(def: CarroDef, cab: Cabine = cabineDe(def)): Group {
  const g = new Group()
  const L = def.comprimento, Wc = def.largura * 0.84
  const desloca = (def.a - def.b) / 2
  const xPara = desloca + 0.12 * L, xTopo = desloca - 0.02 * L, xTras = desloca - 0.3 * L // base e topo do para-brisa, fim do teto
  const olho = cab.aberto ? new Vector3(cab.aberto.x, cab.aberto.y, cab.aberto.z) : new Vector3(desloca - 0.12 * L, 1.13, -0.32) // esquerda da física é -z
  const lambert = (c: number) => new MeshLambertMaterial({ color: c })
  const painel = lambert(cab.painel), forro = lambert(cab.forro), banco = lambert(cab.banco), destaque = lambert(cab.destaque)
  const preto = lambert(0x0c0c0e), vermelho = lambert(0xc81e1e), faixa = lambert(cab.faixa), aro = lambert(cab.aro)
  const p = new Pecas(g), frente = xPara - 0.575 // a face do painel virada para dentro
  const apertado = cab.estilo === "prototipo"

  g.userData.parabrisa = null // o aberto não tem
  if (cab.aberto) vaoDoBanco(p, olho, { painel, preto, destaque, faixa, forro })
  else {
    // painel: do para-brisa até perto do volante, com uma aba sobre os mostradores
    // (vai até o assoalho: de dentro, a carroceria por baixo não aparece)
    p.caixa(painel, 0.55, 0.42, Wc * 0.96, xPara - 0.3, 0.61, 0)
    p.caixa(painel, 0.18, 0.04, 0.34, olho.x + 0.66, 0.93, olho.z) // a aba sobre o painel de instrumentos
    p.caixa(painel, 0.06, 0.15, 0.34, olho.x + 0.7, 0.85, olho.z) // o fundo do painel
    p.caixa(painel, xPara - xTras, 0.04, Wc * 0.92, (xPara + xTras) / 2, 0.42, 0) // assoalho
    // teto e colunas do para-brisa (o forro a ~12 cm da cabeça: mais perto, o corte da câmera o atravessava)
    p.caixa(forro, xTopo - xTras, 0.04, Wc * 0.86, (xTopo + xTras) / 2, 1.27, 0)
    const dx = xTopo - xPara, dy = 1.27 - 0.8, comp = Math.hypot(dx, dy)
    for (const z of [-Wc * 0.43, Wc * 0.43]) p.caixa(painel, comp, 0.07, 0.09, (xPara + xTopo) / 2, 1.035, z, 0, 0, Math.atan2(dy, dx))
    // onde fica o vidro da frente (parabrisa3d.ts: as gotas e o limpador na chuva)
    g.userData.parabrisa = { base: new Vector3(xPara, 0.8, 0), topo: new Vector3(xTopo, 1.27, 0), largura: Wc * 0.86 }
    // portas: o friso da janela à altura do cotovelo (no protótipo, laterais altas e mais perto)
    const zPorta = apertado ? Wc * 0.4 : Wc * 0.46
    const hPorta = apertado ? 0.62 : 0.46, yPorta = apertado ? 0.71 : 0.63
    for (const z of [-zPorta, zPorta]) {
      p.caixa(forro, xPara - xTras, hPorta, 0.06, (xPara + xTras) / 2, yPorta, z)
      p.caixa(faixa, xPara - xTras, 0.03, 0.08, (xPara + xTras) / 2, yPorta + hPorta / 2 + 0.015, z) // o friso em cima da porta
    }
    // a faixa de acabamento na frente do painel, de porta a porta (onde o olho bate)
    p.caixa(faixa, 0.02, 0.05, Wc * 0.94, frente - 0.004, 0.79, 0)

    if (cab.estilo === "rua") {
      // porta-luvas, as saídas de ar, o console com a alavanca em H e o banco do passageiro
      p.caixa(destaque, 0.02, 0.13, 0.36, frente - 0.002, 0.66, 0.33)
      for (const z of [-0.08, 0.08]) p.caixa(preto, 0.02, 0.05, 0.1, frente - 0.002, 0.75, z)
      p.caixa(painel, 0.3, 0.26, 0.24, frente - 0.12, 0.6, 0)
      p.caixa(forro, 0.75, 0.16, 0.22, olho.x + 0.1, 0.5, 0)
      p.tubo(preto, new Vector3(olho.x + 0.22, 0.58, 0), new Vector3(olho.x + 0.18, 0.76, 0), 0.012)
      p.caixa(destaque, 0.05, 0.05, 0.05, olho.x + 0.18, 0.78, 0)
      p.caixa(banco, 0.5, 0.12, 0.46, olho.x - 0.05, 0.5, 0.34)
      p.caixa(banco, 0.12, 0.6, 0.46, olho.x - 0.3, 0.8, 0.34, 0, 0, -0.15)
    } else {
      // gaiola de proteção (GT) ou as laterais do protótipo; o painel de botões no meio
      if (cab.estilo === "gt") {
        const zg = Wc * 0.4, r = 0.02, yt = 1.235 // junto do forro: mais baixo, o tubo virava uma faixa na frente do olho
        for (const z of [-zg, zg]) {
          p.tubo(destaque, new Vector3(xPara - 0.06, 0.8, z), new Vector3(xTopo - 0.05, yt, z), r) // pela coluna
          p.tubo(destaque, new Vector3(xTopo - 0.05, yt, z), new Vector3(xTras, yt, z), r) // pelo teto
          p.tubo(destaque, new Vector3(olho.x + 0.5, 0.58, z), new Vector3(olho.x - 0.4, 0.95, z), r) // a diagonal da porta
          p.tubo(destaque, new Vector3(olho.x + 0.55, 0.8, z), new Vector3(olho.x - 0.45, 0.8, z), r)
        }
        p.tubo(destaque, new Vector3(xTopo - 0.05, yt, -zg), new Vector3(xTopo - 0.05, yt, zg), 0.014) // a travessa de cima
        // extintor no lugar do passageiro, preso no assoalho
        p.tubo(vermelho, new Vector3(olho.x + 0.15, 0.45, 0.3), new Vector3(olho.x + 0.15, 0.78, 0.3), 0.06)
      }
      p.caixa(preto, 0.05, 0.2, 0.26, frente - 0.02, 0.7, 0.04)
      for (let k = 0; k < 6; k++) p.caixa(k === 0 ? vermelho : destaque, 0.02, 0.03, 0.04, frente - 0.05, 0.74 - Math.floor(k / 3) * 0.07, -0.04 + (k % 3) * 0.08)
      p.caixa(forro, 0.75, 0.2, 0.2, olho.x + 0.1, 0.52, 0)
      if (cab.estilo === "gt") {
        // alavanca sequencial à direita do volante
        p.tubo(preto, new Vector3(olho.x + 0.32, 0.6, -0.08), new Vector3(olho.x + 0.26, 0.86, -0.1), 0.014)
        p.caixa(destaque, 0.05, 0.08, 0.05, olho.x + 0.26, 0.88, -0.1)
      }
    }
  }
  p.montar()

  // o volante (gira em x) e as mãos do piloto (dono, 09/12: "não tem mão de motorista")
  const volante = new Group(), v = new Pecas(volante), luva = lambert(0x3b3e45), manga = lambert(cab.macacao)
  let maos = 0.145, alturaMaos = 0.09
  if (cab.estilo === "prototipo") {
    // retangular: duas pegas, as travessas, os botões dos lados e as borboletas atrás; a tela
    // dos instrumentos vai no meio do volante, como no protótipo de verdade (logo abaixo)
    for (const z of [-0.15, 0.15]) v.caixa(aro, 0.045, 0.2, 0.045, 0, 0, z)
    v.caixa(preto, 0.03, 0.025, 0.34, 0, 0.088, 0); v.caixa(preto, 0.03, 0.025, 0.34, 0, -0.088, 0)
    v.caixa(preto, 0.02, 0.1, 0.22, 0.012, 0, 0)
    for (let k = 0; k < 4; k++) v.caixa(destaque, 0.01, 0.014, 0.014, -0.012, -0.06, -0.075 + k * 0.05)
    for (const z of [-0.1, 0.1]) v.caixa(destaque, 0.012, 0.08, 0.05, 0.03, 0.02, z)
    maos = 0.15; alturaMaos = 0
  } else if (cab.estilo === "gt") {
    // de corrida: aro cortado embaixo, a reta no lugar, e o miolo de botões
    const arco = new TorusGeometry(0.16, 0.026, 8, 24, Math.PI * 1.6).rotateZ(-Math.PI * 0.3).rotateY(Math.PI / 2)
    v.geo(aro, arco)
    v.caixa(aro, 0.024, 0.024, 2 * 0.16 * Math.sin(Math.PI * 0.2), 0, -0.16 * Math.cos(Math.PI * 0.2), 0)
    // o miolo embaixo do centro: em cima ele tapava os instrumentos
    v.caixa(preto, 0.03, 0.07, 0.15, 0, -0.07, 0)
    for (let k = 0; k < 4; k++) v.caixa(destaque, 0.01, 0.016, 0.016, -0.018, -0.055 - Math.floor(k / 2) * 0.03, k % 2 ? 0.045 : -0.045)
    for (const ang of [Math.PI / 2, -Math.PI / 2]) v.caixa(preto, 0.02, 0.17, 0.04, 0, 0, -Math.sin(ang) * 0.085, ang)
    v.caixa(destaque, 0.03, 0.05, 0.03, 0, 0.16, 0) // a faixa do meio-dia: mostra o giro
  } else {
    // redondo, três raios e o miolo com o emblema
    v.geo(aro, new TorusGeometry(0.17, 0.024, 8, 28).rotateY(Math.PI / 2))
    for (const ang of [0, Math.PI / 2, -Math.PI / 2]) v.caixa(preto, 0.02, 0.17, 0.04, 0, -Math.cos(ang) * 0.085, -Math.sin(ang) * 0.085, ang)
    v.caixa(preto, 0.04, 0.09, 0.11, 0, -0.01, 0)
    v.caixa(destaque, 0.01, 0.03, 0.05, -0.022, -0.005, 0)
    v.caixa(destaque, 0.03, 0.05, 0.03, 0, 0.17, 0)
  }
  // cada mão: a palma escura, os quatro dedos fechados na pega, o polegar por dentro e o punho
  // na cor de destaque (dono, 21/12: eram dois blocos)
  for (const lado of [-1, 1]) {
    const z = lado * maos
    v.caixa(preto, 0.055, 0.085, 0.06, 0, alturaMaos, z)
    for (let k = 0; k < 4; k++) v.caixa(luva, 0.05, 0.018, 0.062 - 0.004 * Math.abs(k - 1), -0.012, alturaMaos + 0.034 - k * 0.0225, z, 0, 0, 0.12)
    v.caixa(luva, 0.03, 0.02, 0.05, -0.022, alturaMaos + 0.045, z - lado * 0.034, lado * 0.5)
    v.caixa(destaque, 0.06, 0.022, 0.058, -0.012, alturaMaos - 0.056, z + lado * 0.004, 0, 0, -0.2)
  }
  v.montar()
  const coluna = new Group(); coluna.position.set(olho.x + 0.46, olho.y - (cab.aberto ? 0.25 : 0.3), olho.z); coluna.rotation.z = -0.45 // o rosto do volante olha para o motorista, um pouco para cima
  // os antebraços ficam na coluna, que não gira, descendo para o colo: presos ao volante eles
  // subiam na tela a cada curva (dono, 09/12)
  const bracos = new Pecas(coluna)
  for (const lado of [-1, 1]) bracos.caixa(manga, 0.26, 0.065, 0.07, -0.16, alturaMaos - 0.15, lado * (maos + 0.015), 0, 0, -0.35)
  bracos.montar()
  // os instrumentos (painel3d.ts) atrás do volante, sob a aba, virados para o motorista
  // (~20° abaixo do olhar: entre o aro e o miolo do volante, como num carro)
  const instrumentos = new PainelDeBordo(cab.instrumentos)
  if (cab.estilo === "prototipo") {
    // no volante: gira com ele
    instrumentos.malha.scale.setScalar(0.66); instrumentos.malha.position.set(-0.004, 0.012, 0); instrumentos.malha.rotation.set(0, -Math.PI / 2, 0)
    volante.add(instrumentos.malha)
  } else {
    instrumentos.malha.position.set(olho.x + 0.665, 0.848, olho.z); instrumentos.malha.rotation.set(0, -Math.PI / 2, 0); instrumentos.malha.rotateX(-0.2)
    g.add(instrumentos.malha)
  }
  g.userData.painel = instrumentos
  coluna.add(volante); g.add(coluna)
  g.userData.volante = volante
  g.userData.olho = olho
  g.userData.cabine = cab
  return g
}
