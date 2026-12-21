// AutoDash V4 — assistir a quem ainda corre (dono, 21/12: "quando entramos na volta de cooldown poder
// spectar os outros que ainda estão correndo… com uma câmera própria, podendo dar zoom, mexer, mudar
// ângulo, enfim, tudo"). O carro do jogador segue sozinho para a garagem; aqui só se escolhe em
// quem mirar e de onde. Sem Three: o desenho recebe um `Olhar` (camera-replay.ts).
import { cameraDeTv, cameraDoAlto, cameraLivre, ajustarOrbita, type Heli, LIMITES, type Olhar, type Orbita } from "./camera-replay"
import type { Carro } from "./carro"
import { PASSO, type Pista } from "./pista"

export const CAMERAS_ESPECTADOR = ["atras", "bordo", "tv", "alto", "livre", "voo"] as const
export type CameraEspectador = (typeof CAMERAS_ESPECTADOR)[number]
export const NOME_CAMERA_ESPECTADOR: Record<CameraEspectador, string> = { atras: "Atrás", bordo: "A bordo", tv: "TV", alto: "Helicóptero", livre: "Livre", voo: "Voo livre" }

/** Alguém da corrida, na ordem da classificação. */
export interface PilotoNaPista {
  /** O nome do rival ou o número na sala. */
  id: string; nome: string; carro: Carro
  /** O ponto da pista em que está e os metros desde a largada. */
  i: number; m: number
  /** Já recebeu a bandeirada, ou saiu da prova. */
  acabou: boolean
  /** Saiu de guincho: o carro já não está na pista. */
  fora?: boolean
  /** O carro do jogador (sempre já acabou). */
  eu?: boolean
}

/**
 * A ordem na tela: quem já chegou (na ordem em que a lista veio, a do resultado), quem corre pelos
 * metros andados e, no fim, quem saiu da prova. O tempo estimado do resultado não serve para quem
 * corre: ele muda com a velocidade do instante e os nomes ficavam trocando de lugar.
 */
export function porOrdem(a: PilotoNaPista, b: PilotoNaPista) {
  const g = (p: PilotoNaPista) => (p.fora ? 2 : p.acabou ? 0 : 1), d = g(a) - g(b)
  return d || (g(a) === 1 ? b.m - a.m : 0)
}

export const ESPECTADOR = {
  /** s vendo quem acabou de chegar antes de passar para o próximo. */
  chegou: 2.5,
  /** O começo da câmera: atrás do carro, um pouco acima. */
  orbita: { volta: 180, sobe: 14, dist: 7.5, fov: 55, alto: 0.8 } as Readonly<Orbita>,
  /** s que a câmera leva para girar com o carro (sem isto ela treme com o volante dele). */
  segue: 0.14,
  /** Graus por px arrastado. */
  gira: 0.35, inclina: 0.25,
  /** A bordo: m à frente do centro, altura, e até onde olha. */
  bordo: { frente: 0.6, alto: 1.4, olha: 38, olhaAlto: 0.45, fov: 68 },
  /** Quanto a lente das câmeras prontas abre e fecha. */
  zoom: [0.5, 5] as const,
  /** Voo livre: m/s (e o Shift), o teto (m) e a folga do chão, e m para fora da pista. */
  voo: { v: 28, turbo: 3, teto: 160, chao: 0.6, margem: 250, fov: 60 },
}

const entre = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const RAD = Math.PI / 180

/** Os comandos do voo e do giro neste quadro, de -1 a 1 (teclado, controle ou toque). */
export interface Mexer { frente: number; lado: number; sobe: number; turbo: boolean }
export const PARADO: Readonly<Mexer> = { frente: 0, lado: 0, sobe: 0, turbo: false }

const TECLAS_VOO: Record<string, [keyof Omit<Mexer, "turbo">, number]> = {
  w: ["frente", 1], arrowup: ["frente", 1], s: ["frente", -1], arrowdown: ["frente", -1],
  d: ["lado", 1], arrowright: ["lado", 1], a: ["lado", -1], arrowleft: ["lado", -1],
  " ": ["sobe", 1], z: ["sobe", -1],
}

export class Espectador {
  alvo: string
  camera: CameraEspectador = "atras"
  orbita: Orbita = { ...ESPECTADOR.orbita }
  /** O zoom das câmeras prontas (1: a lente de sempre). */
  zoom = 1
  private voo: { x: number; y: number; z: number; rumo: number; incl: number; fov: number } | null = null
  private psi = NaN
  private heli: Heli = { r: NaN, z: 0 }
  /** Há quantos s o alvo acabou a prova (ou sumiu da sala). */
  private esperou = 0
  private ultimo: Olhar | null = null
  private apertadas = new Set<string>()
  /** O que os botões do toque e o controle pedem no voo (somam com as teclas). */
  toque: Mexer = { ...PARADO }

  private pista: Pista
  private chao: (x: number, y: number, i: number) => number
  private caixa: { x0: number; x1: number; y0: number; y1: number }

