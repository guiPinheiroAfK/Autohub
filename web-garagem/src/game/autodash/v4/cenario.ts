// AutoDash V4 — o que fica em volta da pista: céu, morros no horizonte, nuvens,
// arquibancada e boxes na reta, pneus nas curvas fechadas e placas de patrocínio.
// Só desenho, montado uma vez. Tudo de geometria simples e materiais sem textura
// pesada: o quadro seguia em ~1 ms e precisa continuar perto disso.
import {
  AdditiveBlending, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry,
  Float32BufferAttribute, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, PlaneGeometry, Points, PointsMaterial,
  Quaternion, RepeatWrapping, type Scene, SphereGeometry, Vector3,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { type Hora, LUZES, type Luz, comNevoa, misturar } from "./hora"
import { type Clima, climaDe } from "./clima"
import { PISTA_ARRANCADA } from "./arrancada"
import { cenarioRodovia } from "./cenario-rodovia"
import { naFrenteDasGaragens } from "./pit"
import { type NomeAmbiente, type Pista, pontoLateral } from "./pista"

export const CEU = { zenite: 0x4f8fd6, horizonte: 0xcfe4f4, morro: 0x7f9fae, morroLonge: 0xa9c2cf }

/** Altura do chão no ponto (x, y) (terreno.ts); sem relevo, zero. */
export type Altura = (x: number, y: number) => number

/**
 * Clima e paisagem de cada pista. O dia claro é o do Autódromo de Teste; a Serra é fim
 * de tarde na montanha: sol baixo e quente, céu alaranjado no horizonte, serras
 * recortadas perto da pista e mata de pinheiros. Só desenho.
 *
 * Tudo o que muda de uma pista para outra mora aqui (estudo 01-cenarios.md, passo 1):
 * quem desenha lê o ambiente e não pergunta o nome da pista.
 */
export interface Ambiente extends Luz {
  /** A hora em que a pista foi desenhada (a "Da pista" do lobby). */
  hora: Exclude<Hora, "pista">
  /** A hora não muda (a Rua do Porto é sempre noite). */
  horaFixa?: boolean
  alturaMorro: [number, number]   // perto, longe (m)
  distanciaMorro: [number, number] // além do raio da pista (m)
  aspero: number                   // 0 morro redondo, 1 serra recortada
  arvores: number; copa: number; nuvens: number
  /** Textura do chão em volta da pista (o plano, a faixa até o muro e o terreno). */
  chao: "grama" | "concreto" | "areia"
  /** Forma das árvores: pinheiro (o padrão) ou palmeira (Litoral). */
  arvore?: "pinheiro" | "palmeira"
  /** Horizonte de morros (redondos ou serra, por `aspero`) ou de prédios (cidade). */
  silhueta?: "morro" | "predios"
  /** Arquibancada e boxes na reta da largada (autódromo); a rua não tem. */
  boxes?: boolean
  /** Estrada, não autódromo: sem placas no muro, postos de fiscal, bandeiras nem torcida. */
  rodovia?: boolean
  /** As duas cores do muro, em faixas de 8 m. */
  muro?: [number, number]
  /** Até quantos metros além do muro (+6) as árvores são plantadas. */
  alcanceArvores: number
  /** Pontos onde o terreno desce em vez de subir (o leito do rio da Serra). */
  vales?: (p: Pista) => { x: number; y: number }[]
  /**
   * Peças que só este ambiente tem. Devolve as áreas onde não se planta árvore; as sombras
   * pintadas das peças vão para `manchas` (uma malha só, montada no fim). `escuro`: de noite,
   * com as luzes do cenário acesas.
   */
  extras?: (s: Scene, p: Pista, alt: Altura, manchas: Mancha[], sol: readonly [number, number, number], escuro: boolean) => ((x: number, y: number) => boolean)[]
  /** Estação e tempo (clima.ts) com que este ambiente foi montado. */
  /** Cores das copas (cada árvore sorteia uma): a estação pinta a mata. Sem: só `copa`. */
  copas?: number[]
}

export const AMBIENTES: Record<NomeAmbiente, Ambiente> = {
  dia: {
    ...CEU, alturaMorro: [140, 230], distanciaMorro: [600, 900], aspero: 0,
    sol: { cor: 0xffffff, forca: 1.6, pos: [300, 500, 200] }, ceuLuz: 0xdcefff, chaoLuz: 0x3c5a2a, hemisferio: 1.6, ambiente: 0.35,
    neblina: [300, 1400], arvores: 260, copa: 0x2f6b2f, nuvem: 0xffffff, nuvens: 14,
    chao: "grama", alcanceArvores: 60, hora: "tarde",
  },
  serra: {
    zenite: 0x35558f, horizonte: 0xf3c592, morro: 0x4a6158, morroLonge: 0x8f8aa3,
    alturaMorro: [190, 420], distanciaMorro: [380, 800], aspero: 0.75,
    sol: { cor: 0xffd29e, forca: 2.1, pos: [-420, 170, 260] }, ceuLuz: 0xffe0bd, chaoLuz: 0x31452a, hemisferio: 1.25, ambiente: 0.28,
    neblina: [260, 1300], arvores: 620, copa: 0x24502e, nuvem: 0xffe4cf, nuvens: 9,
    chao: "grama", alcanceArvores: 110, vales: leitoDoRio, extras: serra, hora: "por",
  },
  // Rua do Porto à noite (estudo 01-cenarios.md e paleta de CENARIOS.md §1.2). Sem luz
  // pontual e sem tone mapping (frentes 1 e 5): a lua é o "sol" fraco e azul, o céu e o
  // hemisfério deixam a noite azul e não preta, e o que brilha (janelas, postes, neon)
  // é cor própria do material, com halo aditivo no lugar de bloom.
  porto: {
    zenite: 0x070c22, horizonte: 0x243362, morro: 0x111833, morroLonge: 0x1a2347,
    alturaMorro: [55, 110], distanciaMorro: [380, 700], aspero: 0, silhueta: "predios",
    sol: { cor: 0xa9bcff, forca: 0.75, pos: [-250, 400, 150] }, ceuLuz: 0x5b6fb0, chaoLuz: 0x2a2433, hemisferio: 1.35, ambiente: 0.45,
    neblina: [140, 820], arvores: 0, copa: 0x1d3a2a, nuvem: 0x2a3560, nuvens: 0,
    chao: "concreto", alcanceArvores: 0, boxes: false, muro: [0xb4b9c2, 0xe8eaee], extras: porto,
    hora: "noite", horaFixa: true, escuro: true,
  },
  // Rodovia (trânsito, trafego.ts): a tarde do Autódromo, sem arquibancada nem boxes, com
  // guard-rail cinza; em volta, trechos de cidade, subúrbio, campo e mata como no 2D
  // (cenario-rodovia.ts)
  rodovia: {
    ...CEU, alturaMorro: [120, 260], distanciaMorro: [500, 900], aspero: 0.2,
    sol: { cor: 0xfff1dc, forca: 1.7, pos: [350, 420, -260] }, ceuLuz: 0xdcefff, chaoLuz: 0x3c5a2a, hemisferio: 1.55, ambiente: 0.35,
    neblina: [320, 1500], arvores: 1400, copa: 0x2f6b2f, nuvem: 0xffffff, nuvens: 16,
    chao: "grama", alcanceArvores: 140, hora: "tarde", boxes: false, muro: [0xc3c8cf, 0xa7adb5], rodovia: true,
    extras: (s, p, alt, manchas, _sol, escuro) => cenarioRodovia(s, p, alt, manchas, escuro),
  },
  // Litoral ao pôr do sol (estudo 01-cenarios.md, passo 4): o sol baixo sobre o mar, à
  // direita de quem anda na Orla; ilhas baixas no horizonte (os "morros"), restinga de
  // areia e palmeiras.
  litoral: {
    zenite: 0x3a5d9a, horizonte: 0xf7b689, morro: 0x6f6b8a, morroLonge: 0xa392ad,
    alturaMorro: [30, 75], distanciaMorro: [700, 1150], aspero: 0.25,
    sol: { cor: 0xffc690, forca: 2.0, pos: [-160, 150, 460] }, ceuLuz: 0xffdcbc, chaoLuz: 0x6a553a, hemisferio: 1.3, ambiente: 0.3,
    neblina: [300, 1500], arvores: 240, copa: 0x3f7a35, nuvem: 0xffd3bd, nuvens: 10,
    chao: "areia", arvore: "palmeira", alcanceArvores: 70, extras: litoral, hora: "por",
  },
}

/**
 * O ambiente da pista na `hora` escolhida no lobby, com ou sem névoa leve (hora.ts). A hora
 * troca só céu, luz e névoa; morros, árvores, chão e peças continuam os da pista.
 */
export function ambienteDe(p: Pista, hora: Hora = "pista", nevoa = false, clima: Clima = climaDe("pista", "seco")): Ambiente {
  const base = AMBIENTES[p.def.ambiente ?? "dia"]
  let a = base
  if (hora !== "pista" && hora !== base.hora && !base.horaFixa) {
    const { fracaoNuvens = 1, ...luz } = LUZES[hora]
    a = { ...base, estrelas: false, escuro: false, ...luz, nuvens: Math.round(base.nuvens * fracaoNuvens) }
  }
  a = comClima(a, clima)
  return nevoa ? comNevoa(a) : a
}

/**
 * Cores das copas por estação (dono, 08/12: "outono, inverno, verão, primavera… mais de um
 * design para cada mapa"). O verão é a mata da pista; a primavera tem cerejeiras no meio, o
 * outono mistura ferrugem, laranja e amarelo com alguns pinheiros que não mudam, o inverno
 * seco escurece, a neve deixa a mata branca.
 */
export const COPAS: Record<Clima["estacao"] | "neve", number[]> = {
  verao: [],
  primavera: [0x3f8a3a, 0x4c9a40, 0x3a7d36, 0xf2a7c3, 0xe98fb0, 0xf7c6d8],
  outono: [0xc0582a, 0xd9822b, 0xe0b13a, 0x9c3d1d, 0xb86a2a, 0x2f5a2c],
  inverno: [0x24402e, 0x2e4a36, 0x3b5240, 0x5a4b3c],
  // na neve o pinheiro é verde-escuro; a neve vai por cima (render3d.ts, a capa)
  neve: [0x1f3d2b, 0x264a33, 0x2d5238, 0x35573f],
}

/**
 * O ambiente na estação e no tempo: o tempo fecha o céu (nublado, chuva, neve), baixa o sol e
 * traz a névoa para perto; a estação pinta a mata, os morros e a luz. À noite o céu fechado
 * escurece menos (já é escuro).
 */
export function comClima(a: Ambiente, c: Clima): Ambiente {
  // verão no seco é a pista como foi desenhada: o mesmo ambiente, sem cópia
  if (c.estacao === "verao" && c.tempo === "seco") return a
  let r: Ambiente = { ...a }
  const k = a.escuro ? 0.3 : 0.85 // quanto do céu fechado entra (de noite, pouco)
  const fechar = (zen: number, hor: number, nuvem: number, sol: number, neb: [number, number], nuvens: number, morro: number) => {
    r = {
      ...r,
      zenite: misturar(r.zenite, zen, k), horizonte: misturar(r.horizonte, hor, k), nuvem: misturar(r.nuvem, nuvem, k),
      sol: { ...r.sol, forca: r.sol.forca * sol, cor: misturar(r.sol.cor, 0xe8eef4, 0.6) },
      neblina: [Math.min(r.neblina[0], neb[0]), Math.min(r.neblina[1], neb[1])],
      nuvens: Math.max(r.nuvens, Math.round(Math.max(8, r.nuvens) * nuvens)), fracaoNuvens: undefined,
      morro: misturar(r.morro, morro, k * 0.5), morroLonge: misturar(r.morroLonge, hor, k * 0.6),
      ambiente: r.ambiente + 0.06, hemisferio: r.hemisferio * 0.92,
    }
  }
  if (c.tempo === "nublado") fechar(0x6d7a88, 0xb9c1c8, 0xc4c9cf, 0.55, [200, 1000], 1.8, 0x6c7a78)
  if (c.tempo === "chuva") fechar(0x4c5663, 0x8e98a2, 0x7f8790, 0.35, [90, 650], 2.4, 0x55605f)
  if (c.tempo === "neve") {
    fechar(0x8b97a5, 0xd6dde3, 0xe3e7ea, 0.6, [80, 600], 2, 0xe6ecf1)
    r = { ...r, chaoLuz: misturar(r.chaoLuz, 0xb8c2cc, 0.8), morro: misturar(r.morro, 0xe6ecf1, 0.65), morroLonge: misturar(r.morroLonge, 0xeef2f5, 0.7) }
  }
  // a estação: a mata, os morros de longe e um tom na luz
  const copas = COPAS[c.tempo === "neve" ? "neve" : c.estacao]
  if (copas.length) r = { ...r, copas }
  if (c.estacao === "outono" && c.tempo !== "neve") r = { ...r, morro: misturar(r.morro, 0x8a6a4a, 0.3), chaoLuz: misturar(r.chaoLuz, 0x5a4a2a, 0.4), sol: { ...r.sol, cor: misturar(r.sol.cor, 0xffd8a8, 0.25) } }
  if (c.estacao === "inverno" && c.tempo !== "neve") r = { ...r, morro: misturar(r.morro, 0x7d8a90, 0.35), chaoLuz: misturar(r.chaoLuz, 0x4a4f40, 0.4), sol: { ...r.sol, cor: misturar(r.sol.cor, 0xdfe9ff, 0.3) } }
  if (c.estacao === "primavera" && c.tempo !== "neve") r = { ...r, chaoLuz: misturar(r.chaoLuz, 0x4f7a32, 0.3) }
  return r
}

/**
 * Sombra pintada no chão (estudo 05-sombras-visual.md, passos 2 e 3): uma elipse escura de
 * borda macia, deitada no chão. Sem shadow map: todas viram uma `InstancedMesh` só.
 * (x, y) da física, `z` a altura; `larg` ao longo do eixo x local (que `angulo` gira em
 * torno do alto) e `comp` ao longo do z local; `normal` (Three) inclina com o terreno.
 */
export interface Mancha { x: number; y: number; z: number; larg: number; comp: number; angulo: number; normal?: [number, number, number] }

/**
 * Para onde a sombra cai no chão (Three: x, z), para longe do sol, quanto ela anda por
 * metro de altura do que a faz, e o `angulo` que põe o eixo x local nessa direção.
 */
export function direcaoDaSombra(sol: readonly [number, number, number]) {
  const hz = Math.hypot(sol[0], sol[2]) || 1, dx = -sol[0] / hz, dz = -sol[2] / hz
  return { dx, dz, porMetro: hz / Math.max(sol[1], 1), angulo: Math.atan2(-dz, dx) }
}

/** Quão escura a sombra pintada fica: acompanha a força do sol (névoa e noite apagam). */
export const opacidadeDaSombra = (amb: Ambiente) => 0.6 * Math.min(1, Math.max(0.3, amb.sol.forca / 1.6)) * (amb.escuro ? 0.55 : 1)

/** Todas as manchas numa malha só (uma chamada de desenho). */
export function malhaDeManchas(lista: Mancha[], opacidade: number): InstancedMesh {
  const mat = new MeshBasicMaterial({ map: texMancha(), color: 0x0b140d, transparent: true, opacity: opacidade, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })
  const m = new InstancedMesh(new CircleGeometry(1, 20).rotateX(-Math.PI / 2), mat, Math.max(1, lista.length))
  const o = new Object3D(), alto = new Vector3(0, 1, 0), n = new Vector3(), q = new Quaternion()
  lista.forEach((c, k) => {
    o.position.set(c.x, c.z, -c.y)
    o.quaternion.setFromAxisAngle(alto, c.angulo)
    if (c.normal) { n.set(...c.normal).normalize(); o.quaternion.premultiply(q.setFromUnitVectors(alto, n)) }
    o.scale.set(c.larg / 2, 1, c.comp / 2)
    o.updateMatrix(); m.setMatrixAt(k, o.matrix)
  })
  m.count = lista.length
  m.renderOrder = -1 // no chão, antes da sombra dos carros (como a linha)
  return m
}

/** Mancha que escurece no meio e some na borda. */
function texMancha(): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = cv.height = 64
  const x = cv.getContext("2d")!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.55, "rgba(255,255,255,0.75)"); g.addColorStop(1, "rgba(255,255,255,0)")
  x.fillStyle = g; x.fillRect(0, 0, 64, 64)
  return new CanvasTexture(cv)
}

