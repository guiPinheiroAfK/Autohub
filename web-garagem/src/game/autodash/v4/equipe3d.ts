// AutoDash V4 — a equipe do box e a bandeirada (dono, 15/12: "animações da pitlane +
// animações de fim da corrida").
//
// Cada garagem tem seis mecânicos, como uma parada de verdade em menor escala: um em cada roda
// e um macaco na frente e outro atrás. Eles esperam dentro da garagem; quando o carro da equipe
// vem pela pit lane, saem e esperam ao lado da vaga, fora do caminho dele (dono, 15/12: "o carro
// chega todo travado, atropela o mecânico"). Com o carro parado, os dois do macaco levantam o
// carro e ele fica em cima a parada toda; os outros fazem os serviços da parada (oficina.ts), um
// depois do outro, cada um com a sua animação (dono: "eles ficam segurando o carro e ele
// magicamente arruma"):
// - frente: a tampa do motor aberta e dois com a chave lá dentro;
// - lateral: um segura o painel novo no lugar e o outro bate com o martelo; o lado desamassa
//   aos poucos no desenho (danoNaTela);
// - traseira: os dois de trás chegam com a asa nova no alto e descem com ela até o lugar;
// - pneus: a pistola solta a porca, a roda velha sai do cubo, a nova entra (sem o dano no
//   desenho) e a pistola aperta.
// Acabou, o carro desce e eles ficam de pé até ele sair, e só então voltam para a garagem
// (andando, sem pressa). No fim da prova o carro que para na garagem é recebido pela equipe
// em volta dele, aplaudindo; a equipe do vencedor pula de braços para cima.
//
// A bandeira quadriculada: um fiscal em cima do muro, logo antes da linha, do lado oposto aos
// boxes, agita a bandeira desde que o primeiro recebe a bandeirada.
//
// Peso: os 42 mecânicos são 8 InstancedMesh (coxas, canelas, tronco, capacete, braços, viseira,
// faixas e rosto), as ferramentas 3 (pistola, chave, martelo), as peças 3 (painel, tampa, asa) e
// os pneus do chão 2: 16 chamadas. As
// matrizes só sobem para a placa de vídeo quando alguém se mexe.
import {
  BoxGeometry, CanvasTexture, CapsuleGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshPhongMaterial,
  PlaneGeometry, RingGeometry, type Scene, SphereGeometry, type BufferGeometry,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import { DANO, type Dano, ZONAS_DANO, novoDano } from "./dano"
import { pintarVertices } from "./feicao"

/** O casco do capacete dos mecânicos: preto fosco. */
const CAPACETE = 0x16171a

/** A geometria com uma cor por vértice (as botas e as luvas escuras; o resto branco, que a cor da instância tinge). */
const pintada = (g: BufferGeometry, cor: number) => { const n = g.index ? g.toNonIndexed() : g; pintarVertices(n, cor); return n }

/** A geometria branca escurecendo para baixo (de `alto` em cima a `baixo` embaixo): o volume do pano. */
function degrade(g: BufferGeometry, baixo: number, alto: number): BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g, P = n.getAttribute("position")
  n.computeBoundingBox()
  const y0 = n.boundingBox!.min.y, h = Math.max(1e-6, n.boundingBox!.max.y - y0), c = new Float32Array(P.count * 3)
  for (let k = 0; k < P.count; k++) c.fill(baixo + (alto - baixo) * ((P.getY(k) - y0) / h), 3 * k, 3 * k + 3)
  n.setAttribute("color", new Float32BufferAttribute(c, 3))
  return n
}

/** m da coxa e da canela (com a bota) dos mecânicos: em pé, o quadril fica a 0,8 m. */
const PERNA = { coxa: 0.37, canela: 0.43 }

/**
 * Uma perna: `a1` o ângulo da coxa (para a frente +), `joelho` a altura dele e `a2` o da canela;
 * `pe` quanto o pé fica à frente do quadril. Agachado (`ag`), a perna 0 põe o joelho no chão com
 * a canela deitada para trás e a 1 firma o pé com a coxa deitada; andando (`anda`, o balanço
 * da coxa), o joelho dobra na perna que vai para trás.
 */
export function pernaNaPose(quadril: number, ag: number, anda: number, lado: number) {
  const k = Math.min(1, ag * 1.4)
  const a1 = anda + (lado ? 1.45 : 0.25) * k
  const joelho = quadril - PERNA.coxa * Math.cos(a1)
  const a2 = k > 0.01 ? (joelho < PERNA.canela ? -Math.acos(Math.max(-1, joelho / PERNA.canela)) : 0) : anda < 0 ? 1.8 * anda : 0.3 * anda
  return { a1, joelho, a2, pe: PERNA.coxa * Math.sin(a1) + PERNA.canela * Math.sin(a2), chao: joelho - PERNA.canela * Math.cos(a2) }
}

/** Tons de pele dos mecânicos (o rosto aberto no capacete). */
const PELES = [0xf1c7a5, 0xd9a47c, 0xa8724d, 0x7a4b2f, 0xe8b894, 0xc68b5f]
import { type PlanoDaParada, type Tarefa, servicoEm } from "./oficina"
import { COMPOSTOS, type Composto } from "./pneus"
import { alturaNaPista } from "./fitas-da-pista"
import { type CoresMinhas, identidade } from "./garagens3d"
import { type PneuNaMao, asaNaTroca } from "./modelo"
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
  /** Na troca: o que a equipe faz (oficina.ts) e quantos s já foram desde que ele parou. */
  plano?: PlanoDaParada | null
  feito?: number
  /** O composto dos pneus novos (a faixa na cor dele, pneus.ts). */
  composto?: Composto
}

