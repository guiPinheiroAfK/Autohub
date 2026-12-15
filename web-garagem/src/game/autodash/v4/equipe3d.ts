// AutoDash V4 — a equipe do box e a bandeirada (dono, 15/12: "animações da pitlane +
// animações de fim da corrida").
//
// Cada garagem tem seis mecânicos, como uma parada de verdade em menor escala: um em cada roda
// e um macaco na frente e outro atrás. Eles esperam dentro da garagem; quando o carro da equipe
// vem pela pit lane, saem para a vaga e esperam nos seus lugares. Com o carro parado, os dois
// do macaco levantam o carro uns centímetros e os das rodas se agacham com a pistola. Acabou a
// troca, o carro desce e eles ficam de pé até o carro sair, e só então voltam para a garagem
// (andando, sem pressa). No fim da prova o carro que para na garagem é recebido pela equipe
// em volta dele, aplaudindo; a equipe do vencedor pula de braços para cima.
//
// A bandeira quadriculada: um fiscal em cima do muro, logo antes da linha, do lado oposto aos
// boxes, agita a bandeira desde que o primeiro recebe a bandeirada.
//
// Peso: os 42 mecânicos são 4 InstancedMesh (pernas, tronco, cabeça, braços), 4 chamadas no
// total. As matrizes só sobem para a placa de vídeo quando alguém se mexe.
import {
  BoxGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  PlaneGeometry, type Scene, SphereGeometry,
} from "three"
import { alturaNaPista } from "./fitas-da-pista"
import { identidade } from "./garagens3d"
import { GARAGENS, type Pit, faixaTrabalho, portaDasGaragens } from "./pit"
import { type Pista, pontoLateral } from "./pista"
import { montarPiloto } from "./podio"

/**
 * vem: indo para a vaga (a equipe sai e espera); troca: parado trocando (macaco e pistolas);
 * sai: a troca acabou (de pé até o carro ir); fica: o fim da prova, parado na garagem.
 */
export type FaseNoBox = "vem" | "troca" | "sai" | "fica"

/** Um carro que interessa à equipe da garagem dele. Pose na física (x, y, psi). */
export interface CarroNoBox {
  /** -1 o jogador, k o rival k (a ordem de `desenharRivais`). */
  quem: number
  x: number; y: number; psi: number
  /** m do centro de massa aos eixos (CarroDef). */
  a: number; b: number
  /** s (m) da vaga em que ele para. */
  vaga: number
  fase: FaseNoBox
  /** Ganhou a prova (fica): a equipe dele pula. */
  venceu?: boolean
}

export const EQUIPE = {
  /** Mecânicos por garagem: as quatro rodas, o macaco da frente e o de trás. */
  pessoas: 6,
  /** m/s correndo para o carro e andando de volta. */
  corre: 4.2, volta: 1.7,
  /** m da roda até o mecânico, para fora do carro; m além dos eixos dos dois do macaco. */
  ladoRoda: 1.45, macacoFrente: 1.5, macacoTras: 1.35,
  /** m que o macaco levanta o carro e s que leva para subir. */
  ergue: 0.07, sobe: 0.3,
  /** m que o carro anda depois da troca antes de a equipe voltar para dentro. */
  livre: 5,
  /** Espaço (m) entre eles esperando na porta e quanto entram na garagem (m além da porta). */
  fila: 1.6, dentro: 1.2,
  /** m antes da linha de chegada em que fica o fiscal da bandeirada. */
  antesDaLinha: 7,
}

/** Lugares dos seis em volta do carro: [m para a frente, m para a esquerda, para onde olha (rad, relativo ao carro)]. */
function lugares(a: number, b: number): readonly (readonly [number, number, number])[] {
  const E = EQUIPE, l = E.ladoRoda
  return [
    [a, l, -Math.PI / 2], [a, -l, Math.PI / 2], [-b, l, -Math.PI / 2], [-b, -l, Math.PI / 2],
    [a + E.macacoFrente, 0, Math.PI], [-b - E.macacoTras, 0, 0],
  ]
}

interface Pessoa { x: number; y: number; face: number; passo: number; agacha: number; anda: number }

interface Garagem {
  s: number
  pessoas: Pessoa[]
  /** Pose de onde o carro parou na troca (para saber quando ele já foi). */
  parou: { x: number; y: number } | null
  /** m que o carro está levantado agora. */
  ergue: number
  quem: number
}

const giro = (de: number, para: number) => Math.atan2(Math.sin(para - de), Math.cos(para - de))
const idx = (p: Pista, s: number) => ((Math.round(s / (p.comprimento / p.n)) % p.n) + p.n) % p.n

/**
 * A equipe do box de todas as garagens. Sem cena (testes), só a conta de onde cada um está.
 */
