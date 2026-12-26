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
// paradas viram uma malha só, pintada por vértice (a cor de cada material vai no vértice), e o
// volante outra: sobra chamada para o que se mexe.
//
// A troca de marcha por dentro (dono, 24/12: "sentir como se fosse um piloto de vdd"; troca3d.ts):
// a alavanca existe (H ou sequencial) e anda com a mão; as borboletas ficam atrás do volante e
// giram com ele, com o clique visível; as mãos e os antebraços são peças à parte, que o quadro
// (`animarCabine`) põe no aro ou na manopla. A cabine fica em 10 chamadas no máximo.
//
// No grampo (estudo 20, frente C): mão sobre mão, como no piloto de fora (troca3d.ts, PEGADA),
// sem os braços se cruzarem; e o indicador de cada mão é uma peça dela (os vértices andam, sem
// chamada a mais) que estica até a borboleta e puxa no clique.

import { BoxGeometry, BufferAttribute, type BufferGeometry, CylinderGeometry, Euler, Group, Matrix4, Mesh, MeshLambertMaterial, Quaternion, TorusGeometry, Vector3 } from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import type { Carro, CarroDef } from "./carro"
import { type Classe, GARAGEM } from "./carros"
import { PainelDeBordo, type TemaPainel } from "./painel3d"
import { type Jeito, type MaoNaTroca, type MaoNoAro, jeitoDe, jeitoDoCarro, novaMaoNaTroca, novaMaoNoAro, passoDaTroca, passoDasMaos, psiDaMao, saiDaMao } from "./troca3d"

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

/**
 * Junta as peças numa malha só (uma chamada): cada peça leva a cor do "material" dela pintada
 * nos vértices, e a malha usa um Lambert branco que lê essas cores (o mesmo tom de antes).
 */
class Pecas {
  private readonly gs: BufferGeometry[] = []
  private readonly alvo: Group
  constructor(alvo: Group) { this.alvo = alvo }
  /** Uma caixa de w×h×d em (x, y, z), girada (x, y, z) antes de ir para lá. */
  caixa(m: MeshLambertMaterial, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
    this.geo(m, new BoxGeometry(w, h, d).applyMatrix4(new Matrix4().makeRotationFromEuler(new Euler(rx, ry, rz))).translate(x, y, z))
  }
  /** Um tubo de raio r de `a` até `b`. */
  tubo(m: MeshLambertMaterial, a: Vector3, b: Vector3, r: number) {
    const d = b.clone().sub(a), q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.clone().normalize())
    const c = a.clone().add(b).multiplyScalar(0.5)
    this.geo(m, new CylinderGeometry(r, r, d.length(), 8).applyQuaternion(q).translate(c.x, c.y, c.z))
  }
  geo(m: MeshLambertMaterial, g: BufferGeometry) {
    const n = g.getAttribute("position").count, cor = new Float32Array(3 * n), { r, g: gg, b } = m.color
    for (let k = 0; k < n; k++) { cor[3 * k] = r; cor[3 * k + 1] = gg; cor[3 * k + 2] = b }
    g.setAttribute("color", new BufferAttribute(cor, 3))
    this.gs.push(g)
  }
  /** A malha pintada (sem pôr em lugar nenhum). */
  malha(m: MeshLambertMaterial): Mesh {
    const g = this.gs.length === 1 ? this.gs[0] : mergeGeometries(this.gs)!
    if (this.gs.length > 1) for (const x of this.gs) x.dispose()
    this.gs.length = 0
    return new Mesh(g, m)
  }
  montar(m: MeshLambertMaterial) { this.alvo.add(this.malha(m)) }
}

/** O Lambert que lê a cor de cada vértice (as peças pintadas de `Pecas`). */
const pintado = () => new MeshLambertMaterial({ vertexColors: true })