/** Gerador com semente: o cenário sai igual em toda visita. */
export function sorteio(semente: number) {
  let s = semente
  return () => ((s = (s * 16807) % 2147483647) / 2147483647)
}

/** Centro e raio da pista (para pôr o horizonte em volta dela). */
function caixa(p: Pista) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
  for (let i = 0; i < p.n; i++) { x0 = Math.min(x0, p.x[i]); x1 = Math.max(x1, p.x[i]); y0 = Math.min(y0, p.y[i]); y1 = Math.max(y1, p.y[i]) }
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, raio: Math.hypot(x1 - x0, y1 - y0) / 2 }
}

/** O ponto (x, y) está longe de todo trecho da pista? */
function livre(p: Pista, x: number, y: number, folga: number) {
  for (let j = 0; j < p.n; j += 3) if ((p.x[j] - x) ** 2 + (p.y[j] - y) ** 2 < folga * folga) return false
  return true
}

/** Céu: esfera por dentro com degradê do horizonte ao zênite. */
function ceu(raio: number, amb: Ambiente): Mesh {
  const g = new SphereGeometry(raio, 32, 16)
  const pos = g.getAttribute("position"), cores = new Float32Array(pos.count * 3)
  const a = new Color(amb.horizonte), b = new Color(amb.zenite), c = new Color()
  for (let i = 0; i < pos.count; i++) {
    const h = Math.max(0, pos.getY(i) / raio)
    c.copy(a).lerp(b, Math.pow(h, 0.6))
    cores.set([c.r, c.g, c.b], i * 3)
  }
  g.setAttribute("color", new BufferAttribute(cores, 3))
  return new Mesh(g, new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false, depthWrite: false }))
}

