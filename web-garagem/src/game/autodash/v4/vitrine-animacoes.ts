// AutoDash V4 — a vitrine das animações (dono, 15/12: "consegue criar um atalho para eu ver
// todas as animações novas? Que aí nós vamos cuidando dos detalhes").
//
// F8 numa corrida (pista com boxes) para o jogo e abre a vitrine: cada cena repete sozinha, com
// a câmera parada no lugar certo, para olhar com calma. ← e → (ou 1 a 6) trocam de cena; F8 ou
// Esc voltam para a corrida do ponto em que ela parou. O carro da vitrine é uma cópia: a física
// da corrida não é tocada.
import { type Carro, type CarroDef, novoCarro } from "./carro"
import type { Olhar } from "./camera-replay"
import type { CarroNoBox, FaseNoBox } from "./equipe3d"
import { EQUIPE } from "./equipe3d"
import { PIT, faixaTrabalho } from "./pit"
import { type Dano, novoDano } from "./dano"
import { type PlanoDaParada, concluirParada, planoDaParada } from "./oficina"
import { type Pista, pontoLateral } from "./pista"
import { lerPiloto } from "./traje"
import type { NoPodio } from "./podio"
import type { Cena3D } from "./render3d"
import type { SomMotor } from "./som"
import { OuvidoDaCamera } from "./som-de-fora"
import type { VisualCarro } from "./visual"

export const CENAS_ANIMACAO = [
  { id: "box", nome: "Parada: arrumar tudo", dica: "frente, lateral, traseira e por fim os pneus" },
  { id: "pneus", nome: "Parada: só pneus", dica: "a roda torta sai e a nova entra; a lataria fica" },
  { id: "chegada", nome: "Chegada ao box no fim", dica: "a equipe do vencedor recebe o carro" },
  { id: "bandeira", nome: "Bandeirada", dica: "o fiscal agita a bandeira na linha" },
  { id: "torcida", nome: "Torcida", dica: "levanta quando o carro passa" },
  { id: "festa", nome: "Torcida na festa", dica: "a arquibancada comemora o fim da prova" },
  { id: "podio", nome: "Pódio", dica: "papel picado e os braços erguidos" },
] as const

/**
 * A cena da parada: o carro vem no limitador (80 km/h) por `antes` s, freia por igual até a vaga
 * em `freia` s, a equipe faz o serviço, ele sai acelerando por `sai` s e a cena espera `espera` s.
 */
const BOX = { antes: 1.5, freia: 2.8, sai: 4, espera: 1.5, kmh: PIT.limite }

const i0 = (p: Pista, s: number) => ((Math.round(s / (p.comprimento / p.n)) % p.n) + p.n) % p.n

/** O carro batido de cada parada: a frente e o lado esquerdo amassados, a traseira de leve e a roda da frente esquerda torta e furada. */
function bater(d: Dano, pneus: boolean) {
  Object.assign(d, novoDano())
  if (!pneus) { d.frente = 0.35; d.esquerda = 0.45; d.traseira = 0.15 }
  d.rodas[0] = 0.6; d.furos[0] = true
}

export class VitrineAnimacoes {
  cena = 0
  private t = 0
  readonly carro: Carro
  private lista: CarroNoBox[] = []
  private p: Pista
  private c3: Cena3D
  private som: SomMotor | null
  private top: NoPodio[]

  constructor(p: Pista, c3: Cena3D, def: CarroDef, visual: VisualCarro, som: SomMotor | null) {
    this.p = p; this.c3 = c3; this.som = som
    this.carro = novoCarro(def)
    this.top = [{ nome: "VOCÊ", def, visual, piloto: lerPiloto() }, { nome: "ROCHA", def, visual }, { nome: "KATO", def, visual }]
    this.trocar(0)
  }

  /** A parada da cena (o carro batido de propósito) e o último ciclo em que ele foi batido. */
  private plano: PlanoDaParada | null = null
  private ciclo = -1
  private ouvido = new OuvidoDaCamera()
  private consertou = false

