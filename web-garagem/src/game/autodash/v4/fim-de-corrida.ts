// AutoDash V4 — o fim de corrida de cinema (estudo 22, frente 7; dono, 26/12: "possivelmente
// animações de finalização no pódio, carros entrando na pit lane e dps o vencedor estourando um
// champanhe, enfim, realmente subir o nível do que já temos funcionando bem").
//
// O roteiro segue a cerimônia de verdade (22-briefs/pesquisa-podio-cenario.md, seção 1.1, F1 2026),
// encurtada para a TV, com cortes de câmera em cada etapa:
// 1. chegada: os três primeiros voltam pela reta no fim da volta de desaceleração, devagar; o
//    vencedor faz zigue-zague. Câmera de TV na beira da pista, depois o helicóptero.
// 2. parque: entram na pit lane e param em fila (o 1º na frente), cada um na frente da placa da
//    sua posição. Nas pistas sem pit lane (rua: centro, porto, shibuya...) param lado a lado na
//    reta, depois da chegada, de frente para onde o pódio vai ser montado.
// 3. festa: os pilotos saem do carro; o vencedor sobe no teto de braços erguidos e a equipe dele
//    vem correndo da garagem e pula em volta.
// 4. pódio (corte): os degraus montados, o fiscal entrega os troféus (o vencedor primeiro), eles
//    erguem; põem o troféu no degrau, pegam a garrafa, chacoalham (o vencedor 2,5 s), a rolha voa e
//    o champanhe sai em arco nos outros (champanhe3d.ts); os outros dois também; papel picado.
// 5. fim: a câmera balança devagar na frente do pódio, como antes, até a pessoa seguir.
//
// É um palco: carros, pilotos e equipe são cópias desenhadas (como o pódio de antes), postos pela
// pista; a física da corrida segue escondida, e quem ainda corre termina a prova. Qualquer tecla ou
// toque pula para o pódio, e de lá para o fim. Tudo sai do tempo `t` (o mesmo t dá o mesmo quadro):
// pular, voltar a assistir e a vitrine que repete só mudam o relógio. Nada novo por quadro.
import {
  BoxGeometry, type BufferGeometry, CanvasTexture, CylinderGeometry, DoubleSide, Group, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshPhongMaterial,
  PlaneGeometry, type Points, Quaternion, Vector3,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { lente } from "./camera-replay"
import { Champanhe } from "./champanhe3d"
import { pintarVertices } from "./feicao"
import { montarCarro, posarRodas } from "./modelo"
import { mostrarPiloto } from "./piloto3d"
import type { Pista } from "./pista"
import { BOCA, type NoPodio, PODIO, animarConfete, garrafa, montarConfete, montarDegraus, montarPiloto, trofeu } from "./podio"
import { PILOTO_PADRAO, coresDoPiloto } from "./traje"
import { coresDe } from "./visual"

export type EtapaFim = "chegada" | "parque" | "festa" | "podio" | "fim"
export const ETAPAS_FIM: readonly EtapaFim[] = ["chegada", "parque", "festa", "podio", "fim"]
/** O nome de cada etapa no letreiro da vitrine. */
export const NOME_ETAPA: Record<EtapaFim, string> = { chegada: "volta de desaceleração", parque: "parque fechado", festa: "festa", podio: "pódio", fim: "fim" }

export const FIM = {
  /** s em que cada etapa começa. */
  etapas: { chegada: 0, parque: 9.5, festa: 15, podio: 22, fim: 40 } as Record<EtapaFim, number>,
  /** s parada no fim antes de recomeçar (só a vitrine repete). */
  repete: 6,
  /** Os carros: s de onde saem (antes da linha) e em quantos s param na vaga (o 1º, o 2º, o 3º). */
  partida: [-120, -150, -180], para: [12, 13.3, 14.6],
  /** Com pit lane: m antes do limitador da vaga do 1º, m de uma vaga à outra; s em que entram (de/até). */
  pit: { antesDoLimitador: 5, entre: 9, desvia: [8, 30] as const, podio: 20, placa: 2.1 },
  /** Sem pit lane: s das vagas (lado a lado), m de um carro ao outro, s do desvio e do pódio. */
  rua: { vaga: 58, lado: 3.4, desvia: [18, 48] as const, podio: 70, placa: 3.2 },
  /** O zigue-zague do vencedor: m de cada lado, s de ida e volta, e até onde (s) ele dura. */
  zigue: { amplo: 1.1, periodo: 2.6, ate: -25, some: 20 },
  /** s em que cada piloto sai do carro; o vencedor sobe no teto `sobe.em` s depois, em `sobe.dura` s. */
  sai: [15.3, 15.9, 16.5], saindo: 0.9, sobe: { em: 1.7, dura: 0.8 },
  /** A equipe do vencedor: quantos (no Leve, `nLeve`), quando sai da garagem e a que m/s corre. */
  turma: { n: 4, nLeve: 2, sai: 15.6, vel: 5.5, passada: 0.55 },
  /**
   * Onde a equipe fica no pódio (x, z do pódio; +z é para onde ele olha, onde as câmeras ficam):
   * dos lados dos degraus, olhando para eles. Na frente ela tapava os três e o troféu em todas as
   * tomadas (coordenador, 26/12). A direita passa da mesa do fiscal. O lado que bate no muro manda
   * a pessoa para o outro; sem lugar, ela fica atrás dos degraus.
   */
  turmaNoPodio: {
    esq: [[-4.7, 0.6], [-5.6, -0.6], [-6.4, 0.5], [-4.9, -1.7]],
    dir: [[6.1, 1.0], [6.4, -0.7], [7.2, 0.3], [5.7, -1.9]],
    atras: [[-1.2, -2.7], [1.2, -2.7], [-3, -2.5], [3, -2.5]],
  } as Record<"esq" | "dir" | "atras", readonly (readonly [number, number])[]>,
  /** Os troféus (o vencedor primeiro), s de voo da mesa à mão; quando baixam e a garrafa aparece. */
  trofeus: [23, 24.4, 25.8], voa: 0.7, baixa: 28, garrafa: 28.4,
  /** Chacoalha de/até (o estouro) de cada um; o jato dura `dura` s e perde força em `acaba` s. */
  chacoalha: [[29, 31.5], [29.6, 31.9], [29.9, 32.2]] as const, treme: 7, jato: { dura: 4.5, acaba: 2.2 },
}

const suave = (u: number) => { const v = Math.min(1, Math.max(0, u)); return v * v * (3 - 2 * v) }

/**
 * O lugar de cada um dos `n` da equipe no pódio (x, z do pódio): um de cada lado, alternando; quem
 * não cabe entre os muros (o lado da pista é o do pódio − x) vai para o outro lado ou para trás.
 */
export function lugaresDaTurmaNoPodio(L: LayoutFim, n: number): (readonly [number, number])[] {
  const T = FIM.turmaNoPodio, cabe = (x: number) => Math.abs(L.podio.lado - x) <= L.livre - 0.4
  const usados = { esq: 0, dir: 0, atras: 0 }, out: (readonly [number, number])[] = []
  const pegar = (de: "esq" | "dir"): readonly [number, number] | null => {
    while (usados[de] < T[de].length) { const q = T[de][usados[de]++]; if (cabe(q[0])) return q }
    return null
  }
  for (let j = 0; j < n; j++) {
    const lado = j % 2 === 0 ? "esq" : "dir"
    out.push(pegar(lado) ?? pegar(lado === "esq" ? "dir" : "esq") ?? T.atras[usados.atras++ % T.atras.length])
  }
  return out
}

/** A etapa do roteiro no tempo `t`. */
export function etapaEm(t: number): EtapaFim {
  const E = FIM.etapas
  return t >= E.fim ? "fim" : t >= E.podio ? "podio" : t >= E.festa ? "festa" : t >= E.parque ? "parque" : "chegada"
}

export interface Vaga { s: number; lado: number }

/** Onde tudo fica, na pista (s ao longo dela desde a linha, lado + à esquerda). */
export interface LayoutFim {
  comPit: boolean
  /** A vaga de cada posição no parque fechado. */
  vagas: Vaga[]
  /** s do começo e do fim do desvio até a faixa da vaga. */
  desvia: readonly [number, number]
  /** As placas de posição. */
  placas: Vaga[]
  /** O meio do pódio (ele olha para trás na pista, para quem vem). */
  podio: Vaga
  /** De onde a equipe sai correndo. */
  turma: Vaga
  /** Até onde (m do meio, sem sinal) a câmera pode ir para o lado sem passar do muro. */
  livre: number
}

/** O palco da pista: pit lane (fila na pit lane) ou rua (lado a lado na reta). */
export function layoutDoFim(p: Pista): LayoutFim {
  const pit = p.pit, livre = p.muro - 0.8
  if (pit) {
    const P = FIM.pit, s1 = pit.limita - P.antesDoLimitador
    const vagas = [0, 1, 2].map((k) => ({ s: s1 - k * P.entre, lado: pit.eixo }))
    return {
      comPit: true, vagas, desvia: P.desvia, livre,
      placas: vagas.map((v) => ({ s: v.s + 1.2, lado: v.lado + pit.lado * P.placa })),
      podio: { s: P.podio, lado: pit.lado * (p.meia - 3.6) },
      turma: { s: s1 + 24, lado: pit.eixo + pit.lado * 1.2 },
    }
  }
  const R = FIM.rua, l = Math.min(R.lado, p.meia - 1.1)
  const vagas = [0, l, -l].map((lado) => ({ s: R.vaga, lado }))
  return {
    comPit: false, vagas, desvia: R.desvia, livre,
    placas: vagas.map((v) => ({ s: v.s + R.placa, lado: v.lado })),
    podio: { s: R.podio, lado: 0 },
    turma: { s: R.podio + 16, lado: 0 },
  }
}

/** Onde o carro k está no tempo `t`: s, lado e m/s (a velocidade cai por igual até parar na vaga). */
export interface NaPista { s: number; lado: number; v: number }

export function posDoCarro(L: LayoutFim, k: number, t: number, o: NaPista = { s: 0, lado: 0, v: 0 }): NaPista {
  const vaga = L.vagas[k], T = FIM.para[k], D = vaga.s - FIM.partida[k], u = Math.min(1, Math.max(0, t / T))
  o.s = vaga.s - D * (1 - u) * (1 - u)
  o.v = u < 1 ? (2 * D * (1 - u)) / T : 0
  o.lado = ladoNaPista(L, k, o.s, t)
  return o
}

function ladoNaPista(L: LayoutFim, k: number, s: number, t: number): number {
  const a = L.desvia[0], b = L.desvia[1]
  let lado = L.vagas[k].lado * suave((s - a) / (b - a))
  if (k === 0) {
    const Z = FIM.zigue
    lado += Z.amplo * Math.sin((2 * Math.PI * t) / Z.periodo) * suave((t - 0.3) / 0.8) * (1 - suave((s - Z.ate) / Z.some))
  }
  return lado
}

/** Um ponto da pista (com a altura) e o rumo dela ali, entre as amostras. */
interface Ponto { x: number; y: number; z: number; h: number }

function noTrilho(p: Pista, s: number, lado: number, o: Ponto): Ponto {
  const C = p.comprimento, passo = C / p.n, u = (((s % C) + C) % C) / passo
  const i = Math.floor(u) % p.n, j = (i + 1) % p.n, f = u - Math.floor(u)
  const hi = p.rumo[i], h = hi + Math.atan2(Math.sin(p.rumo[j] - hi), Math.cos(p.rumo[j] - hi)) * f
  const x = p.x[i] + (p.x[j] - p.x[i]) * f, y = p.y[i] + (p.y[j] - p.y[i]) * f
  o.x = x - Math.sin(h) * lado; o.y = y + Math.cos(h) * lado; o.z = p.z[i] + (p.z[j] - p.z[i]) * f; o.h = h
  return o
}

/** O ponto da pista no mundo do Three (x, z para cima, -y). */
function noMundo(p: Pista, s: number, lado: number, alto: number, out: Vector3): Vector3 {
  noTrilho(p, s, lado, _pt)
  return out.set(_pt.x, _pt.z + alto, -_pt.y)
}

/** O giro (y do Three) que aponta a frente +z de uma figura para a direção (dx, dz). */
const giroPara = (dx: number, dz: number) => Math.atan2(dx, dz)
const angulo = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

// rascunhos (nada novo por quadro)
const _pt: Ponto = { x: 0, y: 0, z: 0, h: 0 }, _np: NaPista = { s: 0, lado: 0, v: 0 }
const _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _d = new Vector3(), _q = new Quaternion(), _m = new Matrix4(), _um = new Vector3(1, 1, 1)
const BAIXO = new Vector3(0, -1, 0), _q2 = new Quaternion()

/** A altura do teto do carro (m do chão, no meio dele): onde o vencedor sobe. */
function tetoDo(carro: Group): number {
  carro.updateMatrixWorld(true)
  let alto = 0
  for (const o of (carro.userData.carroceria as Mesh[] | undefined) ?? []) {
    o.traverse((m) => {
      const malha = m as Mesh
      if (!malha.isMesh || !malha.geometry) return
      const P = malha.geometry.getAttribute("position")
      if (!P) return
      for (let i = 0; i < P.count; i++) {
        _a.set(P.getX(i), P.getY(i), P.getZ(i)).applyMatrix4(malha.matrixWorld)
        if (Math.abs(_a.x) < 0.6 && Math.abs(_a.z) < 0.35 && _a.y > alto) alto = _a.y
      }
    })
  }
  return alto > 0.6 && alto < 2.2 ? alto : 1.25
}

/** As placas de posição do parque fechado: os três números num quadro só e as hastes (duas chamadas). */
function montarPlacas(p: Pista, L: LayoutFim, n: number): Group {
  const g = new Group()
  const cv = document.createElement("canvas"); cv.width = 384; cv.height = 128
  const x = cv.getContext("2d")
  if (x) {
    for (let k = 0; k < 3; k++) {
      x.fillStyle = "#101114"; x.fillRect(k * 128, 0, 128, 128)
      x.fillStyle = `#${PODIO.medalhas[k].toString(16).padStart(6, "0")}`; x.fillRect(k * 128, 0, 128, 12)
      x.fillStyle = "#f4f4f4"; x.font = "900 96px system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"
      x.fillText(String(k + 1), k * 128 + 64, 72)
    }
  }
  const quadros: BufferGeometry[] = [], hastes: BufferGeometry[] = []
  for (let k = 0; k < n; k++) {
    const v = L.placas[k]
    noTrilho(p, v.s, v.lado, _pt)
    const giro = Math.atan2(-Math.cos(_pt.h), Math.sin(_pt.h)) // de frente para quem chega
    const q = new PlaneGeometry(0.8, 0.8), uv = q.getAttribute("uv")
    for (let i = 0; i < uv.count; i++) uv.setX(i, (k + uv.getX(i)) / 3)
    q.translate(0, 1.55, 0).rotateY(giro).translate(_pt.x, _pt.z, -_pt.y)
    quadros.push(q)
    const h = new CylinderGeometry(0.03, 0.03, 1.2, 6).translate(0, 0.6, 0).translate(_pt.x, _pt.z, -_pt.y).toNonIndexed()
    pintarVertices(h, 0x9aa0a8); hastes.push(h)
  }
  if (n) {
    g.add(new Mesh(mergeGeometries(quadros, false)!, new MeshBasicMaterial({ map: new CanvasTexture(cv), side: DoubleSide })))
    g.add(new Mesh(mergeGeometries(hastes, false)!, new MeshLambertMaterial({ vertexColors: true })))
  }
  return g
}

/** Uma pessoa do palco: a figura, os braços (0 o da garrafa, 1 o do troféu) e as pernas. */
interface Figura { g: Group; bracos: Group[]; pernas: Group[] }

function figura(terno: number, detalhe: number, pele: number): Figura {
  const g = montarPiloto(terno, detalhe, "parado", { pele, pernas: true })
  return { g, bracos: g.userData.braco as Group[], pernas: g.userData.pernas as Group[] }
}

/** Braços e pernas de volta ao de pé; `z` o quanto cada braço abre (rad, + para cima de cada lado). */
function posar(f: Figura, z0: number, z1: number, passo = 0) {
  const b0 = f.bracos[0], b1 = f.bracos[1]
  b0.rotation.set(-0.6 * Math.sin(passo) * (z0 < 0.3 ? 1 : 0), 0, -z0)
  b1.rotation.set(0.6 * Math.sin(passo) * (z1 < 0.3 ? 1 : 0), 0, z1)
  f.pernas[0].rotation.set(0.6 * Math.sin(passo), 0, 0)
  f.pernas[1].rotation.set(-0.6 * Math.sin(passo), 0, 0)
}

/** Braço erguido (rad): o do vencedor no pódio de antes. */
const ERGUIDO = Math.PI - 0.45, CAIDO = 0.1

/** Um som do roteiro para o jogo tocar (jogo-corrida.ts). */
export interface SomDoFim { tipo: "estouro" | "jato" | "plateia"; x: number; z: number; forca: number; dur: number }

interface Deixa { t: number; tipo: SomDoFim["tipo"]; quem: number; forca: number; dur: number }

export interface OpcoesFim {
  pista: Pista
  /** Gráficos leves: menos gente e menos gotas. */
  leve?: boolean
  /** Por onde começa (voltar de assistir: direto no pódio). */
  desde?: EtapaFim
  /** Recomeça sozinho depois do fim (a vitrine). */
  repete?: boolean
  /** Qualquer tecla ou toque pula (a corrida; na vitrine as setas trocam de cena). */
  pulavel?: boolean
}

let ATIVA: Cerimonia | null = null
const ativar = (c: Cerimonia | null) => { ATIVA = c }
/** A cerimônia na tela (uma de cada vez), para o jogo tirar os sons dela. */
export const cerimoniaAtiva = () => ATIVA

export class Cerimonia {
  /** O palco inteiro (no mundo: o grupo fica na origem). */
  readonly raiz = new Group()
  /** O pódio, os degraus, o papel picado e o champanhe (montados no corte para o pódio). */
  readonly podio = new Group()
  readonly layout: LayoutFim
  readonly champanhe: Champanhe
  /** A câmera do quadro (no mundo do Three) e a lente. */
  readonly de = new Vector3()
  readonly para = new Vector3()
  fov = 50
  /** O tempo do roteiro no último quadro. */
  t = 0
  private salto = 0
  private antes = -1
  private p: Pista
  private o: OpcoesFim
  private carros: Group[] = []
  private tetos: number[] = []
  private pilotos: Figura[] = []
  private turma: Figura[] = []
  /** Onde cada um da equipe fica no pódio (x, z do pódio). */
  private lugarTurma: (readonly [number, number])[] = []
  private fiscal: Figura
  private mesa: Mesh
  private trofeus: Mesh[] = []
  private garrafas: Group[] = []
  private confete: Points
  private placas: Group
  private n: number
  /** Pose de cada carro neste quadro (mundo do Three) e o rumo (rad). */
  private noCarro: Vector3[] = []
  private psi: number[] = []
  /** s e lado de cada carro neste quadro. */
  private sCarro: number[] = []
  private ladoCarro: number[] = []
  private inv = new Matrix4()
  private giroPodio = 0
  private deixas: Deixa[] = []
  /** Os sons deste quadro (o jogo tira com `tirarSons`). */
  readonly sons: SomDoFim[] = Array.from({ length: 8 }, () => ({ tipo: "plateia" as const, x: 0, z: 0, forca: 0, dur: 0 }))
  nSons = 0
  private bocas: (Vector3 | null)[] = [null, null, null]
  private bocasV = [new Vector3(), new Vector3(), new Vector3()]
  private dirs = [new Vector3(0, 1, 0), new Vector3(0, 1, 0), new Vector3(0, 1, 0)]
  private ouvir: ((e: Event) => void) | null = null

  constructor(top: readonly NoPodio[], o: OpcoesFim) {
    this.p = o.pista; this.o = o
    const p = o.pista, L = (this.layout = layoutDoFim(p))
    this.n = Math.min(3, top.length)
    this.salto = FIM.etapas[o.desde ?? "chegada"]
    // os carros e os pilotos (o piloto com o traje do jogador, os rivais com o padrão)
    for (let k = 0; k < this.n; k++) {
      const q = top[k], cor = coresDe(q.visual), traje = coresDoPiloto(q.piloto ?? PILOTO_PADRAO, cor)
      const c = montarCarro(q.def, q.visual, "rival")
      this.tetos.push(tetoDo(c))
      this.raiz.add(c); this.carros.push(c)
      this.noCarro.push(new Vector3()); this.psi.push(0); this.sCarro.push(0); this.ladoCarro.push(0)
      const f = figura(traje.terno, traje.capacete, traje.pele)
      this.raiz.add(f.g); this.pilotos.push(f)
    }
    // a equipe do vencedor, nas cores do carro dele; e o fiscal de terno
    const eq = this.n ? coresDe(top[0].visual) : { corpo: 0xd11a2a, detalhe: 0xf4f4f4 }
    const PELES = [0xf1c7a5, 0xa8724d, 0xd9a47c, 0x7a4b2f]
    const nt = this.n ? (o.leve ? FIM.turma.nLeve : FIM.turma.n) : 0
    for (let j = 0; j < nt; j++) { const f = figura(eq.corpo, eq.detalhe, PELES[j % PELES.length]); this.raiz.add(f.g); this.turma.push(f) }
    this.fiscal = figura(0x22252b, 0x8a1c24, 0xe8b894)
    this.raiz.add(this.fiscal.g)
    this.lugarTurma = lugaresDaTurmaNoPodio(L, nt)
    // o pódio no lugar: olhando para trás na pista (para quem vem), como o de antes
    noTrilho(p, L.podio.s, L.podio.lado, _pt)
    this.giroPodio = Math.atan2(-Math.cos(_pt.h), Math.sin(_pt.h))
    this.podio.position.set(_pt.x, _pt.z, -_pt.y); this.podio.rotation.y = this.giroPodio
    this.podio.add(montarDegraus(top.slice(0, this.n)))
    this.confete = montarConfete(); this.podio.add(this.confete)
    // o champanhe pára nos degraus e no chão
    const n = this.n, chao = (x: number, z: number) => {
      if (Math.abs(z) <= PODIO.fundo / 2) for (let k = 0; k < n; k++) { const d = PODIO.degraus[k]; if (Math.abs(x - d.x) <= PODIO.largura / 2) return d.alto }
      return 0
    }
    this.champanhe = new Champanhe(chao, o.leve)
    this.podio.add(this.champanhe.obj)
    this.raiz.add(this.podio)
    this.podio.updateMatrixWorld(true)
    this.inv.copy(this.podio.matrixWorld).invert()
    // a mesa dos troféus ao lado do fiscal, os troféus (ouro, prata, bronze) e as garrafas na mão
    this.mesa = new Mesh(new BoxGeometry(0.9, 0.9, 0.7).translate(0, 0.45, 0), new MeshLambertMaterial({ color: 0x1c1d22 }))
    this.mesa.position.set(4.6, 0, -0.5); this.podio.add(this.mesa)
    const geoT = trofeu(), geoG = garrafa(), vidro = new MeshPhongMaterial({ color: 0x1f4d2b, shininess: 120, specular: 0x88aa99 })
    for (let k = 0; k < this.n; k++) {
      const t = new Mesh(geoT, new MeshPhongMaterial({ color: PODIO.medalhas[k], shininess: 110, specular: 0xfff1b0 }))
      t.matrixAutoUpdate = false; t.scale.setScalar(k ? 0.85 : 1)
      this.raiz.add(t); this.trofeus.push(t)
      const b = new Group(); b.add(new Mesh(geoG, vidro)); b.position.set(0, -0.6, 0.04)
      this.pilotos[k].bracos[0].add(b); this.garrafas.push(b)
    }
    this.placas = montarPlacas(p, L, this.n)
    this.raiz.add(this.placas)
    // os sons, na hora deles: a torcida quando o vencedor ergue o troféu e quando sobe no carro;
    // cada rolha e cada jato (os dos outros mais baixos)
    if (this.n) {
      this.deixas.push({ t: FIM.sai[0] + FIM.sobe.em + FIM.sobe.dura, tipo: "plateia", quem: 0, forca: 1, dur: 0 })
      this.deixas.push({ t: FIM.trofeus[0] + FIM.voa, tipo: "plateia", quem: 0, forca: 1, dur: 0 })
    }
    for (let k = 0; k < this.n; k++) {
      const pop = FIM.chacoalha[k][1], f = k ? 0.6 : 1
      this.deixas.push({ t: pop, tipo: "estouro", quem: k, forca: f, dur: 0 })
      this.deixas.push({ t: pop + 0.02, tipo: "jato", quem: k, forca: f, dur: FIM.jato.dura })
    }
    this.raiz.userData.cerimonia = this
    if (o.pulavel && typeof window !== "undefined") {
      const ouvir = (e: Event) => {
        if (e instanceof KeyboardEvent && (e.repeat || e.key === "Shift" || e.key === "Control" || e.key === "Alt" || e.key === "Meta")) return
        if (this.t - this.inicio > 0.6) this.pular()
      }
      this.ouvir = ouvir
      window.addEventListener("keydown", ouvir)
      window.addEventListener("pointerdown", ouvir)
    }
    ativar(this)
    this.quadro(0)
  }

  private get inicio() { return FIM.etapas[this.o.desde ?? "chegada"] }

  /** A etapa deste quadro. */
  get etapa(): EtapaFim { return etapaEm(this.t) }

  /** Pula: de antes do pódio para o pódio, do pódio para o fim. */
  pular() {
    const E = FIM.etapas, alvo = this.t < E.podio ? E.podio : this.t < E.fim ? E.fim : -1
    if (alvo >= 0) this.salto += alvo - this.t
  }

  /** O quadro no tempo `tr` (s desde que a cerimônia apareceu). */
  quadro(tr: number) {
    const E = FIM.etapas
    let t = tr + this.salto
    if (this.o.repete && t > E.fim + FIM.repete) { this.salto -= t - this.inicio; t = this.inicio }
    if (t < this.antes) this.champanhe.zerar()
    const dt = this.antes < 0 ? 0 : t - this.antes
    this.t = t
    this.posarCarros(t)
    const noPodio = t >= E.podio
    this.podio.visible = noPodio
    this.fiscal.g.visible = noPodio
    if (noPodio) this.quadroDoPodio(t, dt)
    else this.quadroDaFesta(t)
    this.camera(t)
    this.tocar(t, dt)
    this.antes = t
  }

  /** Os carros pela pista (rodas girando) até as vagas; depois ficam lá. */
  private posarCarros(t: number) {
    const p = this.p, L = this.layout
    for (let k = 0; k < this.n; k++) {
      const c = this.carros[k], q = posDoCarro(L, k, t, _np)
      // parado na vaga e já posto lá: nada muda (as rodas nem sobem para a placa)
      if (q.v === 0 && this.sCarro[k] === q.s && this.ladoCarro[k] === q.lado) { mostrarPiloto(c, t < FIM.sai[k]); continue }
      // o rumo: o da pista mais o do desvio (o que muda de lado por metro, andando e com o tempo)
      const dl = (ladoNaPista(L, k, q.s + 0.5, t) - q.lado) / 0.5 + (q.v > 0.5 ? (ladoNaPista(L, k, q.s, t + 0.05) - q.lado) / 0.05 / q.v : 0)
      noTrilho(p, q.s, q.lado, _pt)
      const psi = _pt.h + Math.atan(Math.max(-0.5, Math.min(0.5, dl)))
      c.position.set(_pt.x, _pt.z, -_pt.y); c.rotation.y = psi
      this.noCarro[k].copy(c.position); this.psi[k] = psi; this.sCarro[k] = q.s; this.ladoCarro[k] = q.lado
      posarRodas(c, 0, (q.s - FIM.partida[k]) / ((c.userData.raioRoda as number | undefined) ?? 0.32))
      mostrarPiloto(c, t < FIM.sai[k])
    }
  }

  /** Um ponto ao lado do carro k: `a` m para a frente, `b` m para a esquerda, `y` m para cima. */
  private doCarro(k: number, a: number, b: number, y: number, out: Vector3): Vector3 {
    const psi = this.psi[k], c = this.noCarro[k]
    // a frente (+x do carro) é (cos, -sen) no chão do Three; a esquerda, (-sen, -cos)
    return out.set(c.x + a * Math.cos(psi) - b * Math.sin(psi), c.y + y, c.z - a * Math.sin(psi) - b * Math.cos(psi))
  }

  /** Antes do pódio: pilotos saindo, o vencedor no teto, a equipe correndo até ele. */
  private quadroDaFesta(t: number) {
    const F = FIM
    for (let k = 0; k < this.n; k++) this.trofeus[k].visible = false
    // a câmera da festa: os pilotos olham para ela depois de sair
    this.alvoDaFesta(_d)
    for (let k = 0; k < this.n; k++) {
      const f = this.pilotos[k], u = t - F.sai[k]
      this.garrafas[k].visible = false
      f.g.visible = u >= 0
      if (u < 0) continue
      const e = suave(u / F.saindo)
      this.doCarro(k, -0.15 - 0.15 * e, 0.35 + 1.2 * e, -0.55 * (1 - e) + 0.18 * Math.sin(Math.PI * e), f.g.position)
      // sai virado para a porta (a esquerda do carro); de fora, vira para a câmera
      const psi = this.psi[k], porta = giroPara(-Math.sin(psi), -Math.cos(psi)), olha = giroPara(_d.x - f.g.position.x, _d.z - f.g.position.z)
      let giro = porta + angulo(olha - porta) * suave((u - F.saindo) / 0.4)
      let z0 = CAIDO, z1 = CAIDO
      if (k === 0) {
        // o vencedor sobe no teto e ergue os braços, socando o ar
        const s = suave((u - F.sobe.em) / F.sobe.dura)
        if (s > 0) {
          this.doCarro(0, -0.3 + 0.2 * s, 1.55 * (1 - s), this.tetos[0] * s + 0.5 * Math.sin(Math.PI * s), f.g.position)
          giro = olha
        }
        const r = suave((u - F.sobe.em - F.sobe.dura) / 0.3)
        z0 = z1 = CAIDO + (ERGUIDO - CAIDO) * r + 0.22 * r * Math.sin(t * 8)
      } else {
        const r = suave((u - 1.2) / 0.4)
        z0 = CAIDO + (ERGUIDO - 0.3 - CAIDO) * r + 0.15 * r * Math.sin(t * 6 + k)
        z1 = CAIDO + (ERGUIDO - CAIDO) * r + 0.15 * r * Math.sin(t * 6 + k + 1)
      }
      f.g.rotation.set(0, giro, 0)
      posar(f, z0, z1)
    }
    // a equipe: sai da garagem, corre até o lado do carro do vencedor e pula em volta
    const T = F.turma, L = this.layout
    for (let j = 0; j < this.turma.length; j++) {
      const f = this.turma[j], t0 = T.sai + 0.15 * j
      f.g.visible = t >= t0 && this.n > 0
      if (!f.g.visible) continue
      noMundo(this.p, L.turma.s + 0.8 * j, L.turma.lado + (j - (this.turma.length - 1) / 2), 0, _a)
      // em volta do lado em que ele desceu (na rua, entre os carros não cabe: na frente dele)
      const ang = -0.9 + (1.8 * j) / Math.max(1, this.turma.length - 1)
      if (L.comPit) this.doCarro(0, 2.4 * Math.sin(ang), 2.2 * Math.cos(ang) + 0.8, 0, _b)
      else this.doCarro(0, 3.7 + 0.5 * Math.cos(ang), 1.8 * Math.sin(ang), 0, _b)
      _b.y = _a.y = this.noCarro[0].y
      const dx = _b.x - _a.x, dz = _b.z - _a.z, dist = Math.hypot(dx, dz), andou = Math.min(dist, T.vel * (t - t0))
      f.g.position.set(_a.x + (dx / Math.max(1e-6, dist)) * andou, _a.y, _a.z + (dz / Math.max(1e-6, dist)) * andou)
      if (andou < dist) {
        const passo = andou / T.passada
        f.g.position.y += 0.05 * Math.abs(Math.sin(passo))
        f.g.rotation.set(0, giroPara(dx, dz), 0)
        posar(f, CAIDO, CAIDO, passo)
      } else {
        // chegou: de frente para o vencedor, pulando de braços para cima
        const c = this.noCarro[0], pulo = Math.max(0, Math.sin(t * 2 * Math.PI * 1.6 + j * 1.3))
        f.g.position.y += 0.3 * pulo
        f.g.rotation.set(0, giroPara(c.x - f.g.position.x, c.z - f.g.position.z), 0)
        posar(f, ERGUIDO - 0.2 * pulo, ERGUIDO - 0.2 * pulo)
      }
    }
  }

  /** Para onde os pilotos olham na festa (a câmera aberta da etapa). */
  private alvoDaFesta(out: Vector3): Vector3 {
    // na pit lane, do lado da pista, de frente para o meio da fila; na rua, à frente dos três
    const L = this.layout, v = L.vagas[Math.min(1, Math.max(0, this.n - 1))]
    return L.comPit ? noMundo(this.p, v.s, Math.max(-L.livre, Math.min(L.livre, v.lado - (this.p.pit?.lado ?? -1) * 14)), 1.6, out) : noMundo(this.p, v.s + 14, 0, 1.6, out)
  }

  /** Um ponto do pódio (x para a direita de quem olha para ele, z para a frente, y para cima) no mundo. */
  private doPodio(x: number, y: number, z: number, out: Vector3): Vector3 {
    return out.set(x, y, z).applyMatrix4(this.podio.matrixWorld)
  }

  /** O pódio: troféus, garrafas, champanhe, a equipe embaixo e o fiscal. */
  private quadroDoPodio(t: number, dt: number) {
    const F = FIM, giro = this.giroPodio
    animarConfete(this.confete, t - F.etapas.podio)
    // os pilotos nos degraus
    for (let k = 0; k < this.n; k++) {
      const f = this.pilotos[k], d = PODIO.degraus[k]
      f.g.visible = true
      this.doPodio(d.x, d.alto, 0.1, f.g.position)
      f.g.rotation.set(0, giro, 0)
      // o braço do troféu: sobe enquanto ele voa até a mão, fica lá em cima e desce na hora de baixar
      const tt = F.trofeus[k], sobe = suave((t - tt) / F.voa) * (1 - suave((t - F.baixa) / 0.4))
      const z1 = CAIDO + (ERGUIDO - CAIDO) * sobe + 0.12 * sobe * Math.sin(t * 5 + k)
      // o outro braço: o vencedor comemora com ele antes da garrafa; os outros acenam de leve
      const z0 = k === 0 ? CAIDO + (ERGUIDO - CAIDO) * suave((t - F.etapas.podio - 0.3) / 0.5) * (1 - suave((t - F.baixa) / 0.4)) : CAIDO + 0.25 * suave((t - F.etapas.podio) / 0.6) * (1 - suave((t - F.baixa) / 0.4)) * (1 + Math.sin(t * 3 + k))
      posar(f, z0, z1)
      this.garrafas[k].visible = t >= F.garrafa
      if (t >= F.chacoalha[k][0]) this.mirar(k, t)
    }
    this.raiz.updateMatrixWorld(true)
    // os troféus: na mesa, voando até a mão, na mão (presos ao braço) e no degrau
    for (let k = 0; k < this.n; k++) this.posarTrofeu(k, t)
    // as bocas das garrafas no pódio: rolha e jato
    for (let k = 0; k < 3; k++) this.bocas[k] = null
    for (let k = 0; k < this.n; k++) {
      if (!this.garrafas[k].visible) continue
      const b = this.garrafas[k].matrixWorld, boca = this.bocasV[k], dir = this.dirs[k]
      boca.set(0, -BOCA, 0).applyMatrix4(b).applyMatrix4(this.inv)
      _a.set(0, 0, 0).applyMatrix4(b).applyMatrix4(this.inv)
      dir.subVectors(boca, _a).normalize()
      this.bocas[k] = boca
      const pop = F.chacoalha[k][1]
      if (this.antes < pop && t >= pop && dt < 0.25) this.champanhe.estourar(k, boca, dir, pop)
      const u = t - pop
      if (u >= 0 && u < F.jato.dura) this.champanhe.jato(k, boca, dir, Math.exp(-u / F.jato.acaba), t, dt)
    }
    this.champanhe.relogio(t)
    this.champanhe.posarRolhas(t, this.bocas, this.dirs)
    // a equipe dos lados do pódio (nunca entre a câmera e os degraus), virada para os três: metade
    // pula de braços para cima, metade bate palma por cima da cabeça
    for (let j = 0; j < this.turma.length; j++) {
      const f = this.turma[j], [x, z] = this.lugarTurma[j]
      f.g.visible = true
      if (j % 2 === 0) {
        const pulo = Math.max(0, Math.sin(t * 2 * Math.PI * 1.4 + j * 1.7))
        this.doPodio(x, 0.3 * pulo, z, f.g.position)
        posar(f, ERGUIDO - 0.25 * pulo, ERGUIDO - 0.25 * pulo)
      } else {
        const palma = 0.3 * Math.abs(Math.sin(t * Math.PI * 3.2 + j))
        this.doPodio(x, 0, z, f.g.position)
        posar(f, 2.45 - palma, 2.45 - palma)
      }
      f.g.rotation.set(0, giro + giroPara(-x, -z), 0)
    }
    // o fiscal ao lado da mesa, virado para o pódio; estica o braço a cada entrega
    const fi = this.fiscal
    this.doPodio(4.6, 0, 0.5, fi.g.position)
    fi.g.rotation.set(0, giro - Math.PI / 2, 0)
    let entrega = 0
    for (let k = 0; k < this.n; k++) entrega = Math.max(entrega, Math.sin(Math.PI * Math.min(1, Math.max(0, (t - F.trofeus[k] + 0.2) / (F.voa + 0.4)))))
    posar(fi, CAIDO, CAIDO)
    fi.bracos[1].rotation.x = -1.3 * entrega
  }

  /** O braço da garrafa: chacoalhando, depois mirando o jato (varrendo os outros); o corpo acompanha. */
  private mirar(k: number, t: number) {
    const F = FIM, ini = F.chacoalha[k][0], pop = F.chacoalha[k][1], f = this.pilotos[k]
    let th: number, e: number
    if (t < pop) {
      // a garrafa para cima e para a frente, sacudindo forte
      th = k === 0 ? 0 : k === 1 ? 0.4 : -0.4
      e = 0.95 + 0.35 * Math.sin((t - ini) * F.treme * 2 * Math.PI) * suave((t - ini) / 0.3)
    } else {
      const u = t - pop, th0 = k === 0 ? 0 : k === 1 ? 0.4 : -0.4, w = suave(u / 0.25)
      if (k === 0) th = 1.35 * Math.sin((2 * Math.PI * u) / 3)
      else th = (k === 1 ? 1 : -1) * (0.9 + 0.45 * Math.sin((2 * Math.PI * u) / 2.6))
      e = 0.38 + 0.1 * Math.sin(u * 4) + 0.8 * suave((u - F.jato.dura) / 0.8) // acabou o jato: a garrafa para o alto
      // do chacoalhar para a mira em 0,25 s (sem pulo no estouro)
      th = th0 + (th - th0) * w; e = 0.95 + (e - 0.95) * w
    }
    const corpo = (k === 0 ? 0.55 : 0.4) * th * suave((t - pop + 0.4) / 0.4)
    f.g.rotation.y = this.giroPodio + corpo
    // a direção no pódio, para o corpo da figura (que já girou `corpo`): o braço aponta o "baixo" para ela
    const ce = Math.cos(e), a = th - corpo
    _c.set(Math.sin(a) * ce, Math.sin(e), Math.cos(a) * ce)
    // o braço sai do de pé (a pose que `posar` deixou) e sobe até a mira em 0,35 s
    _q2.setFromUnitVectors(BAIXO, _c)
    f.bracos[0].quaternion.slerp(_q2, suave((t - ini) / 0.35))
  }

  /** O troféu k em cima da mesa do fiscal. */
  private naMesa(k: number, out: Vector3) { return this.doPodio(4.35 + 0.25 * k, 0.9, -0.5, out) }

  private posarTrofeu(k: number, t: number) {
    const F = FIM, tr = this.trofeus[k], tt = F.trofeus[k], d = PODIO.degraus[k], e = k ? 0.85 : 1
    tr.visible = true
    _q.setFromAxisAngle(_d.set(0, 1, 0), this.giroPodio)
    if (t < tt) { this.naMesa(k, _a); tr.matrix.compose(_a, _q, _c.set(e, e, e)) } else if (t >= F.baixa + 0.4) {
      this.doPodio(d.x + 0.6, d.alto, 0.45, _a); tr.matrix.compose(_a, _q, _c.set(e, e, e))
    } else {
      // na mão: a pose da mão erguida (o troféu vai de ponta-cabeça no braço, que aponta para cima)
      _m.makeRotationZ(Math.PI).setPosition(0, -0.66, 0.02)
      tr.matrix.multiplyMatrices(this.pilotos[k].bracos[1].matrixWorld, _m)
      const u = (t - tt) / F.voa
      if (u < 1) {
        // voando da mesa até a mão, em arco
        _b.setFromMatrixPosition(tr.matrix)
        this.naMesa(k, _a)
        const s = suave(u)
        _a.lerp(_b, s); _a.y += 0.6 * Math.sin(Math.PI * s)
        tr.matrix.compose(_a, _q, _c.set(e, e, e))
      } else tr.matrix.scale(_um.set(e, e, e))
    }
    tr.matrixWorldNeedsUpdate = true
  }

  /** A câmera de cada etapa, com os cortes. */
  private camera(t: number) {
    const E = FIM.etapas, p = this.p, L = this.layout, sc = p.pit?.lado ?? -1, n = this.n
    const de = this.de, para = this.para
    if (!n) { this.doPodio(0, 5.2, 15, de); this.doPodio(0, 2, 0, para); this.fov = 50; return }
    const c1 = this.noCarro[0]
    if (t < 3.4) {
      // a TV na beira da reta, do outro lado da pit lane, fechando no vencedor que vem
      noMundo(p, -15, -sc * Math.min(L.livre, p.meia + 2.5), 2.6, de)
      para.copy(c1); para.y += 0.8
      this.fov = lente(de.distanceTo(para), 7)
    } else if (t < 6.6) {
      // o helicóptero atrás e um pouco de lado, alto (na rua estreita, sem passar dos prédios)
      const s1 = this.sCarro[0], l1 = this.ladoCarro[0]
      noMundo(p, s1 - 16, Math.max(-L.livre + 0.5, Math.min(L.livre - 0.5, l1 - sc * 5)), 8, de)
      noMundo(p, s1 + 6, l1, 0.6, para)
      this.fov = 42
    } else if (t < E.parque + 3.1) {
      // na faixa da vaga, à frente: os carros chegam e param um atrás do outro (de lado a lado na rua)
      const v = L.vagas[0]
      noMundo(p, v.s + 13, L.comPit ? v.lado : 0, 1.7, de)
      let k = 0
      while (k < n - 1 && t > FIM.para[k] - 0.5) k++
      const w = k > 0 ? suave((t - FIM.para[k - 1] + 0.5) / 1.2) : 1
      para.copy(this.noCarro[Math.max(0, k - 1)]).lerp(this.noCarro[k], w); para.y += 0.7
      this.fov = lente(de.distanceTo(para), 8)
    } else if (t < E.festa) {
      // a grua sobre o parque fechado, descendo
      const u = (t - E.parque - 3.1) / (E.festa - E.parque - 3.1), v = L.vagas[Math.min(1, n - 1)]
      noMundo(p, v.s - 6, Math.max(-L.livre, Math.min(L.livre, v.lado - sc * 9)), 12 - 5 * suave(u), de)
      noMundo(p, v.s, v.lado, 0.5, para)
      this.fov = 50
    } else if (t < E.festa + 3.6) {
      // o vencedor saindo do carro e subindo nele
      if (L.comPit) this.doCarro(0, 1.5, 5.5, 1.8, de)
      else this.doCarro(0, 7, 1.6, 1.9, de)
      this.doCarro(0, 0, 0.6, 1.3, para)
      this.fov = 48
    } else if (t < E.podio) {
      this.alvoDaFesta(de); de.y += 2.6
      noMundo(p, L.vagas[Math.min(1, n - 1)].s, L.vagas[Math.min(1, n - 1)].lado, 1, para)
      this.fov = 55
    } else if (t < E.podio + 5) {
      // o pódio de frente, chegando perto
      const u = t - E.podio, d = 22 - 7 * suave(u / 5), a = 0.25 * Math.sin(0.2 * u)
      this.cameraNoPodio(Math.sin(a) * d, 5, Math.cos(a) * d, 0, 2.1, 0)
      this.fov = 50
    } else if (t < FIM.chacoalha[0][1]) {
      this.cameraNoPodio(1.4, 2.7, 6, 0, 2.6, 0)
      this.fov = 34
    } else if (t < FIM.chacoalha[0][1] + 4) {
      // o jato de três quartos, do lado que cabe: mira no meio dos arcos (eles vão para a frente e
      // para os lados, ~4 m), não nos pés dos pilotos, e recua o bastante para caber o arco inteiro
      this.cameraNoPodio(-7.2, 3.9, 9.4, -0.3, 2.3, 1.5)
      this.fov = 54
    } else if (t < E.fim) {
      this.cameraNoPodio(0, 6.2, 17, 0, 2, 0)
      this.fov = 55
    } else {
      // o fim: balança devagar na frente do pódio (a câmera de antes)
      const C = PODIO.cam, a = C.balanco * Math.sin((t - E.fim) * C.vel)
      this.cameraNoPodio(Math.sin(a) * C.dist, C.alto, Math.cos(a) * C.dist, 0, C.mira, 0)
      this.fov = 50
    }
  }

  /**
   * A câmera em (x, y, z) do pódio, olhando para (mx, my, mz). Para o lado ela não passa do muro: o
   * +x do pódio é a direita de quem vem pela pista (−lado); do lado que não cabe ela troca de lado.
   */
  private cameraNoPodio(x: number, y: number, z: number, mx: number, my: number, mz: number) {
    const L = this.layout, lado = L.podio.lado
    // lado da câmera na pista = lado do pódio − x
    if (Math.abs(lado - x) > L.livre) x = Math.abs(lado + x) <= L.livre ? -x : lado - Math.sign(lado - x) * L.livre
    this.doPodio(x, y, z, this.de)
    this.doPodio(mx, my, mz, this.para)
  }

  /** Os sons das deixas que passaram neste quadro (num salto do roteiro não toca nada). */
  private tocar(t: number, dt: number) {
    if (dt <= 0 || dt > 0.25) return
    for (let i = 0; i < this.deixas.length; i++) {
      const d = this.deixas[i]
      if (!(this.antes < d.t && t >= d.t) || this.nSons >= this.sons.length) continue
      const s = this.sons[this.nSons++]
      s.tipo = d.tipo; s.forca = d.forca; s.dur = d.dur
      const k = Math.min(d.quem, this.n - 1)
      if (d.tipo === "plateia" || k < 0) { s.x = this.de.x; s.z = this.de.z } else {
        this.doPodio(PODIO.degraus[k].x, 2.6, 0, _a); s.x = _a.x; s.z = _a.z
      }
    }
  }

  /** Os sons do quadro, uma vez (depois a lista fica vazia). */
  tirarSons(f: (s: SomDoFim) => void) {
    for (let i = 0; i < this.nSons; i++) f(this.sons[i])
    this.nSons = 0
  }

  destruir() {
    if (this.ouvir) { window.removeEventListener("keydown", this.ouvir); window.removeEventListener("pointerdown", this.ouvir); this.ouvir = null }
    if (ATIVA === this) ativar(null)
  }
}

/** A cerimônia montada (o grupo vai para a cena; `userData.cerimonia` é ela). */
export function montarCerimonia(top: readonly NoPodio[], o: OpcoesFim): Group {
  return new Cerimonia(top, o).raiz
}