export class EquipeDoBox {
  readonly garagens: Garagem[]
  private partes: InstancedMesh[] = []
  private m = new Matrix4()
  private b = new Matrix4()
  private q = new Matrix4()
  private t = 0

  private p: Pista
  private pit: Pit

  constructor(p: Pista, pit: Pit, doJogador: number, cena?: Scene) {
    this.p = p; this.pit = pit
    this.garagens = pit.garagens.map((s) => {
      const g: Garagem = { s, pessoas: [], parou: null, ergue: 0, quem: NaN }
      for (let j = 0; j < EQUIPE.pessoas; j++) {
        const [x, y, face] = this.naPorta(s, j)
        g.pessoas.push({ x, y, face, passo: 0, agacha: 0, anda: 0 })
      }
      return g
    })
    if (cena) this.montar(cena, doJogador)
  }

  /** O lugar de espera do mecânico `j` na garagem de `s`: em fila logo dentro da porta, olhando para a pit lane. */
  private naPorta(s: number, j: number): [number, number, number] {
    const p = this.p, L = this.pit.lado, i = idx(p, s + (j - (EQUIPE.pessoas - 1) / 2) * EQUIPE.fila)
    const q = pontoLateral(p, i, L * (portaDasGaragens(p) + EQUIPE.dentro))
    const h = p.rumo[i]
    return [q.x, q.y, Math.atan2(-L * Math.cos(h), L * Math.sin(h))]
  }

  /** A garagem (índice) da vaga em `s`. */
  garagemDa(vaga: number): number {
    let k = 0
    this.pit.garagens.forEach((s, j) => { if (Math.abs(s - vaga) < Math.abs(this.pit.garagens[k] - vaga)) k = j })
    return k
  }

  /** m que o carro `quem` está levantado no macaco. */
  ergueDe(quem: number): number {
    for (const g of this.garagens) if (g.quem === quem) return g.ergue
    return 0
  }

  /** Avança `dt` s: cada garagem atende o carro mais importante dela (troca, fim, saindo, chegando). */
  passo(carros: readonly CarroNoBox[], dt: number) {
    this.t += dt
    const ordem: Record<FaseNoBox, number> = { troca: 0, fica: 1, sai: 2, vem: 3 }
    let mexeu = false
    this.garagens.forEach((g, k) => {
      let c: CarroNoBox | null = null
      for (const x of carros) if (this.garagemDa(x.vaga) === k && (!c || ordem[x.fase] < ordem[c.fase])) c = x
      g.quem = c ? c.quem : NaN
      if (c && (c.fase === "troca" || c.fase === "fica")) g.parou = { x: c.x, y: c.y }
      // o carro saiu da vaga: a equipe volta para dentro
      const foi = !c || (c.fase === "sai" && (!g.parou || Math.hypot(c.x - g.parou.x, c.y - g.parou.y) > EQUIPE.livre))
      if (foi) g.parou = null
      // onde o carro está (ou vai parar): o próprio carro, ou a vaga enquanto ele vem
      let pose: { x: number; y: number; psi: number; a: number; b: number } | null = null
      if (c && !foi) {
        if (c.fase === "vem") {
          const i = idx(this.p, c.vaga), q = pontoLateral(this.p, i, faixaTrabalho(this.p, this.pit))
          pose = { x: q.x, y: q.y, psi: this.p.rumo[i], a: c.a, b: c.b }
        } else if (c.fase === "sai" && g.parou) pose = null // de pé onde estão, esperando ele ir
        else pose = { x: c.x, y: c.y, psi: c.psi, a: c.a, b: c.b }
      }
      const vaiTrocar = c?.fase === "troca"
      const L = pose ? lugares(pose.a, pose.b) : null
      let prontos = 0
      g.pessoas.forEach((pe, j) => {
        let tx: number, ty: number, tf: number, vel = EQUIPE.corre
        if (pose && L) {
          const [f, l, o] = L[j], cs = Math.cos(pose.psi), sn = Math.sin(pose.psi)
          tx = pose.x + cs * f - sn * l; ty = pose.y + sn * f + cs * l; tf = pose.psi + o
        } else if (c && !foi) { tx = pe.x; ty = pe.y; tf = pe.face } // esperando o carro sair
        else { [tx, ty, tf] = this.naPorta(g.s, j); vel = EQUIPE.volta }
        const dx = tx - pe.x, dy = ty - pe.y, d = Math.hypot(dx, dy)
        const anda = Math.min(d, vel * dt)
        if (anda > 1e-4) { pe.x += (dx / d) * anda; pe.y += (dy / d) * anda; pe.passo += anda * 3.4; mexeu = true }
        pe.anda = dt > 0 ? anda / dt : 0
        // de longe olha para onde anda; chegando, para onde o lugar manda
        const olha = d > 0.4 ? Math.atan2(dy, dx) : tf
        const vira = giro(pe.face, olha)
        if (Math.abs(vira) > 1e-3) { pe.face += vira * Math.min(1, dt * 9); mexeu = true }
        const chegou = d < 0.35
        if (chegou) prontos++
        const agacha = vaiTrocar && chegou && j < 4 ? 1 : 0
        if (pe.agacha !== agacha) { pe.agacha += Math.sign(agacha - pe.agacha) * Math.min(Math.abs(agacha - pe.agacha), dt * 4); mexeu = true }
      })
      // o macaco: sobe com os dois do macaco no lugar, desce de uma vez quando a troca acaba
      const alvo = vaiTrocar && prontos >= EQUIPE.pessoas - 1 ? EQUIPE.ergue : 0
      const antes = g.ergue
      g.ergue = alvo > g.ergue ? Math.min(alvo, g.ergue + (EQUIPE.ergue / EQUIPE.sobe) * dt) : alvo
      if (g.ergue !== antes) mexeu = true
      if (c?.fase === "fica" && prontos > 0) mexeu = true // a festa não para
    })
    if (this.partes.length && (mexeu || this.festa(carros))) this.posar(carros)
  }