/**
 * O protótipo aberto (dono, 21/12: "a interna do zênite… me incomoda"): antes era uma caixa com
 * paredes vermelhas altas, com o olho 80 cm atrás do banco de verdade. Agora o olho fica no banco
 * do carro e o que se vê em volta é a própria lataria (capô, para-lamas, espelhos: render3d.ts,
 * `verPorFora`); aqui só o que falta nela: o forro do vão, o painel baixo e os botões.
 */
function vaoDoBanco(p: Pecas, olho: Vector3, m: Record<"painel" | "preto" | "destaque" | "faixa" | "forro", MeshLambertMaterial>) {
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
      // (a alavanca, que se mexe, vem depois: `alavancaDe`)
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
    }
  }
  const vc = pintado()
  p.montar(vc)

  // o volante (gira em x) e as mãos do piloto (dono, 09/12: "não tem mão de motorista")
  const volante = new Group(), v = new Pecas(volante), luva = lambert(0x3b3e45), manga = new MeshLambertMaterial({ color: cab.macacao })
  let maos = 0.145, alturaMaos = 0.09
  /** As borboletas: o centro (no volante) e o lado de dentro, onde ficam presas. */
  let borb = { x: 0.035, y: 0.04, z: 0.11 }
  if (cab.estilo === "prototipo") {
    // retangular: duas pegas, as travessas e os botões dos lados (as borboletas atrás vêm à
    // parte, para o clique); a tela dos instrumentos vai no meio do volante, como no protótipo
    // de verdade (logo abaixo)
    for (const z of [-0.15, 0.15]) v.caixa(aro, 0.045, 0.2, 0.045, 0, 0, z)
    v.caixa(preto, 0.03, 0.025, 0.34, 0, 0.088, 0); v.caixa(preto, 0.03, 0.025, 0.34, 0, -0.088, 0)
    v.caixa(preto, 0.02, 0.1, 0.22, 0.012, 0, 0)
    for (let k = 0; k < 4; k++) v.caixa(destaque, 0.01, 0.014, 0.014, -0.012, -0.06, -0.075 + k * 0.05)
    maos = 0.15; alturaMaos = 0; borb = { x: 0.03, y: 0.02, z: 0.1 }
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
    v.caixa(destaque, 0.03, 0.05, 0.03, 0, 0.17, 0) // a faixa do meio-dia: mostra o giro
  }
  v.montar(vc)
  // as borboletas: presas pelo lado de dentro, a ponta vem para o piloto no clique
  const borboletas: Group[] = []
  for (const lado of [-1, 1]) {
    const b = new Pecas(new Group())
    b.caixa(destaque, 0.012, 0.08, 0.05, 0, 0, lado * 0.025)
    const piv = new Group(); piv.position.set(borb.x, borb.y, lado * (borb.z - 0.025)); piv.add(b.malha(vc))
    volante.add(piv); borboletas.push(piv)
  }
  const coluna = new Group(); coluna.position.set(olho.x + 0.46, olho.y - (cab.aberto ? 0.25 : 0.3), olho.z); coluna.rotation.z = -0.45 // o rosto do volante olha para o motorista, um pouco para cima
  coluna.updateMatrix()
  // cada mão: a palma escura, os quatro dedos fechados na pega, o polegar por dentro e o punho
  // na cor de destaque (dono, 21/12: eram dois blocos); a origem é o meio da pegada
  const maoMalhas: Mesh[] = [], antebracos: Mesh[] = []
  for (const lado of [-1, 1]) {
    const m = new Pecas(new Group())
    m.caixa(preto, 0.055, 0.085, 0.06, 0, 0, 0)
    for (let k = 0; k < 4; k++) m.caixa(luva, 0.05, 0.018, 0.062 - 0.004 * Math.abs(k - 1), -0.012, 0.034 - k * 0.0225, 0, 0, 0, 0.12)
    m.caixa(luva, 0.03, 0.02, 0.05, -0.022, 0.045, -lado * 0.034, lado * 0.5)
    m.caixa(destaque, 0.06, 0.022, 0.058, -0.012, -0.056, lado * 0.004, 0, 0, -0.2)
    // o indicador, por último (os vértices dele andam: `posarDedo`), deitado no eixo x da origem
    m.geo(luva, new BoxGeometry(1, 1, 1).translate(0.5, 0, 0).scale(DEDO.comprimento, 0.015, 0.017))
    const malha = m.malha(vc); coluna.add(malha); maoMalhas.push(malha)
    // o antebraço: do punho (a origem) até o cotovelo, esticado pelo quadro
    const ab = new Mesh(new BoxGeometry(1, 0.065, 0.07).translate(0.5, 0, 0), manga); coluna.add(ab); antebracos.push(ab)
  }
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
  // a alavanca do câmbio (H ou sequencial): presa embaixo, gira para trás e para a frente (e de lado no H)
  const al = alavancaDe(cab, olho), alavanca = new Group(), pa = new Pecas(new Group())
  alavanca.position.copy(al.base)
  pa.tubo(preto, new Vector3(), al.topo, al.estilo === "gt" ? 0.014 : 0.012)
  pa.caixa(destaque, 0.05, al.estilo === "gt" ? 0.08 : 0.05, 0.05, al.bola.x, al.bola.y, al.bola.z)
  alavanca.add(pa.malha(vc)); g.add(alavanca)
  g.userData.volante = volante
  g.userData.olho = olho
  g.userData.cabine = cab
  g.userData.viva = cabineViva(def, cab, coluna, volante, maoMalhas, antebracos, alavanca, al.bola, borboletas, maos, alturaMaos, borb)
  posarCabine(g.userData.viva as CabineViva)
  return g
}