export const EQUIPE = {
  /** Mecânicos por garagem: as quatro rodas, o macaco da frente e o de trás. */
  pessoas: 6,
  /** m/s correndo para o carro e andando de volta. */
  corre: 4.2, volta: 1.7,
  /** m da roda até o mecânico, para fora do carro; m além dos eixos dos dois do macaco. */
  ladoRoda: 1.45, macacoFrente: 1.5, macacoTras: 1.35,
  /**
   * m a mais para fora em que eles esperam o carro chegar, fora do caminho dele (dono, 15/12:
   * "o carro chega e atropela o mecânico"): os das rodas ao lado da vaga e os dois do macaco do
   * lado da garagem. Só entram quando o carro para.
   */
  espera: 0.9,
  /** m que o macaco levanta o carro e s que leva para subir. */
  ergue: 0.07, sobe: 0.3,
  /** m que a roda sai do cubo na troca (o mecânico dá um passo para trás com ela). */
  rodaSai: 0.5,
  /** m que o carro anda depois da troca antes de a equipe voltar para dentro. */
  livre: 5,
  /** Espaço (m) entre eles esperando na porta e quanto entram na garagem (m além da porta). */
  fila: 1.6, dentro: 1.2,
  /** m antes da linha de chegada em que fica o fiscal da bandeirada. */
  antesDaLinha: 7,
}

/**
 * Pneus (fração do serviço, 2,6 s como uma parada de verdade; dono, 15/12: "parece que eles só
 * tiram e colocam o mesmo pneu de volta"): a pistola solta a porca; a roda velha sai do cubo;
 * o mecânico a larga deitada no chão atrás dele; pega a nova (com a faixa do composto) que
 * esperava deitada na frente; encaixa no cubo; a pistola aperta; e ele ergue a mão: pronto.
 */
export const RODA = { solta: 0.12, saiu: 0.3, larga: 0.42, pega: 0.55, entrou: 0.7, aperta: 0.88 }

/** Suave nas pontas (0 a 1). */
const suave = (u: number) => { const v = Math.min(1, Math.max(0, u)); return v * v * (3 - 2 * v) }

/** m: onde os pneus ficam deitados no chão (para a frente/trás da roda, para fora do carro) e a roda solta. */
const PNEU_CHAO = { novo: 0.8, velho: -0.8, fora: EQUIPE.ladoRoda + 0.75, cubo: 0.92, raio: 0.33 }

/**
 * Onde está o pneu que o mecânico da roda carrega, no carro (m para a frente da roda, m para
 * fora, altura) e quanto ele está de pé (1 de pé no cubo, 0 deitado no chão). null: não carrega.
 */
export function pneuNaMao(u: number): { f: number; l: number; h: number; pe: number; novo: boolean } | null {
  const R = RODA, C = PNEU_CHAO
  if (u < R.saiu || u >= R.pega) return null
  const novo = u >= R.larga
  // a velha do cubo ao chão de trás; a nova do chão da frente ao cubo
  const k = novo ? suave((u - R.larga) / (R.pega - R.larga)) : suave((u - R.saiu) / (R.larga - R.saiu))
  const ida = novo ? 1 - k : k // 0 no cubo, 1 no chão
  const f = (novo ? C.novo : C.velho) * ida, l = C.cubo + EQUIPE.rodaSai + (C.fora - C.cubo - EQUIPE.rodaSai) * ida
  const h = C.raio + (0.13 - C.raio) * ida + 0.35 * Math.sin(Math.PI * ida) // um arco: sobe um pouco e desce
  return { f, l, h, pe: 1 - ida, novo }
}

/** O que cada um faz agora: a ferramenta na mão e a pose dos braços. */
type Acao = "espera" | "roda" | "carrega" | "macaco" | "chave" | "painel" | "martelo" | "asa" | null

/** m que a roda está fora do cubo na fração `u` da troca de pneus (sai, fica fora, entra). */
function rodaFora(u: number): number {
  const R = RODA
  if (u < R.solta || u >= R.entrou) return 0
  if (u < R.saiu) return EQUIPE.rodaSai * suave((u - R.solta) / (R.saiu - R.solta))
  if (u < R.pega) return EQUIPE.rodaSai
  return EQUIPE.rodaSai * (1 - suave((u - R.pega) / (R.entrou - R.pega)))
}

/** Lugar de um mecânico em volta do carro: m para a frente, m para a esquerda, para onde olha (rad, relativo ao carro). */
type Lugar = readonly [number, number, number]

/** Lugares dos seis na troca de pneus: as quatro rodas e os dois macacos. */
function lugares(a: number, b: number): readonly Lugar[] {
  const E = EQUIPE, l = E.ladoRoda
  return [
    [a, l, -Math.PI / 2], [a, -l, Math.PI / 2], [-b, l, -Math.PI / 2], [-b, -l, Math.PI / 2],
    [a + E.macacoFrente, 0, Math.PI], [-b - E.macacoTras, 0, 0],
  ]
}