  constructor(pista: Pista, chao: (x: number, y: number, i: number) => number, alvo: string) {
    this.pista = pista; this.chao = chao; this.alvo = alvo
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (let i = 0; i < pista.n; i++) { x0 = Math.min(x0, pista.x[i]); x1 = Math.max(x1, pista.x[i]); y0 = Math.min(y0, pista.y[i]); y1 = Math.max(y1, pista.y[i]) }
    const g = ESPECTADOR.voo.margem
    this.caixa = { x0: x0 - g, x1: x1 + g, y0: y0 - g, y1: y1 + g }
  }

  /** O próximo (1) ou o anterior (-1) de quem ainda corre, na ordem da classificação. */
  trocar(lista: readonly PilotoNaPista[], d: 1 | -1) {
    const n = lista.length, k = lista.findIndex((p) => p.id === this.alvo)
    for (let j = 1; j <= n; j++) {
      const p = lista[(((k < 0 ? (d > 0 ? -1 : n) : k) + d * j) % n + n) % n]
      if (!p.acabou) { this.mirar(p.id); return }
    }
  }

  mirar(id: string) {
    if (id === this.alvo && !this.esperou) return
    this.alvo = id; this.esperou = 0; this.corte()
    // no voo a câmera não tem alvo: escolher um piloto é querer vê-lo
    if (this.camera === "voo") this.mudarCamera("atras")
  }

  private corte() { this.psi = NaN; this.heli.r = NaN }

  mudarCamera(c: CameraEspectador) {
    if (c === "atras") this.orbita = { ...ESPECTADOR.orbita }
    if (c === "voo") this.decolar()
    if (c !== "livre") this.zoom = 1
    this.camera = c
    this.corte()
  }
  proximaCamera() { this.mudarCamera(CAMERAS_ESPECTADOR[(CAMERAS_ESPECTADOR.indexOf(this.camera) + 1) % CAMERAS_ESPECTADOR.length]) }

  /** O voo começa de onde a câmera está, olhando para onde ela olha. */
  private decolar() {
    const o = this.ultimo
    if (!o) { this.voo = null; return }
    const dx = o.para[0] - o.de[0], dy = o.para[1] - o.de[1], dz = o.para[2] - o.de[2]
    this.voo = { x: o.de[0], y: o.de[1], z: o.de[2], rumo: Math.atan2(dy, dx), incl: Math.atan2(dz, Math.hypot(dx, dy)), fov: ESPECTADOR.voo.fov }
  }

  /** Arrastou `dx`, `dy` px: gira em volta do carro (ou a cabeça, no voo). */
  girar(dx: number, dy: number) {
    const E = ESPECTADOR
    if (this.camera === "voo") {
      // com a lente fechada o mesmo arrasto vira menos, senão a imagem pula
      const v = this.voo, k = v ? v.fov / E.voo.fov : 1
      if (v) { v.rumo += dx * E.gira * k * RAD; v.incl = entre(v.incl + dy * E.inclina * k * RAD, -85 * RAD, 85 * RAD) }
      return
    }
    this.soltar()
    this.ajustar({ volta: this.orbita.volta - dx * E.gira, sobe: this.orbita.sobe + dy * E.inclina })
  }

  /** Mexer na órbita sai das câmeras prontas; da de trás, sem pulo (ela é a mesma órbita). */
  private soltar() {
    if (this.camera === "livre") return
    if (this.camera !== "atras") this.orbita = { ...ESPECTADOR.orbita }
    const psi = this.psi
    this.camera = "livre"; this.zoom = 1; this.psi = psi
  }

  /** Distância, altura da mira e lente da câmera livre (as réguas da tela). */
  ajustar(m: Partial<Orbita>) { this.soltar(); this.orbita = ajustarOrbita(this.orbita, m) }

  /** Aproxima (`vezes` < 1) ou afasta: a distância na livre, a lente nas outras. */
  aproximar(vezes: number) {
    if (this.camera === "voo") { if (this.voo) this.voo.fov = entre(this.voo.fov * vezes, LIMITES.fov[0], LIMITES.fov[1]); return }
    if (this.camera === "atras" || this.camera === "livre") { this.ajustar({ dist: this.orbita.dist * vezes }); return }
    this.zoom = entre(this.zoom / vezes, ESPECTADOR.zoom[0], ESPECTADOR.zoom[1])
  }