/** Onde fica a alavanca de cada jeito de cabine (m do chassi): a base, e o alto do cabo e o meio da bola (da base). */
function alavancaDe(cab: Cabine, olho: Vector3) {
  if (cab.estilo === "rua") return { estilo: "rua", base: new Vector3(olho.x + 0.22, 0.58, 0), topo: new Vector3(-0.04, 0.18, 0), bola: new Vector3(-0.04, 0.2, 0) }
  if (cab.estilo === "gt") return { estilo: "gt", base: new Vector3(olho.x + 0.32, 0.6, -0.08), topo: new Vector3(-0.06, 0.26, -0.02), bola: new Vector3(-0.06, 0.28, -0.02) }
  // o protótipo só mostra a dele quando a vitrine força a alavanca: no banco, à direita
  return { estilo: "prototipo", base: new Vector3(olho.x + 0.28, olho.y - 0.45, olho.z + 0.25), topo: new Vector3(-0.04, 0.2, 0.01), bola: new Vector3(-0.04, 0.22, 0.01) }
}

/** O que se mexe na cabine (em `userData.viva`), na coluna do volante (que não gira). */
export interface CabineViva {
  def: CarroDef
  /** O jeito do carro (sem a embreagem) e se a cabine tem alavanca de verdade. */
  doCarro: "alavanca" | "borboleta"; temAlavanca: boolean
  coluna: Group; volante: Group
  maos: [Mesh, Mesh]; antebracos: [Mesh, Mesh]
  alavanca: Group; bola: Vector3
  borboletas: [Group, Group]
  /** A pegada de cada mão no volante (m, no volante), o cotovelo no aro e o da direita na alavanca (na coluna). */
  pega: [Vector3, Vector3]; cotovelo: [Vector3, Vector3]; cotoveloNaAlavanca: Vector3
  /** A mão na manopla: a volta dela (na coluna) e onde a palma fica (m acima da bola, na coluna). */
  qAlavanca: Quaternion; sobreBola: Vector3; bojo: Vector3
  /** Da cabine para a coluna. */
  daCabine: Matrix4
  troca: MaoNaTroca
  /** Onde estão agora (na coluna): as mãos e a bola da alavanca (os testes olham). */
  mao: [Vector3, Vector3]; bolaAgora: Vector3
  /** As mãos no aro (troca3d.ts): a pegada, o ar e o câmbio; a pegada de sempre (rad do lado da mão) e o raio dela. */
  aro: [MaoNoAro, MaoNoAro]; casa: number; raio: number
  /** O formato do aro (o raio muda com o ângulo: o GT é cortado embaixo, o protótipo é retangular). */
  estilo: EstiloCabine
  /** O volante do quadro de antes (rad, + para a esquerda) e trocas de pegada (os testes contam). */
  th: number; repegas: number
  /** O que cada mão já desenhou (o ângulo, o tempo no ar e o dedo): parada, não refaz. */
  feitoMao: Float64Array
  /** O indicador de cada mão: a pose de fábrica (no eixo x), a junta e a ponta na borboleta (na mão), quanto está esticado e o que já foi desenhado. */
  dedo: { ini: number; pos: Float32Array; nor: Float32Array; junta: Vector3; ponta: [Vector3, Vector3]; estica: [number, number]; feito: [number, number] }
}