/** Onde o mecânico `j` fica e o que faz no serviço `o` (u: quanto do serviço já foi). */
function noServico(j: number, a: number, b: number, o: Tarefa, u: number, garagem: number): [Lugar, Acao, number] {
  const base = lugares(a, b)[j]
  if (j >= 4) return [base, "macaco", 0]
  const esq = j % 2 === 0, s = esq ? 1 : -1, frente = j < 2, vira = esq ? -Math.PI / 2 : Math.PI / 2
  if (o === "pneus") {
    // com a roda fora, um passo para trás com ela; carregando, vai junto com o pneu
    const m = pneuNaMao(u)
    if (m) return [[base[0] + m.f, s * (m.l + 0.55), base[2]], "carrega", 0.6 + 0.4 * m.pe]
    return [[base[0], s * (EQUIPE.ladoRoda + rodaFora(u)), base[2]], "roda", 1]
  }
  if (o === "frente" && frente) return [[a + 0.25, s * 1.15, vira], "chave", 0.25]
  // nas pontas da asa que carregam (a velha até o cavalete, depois a nova até o lugar)
  if (o === "traseira" && !frente) { const m = asaNaTroca(u, garagem).mao; return [[-b + ASA_F + m.f, m.l + s * 0.9, vira], "asa", 0] }
  // nas pontas do painel, para ele aparecer entre os dois
  if ((o === "esquerda" && esq) || (o === "direita" && !esq)) return [[frente ? 0.95 : -0.95, s * 1.6, vira], frente ? "painel" : "martelo", 0]
  // quem não está no serviço espera de pé na sua roda, com a pistola
  return [base, "espera", 0]
}

interface Pessoa { x: number; y: number; face: number; passo: number; agacha: number; anda: number; acao: Acao }

interface Garagem {
  s: number
  pessoas: Pessoa[]
  /** Pose de onde o carro parou na troca (para saber quando ele já foi). */
  parou: { x: number; y: number } | null
  /** m que o carro está levantado agora. */
  ergue: number
  quem: number
  /** A parada em andamento (oficina.ts) e quantos s dela já foram; null fora da troca. */
  plano: PlanoDaParada | null
  feito: number
  /** O serviço de agora e quanto dele já foi. */
  agora: { o: Tarefa; u: number } | null
  /** m que cada roda está fora do cubo, e as que já são novas (sem o dano no desenho). */
  fora: Float32Array
  novas: boolean[]
  /** As rodas que estão nas mãos dos mecânicos (o carro não as desenha). */
  esconde: boolean[]
  /** A troca da asa (modelo.ts, asaNaTroca): de 0 a 1 enquanto a equipe troca; -1 fora dela. */
  asaU: number
  /** O lado da garagem visto do carro (+1 à esquerda): para lá vão os cavaletes da asa. */
  asaLado: number
  /** O pneu na mão de quem troca a roda (a própria roda do carro vai com ele); null sem pneu na mão. */
  mao: PneuNaMao | null
  /** A pistola das rodas girando no quadro anterior, e a última batida do martelo (som). */
  gira?: boolean
  batida?: number
  /** Quanto da troca de pneus já foi (0 a 1; -1 sem troca de pneus nesta parada). */
  pneuU: number
  /** Onde ficaram os pneus velhos no chão (a pose do carro quando saíram); somem quando a equipe volta. */
  velhos: { x: number; y: number; psi: number; a: number; b: number } | null
}

/** Um barulho da equipe para o som tocar (som-do-box.ts): onde (física: x, y) e o quê. */
export interface SomDaEquipe { tipo: "parafusa" | "martela"; x: number; y: number }

const giro = (de: number, para: number) => Math.atan2(Math.sin(para - de), Math.cos(para - de))
/** m do eixo de trás até o meio da asa (para onde vão os dois de trás). */
const ASA_F = -0.35

const idx = (p: Pista, s: number) => ((Math.round(s / (p.comprimento / p.n)) % p.n) + p.n) % p.n

/** As ferramentas na mão (uma InstancedMesh por tipo, nesta ordem). */
const FERRAMENTAS = ["pistola", "chave", "martelo"] as const

/**
 * A equipe do box de todas as garagens. Sem cena (testes), só a conta de onde cada um está.
 */
export class EquipeDoBox {
  /** Os barulhos desde a última leitura (tirarSons): a pistola começando a girar e cada martelada. */
  private sons: SomDaEquipe[] = []

  readonly garagens: Garagem[]
  private partes: InstancedMesh[] = []
  private ferramentas: InstancedMesh[] = []
  private pecas: InstancedMesh[] = []
  /** Os pneus no chão: os novos (com a faixa do composto) esperando e os velhos largados. */
  private chao: InstancedMesh[] = []
  private m = new Matrix4()
  private b = new Matrix4()
  private q = new Matrix4()
  private zero = new Matrix4().makeScale(0, 0, 0)
  private cor = new Color()
  private vista: Dano = novoDano()
  private t = 0

  private p: Pista
  private pit: Pit