  /** Vai para a cena `k` (dá a volta nas pontas) e começa do zero. */
  trocar(k: number) {
    const n = CENAS_ANIMACAO.length
    this.cena = ((k % n) + n) % n
    this.t = 0
    this.ciclo = -1
    if (CENAS_ANIMACAO[this.cena].id === "podio") this.c3.mostrarPodio(this.top)
    else this.c3.esconderPodio()
  }

  /**
   * O carro andando pela pista em `s` (m), `lado` m do meio, a `v` m/s. Entre os pontos da pista
   * (1 m um do outro) a pose é interpolada: preso neles o carro andava aos pulos (dono, 15/12: "o
   * carro fica travando, ele tinha que andar igual o carro corre normalmente").
   */
  private por(s: number, lado: number, v: number) {
    const p = this.p, passo = p.comprimento / p.n, f = s / passo - Math.floor(s / passo)
    const i = i0(p, Math.floor(s / passo) * passo), j = (i + 1) % p.n
    const a = pontoLateral(p, i, lado), b = pontoLateral(p, j, lado), c = this.carro
    c.x = a.x + (b.x - a.x) * f; c.y = a.y + (b.y - a.y) * f
    c.psi = p.rumo[i] + Math.atan2(Math.sin(p.rumo[j] - p.rumo[i]), Math.cos(p.rumo[j] - p.rumo[i])) * f
    c.vx = v; c.vy = 0; c.r = 0
    return f < 0.5 ? i : j
  }