/**
 * O indicador da borboleta: m de comprimento, onde fica a junta dele na mão (a origem é o meio da
 * pegada; x para trás do aro, y para o alto do volante), quanto o dedo dobra puxando (rad) e
 * por s para esticar (a mão perto da pegada de sempre num carro de borboleta) ou recolher.
 */
export const DEDO = { comprimento: 0.085, junta: [-0.02, 0.038, 0] as const, puxa: 0.55, rapidez: 6, perto: 0.3 }

/** A alavanca gira até isto (rad) no tranco, e de lado na grade do H. */
export const ALAVANCA_CABINE = { curso: 0.22, lado: 0.16, borboleta: 0.3, dedo: 0.008 }

function cabineViva(def: CarroDef, cab: Cabine, coluna: Group, volante: Group, maos: Mesh[], antebracos: Mesh[], alavanca: Group, bola: Vector3, borboletas: Group[], z: number, y: number, borb: { x: number; y: number; z: number }): CabineViva {
  const daCabine = coluna.matrix.clone().invert(), qColuna = coluna.quaternion.clone().invert()
  const naColuna = (p: Vector3) => p.clone().applyMatrix4(daCabine)
  const pega = [new Vector3(0, y, -z), new Vector3(0, y, z)] as [Vector3, Vector3]
  // o cotovelo no aro: ~0,28 m para o lado do piloto, na altura do miolo (como antes); na
  // alavanca o da direita vai para trás e um pouco para fora da bola
  const cotovelo = [new Vector3(-0.282, y - 0.105, -(z + 0.015)), new Vector3(-0.282, y - 0.105, z + 0.015)] as [Vector3, Vector3]
  alavanca.updateMatrix()
  const bolaNaCabine = bola.clone().applyMatrix4(alavanca.matrix)
  const cotoveloNaAlavanca = naColuna(bolaNaCabine.clone().add(new Vector3(-0.27, 0.08, -0.04)))
  // a mão por cima da manopla: a palma (o x da mão) para baixo e os dedos (o y) para a frente
  const base = new Matrix4().makeBasis(new Vector3(0, -1, 0), new Vector3(1, 0, 0), new Vector3(0, 0, 1))
  const qAlavanca = qColuna.clone().multiply(new Quaternion().setFromRotationMatrix(base))
  const sobreBola = new Vector3(0, 0.045, 0).applyQuaternion(qColuna)
  const bojo = new Vector3(-0.05, 0.03, 0).applyQuaternion(qColuna)
  const doCarro = jeitoDoCarro(def), casa = Math.atan2(z, y)
  // o indicador: os vértices dele são os últimos da mão; a ponta vai à borboleta do lado (na mão)
  const P = maos[0].geometry.getAttribute("position"), N = maos[0].geometry.getAttribute("normal"), nd = 24, ini = P.count - nd
  const pos = Float32Array.from((P.array as Float32Array).subarray(3 * ini)), nor = Float32Array.from((N.array as Float32Array).subarray(3 * ini))
  const ponta = [0, 1].map((h) => new Vector3(borb.x + 0.01, borb.y - y, (h === 0 ? -1 : 1) * (borb.z - z))) as [Vector3, Vector3]
  return {
    aro: [novaMaoNoAro(0, casa), novaMaoNoAro(1, casa)], casa, raio: Math.hypot(z, y), estilo: cab.estilo, th: 0, repegas: 0, feitoMao: new Float64Array(6).fill(Number.NaN),
    dedo: { ini, pos, nor, junta: new Vector3(...DEDO.junta), ponta, estica: [0, 0], feito: [NaN, NaN] },
    def, doCarro, temAlavanca: cab.estilo !== "prototipo", coluna, volante, maos: maos as [Mesh, Mesh], antebracos: antebracos as [Mesh, Mesh], alavanca, bola,
    borboletas: borboletas as [Group, Group], pega, cotovelo, cotoveloNaAlavanca, qAlavanca, sobreBola, bojo, daCabine, troca: novaMaoNaTroca(jeitoDe(def, false)),
    mao: [new Vector3(), new Vector3()], bolaAgora: naColuna(bolaNaCabine),
  }
}