/** Anel de morros baixos no horizonte, em duas camadas (a de trás mais clara). */
function morros(cx: number, cy: number, raio: number, cor: number, alt: number, semente: number, aspero = 0, predios = false): Mesh {
  if (predios) return skyline(cx, cy, raio, cor, alt, semente)
  const rnd = sorteio(semente), N = aspero > 0 ? 180 : 96
  const alturas = Array.from({ length: N }, () => rnd())
  // suaviza: morro; com `aspero`, mistura picos (serra)
  const h = alturas.map((_, i) => {
    const suave = (alturas[(i + N - 1) % N] + 2 * alturas[i] + alturas[(i + 1) % N]) / 4
    const onda = 0.5 + 0.5 * Math.sin((i / N) * Math.PI * 2 * 5 + semente) // cadeias de montanha
    return suave * (1 - aspero) + aspero * (0.55 * onda + 0.45 * Math.pow(alturas[i], 1.6))
  })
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
  return new Mesh(g, new MeshBasicMaterial({ color: cor, side: DoubleSide, fog: false }))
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
function estrelas(raio: number): Points {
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
function nuvens(cx: number, cy: number, raio: number, amb: Ambiente): InstancedMesh {
  const rnd = sorteio(91), N = 70
  const m = new InstancedMesh(new IcosahedronGeometry(1, 1), new MeshBasicMaterial({ color: amb.nuvem, fog: false, transparent: true, opacity: 0.92 }), N)
  const o = new Object3D()
  let k = 0
  for (let n = 0; n < amb.nuvens; n++) {
    const t = rnd() * Math.PI * 2, d = raio * (0.6 + rnd() * 1.4), y = 260 + rnd() * 160
    const x = cx + Math.cos(t) * d, z = -(cy + Math.sin(t) * d)
    for (let q = 0; q < 5 && k < N; q++, k++) {
      const s = 30 + rnd() * 40
      o.position.set(x + (rnd() - 0.5) * 120, y + rnd() * 15, z + (rnd() - 0.5) * 60)
      o.scale.set(s * 1.6, s * 0.45, s)
      o.updateMatrix(); m.setMatrixAt(k, o.matrix)
    }
  }
  m.count = k
  return m
}

/** Textura de torcida: pontinhos coloridos em fileiras. */
function texTorcida(): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 64
  const x = cv.getContext("2d")!, rnd = sorteio(5)
  x.fillStyle = "#5b6470"; x.fillRect(0, 0, 256, 64)
  const cores = ["#ef4444", "#facc15", "#3b82f6", "#f8fafc", "#22c55e", "#f97316", "#a855f7", "#111827"]
  for (let f = 0; f < 8; f++) for (let c = 0; c < 64; c++) {
    if (rnd() < 0.18) continue
    x.fillStyle = cores[Math.floor(rnd() * cores.length)]
    x.fillRect(c * 4 + 1, f * 8 + 1, 3, 5)
  }
  return new CanvasTexture(cv)
}

/** Arquibancada de degraus com torcida e cobertura, ao longo de `comp` metros (a reta de arrancada também usa). */
export function arquibancada(comp: number): Group {
  const g = new Group(), degraus = 8
  const concreto = new MeshLambertMaterial({ color: 0x9aa1a9 })
  const torcida = texTorcida(); torcida.repeat.set(comp / 40, 1); torcida.wrapS = RepeatWrapping
  const gente = new MeshLambertMaterial({ map: torcida })
  // as peças de cada material juntas numa geometria (poucas chamadas de desenho)
  const deConcreto: BufferGeometry[] = [], deGente: BufferGeometry[] = []
  for (let d = 0; d < degraus; d++) (d % 2 ? deConcreto : deGente).push(new BoxGeometry(comp, 0.9, 1.4).translate(0, 0.45 + d * 0.9, d * 1.4))
  const alto = degraus * 0.9 + 3
  deConcreto.push(new BoxGeometry(comp, alto, 0.4).translate(0, alto / 2, degraus * 1.4))
  for (let x = -comp / 2 + 5; x < comp / 2; x += 15) deConcreto.push(new BoxGeometry(0.3, alto, 0.3).translate(x, alto / 2, -0.4))
  g.add(new Mesh(mergeGeometries(deConcreto)!, concreto), new Mesh(mergeGeometries(deGente)!, gente))
  const teto = new Mesh(new BoxGeometry(comp, 0.3, degraus * 1.4 + 2), new MeshLambertMaterial({ color: 0xe5e7eb })); teto.position.set(0, alto, degraus * 0.7)
  teto.rotation.x = -0.08
  g.add(teto)
  return g
}

/** Prédio dos boxes: bloco comprido com portas de garagem e uma faixa de vidro. */
function boxes(comp: number): Group {
  const g = new Group()
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 64
  const x = cv.getContext("2d")!
  x.fillStyle = "#e5e7eb"; x.fillRect(0, 0, 256, 64)
  for (let i = 0; i < 4; i++) { x.fillStyle = "#374151"; x.fillRect(i * 64 + 8, 18, 48, 46); x.fillStyle = "#4b5563"; for (let l = 0; l < 6; l++) x.fillRect(i * 64 + 8, 20 + l * 7, 48, 2) }
  x.fillStyle = "#1d4ed8"; x.fillRect(0, 0, 256, 10)
  const t = new CanvasTexture(cv); t.wrapS = RepeatWrapping; t.repeat.set(comp / 24, 1)
  const frente = new Mesh(new PlaneGeometry(comp, 6), new MeshLambertMaterial({ map: t })); frente.position.set(0, 3, -0.01)
  frente.rotation.y = Math.PI // de frente para a pista (-z)
  const bloco = new Mesh(new BoxGeometry(comp, 6, 14), new MeshLambertMaterial({ color: 0xd1d5db })); bloco.position.set(0, 3, 7)
  const vidro = new Mesh(new BoxGeometry(comp, 2.4, 10), new MeshLambertMaterial({ color: 0x1f2937 })); vidro.position.set(0, 7.2, 7)
  const laje = new Mesh(new BoxGeometry(comp + 2, 0.4, 16), new MeshLambertMaterial({ color: 0xf3f4f6 })); laje.position.set(0, 8.6, 7)
  g.add(bloco, frente, vidro, laje)
  return g
}

/** Material da placa de patrocínio (só marcas da casa). */
function matOutdoor(texto: string, fundo: string, cor: string): MeshBasicMaterial {
  const cv = document.createElement("canvas"); cv.width = 512; cv.height = 96
  const x = cv.getContext("2d")!
  x.fillStyle = fundo; x.fillRect(0, 0, 512, 96)
  x.fillStyle = cor; x.font = "bold 64px system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"
  // nome longo (a faixa da passarela leva o nome da pista) encolhe para caber
  const larg = x.measureText(texto).width
  if (larg > 480) x.font = `bold ${Math.floor(64 * 480 / larg)}px system-ui, sans-serif`
  x.fillText(texto, 256, 52)
  return new MeshBasicMaterial({ map: new CanvasTexture(cv), side: DoubleSide })
}

/** Uma placa de patrocínio solta (a faixa da passarela). */
const outdoor = (texto: string, fundo: string, cor: string) => new Mesh(new PlaneGeometry(10, 1.9), matOutdoor(texto, fundo, cor))

const MARCAS = [["AUTOHUB", "#111827", "#facc15"], ["AUTODASH", "#d11a2a", "#ffffff"], ["V4", "#1d4ed8", "#ffffff"], ["GARAGEM", "#f8fafc", "#111827"]] as const

/**
 * Monta tudo em volta da pista. Devolve o que precisa acompanhar a câmera (céu).
 * `alt` assenta cada coisa no chão (com relevo a pista sobe e desce).
 */
export function montarCenario(s: Scene, p: Pista, alt: Altura = () => 0, amb: Ambiente = ambienteDe(p)): { ceu: Mesh; bandeiras: Mesh[]; evitar: (x: number, y: number) => boolean; manchas: Mancha[] } {
  const { cx, cy, raio } = caixa(p)
  const ceuM = ceu(2200, amb); ceuM.renderOrder = -1
  if (amb.estrelas) ceuM.add(estrelas(2000), lua(1900, amb.sol.pos))
  s.add(ceuM)
  const [dPerto, dLonge] = amb.distanciaMorro, [hPerto, hLonge] = amb.alturaMorro
  const predios = amb.silhueta === "predios"
  s.add(
    morros(cx, cy, Math.max(1500, raio + dLonge), amb.morroLonge, hLonge, 3, amb.aspero, predios),
    morros(cx, cy, Math.max(amb.aspero ? 800 : 1100, raio + dPerto), amb.morro, hPerto, 11, amb.aspero * 0.6, predios),
  )
  if (amb.nuvens) s.add(nuvens(cx, cy, raio + 600, amb))
  const evitar: ((x: number, y: number) => boolean)[] = [], manchas: Mancha[] = []
  if (amb.extras) evitar.push(...amb.extras(s, p, alt, manchas, amb.sol.pos, !!amb.escuro))
  // a cidade, a rodovia e a reta de arrancada têm as luzes delas
  if (amb.escuro && !amb.horaFixa && !amb.rodovia && p.def.id !== PISTA_ARRANCADA.id) iluminarPista(s, p, alt)
  const luz = direcaoDaSombra(amb.sol.pos)

  // reta dos boxes: arquibancada de um lado, boxes do outro (onde houver espaço)
  const rumo = p.rumo[0]
  for (const lado of amb.boxes === false ? [] : [1, -1]) {
    const d = p.muro + 6
    // com pit lane (pit.ts) o prédio dos boxes fica de frente para o box, no meio dela
    const i0 = lado === -1 && p.pit ? Math.round(p.pit.box / (p.comprimento / p.n)) : 0
    const q = pontoLateral(p, i0, lado * d)
    if (!livre(p, pontoLateral(p, i0, lado * (d + 20)).x, pontoLateral(p, i0, lado * (d + 20)).y, p.muro + 4)) continue
    // com pit lane, as garagens das equipes ficam no lugar do muro (garagens3d.ts)
    if (lado === -1 && p.pit) continue
    const obj = lado === 1 ? arquibancada(110) : boxes(140)
    obj.position.set(q.x, p.z[i0], -q.y)
    // o eixo +z do objeto aponta para longe da pista
    obj.rotation.y = (i0 ? p.rumo[i0] : rumo) + (lado === 1 ? Math.PI : 0)
    s.add(obj)
  }

  // pneus empilhados por fora das curvas fechadas, encostados no muro
  const pneus: { x: number; y: number; z: number }[] = []
  for (const c of p.curvas) {
    if (c.raio > 120) continue
    for (let i = c.ini - 20; i < c.fim + 10; i += 2) {
      for (const camada of [0, 1]) {
        const q = pontoLateral(p, i, -c.lado * (p.muro + 0.5 + camada * 0.7))
        pneus.push({ ...q, z: p.z[(i + p.n) % p.n] })
      }
    }
  }
  const pilha = new InstancedMesh(new CylinderGeometry(0.33, 0.33, 0.9, 10), new MeshLambertMaterial({ color: 0x1a1a1a }), pneus.length)
  const faixa = new InstancedMesh(new CylinderGeometry(0.335, 0.335, 0.18, 10), new MeshLambertMaterial({ color: 0xf4f4f4 }), pneus.length)
  const o = new Object3D()
  // mancha no chão sob a pilha (a camada de baixo), puxada um pouco para longe do sol
  const recuo = Math.min(0.9, 0.5 * luz.porMetro)
  pneus.forEach((q, k) => {
    o.position.set(q.x, q.z + 0.45, -q.y); o.updateMatrix(); pilha.setMatrixAt(k, o.matrix)
    o.position.y = q.z + 0.6; o.updateMatrix(); faixa.setMatrixAt(k, o.matrix)
    if (k % 2 === 0) manchas.push({ x: q.x + luz.dx * recuo, y: q.y - luz.dz * recuo, z: q.z + 0.02, larg: 1.3 + recuo, comp: 1.3, angulo: luz.angulo })
  })
  s.add(pilha, faixa)

  // placas de patrocínio nas retas, por fora. Juntas numa malha por marca: eram uma malha,
  // uma textura e uma chamada de desenho a cada 90 m de reta, e numa pista longa passavam
  // do teto de chamadas (estudo 11-pistas-longas.md); assim são no máximo 4
  const rnd = sorteio(23), postes: BufferGeometry[] = [], porMarca: BufferGeometry[][] = MARCAS.map(() => [])
  const pl = new Object3D()
  let n = 0
  for (let i = 30; i < p.n; i += 90) {
    if (Math.abs(p.k[i]) > 1 / 300) continue
    const lado = rnd() < 0.5 ? -1 : 1, q = pontoLateral(p, i, lado * (p.muro + 3))
    if (!livre(p, q.x, q.y, p.muro + 2) || naFrenteDasGaragens(p.pit, i * (p.comprimento / p.n), lado, 8)) continue
    const h = p.z[i]
    pl.position.set(q.x, h + 1.6, -q.y)
    pl.rotation.set(0, p.rumo[i] + (lado > 0 ? 0 : Math.PI), 0) // ao longo da pista, a frente virada para ela
    pl.updateMatrix()
    porMarca[n++ % MARCAS.length].push(new PlaneGeometry(10, 1.9).applyMatrix4(pl.matrix))
    for (const dx of [-4, 4]) postes.push(new BoxGeometry(0.15, 2.4, 0.15).translate(q.x + Math.cos(p.rumo[i]) * dx, h + 0.4, -(q.y + Math.sin(p.rumo[i]) * dx)))
  }
  porMarca.forEach((gs, k) => { if (gs.length) s.add(new Mesh(mergeGeometries(gs)!, matOutdoor(MARCAS[k][0], MARCAS[k][1], MARCAS[k][2]))) })
  if (postes.length) s.add(new Mesh(mergeGeometries(postes)!, new MeshLambertMaterial({ color: 0x4b5563 })))
  // bandeiras na reta, dos dois lados: mostram o vento (rodam e esticam com ele)
  const bandeiras: Mesh[] = []
  const cores = [0xd11a2a, 0xfacc15, 0x1d5fd6, 0xf4f4f4]
  const pano = new PlaneGeometry(1.8, 1.1, 6, 1).translate(0.9, 0, 0) // presa no mastro pela ponta
  const mastro = new CylinderGeometry(0.06, 0.08, 8, 6)
  const matMastro = new MeshLambertMaterial({ color: 0xd1d5db })
  for (let k = 0; k < 4; k++) {
    const i = (k * 18 + 10) % p.n, lado = k % 2 ? 1 : -1
    const q = pontoLateral(p, i, lado * (p.muro + 2))
    const m = new Mesh(mastro, matMastro); m.position.set(q.x, p.z[i] + 4, -q.y)
    const b = new Mesh(pano, new MeshLambertMaterial({ color: cores[k], side: DoubleSide })); b.position.set(q.x, p.z[i] + 7.3, -q.y)
    s.add(m, b); bandeiras.push(b)
  }
  // mais vida (estudo 01): torcida na grade da largada e balões ao longe, de dia
  if (amb.boxes !== false) { const t = torcida(p); if (t) s.add(t) }
  if (!amb.escuro) s.add(baloes(cx, cy, raio))
  return { ceu: ceuM, bandeiras, evitar: (x, y) => evitar.some((f) => f(x, y)), manchas }
}

/**
 * Torcida em pé atrás do muro, dos dois lados da largada (60 m antes a 120 m depois da linha):
 * bonecos de duas caixas (corpo e cabeça) com a cor da camiseta. Uma `InstancedMesh`, uma chamada.
 */
function torcida(p: Pista): InstancedMesh | null {
  const rnd = sorteio(4242), lugares: { x: number; y: number; z: number; rumo: number; esc: number }[] = []
  for (const lado of [1, -1]) for (let s = -60; s < 120; s += 1.3) for (const fila of [0, 1]) {
    if (rnd() < 0.25) continue
    const i = (Math.round(s) + p.n) % p.n, d = p.muro + 0.9 + fila * 0.9 + rnd() * 0.3
    if (naFrenteDasGaragens(p.pit, i * (p.comprimento / p.n), lado)) continue
    const q = pontoLateral(p, i, lado * d)
    if (!livre(p, q.x, q.y, p.muro + 0.6)) continue
    lugares.push({ x: q.x, y: q.y, z: p.z[i], rumo: p.rumo[i] + (lado > 0 ? -Math.PI / 2 : Math.PI / 2) + (rnd() - 0.5) * 0.6, esc: 0.9 + rnd() * 0.2 })
  }
  if (!lugares.length) return null
  const corpo = mergeGeometries([new BoxGeometry(0.42, 1.15, 0.28).translate(0, 0.58, 0), new BoxGeometry(0.24, 0.26, 0.24).translate(0, 1.32, 0)])!
  const m = new InstancedMesh(corpo, new MeshLambertMaterial({ color: 0xffffff }), lugares.length)
  const cores = [0xd11a2a, 0xfacc15, 0x1d5fd6, 0xf8fafc, 0x16a34a, 0xf97316, 0x7c3aed, 0x111827], o = new Object3D(), c = new Color()
  lugares.forEach((q, k) => {
    o.position.set(q.x, q.z, -q.y); o.rotation.set(0, q.rumo, 0); o.scale.setScalar(q.esc); o.updateMatrix()
    m.setMatrixAt(k, o.matrix); m.setColorAt(k, c.setHex(cores[Math.floor(rnd() * cores.length)]))
  })
  return m
}

/** Balões de ar quente parados ao longe (gota: esfera e cone), coloridos. Uma chamada. */
function baloes(cx: number, cy: number, raio: number): InstancedMesh {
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

/** Lado de fora do circuito (a volta gira para a esquerda: o de dentro é a esquerda). */
function fora(p: Pista) { return p.def.pecas.reduce((s, q) => s + (q.tipo === "arco" ? q.graus : 0), 0) > 0 ? -1 : 1 }

/** Textura de faixas com ruído, para água e pedra. */
function texRuido(base: string, claro: string, escuro: string, semente: number, riscos = false): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = cv.height = 128
  const x = cv.getContext("2d")!, rnd = sorteio(semente)
  x.fillStyle = base; x.fillRect(0, 0, 128, 128)
  for (let k = 0; k < 900; k++) {
    x.fillStyle = rnd() > 0.5 ? claro : escuro
    if (riscos) x.fillRect(rnd() * 128, rnd() * 128, 1, 6 + rnd() * 18) // ao longo da correnteza (v)
    else x.fillRect(rnd() * 128, rnd() * 128, 2, 2)
  }
  const t = new CanvasTexture(cv); t.wrapS = t.wrapT = RepeatWrapping
  return t
}

/**
 * O que só a Serra tem: o rio ao lado da Reta do Rio, a passarela sobre a pista antes
 * da Curva da Ponte, o morro do mirante na chicane e pedras grandes por fora da
 * Curvona. Devolve as áreas onde não se planta árvore.
 */
/**
 * O leito do rio da Serra: acompanha a Reta do Rio por fora, começando antes e
 * terminando depois dela, e nas pontas segue para longe. O terreno usa para cavar o vale.
 */
export function leitoDoRio(p: Pista): { x: number; y: number }[] {
  const reta = p.retas.find((r) => r.nome === "Reta do Rio")
  if (!reta) return []
  const meio = p.muro + 26, leito: { x: number; y: number }[] = [], ladoFora = fora(p)
  for (let i = reta.ini - 120; i <= reta.fim + 50; i += 4) {
    const q = pontoLateral(p, (i + p.n) % p.n, ladoFora * meio)
    if (livre(p, q.x, q.y, p.muro + 18)) leito.push(q)
  }
  return estender(p, leito, 900)
}

function serra(s: Scene, p: Pista, alt: Altura, manchas: Mancha[], sol: readonly [number, number, number]): ((x: number, y: number) => boolean)[] {
  const evitar: ((x: number, y: number) => boolean)[] = []
  const ladoFora = fora(p)

  // rio por fora da Reta do Rio, no fundo do vale que o terreno cava
  const pontos = leitoDoRio(p)
  if (pontos.length) {
    s.add(
      new Mesh(fita(pontos, 26, 0.01, alt), new MeshLambertMaterial({ color: 0x9c8f72, side: DoubleSide })),
      new Mesh(fita(pontos, 20, 0.05, alt), new MeshLambertMaterial({ map: texRuido("#1f5a7d", "#4f8fb4", "#164560", 41, true), side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, emissive: 0x0b2a3d })),
    )
    evitar.push((x, y) => pontos.some((q) => (q.x - x) ** 2 + (q.y - y) ** 2 < 16 ** 2))
  }

  // passarela sobre a pista, na reta antes da Curva da Ponte
  const ponte = p.curvas.find((c) => c.nome === "Curva da Ponte")
  if (ponte) {
    const i = (ponte.ini - 30 + p.n) % p.n
    s.add(passarela(p, i))
    // a faixa de sombra do tabuleiro (7,4 m de altura) atravessando a pista; com o sol
    // baixo ela andaria 20 m: fica a até 5 m, para cair no asfalto, que é onde se vê
    const luz = direcaoDaSombra(sol), d = Math.min(5, 7.4 * luz.porMetro)
    manchas.push({ x: p.x[i] + luz.dx * d, y: p.y[i] - luz.dz * d, z: p.z[i] + 0.03, larg: 4.2, comp: 2 * p.muro + 3, angulo: p.rumo[i] })
  }

  // morro do mirante, por fora da chicane, com a torre em cima
  const ch = p.curvas.find((c) => c.nome === "Chicane do Mirante")
  if (ch) {
    const i = (ch.ini + ch.fim) >> 1, q = pontoLateral(p, i, ladoFora * (p.muro + 60))
    if (livre(p, q.x, q.y, p.muro + 50)) {
      const morro = new Mesh(new IcosahedronGeometry(1, 2), new MeshLambertMaterial({ color: 0x6f6a5c, flatShading: true }))
      const h = alt(q.x, q.y)
      morro.scale.set(42, 30, 36); morro.position.set(q.x, h - 4, -q.y); morro.rotation.y = 0.6
      const torre = mirante(); torre.position.set(q.x, h + 24, -q.y)
      s.add(morro, torre)
      evitar.push((x, y) => (q.x - x) ** 2 + (q.y - y) ** 2 < 46 ** 2)
    }
  }

  // pedras grandes por fora da Curvona
  const cv = p.curvas.find((c) => c.nome === "Curvona")
  if (cv) {
    const rnd = sorteio(77), N = 26
    const pedras = new InstancedMesh(new IcosahedronGeometry(1, 0), new MeshLambertMaterial({ color: 0x7d776b, flatShading: true }), N)
    const o = new Object3D()
    let k = 0
    for (let t = 0; t < N * 3 && k < N; t++) {
      const i = cv.ini + Math.floor(rnd() * (cv.fim - cv.ini)), q = pontoLateral(p, i, -cv.lado * (p.muro + 6 + rnd() * 40))
      if (!livre(p, q.x, q.y, p.muro + 4)) continue
      const e = 2 + rnd() * 5
      o.position.set(q.x, alt(q.x, q.y) + e * 0.3, -q.y); o.scale.set(e * (1 + rnd()), e, e * (1 + rnd())); o.rotation.set(rnd(), rnd() * 6, rnd())
      o.updateMatrix(); pedras.setMatrixAt(k++, o.matrix)
    }
    pedras.count = k
    s.add(pedras)
  }
  return evitar
}

/** Estica as duas pontas de uma linha na direção em que já iam, enquanto longe da pista. */
function estender(p: Pista, l: { x: number; y: number }[], ate: number) {
  if (l.length < 2) return l
  const { cx, cy } = caixa(p)
  const ponta = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, x = b.x, y = b.y
    dx /= d; dy /= d
    const novos: { x: number; y: number }[] = []
    for (let m = 0; m < ate; m += 12) {
      // vai virando para longe do circuito, como um rio que desce da serra
      const ox = x - cx, oy = y - cy, od = Math.hypot(ox, oy) || 1
      dx += 0.12 * ox / od; dy += 0.12 * oy / od; d = Math.hypot(dx, dy); dx /= d; dy /= d
      x += dx * 12; y += dy * 12
      if (!livre(p, x, y, p.muro + 18)) break
      novos.push({ x, y })
    }
    return novos
  }
  const antes = ponta(l[1], l[0]).reverse(), depois = ponta(l[l.length - 2], l[l.length - 1])
  return [...antes, ...l, ...depois]
}