  constructor(p: Pista, pit: Pit, doJogador: number, cena?: Scene, minhas: CoresMinhas | null = null) {
    this.p = p; this.pit = pit
    this.garagens = pit.garagens.map((s) => {
      const g: Garagem = { s, pessoas: [], parou: null, ergue: 0, quem: NaN, plano: null, feito: 0, agora: null, fora: new Float32Array(4), novas: [false, false, false, false], esconde: [false, false, false, false], asaU: -1, asaLado: pit.lado, mao: null, pneuU: -1, velhos: null }
      for (let j = 0; j < EQUIPE.pessoas; j++) {
        const [x, y, face] = this.naPorta(s, j)
        g.pessoas.push({ x, y, face, passo: 0, agacha: 0, anda: 0, acao: null })
      }
      return g
    })
    if (cena) this.montar(cena, doJogador, minhas)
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

  private daGaragem(quem: number): Garagem | undefined {
    for (const g of this.garagens) if (g.quem === quem) return g
    return undefined
  }

  /** m que o carro `quem` está levantado no macaco. */
  ergueDe(quem: number): number { return this.daGaragem(quem)?.ergue ?? 0 }

  /** As rodas do carro `quem` na troca (modelo.ts, posarRodas): quanto cada uma está fora e quais já são novas; null fora dela. */
  rodasDe(quem: number): { fora: Float32Array; novas: boolean[]; esconde: boolean[]; asaU: number; asaLado: number; mao: PneuNaMao | null } | null {
    const g = this.daGaragem(quem)
    return g?.plano ? g : null
  }

  /**
   * O dano que aparece no carro `quem` enquanto a equipe conserta (amassado.ts): a zona em
   * serviço desamassa aos poucos até ficar como o box deixa (70% sai, o resto vira cicatriz).
   * Fora da troca, o próprio dano.
   */
  danoNaTela(quem: number, d: Dano | undefined): Dano | undefined {
    const g = this.daGaragem(quem)
    if (!d || !g?.plano || g.plano.servico !== "tudo") return d
    const v = this.vista
    for (const z of ZONAS_DANO) {
      const x = g.plano.passos.find((p) => p.o === z)
      const k = !x ? 0 : Math.min(1, Math.max(0, (g.feito - x.ini) / (x.fim - x.ini)))
      const depois = d[z] * (1 - DANO.conserta)
      v[z] = d[z] + (depois - d[z]) * k
      v.resto[z] = d.resto[z] + (depois - d.resto[z]) * k
    }
    v.rodas = d.rodas; v.furos = d.furos
    return v
  }

  /** Avança `dt` s: cada garagem atende o carro mais importante dela (troca, fim, saindo, chegando). */
  /** Os barulhos da equipe desde a última vez (e esvazia a fila). */
  tirarSons(): SomDaEquipe[] {
    const s = this.sons
    this.sons = []
    return s
  }

  /**
   * O que a equipe desta garagem faz soar agora: a pistola quando começa a soltar ou a apertar
   * as porcas (as quatro de uma vez), e o martelo a cada batida no painel do lado (no mesmo
   * ritmo do braço, 9 rad/s).
   */
  private ouvir(g: Garagem) {
    // só com o carro parado e a equipe em volta dele, o macaco já subindo (dono, 15/12: o som
    // começava antes de o carro parar); antes disso a pistola não encosta na roda
    const o = g.agora?.o, u = g.agora?.u ?? 0, onde = g.ergue > 0 ? g.parou : null
    const gira = !!onde && o === "pneus" && (u < RODA.solta || (u >= RODA.entrou && u < RODA.aperta))
    if (gira && !g.gira && onde) this.sons.push({ tipo: "parafusa", x: onde.x, y: onde.y })
    g.gira = gira
    const batida = Math.floor((this.t * 9) / (2 * Math.PI))
    if (onde && (o === "esquerda" || o === "direita") && batida !== g.batida) this.sons.push({ tipo: "martela", x: onde.x, y: onde.y })
    g.batida = batida
    if (this.sons.length > 16) this.sons.splice(0, this.sons.length - 16) // ninguém lendo (sem som)
  }

  passo(carros: readonly CarroNoBox[], dt: number) {
    this.t += dt
    const ordem: Record<FaseNoBox, number> = { troca: 0, fica: 1, sai: 2, vem: 3 }
    let mexeu = false
    this.garagens.forEach((g, k) => {
      let c: CarroNoBox | null = null
      for (const x of carros) if (this.garagemDa(x.vaga) === k && (!c || ordem[x.fase] < ordem[c.fase])) c = x
      g.quem = c ? c.quem : NaN
      if (c && (c.fase === "troca" || c.fase === "fica")) g.parou = { x: c.x, y: c.y }
      // a parada: o serviço de agora e as rodas (fora do cubo, novas)
      const vaiTrocar = c?.fase === "troca"
      g.plano = vaiTrocar ? c!.plano ?? null : null
      g.feito = vaiTrocar ? c!.feito ?? 0 : 0
      const agora = g.plano ? servicoEm(g.plano, g.feito) : null
      g.agora = agora ? { o: agora.passo.o, u: agora.u } : vaiTrocar && !g.plano ? { o: "pneus", u: 0.9 } : null
      g.asaU = g.agora?.o === "traseira" ? g.agora.u : -1
      this.ouvir(g)
      this.rodas(g)
      // o carro saiu da vaga: a equipe volta para dentro
      const foi = !c || (c.fase === "sai" && (!g.parou || Math.hypot(c.x - g.parou.x, c.y - g.parou.y) > EQUIPE.livre))
      if (foi) { g.parou = null; g.velhos = null }
      // os pneus velhos: largados no chão quando saem do cubo, ficam lá até a equipe voltar
      if (c && vaiTrocar && g.pneuU >= RODA.larga && !g.velhos) g.velhos = { x: c.x, y: c.y, psi: c.psi, a: c.a, b: c.b }
      // onde o carro está (ou vai parar): o próprio carro, ou a vaga enquanto ele vem
      let pose: { x: number; y: number; psi: number; a: number; b: number } | null = null
      const vem = c?.fase === "vem"
      if (c && !foi) {
        if (vem) {
          const i = idx(this.p, c.vaga), q = pontoLateral(this.p, i, faixaTrabalho(this.p, this.pit))
          pose = { x: q.x, y: q.y, psi: this.p.rumo[i], a: c.a, b: c.b }
        } else if (c.fase === "sai" && g.parou) pose = null // de pé onde estão, esperando ele ir
        else pose = { x: c.x, y: c.y, psi: c.psi, a: c.a, b: c.b }
      }
      const L = pose ? lugares(pose.a, pose.b) : null
      // o lado da garagem, na esquerda do carro (+) ou na direita (-)
      const G = this.pit.lado
      let prontos = 0
      g.pessoas.forEach((pe, j) => {
        let tx: number, ty: number, tf: number, vel = EQUIPE.corre, ag = 0
        pe.acao = null
        if (pose && L) {
          let lugar: Lugar = L[j]
          if (vem) {
            // fora do caminho: os das rodas um passo para fora, os do macaco do lado da garagem
            const [f, l, o] = L[j]
            lugar = j < 4 ? [f, Math.sign(l) * (EQUIPE.ladoRoda + EQUIPE.espera), o] : [j === 4 ? pose.a + 1 : -pose.b - 0.8, G * (EQUIPE.ladoRoda + EQUIPE.espera), -G * Math.PI / 2]
            pe.acao = j < 4 ? "espera" : null
          } else if (vaiTrocar && g.agora) {
            const [l, acao, a] = noServico(j, pose.a, pose.b, g.agora.o, g.agora.u, G)
            lugar = l; pe.acao = acao; ag = a
          } else if (c?.fase !== "fica") pe.acao = j < 4 ? "espera" : null
          const [f, l, o] = lugar, cs = Math.cos(pose.psi), sn = Math.sin(pose.psi)
          tx = pose.x + cs * f - sn * l; ty = pose.y + sn * f + cs * l; tf = pose.psi + o
        } else if (c && !foi) { tx = pe.x; ty = pe.y; tf = pe.face; pe.acao = j < 4 ? "espera" : null } // esperando o carro sair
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
        const agacha = chegou ? ag : 0
        if (pe.agacha !== agacha) { pe.agacha += Math.sign(agacha - pe.agacha) * Math.min(Math.abs(agacha - pe.agacha), dt * 4); mexeu = true }
      })
      // o macaco: sobe com a equipe no lugar e fica em cima a parada toda; desce de uma vez no fim
      const alvo = vaiTrocar && (g.ergue > 0 || prontos >= EQUIPE.pessoas - 1) ? EQUIPE.ergue : 0
      const antes = g.ergue
      g.ergue = alvo > g.ergue ? Math.min(alvo, g.ergue + (EQUIPE.ergue / EQUIPE.sobe) * dt) : alvo
      if (g.ergue !== antes) mexeu = true
      if (c?.fase === "fica" && prontos > 0) mexeu = true // a festa não para
      if (vaiTrocar) mexeu = true // as ferramentas não param
    })
    if (this.partes.length && (mexeu || this.festa(carros))) this.posar(carros)
  }

  /** As rodas na troca de pneus: a velha sai do cubo e a nova entra (pela fração do serviço). */
  private rodas(g: Garagem) {
    const pneus = g.plano?.passos.find((p) => p.o === "pneus")
    let fora = 0, nova = false, nasMaos = false
    g.mao = null
    if (pneus && g.feito >= pneus.ini) {
      const u = Math.min(1, (g.feito - pneus.ini) / (pneus.fim - pneus.ini))
      fora = rodaFora(u); nova = u >= RODA.saiu
      // a roda nas mãos do mecânico: o carro a desenha onde ela está (posarRodas)
      g.mao = pneuNaMao(u)
      nasMaos = g.mao !== null
    }
    g.fora.fill(fora)
    g.novas.fill(nova)
    g.esconde.fill(nasMaos)
    g.pneuU = !pneus ? -1 : g.feito >= pneus.ini ? Math.min(1, (g.feito - pneus.ini) / (pneus.fim - pneus.ini)) : 0
  }

  private festa(carros: readonly CarroNoBox[]) { return carros.some((c) => c.fase === "fica") }

  private montar(cena: Scene, doJogador: number, minhas: CoresMinhas | null) {
    const n = this.garagens.length * EQUIPE.pessoas
    // o macacão da equipe inteiro (pernas, tronco e braços na cor dela), com a faixa na cor de
    // destaque na cintura e as botas escuras; o capacete preto com a viseira fumê, como a equipe
    // de box de verdade (dono, 15/12: "deixar os mecânicos mais style"; 16/12: "capacete branco é
    // estranho, podiam ser pretos")
    const bota = 0x1f2125, branco = 0xffffff
    // o macacão com volume (dono, 16/12: "macacão parece não ter profundidade"): peças
    // arredondadas e uma sombra que escurece para baixo, como a luz de cima numa roupa de verdade
    const tronco = mergeGeometries([
      degrade(new CapsuleGeometry(0.13, 0.36, 4, 12).scale(1, 1, 1.55), 0.72, 1),
      pintada(new CylinderGeometry(0.085, 0.1, 0.06, 12).translate(0, 0.31, 0), bota), // a gola
    ], false)!
    // perna em duas (coxa e canela, com a bota): ajoelhado, o joelho desce ao chão e o pé fica
    // atrás dele; antes a perna inteira girava para a frente e o pé entrava no pneu (dono, 16/12)
    // a calça é uma só: coxa e canela da mesma grossura e da mesma cor, uma entrando na outra no
    // joelho (sem a sombra de cada pedaço, que desenhava juntas que não existem; dono, 16/12:
    // "por que as pernas estão divididas em 3? é uma roupa")
    const R = 0.08, CANO = PERNA.canela - 0.1
    const coxa = pintada(new CapsuleGeometry(R, PERNA.coxa - R, 4, 12).translate(0, -PERNA.coxa / 2, 0), branco)
    const canela = mergeGeometries([
      pintada(new CapsuleGeometry(R, CANO + R - 2 * R, 4, 12).translate(0, R / 2 - (CANO + R) / 2, 0), branco),
      pintada(new BoxGeometry(0.25, 0.1, 0.15).translate(0.05, -PERNA.canela + 0.05, 0), bota),
    ], false)!
    const braco = mergeGeometries([
      degrade(new CapsuleGeometry(0.062, 0.36, 3, 10).translate(0, -0.24, 0), 0.75, 1),
      pintada(new SphereGeometry(0.068, 10, 8).translate(0, -0.53, 0), bota), // a luva
    ], false)!
    // capacete aberto (dono, 16/12: "capacete preto mas sem rosto"): o casco um pouco mais
    // comprido que largo, a queixeira na frente e embaixo, o rosto (a pele na cor da instância,
    // os olhos escuros) e por cima a viseira fumê transparente (+x é a frente do mecânico)
    const forma = (g: BufferGeometry) => g.scale(1.06, 1, 0.94)
    const casco = mergeGeometries([
      pintada(forma(new SphereGeometry(0.185, 14, 10)), branco),
      pintada(new BoxGeometry(0.1, 0.09, 0.22).translate(0.13, -0.1, 0), branco),
    ], false)!
    const rosto = forma(mergeGeometries([
      pintada(new SphereGeometry(0.188, 14, 6, Math.PI - 0.62, 1.24, Math.PI / 2 - 0.3, 0.5), branco),
      ...[-1, 1].map((z) => pintada(new BoxGeometry(0.014, 0.022, 0.034).translate(0.188, 0.024, z * 0.055), 0x1b1b1b)),
      ...[-1, 1].map((z) => pintada(new BoxGeometry(0.014, 0.008, 0.042).translate(0.188, 0.05, z * 0.055), 0x3b2a1e)), // as sobrancelhas
    ], false)!)
    const viseira = forma(new SphereGeometry(0.2, 16, 6, Math.PI - 0.85, 1.7, Math.PI / 2 - 0.34, 0.56))
    this.partes = [
      new InstancedMesh(coxa, new MeshLambertMaterial({ vertexColors: true }), 2 * n),
      new InstancedMesh(canela, new MeshLambertMaterial({ vertexColors: true }), 2 * n),
      new InstancedMesh(tronco, new MeshLambertMaterial({ vertexColors: true }), n),
      new InstancedMesh(casco, new MeshLambertMaterial({ vertexColors: true }), n),
      new InstancedMesh(braco, new MeshLambertMaterial({ vertexColors: true }), 2 * n),
      new InstancedMesh(viseira, new MeshPhongMaterial({ color: 0x22303c, transparent: true, opacity: 0.35, depthWrite: false, shininess: 120, specular: 0x8899aa }), n),
      // na cor de destaque: o cinto e a faixa do peito
      // (anéis achatados como o tronco, colados nele: o cinto embaixo, na curva, e a faixa no peito)
      new InstancedMesh(mergeGeometries([new CylinderGeometry(0.125, 0.12, 0.07, 16).scale(1, 1, 1.55), new CylinderGeometry(0.137, 0.137, 0.06, 16).scale(1, 1, 1.55).translate(0, 0.38, 0)], false)!, new MeshLambertMaterial(), n),
      new InstancedMesh(rosto, new MeshLambertMaterial({ vertexColors: true }), n),
    ]
    const cor = new Color()
    GARAGENS.equipes.forEach((equipe, k) => {
      const id = identidade(equipe, doJogador, minhas)
      for (let j = 0; j < EQUIPE.pessoas; j++) {
        const u = k * EQUIPE.pessoas + j
        const [coxas, canelas, troncos, cascos, bracos, , faixas, rostos] = this.partes
        troncos.setColorAt(u, cor.setHex(id.corpo))
        cascos.setColorAt(u, cor.setHex(CAPACETE))
        faixas.setColorAt(u, cor.setHex(id.detalhe))
        rostos.setColorAt(u, cor.setHex(PELES[(k * 5 + j * 3) % PELES.length]))
        for (const lado of [0, 1]) for (const m of [coxas, canelas, bracos]) m.setColorAt(2 * u + lado, cor.setHex(id.corpo))
      }
    })
    // as ferramentas, no "braço" (a origem no ombro, a mão em -0,58 no y): a pistola de roda
    // (amarela, como as de verdade), a chave e o martelo; uma por mecânico, escondida sem uso
    const ferro = (cor: number, ...g: BufferGeometry[]) => ({ geo: mergeGeometries(g, false)!, mat: new MeshLambertMaterial({ color: cor }) })
    const feitas = {
      pistola: ferro(0xf2c12e, new BoxGeometry(0.1, 0.12, 0.13).translate(0, -0.64, 0), new BoxGeometry(0.06, 0.2, 0.06).translate(0, -0.78, 0), new BoxGeometry(0.05, 0.12, 0.05).translate(0, -0.6, -0.09)),
      chave: ferro(0xc3c7ce, new BoxGeometry(0.035, 0.34, 0.06).translate(0, -0.74, 0)),
      martelo: ferro(0x6b7280, new BoxGeometry(0.035, 0.36, 0.035).translate(0, -0.74, 0), new BoxGeometry(0.16, 0.07, 0.07).translate(0.04, -0.9, 0)),
    }
    this.ferramentas = FERRAMENTAS.map((f) => new InstancedMesh(feitas[f].geo, feitas[f].mat, n))
    // as peças novas que a equipe põe no carro: o painel do lado (cinza de primer, sem pintar), a
    // tampa do motor (aberta, na frente) e a asa de trás, de fibra de carbono
    const carbono = new MeshLambertMaterial({ color: 0x24262b }), G = this.garagens.length
    this.pecas = [
      new InstancedMesh(new BoxGeometry(1.5, 0.42, 0.04), new MeshLambertMaterial({ color: 0xc4c8ce }), G),
      new InstancedMesh(new BoxGeometry(1.0, 0.04, 1.3).translate(0.5, 0, 0), carbono, G),
      new InstancedMesh(mergeGeometries([new BoxGeometry(0.3, 0.05, 1.6), new BoxGeometry(0.4, 0.32, 0.04).translate(0, -0.1, 0.8), new BoxGeometry(0.4, 0.32, 0.04).translate(0, -0.1, -0.8)], false)!, carbono, G),
    ]
    // os pneus no chão (dono, 15/12: "parece que eles só tiram e colocam o mesmo pneu de volta"):
    // os quatro novos deitados ao lado das rodas, com a faixa na cor do composto, e os velhos,
    // foscos e sem faixa, largados do outro lado quando saem do cubo
    const R4 = this.garagens.length * 4
    // os pneus no chão: os novos e os velhos (o centro do pneu na
    // origem, deitado: a faixa do composto na face de cima, que fica para fora quando ele está de pé)
    // a roda inteira, com o aro (dono, 16/12: "as rodas mostram um modelo diferente"): o pneu, o
    // aro e o cubo; os velhos levam a poeira da corrida na cor da instância
    const rodaNoChao = mergeGeometries([
      pintada(new CylinderGeometry(0.33, 0.33, 0.26, 16), 0x161616),
      pintada(new CylinderGeometry(0.215, 0.215, 0.27, 14), 0x9ca3af),
      pintada(new CylinderGeometry(0.06, 0.06, 0.28, 8), 0x374151),
    ], false)!
    const pneu = new InstancedMesh(rodaNoChao, new MeshLambertMaterial({ vertexColors: true }), 2 * R4)
    for (let n = 0; n < 2 * R4; n++) pneu.setColorAt(n, cor.setHex(n >= R4 ? 0xc4b8a8 : 0xffffff))
    const faixa = new InstancedMesh(new RingGeometry(0.22, 0.3, 24).rotateX(-Math.PI / 2).translate(0, 0.137, 0), new MeshLambertMaterial(), R4)
    for (let n = 0; n < R4; n++) faixa.setColorAt(n, cor.setHex(0xfacc15))
    this.chao = [pneu, faixa]
    for (const m of [...this.partes, ...this.ferramentas, ...this.pecas, ...this.chao]) { m.frustumCulled = false; cena.add(m) }
    this.posar([])
  }

  /** As matrizes de cada parte de cada mecânico, das ferramentas e das peças. */
  private posar(carros: readonly CarroNoBox[]) {
    const [coxas, canelas, troncos, cabecas, bracos, viseiras, faixas, rostos] = this.partes, p = this.p, t = this.t
    this.garagens.forEach((g, k) => {
      const c = carros.find((x) => x.quem === g.quem)
      const festa = c?.fase === "fica", venceu = festa && !!c?.venceu
      const u0 = g.agora?.u ?? 0
      g.pessoas.forEach((pe, j) => {
        const u = k * EQUIPE.pessoas + j, ag = pe.agacha
        const parado = pe.anda < 0.2
        // pula (o vencedor) quando chegou ao carro
        const pulo = venceu && parado ? 0.22 * Math.abs(Math.sin(t * 6 + j * 0.9)) : 0
        const h = alturaNaPista(p, pe.x, pe.y) + pulo
        this.b.makeRotationY(pe.face).setPosition(pe.x, h, -pe.y)
        const quadril = 0.8 - 0.42 * ag
        const balanco = parado ? 0 : Math.sin(pe.passo) * Math.min(0.7, pe.anda * 0.2)
        const a = parado ? pe.acao : pe.acao === "espera" || pe.acao === "roda" ? "espera" : null
        let ferramenta = -1, mao = 1
        for (const lado of [0, 1]) {
          const s = lado ? 1 : -1
          // agachado: um joelho no chão (a canela deitada para trás) e o outro pé firme na frente,
          // com a coxa deitada; andando, o joelho dobra na perna que vai para trás
          const { a1, joelho, a2 } = pernaNaPose(quadril, ag, s * balanco, lado)
          this.parte(coxas, 2 * u + lado, 0, quadril, s * 0.11, a1)
          this.parte(canelas, 2 * u + lado, PERNA.coxa * Math.sin(a1), joelho, s * 0.11, a2)
          let ombro: number
          if (venceu && parado) ombro = 2.8 + 0.15 * Math.sin(t * 6 + j)
          else if (festa && parado) ombro = 1.25 + 0.3 * Math.sin(t * 14 + j + lado * Math.PI) // aplaudindo
          else if (a === "roda") {
            // a pistola na porca (treme apertando e soltando); com a roda fora, as mãos nela; no
            // fim a mão livre sobe: a roda dele está pronta
            const bate = u0 < RODA.solta || (u0 >= RODA.entrou && u0 < RODA.aperta) ? 0.05 * Math.sin(t * 70) : 0
            const pronto = u0 >= RODA.aperta || g.agora?.o !== "pneus"
            ombro = u0 >= RODA.solta && u0 < RODA.entrou ? 1.05 : !lado && pronto ? 2.75 : 1.25 + bate
            if (lado) ferramenta = 0
          } else if (a === "carrega") ombro = 0.95 + 0.25 * (pneuNaMao(u0)?.pe ?? 0) // as duas mãos no pneu
          else if (a === "macaco") ombro = 0.8 // segurando o macaco
          else if (a === "chave") { ombro = lado ? 1.35 + 0.3 * Math.sin(t * 7 + j) : 1.1; if (lado) ferramenta = 1 }
          else if (a === "painel") ombro = 1.45 // segurando o painel novo no lugar
          else if (a === "martelo") { ombro = lado ? 1.1 + 0.8 * Math.max(0, Math.sin(t * 9 + j)) : 1.0; if (lado) ferramenta = 2 }
          else if (a === "asa") {
            // com a asa na mão, os braços na altura dela (deitada no cavalete fica baixa); indo de um cavalete ao outro, soltos
            const m = asaNaTroca(u0, this.pit.lado)
            ombro = m.carrega ? Math.max(0.55, Math.min(1.9, 1.4 + 1.3 * m.mao.h)) : -s * balanco
          }
          else { ombro = -s * balanco; if (lado && a === "espera") ferramenta = 0 }
          this.parte(bracos, 2 * u + lado, 0, 1.36 - 0.42 * ag, s * 0.265, ombro)
          if (lado) mao = ombro
        }
        this.parte(troncos, u, 0, 1.1 - 0.42 * ag, 0, 0)
        this.parte(cabecas, u, 0, 1.57 - 0.42 * ag, 0, 0)
        this.parte(viseiras, u, 0, 1.57 - 0.42 * ag, 0, 0)
        this.parte(rostos, u, 0, 1.57 - 0.42 * ag, 0, 0)
        this.parte(faixas, u, 0, 0.86 - 0.42 * ag, 0, 0)
        this.ferramentas.forEach((f, n) => {
          if (n === ferramenta) this.parte(f, u, 0, 1.36 - 0.42 * ag, 0.265, mao)
          else f.setMatrixAt(u, this.zero)
        })
      })
      this.posarPecas(g, k, c)
      this.posarPneus(g, k, c)
    })
    for (const m of [...this.partes, ...this.ferramentas, ...this.pecas, ...this.chao]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true }
  }

  /** As peças novas no carro durante o serviço da zona delas; escondidas fora dele. */
  private posarPecas(g: Garagem, k: number, c: CarroNoBox | undefined) {
    // a asa (a terceira peça) fica escondida: quem sai e volta é a do próprio carro (modelo.ts, asaNaTroca)
    const [painel, tampa] = this.pecas, o = g.agora?.o
    for (const m of this.pecas) m.setMatrixAt(k, this.zero)
    if (!c || c.fase !== "troca" || !o || o === "pneus") return
    const h = alturaNaPista(this.p, c.x, c.y) + g.ergue
    this.b.makeRotationY(c.psi).setPosition(c.x, h, -c.y)
    if (o === "esquerda" || o === "direita") {
      // o painel encostado no lado (esquerda da física é -z no Three)
      this.q.makeTranslation(0, 0.6, (o === "esquerda" ? -1 : 1) * 1.3)
      painel.setMatrixAt(k, this.m.multiplyMatrices(this.b, this.q))
    } else if (o === "frente") {
      // a tampa do motor aberta: articulada perto do para-brisa, a ponta da frente para cima
      this.q.makeRotationZ(0.95).setPosition(c.a - 0.35, 1.0, 0)
      tampa.setMatrixAt(k, this.m.multiplyMatrices(this.b, this.q))
    }
  }

  /**
   * Os pneus de uma garagem fora do carro: os novos deitados na frente de cada roda até o
   * mecânico pegar, o que ele carrega (a velha do cubo ao chão, a nova do chão ao cubo) e os
   * velhos largados atrás dele, até a equipe voltar.
   */
  private posarPneus(g: Garagem, k: number, c: CarroNoBox | undefined) {
    if (!this.chao.length) return
    const [pneu, faixa] = this.chao, R4 = this.garagens.length * 4, cor = this.cor
    const troca = c && c.fase === "troca" && g.pneuU >= 0 ? c : null
    if (troca) cor.set(COMPOSTOS[troca.composto ?? "medio"].cor)
    for (let j = 0; j < 4; j++) {
      const n = k * 4 + j, s = j % 2 === 0 ? 1 : -1
      // (f, l, h) no carro, `pe` 0 deitado a 1 de pé com a faixa para fora
      const no = (q: { x: number; y: number; psi: number; a: number; b: number }, f: number, l: number, h: number, pe: number, ergue = 0) => {
        const ff = (j < 2 ? q.a : -q.b) + f, cs = Math.cos(q.psi), sn = Math.sin(q.psi)
        const x = q.x + cs * ff - sn * s * l, y = q.y + sn * ff + cs * s * l
        this.b.makeRotationY(q.psi).setPosition(x, alturaNaPista(this.p, x, y) + h + ergue, -y)
        return this.m.multiplyMatrices(this.b, this.q.makeRotationX(-s * (Math.PI / 2) * pe))
      }
      const C = PNEU_CHAO
      const novoNoChao = troca && g.pneuU < RODA.larga
      if (novoNoChao) { pneu.setMatrixAt(n, no(troca, C.novo, C.fora, 0.13, 0)); faixa.setMatrixAt(n, this.m); faixa.setColorAt(n, cor) }
      else { pneu.setMatrixAt(n, this.zero); faixa.setMatrixAt(n, this.zero) }
      pneu.setMatrixAt(R4 + n, g.velhos ? no(g.velhos, C.velho, C.fora, 0.13, 0) : this.zero)
    }
  }

  /** Uma parte no ponto (x, y, z) do corpo, girada `rz` (para a frente) em volta do ponto. */
  private parte(m: InstancedMesh, u: number, x: number, y: number, z: number, rz: number) {
    this.q.makeRotationZ(rz).setPosition(x, y, z)
    this.m.multiplyMatrices(this.b, this.q)
    m.setMatrixAt(u, this.m)
  }

  destruir() {
    for (const m of [...this.partes, ...this.ferramentas, ...this.pecas, ...this.chao]) { m.removeFromParent(); m.geometry.dispose(); (m.material as MeshLambertMaterial).dispose(); m.dispose() }
    this.partes = []; this.ferramentas = []; this.pecas = []; this.chao = []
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