  private festa(carros: readonly CarroNoBox[]) { return carros.some((c) => c.fase === "fica") }

  private montar(cena: Scene, doJogador: number) {
    const n = this.garagens.length * EQUIPE.pessoas
    const pano = new MeshLambertMaterial(), escuro = new MeshLambertMaterial({ color: 0x2a2d33 })
    const perna = new BoxGeometry(0.16, 0.8, 0.18).translate(0, -0.4, 0)
    const braco = new BoxGeometry(0.12, 0.58, 0.12).translate(0, -0.29, 0)
    this.partes = [
      new InstancedMesh(perna, escuro, 2 * n),
      new InstancedMesh(new BoxGeometry(0.26, 0.6, 0.42), pano, n),
      new InstancedMesh(new SphereGeometry(0.15, 8, 6), pano.clone(), n),
      new InstancedMesh(braco, pano.clone(), 2 * n),
    ]
    const cor = new Color()
    GARAGENS.equipes.forEach((equipe, k) => {
      const id = identidade(equipe, doJogador)
      for (let j = 0; j < EQUIPE.pessoas; j++) {
        const u = k * EQUIPE.pessoas + j
        this.partes[1].setColorAt(u, cor.setHex(id.corpo))
        this.partes[2].setColorAt(u, cor.setHex(id.detalhe))
        for (const lado of [0, 1]) this.partes[3].setColorAt(2 * u + lado, cor.setHex(id.corpo))
      }
    })
    for (const m of this.partes) { m.frustumCulled = false; cena.add(m) }
    this.posar([])
  }

  /** As matrizes de cada parte de cada mecânico. */
  private posar(carros: readonly CarroNoBox[]) {
    const [pernas, troncos, cabecas, bracos] = this.partes, p = this.p, t = this.t
    this.garagens.forEach((g, k) => {
      const c = carros.find((x) => x.quem === g.quem)
      const festa = c?.fase === "fica", venceu = festa && !!c?.venceu
      const trocando = c?.fase === "troca"
      g.pessoas.forEach((pe, j) => {
        const u = k * EQUIPE.pessoas + j, ag = pe.agacha
        const parado = pe.anda < 0.2
        // pula (o vencedor) quando chegou ao carro
        const pulo = venceu && parado ? 0.22 * Math.abs(Math.sin(t * 6 + j * 0.9)) : 0
        const h = alturaNaPista(p, pe.x, pe.y) + pulo
        this.b.makeRotationY(pe.face).setPosition(pe.x, h, -pe.y)
        const quadril = 0.8 - 0.42 * ag
        const balanco = parado ? 0 : Math.sin(pe.passo) * Math.min(0.7, pe.anda * 0.2)
        for (const lado of [0, 1]) {
          const s = lado ? 1 : -1
          // agachado as coxas vão para a frente (de joelhos, com a pistola na roda)
          this.parte(pernas, 2 * u + lado, 0, quadril, s * 0.11, s * balanco + 1.35 * ag)
          let ombro: number
          if (venceu && parado) ombro = 2.8 + 0.15 * Math.sin(t * 6 + j)
          else if (festa && parado) ombro = 1.25 + 0.3 * Math.sin(t * 14 + j + lado * Math.PI) // aplaudindo
          else if (ag > 0.3) ombro = 1.25 // a pistola na porca
          else if (trocando && j >= 4 && parado) ombro = 0.8 // segurando o macaco
          else ombro = -s * balanco
          this.parte(bracos, 2 * u + lado, 0, 1.36 - 0.42 * ag, s * 0.28, ombro)
        }
        this.parte(troncos, u, 0, 1.1 - 0.42 * ag, 0, 0)
        this.parte(cabecas, u, 0, 1.57 - 0.42 * ag, 0, 0)
      })
    })
    for (const m of this.partes) m.instanceMatrix.needsUpdate = true
  }