// rascunhos (nada novo por quadro)
const _qv = new Quaternion(), _qb = new Quaternion(), _qm = new Quaternion(), _pv = new Vector3(), _pw = new Vector3(), _cot = new Vector3(), _pu = new Vector3()
const _qd = new Quaternion(), _qe = new Quaternion(), _md = new Matrix4(), _dd = new Vector3(), _dc = new Vector3()
const EIXO_X = new Vector3(1, 0, 0), EIXO_Y = new Vector3(0, 1, 0), PARA_O_PILOTO = new Vector3(-1, 0, 0)
/** O punho, na mão (a origem é a pegada): onde o antebraço começa. */
const PUNHO = new Vector3(-0.012, -0.056, 0)
/** O indicador recolhido: para baixo, por cima do aro, junto dos outros dedos (na mão). */
const DEDO_RECOLHIDO = new Vector3(0.25, -1, 0).normalize()
/** Quanto a mão no ar sai do aro para o lado do piloto (m), no meio do caminho. */
const SAI = 0.05

/** O raio do aro no ângulo `psi` (rad das 12 h): redondo, cortado embaixo (GT) ou retangular (protótipo). */
function raioDoAro(st: CabineViva, psi: number): number {
  if (st.estilo === "rua") return st.raio
  const c = Math.cos(psi), s = Math.abs(Math.sin(psi))
  if (st.estilo === "gt") return c < -Math.cos(Math.PI * 0.2) ? st.raio * Math.cos(Math.PI * 0.2) / -c : st.raio
  // as pegas dos lados e as travessas de cima e de baixo (0,088 m do meio)
  return Math.min(s > 1e-6 ? st.raio / s : Infinity, Math.abs(c) > 1e-6 ? 0.088 / Math.abs(c) : Infinity)
}

/** O ponto do aro no ângulo `psi` (rad das 12 h no espaço, + para a esquerda), na coluna: x = 0 é o plano do aro. */
export function pontoDoAroCabine(st: CabineViva, psi: number, out: Vector3): Vector3 {
  const r = raioDoAro(st, psi)
  return out.set(0, r * Math.cos(psi), -r * Math.sin(psi))
}