/** Fita de largura `larg` ao longo de uma linha (rio e margens), `y` m acima do chão. */
function fita(l: { x: number; y: number }[], larg: number, y: number, alt: Altura): BufferGeometry {
  const pos: number[] = [], idx: number[] = [], uv: number[] = []
  let s = 0
  for (let k = 0; k < l.length; k++) {
    const a = l[Math.max(0, k - 1)], b = l[Math.min(l.length - 1, k + 1)]
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1
    const ox = -dy / d * larg / 2, oy = dx / d * larg / 2
    if (k) s += Math.hypot(l[k].x - l[k - 1].x, l[k].y - l[k - 1].y)
    // a água fica plana de margem a margem: a altura do meio do leito
    const h = alt(l[k].x, l[k].y) + y
    pos.push(l[k].x + ox, h, -(l[k].y + oy), l[k].x - ox, h, -(l[k].y - oy))
    uv.push(0, s / 8, 2, s / 8)
    if (k) { const n = k * 2; idx.push(n - 2, n, n - 1, n - 1, n, n + 1) }
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2))
  g.setIndex(idx); g.computeVertexNormals()
  return g
}

/** Passarela de pedestres atravessando a pista, com faixa de patrocínio dos dois lados. */
function passarela(p: Pista, i: number): Group {
  const g = new Group(), vao = 2 * p.muro + 4
  const metal = new MeshLambertMaterial({ color: 0x9ca3af }), escuro = new MeshLambertMaterial({ color: 0x374151 })
  const pilares = mergeGeometries([-1, 1].map((l) => new BoxGeometry(1.2, 7, 1.2).translate(0, 3.5, l * (vao / 2))))!
  const deck = new BoxGeometry(3, 1.1, vao + 1.2).translate(0, 7.4, 0)
  const corrimao = mergeGeometries([-1, 1].map((l) => new BoxGeometry(0.12, 1.1, vao + 1.2).translate(l * 1.45, 8.5, 0)))!
  g.add(new Mesh(pilares, escuro), new Mesh(deck, metal), new Mesh(corrimao, escuro))
  for (const l of [-1, 1]) {
    const faixa = outdoor(p.def.nome.toUpperCase(), "#111827", "#f59e0b")
    faixa.scale.set(vao / 10.4, 0.55, 1)
    faixa.position.set(l * 1.52, 7.4, 0); faixa.rotation.y = l * Math.PI / 2 // cada face lida de quem vem por ela
    g.add(faixa)
  }
  const q = { x: p.x[i], y: p.y[i] }
  g.position.set(q.x, p.z[i], -q.y)
  g.rotation.y = p.rumo[i]
  return g
}

