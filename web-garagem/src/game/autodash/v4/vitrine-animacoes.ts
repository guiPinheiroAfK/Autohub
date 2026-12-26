// AutoDash V4 — a vitrine das animações (dono, 15/12: "consegue criar um atalho para eu ver
// todas as animações novas? Que aí nós vamos cuidando dos detalhes").
//
// F8 numa corrida (pista com boxes) para o jogo e abre a vitrine: cada cena repete sozinha, com
// a câmera parada no lugar certo, para olhar com calma. ← e → (ou 1 a 9) trocam de cena; F8 ou
// Esc voltam para a corrida do ponto em que ela parou. O carro da vitrine é uma cópia: a física
// da corrida não é tocada.
import { type Carro, type CarroDef, type Comando, HZ, novoCarro } from "./carro"
import { kmhNoCorte } from "./motor"
import { vDeCapotar } from "./capotar"
import { DETALHES, trechosDaSalsicha } from "./detalhes3d"
import { type Mundo, novoMundo, passoMundo } from "./mundo"
import { giroDoCarro } from "./volante"
import { type Olhar, lente } from "./camera-replay"
import type { CarroNoBox, FaseNoBox } from "./equipe3d"
import { EQUIPE } from "./equipe3d"
import { PIT, faixaTrabalho } from "./pit"
import { type Dano, novoDano } from "./dano"
import { type PlanoDaParada, concluirParada, litrosPostos, planoDaParada } from "./oficina"
import { textoDoAbastecimento } from "./hud-pneus"
import { type Pista, pontoLateral, projetar } from "./pista"
import { lerPiloto } from "./traje"
import { LARGADA } from "./largada"
import type { NoPodio } from "./podio"
import { NOME_ETAPA, cerimoniaAtiva } from "./fim-de-corrida"
import { tocarDoFim } from "./som-champanhe"
import type { Cena3D } from "./render3d"
import type { SomMotor } from "./som"
import { OuvidoDaCamera } from "./som-de-fora"
import type { VisualCarro } from "./visual"

export const CENAS_ANIMACAO = [
  { id: "box", nome: "Parada: arrumar tudo", dica: "o macaco de alavanca levanta, frente, lateral, traseira, pneus e o semáforo verde" },
  { id: "pneus", nome: "Parada: só pneus", dica: "a roda torta sai e a nova entra; a lataria fica" },
  { id: "abastece", nome: "Parada com abastecimento", dica: "a mangueira encaixa na boca do tanque e os litros sobem junto com a troca de pneus" },
  { id: "chegada", nome: "Chegada ao box no fim", dica: "a equipe do vencedor recebe o carro" },
  { id: "bandeira", nome: "Bandeirada", dica: "o fiscal agita a bandeira na linha" },
  { id: "torcida", nome: "Torcida", dica: "levanta quando o carro passa" },
  { id: "festa", nome: "Torcida na festa", dica: "a arquibancada comemora o fim da prova" },
  { id: "podio", nome: "Pódio", dica: "troféu erguido, a garrafa chacoalha e estoura o champanhe, papel picado" },
  // estudo 22, frente 7 (fim-de-corrida.ts): a cerimônia de verdade, repetindo
  { id: "champanhe", nome: "Champanhe no pódio", dica: "os troféus entregues, o vencedor chacoalha, a rolha voa e o jato cai em arco nos outros" },
  { id: "fim", nome: "Fim de corrida inteiro", dica: "a volta de desaceleração na TV, a fila no parque fechado, a festa da equipe e o pódio" },
  { id: "capotar", nome: "Capotagem", dica: "escorrega de lado, tropeça na salsicha e rola (física de verdade)" },
  { id: "volante", nome: "Volante no cockpit", dica: "gira como um volante de verdade: rua 900°, GT 540°, protótipo 360°" },
  { id: "piloto", nome: "Piloto ao volante", dica: "braços no aro, troca de pegada no grampo, mão no câmbio e a cabeça na tangência" },
  { id: "largada", nome: "Largada", dica: "as cinco luzes acendem e o pessoal sai da grade antes de apagarem" },
  { id: "batida", nome: "Batida no muro", dica: "lascas e cacos quicam no asfalto, faísca e a fumaça do motor" },
  { id: "rival", nome: "Batida de rival", dica: "um rival a 90 km/h pega o muro: lascas na cor dele e faísca (o tranco que o jogo vê)" },
  { id: "freio", nome: "Freio quente", dica: "de 250 a 70 km/h: o disco da frente passa de 500 °C e brilha" },
  { id: "alavanca", nome: "Sequencial na alavanca", dica: "de dentro: puxa para trás sobe, empurra para a frente reduz; na freada a mão fica na alavanca" },
  { id: "borboleta", nome: "Borboleta no volante", dica: "de dentro: a direita sobe, a esquerda reduz; as borboletas giram com o volante" },
  // estudo 22, frente 6 (molhado3d.ts): de noite e na chuva por cima de qualquer prova
  { id: "chuva", nome: "Chuva de verdade", dica: "de dentro: as gotas descem, sobem com a velocidade e o limpador varre; de fora: os faróis atravessam a chuva no asfalto molhado" },
] as const