/** Põe as mãos, os antebraços, a alavanca e as borboletas onde o relógio da troca diz. */
export function posarCabine(st: CabineViva) {
  const tr = st.troca, A = ALAVANCA_CABINE, th = -st.volante.rotation.x
  // a alavanca: para trás (+) gira o alto para −x; de lado, o alto para +z
  st.alavanca.rotation.set(tr.lado * A.lado, 0, tr.alavanca * A.curso)
  st.alavanca.updateMatrix()
  st.bolaAgora.copy(st.bola).applyMatrix4(st.alavanca.matrix).applyMatrix4(st.daCabine)
  for (let h = 0; h < 2; h++) {
    const lado = h === 0 ? -1 : 1, malha = st.maos[h], m = st.aro[h], puxa = m.modo === "aro" ? tr.borboleta[h] : 0
    // no aro (ou no ar, trocando de pegada): o ponto do aro e a mão virada como o aro ali; o
    // dedo da borboleta puxa a mão um tico para o piloto
    const solta = m.modo === "solta", psi = solta ? psiDaMao(m, th) : m.pega + th, u = h === 1 ? tr.rumo : 0, t = solta ? m.t : -1
    // parada no aro (o volante e a pegada iguais, sem dedo nem câmbio mexendo): nada a refazer
    const F = st.feitoMao, o = 3 * h
    if (u === 0 && F[o] === psi && F[o + 1] === t && F[o + 2] === puxa) { posarDedo(st, h, puxa); continue }
    F[o] = psi; F[o + 1] = t; F[o + 2] = puxa
    pontoDoAroCabine(st, psi, _pv)
    if (solta) _pv.x -= SAI * saiDaMao(m)
    else if (puxa > 0) _pv.x -= A.dedo * puxa
    _qv.setFromAxisAngle(EIXO_X, -(psi + lado * st.casa))
    _qm.copy(_qv)
    if (puxa > 0) _qm.multiply(_qb.setFromAxisAngle(EIXO_Y, -lado * 0.18 * puxa))
    if (u > 0) {
      // para a manopla, por dentro (do lado do piloto) e um pouco por cima
      _pw.copy(st.bolaAgora).add(st.sobreBola)
      // (o rumo já vem suave do relógio da troca)
      _pv.lerp(_pw, u).addScaledVector(st.bojo, Math.sin(Math.PI * u))
      _qm.slerp(st.qAlavanca, u)
    }
    malha.position.copy(_pv); malha.quaternion.copy(_qm)
    st.mao[h].copy(_pv)
    // o antebraço do punho ao cotovelo (o da direita vai junto para a alavanca)
    _pu.copy(PUNHO).applyQuaternion(_qm).add(_pv)
    _cot.copy(st.cotovelo[h])
    if (u > 0) _cot.lerp(st.cotoveloNaAlavanca, u)
    const ab = st.antebracos[h]
    _pw.subVectors(_cot, _pu)
    const comp = _pw.length()
    ab.position.copy(_pu); ab.quaternion.setFromUnitVectors(EIXO_X, _pw.divideScalar(comp)); ab.scale.set(comp, 1, 1)
    // a borboleta: a ponta vem para o piloto (gira no lado de dentro)
    st.borboletas[h].rotation.y = -lado * A.borboleta * puxa
    posarDedo(st, h, puxa)
  }
}

/** O indicador da mão `h`: entre recolhido e esticado até a borboleta, dobrando com `puxa` (só mexe nos vértices se mudou). */
export function posarDedo(st: CabineViva, h: number, puxa: number) {
  const D = st.dedo, e = D.estica[h], chave = e + 2 * puxa
  if (chave === D.feito[h]) return
  D.feito[h] = chave
  // a direção: recolhido ou da junta até a ponta na borboleta; dobra puxando (a ponta vem para o piloto)
  _dd.subVectors(D.ponta[h], D.junta).normalize()
  _qd.setFromUnitVectors(EIXO_X, DEDO_RECOLHIDO)
  _qe.setFromUnitVectors(EIXO_X, _dd)
  _qd.slerp(_qe, e)
  if (puxa > 0) {
    // puxando: a ponta vem para o piloto (−x), girando em volta da junta
    _dd.set(1, 0, 0).applyQuaternion(_qd)
    _dc.crossVectors(_dd, PARA_O_PILOTO)
    const l = _dc.length()
    if (l > 1e-6) _qd.premultiply(_qb.setFromAxisAngle(_dc.divideScalar(l), DEDO.puxa * puxa * e))
  }
  _md.makeRotationFromQuaternion(_qd).setPosition(D.junta)
  const g = st.maos[h].geometry, P = g.getAttribute("position") as BufferAttribute, N = g.getAttribute("normal") as BufferAttribute
  const pa = P.array as Float32Array, na = N.array as Float32Array, el = _md.elements
  for (let k = 0; k < D.pos.length; k += 3) {
    const x = D.pos[k], y = D.pos[k + 1], z = D.pos[k + 2], nx = D.nor[k], ny = D.nor[k + 1], nz = D.nor[k + 2], o = 3 * D.ini + k
    pa[o] = el[0] * x + el[4] * y + el[8] * z + el[12]; pa[o + 1] = el[1] * x + el[5] * y + el[9] * z + el[13]; pa[o + 2] = el[2] * x + el[6] * y + el[10] * z + el[14]
    na[o] = el[0] * nx + el[4] * ny + el[8] * nz; na[o + 1] = el[1] * nx + el[5] * ny + el[9] * nz; na[o + 2] = el[2] * nx + el[6] * ny + el[10] * nz
  }
  P.needsUpdate = true; N.needsUpdate = true
}