/** Torre do mirante: base de pedra, cabine com telhado e bandeira. */
function mirante(): Group {
  const g = new Group()
  const pedra = new MeshLambertMaterial({ color: 0x8a8378 }), madeira = new MeshLambertMaterial({ color: 0x7a4f2a }), telha = new MeshLambertMaterial({ color: 0x9b2c2c })
  g.add(new Mesh(new CylinderGeometry(3, 3.6, 8, 8).translate(0, 4, 0), pedra))
  g.add(new Mesh(new BoxGeometry(6, 3, 6).translate(0, 9.5, 0), madeira))
  g.add(new Mesh(new CylinderGeometry(0, 5.2, 3, 4).rotateY(Math.PI / 4).translate(0, 12.5, 0), telha))
  g.add(new Mesh(new CylinderGeometry(0.08, 0.08, 6).translate(0, 16, 0), new MeshLambertMaterial({ color: 0xd1d5db })))
  const b = new Mesh(new PlaneGeometry(2, 1.2).translate(1, 0, 0), new MeshLambertMaterial({ color: 0xfacc15, side: DoubleSide })); b.position.set(0, 18.3, 0)
  g.add(b)
  return g
}

/**
 * O que só o Litoral tem: o mar por fora da Orla até o horizonte (a textura do rio num
 * plano), a espuma na beira, o píer de madeira entrando no mar perto do Pier e guarda-sóis
 * na areia entre o muro e a água. 4 chamadas (mar, espuma, píer, guarda-sóis em 2).
 */
