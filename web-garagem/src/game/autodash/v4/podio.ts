// AutoDash V4 — pódio e piloto (lote 4, pedido do dono).
//
// Depois da bandeirada da corrida com rivais, os três primeiros sobem no pódio: o 1º no
// degrau do meio, o 2º à esquerda, o 3º à direita, cada um com o macacão na cor do carro (o
// jogador escolhe a dele, traje.ts) e, sem o capacete, o boné na do detalhe (com pintura de
// equipe, nas cores da equipe). Os carros ficam
// estacionados na frente. Tudo em caixas e esferas: poucas chamadas, sem modelo baixado.
//
// Eixos do grupo: +z é a frente (para onde o pódio olha), +y para cima, x de lado.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CapsuleGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshPhongMaterial, PlaneGeometry,
  Points, PointsMaterial, SphereGeometry,
} from "three"
import type { CarroDef } from "./carro"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { pintarVertices } from "./feicao"
import { montarCarro } from "./modelo"
import { mostrarPiloto } from "./piloto3d"
import { CABELO, PILOTO_PADRAO, type VisualPiloto, coresDoPiloto } from "./traje"
import { type VisualCarro, coresDe } from "./visual"

export const PODIO = {
  /** Altura de cada degrau (m), do 1º ao 3º, e onde fica (x). */
  degraus: [{ alto: 1.2, x: 0 }, { alto: 0.85, x: -2.3 }, { alto: 0.6, x: 2.3 }] as const,
  largura: 2.2,
  fundo: 2,
  /** Faixa de cima de cada degrau: ouro, prata, bronze. */
  medalhas: [0xe8b81a, 0xc3c8cf, 0xb8733a] as const,
  /** Onde os carros ficam (x, z na frente) e para onde apontam (rad em y): o do 1º na frente, no meio; o 2º e o 3º dos lados, virados para a câmera. */
  carros: [{ x: 0, z: 5.5, giro: -Math.PI / 2 }, { x: -6.4, z: 2.2, giro: -Math.PI / 2 + 0.6 }, { x: 6.4, z: 2.2, giro: -Math.PI / 2 - 0.6 }] as const,
  /** Câmera: distância, altura, altura da mira (no pódio), quanto ela balança para os lados (rad) e a velocidade. */
  cam: { dist: 15, alto: 5.2, mira: 2, balanco: 0.45, vel: 0.18 },
  /**
   * Papel picado (dono, 15/12: animações de fim da corrida): quantos, de que altura (m) e a que
   * m/s caem. O papel que chega ao chão volta lá de cima: de 9 m ele reaparecia dentro do quadro
   * (a câmera a 15 m e 5,2 m de altura, com 62° de lente, vê até ~9–10 m sobre o pódio); de 12 m,
   * por cima dele. Mais papéis (260 → 350) para a chuva ficar igual na altura nova.
   */
  confete: { n: 350, alto: 12, cai: 1.1, largo: 11, fundo: 6 },
  /** Os braços erguidos: rad do balanço, a rapidez (rad/s) e em quantos s ele começa de parado. */
  bracos: { balanco: 0.18, vel: 5, comeca: 0.8 },
}

/** Papel picado caindo sobre o pódio: pontos coloridos que descem balançando e voltam lá de cima. */
function montarConfete(): Points {
  const C = PODIO.confete, base = new Float32Array(3 * C.n), cores = new Float32Array(3 * C.n)
  const paleta = [[1, 0.85, 0.2], [0.95, 0.95, 0.95], [0.85, 0.1, 0.16], [0.2, 0.55, 0.95], [0.2, 0.8, 0.4]]
  let semente = 7
  const sorte = () => ((semente = (semente * 16807) % 2147483647) / 2147483647)
  for (let k = 0; k < C.n; k++) {
    base[3 * k] = (sorte() - 0.5) * C.largo; base[3 * k + 1] = sorte() * C.alto; base[3 * k + 2] = (sorte() - 0.3) * C.fundo
    cores.set(paleta[k % paleta.length], 3 * k)
  }
  const geo = new BufferGeometry()
  geo.setAttribute("position", new BufferAttribute(base.slice(), 3))
  geo.setAttribute("color", new BufferAttribute(cores, 3))
  const p = new Points(geo, new PointsMaterial({ size: 0.13, vertexColors: true }))
  p.userData.base = base
  p.frustumCulled = false
  return p
}

export type PosePiloto = "vitoria" | "aceno" | "parado"

/** O que muda no piloto além das cores: sem `pele` ele está de capacete; `capaceteNaMao` (sem capacete na cabeça) o segura na mão direita. */
export interface OpcoesPiloto { pele?: number; capaceteNaMao?: boolean }