/** Os ciclos das cenas novas (s): a largada (luzes a cada LARGADA.intervalo), a batida e a freada. */
export const CENAS_NOVAS = { largada: 9, batida: 6, bateEm: 1.2, freio: { acelera: 2.5, freia: 2.6, de: 250 / 3.6, ate: 70 / 3.6 } }

/**
 * A batida do rival (estudo 21): antes, 25 m/s rente ao muro; no toque, a frente cai a `frente`
 * m/s e ele ganha `quica` m/s para longe do muro (o salto de velocidade que render3d vê como
 * batida), e os dois somem no atrito em `frear` m/s² e `endireita` m/s².
 */
export const BATIDA_RIVAL = { antes: 25, frente: 10, quica: 10, frear: 4, endireita: 6 }

/**
 * As cenas da troca de marcha de dentro (troca3d.ts): acelera de `de` a `ate` em `acelera` s
 * (as subidas, uma a uma), freia forte em `freia` s (as reduções em sequência) e roda `roda` s.
 */
export const CENAS_TROCA = { acelera: 6, freia: 1.8, roda: 1.5, de: 50 / 3.6, ate: 190 / 3.6 }
/** As cenas vistas do banco (câmera 3). */
const DE_DENTRO = new Set(["volante", "alavanca", "borboleta", "chuva"])

/**
 * A cena da chuva (estudo 22, frente 6): `dentro` s no banco (parado por `parado` s, depois
 * arrancando até `kmh`) e `fora` s olhando da beira da pista, a `alto` m, o carro passar a `passa`
 * km/h; a câmera fica `antes` m depois do começo da passagem.
 */
export const CHUVA_VITRINE = { dentro: 10, parado: 2.5, kmh: 130, fora: 8, passa: 95, alto: 1.1, antes: 110 }

/** O carro solto: a capotagem é só a física (capotar.ts). */
const SOLTO: Comando = { volante: 0, angulo: 0, gas: 0, freio: 0, mao: false }
/** A capotagem repete a cada `ciclo` s; o carro chega de lado a `folga` vezes a velocidade que capota. */
const CAPOTA = { ciclo: 7, folga: 1.3, frente: 12 }

/**
 * A cena da parada: o carro vem no limitador (80 km/h) por `antes` s, freia por igual até a vaga
 * em `freia` s, a equipe faz o serviço, ele sai acelerando por `sai` s e a cena espera `espera` s.
 */
const BOX = { antes: 1.5, freia: 2.8, sai: 4, espera: 1.5, kmh: PIT.limite }
/** O tanque da cena do abastecimento (dono, 24/12: "o número subindo"): de 11,4 até 26,2 L. */
export const ABASTECE_VITRINE = { de: 11.4, ate: 26.2 }

/**
 * A câmera da chegada: m do carro (no máximo), m antes da mureta, altura, meia abertura do arco
 * (rad, a partir de olhar de lado) e a rapidez do vai e vem (rad/s).
 */