function litoral(s: Scene, p: Pista, alt: Altura, manchas: Mancha[], sol: readonly [number, number, number]): ((x: number, y: number) => boolean)[] {
  const orla = p.retas.find((r) => r.nome === "Orla")
  if (!orla) return []
  const ladoFora = fora(p), h = p.rumo[orla.ini], ux = Math.cos(h), uy = Math.sin(h)
  // normal da Orla para o mar (física), e a distância da beira da água até a linha central
  const nx = -uy * ladoFora, ny = ux * ladoFora, PRAIA = p.muro + 42
  const ox = p.x[orla.ini], oy = p.y[orla.ini]
  const noMar = (x: number, y: number) => (x - ox) * nx + (y - oy) * ny > PRAIA - 4
  const meio = (orla.ini + orla.fim) >> 1, cx = p.x[meio], cy = p.y[meio]
  const LONGO = 6000, LARGO = 3000
  const agua = texRuido("#1f5f86", "#5aa0c4", "#174a6c", 47, true); agua.repeat.set(LARGO / 24, LONGO / 24)
  const mar = new Mesh(new PlaneGeometry(LARGO, LONGO).rotateX(-Math.PI / 2), new MeshLambertMaterial({ map: agua, emissive: 0x2a2030, polygonOffset: true, polygonOffsetFactor: -1 }))
  // o plano deitado tem o eixo x (LARGO) na direção da normal e o z (LONGO) ao longo da Orla
  const c = { x: cx + nx * (PRAIA + LARGO / 2), y: cy + ny * (PRAIA + LARGO / 2) }
  mar.position.set(c.x, alt(cx, cy) - 0.02, -c.y); mar.rotation.y = Math.atan2(ny, nx) // x local → normal (Three: z = -y)
  const espuma = new Mesh(new PlaneGeometry(2.2, LONGO).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0xfff6e8, transparent: true, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }))
  espuma.position.set(cx + nx * (PRAIA + 0.6), alt(cx, cy) - 0.01, -(cy + ny * (PRAIA + 0.6))); espuma.rotation.y = mar.rotation.y
  s.add(mar, espuma)

  // píer de madeira: sai da areia em frente ao fim da Orla e entra 90 m no mar
  const pier = p.curvas.find((q) => q.nome === "Pier"), rnd = sorteio(808)
  if (pier) {
    const i = (pier.ini - 40 + p.n) % p.n, base = { x: p.x[i] + nx * (PRAIA - 8), y: p.y[i] + ny * (PRAIA - 8) }
    const COMP = 100, pecas: BufferGeometry[] = [new BoxGeometry(COMP, 0.3, 4).translate(COMP / 2, 1.4, 0)]
    for (let d = 4; d < COMP; d += 8) for (const l of [-1.7, 1.7]) pecas.push(new BoxGeometry(0.35, 2.4, 0.35).translate(d, 0.2, l))
    for (const l of [-1.9, 1.9]) pecas.push(new BoxGeometry(COMP, 0.1, 0.1).translate(COMP / 2, 2.4, l))
    const g = new Mesh(mergeGeometries(pecas)!, new MeshLambertMaterial({ color: 0x8b6a4a }))
    g.position.set(base.x, alt(base.x, base.y), -base.y); g.rotation.y = Math.atan2(ny, nx) // x local → para o mar
    s.add(g)
    manchas.push({ x: base.x + nx * COMP / 2, y: base.y + ny * COMP / 2, z: alt(base.x, base.y) + 0.03, larg: COMP, comp: 5, angulo: Math.atan2(ny, nx) })
  }

  // guarda-sóis na areia, ao longo da Orla, entre o muro e a água
  const sois: { x: number; y: number }[] = []
  for (let k = 0; k < 90 && sois.length < 36; k++) {
    const i = orla.ini + Math.floor(rnd() * (orla.fim - orla.ini)), d = p.muro + 8 + rnd() * (PRAIA - p.muro - 14)
    sois.push({ x: p.x[i] + nx * d, y: p.y[i] + ny * d })
  }
  if (sois.length) {
    const hastes = new InstancedMesh(new CylinderGeometry(0.05, 0.05, 2.4, 5).translate(0, 1.2, 0), new MeshLambertMaterial({ color: 0xe5e7eb }), sois.length)
    const lonas = new InstancedMesh(new ConeGeometry(1.5, 0.6, 8).translate(0, 2.4, 0), new MeshLambertMaterial({ color: 0xffffff, flatShading: true }), sois.length)
    const cores = [0xe23b3b, 0xf5c518, 0x2f7fd6, 0xffffff, 0x18a39a, 0xf07b2a], o = new Object3D(), luz = direcaoDaSombra(sol)
    sois.forEach((q, k) => {
      o.position.set(q.x, alt(q.x, q.y), -q.y); o.rotation.set((rnd() - 0.5) * 0.25, 0, (rnd() - 0.5) * 0.25); o.updateMatrix()
      hastes.setMatrixAt(k, o.matrix); lonas.setMatrixAt(k, o.matrix); lonas.setColorAt(k, new Color(cores[k % cores.length]))
      const d = Math.min(3, 2.4 * luz.porMetro) / 2
      manchas.push({ x: q.x + luz.dx * d, y: q.y - luz.dz * d, z: alt(q.x, q.y) + 0.03, larg: 3 + 2 * d, comp: 3, angulo: luz.angulo })
    })
    s.add(hastes, lonas)
  }
  return [noMar]
}