  /** Uma parte no ponto (x, y, z) do corpo, girada `rz` (para a frente) em volta do ponto. */
  private parte(m: InstancedMesh, u: number, x: number, y: number, z: number, rz: number) {
    this.q.makeRotationZ(rz).setPosition(x, y, z)
    this.m.multiplyMatrices(this.b, this.q)
    m.setMatrixAt(u, this.m)
  }

  destruir() {
    for (const m of this.partes) { m.removeFromParent(); m.geometry.dispose(); (m.material as MeshLambertMaterial).dispose(); m.dispose() }
    this.partes = []
  }
}

/** Textura quadriculada da bandeira (6 × 4 casas). */
function texBandeira(): CanvasTexture {
  const cv = document.createElement("canvas"); cv.width = 96; cv.height = 64
  const x = cv.getContext("2d")!
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? "#111" : "#f4f4f4"; x.fillRect(i * 16, j * 16, 16, 16) }
  return new CanvasTexture(cv)
}

/**
 * O fiscal da bandeirada: em cima do muro logo antes da linha de chegada, do lado oposto aos boxes, de
 * frente para a pista. Escondido até alguém receber a bandeirada.
 */
export class Bandeirada {
  readonly grupo = new Group()
  private haste = new Group()
  private pano: Mesh<PlaneGeometry>
  private base: Float32Array
  private t = 0

  constructor(p: Pista, pit: Pit) {
    // uns metros antes da linha: em cima dela fica o pilar do pórtico, na frente dele
    const i = idx(p, -EQUIPE.antesDaLinha), L = -pit.lado, q = pontoLateral(p, i, L * (p.muro + 0.7)), h = p.rumo[i]
    // de frente para a pista: o +z do fiscal (montarPiloto) aponta para o meio dela
    const dx = -L * -Math.sin(h), dy = -L * Math.cos(h)
    this.grupo.position.set(q.x, alturaNaPista(p, q.x, q.y, i), -q.y)
    this.grupo.rotation.y = Math.atan2(dx, -dy)
    const plataforma = new Mesh(new BoxGeometry(1.4, 1.1, 1.2), new MeshLambertMaterial({ color: 0x9ca3af }))
    plataforma.position.y = 0.55
    this.grupo.add(plataforma)
    const fiscal = montarPiloto(0xff7a00, 0xf4f4f4, "aceno")
    fiscal.position.y = 1.1
    this.grupo.add(fiscal)
    // a haste sai da mão erguida; o pano preso no alto dela
    this.haste.position.set(0.5, 1.1 + 2.0, 0.1)
    const vara = new Mesh(new CylinderGeometry(0.025, 0.025, 1.4, 6).translate(0, 0.7, 0), new MeshLambertMaterial({ color: 0x3b3b3b }))
    this.haste.add(vara)
    const geo = new PlaneGeometry(1.1, 0.75, 10, 1).translate(0.55, 1.4 - 0.375, 0)
    this.pano = new Mesh(geo, new MeshBasicMaterial({ map: texBandeira(), side: DoubleSide }))
    this.base = Float32Array.from(geo.attributes.position.array as Float32Array)
    this.haste.add(this.pano)
    this.grupo.add(this.haste)
    this.grupo.visible = false
  }

  /** Agita a bandeira (`ligada`) ou esconde o fiscal. */
  passo(ligada: boolean, dt: number) {
    this.grupo.visible = ligada
    if (!ligada) return
    this.t += dt
    const t = this.t
    // o oito no ar: a haste vai de um lado a outro e balança para a frente e para trás
    this.haste.rotation.z = 0.25 + 0.9 * Math.sin(t * 4.2)
    this.haste.rotation.x = 0.35 * Math.sin(t * 8.4)
    // o pano ondula, mais na ponta solta
    const pos = this.pano.geometry.attributes.position, a = pos.array as Float32Array
    for (let v = 0; v < pos.count; v++) {
      const x = this.base[3 * v]
      a[3 * v + 2] = this.base[3 * v + 2] + Math.sin(x * 6 - t * 14) * 0.09 * x
    }
    pos.needsUpdate = true
  }

  destruir() {
    this.grupo.removeFromParent()
    this.grupo.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); const m = o.material as MeshBasicMaterial; m.map?.dispose(); m.dispose() } })
  }
}