/**
 * Um quadro da cabine (com ela à vista, `desenha`; fora, só o relógio anda para não ter troca
 * velha ao entrar): a mão que troca (troca3d.ts) no jeito do carro (ou no `jeito` forçado pela
 * vitrine), a alavanca e as borboletas. O volante já girou (render3d). Devolve o tranco do corpo
 * (de −1 a 1, > 0 para a frente) para a câmera sentir a troca.
 */
export function animarCabine(g: Group, c: Pick<Carro, "def" | "cambio" | "ax">, dt: number, desenha: boolean, jeito: Jeito | null = null): number {
  const st = g.userData.viva as CabineViva | undefined
  if (!st) return 0
  dt = Math.max(0, Math.min(dt, 1 / 20))
  const j = jeito ?? jeitoDe(c.def, c.cambio.comEmbreagem), tr = st.troca
  _pw.copy(st.bolaAgora).add(st.sobreBola)
  // a direita só vai à alavanca com a esquerda firme no aro e ela mesma fora do ar
  const esq = st.aro[0], dir = st.aro[1] // (por índice: a desestruturação criava o iterador a cada quadro)
  passoDaTroca(tr, j, c.cambio.marcha, c.ax, dt, esq.modo === "aro" && dir.modo !== "solta", st.mao[1].distanceTo(_pw))
  if (tr.fase !== "aro" && dir.modo === "aro") dir.modo = "fora"
  else if (tr.fase === "aro" && dir.modo === "fora") dir.modo = "aro"
  // as mãos no aro: mão sobre mão no grampo (troca3d.ts); o volante já girou (render3d)
  const th = -st.volante.rotation.x, w = dt > 0 ? (th - st.th) / dt : 0
  st.th = th
  st.repegas += passoDasMaos(st.aro, st.casa, th, w, dt)
  // o indicador estica até a borboleta com a mão na pegada de sempre, e recolhe no resto
  const borb = st.doCarro === "borboleta" || j === "borboleta"
  for (let h = 0; h < 2; h++) {
    if (!borb && st.dedo.estica[h] === 0) continue
    const m = st.aro[h], perto = borb && m.modo === "aro" && Math.abs((h === 0 ? 1 : -1) * (m.pega + th) - st.casa) < DEDO.perto
    const e = st.dedo.estica[h], alvo = perto ? 1 : 0
    st.dedo.estica[h] = e + Math.max(-DEDO.rapidez * dt, Math.min(DEDO.rapidez * dt, alvo - e))
  }
  if (!desenha) return tr.tranco
  // a alavanca aparece em toda cabine que tem (e no protótipo só se trocar nela); as borboletas, no carro que tem e quando troca nelas
  st.alavanca.visible = st.temAlavanca || j !== "borboleta"
  st.borboletas[0].visible = st.borboletas[1].visible = borb
  posarCabine(st)
  return tr.tranco
}