/**
 * A Rua do Porto à noite: prédios dos dois lados da rua, postes de luz de sódio, letreiros
 * de neon, a água do porto por fora da Beira do Cais, contêineres e um guindaste. Tudo o
 * que se repete é `InstancedMesh` (estudo 01-cenarios.md; teto da V5: até +20 chamadas).
 * Nada é luz de verdade: janela, lâmpada e neon são cor própria; a luz do poste no chão é
 * uma mancha aditiva, e o brilho em volta da lâmpada, um ponto aditivo (halo no lugar de bloom).
 */
function porto(s: Scene, p: Pista, alt: Altura): ((x: number, y: number) => boolean)[] {
  const evitar: ((x: number, y: number) => boolean)[] = []
  const rnd = sorteio(2024), o = new Object3D(), ladoFora = fora(p)
  // longe de todo trecho da pista, olhando cada metro (a cada 3 m uma quina passava)
  const longe = (x: number, y: number, folga: number) => { for (let j = 0; j < p.n; j++) if ((p.x[j] - x) ** 2 + (p.y[j] - y) ** 2 < folga * folga) return false; return true }

  // a água do porto, por fora do Guindaste e da Beira do Cais, seguindo para longe
  const reta = p.retas.find((r) => r.nome === "Beira do Cais"), gd = p.curvas.find((c) => c.nome === "Guindaste")
  let agua: { x: number; y: number }[] = []
  if (reta && gd) {
    for (let i = gd.ini - 30; i <= reta.fim + 40; i += 4) {
      const q = pontoLateral(p, (i + p.n) % p.n, ladoFora * (p.muro + 48))
      if (longe(q.x, q.y, p.muro + 40)) agua.push(q)
    }
    agua = estender(p, agua, 700)
    if (agua.length > 1) {
      s.add(new Mesh(fita(agua, 80, 0.02, alt), new MeshLambertMaterial({ map: texRuido("#0b1a33", "#1d3a66", "#060d1c", 43, true), emissive: 0x050b18, side: DoubleSide })))
      evitar.push((x, y) => agua.some((q) => (q.x - x) ** 2 + (q.y - y) ** 2 < 44 ** 2))
    }
  }
  const naAgua = (x: number, y: number) => evitar.some((f) => f(x, y))

  // prédios: três alturas (uma malha instanciada cada), janelas acesas no emissiveMap.
  // A textura tem 6×4 janelas; a altura repete por andar e a largura estica com a instância
  const [fachada, acesas] = texJanelas(), ANDAR = 3.2
  const tipos = [9, 16, 28].map((h) => {
    const g = new BoxGeometry(1, h, 1).translate(0, h / 2, 0)
    const uv = g.getAttribute("uv") as BufferAttribute
    for (let k = 0; k < uv.count; k++) uv.setY(k, uv.getY(k) * h / ANDAR / 4)
    return { h, g, lista: [] as { x: number; y: number; rumo: number; larg: number; fundo: number; cor: number }[] }
  })
  const material = new MeshLambertMaterial({ map: fachada, emissiveMap: acesas, emissive: 0xffffff })
  const CORES = [0x8a90a6, 0x9c8f86, 0x7c8aa0, 0xa29a8e, 0x6f7891]
  const fachadas: { x: number; y: number; rumo: number; larg: number; h: number }[] = []
  for (let i = 0; i < p.n; i += 13) for (const lado of [1, -1]) {
    const larg = 10 + rnd() * 10, fundo = 10 + rnd() * 12, r = rnd(), tipo = tipos[r < 0.45 ? 0 : r < 0.8 ? 1 : 2]
    const c = pontoLateral(p, i, lado * (p.muro + 5 + fundo / 2)), h = p.rumo[i]
    // o meio, os quatro cantos e o meio de cada face precisam ficar longe de todo trecho
    const ux = Math.cos(h), uy = Math.sin(h), vx = -uy, vy = ux
    let ok = longe(c.x, c.y, p.muro + 4) && !naAgua(c.x, c.y)
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!ok) break
      ok = longe(c.x + ux * a * larg / 2 + vx * b * fundo / 2, c.y + uy * a * larg / 2 + vy * b * fundo / 2, p.muro + 2.5)
    }
    if (!ok) continue
    tipo.lista.push({ x: c.x, y: c.y, rumo: h, larg, fundo, cor: CORES[Math.floor(rnd() * CORES.length)] })
    fachadas.push({ ...pontoLateral(p, i, lado * (p.muro + 4.9)), rumo: h, larg, h: tipo.h })
  }
  for (const t of tipos) {
    if (!t.lista.length) continue
    const m = new InstancedMesh(t.g, material, t.lista.length)
    t.lista.forEach((b, k) => {
      o.position.set(b.x, alt(b.x, b.y), -b.y); o.rotation.set(0, b.rumo, 0); o.scale.set(b.larg, 1, b.fundo); o.updateMatrix()
      m.setMatrixAt(k, o.matrix); m.setColorAt(k, new Color(b.cor))
    })
    s.add(m)
  }

  // letreiros de neon nas fachadas viradas para a rua (magenta e ciano da paleta)
  const neon = fachadas.filter(() => rnd() < 0.4)
  if (neon.length) {
    const m = new InstancedMesh(new BoxGeometry(1, 0.5, 0.15), new MeshBasicMaterial({ color: 0xffffff }), neon.length)
    neon.forEach((f, k) => {
      o.position.set(f.x, alt(f.x, f.y) + 3.6 + rnd() * Math.min(4, f.h - 5), -f.y); o.rotation.set(0, f.rumo, 0); o.scale.set(f.larg * (0.35 + rnd() * 0.4), 1 + rnd(), 1); o.updateMatrix()
      m.setMatrixAt(k, o.matrix); m.setColorAt(k, new Color(rnd() < 0.5 ? 0xff2e88 : 0x19e3ff))
    })
    s.add(m)
  }

  // postes de sódio atrás do muro, com o braço por cima da calçada
  const ALTO = 8, BRACO = 3
  const postes: { x: number; y: number; cx: number; cy: number; rumo: number }[] = []
  let lado = 1
  for (let i = 8; i < p.n; i += 32, lado = -lado) {
    const pe = pontoLateral(p, i, lado * (p.muro + 0.8)), cab = pontoLateral(p, i, lado * (p.muro + 0.8 - BRACO))
    if (!longe(pe.x, pe.y, p.muro + 0.5)) continue
    postes.push({ x: pe.x, y: pe.y, cx: cab.x, cy: cab.y, rumo: p.rumo[i] + (lado > 0 ? 0 : Math.PI) })
  }
  if (postes.length) {
    // o braço sai para +z local; a instância gira para ele apontar para a pista
    const haste = mergeGeometries([new CylinderGeometry(0.09, 0.14, ALTO, 6).translate(0, ALTO / 2, 0), new BoxGeometry(0.1, 0.1, BRACO).translate(0, ALTO - 0.1, BRACO / 2)])!
    const hastes = new InstancedMesh(haste, new MeshLambertMaterial({ color: 0x3a3f4a }), postes.length)
    const cabecas = new InstancedMesh(new BoxGeometry(0.8, 0.16, 0.35), new MeshBasicMaterial({ color: 0xffd08a }), postes.length)
    const halo = texHalo()
    const poca = new InstancedMesh(new CircleGeometry(1, 24).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: halo, color: 0xffb347, transparent: true, opacity: 0.4, blending: AdditiveBlending, depthWrite: false }), postes.length)
    poca.renderOrder = -1 // no chão, antes da sombra dos carros (como a linha)
    const pontos: number[] = []
    postes.forEach((q, k) => {
      const h = alt(q.x, q.y)
      o.position.set(q.x, h, -q.y); o.rotation.set(0, q.rumo, 0); o.scale.setScalar(1); o.updateMatrix(); hastes.setMatrixAt(k, o.matrix)
      o.position.set(q.cx, h + ALTO - 0.25, -q.cy); o.updateMatrix(); cabecas.setMatrixAt(k, o.matrix)
      o.position.set(q.cx, h + 0.06, -q.cy); o.scale.set(7.5, 1, 7.5); o.updateMatrix(); poca.setMatrixAt(k, o.matrix)
      pontos.push(q.cx, h + ALTO - 0.4, -q.cy)
    })
    const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(pontos, 3))
    const brilho = new Points(g, new PointsMaterial({ map: halo, color: 0xffb347, size: 4.5, sizeAttenuation: true, transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false }))
    s.add(hastes, cabecas, poca, brilho)
  }

  // contêineres empilhados e um guindaste no cais, entre a água e a rua
  if (agua.length > 1 && gd) {
    const caixas: { x: number; y: number; z: number; rumo: number }[] = []
    for (let k = 0; k < 160 && caixas.length < 48; k++) {
      const i = (gd.ini + Math.floor(rnd() * 220) + p.n) % p.n
      const q = pontoLateral(p, i, ladoFora * (p.muro + 12 + rnd() * 14))
      if (!longe(q.x, q.y, p.muro + 7) || naAgua(q.x, q.y)) continue
      const pilha = 1 + Math.floor(rnd() * 3)
      for (let andar = 0; andar < pilha; andar++) caixas.push({ x: q.x, y: q.y, z: andar * 2.6, rumo: p.rumo[i] })
    }
    if (caixas.length) {
      const m = new InstancedMesh(new BoxGeometry(12, 2.6, 2.5).translate(0, 1.3, 0), new MeshLambertMaterial({ color: 0xffffff }), caixas.length)
      const cores = [0xb3412e, 0x2e6fb3, 0x3f8f4a, 0xc9a227, 0x7a3fa0]
      caixas.forEach((c, k) => { o.position.set(c.x, alt(c.x, c.y) + c.z, -c.y); o.rotation.set(0, c.rumo, 0); o.scale.setScalar(1); o.updateMatrix(); m.setMatrixAt(k, o.matrix); m.setColorAt(k, new Color(cores[k % cores.length])) })
      s.add(m)
    }
    const meio = agua[agua.length >> 1], torre = pontoLateral(p, (gd.ini + gd.fim) >> 1, ladoFora * (p.muro + 30))
    if (longe(torre.x, torre.y, p.muro + 8)) {
      const g = mergeGeometries([
        ...[[-3, -3], [3, -3], [-3, 3], [3, 3]].map(([a, b]) => new BoxGeometry(0.6, 30, 0.6).translate(a, 15, b)),
        new BoxGeometry(7, 3, 7).translate(0, 31, 0),
        new BoxGeometry(70, 1.4, 1.6).translate(22, 33, 0),
        new BoxGeometry(0.3, 14, 0.3).translate(48, 26, 0),
      ])!
      const guindaste = new Mesh(g, new MeshLambertMaterial({ color: 0xd9a400 }))
      // a lança (+x local) aponta para a água
      guindaste.position.set(torre.x, alt(torre.x, torre.y), -torre.y); guindaste.rotation.y = Math.atan2(meio.y - torre.y, meio.x - torre.x)
      s.add(guindaste)
    }
  }
  return evitar
}