/**
 * Junta as malhas foscas (Lambert) que são filhas diretas de `g` numa só, com a cor de cada uma
 * pintada nos vértices: o piloto inteiro sai em poucas chamadas de desenho (três no pódio).
 */
function fundir(g: Group) {
  const foscas = g.children.filter((o): o is Mesh => o instanceof Mesh && o.material instanceof MeshLambertMaterial)
  if (foscas.length < 2) return
  const geos = foscas.map((m) => {
    m.updateMatrix()
    const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
    geo.applyMatrix4(m.matrix)
    for (const nome of Object.keys(geo.attributes)) if (nome !== "position" && nome !== "normal") geo.deleteAttribute(nome)
    pintarVertices(geo, (m.material as MeshLambertMaterial).color.getHex())
    return geo
  })
  const junta = mergeGeometries(geos, false)
  if (!junta) return
  for (const m of foscas) { g.remove(m); m.geometry.dispose(); (m.material as MeshLambertMaterial).dispose() }
  for (const geo of geos) geo.dispose()
  g.add(new Mesh(junta, new MeshLambertMaterial({ vertexColors: true })))
}

/** O capacete fechado: casco um pouco comprido, viseira fumê curva na frente (+z) e uma faixa no alto. */
function capacete(cor: number, faixa: number): Group {
  const g = new Group()
  const casco = new Mesh(new SphereGeometry(0.15, 18, 14), new MeshPhongMaterial({ color: cor, shininess: 90 }))
  casco.scale.set(0.94, 1, 1.06)
  const viseira = new Mesh(new SphereGeometry(0.153, 18, 6, Math.PI / 2 - 0.85, 1.7, Math.PI / 2 - 0.32, 0.4), new MeshPhongMaterial({ color: 0x15171b, shininess: 140, specular: 0x8090a0 }))
  viseira.scale.copy(casco.scale)
  const risca = new Mesh(new SphereGeometry(0.152, 4, 10, -0.12, 0.24, 0.05, Math.PI / 2), new MeshPhongMaterial({ color: faixa, shininess: 90 }))
  risca.rotation.y = Math.PI / 2 // a faixa vai da testa à nuca
  risca.scale.copy(casco.scale)
  const queixo = new Mesh(new BoxGeometry(0.17, 0.05, 0.08), casco.material)
  queixo.position.set(0, -0.11, 0.09)
  g.add(casco, viseira, risca, queixo)
  return g
}

/**
 * Um piloto em pé, uns 1,8 m, frente em +z: macacão na cor `terno` com gola, punhos, faixas dos
 * lados e patrocínios na cor `detalhe` (dono, 15/12: o de caixas "ficou muito ruim"), luvas e
 * botas pretas. De capacete (na cor `detalhe`), ou, com `pele`, de rosto à mostra e boné.
 */