  /** Um quadro da vitrine; devolve o índice da pista do carro. */
  quadro(dt: number, hud: CanvasRenderingContext2D) {
    const p = this.p, pit = p.pit!, id = CENAS_ANIMACAO[this.cena].id, c = this.carro
    // o mesmo passo que a cena usa (render3d limita a 1/30 s): num quadro lento a vitrine fica
    // mais lenta, mas a equipe e o carro seguem juntos
    dt = Math.min(dt, 1 / 30)
    this.t += dt
    this.lista.length = 0
    let i = 0, olhar: Olhar | null = null, bandeira = false
    const vaga = pit.box - PIT.vaga, lado = faixaTrabalho(p, pit)
    const daVaga = (frente: number, fora: number, alto: number, mira = 0.6): Olhar => {
      const j = i0(p, vaga + frente), q = pontoLateral(p, j, lado - pit.lado * fora), m = pontoLateral(p, i0(p, vaga), lado)
      return { de: [q.x, q.y, p.z[j] + alto], para: [m.x, m.y, p.z[j] + mira], fov: 50 }
    }
    if (id === "box" || id === "pneus") {
      // o carro batido do jeito da cena; a parada é a que o jogo faria com ele
      const B = BOX, v0 = B.kmh / 3.6, freia = (v0 * B.freia) / 2
      if (this.ciclo < 0 || !this.plano) {
        if (!c.dano) c.dano = novoDano()
        bater(c.dano, id === "pneus")
        this.plano = planoDaParada(true, c.dano, id === "pneus" ? "pneus" : "tudo")
      }
      const troca = this.plano.total, chega = B.antes + B.freia, ciclo = chega + troca + B.sai + B.espera
      const n = Math.floor(this.t / ciclo), u = this.t - n * ciclo
      // a cada volta da cena o carro chega batido de novo
      if (n !== this.ciclo) { this.ciclo = n; this.consertou = false; bater(c.dano!, id === "pneus") }
      let s: number, v: number, fase: FaseNoBox, feito = 0
      if (u < B.antes) { s = vaga - freia - v0 * (B.antes - u); v = v0; fase = "vem" } else if (u < chega) {
        // freia por igual até parar na vaga
        const f = (u - B.antes) / B.freia
        s = vaga - freia * (1 - f) * (1 - f); v = v0 * (1 - f); fase = "vem"
      } else if (u < chega + troca) { s = vaga; v = 0; fase = "troca"; feito = u - chega } else {
        // pronto: o carro sai consertado como a equipe deixou
        if (!this.consertou) { concluirParada(this.plano, c.dano); this.consertou = true }
        const f = Math.min(1, (u - chega - troca) / B.sai)
        s = vaga + 0.5 * v0 * B.sai * f * f; v = v0 * f; fase = "sai"
      }
      i = this.por(s, lado, v)
      this.lista.push({ quem: -1, x: c.x, y: c.y, psi: c.psi, a: c.def.a, b: c.def.b, vaga, fase, plano: fase === "troca" ? this.plano : null, feito })
      olhar = daVaga(-9, 5.5, 3.2)
    } else if (id === "chegada") {
      i = this.por(vaga, lado, 0)
      this.lista.push({ quem: -1, x: c.x, y: c.y, psi: c.psi, a: c.def.a, b: c.def.b, vaga, fase: "fica", venceu: true })
      // a câmera dá a volta devagar
      const a = this.t * 0.25, m = pontoLateral(p, i, lado)
      olhar = { de: [m.x + Math.cos(a) * 9, m.y + Math.sin(a) * 9, p.z[i] + 3.5], para: [m.x, m.y, p.z[i] + 0.8], fov: 50 }
    } else if (id === "bandeira" || id === "torcida" || id === "festa") {
      // uma volta curta pela reta: o carro passa pela linha a 180 km/h e some de novo
      const v = 50, s = ((this.t * v) % 500) - 250
      i = this.por(s, 0, v)
      bandeira = id === "bandeira" || id === "festa"
      if (id === "bandeira") {
        const j = i0(p, -EQUIPE.antesDaLinha - 20), q = pontoLateral(p, j, pit.lado * (p.meia - 1)), f = pontoLateral(p, i0(p, -EQUIPE.antesDaLinha), -pit.lado * (p.muro + 0.7))
        olhar = { de: [q.x, q.y, p.z[j] + 2.2], para: [f.x, f.y, p.z[j] + 3], fov: 38 }
      } else {
        // de frente para a arquibancada da reta, do outro lado da pista
        const j = i0(p, 10), q = pontoLateral(p, j, -(p.meia + 1)), f = pontoLateral(p, j, p.muro + 12)
        olhar = { de: [q.x, q.y, p.z[j] + 3], para: [f.x, f.y, p.z[j] + 4], fov: 60 }
      }
    } else {
      i = this.por(-200, 0, 0) // fora da vista do pódio
    }
    if (id !== "box" && id !== "pneus" && c.dano) c.dano = undefined
    this.c3.olharDe = olhar
    this.c3.desenharRivais([], dt)
    this.c3.desenharBox(this.lista, bandeira, dt)
    this.c3.desenhar(c, false, null, dt, i)
    // o ouvido na câmera da cena: na torcida e na bandeirada o carro chega, passa e vai embora
    if (this.som) { this.ouvido.daCamera(this.c3.camera, dt); this.som.ouvir(this.ouvido.de(c)) }
    this.som?.atualizar(c, { gas: c.vx > 1 ? 0.6 : 0, zebra: 0, grama: 0, brita: 0, impacto: 0, raspa: 0, ar: c.vx })
    this.letreiro(hud)
    return i
  }

  /** O nome da cena e as teclas, no alto da tela. */
  private letreiro(x: CanvasRenderingContext2D) {
    const W = x.canvas.width, H = x.canvas.height, k = this.cena, c = CENAS_ANIMACAO[k], e = Math.max(1, H / 720)
    x.clearRect(0, 0, W, H)
    x.fillStyle = "rgba(10,12,16,0.72)"; x.fillRect(16 * e, 16 * e, 470 * e, 92 * e)
    x.fillStyle = "#f4f4f4"; x.font = `800 ${22 * e}px system-ui, sans-serif`; x.textBaseline = "top"
    x.fillText(`${k + 1}/${CENAS_ANIMACAO.length} · ${c.nome}`, 30 * e, 26 * e)
    x.fillStyle = "#c7ccd4"; x.font = `500 ${15 * e}px system-ui, sans-serif`
    x.fillText(c.dica, 30 * e, 56 * e)
    x.fillText("← → troca de cena · F8 ou Esc volta para a corrida", 30 * e, 80 * e)
  }

  sair() {
    this.som?.ouvir(null)
    this.c3.olharDe = null
    this.c3.esconderPodio()
  }
}