/**
 * Fachada à noite: o desenho (concreto com o vão das janelas) e o que acende (só as
 * janelas acesas, quentes ou frias). 6 janelas por face na largura, 4 andares na altura.
 */
function texJanelas(): [CanvasTexture, CanvasTexture] {
  const rnd = sorteio(17), W = 192, H = 128
  const cvs = [0, 1].map(() => { const c = document.createElement("canvas"); c.width = W; c.height = H; return c })
  const [f, e] = cvs.map((c) => c.getContext("2d")!)
  f.fillStyle = "#6d7180"; f.fillRect(0, 0, W, H)
  e.fillStyle = "#000000"; e.fillRect(0, 0, W, H)
  const cores = ["#ffd58a", "#ffe2a8", "#fff1cf", "#a9dcff", "#ffb347"]
  for (let a = 0; a < 4; a++) for (let c = 0; c < 6; c++) {
    const x = c * 32 + 8, y = a * 32 + 9, r = rnd()
    f.fillStyle = "#1a1f2e"; f.fillRect(x, y, 16, 15)
    if (r < 0.4) { e.fillStyle = cores[Math.floor(rnd() * cores.length)]; e.fillRect(x, y, 16, 15) }
    else if (r < 0.5) { e.fillStyle = "#22304a"; e.fillRect(x, y, 16, 15) } // tevê ligada, fraca
  }
  return cvs.map((c) => { const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; return t }) as [CanvasTexture, CanvasTexture]
}

/** Uma lâmpada no ar e a mancha de luz dela no chão (coordenadas do Three; `raio` do chão em m). */
export interface Lampada { x: number; y: number; z: number; cor: number }
export interface PocaDeLuz extends Lampada { raio: number }

/** Todas as lâmpadas de uma vez: o chão claro embaixo e o brilho no ar (duas chamadas). */
export function acenderLampadas(s: Scene, lampadas: readonly Lampada[], pocas: readonly PocaDeLuz[]) {
  if (!lampadas.length) return
  const halo = texHalo(), cor = new Color(), o = new Object3D()
  const chao = new InstancedMesh(new CircleGeometry(1, 20).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: halo, transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false }), pocas.length)
  chao.renderOrder = -1 // no chão, antes da sombra dos carros (como a linha)
  pocas.forEach((q, k) => { o.position.set(q.x, q.y, q.z); o.scale.set(q.raio, 1, q.raio); o.updateMatrix(); chao.setMatrixAt(k, o.matrix); chao.setColorAt(k, cor.setHex(q.cor)) })
  const g = new BufferGeometry()
  g.setAttribute("position", new Float32BufferAttribute(lampadas.flatMap((q) => [q.x, q.y, q.z]), 3))
  g.setAttribute("color", new Float32BufferAttribute(lampadas.flatMap((q) => cor.setHex(q.cor).toArray()), 3))
  s.add(chao, new Points(g, new PointsMaterial({ map: halo, vertexColors: true, size: 4.5, sizeAttenuation: true, transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false })))
}

/**
 * Autódromo, Serra e Litoral de noite (12/12): um poste de refletor a cada 55 m, trocando de
 * lado, com a mancha de luz caindo na pista. Quatro chamadas; de dia nada disto existe.
 */
function iluminarPista(s: Scene, p: Pista, alt: Altura) {
  const cada = Math.round(55 / (p.comprimento / p.n)), H = 11, lampadas: Lampada[] = [], pocas: PocaDeLuz[] = [], lugares: Object3D[] = []
  for (let i = cada >> 1, n = 0; i < p.n; i += cada, n++) {
    const lado = n % 2 ? 1 : -1, d = p.muro + 2, q = pontoLateral(p, i, lado * d)
    if (!livre(p, q.x, q.y, p.muro + 1.5) || naFrenteDasGaragens(p.pit, i * (p.comprimento / p.n), lado, 4)) continue
    const o = new Object3D(); o.position.set(q.x, alt(q.x, q.y), -q.y)
    o.rotation.y = p.rumo[i] + (lado > 0 ? 0 : Math.PI) // o +z local aponta para a pista
    o.updateMatrix(); lugares.push(o)
    const c = pontoLateral(p, i, lado * (d - 3))
    lampadas.push({ x: c.x, y: o.position.y + H - 0.3, z: -c.y, cor: 0xe3ecff })
    const a = pontoLateral(p, i, lado * p.meia * 0.35)
    pocas.push({ x: a.x, y: p.z[i] + 0.06, z: -a.y, raio: 15, cor: 0xaebfe6 })
  }
  if (!lugares.length) return
  const haste = mergeGeometries([new CylinderGeometry(0.1, 0.17, H, 6).translate(0, H / 2, 0), new BoxGeometry(0.1, 0.1, 3).translate(0, H - 0.1, 1.5)])!
  const hastes = new InstancedMesh(haste, new MeshLambertMaterial({ color: 0x6b7280 }), lugares.length)
  const cabecas = new InstancedMesh(new BoxGeometry(1.5, 0.2, 0.5).translate(0, H - 0.2, 3), new MeshBasicMaterial({ color: 0xf2f6ff }), lugares.length)
  lugares.forEach((o, k) => { hastes.setMatrixAt(k, o.matrix); cabecas.setMatrixAt(k, o.matrix) })
  s.add(hastes, cabecas)
  acenderLampadas(s, lampadas, pocas)
}

/** A lua, na direção da luz da noite, com o brilho em volta; presa ao céu como as estrelas. */
function lua(raio: number, sol: readonly [number, number, number]): Points {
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

/** Mancha redonda que some para a borda (luz do poste no chão e halo da lâmpada). */
export function texHalo(): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = cv.height = 64
  const x = cv.getContext("2d")!, g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.35, "rgba(255,255,255,0.45)"); g.addColorStop(1, "rgba(255,255,255,0)")
  x.fillStyle = g; x.fillRect(0, 0, 64, 64)
  return new CanvasTexture(cv)
}
