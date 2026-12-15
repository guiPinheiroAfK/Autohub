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
import { type Pista, pontoLateral } from "./pista"
import type { NoPodio } from "./podio"
import type { Cena3D } from "./render3d"
import type { SomMotor } from "./som"
import type { VisualCarro } from "./visual"

export const CENAS_ANIMACAO = [
  { id: "box", nome: "Parada no box", dica: "a equipe sai, levanta o carro, troca e volta" },
  { id: "chegada", nome: "Chegada ao box no fim", dica: "a equipe do vencedor recebe o carro" },
  { id: "bandeira", nome: "Bandeirada", dica: "o fiscal agita a bandeira na linha" },
  { id: "torcida", nome: "Torcida", dica: "levanta quando o carro passa" },
  { id: "festa", nome: "Torcida na festa", dica: "a arquibancada comemora o fim da prova" },
  { id: "podio", nome: "Pódio", dica: "papel picado e os braços erguidos" },
] as const

/** s de cada volta da cena de parada no box: chega, troca, sai e espera. */
const BOX = { chega: 4, troca: 3.2, sai: 4, espera: 1.5, de: 40, kmh: 80 }

const i0 = (p: Pista, s: number) => ((Math.round(s / (p.comprimento / p.n)) % p.n) + p.n) % p.n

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
    this.top = [{ nome: "VOCÊ", def, visual }, { nome: "ROCHA", def, visual }, { nome: "KATO", def, visual }]
    this.trocar(0)
  }

  /** Vai para a cena `k` (dá a volta nas pontas) e começa do zero. */
  trocar(k: number) {
    const n = CENAS_ANIMACAO.length
    this.cena = ((k % n) + n) % n
    this.t = 0
    if (CENAS_ANIMACAO[this.cena].id === "podio") this.c3.mostrarPodio(this.top)
    else this.c3.esconderPodio()
  }

  /** O carro andando pela pista em `s` (m), `lado` m do meio, a `v` m/s. */
  private por(s: number, lado: number, v: number) {
    const p = this.p, i = i0(p, s), q = pontoLateral(p, i, lado), c = this.carro
    c.x = q.x; c.y = q.y; c.psi = p.rumo[i]; c.vx = v; c.vy = 0; c.r = 0
    return i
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
    if (id === "box") {
      const B = BOX, ciclo = B.chega + B.troca + B.sai + B.espera, u = this.t % ciclo, v0 = B.kmh / 3.6
      let s: number, v: number, fase: FaseNoBox
      if (u < B.chega) {
        // freia por igual até parar na vaga
        const f = u / B.chega
        s = vaga - B.de * (1 - f) * (1 - f); v = (2 * B.de / B.chega) * (1 - f); fase = "vem"
      } else if (u < B.chega + B.troca) { s = vaga; v = 0; fase = "troca" } else {
        const f = Math.min(1, (u - B.chega - B.troca) / B.sai)
        s = vaga + 0.5 * v0 * B.sai * f * f; v = v0 * f; fase = "sai"
      }
      i = this.por(s, lado, v)
      this.lista.push({ quem: -1, x: c.x, y: c.y, psi: c.psi, a: c.def.a, b: c.def.b, vaga, fase })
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
    this.c3.olharDe = olhar
    this.c3.desenharRivais([], dt)
    this.c3.desenharBox(this.lista, bandeira, dt)
    this.c3.desenhar(c, false, null, dt, i)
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
    this.c3.olharDe = null
    this.c3.esconderPodio()
  }
}