  /** Uma tecla do espectador; false se ela não é daqui (Esc, M…). */
  tecla(k: string, desce: boolean, lista: readonly PilotoNaPista[]): boolean {
    const voando = this.camera === "voo"
    if (!desce) { this.apertadas.delete(k); return k in TECLAS_VOO || k === "shift" }
    if (k === "shift" || (voando && k in TECLAS_VOO)) { this.apertadas.add(k); return true }
    if (k === "q" || k === "arrowleft" || k === "a") this.trocar(lista, -1)
    else if (k === "e" || k === "arrowright" || k === "d" || k === "tab") this.trocar(lista, 1)
    else if (k === "c") this.proximaCamera()
    else if (k === "+" || k === "=" || k === "arrowup" || k === "w") this.aproximar(1 / 1.15)
    else if (k === "-" || k === "arrowdown" || k === "s") this.aproximar(1.15)
    else if (k === "r") this.mudarCamera("atras")
    else if (/^\d$/.test(k) && CAMERAS_ESPECTADOR[+k - 1]) this.mudarCamera(CAMERAS_ESPECTADOR[+k - 1])
    else return k in TECLAS_VOO
    return true
  }
  /** Perdeu o foco ou pausou: nada fica apertado. */
  soltarTeclas() { this.apertadas.clear(); this.toque = { ...PARADO } }

  private mexendo(): Mexer {
    const m = { ...this.toque }
    for (const k of this.apertadas) { if (k === "shift") m.turbo = true; else { const [eixo, v] = TECLAS_VOO[k]; m[eixo] += v } }
    return { frente: entre(m.frente, -1, 1), lado: entre(m.lado, -1, 1), sobe: entre(m.sobe, -1, 1), turbo: m.turbo }
  }

  /**
   * Um quadro: segue o alvo (e passa para o próximo quando ele acaba) e devolve de onde olhar.
   * null: ninguém mais corre, e a câmera volta para o carro do jogador.
   */
  quadro(lista: readonly PilotoNaPista[], dt: number): Olhar | null {
    let a = lista.find((p) => p.id === this.alvo)
    if (!a || a.acabou) {
      this.esperou += dt
      if (!a || a.fora || this.esperou >= ESPECTADOR.chegou) {
        const outro = lista.find((p) => !p.acabou)
        if (!outro) return null
        // no voo a câmera fica onde está: só o nome na tela muda
        this.alvo = outro.id; this.esperou = 0
        this.corte()
        a = outro
      }
    } else this.esperou = 0
    return this.ultimo = this.olhar(a, dt)
  }

  private olhar(p: PilotoNaPista, dt: number): Olhar {
    const c = p.carro, E = ESPECTADOR
    if (Number.isNaN(this.psi)) this.psi = c.psi
    this.psi += Math.atan2(Math.sin(c.psi - this.psi), Math.cos(c.psi - this.psi)) * (1 - Math.exp(-dt / E.segue))
    const alvo = { x: c.x, y: c.y, z: this.chao(c.x, c.y, p.i), psi: this.psi, i: p.i }
    if (this.camera === "voo") {
      if (!this.voo) this.voo = { x: c.x - 12 * Math.cos(c.psi), y: c.y - 12 * Math.sin(c.psi), z: alvo.z + 6, rumo: c.psi, incl: -0.3, fov: E.voo.fov }
      return this.voar(dt)
    }
    if (this.camera === "atras" || this.camera === "livre") return cameraLivre(alvo, this.orbita, (x, y) => this.chao(x, y, p.i))
    if (this.camera === "bordo") {
      // presa no carro: gira com ele, sem a suavização da câmera de fora
      const B = E.bordo, cp = Math.cos(c.psi), sp = Math.sin(c.psi), j = (p.i + Math.round(B.olha / PASSO)) % this.pista.n
      const sobe = (this.pista.z[j] - this.pista.z[p.i]) * 0.5
      return this.comZoom({ de: [c.x + cp * B.frente, c.y + sp * B.frente, alvo.z + B.alto], para: [c.x + cp * B.olha, c.y + sp * B.olha, alvo.z + B.olhaAlto + sobe], fov: B.fov })
    }
    return this.comZoom(this.camera === "tv" ? cameraDeTv(this.pista, alvo) : cameraDoAlto(this.pista, alvo, this.heli, dt))
  }

  private comZoom(o: Olhar): Olhar {
    return { ...o, fov: entre((2 * Math.atan(Math.tan(o.fov * RAD / 2) / this.zoom)) / RAD, 4, 100) }
  }

  private voar(dt: number): Olhar {
    const v = this.voo!, V = ESPECTADOR.voo, m = this.mexendo(), d = V.v * (m.turbo ? V.turbo : 1) * dt
    const cr = Math.cos(v.rumo), sr = Math.sin(v.rumo), ci = Math.cos(v.incl), si = Math.sin(v.incl), b = this.caixa
    // para a frente é para onde se olha, subindo ou descendo junto; a direita é (sen, -cos)
    v.x = entre(v.x + (cr * ci * m.frente + sr * m.lado) * d, b.x0, b.x1)
    v.y = entre(v.y + (sr * ci * m.frente - cr * m.lado) * d, b.y0, b.y1)
    const chao = this.chao(v.x, v.y, -1)
    v.z = entre(v.z + (si * m.frente + m.sobe) * d, chao + V.chao, chao + V.teto)
    return { de: [v.x, v.y, v.z], para: [v.x + cr * ci * 10, v.y + sr * ci * 10, v.z + si * 10], fov: v.fov }
  }
}
