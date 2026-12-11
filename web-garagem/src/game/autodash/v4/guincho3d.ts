// AutoDash V4 — o caminhão do guincho (lote 3, dono 09/12: "sai de guincho, tem que ficar uns
// 15 s esperando um guincho vir por fora e pegar ele"). Só desenho: quem decide que o carro
// quebrou e quando sai da prova é o jogo (dano.ts, jogo.ts `GUINCHO`).
//
// O caminhão vem pela faixa de serviço, por fora do muro do lado em que o carro parou, e para
// ao lado dele sem entrar na pista. O braço do guindaste gira até o carro, levanta o carro por
// cima do muro e o põe na prancha; aí o caminhão vai embora por fora. Nada atravessa o muro
// (o dono, 09/12: o caminhão que entrava na pista atravessava as coisas). Tudo pelo tempo
// desde que o carro quebrou, então o mesmo roteiro serve ao jogador e aos rivais.
import { BoxGeometry, type BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, Quaternion, Vector3 } from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { ASFALTO, type Carro, type CarroDef, HZ, novoCarro, passoCarro } from "./carro"
import { CARROS } from "./carros"
import { K_CURVA, type Trajeto, curvatura } from "./linha"
import { type Piloto, comandar } from "./piloto"
import { PASSO, type Pista, type Projecao, pontoLateral, projetar } from "./pista"

export const GUINCHO_3D = {
  /** s: chega e para ao lado do carro; o braço alcança; o carro sobe; passa por cima do muro;
   * desce na prancha (o jogo tira o carro aos 15 s); o caminhão some. */
  para: 8, alcanca: 9.5, sobe: 11, passa: 13.5, levanta: 15, some: 27,
  /** m antes do carro em que ele aparece, e m além do muro por onde anda. */
  vemDe: 90, fora: 4.5,
  /** Altura (m) em que o carro passa por cima do muro, e a da prancha. */
  alto: 3.0, prancha: 1.05,
  /** m atrás do centro do caminhão onde fica a prancha (o carro); onde fica a coluna do braço
   * (m à frente do centro) e a altura dela. */
  carroAtras: 1.4, bracoFrente: 1.2, bracoAlto: 5.0,
}

/** O caminhão: cabine laranja com o giroflex, prancha, a coluna do guindaste e seis rodas. O
 * braço é peça à parte (montarBraco), porque aponta para o carro, fora do caminhão. A carroceria
 * fica num grupo próprio (`corpo`, inclina na mola) e as rodas numa InstancedMesh só (giram e
 * as da frente esterçam: posarGuincho), então o caminhão continua em poucas chamadas de desenho. */
export function montarGuincho(): Group {
  const G = GUINCHO_3D, g = new Group(), corpo = new Group()
  const peca = (geo: BufferGeometry, x: number, y: number, z: number) => geo.translate(x, y, z)
  // frente do caminhão é +x, como os carros
  const cabine = mergeGeometries([peca(new BoxGeometry(2.0, 1.9, 2.3), 2.6, 1.55, 0), peca(new BoxGeometry(0.6, 0.6, 2.2), 3.8, 0.95, 0)])!
  const prancha = mergeGeometries([
    peca(new BoxGeometry(5.4, 0.18, 2.4), -1.0, G.prancha - 0.1, 0), peca(new BoxGeometry(6.6, 0.4, 1.2), 0, 0.75, 0),
    peca(new CylinderGeometry(0.2, 0.28, G.bracoAlto - G.prancha, 8), G.bracoFrente, (G.bracoAlto + G.prancha) / 2, 0),
  ])!
  const vidro = peca(new BoxGeometry(0.05, 0.75, 1.9), 3.61, 1.95, 0)
  const giroflex = peca(new BoxGeometry(0.35, 0.2, 1.4), 2.6, 2.6, 0)
  corpo.add(new Mesh(cabine, new MeshLambertMaterial({ color: 0xf97316 })))
  corpo.add(new Mesh(prancha, new MeshLambertMaterial({ color: 0x3f444c })))
  corpo.add(new Mesh(vidro, new MeshLambertMaterial({ color: 0x1e293b })))
  const luz = new Mesh(giroflex, new MeshLambertMaterial({ color: 0xfbbf24, emissive: 0xf59e0b }))
  corpo.add(luz)
  const rodas = new InstancedMesh(geometriaDaRoda(), new MeshLambertMaterial({ vertexColors: true }), RODAS.length)
  rodas.frustumCulled = false // as instâncias andam em volta da origem do caminhão
  g.add(corpo, rodas)
  g.userData.giroflex = luz
  g.userData.corpo = corpo
  g.userData.rodas = rodas
  posarGuincho(g, 0, 0, 0, 0)
  return g
}

/** Onde ficam as rodas (x, lado) e se esterçam (as da frente). */
const RODAS = [2.7, -1.2, -2.5].flatMap((x) => [-1, 1].map((l) => ({ x, z: l * 1.05, frente: x > 0 })))
export const RAIO_RODA_GUINCHO = 0.5