export const CHEGADA = { raio: 9, folga: 0.8, alto: 3.5, arco: 1.2, vel: 0.25 }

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

  constructor(p: Pista, c3: Cena3D, def: CarroDef, visual: VisualCarro, som: SomMotor | null, cena?: string) {
    this.p = p; this.c3 = c3; this.som = som
    this.carro = novoCarro(def)
    this.def = def
    this.modoAntes = c3.modoCamera
    this.top = [{ nome: "VOCÊ", def, visual, piloto: lerPiloto() }, { nome: "ROCHA", def, visual }, { nome: "KATO", def, visual }]
    // o tour das novidades (tour.ts) abre direto numa cena; sem id (ou desconhecido), a primeira
    this.trocar(Math.max(0, CENAS_ANIMACAO.findIndex((c) => c.id === cena)))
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
    this.mundo = null
    // a câmera de dentro esconde a carroceria: nas outras cenas, quem estava no cockpit vê de trás
    const idCena = CENAS_ANIMACAO[this.cena].id
    this.c3.modoCamera = DE_DENTRO.has(idCena) ? 3 : this.modoAntes === 3 ? 0 : this.modoAntes
    this.c3.volanteNaMao = null
    this.c3.trocaForcada = idCena === "alavanca" ? "alavanca" : idCena === "borboleta" ? "borboleta" : null
    this.uAntes = 0
    this.carro.cambio.manual = false
    if (CENAS_ANIMACAO[this.cena].id === "largada") this.c3.reiniciarGrade()
    if (CENAS_ANIMACAO[this.cena].id !== "largada") this.c3.luzesLargada(0)
    if (idCena === "podio") this.c3.mostrarPodio(this.top)
    else if (idCena === "champanhe" || idCena === "fim") this.c3.mostrarPodio(this.top, { desde: idCena === "fim" ? "chegada" : "podio", repete: true })
    else this.c3.esconderPodio()
    this.c3.chuvaDeVitrine?.(idCena === "chuva")
  }

  /**
   * O carro andando pela pista em `s` (m), `lado` m do meio, a `v` m/s. Entre os pontos da pista
   * (1 m um do outro) a pose é interpolada: preso neles o carro andava aos pulos (dono, 15/12: "o
   * carro fica travando, ele tinha que andar igual o carro corre normalmente").
   */
  private por(s: number, lado: number, v: number, c = this.carro) {
    const p = this.p, passo = p.comprimento / p.n, f = s / passo - Math.floor(s / passo)
    const i = i0(p, Math.floor(s / passo) * passo), j = (i + 1) % p.n
    const a = pontoLateral(p, i, lado), b = pontoLateral(p, j, lado)
    c.x = a.x + (b.x - a.x) * f; c.y = a.y + (b.y - a.y) * f
    c.psi = p.rumo[i] + Math.atan2(Math.sin(p.rumo[j] - p.rumo[i]), Math.cos(p.rumo[j] - p.rumo[i])) * f
    c.vx = v; c.vy = 0; c.r = 0
    // o giro da marcha em que um piloto estaria nessa velocidade: sem isso, o motor passava a
    // 180 km/h em marcha lenta (dono, 16/12: "não consegui ouvir o som do carro")
    const m = c.def.motor, kmh = v * 3.6, g = m.marchas.findIndex((x) => x * 0.95 > kmh)
    const marcha = g < 0 ? m.marchas.length : g + 1
    c.cambio.marcha = marcha; c.cambio.rpm = Math.max(m.rpmLenta, (m.rpmCorte * kmh) / kmhNoCorte(m, marcha))
    return f < 0.5 ? i : j
  }

  private def: CarroDef
  private modoAntes: number
  /** O carro do rival da cena "rival" (desenhado no lugar do 1º rival da prova) e se ele ficou na tela. */
  private rival: Carro | null = null
  private rivalNaTela = false
  /** A capotagem: um mundo só dela, com o carro escorregando para a salsicha. */
  private mundo: Mundo | null = null
  private sobra = 0
  private onde = 0
  /** O tempo do ciclo no quadro anterior (para saber quando ele recomeça) e o metro da freada. */
  private uAntes = 0
  private sFreio = 0

  /** Põe o carro por dentro da curva, de lado para a salsicha, rápido o bastante para capotar. */
  private montarCapotagem(): boolean {
    const p = this.p, t = trechosDaSalsicha(p)[0]
    if (!t) return false
    const i = (t.ini + (t.fim - t.ini) / 2) | 0, w = novoMundo(p, this.def), c = w.carro
    const q = pontoLateral(p, i, t.lado * (p.meia - 0.2))
    c.x = q.x; c.y = q.y; c.psi = p.rumo[i]; c.vx = CAPOTA.frente
    c.vy = t.lado * Math.max(18, vDeCapotar(c, DETALHES.salsicha.alto, false) * CAPOTA.folga)
    w.proj = projetar(p, c.x, c.y, i)
    this.mundo = w; this.sobra = 0; this.onde = i
    return true
  }

  /** Fora da cena "rival": o rival que ela pôs no muro vai para longe (a corrida o devolve ao lugar). */
  private semRival(dt: number) {
    if (this.rivalNaTela && this.rival) { this.c3.desenharRivais([this.rival], dt, [this.por(-200, 0, 0, this.rival)]); this.rivalNaTela = false }
    else this.c3.desenharRivais([], dt)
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
    let extra = ""
    if (id === "box" || id === "pneus" || id === "abastece") {
      // o carro batido do jeito da cena; a parada é a que o jogo faria com ele
      const B = BOX, v0 = B.kmh / 3.6, freia = (v0 * B.freia) / 2
      if (this.ciclo < 0 || !this.plano) {
        if (!c.dano) c.dano = novoDano()
        bater(c.dano, id !== "box")
        const A = ABASTECE_VITRINE
        this.plano = planoDaParada(true, c.dano, id === "box" ? "tudo" : "pneus", id === "abastece" ? A.ate - A.de : 0)
      }
      const troca = this.plano.total, chega = B.antes + B.freia, ciclo = chega + troca + B.sai + B.espera
      const n = Math.floor(this.t / ciclo), u = this.t - n * ciclo
      // a cada volta da cena o carro chega batido de novo
      if (n !== this.ciclo) { this.ciclo = n; this.consertou = false; bater(c.dano!, id !== "box") }
      let s: number, v: number, fase: FaseNoBox, feito = 0
      if (u < B.antes) { s = vaga - freia - v0 * (B.antes - u); v = v0; fase = "vem" } else if (u < chega) {
        // freia por igual até parar na vaga
        const f = (u - B.antes) / B.freia
        s = vaga - freia * (1 - f) * (1 - f); v = v0 * (1 - f); fase = "vem"
      } else if (u < chega + troca) { s = vaga; v = 0; fase = "troca"; feito = u - chega } else {
        // pronto: o carro sai consertado como a equipe deixou
        if (!this.consertou) { concluirParada(this.plano, c.dano); this.consertou = true }
        // acelera até o limitador e segue nele: antes parava a 44 m, no meio do quadro, e na volta
        // seguinte sumia de lá
        const d = u - chega - troca, f = Math.min(1, d / B.sai)
        s = vaga + 0.5 * v0 * B.sai * f * f + v0 * Math.max(0, d - B.sai); v = v0 * f; fase = "sai"
      }
      i = this.por(s, lado, v)
      const abastece = id === "abastece"
      this.lista.push({ quem: -1, x: c.x, y: c.y, psi: c.psi, a: c.def.a, b: c.def.b, vaga, fase, plano: fase === "troca" ? this.plano : null, feito, abastece, carro: c.def.id, largura: c.def.largura })
      // os litros subindo como no HUD da corrida (hud-pneus.ts)
      if (abastece && this.plano.litros) {
        const posto = fase === "vem" ? 0 : fase === "troca" ? litrosPostos(this.plano, feito) : this.plano.litros
        extra = textoDoAbastecimento(ABASTECE_VITRINE.de, posto, this.plano.litros)
      }
      olhar = daVaga(-9, 5.5, 3.2)
    } else if (id === "chegada") {
      i = this.por(vaga, lado, 0)
      this.lista.push({ quem: -1, x: c.x, y: c.y, psi: c.psi, a: c.def.a, b: c.def.b, vaga, fase: "fica", venceu: true })
      olhar = this.voltaNaChegada(i, lado)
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
    } else if (id === "capotar") {
      if ((!this.mundo || this.t > CAPOTA.ciclo) && this.montarCapotagem()) this.t = 0
      const w = this.mundo
      if (w) {
        this.sobra += dt
        for (; this.sobra >= 1 / HZ; this.sobra -= 1 / HZ) passoMundo(w, SOLTO)
        // a câmera no alto, por fora da curva e uns 10 m antes, virando para seguir o carro (baixa,
        // ela olhava através da tela do muro de dentro)
        const k = this.onde, a = i0(p, k * (p.comprimento / p.n) - 10), t = trechosDaSalsicha(p)[0], cc = w.carro
        const q = pontoLateral(p, a, -t.lado * (p.meia + 2)), z = p.z[w.proj.i] + 0.6
        olhar = { de: [q.x, q.y, p.z[a] + 7], para: [cc.x, cc.y, z], fov: lente(Math.hypot(cc.x - q.x, cc.y - q.y, 7), 10) }
        this.c3.olharDe = olhar
        this.semRival(dt)
        this.c3.desenharBox([], false, dt)
        this.c3.desenhar(w.carro, false, null, dt, w.proj.i)
        const k3 = w.carro.capota
        this.letreiro(hud, k3 ? (k3.parado ? "parou" : `rolando · ${k3.batidas} quinas bateram`) : "chegando de lado")
        return w.proj.i
      }
      i = this.por(0, 0, 0)
    } else if (id === "volante") {
      // no banco, numa volta pela pista: o volante gira o ângulo de verdade (roda × relação)
      // começa 80 m antes da curva mais fechada da pista
      let fechada = 0
      for (let k = 0; k < p.n; k++) if (Math.abs(p.k[k]) > Math.abs(p.k[fechada])) fechada = k
      const v = 18, s = (fechada * (p.comprimento / p.n) - 80 + this.t * v) % p.comprimento
      i = this.por(s, 0, v)
      const d = c.def, L = d.a + d.b
      // as rodas viram na rapidez da caixa de direção (2,6 rad/s, carro.ts), não de estalo
      const alvo = Math.max(-d.esterco, Math.min(d.esterco, Math.atan(L * p.k[i])))
      c.delta += Math.max(-2.6 * dt, Math.min(2.6 * dt, alvo - c.delta))
      this.c3.volanteNaMao = (c.delta / d.esterco) * giroDoCarro(d) / 2
    } else if (id === "piloto") {
      // na curva mais fechada, devagar e mudando de velocidade (o câmbio troca), vista da janela
      let fechada = 0
      for (let k = 0; k < p.n; k++) if (Math.abs(p.k[k]) > Math.abs(p.k[fechada])) fechada = k
      const v = 14 + 7 * Math.sin(this.t * 0.9), s = (fechada * (p.comprimento / p.n) - 60 + this.t * 16) % p.comprimento
      i = this.por(s, 0, v)
      c.cambio.manual = true
      const d = c.def, L = d.a + d.b, alvo = Math.max(-d.esterco, Math.min(d.esterco, Math.atan(L * p.k[i])))
      c.delta += Math.max(-2.6 * dt, Math.min(2.6 * dt, alvo - c.delta))
      c.ay = v * v * p.k[i]; c.ax = 2 * 7 * 0.9 * Math.cos(this.t * 0.9)
      this.c3.volanteNaMao = (c.delta / d.esterco) * giroDoCarro(d) / 2
      // a câmera do lado do piloto (a esquerda do carro), um pouco à frente, na altura da janela
      const cp = Math.cos(c.psi), sp = Math.sin(c.psi), z = p.z[i]
      olhar = { de: [c.x + cp * 1.2 - sp * 2.6, c.y + sp * 1.2 + cp * 2.6, z + 1.45], para: [c.x + cp * 0.2 - sp * 0.3, c.y + sp * 0.2 + cp * 0.3, z + 0.95], fov: 45 }
      extra = `volante ${Math.round((this.c3.volanteNaMao ?? 0) * 180 / Math.PI)}° · ${c.cambio.marcha}ª`
    } else if (id === "alavanca" || id === "borboleta") {
      // do banco: acelera trocando para cima, freia forte reduzindo em sequência e roda; o
      // volante segue a pista (o jeito da troca é forçado pela cena: c3.trocaForcada)
      const T = CENAS_TROCA, u = this.t % (T.acelera + T.freia + T.roda)
      const v = u < T.acelera ? T.de + (T.ate - T.de) * (u / T.acelera) : u < T.acelera + T.freia ? T.ate + (T.de - T.ate) * ((u - T.acelera) / T.freia) : T.de
      this.sFreio += v * dt
      i = this.por(this.sFreio % p.comprimento, 0, v)
      c.ax = u < T.acelera ? (T.ate - T.de) / T.acelera : u < T.acelera + T.freia ? -(T.ate - T.de) / T.freia : 0
      c.ay = v * v * p.k[i]
      const d = c.def, L = d.a + d.b, alvo = Math.max(-d.esterco, Math.min(d.esterco, Math.atan(L * p.k[i])))
      c.delta += Math.max(-2.6 * dt, Math.min(2.6 * dt, alvo - c.delta))
      this.c3.volanteNaMao = (c.delta / d.esterco) * giroDoCarro(d) / 2
      extra = `${c.cambio.marcha}ª · ${Math.round(v * 3.6)} km/h · ${u < T.acelera ? "subindo" : u < T.acelera + T.freia ? "freando e reduzindo" : "rodando"}`
    } else if (id === "largada") {
      // o carro no grid; as luzes acendem a cada LARGADA.intervalo, apagam e ele sai
      const N = CENAS_NOVAS, u = this.t % N.largada
      if (u < this.uAntes) this.c3.reiniciarGrade()
      this.uAntes = u
      const acesas = Math.min(LARGADA.luzes, Math.floor(u / LARGADA.intervalo)), apaga = LARGADA.luzes * LARGADA.intervalo + 0.8
      this.c3.luzesLargada(u < apaga ? acesas : 0)
      const d = Math.max(0, u - apaga), v = Math.min(40, 6 * d)
      i = this.por(-12 + 3 * d * d, 0, v)
      const j = i0(p, 14), q = pontoLateral(p, j, p.meia - 1.5)
      olhar = { de: [q.x, q.y, p.z[j] + 2.4], para: [c.x, c.y, p.z[j] + 0.8], fov: 55 }
      extra = u < apaga ? `${acesas} luz${acesas === 1 ? "" : "es"}` : "apagou: vai!"
    } else if (id === "batida") {
      // a 90 km/h rente ao muro; a lateral pega nele, solta peças e o carro perde velocidade
      const N = CENAS_NOVAS, u = this.t % N.batida, lado = p.pit ? -p.pit.lado : 1
      if (u < this.uAntes) { c.dano = undefined; this.c3.limparDestrocos() }
      const bateu = u >= N.bateEm
      if (bateu && this.uAntes < N.bateEm) {
        if (!c.dano) c.dano = novoDano()
        c.dano.frente = 0.5; c.dano[lado > 0 ? "esquerda" : "direita"] = 0.6
        const m = pontoLateral(p, i0(p, 120 + 25 * N.bateEm), lado * p.muro)
        this.c3.sentir(0, 0, 22, undefined, 0, 8, { x: m.x, y: m.y })
      }
      this.uAntes = u
      const v = bateu ? Math.max(0, 25 - 9 * (u - N.bateEm)) : 25
      const s = 120 + (bateu ? 25 * N.bateEm + 25 * (u - N.bateEm) - 4.5 * (u - N.bateEm) ** 2 : 25 * u)
      i = this.por(Math.min(s, 120 + 25 * N.bateEm + 34), lado * (p.muro - 1.1), v)
      const j = i0(p, 120 + 25 * N.bateEm - 14), q = pontoLateral(p, j, -lado * (p.meia - 1))
      olhar = { de: [q.x, q.y, p.z[j] + 3], para: [c.x, c.y, p.z[j] + 0.6], fov: 50 }
    } else if (id === "rival") {
      // o 1º rival da prova a 90 km/h rente ao muro; o toque tira a frente e o joga para longe
      // do muro (o salto de velocidade é o que render3d vê como batida, destrocos3d.ts)
      const N = CENAS_NOVAS, R = BATIDA_RIVAL, u = this.t % N.batida, lado = p.pit ? -p.pit.lado : 1
      if (!this.c3.quantosRivais) extra = "esta prova não tem rivais: abra o F8 numa corrida"
      else {
        if (u < this.uAntes) this.c3.limparDestrocos()
        this.uAntes = u
        const r = (this.rival ??= novoCarro(this.def)), du = Math.max(0, u - N.bateEm), bateu = u >= N.bateEm
        const tf = R.frente / R.frear, tl = R.quica / R.endireita, df = Math.min(du, tf), dl = Math.min(du, tl)
        const s0 = 120 + R.antes * N.bateEm, s = bateu ? s0 + R.frente * df - (R.frear / 2) * df * df : 120 + R.antes * u
        const longe = bateu ? R.quica * dl - (R.endireita / 2) * dl * dl : 0
        const ir = this.por(s, lado * (p.muro - 1.1 - longe), bateu ? Math.max(0, R.frente - R.frear * du) : R.antes, r)
        r.vy = bateu ? -lado * Math.max(0, R.quica - R.endireita * du) : 0
        r.cambio.marcha = bateu ? 1 : r.cambio.marcha
        this.c3.desenharRivais([r], dt, [ir])
        this.rivalNaTela = true
        const j = i0(p, s0 - 14), q = pontoLateral(p, j, -lado * (p.meia - 1))
        olhar = { de: [q.x, q.y, p.z[j] + 3], para: [r.x, r.y, p.z[j] + 0.6], fov: 50 }
        extra = bateu ? `bateu a ${Math.round(R.antes * 3.6)} km/h · ${Math.round(Math.hypot(r.vx, r.vy) * 3.6)} km/h agora` : `${Math.round(R.antes * 3.6)} km/h rente ao muro`
      }
      i = this.por(60, -lado * (p.meia - 1.5), 0) // o seu carro fica parado atrás da câmera
    } else if (id === "chuva") {
      // de dentro: parado as gotas descem, arrancando elas param e depois o vento as leva para cima, e o
      // limpador varre; de fora, de noite, o carro passa com os faróis atravessando a chuva
      const C = CHUVA_VITRINE, u = this.t % (C.dentro + C.fora)
      if (u < this.uAntes) this.sFreio = 0
      this.uAntes = u
      if (u < C.dentro) {
        const vmax = C.kmh / 3.6, v = Math.min(vmax, (vmax / (C.dentro - C.parado)) * Math.max(0, u - C.parado))
        this.sFreio += v * dt
        i = this.por(this.sFreio % p.comprimento, 0, v)
        c.ay = v * v * p.k[i]
        extra = `de dentro · ${Math.round(v * 3.6)} km/h · ${v < 8 ? "a água desce" : v < 22 ? "a água para" : "o vento leva a água para cima"}`
      } else {
        const v = C.passa / 3.6, s0 = 150, s = s0 - C.antes + v * (u - C.dentro)
        i = this.por(s, 0, v)
        const j = i0(p, s0), q = pontoLateral(p, j, p.meia + 1.2)
        olhar = { de: [q.x, q.y, p.z[j] + C.alto], para: [c.x, c.y, p.z[i] + 0.7], fov: 42 }
        extra = "de fora · os faróis atravessam a chuva e riscam o asfalto molhado"
      }
    } else if (id === "freio") {
      // acelera até 250 km/h e freia forte até 70: o disco esquenta na freada (freio3d.ts)
      const F = CENAS_NOVAS.freio, u = this.t % (F.acelera + F.freia)
      const freando = u >= F.acelera, f = freando ? (u - F.acelera) / F.freia : 0
      const v = freando ? F.de + (F.ate - F.de) * f : F.ate + (F.de - F.ate) * (u / F.acelera)
      this.sFreio += v * dt
      i = this.por(this.sFreio % p.comprimento, 0, v)
      c.ax = freando ? -(F.de - F.ate) / F.freia : (F.de - F.ate) / F.acelera
      const cp = Math.cos(c.psi), sp = Math.sin(c.psi), z = p.z[i], a = c.def.a
      olhar = { de: [c.x + cp * (a + 1.6) - sp * 2.2, c.y + sp * (a + 1.6) + cp * 2.2, z + 0.7], para: [c.x + cp * a - sp * 0.8, c.y + sp * a + cp * 0.8, z + 0.35], fov: 40 }
      extra = `${Math.round(v * 3.6)} km/h${freando ? " · freando" : ""}`
    } else {
      i = this.por(-200, 0, 0) // fora da vista do pódio
    }
    if (id !== "box" && id !== "pneus" && id !== "abastece" && id !== "batida" && c.dano) c.dano = undefined
    if (id !== "piloto" && id !== "freio" && id !== "alavanca" && id !== "borboleta" && id !== "chuva") { c.ay = 0; c.ax = 0 }
    this.c3.olharDe = olhar
    if (id !== "rival") this.semRival(dt)
    this.c3.desenharBox(this.lista, bandeira, dt)
    this.c3.desenhar(c, false, null, dt, i)
    // o ouvido na câmera da cena: na torcida e na bandeirada o carro chega, passa e vai embora
    if (this.som) { this.ouvido.daCamera(this.c3.camera, dt); this.som.ouvir(this.ouvido.de(c)) }
    this.som?.atualizar(c, { gas: c.vx > 1 ? 0.9 : 0, zebra: 0, grama: 0, brita: 0, impacto: 0, raspa: 0, ar: c.vx })
    // os sons da cerimônia (a rolha, o jato, a torcida), ouvidos da câmera dela
    const fim = (id === "champanhe" || id === "fim") ? cerimoniaAtiva() : null, som = this.som
    if (fim && fim.nSons) { const cam = this.c3.camera.position; if (som) fim.tirarSons((s) => tocarDoFim(som, s, cam.x, cam.z)); else fim.nSons = 0 }
    if (fim) extra = `${NOME_ETAPA[fim.etapa]} · ${fim.t.toFixed(1)} s`
    this.letreiro(hud, id === "volante" ? `volante ${Math.round((this.c3.volanteNaMao ?? 0) * 180 / Math.PI)}° · rodas ${Math.round(c.delta * 180 / Math.PI)}°` : id === "capotar" ? "esta pista não tem salsicha" : extra)
    return i
  }

  /**
   * A câmera da chegada: vai e volta devagar num arco do lado da pit lane, de trás do carro até a
   * frente dele, olhando para a garagem. Antes ela dava a volta inteira a 9 m do carro e metade
   * do tempo ficava dentro das garagens (a porta fica a ~2,2 m do carro) e passava pela tela da
   * mureta; agora o raio cabe entre o carro e a mureta (CHEGADA.folga m antes dela).
   */
  private voltaNaChegada(i: number, lado: number): Olhar {
    const p = this.p, pit = p.pit!, C = CHEGADA, m = pontoLateral(p, i, lado)
    const r = Math.min(C.raio, Math.abs(lado) - (pit.mureta + PIT.meiaMureta) - C.folga)
    const a = C.arco * Math.sin(this.t * C.vel), h = p.rumo[i], fora = -pit.lado
    // para fora (o lado da pista) e ao longo da pista
    const nx = -Math.sin(h) * fora, ny = Math.cos(h) * fora, tx = Math.cos(h), ty = Math.sin(h)
    const x = m.x + r * (Math.cos(a) * nx + Math.sin(a) * tx), y = m.y + r * (Math.cos(a) * ny + Math.sin(a) * ty)
    return { de: [x, y, p.z[i] + C.alto], para: [m.x, m.y, p.z[i] + 0.8], fov: 50 }
  }

  /** O nome da cena e as teclas, no alto da tela. */
  private letreiro(x: CanvasRenderingContext2D, extra = "") {
    const W = x.canvas.width, H = x.canvas.height, k = this.cena, c = CENAS_ANIMACAO[k], e = Math.max(1, H / 720)
    x.clearRect(0, 0, W, H)
    x.fillStyle = "rgba(10,12,16,0.72)"; x.fillRect(16 * e, 16 * e, 520 * e, (extra ? 116 : 92) * e)
    x.fillStyle = "#f4f4f4"; x.font = `800 ${22 * e}px system-ui, sans-serif`; x.textBaseline = "top"
    x.fillText(`${k + 1}/${CENAS_ANIMACAO.length} · ${c.nome}`, 30 * e, 26 * e)
    x.fillStyle = "#c7ccd4"; x.font = `500 ${15 * e}px system-ui, sans-serif`
    x.fillText(c.dica, 30 * e, 56 * e)
    x.fillText(`← → (ou 1 a ${Math.min(9, CENAS_ANIMACAO.length)}) troca de cena · F8 ou Esc volta para a corrida`, 30 * e, 80 * e)
    if (extra) { x.fillStyle = "#fbbf24"; x.fillText(extra, 30 * e, 104 * e) }
  }

  sair() {
    this.c3.chuvaDeVitrine?.(false)
    this.c3.modoCamera = this.modoAntes
    this.c3.luzesLargada(0)
    this.carro.cambio.manual = false
    this.c3.volanteNaMao = null
    this.c3.trocaForcada = null
    this.som?.ouvir(null)
    this.c3.olharDe = null
    this.c3.esconderPodio()
  }
}