export function montarPiloto(terno: number, detalhe: number, pose: PosePiloto = "parado", o: OpcoesPiloto = {}): Group {
  const g = new Group()
  const pano = new MeshLambertMaterial({ color: terno }), enfeite = new MeshLambertMaterial({ color: detalhe })
  const preto = new MeshLambertMaterial({ color: 0x141518 }), branco = new MeshLambertMaterial({ color: 0xf2f2f2 })
  const por = (geo: BufferGeometry, mat: MeshLambertMaterial | MeshPhongMaterial, x: number, y: number, z = 0, pai: Group = g) => {
    const m = new Mesh(geo, mat); m.position.set(x, y, z); pai.add(m); return m
  }
  // pernas: uma cápsula cada, com a faixa do lado de fora e a bota
  for (const s of [-1, 1]) {
    por(new CapsuleGeometry(0.083, 0.7, 4, 12), pano, s * 0.1, 0.5)
    por(new BoxGeometry(0.014, 0.62, 0.05), enfeite, s * 0.183, 0.52)
    const bota = por(new CapsuleGeometry(0.06, 0.12, 4, 10), preto, s * 0.1, 0.06, 0.04)
    bota.rotation.x = Math.PI / 2; bota.scale.set(1.1, 1, 0.8)
  }
  // quadril e tronco (mais largo nos ombros), cinto, zíper, faixas e os patrocínios do peito
  por(new CapsuleGeometry(0.1, 0.16, 4, 12), pano, 0, 0.94).rotation.z = Math.PI / 2
  const tronco = por(new CapsuleGeometry(0.17, 0.36, 6, 16), pano, 0, 1.19)
  tronco.scale.set(1.25, 1, 0.78)
  por(new CylinderGeometry(0.172, 0.172, 0.06, 20), preto, 0, 1.0).scale.set(1.25, 1, 0.8)
  por(new BoxGeometry(0.008, 0.42, 0.01), enfeite, 0, 1.24, 0.134)
  for (const s of [-1, 1]) por(new BoxGeometry(0.014, 0.4, 0.1), enfeite, s * 0.212, 1.22)
  por(new BoxGeometry(0.1, 0.05, 0.01), branco, 0.085, 1.36, 0.128)
  por(new BoxGeometry(0.09, 0.04, 0.01), enfeite, -0.085, 1.37, 0.128)
  por(new BoxGeometry(0.16, 0.035, 0.01), branco, 0, 1.13, 0.133)
  // gola na cor do detalhe e o pescoço (de balaclava preta debaixo do capacete)
  por(new CylinderGeometry(0.068, 0.082, 0.06, 16), enfeite, 0, 1.555)
  const pescoco = o.pele === undefined ? preto : new MeshLambertMaterial({ color: o.pele })
  por(new CylinderGeometry(0.048, 0.054, 0.09, 12), pescoco, 0, 1.6)
  if (o.pele === undefined) {
    const c = capacete(detalhe, terno); c.position.y = 1.71; g.add(c)
  } else {
    // rosto: cabeça, orelhas, nariz, olhos e sobrancelhas; o cabelo atrás e o boné com a aba
    const pele = new MeshLambertMaterial({ color: o.pele })
    por(new SphereGeometry(0.105, 18, 14), pele, 0, 1.71).scale.set(0.92, 1.12, 1)
    for (const s of [-1, 1]) {
      por(new SphereGeometry(0.025, 8, 6), pele, s * 0.097, 1.7).scale.set(0.5, 1, 0.8)
      por(new SphereGeometry(0.012, 8, 6), preto, s * 0.035, 1.725, 0.093)
      por(new BoxGeometry(0.032, 0.008, 0.01), new MeshLambertMaterial({ color: CABELO }), s * 0.035, 1.748, 0.093)
    }
    por(new CapsuleGeometry(0.014, 0.025, 3, 6), pele, 0, 1.7, 0.1)
    por(new BoxGeometry(0.035, 0.008, 0.008), new MeshLambertMaterial({ color: 0x8a4a3a }), 0, 1.66, 0.097)
    por(new SphereGeometry(0.108, 16, 10, 0, Math.PI * 2, 0, 1.75), new MeshLambertMaterial({ color: CABELO }), 0, 1.715, -0.012).scale.set(0.94, 1.1, 1)
    const bone = new MeshLambertMaterial({ color: detalhe })
    por(new SphereGeometry(0.112, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), bone, 0, 1.76).scale.set(0.95, 0.85, 1.02)
    por(new BoxGeometry(0.15, 0.012, 0.09), bone, 0, 1.765, 0.12)
  }
  // braços: cápsula do ombro à mão, punho na cor do detalhe e luva; o vencedor ergue os dois,
  // o aceno um; com o capacete na mão, o direito desce um pouco aberto segurando-o
  for (const s of [-1, 1]) {
    const braco = new Group(); braco.position.set(s * 0.245, 1.45, 0)
    por(new CapsuleGeometry(0.058, 0.44, 4, 10), pano, 0, -0.27, 0, braco)
    por(new CylinderGeometry(0.062, 0.062, 0.04, 12), enfeite, 0, -0.5, 0, braco)
    por(new SphereGeometry(0.062, 10, 8), preto, 0, -0.57, 0, braco).scale.set(0.9, 1.15, 0.8)
    const ergue = pose === "vitoria" || (pose === "aceno" && s > 0)
    braco.rotation.z = ergue ? s * (Math.PI - 0.45) : s * 0.1
    if (!ergue && s > 0 && o.capaceteNaMao && o.pele !== undefined) {
      braco.rotation.z = 0.22
      const c = capacete(detalhe, terno); c.position.set(0.05, -0.7, 0.02); c.rotation.set(0, Math.PI / 2, -0.22); braco.add(c)
    }
    fundir(braco)
    g.add(braco)
    if (ergue) g.userData.bracos = [...((g.userData.bracos as Group[] | undefined) ?? []), braco]
  }
  fundir(g)
  return g
}