/** Pneu preto com o aro cinza e uma cruz escura no aro: girando, a cruz mostra o giro. */
function geometriaDaRoda(): BufferGeometry {
  const cor = (geo: BufferGeometry, hex: number) => {
    const c = new Color(hex), n = geo.getAttribute("position").count, a = new Float32Array(n * 3)
    for (let k = 0; k < n; k++) a.set([c.r, c.g, c.b], k * 3)
    geo.setAttribute("color", new Float32BufferAttribute(a, 3))
    return geo
  }
  const R = RAIO_RODA_GUINCHO
  return mergeGeometries([
    cor(new CylinderGeometry(R, R, 0.35, 14).rotateX(Math.PI / 2), 0x111111),
    cor(new CylinderGeometry(R * 0.6, R * 0.6, 0.37, 10).rotateX(Math.PI / 2), 0x9ca3af),
    cor(new BoxGeometry(R * 1.1, 0.09, 0.39), 0x1f2937),
    cor(new BoxGeometry(0.09, R * 1.1, 0.39), 0x1f2937),
  ])!
}

const _m = new Matrix4(), _q = new Quaternion(), _qg = new Quaternion(), _v = new Vector3(), _um = new Vector3(1, 1, 1)
const EIXO_Y = new Vector3(0, 1, 0), EIXO_Z = new Vector3(0, 0, 1)

/**
 * Rodas e carroceria do caminhão neste quadro: `giro` (rad) é quanto as rodas já rodaram,
 * `delta` o esterço das da frente, `rol`/`arf` a rolagem e a arfagem da carroceria (rad; a
 * frente é +x, então rolar é girar em x e arfar em z, como o chassi dos carros).
 */
export function posarGuincho(g: Group, giro: number, delta: number, rol: number, arf: number) {
  const corpo = g.userData.corpo as Group, rodas = g.userData.rodas as InstancedMesh
  corpo.rotation.set(rol, 0, arf)
  _qg.setFromAxisAngle(EIXO_Z, giro)
  for (let k = 0; k < RODAS.length; k++) {
    const r = RODAS[k]
    _q.setFromAxisAngle(EIXO_Y, r.frente ? delta : 0).multiply(_qg)
    rodas.setMatrixAt(k, _m.compose(_v.set(r.x, RAIO_RODA_GUINCHO, r.z), _q, _um))
  }
  rodas.instanceMatrix.needsUpdate = true
}

/** O braço (comprimento 1 em +x, esticado pelo desenho) e o cabo (altura 1, pendurado em -y). */
export function montarBraco(): { braco: Mesh; cabo: Mesh } {
  const braco = new Mesh(new BoxGeometry(1, 0.26, 0.26).translate(0.5, 0, 0), new MeshLambertMaterial({ color: 0xfbbf24 }))
  const cabo = new Mesh(new BoxGeometry(0.05, 1, 0.05).translate(0, -0.5, 0), new MeshLambertMaterial({ color: 0x222222 }))
  return { braco, cabo }
}

/** Onde o carro quebrou (o roteiro do caminhão parte dele). */
export interface Quebra { x: number; y: number; psi: number; i: number; s: number; lado: number }

export interface PoseGuincho {
  x: number; y: number; psi: number; i: number
  /** Onde está o carro pendurado ou na prancha, `alt` m acima do chão do caminhão (null: ainda
   * parado onde quebrou). */
  carro: { x: number; y: number; alt: number; psi: number } | null
  /** O braço está esticado até o carro. */
  braco: boolean
  /** O carro já está na prancha (o jogo o tira da prova). */
  levou: boolean
  /** O caminhão já foi embora. */
  sumiu: boolean
}

const suave = (u: number) => { const v = Math.min(1, Math.max(0, u)); return v * v * (3 - 2 * v) }
const entre = (t: number, a: number, b: number) => suave((t - a) / (b - a))

/** O ângulo `a` levado até `b` pelo caminho curto, na fração `u`. */
function giro(a: number, b: number, u: number) {
  return a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * u
}

/**
 * A pose do caminhão `t` s depois de o carro quebrar em `q`. Ele anda só pela faixa de fora
 * do muro, do lado do carro; o carro é que passa por cima do muro, pendurado.
 */
export function poseDoGuincho(p: Pista, q: Quebra, t: number): PoseGuincho {
  const G = GUINCHO_3D, passo = p.comprimento / p.n
  const ladoFora = (Math.sign(q.lado) || 1) * (p.muro + G.fora)
  const parado = q.s + G.carroAtras // a prancha fica ao lado de onde o carro parou
  let s: number
  if (t < G.para) s = parado - G.vemDe * (1 - suave(t / G.para))
  else if (t < G.levanta + 1) s = parado
  else { const u = (t - G.levanta - 1) / (G.some - G.levanta - 1); s = parado + u * u * 160 } // arranca devagar
  const i = ((Math.round(s / passo) % p.n) + p.n) % p.n, pt = pontoLateral(p, i, ladoFora), rumo = p.rumo[i]
  // o carro: sobe onde está, passa por cima do muro até a prancha, e desce nela
  let carro: PoseGuincho["carro"] = null
  if (t >= G.alcanca) {
    const cp = Math.cos(rumo), sp = Math.sin(rumo)
    const naPrancha = { x: pt.x - cp * G.carroAtras, y: pt.y - sp * G.carroAtras }
    const vai = entre(t, G.sobe, G.passa)
    const alt = t < G.passa ? G.alto * entre(t, G.alcanca, G.sobe) : G.prancha + (G.alto - G.prancha) * (1 - entre(t, G.passa, G.levanta))
    carro = { x: q.x + (naPrancha.x - q.x) * vai, y: q.y + (naPrancha.y - q.y) * vai, alt, psi: giro(q.psi, rumo, vai) }
  }
  return { x: pt.x, y: pt.y, psi: rumo, i, carro, braco: t >= G.para + 0.3 && t < G.levanta + 0.6, levou: t >= G.levanta, sumiu: t >= G.some }
}

