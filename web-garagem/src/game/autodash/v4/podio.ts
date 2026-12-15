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
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshPhongMaterial, PlaneGeometry,
  Points, PointsMaterial, SphereGeometry,
} from "three"
import type { CarroDef } from "./carro"
import { montarCarro } from "./modelo"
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
  /** Papel picado (dono, 15/12: animações de fim da corrida): quantos, de que altura (m) e a que m/s caem. */
  confete: { n: 260, alto: 9, cai: 1.1, largo: 11, fundo: 6 },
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

/**
 * Um piloto em pé: macacão na cor `terno`, capacete `capacete`. Uns 1,8 m. Frente em +z.
 * Com `pele` ele está sem o capacete (no pódio, traje.ts): rosto e pescoço na pele, de boné
 * na cor `capacete`.
 */
export function montarPiloto(terno: number, capacete: number, pose: PosePiloto = "parado", pele?: number): Group {
  const g = new Group()
  const pano = new MeshLambertMaterial({ color: terno })
  const casco = new MeshPhongMaterial({ color: capacete, shininess: 90 })
  const preto = new MeshPhongMaterial({ color: 0x111317, shininess: 120 })
  const parte = (geo: BoxGeometry | SphereGeometry | CylinderGeometry, mat: MeshLambertMaterial | MeshPhongMaterial, x: number, y: number, z = 0) => {
    const m = new Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m
  }
  // pernas e botas
  for (const s of [-1, 1]) {
    parte(new BoxGeometry(0.17, 0.8, 0.2), pano, s * 0.11, 0.5)
    parte(new BoxGeometry(0.18, 0.1, 0.28), preto, s * 0.11, 0.05, 0.04)
  }
  // tronco com o cinto, e o pescoço
  parte(new BoxGeometry(0.44, 0.62, 0.26), pano, 0, 1.21)
  parte(new BoxGeometry(0.45, 0.06, 0.27), preto, 0, 0.93)
  if (pele === undefined) {
    parte(new CylinderGeometry(0.06, 0.07, 0.1, 8), preto, 0, 1.56)
    // capacete com a viseira escura na frente
    parte(new SphereGeometry(0.17, 14, 10), casco, 0, 1.72)
    parte(new BoxGeometry(0.22, 0.08, 0.08), preto, 0, 1.73, 0.13)
  } else {
    // sem o capacete: pescoço e rosto, o cabelo atrás, os olhos e o boné com a aba para a frente
    const rosto = new MeshLambertMaterial({ color: pele }), bone = new MeshLambertMaterial({ color: capacete })
    parte(new CylinderGeometry(0.055, 0.065, 0.12, 8), rosto, 0, 1.57)
    parte(new SphereGeometry(0.12, 14, 10), rosto, 0, 1.7)
    parte(new SphereGeometry(0.122, 12, 8), new MeshLambertMaterial({ color: CABELO }), 0, 1.71, -0.02)
    for (const s of [-1, 1]) parte(new BoxGeometry(0.03, 0.018, 0.01), preto, s * 0.045, 1.71, 0.117)
    parte(new SphereGeometry(0.128, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), bone, 0, 1.725)
    parte(new BoxGeometry(0.2, 0.018, 0.13), bone, 0, 1.73, 0.15)
  }
  // braços: o vencedor com os dois para cima, o aceno com um
  for (const s of [-1, 1]) {
    const braco = new Group(); braco.position.set(s * 0.28, 1.48, 0)
    const m = new Mesh(new BoxGeometry(0.12, 0.6, 0.13), pano); m.position.y = -0.28; braco.add(m)
    const mao = new Mesh(new SphereGeometry(0.065, 8, 6), preto); mao.position.y = -0.6; braco.add(mao)
    const ergue = pose === "vitoria" || (pose === "aceno" && s > 0)
    braco.rotation.z = ergue ? s * (Math.PI - 0.45) : s * 0.12
    g.add(braco)
    if (ergue) g.userData.bracos = [...((g.userData.bracos as Group[] | undefined) ?? []), braco]
  }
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
    const p = montarPiloto(traje.terno, traje.capacete, k === 0 ? "vitoria" : "aceno", traje.pele)
    p.position.set(d.x, d.alto, 0.1)
    g.add(p); pilotos.push(p)
    // o carro estacionado: o do 1º na frente do pódio, os outros dois dos lados
    const carro = montarCarro(q.def, q.visual, "rival")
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
  for (const [k, p] of (g.userData.pilotos as Group[]).entries()) {
    for (const b of (p.userData.bracos as Group[] | undefined) ?? []) {
      const s = Math.sign(b.rotation.z) || 1
      b.rotation.z = s * (Math.PI - 0.45 + 0.18 * Math.sin(t * 5 + k))
    }
  }
}