/** Placa de fundo com o nome de cada um em cima do seu degrau. */
function placa(nomes: readonly string[]): Mesh {
  const cv = document.createElement("canvas"); cv.width = 1024; cv.height = 256
  const ctx = cv.getContext("2d")
  if (ctx) {
    ctx.fillStyle = "#15161a"; ctx.fillRect(0, 0, 1024, 256)
    ctx.fillStyle = "#d11a2a"; ctx.fillRect(0, 0, 1024, 20)
    ctx.textAlign = "center"; ctx.textBaseline = "middle"
    ctx.fillStyle = "#f4f4f4"; ctx.font = "900 64px system-ui, sans-serif"
    ctx.fillText("PÓDIO", 512, 80)
    ctx.font = "700 40px system-ui, sans-serif"
    // ordem na placa: 2º, 1º, 3º (da esquerda para a direita, como os degraus)
    ;[[1, 230], [0, 512], [2, 794]].forEach(([k, x]) => {
      if (!nomes[k]) return
      ctx.fillStyle = `#${PODIO.medalhas[k].toString(16).padStart(6, "0")}`
      ctx.fillText(`${k + 1}º ${nomes[k]}`, x, 180, 270)
    })
  }
  const m = new Mesh(new PlaneGeometry(8, 2), new MeshBasicMaterial({ map: new CanvasTexture(cv) }))
  m.position.set(0, 3.6, -PODIO.fundo / 2 - 0.4)
  return m
}

export interface NoPodio { nome: string; def: CarroDef; visual: VisualCarro; piloto?: VisualPiloto }

/**
 * O pódio montado com até três (na ordem de chegada). O piloto usa as cores do carro dele.
 * `userData.pilotos` (para animar os braços) e `userData.centro` (y da mira da câmera).
 */
export function montarPodio(top: readonly NoPodio[]): Group {
  const g = new Group()
  const branco = new MeshLambertMaterial({ color: 0xe9eaec })
  const pilotos: Group[] = []
  top.slice(0, 3).forEach((q, k) => {
    const d = PODIO.degraus[k]
    const degrau = new Mesh(new BoxGeometry(PODIO.largura, d.alto, PODIO.fundo), branco)
    degrau.position.set(d.x, d.alto / 2, 0); g.add(degrau)
    const faixa = new Mesh(new BoxGeometry(PODIO.largura + 0.02, 0.12, PODIO.fundo + 0.02), new MeshPhongMaterial({ color: PODIO.medalhas[k], shininess: 80 }))
    faixa.position.set(d.x, d.alto - 0.05, 0); g.add(faixa)
    const cor = coresDe(q.visual)
    // sem o capacete, de boné (traje.ts): o jogador com o traje dele, os rivais com o padrão
    const traje = coresDoPiloto(q.piloto ?? PILOTO_PADRAO, cor)
    const p = montarPiloto(traje.terno, traje.capacete, k === 0 ? "vitoria" : "aceno", { pele: traje.pele })
    p.position.set(d.x, d.alto, 0.1)
    g.add(p); pilotos.push(p)
    // o carro estacionado: o do 1º na frente do pódio, os outros dois dos lados
    const carro = montarCarro(q.def, q.visual, "rival")
    mostrarPiloto(carro, false) // ele está no degrau
    const onde = PODIO.carros[k]
    carro.rotation.y = onde.giro
    carro.position.set(onde.x, 0, onde.z)
    g.add(carro)
  })
  g.add(placa(top.map((q) => q.nome)))
  const confete = montarConfete()
  g.add(confete)
  g.userData.confete = confete
  g.userData.pilotos = pilotos
  g.userData.centro = PODIO.cam.mira
  return g
}

/** Os braços erguidos balançam um pouco (comemoração) e o papel picado cai. `t` em segundos. */
export function animarPodio(g: Group, t: number) {
  const cf = g.userData.confete as Points | undefined
  if (cf) {
    const C = PODIO.confete, base = cf.userData.base as Float32Array, pos = cf.geometry.attributes.position, a = pos.array as Float32Array
    for (let k = 0; k < C.n; k++) {
      // cada um cai no seu ritmo e balança de lado, como papel
      const v = C.cai * (0.7 + 0.6 * ((k * 37) % 11) / 10)
      a[3 * k + 1] = (((base[3 * k + 1] - v * t) % C.alto) + C.alto) % C.alto
      a[3 * k] = base[3 * k] + 0.35 * Math.sin(t * 2.3 + k)
      a[3 * k + 2] = base[3 * k + 2] + 0.25 * Math.cos(t * 1.9 + k * 0.7)
    }
    pos.needsUpdate = true
  }
  // o balanço começa de parado: no primeiro quadro o braço do 2º e do 3º pulava até 0,16 rad (o
  // seno já começava na fase de cada um)
  const B = PODIO.bracos, v = Math.min(1, Math.max(0, t / B.comeca)), entra = v * v * (3 - 2 * v)
  for (const [k, p] of (g.userData.pilotos as Group[]).entries()) {
    for (const b of (p.userData.bracos as Group[] | undefined) ?? []) {
      const s = Math.sign(b.rotation.z) || 1
      b.rotation.z = s * (Math.PI - 0.45 + B.balanco * entra * Math.sin(t * B.vel + k))
    }
  }
}