// ── indo embora: um carro da física com o piloto dos rivais ───────────────────

/**
 * O caminhão indo embora (dono, 10/12: "o guincho dirigindo pra longe tá horrível, tem que ter a
 * mesma física e o mesmo pensamento de um carro NPC, mas com pathfinding diferente"). Antes ele
 * deslizava pela faixa de fora num roteiro de tempo, virando de uma vez em cada amostra da
 * pista. Agora é um carro de verdade (passoCarro), pesado e devagar, guiado pelo piloto dos
 * rivais (comandar) numa linha só dele: a faixa de serviço por fora do muro.
 */
export const CAMINHAO = {
  /** m/s no máximo (~55 km/h), m/s² de lado nas curvas e de freada para o perfil. */
  maxima: 15, lado: 2.5, freada: 2.5,
  /** Só desenho: rad de rolagem e de arfagem por g (caminhão alto e mole: bem mais que os
   * 2,5°/g dos carros, senão a 0,25 g das curvas dele não aparece) e a mola que leva até lá. */
  rolagemPorG: 9 * Math.PI / 180, arfagemPorG: 6 * Math.PI / 180, mola: 6, amortece: 0.35,
  /** Quanto mais pesado que o carro de rua em que ele se baseia (arranca devagar). */
  peso: 2.6,
}

const RUA = CARROS.find((c) => c.id === "raijin")?.acertos[0].def ?? CARROS[0].acertos[0].def
/** A física do caminhão: o carro de rua, bem mais pesado (o motor é o mesmo: arranca devagar). */
export const DEF_CAMINHAO: CarroDef = { ...RUA, id: "guincho", nome: "GUINCHO", massa: RUA.massa * CAMINHAO.peso, inercia: RUA.inercia * CAMINHAO.peso * 1.6 }

/** A linha e o ritmo do caminhão, por pista e lado (feitos uma vez). */
const linhas = new WeakMap<Pista, Map<number, Piloto>>()

export function pilotoDoCaminhao(p: Pista, lado: number): Piloto {
  let m = linhas.get(p)
  if (!m) { m = new Map(); linhas.set(p, m) }
  const pronto = m.get(lado)
  if (pronto) return pronto
  const N = p.n, x = new Float64Array(N), y = new Float64Array(N), n = new Float64Array(N).fill(lado)
  for (let i = 0; i < N; i++) { const q = pontoLateral(p, i, lado); x[i] = q.x; y[i] = q.y }
  const t: Trajeto = { x, y, n }, C = CAMINHAO, v = new Float64Array(N)
  for (let i = 0; i < N; i++) v[i] = Math.min(C.maxima, Math.sqrt(C.lado / Math.max(1e-4, Math.max(Math.abs(curvatura(t, i, K_CURVA)), Math.abs(curvatura(t, i, 3))))))
  // a freada antes de cada curva (duas voltas para trás fecham a emenda da volta)
  for (let k = 2 * N - 1; k >= 0; k--) { const i = k % N, j = (i + 1) % N; v[i] = Math.min(v[i], Math.sqrt(v[j] * v[j] + 2 * C.freada * PASSO)) }
  const piloto: Piloto = { trajeto: t, alvo: (_w, k) => v[k] }
  m.set(lado, piloto)
  return piloto
}

/** O caminhão andando: parte parado de onde pegou o carro e segue a faixa de fora. */
export class CaminhaoIndo {
  readonly carro: Carro
  proj: Projecao
  private sobra = 0
  private readonly piloto: Piloto
  private readonly pista: Pista

  constructor(p: Pista, x: number, y: number, psi: number, i: number, lado: number) {
    this.pista = p
    this.carro = novoCarro(DEF_CAMINHAO, x, y, psi)
    this.proj = projetar(p, x, y, i)
    this.piloto = pilotoDoCaminhao(p, lado)
  }

  /** Anda `dt` s (no máximo 0,25 s de uma vez: aba que voltou do fundo). */
  andar(dt: number) {
    this.sobra += Math.min(0.25, Math.max(0, dt)) * HZ
    while (this.sobra >= 1) {
      this.sobra--
      passoCarro(this.carro, comandar(this, this.piloto), ASFALTO)
      this.proj = projetar(this.pista, this.carro.x, this.carro.y, this.proj.i)
    }
  }
}
