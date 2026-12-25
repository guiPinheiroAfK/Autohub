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
// O abastecimento (dono, 24/12: "só falta animação abastecendo, o número subindo"): um sétimo
// mecânico, o da mangueira, espera ao lado da bomba no fundo da garagem. Com combustível na
// prova, ele sai com a equipe, vai até a boca do tanque (do lado de cada carro, BOCA_DO_TANQUE),
// encaixa o bico e segura enquanto a bomba corre (oficina.ts, tempoDoAbastecimento), junto com a
// troca de pneu; acabou, solta e dá um passo para trás. A mangueira vai da mão dele ao chão e
// pelo chão até a bomba (por trás do carro, quando a boca fica do lado de lá).
//
// Peso: os 49 mecânicos são 8 InstancedMesh (coxas, canelas, tronco, capacete, braços, viseira,
// faixas e rosto), as ferramentas 4 (pistola, chave, martelo e o bico da mangueira), as peças 3
// (painel, tampa, asa), os pneus do chão 2, a mangueira 1 e as bombas 1: 19 chamadas. As
// matrizes só sobem para a placa de vídeo quando alguém se mexe.
import {
  BoxGeometry, CanvasTexture, CapsuleGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshPhongMaterial,
  PlaneGeometry, Quaternion, RingGeometry, type Scene, SphereGeometry, Vector3, type BufferGeometry,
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
export function pernaNaPose(quadril: number, ag: number, anda: number, lado: number, out: PoseDaPerna = { a1: 0, joelho: 0, a2: 0, pe: 0, chao: 0 }): PoseDaPerna {
  const k = Math.min(1, ag * 1.4)
  const a1 = anda + (lado ? 1.45 : 0.25) * k
  const joelho = quadril - PERNA.coxa * Math.cos(a1)
  const a2 = k > 0.01 ? (joelho < PERNA.canela ? -Math.acos(Math.max(-1, joelho / PERNA.canela)) : 0) : anda < 0 ? 1.8 * anda : 0.3 * anda
  out.a1 = a1; out.joelho = joelho; out.a2 = a2; out.pe = PERNA.coxa * Math.sin(a1) + PERNA.canela * Math.sin(a2); out.chao = joelho - PERNA.canela * Math.cos(a2)
  return out
}
/** A perna numa pose (pernaNaPose): os ângulos da coxa e da canela, o joelho, o pé à frente e a altura dele. */
export interface PoseDaPerna { a1: number; joelho: number; a2: number; pe: number; chao: number }
// rascunho da perna para o quadro da equipe (nada novo por pessoa por quadro)
const _perna: PoseDaPerna = { a1: 0, joelho: 0, a2: 0, pe: 0, chao: 0 }
/** O carro da garagem `quem` (sem closure por quadro). */
function carroDa(carros: readonly CarroNoBox[], quem: number): CarroNoBox | undefined {
  for (const c of carros) if (c.quem === quem) return c
  return undefined
}

/** Tons de pele dos mecânicos (o rosto aberto no capacete). */
const PELES = [0xf1c7a5, 0xd9a47c, 0xa8724d, 0x7a4b2f, 0xe8b894, 0xc68b5f]
import { type PlanoDaParada, type Tarefa, servicoEm, tempoDoAbastecimento } from "./oficina"
import { COMPOSTOS, type Composto } from "./pneus"
import { alturaNaPista } from "./fitas-da-pista"
import { type CoresMinhas, identidade } from "./garagens3d"
import { type PneuNaMao, asaNaTroca } from "./modelo"
import { GARAGENS, PIT, type Pit, faixaTrabalho, portaDasGaragens } from "./pit"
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
  /**
   * A prova tem combustível: o da mangueira sai com a equipe e espera o carro na boca do tanque.
   * Sem isso, ele só sai quando a parada começa com litros no plano (e corre até o carro).
   */
  abastece?: boolean
  /** O id do carro (CarroDef.id): o lado da boca do tanque (BOCA_DO_TANQUE). */
  carro?: string
  /** m de largura do carro (CarroDef.largura): até onde o bico entra. */
  largura?: number
}

/** Onde fica a boca do tanque: `lado` +1 à esquerda do carro, -1 à direita; `atras` m à frente do eixo de trás. */
export interface BocaDoTanque { lado: 1 | -1; atras: number }

/**
 * A boca do tanque de cada carro (o id sem o acerto: "zenite-1-asa-baixa" é "zenite"). Na
 * lateral, atrás da cabine e à frente da roda de trás, onde o carro de corrida tem o engate
 * rápido: longe o bastante da roda para o mecânico do pneu de trás trabalhar. Quem não está na
 * tabela usa a padrão, atrás à esquerda.
 */
export const BOCA_PADRAO: BocaDoTanque = { lado: 1, atras: 0.95 }
export const BOCA_DO_TANQUE: Record<string, BocaDoTanque> = {
  carcara: { lado: 1, atras: 0.95 }, tormenta: { lado: -1, atras: 0.95 }, sucuarana: { lado: 1, atras: 1.0 },
  brasa: { lado: -1, atras: 1.0 }, cangaceiro: { lado: 1, atras: 0.9 }, zenite: { lado: -1, atras: 1.05 },
  estrela: { lado: 1, atras: 1.05 }, raijin: { lado: -1, atras: 0.9 }, hayate: { lado: -1, atras: 0.9 },
  kitsune: { lado: 1, atras: 0.9 }, taifu: { lado: 1, atras: 0.9 }, oni: { lado: -1, atras: 0.9 },
  faisca: { lado: 1, atras: 0.85 }, tropeiro: { lado: -1, atras: 0.95 },
}
export const bocaDoTanque = (id?: string): BocaDoTanque => (id && BOCA_DO_TANQUE[id.split("-")[0]]) || BOCA_PADRAO

/**
 * O mecânico da mangueira: o ombro com o bico encaixado (rad, para a frente) e o bico (m, e
 * rad abaixo da horizontal), quanto ele entra na boca, o passo para trás depois de soltar, e
 * onde ficam ele e a bomba na garagem (m: x de um lado ao outro, z da porta para dentro; longe
 * do carrinho, dos pneus nas mantas e dos monitores de garagens3d.ts).
 */
export const ABASTECE = { ombro: 1.0, bico: 0.45, inclina: 0.5, entra: 0.06, recua: 0.55, espera: [1.7, 2.5], bomba: [2.6, 2.6], largura: 1.9 } as const
/** m do braço, do ombro à mão (o mesmo das ferramentas), e a altura do ombro em pé. */
const BRACO = 0.58, OMBRO = 1.36
/** Do corpo do mecânico até a ponta do bico encaixado: m para a frente e altura. */
export const PONTA_DO_BICO = {
  frente: BRACO * Math.sin(ABASTECE.ombro) + ABASTECE.bico * Math.cos(ABASTECE.inclina),
  alto: OMBRO - BRACO * Math.cos(ABASTECE.ombro) - ABASTECE.bico * Math.sin(ABASTECE.inclina),
}
/** m de lado do braço direito (o do bico): ele fica deslocado ao longo do carro para o bico cair na boca. */
const OMBRO_LADO = 0.265

/** m do meio do carro até onde o da mangueira fica com o bico encaixado. */
export const ladoDoAbastecedor = (largura: number = ABASTECE.largura) => largura / 2 - ABASTECE.entra + PONTA_DO_BICO.frente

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
  /**
   * m do meio do carro em que os dois do macaco esperam, do lado da garagem, já na frente e
   * atrás do lugar deles: só dão o passo de lado quando o carro para (eram 2,35 m, na diagonal,
   * e com a arrancada e a freada de gente de verdade o macaco subia tarde).
   */
  esperaMacaco: 1.7,
  /**
   * m que o macaco levanta o carro e s que leva para subir. Na descida o macaco solta e o carro
   * cai com a gravidade (0,07 m em ~0,12 s); antes ele descia num quadro só, um pulo na tela.
   */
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
 * O macaco de alavanca (estudo 19, frente 5: "o macaco que levanta o carro com o peso"), o da
 * frente e o de trás, como o de F1: um corpo só que gira no eixo das rodinhas. Puxando o cabo para
 * baixo, a sapata do outro lado sobe; primeiro ela só encosta embaixo do carro (o cabo desce
 * solto, rápido) e depois levanta o peso (devagar). Medidas em m e rad: o cabo, a sapata no corpo
 * do macaco (para o lado do carro, altura), o eixo das rodinhas; o cabo em pé (solto); a folga do
 * chão até o fundo do carro; rad/s do cabo descendo sem peso e voltando; m da sapata ao eixo da
 * frente e ao de trás; o ombro de quem segura o cabo (rad, para a frente).
 */
export const MACACO = { cabo: 1.1, sapata: [-0.32, 0.2] as const, eixo: 0.09, solto: 0.8, folga: 0.075, livre: 4, volta: 6, frente: 0.55, tras: 0.45, ombro: 1.0, corpo: 12 }
/** m da sapata acima do chão com o cabo a `b` rad. */
export const alturaDaSapata = (b: number) => MACACO.eixo + MACACO.sapata[0] * Math.sin(b) + MACACO.sapata[1] * Math.cos(b)
/** O ângulo do cabo em que a sapata fica a `h` m (ela desce quando o cabo sobe). */
function caboNaAltura(h: number) {
  let lo = 0, hi = MACACO.solto
  for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (alturaDaSapata(m) > h) lo = m; else hi = m }
  return (lo + hi) / 2
}
/** O cabo quando a sapata encosta no carro, e quando o carro chegou lá em cima. */
export const CABO = { encosta: caboNaAltura(MACACO.folga), ergueu: caboNaAltura(MACACO.folga + EQUIPE.ergue) }
/**
 * rad/s do cabo com o carro em cima: o que sobra do tempo de subir (EQUIPE.sobe, 0,3 s; o macaco
 * da F1 levanta em ~0,2–0,3 s) depois da descida solta.
 */
const CARGA = (CABO.encosta - CABO.ergueu) / (EQUIPE.sobe - (MACACO.solto - CABO.encosta) / MACACO.livre)

/**
 * O semáforo do box (o da F1 desde 2018, no lugar do pirulito): um poste na frente da vaga, do
 * lado da garagem, com a luz virada para o piloto: vermelha com o carro parado no serviço, verde
 * quando ele pode ir. m à frente da vaga, para o lado da garagem e a altura da luz.
 */
export const SEMAFORO = { frente: 4.1, lado: 1.4, alto: 2.2, cores: { vermelho: 0xff2a1a, verde: 0x22e05a, apagado: 0x2a2a2e } }

/**
 * Como a gente anda (polimento, 24/12: "tempo natural, acelera e freia, não começa e para
 * seco"). Antes cada mecânico saía e parava já a 4,2 m/s, de um quadro para o outro. Agora:
 * `acelera` m/s² para ganhar (ou mudar) a velocidade, `freia` m/s² chegando, e no último
 * palmo ele encosta devagar (`cauda`, 1/s). Quem segue uma coisa que anda (o pneu, a asa) vai
 * junto com ela (a velocidade do alvo entra direto), sem ficar para trás; um alvo que pula mais
 * que `salto` m de um quadro para o outro, ou anda mais rápido que `corrida` vezes o passo dele, é
 * um lugar novo, para onde ele vai andando.
 */
export const ANDAR = { acelera: 25, freia: 10, cauda: 14, salto: 0.3, corrida: 1.6 }

/**
 * Os braços (rad por s): cada ombro vai para a pose nova por igual, nunca de um quadro para o
 * outro (antes a pistola, o martelo e os braços erguidos trocavam de pose num quadro só).
 * `segue` é a rapidez (1/s) com que o braço alcança a pose e `teto` a velocidade máxima.
 */
export const BRACOS = { segue: 20, teto: 12 }

/** Gente em cada garagem: os seis da troca e, por último (o índice EQUIPE.pessoas), o da mangueira. */
export const NA_GARAGEM = EQUIPE.pessoas + 1
const ABASTECEDOR = EQUIPE.pessoas

/**
 * Pneus (fração do serviço, 2,6 s como uma parada de verdade; dono, 15/12: "parece que eles só
 * tiram e colocam o mesmo pneu de volta"): a pistola solta a porca; a roda velha sai do cubo;
 * o mecânico a larga deitada no chão atrás dele; anda até a nova (com a faixa do composto) que
 * esperava deitada na frente (`anda`); pega; encaixa no cubo; a pistola aperta; e ele ergue a
 * mão: pronto. Até 24/12 ele largava a velha e no mesmo quadro a nova já subia sozinha do chão,
 * 1,6 m longe dele, enquanto ele corria até lá.
 */
export const RODA = { solta: 0.1, saiu: 0.22, larga: 0.33, anda: 0.5, pega: 0.6, entrou: 0.72, aperta: 0.88 }

/** m/s² da queda do carro quando o macaco solta. */
const GRAVIDADE = 9.81

/** Suave nas pontas (0 a 1). */
const suave = (u: number) => { const v = Math.min(1, Math.max(0, u)); return v * v * (3 - 2 * v) }

/**
 * m: onde os pneus ficam deitados no chão (para a frente/trás da roda, para fora do carro) e a
 * roda solta. Eram ±0,8 m: 1,6 m de um ao outro, longe demais para o passo entre largar e pegar.
 */
const PNEU_CHAO = { novo: 0.55, velho: -0.55, fora: EQUIPE.ladoRoda + 0.75, cubo: 0.92, raio: 0.33 }

/**
 * Onde está o pneu que o mecânico da roda carrega, no carro (m para a frente da roda, m para
 * fora, altura) e quanto ele está de pé (1 de pé no cubo, 0 deitado no chão). null: não carrega.
 */
export function pneuNaMao(u: number): { f: number; l: number; h: number; pe: number; novo: boolean } | null {
  const R = RODA, C = PNEU_CHAO
  if (u < R.saiu || u >= R.pega) return null
  const novo = u >= R.larga
  // a velha do cubo ao chão de trás; a nova fica deitada até ele chegar e vai do chão ao cubo
  const k = novo ? suave((u - R.anda) / (R.pega - R.anda)) : suave((u - R.saiu) / (R.larga - R.saiu))
  const ida = novo ? 1 - k : k // 0 no cubo, 1 no chão
  const f = (novo ? C.novo : C.velho) * ida, l = C.cubo + EQUIPE.rodaSai + (C.fora - C.cubo - EQUIPE.rodaSai) * ida
  const h = C.raio + (0.13 - C.raio) * ida + 0.35 * Math.sin(Math.PI * ida) // um arco: sobe um pouco e desce
  return { f, l, h, pe: 1 - ida, novo }
}

/**
 * Onde fica o mecânico da roda na troca de pneus (m para a frente da roda, e se ele está nas
 * mãos com o pneu): junto do pneu que carrega e, entre largar a velha e pegar a nova, andando
 * de uma à outra por igual (de pé no meio do caminho). null: na roda, com a pistola.
 */
export function mecanicoNaRoda(u: number): { f: number; l: number; ag: number; carrega: boolean } | null {
  const R = RODA, C = PNEU_CHAO, m = pneuNaMao(u)
  if (!m) return null
  if (u >= R.larga && u < R.anda) {
    const k = (u - R.larga) / (R.anda - R.larga)
    return { f: C.velho + (C.novo - C.velho) * suave(k), l: C.fora, ag: 0.6 * (1 - Math.sin(Math.PI * k)), carrega: false }
  }
  return { f: m.f, l: m.l, ag: 0.6 + 0.4 * m.pe, carrega: true }
}

/** O que cada um faz agora: a ferramenta na mão e a pose dos braços. */
type Acao = "espera" | "roda" | "carrega" | "macaco" | "chave" | "painel" | "martelo" | "asa" | "mangueira" | "bico" | null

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

/**
 * Quem segura o cabo do macaco a `cabo` rad: m da sapata até ele (ao longo do carro), quanto
 * agacha para a mão chegar à ponta do cabo (o cabo desce, ele agacha e vai para trás, puxando) e o
 * ombro que leva a mão até lá.
 */
export function noMacaco(cabo: number, agacha?: number) {
  const M = MACACO, ponta = M.eixo + M.cabo * Math.sin(cabo)
  const ag = agacha ?? Math.min(1, Math.max(0, (OMBRO - ponta - BRACO * Math.cos(M.ombro)) / 0.42))
  const ombro = Math.acos(Math.min(1, Math.max(-1, (OMBRO - 0.42 * ag - ponta) / BRACO)))
  // da sapata ao eixo (o corpo do macaco deitado), do eixo à ponta do cabo, e da ponta ao corpo dele
  const f = -M.sapata[0] * Math.cos(cabo) + M.sapata[1] * Math.sin(cabo) + M.cabo * Math.cos(cabo) + BRACO * Math.sin(ombro)
  return { f, ag, ombro, ponta }
}

/** Onde o mecânico `j` fica e o que faz no serviço `o` (u: quanto do serviço já foi). */
function noServico(j: number, a: number, b: number, o: Tarefa, u: number, garagem: number, meia: number, cabo = MACACO.solto): [Lugar, Acao, number] {
  const base = lugares(a, b)[j]
  if (j >= 4) { const m = noMacaco(cabo), f = j === 4 ? a + MACACO.frente + m.f : -b - MACACO.tras - m.f; return [[f, 0, base[2]], "macaco", m.ag] }
  const esq = j % 2 === 0, s = esq ? 1 : -1, frente = j < 2, vira = esq ? -Math.PI / 2 : Math.PI / 2
  if (o === "pneus") {
    // com a roda fora, um passo para trás com ela; carregando, vai junto com o pneu
    const m = mecanicoNaRoda(u)
    if (m) return [[base[0] + m.f, s * (m.l + 0.55), base[2]], m.carrega ? "carrega" : null, m.ag]
    return [[base[0], s * (EQUIPE.ladoRoda + rodaFora(u)), base[2]], "roda", 1]
  }
  if (o === "frente" && frente) return [[a + 0.25, s * 1.15, vira], "chave", 0.25]
  // nas pontas da asa que carregam (a velha até o cavalete, depois a nova até o lugar), por fora
  // da lataria: a 0,9 m do meio eles ficavam dentro da traseira do carro (meia largura ~0,95 m);
  // a meia largura + 0,3 m, os braços esticados alcançam a ponta da asa
  // (o do lado de lá, levando a asa na diagonal entre o cavalete e o carro, ainda raspa a quina
  // de trás por ~0,2 s: o caminho e o tempo da asa são de modelo.ts, TROCA_ASA)
  if (o === "traseira" && !frente) { const m = asaNaTroca(u, garagem).mao; return [[-b + ASA_F + m.f, m.l + s * (meia + ASA_FORA), vira], "asa", 0] }
  // nas pontas do painel, para ele aparecer entre os dois
  if ((o === "esquerda" && esq) || (o === "direita" && !esq)) return [[frente ? 0.95 : -0.95, s * 1.6, vira], frente ? "painel" : "martelo", 0]
  // quem não está no serviço espera de pé na sua roda, com a pistola
  return [base, "espera", 0]
}

/**
 * Um mecânico: onde está (física), para onde olha, a fase do passo, quanto está agachado, a
 * velocidade (m/s, `vx`/`vy`, e `anda`, o tamanho dela), o alvo do quadro anterior (`ax`/`ay`)
 * e a velocidade do alvo que ele segue (`sx`/`sy`).
 */
interface Pessoa { x: number; y: number; face: number; passo: number; agacha: number; anda: number; acao: Acao; vx: number; vy: number; ax: number; ay: number; sx: number; sy: number; macaco: number }

interface Garagem {
  s: number
  pessoas: Pessoa[]
  /** Pose de onde o carro parou na troca (para saber quando ele já foi). */
  parou: { x: number; y: number } | null
  /** m que o carro está levantado agora, e a m/s com que ele cai quando o macaco solta. */
  ergue: number
  queda: number
  /** O ângulo do cabo dos dois macacos (rad: MACACO.solto em pé, CABO.ergueu com o carro no alto). */
  cabo: number
  /**
   * O cabo como o corpo de quem o segura acompanha (uma mola crítica, `MACACO.corpo` 1/s): o pé
   * dele não pode pular para trás junto com o cabo, que desce solto de uma vez.
   */
  caboPe: number; caboV: number
  /** A luz do semáforo agora. */
  luz: "vermelho" | "verde" | "apagado"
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
  /** O da mangueira está fora com o carro nesta passagem (abasteceu ou a prova tem combustível). */
  abasteceu: boolean
  /** O bico encaixado na boca agora, a bomba já borbulhando (som) e o clique de soltar já tocado. */
  engatado: boolean
  borbulha: boolean
  soltou: boolean
  /** Onde fica a bomba (física) e onde o da mangueira espera ao lado dela. */
  bomba: { x: number; y: number; psi: number }
  /** Por onde a mangueira passa no chão quando a boca fica do lado de lá do carro (atrás dele); null: reta até a bomba. */
  desvio: { x: number; y: number } | null
}

/**
 * Um barulho da equipe para o som tocar (som-do-box.ts): onde (física: x, y) e o quê. A bomba
 * borbulha `dur` s (o que falta do abastecimento) e o bico estala ao soltar.
 */
export interface SomDaEquipe { tipo: "parafusa" | "martela" | "abastece" | "solta"; x: number; y: number; dur?: number }

/** O eixo do cilindro da mangueira (o y do Three). */
const CIMA = new Vector3(0, 1, 0)

/**
 * O bico da mangueira no "braço" (a origem no ombro, a mão em -0,58 no y, como as ferramentas):
 * o punho preto na mão e o tubo de metal com o engate amarelo na ponta. O tubo sai da mão
 * `ABASTECE.inclina` abaixo da horizontal quando o ombro está em `ABASTECE.ombro`: encaixado,
 * a ponta cai em PONTA_DO_BICO.
 */
function bicoDaMangueira(): BufferGeometry {
  const A = ABASTECE, a = A.ombro + A.inclina, dx = Math.cos(a), dy = -Math.sin(a), r = Math.PI / 2 - a
  const ao = (g: BufferGeometry, t: number) => g.rotateZ(r).translate(dx * t, -BRACO + dy * t, 0)
  return mergeGeometries([
    pintada(new BoxGeometry(0.06, 0.15, 0.06).translate(0, -BRACO + 0.02, 0), 0x16171a),
    pintada(ao(new CylinderGeometry(0.03, 0.035, A.bico - 0.08, 8), (A.bico - 0.08) / 2), 0xb8bcc4),
    pintada(ao(new CylinderGeometry(0.055, 0.055, 0.09, 10), A.bico - 0.045), 0xf2c12e),
  ], false)!
}

/**
 * A bomba de combustível da garagem: a base, o tanque prateado com a faixa amarela, o visor
 * dos litros virado para a pit lane (+x), o mastro com o braço que segura a mangueira e o rolo
 * dela no lado.
 */
function bombaDeCombustivel(): BufferGeometry {
  const escuro = 0x2b2f36, ferro = 0x4b5563
  return mergeGeometries([
    pintada(new BoxGeometry(0.75, 0.06, 0.75).translate(0, 0.03, 0), escuro),
    pintada(new CylinderGeometry(0.3, 0.3, 1.35, 14).translate(0, 0.735, 0), 0xcfd4da),
    pintada(new CylinderGeometry(0.305, 0.305, 0.12, 14).translate(0, 1.05, 0), 0xfacc15),
    pintada(new CylinderGeometry(0.32, 0.32, 0.06, 14).translate(0, 1.44, 0), escuro),
    pintada(new BoxGeometry(0.04, 0.22, 0.24).translate(0.3, 0.8, 0), 0x111827),
    pintada(new BoxGeometry(0.01, 0.1, 0.17).translate(0.322, 0.82, 0), 0x22c55e),
    pintada(new BoxGeometry(0.06, 0.9, 0.06).translate(0, 1.92, 0), ferro),
    pintada(new BoxGeometry(0.6, 0.05, 0.05).translate(0.3, 2.35, 0), ferro),
    pintada(new CylinderGeometry(0.22, 0.22, 0.1, 12).rotateX(Math.PI / 2).translate(0, 0.6, 0.36), 0x1c1d21),
  ], false)!
}

const giro = (de: number, para: number) => Math.atan2(Math.sin(para - de), Math.cos(para - de))

/**
 * Um passo de `dt` s do mecânico rumo a (tx, ty), sem passar de `vel` m/s (ANDAR): ganha
 * velocidade aos poucos, freia chegando e acompanha o alvo que anda. Devolve se ele se mexeu.
 */
/** Onde quem espera fica: no alvo do quadro anterior (parando ali), ou onde está. */
const ondeParou = (pe: Pessoa): [number, number] => (Number.isFinite(pe.ax) ? [pe.ax, pe.ay] : [pe.x, pe.y])

function andar(pe: Pessoa, tx: number, ty: number, vel: number, dt: number, direto = false): boolean {
  const A = ANDAR
  if (direto) {
    // o puxão: reto até o alvo a `vel`, sem rampa (o passo para trás com o bico, ver o chamador)
    const dx = tx - pe.x, dy = ty - pe.y, d = Math.hypot(dx, dy), anda = Math.min(d, vel * dt)
    pe.ax = tx; pe.ay = ty
    pe.sx = pe.sy = 0
    if (anda < 1e-5) { pe.vx = pe.vy = 0; pe.anda = 0; return false }
    pe.vx = (dx / d) * (anda / dt); pe.vy = (dy / d) * (anda / dt); pe.anda = anda / dt
    pe.x += (dx / d) * anda; pe.y += (dy / d) * anda; pe.passo += anda * 3.4
    return true
  }
  let fx = 0, fy = 0
  if (dt > 0 && Number.isFinite(pe.ax)) {
    const jx = tx - pe.ax, jy = ty - pe.ay
    // mais rápido que alguém correndo com a peça (corrida × vel) não é o alvo andando, é um lugar novo
    const j2 = jx * jx + jy * jy, max = A.corrida * vel * dt
    if (j2 < A.salto * A.salto && j2 <= max * max) { fx = jx / dt; fy = jy / dt }
  }
  pe.ax = tx; pe.ay = ty
  const dx = tx - pe.x, dy = ty - pe.y, d = Math.hypot(dx, dy)
  const k = d > 1e-6 ? Math.min(vel, Math.sqrt(2 * A.freia * d), A.cauda * d) / d : 0
  // a rampa vale para o que falta até o alvo; a velocidade do alvo que anda (a peça na mão, que
  // já tem o seu próprio começo e fim suaves) entra inteira, senão a peça ia na frente das mãos
  const ox = pe.vx - pe.sx, oy = pe.vy - pe.sy, ux = dx * k - ox, uy = dy * k - oy, u = Math.hypot(ux, uy), lim = A.acelera * dt
  const r = u > lim ? lim / u : 1
  let vx = fx + ox + ux * r, vy = fy + oy + uy * r
  // seguindo, pode passar um pouco do seu passo (a asa da troca chega a ~6 m/s numa parada
  // curta), até `corrida` vezes ele
  const w = Math.hypot(vx, vy), teto = Math.min(A.corrida * vel, Math.max(vel, Math.hypot(fx, fy)))
  if (w > teto) { vx *= teto / w; vy *= teto / w }
  pe.vx = vx; pe.vy = vy; pe.sx = fx; pe.sy = fy
  const v = Math.hypot(vx, vy)
  pe.anda = v
  if (v * dt < 1e-5) { pe.vx = pe.vy = pe.sx = pe.sy = 0; pe.anda = 0; return false }
  pe.x += pe.vx * dt; pe.y += pe.vy * dt; pe.passo += v * dt * 3.4
  return true
}
/** m do eixo de trás até o meio da asa (para onde vão os dois de trás), e da lateral do carro até eles. */
const ASA_F = -0.35, ASA_FORA = 0.3

const idx = (p: Pista, s: number) => ((Math.round(s / (p.comprimento / p.n)) % p.n) + p.n) % p.n

/** As ferramentas na mão (uma InstancedMesh por tipo, nesta ordem). */
const FERRAMENTAS = ["pistola", "chave", "martelo", "bico"] as const
const BICO = FERRAMENTAS.indexOf("bico")

/**
 * A equipe do box de todas as garagens. Sem cena (testes), só a conta de onde cada um está.
 */
/** Qual carro a garagem atende primeiro, pela fase dele (uma vez: o passo roda a cada quadro). */
const ORDEM_DA_FASE: Readonly<Record<FaseNoBox, number>> = { troca: 0, fica: 1, sai: 2, vem: 3 }

export class EquipeDoBox {
  /** Os barulhos desde a última leitura (tirarSons): a pistola começando a girar e cada martelada. */
  private sons: SomDaEquipe[] = []

  readonly garagens: Garagem[]
  private partes: InstancedMesh[] = []
  private ferramentas: InstancedMesh[] = []
  private pecas: InstancedMesh[] = []
  /** Os pneus no chão: os novos (com a faixa do composto) esperando e os velhos largados. */
  private chao: InstancedMesh[] = []
  /** A mangueira (três trechos por garagem: da bomba ao desvio, ao pé do mecânico e à mão dele) e as bombas. */
  private mangueira: InstancedMesh | null = null
  private bombas: InstancedMesh | null = null
  /** Os macacos (dois por garagem) e os semáforos (um por garagem). */
  private macacos: InstancedMesh | null = null
  private semaforos: InstancedMesh | null = null
  private v1 = new Vector3()
  private v2 = new Vector3()
  private v3 = new Vector3()
  private v4 = new Vector3()
  private meio = new Vector3()
  private escala = new Vector3()
  private eixo = new Vector3()
  private gira = new Quaternion()
  private m = new Matrix4()
  private b = new Matrix4()
  private q = new Matrix4()
  private zero = new Matrix4().makeScale(0, 0, 0)
  private cor = new Color()
  private vista: Dano = novoDano()
  private t = 0
  /** O ângulo de cada ombro agora (dois por pessoa; NaN antes do primeiro quadro), o passo de agora e se algum ainda vai para a pose. */
  private ombros: Float32Array
  private dtPose = 0
  private bracosMexendo = false

  private p: Pista
  private pit: Pit

  constructor(p: Pista, pit: Pit, doJogador: number, cena?: Scene, minhas: CoresMinhas | null = null) {
    this.p = p; this.pit = pit
    this.ombros = new Float32Array(2 * pit.garagens.length * NA_GARAGEM).fill(NaN)
    this.garagens = pit.garagens.map((s) => {
      const [bx, by, bf] = this.naGaragem(s, ABASTECE.bomba[0], ABASTECE.bomba[1])
      const g: Garagem = {
        s, pessoas: [], parou: null, ergue: 0, queda: 0, cabo: MACACO.solto, caboPe: MACACO.solto, caboV: 0, luz: "apagado", quem: NaN, plano: null, feito: 0, agora: null, fora: new Float32Array(4), novas: [false, false, false, false], esconde: [false, false, false, false], asaU: -1, asaLado: pit.lado, mao: null, pneuU: -1, velhos: null,
        abasteceu: false, engatado: false, borbulha: false, soltou: false, bomba: { x: bx, y: by, psi: bf }, desvio: null,
      }
      for (let j = 0; j < NA_GARAGEM; j++) {
        const [x, y, face] = this.naPorta(s, j)
        g.pessoas.push({ x, y, face, passo: 0, agacha: 0, anda: 0, acao: null, vx: 0, vy: 0, ax: NaN, ay: NaN, sx: 0, sy: 0, macaco: j === 4 ? -pit.lado * Math.PI / 2 : pit.lado * Math.PI / 2 })
      }
      return g
    })
    if (cena) this.montar(cena, doJogador, minhas)
  }

  /**
   * O lugar de espera do mecânico `j` na garagem de `s`: em fila logo dentro da porta, olhando para
   * a pit lane. Não muda na prova: contado uma vez e guardado (só leitura; era um ponto e uma lista
   * novos por pessoa a cada quadro, mesmo com a equipe parada).
   */
  private naPorta(s: number, j: number): readonly [number, number, number] {
    let l = this.portas.get(s)
    if (!l) { l = []; this.portas.set(s, l) }
    return (l[j] ??= this.contarPorta(s, j))
  }
  private readonly portas = new Map<number, [number, number, number][]>()

  private contarPorta(s: number, j: number): [number, number, number] {
    // o da mangueira espera ao lado da bomba, mais para dentro; a fila dos seis fica como era
    if (j === ABASTECEDOR) return this.naGaragem(s, ABASTECE.espera[0], ABASTECE.espera[1])
    const p = this.p, L = this.pit.lado, i = idx(p, s + (j - (EQUIPE.pessoas - 1) / 2) * EQUIPE.fila)
    const q = pontoLateral(p, i, L * (portaDasGaragens(p) + EQUIPE.dentro))
    const h = p.rumo[i]
    return [q.x, q.y, Math.atan2(-L * Math.cos(h), L * Math.sin(h))]
  }

  /**
   * Um ponto da garagem de `s` nas medidas de garagens3d.ts (x de um lado ao outro, z da porta
   * para dentro), olhando para a pit lane. O +x da garagem anda contra a pista do lado esquerdo
   * (porNaPorta gira meia volta).
   */
  private naGaragem(s: number, x: number, z: number): [number, number, number] {
    const p = this.p, L = this.pit.lado, i = idx(p, s + x * (L === 1 ? -1 : 1))
    const q = pontoLateral(p, i, L * (portaDasGaragens(p) + z)), h = p.rumo[i]
    return [q.x, q.y, Math.atan2(-L * Math.cos(h), L * Math.sin(h))]
  }

  /** A garagem (índice) da vaga em `s`. */
  garagemDa(vaga: number): number {
    let k = 0
    const gs = this.pit.garagens
    for (let j = 0; j < gs.length; j++) if (Math.abs(gs[j] - vaga) < Math.abs(gs[k] - vaga)) k = j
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
    // a batida quando o martelo desce no painel: o braço do mecânico j (1,1 + 0,8·máx(0, sen(9t + j)))
    // volta ao painel na fase π e chega uns 0,42 rad depois, porque o braço segue a pose (BRACOS).
    // Antes o som caía na fase 0: até 0,13 s antes da pancada
    const jm = o === "esquerda" ? 2 : 3
    const batida = Math.floor((this.t * 9 + jm - Math.PI - Math.atan(9 / BRACOS.segue)) / (2 * Math.PI))
    if (onde && (o === "esquerda" || o === "direita") && batida !== g.batida) this.sons.push({ tipo: "martela", x: onde.x, y: onde.y })
    g.batida = batida
    if (this.sons.length > 16) this.sons.splice(0, this.sons.length - 16) // ninguém lendo (sem som)
  }

  /**
   * A bomba: começa a borbulhar quando o bico encaixa (o que falta do abastecimento) e o bico
   * estala quando o tanque enche ou a parada acaba antes. `T`: s do abastecimento desta parada.
   */
  private ouvirBomba(g: Garagem, T: number) {
    const onde = g.parou
    if (g.engatado && !g.borbulha && onde && T > g.feito) {
      this.sons.push({ tipo: "abastece", x: onde.x, y: onde.y, dur: T - g.feito })
      g.borbulha = true
    }
    const acabou = !g.plano || g.feito >= T
    if (g.borbulha && !g.soltou && acabou) {
      if (onde) this.sons.push({ tipo: "solta", x: onde.x, y: onde.y })
      g.soltou = true
    }
    if (!g.plano) { g.borbulha = false; g.soltou = false }
  }

  /**
   * Onde o da mangueira fica com o carro na vaga (m para a frente, m para a esquerda, para onde
   * olha, no carro): esperando um passo para fora do caminho, encaixado na boca do tanque (de
   * frente para o carro, o braço direito, o do bico, na altura dela) ou, cheio, um passo para
   * trás. Com o lado do carro em serviço na lateral, ele fica um tico mais para fora (o painel
   * novo está lá), com o bico encostado nele.
   */
  private lugarDoAbastecedor(g: Garagem, c: CarroNoBox, pose: { x: number; y: number; psi: number; a: number; b: number }, vem: boolean, enchendo: boolean): Lugar {
    const boca = bocaDoTanque(c.carro), s = boca.lado
    const f = -pose.b + boca.atras + s * OMBRO_LADO
    // a boca do lado de lá da garagem: a mangueira dá a volta por trás do carro (não passa por baixo)
    if (s !== this.pit.lado) {
      const cs = Math.cos(pose.psi), sn = Math.sin(pose.psi), atras = -pose.b - EQUIPE.macacoTras - 0.9
      g.desvio = { x: pose.x + cs * atras, y: pose.y + sn * atras }
    } else g.desvio = null
    const painel = g.agora?.o === (s > 0 ? "esquerda" : "direita")
    let l = vem ? EQUIPE.ladoRoda + EQUIPE.espera + 0.35 : ladoDoAbastecedor(c.largura) + (painel ? 0.35 : 0)
    if (!vem && !enchendo) l += ABASTECE.recua
    return [f, s * l, -s * Math.PI / 2]
  }

  passo(carros: readonly CarroNoBox[], dt: number) {
    this.t += dt
    const ordem = ORDEM_DA_FASE
    let mexeu = false
    // (laços sem closure: a equipe anda a cada quadro, mesmo parada)
    for (let k = 0; k < this.garagens.length; k++) {
      const g = this.garagens[k]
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
      if (foi) { g.parou = null; g.velhos = null; g.abasteceu = false; g.desvio = null }
      // o da mangueira: sai com a equipe quando a prova tem combustível, ou quando a parada pede litros
      const T = g.plano ? tempoDoAbastecimento(g.plano) : 0
      if (vaiTrocar && T > 0) g.abasteceu = true
      const comMangueira = !!c && !foi && c.fase !== "fica" && (!!c.abastece || g.abasteceu)
      const enchendo = vaiTrocar && g.feito < T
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
      g.engatado = false
      for (let j = 0; j < g.pessoas.length; j++) {
        const pe = g.pessoas[j]
        let tx: number, ty: number, tf: number, vel = EQUIPE.corre, ag = 0
        pe.acao = null
        if (j === ABASTECEDOR) {
          // com a mangueira: até a boca do tanque e de volta à bomba (o bico sempre na mão)
          const lugar = comMangueira && pose ? this.lugarDoAbastecedor(g, c!, pose, vem, enchendo) : null
          if (lugar) {
            const [f, l, o] = lugar, cs = Math.cos(pose!.psi), sn = Math.sin(pose!.psi)
            tx = pose!.x + cs * f - sn * l; ty = pose!.y + sn * f + cs * l; tf = pose!.psi + o
          } else if (comMangueira) { [tx, ty] = ondeParou(pe); tf = pe.face } // esperando o carro sair
          else { const np = this.naPorta(g.s, j); tx = np[0]; ty = np[1]; tf = np[2]; vel = EQUIPE.volta }
          pe.acao = enchendo && lugar ? "mangueira" : "bico"
        } else if (pose && L) {
          let lugar: Lugar = L[j]
          if (vem) {
            // fora do caminho: os das rodas um passo para fora, os do macaco do lado da garagem
            const [f, l, o] = L[j]
            lugar = j < 4 ? [f, Math.sign(l) * (EQUIPE.ladoRoda + EQUIPE.espera), o] : [f, G * EQUIPE.esperaMacaco, -G * Math.PI / 2]
            pe.acao = j < 4 ? "espera" : null
          } else if (vaiTrocar && g.agora) {
            const [l, acao, a] = noServico(j, pose.a, pose.b, g.agora.o, g.agora.u, G, (c?.largura ?? ABASTECE.largura) / 2, g.caboPe)
            lugar = l; pe.acao = acao; ag = a
          } else if (c?.fase !== "fica") pe.acao = j < 4 ? "espera" : null
          const [f, l, o] = lugar, cs = Math.cos(pose.psi), sn = Math.sin(pose.psi)
          tx = pose.x + cs * f - sn * l; ty = pose.y + sn * f + cs * l; tf = pose.psi + o
        } else if (c && !foi) { [tx, ty] = ondeParou(pe); tf = pe.face; pe.acao = j < 4 ? "espera" : null } // esperando o carro sair
        else { const np = this.naPorta(g.s, j); tx = np[0]; ty = np[1]; tf = np[2]; vel = EQUIPE.volta }
        // o da mangueira, com o tanque cheio, puxa o bico e dá o passo para trás num tranco: a
        // bomba para ~0,13 s antes do fim da troca de pneus e o passo tem de caber ali
        // (abastecimento.test.ts); o resto da equipe anda com rampa (ANDAR)
        const puxa = j === ABASTECEDOR && vaiTrocar && T > 0 && !enchendo
        if (andar(pe, tx, ty, vel, dt, puxa)) mexeu = true
        const dx = tx - pe.x, dy = ty - pe.y, d = Math.hypot(dx, dy)
        // de longe olha para onde anda; chegando, para onde o lugar manda
        const olha = d > 0.4 ? Math.atan2(dy, dx) : tf
        const vira = giro(pe.face, olha)
        if (Math.abs(vira) > 1e-3) { pe.face += vira * Math.min(1, dt * 9); mexeu = true }
        const chegou = d < 0.35
        if (chegou && j < EQUIPE.pessoas) prontos++ // o macaco espera os seis, não o da mangueira
        if (j === ABASTECEDOR && chegou && pe.acao === "mangueira") g.engatado = true
        // o macaco gira de do lado dele (levando o macaco, rente ao carro) para a frente (embaixo do carro) quando ele chega para levantar
        if (j === 4 || j === 5) {
          const quer = pe.acao === "macaco" && chegou ? 0 : (j === 4 ? -G : G) * Math.PI / 2, d = quer - pe.macaco
          if (Math.abs(d) > 1e-4) { pe.macaco += Math.sign(d) * Math.min(Math.abs(d), 5 * dt); mexeu = true }
        }
        const agacha = chegou ? ag : 0
        if (pe.agacha !== agacha) { pe.agacha += Math.sign(agacha - pe.agacha) * Math.min(Math.abs(agacha - pe.agacha), dt * 4); mexeu = true }
      }
      // o macaco: sobe com a equipe no lugar e fica em cima a parada toda; no fim solta e o carro
      // cai com a gravidade (antes descia num quadro só)
      // o cabo desce solto até a sapata encostar e depois com o peso do carro (MACACO); soltando, o
      // cabo volta e o carro cai com a gravidade
      const ergue = vaiTrocar && (g.ergue > 0 || g.cabo < MACACO.solto - 1e-6 || prontos >= EQUIPE.pessoas - 1)
      const antes = g.ergue, caboAntes = g.cabo
      if (ergue) {
        // solto até encostar (sem passar do ponto num quadro só) e daí com o peso
        g.cabo = g.cabo > CABO.encosta ? Math.max(CABO.encosta, g.cabo - MACACO.livre * dt) : Math.max(CABO.ergueu, g.cabo - CARGA * dt)
        g.ergue = Math.min(EQUIPE.ergue, Math.max(0, alturaDaSapata(g.cabo) - MACACO.folga)); g.queda = 0
        if (g.cabo - CABO.ergueu < 1e-6) g.ergue = EQUIPE.ergue
      } else {
        g.cabo = Math.min(MACACO.solto, g.cabo + MACACO.volta * dt)
        if (g.ergue > 0) { g.queda += GRAVIDADE * dt; g.ergue = Math.max(0, g.ergue - g.queda * dt) } else g.queda = 0
      }
      const w = MACACO.corpo
      g.caboV += (w * w * (g.cabo - g.caboPe) - 2 * w * g.caboV) * dt; g.caboPe += g.caboV * dt
      if (g.ergue !== antes || g.cabo !== caboAntes || Math.abs(g.caboV) > 1e-4) mexeu = true
      // o semáforo: vermelho com o carro no serviço, verde quando ele pode ir
      const luz = vaiTrocar ? "vermelho" : c?.fase === "sai" && !foi ? "verde" : "apagado"
      if (luz !== g.luz) { g.luz = luz; mexeu = true }
      if (c?.fase === "fica" && prontos > 0) mexeu = true // a festa não para
      if (vaiTrocar) mexeu = true // as ferramentas não param
      this.ouvirBomba(g, T)
    }
    this.dtPose = dt
    if (this.partes.length && (mexeu || this.bracosMexendo || this.festa(carros))) this.posar(carros)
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

  private festa(carros: readonly CarroNoBox[]) { for (const c of carros) if (c.fase === "fica") return true; return false }

  private montar(cena: Scene, doJogador: number, minhas: CoresMinhas | null) {
    const n = this.garagens.length * NA_GARAGEM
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
    // um material só para o corpo todo (e os pneus no chão): todos com a cor por vértice e por
    // instância, então o mesmo programa; antes eram sete materiais iguais
    const doCorpo = new MeshLambertMaterial({ vertexColors: true }), soDeVertice = new MeshLambertMaterial({ vertexColors: true })
    this.partes = [
      new InstancedMesh(coxa, doCorpo, 2 * n),
      new InstancedMesh(canela, doCorpo, 2 * n),
      new InstancedMesh(tronco, doCorpo, n),
      new InstancedMesh(casco, doCorpo, n),
      new InstancedMesh(braco, doCorpo, 2 * n),
      new InstancedMesh(viseira, new MeshPhongMaterial({ color: 0x22303c, transparent: true, opacity: 0.35, depthWrite: false, shininess: 120, specular: 0x8899aa }), n),
      // na cor de destaque: o cinto e a faixa do peito
      // (anéis achatados como o tronco, colados nele: o cinto embaixo, na curva, e a faixa no peito)
      new InstancedMesh(mergeGeometries([new CylinderGeometry(0.125, 0.12, 0.07, 16).scale(1, 1, 1.55), new CylinderGeometry(0.137, 0.137, 0.06, 16).scale(1, 1, 1.55).translate(0, 0.38, 0)], false)!, new MeshLambertMaterial(), n),
      new InstancedMesh(rosto, doCorpo, n),
    ]
    const cor = new Color()
    GARAGENS.equipes.forEach((equipe, k) => {
      const id = identidade(equipe, doJogador, minhas)
      for (let j = 0; j < NA_GARAGEM; j++) {
        const u = k * NA_GARAGEM + j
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
      bico: { geo: bicoDaMangueira(), mat: soDeVertice },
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
    const pneu = new InstancedMesh(rodaNoChao, doCorpo, 2 * R4)
    for (let n = 0; n < 2 * R4; n++) pneu.setColorAt(n, cor.setHex(n >= R4 ? 0xc4b8a8 : 0xffffff))
    const faixa = new InstancedMesh(new RingGeometry(0.22, 0.3, 24).rotateX(-Math.PI / 2).translate(0, 0.137, 0), new MeshLambertMaterial(), R4)
    for (let n = 0; n < R4; n++) faixa.setColorAt(n, cor.setHex(0xfacc15))
    this.chao = [pneu, faixa]
    // a mangueira (preta, três trechos por garagem) e a bomba de cada garagem, ao lado da porta,
    // parada no lugar dela: as matrizes das bombas sobem uma vez só
    this.mangueira = new InstancedMesh(new CylinderGeometry(0.03, 0.03, 1, 6), new MeshLambertMaterial({ color: 0x1c1d21 }), 3 * G)
    const bombas = new InstancedMesh(bombaDeCombustivel(), soDeVertice, G)
    this.garagens.forEach((g, k) => {
      this.b.makeRotationY(g.bomba.psi).setPosition(g.bomba.x, alturaNaPista(this.p, g.bomba.x, g.bomba.y), -g.bomba.y)
      bombas.setMatrixAt(k, this.b)
    })
    this.bombas = bombas
    // os macacos: o corpo deitado (vermelho), a sapata e o poste dela, o cabo com a barra de
    // pegar, e as rodinhas no eixo (a origem): um corpo só, girando no eixo (+x é o lado do cabo)
    const M = MACACO
    this.macacos = new InstancedMesh(mergeGeometries([
      pintada(new BoxGeometry(0.42, 0.06, 0.22).translate(-0.15, 0.04, 0), 0xd11a2a),
      pintada(new BoxGeometry(0.05, 0.16, 0.05).translate(M.sapata[0], M.sapata[1] - 0.09, 0), 0x2b2f36),
      pintada(new BoxGeometry(0.12, 0.035, 0.28).translate(M.sapata[0], M.sapata[1], 0), 0x111111),
      pintada(new CylinderGeometry(0.02, 0.02, M.cabo, 6).rotateZ(Math.PI / 2).translate(M.cabo / 2, 0.02, 0), 0xb8bcc4),
      pintada(new CylinderGeometry(0.022, 0.022, 0.4, 6).rotateX(Math.PI / 2).translate(M.cabo, 0.02, 0), 0x16171a),
      ...[-1, 1].map((z) => pintada(new CylinderGeometry(M.eixo, M.eixo, 0.04, 10).rotateX(Math.PI / 2).translate(0, 0, z * 0.13), 0x1c1d21)),
    ], false)!, soDeVertice, 2 * G)
    // o semáforo: poste e caixa quase pretos e a luz branca; a cor da instância acende a luz
    const sem = new InstancedMesh(mergeGeometries([
      pintada(new CylinderGeometry(0.04, 0.05, SEMAFORO.alto, 8).translate(0, SEMAFORO.alto / 2, 0), 0x0c0c0c),
      pintada(new BoxGeometry(0.2, 0.42, 0.24).translate(0, SEMAFORO.alto + 0.12, 0), 0x101010),
      pintada(new CylinderGeometry(0.075, 0.075, 0.02, 14).rotateZ(Math.PI / 2).translate(0.105, SEMAFORO.alto + 0.12, 0), 0xffffff),
    ], false)!, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }), G)
    this.garagens.forEach((g, k) => {
      const i = idx(this.p, g.s - PIT.vaga + SEMAFORO.frente), h = this.p.rumo[i], q = pontoLateral(this.p, i, faixaTrabalho(this.p, this.pit) + this.pit.lado * SEMAFORO.lado)
      // a luz (+x) virada para quem chega na vaga
      this.b.makeRotationY(h + Math.PI).setPosition(q.x, alturaNaPista(this.p, q.x, q.y), -q.y)
      sem.setMatrixAt(k, this.b); sem.setColorAt(k, cor.setHex(SEMAFORO.cores.apagado))
    })
    this.semaforos = sem
    for (const m of this.todas()) { m.frustumCulled = false; cena.add(m) }
    this.posar([])
  }

  /** Todas as malhas da equipe (para pôr na cena, subir as matrizes e destruir). */
  private todas(): InstancedMesh[] {
    return [...this.partes, ...this.ferramentas, ...this.pecas, ...this.chao, ...(this.mangueira ? [this.mangueira] : []), ...(this.bombas ? [this.bombas] : []),
      ...(this.macacos ? [this.macacos] : []), ...(this.semaforos ? [this.semaforos] : [])]
  }

  /**
   * A mangueira de uma garagem: da bomba pelo chão (por trás do carro, quando a boca fica do lado
   * de lá) até o pé do mecânico, e dali até a mão dele, no bico. `mao`: o ângulo do ombro direito.
   */
  private posarMangueira(g: Garagem, k: number, pe: Pessoa, mao: number) {
    const M = this.mangueira
    if (!M) return
    const p = this.p, ag = pe.agacha
    const naMao = this.v1.set(BRACO * Math.sin(mao), OMBRO - 0.42 * ag - BRACO * Math.cos(mao), OMBRO_LADO).applyMatrix4(this.b)
    const noPe = this.v2.set(-0.35, 0, 0.15).applyMatrix4(this.b)
    noPe.y = alturaNaPista(p, noPe.x, -noPe.z) + 0.03
    const bomba = this.v4.set(g.bomba.x, alturaNaPista(p, g.bomba.x, g.bomba.y) + 0.03, -g.bomba.y)
    const meio = g.desvio ? this.v3.set(g.desvio.x, alturaNaPista(p, g.desvio.x, g.desvio.y) + 0.03, -g.desvio.y) : this.v3.addVectors(bomba, noPe).multiplyScalar(0.5)
    this.trecho(M, 3 * k, bomba, meio)
    this.trecho(M, 3 * k + 1, meio, noPe)
    this.trecho(M, 3 * k + 2, noPe, naMao)
  }

  /** Um trecho reto da mangueira de `de` a `ate` (o cilindro de 1 m esticado entre os dois). */
  private trecho(M: InstancedMesh, n: number, de: Vector3, ate: Vector3) {
    const d = this.eixo.subVectors(ate, de), len = d.length()
    if (len < 1e-3) { M.setMatrixAt(n, this.zero); return }
    this.gira.setFromUnitVectors(CIMA, d.divideScalar(len))
    this.m.compose(this.meio.addVectors(de, ate).multiplyScalar(0.5), this.gira, this.escala.set(1, len, 1))
    M.setMatrixAt(n, this.m)
  }

  /** As matrizes de cada parte de cada mecânico, das ferramentas e das peças. */
  /**
   * O ombro `n` indo para a pose `alvo` (BRACOS), no passo de agora: devolve onde ele está. Na
   * primeira vez vai direto (montando a cena).
   */
  private seguirBraco(n: number, alvo: number): number {
    const antes = this.ombros[n], dt = this.dtPose
    if (!Number.isFinite(antes)) { this.ombros[n] = alvo; return alvo }
    const B = BRACOS, passo = Math.max(-B.teto * dt, Math.min(B.teto * dt, (alvo - antes) * Math.min(1, B.segue * dt)))
    const agora = antes + passo
    this.ombros[n] = agora
    if (Math.abs(alvo - agora) > 1e-3) this.bracosMexendo = true
    return agora
  }

  private posar(carros: readonly CarroNoBox[]) {
    this.bracosMexendo = false
    const [coxas, canelas, troncos, cabecas, bracos, viseiras, faixas, rostos] = this.partes, p = this.p, t = this.t
    // (laços sem closure: roda a cada quadro em que a equipe se mexe, para cada pessoa)
    for (let k = 0; k < this.garagens.length; k++) {
      const g = this.garagens[k]
      const c = carroDa(carros, g.quem)
      const festa = c?.fase === "fica", venceu = festa && !!c?.venceu
      const u0 = g.agora?.u ?? 0
      for (let j = 0; j < g.pessoas.length; j++) {
        const pe = g.pessoas[j]
        const u = k * NA_GARAGEM + j, ag = pe.agacha
        const parado = pe.anda < 0.2
        // pula (o vencedor) quando chegou ao carro
        const pulo = venceu && parado ? 0.22 * Math.abs(Math.sin(t * 6 + j * 0.9)) : 0
        const h = alturaNaPista(p, pe.x, pe.y) + pulo
        this.b.makeRotationY(pe.face).setPosition(pe.x, h, -pe.y)
        const quadril = 0.8 - 0.42 * ag
        const balanco = parado ? 0 : Math.sin(pe.passo) * Math.min(0.7, pe.anda * 0.2)
        // correndo, o corpo vai para a frente (~12° a 4 m/s), girando no quadril
        const inclina = -Math.min(0.21, pe.anda * 0.05), si = Math.sin(inclina), ci = Math.cos(inclina)
        const macaco = (j === 4 || j === 5) && !festa
        const a = parado ? pe.acao : pe.acao === "espera" || pe.acao === "roda" ? "espera" : null
        let ferramenta = -1, mao = 1
        for (let lado = 0; lado < 2; lado++) {
          const s = lado ? 1 : -1
          // agachado: um joelho no chão (a canela deitada para trás) e o outro pé firme na frente,
          // com a coxa deitada; andando, o joelho dobra na perna que vai para trás
          const { a1, joelho, a2 } = pernaNaPose(quadril, ag, s * balanco, lado, _perna)
          this.parte(coxas, 2 * u + lado, 0, quadril, s * 0.11, a1)
          this.parte(canelas, 2 * u + lado, PERNA.coxa * Math.sin(a1), joelho, s * 0.11, a2)
          // treme: a vibração da ferramenta, rápida demais para o braço seguir (entra por cima da pose)
          let ombro: number, treme = 0
          if (j === ABASTECEDOR) {
            // o bico na mão direita: encaixado na boca (o braço firme, tremendo de leve com a bomba)
            // ou carregado baixo; a esquerda segura a mangueira. Ele não larga o bico nem na festa
            const encaixado = pe.acao === "mangueira" && parado
            ombro = lado ? (encaixado ? ABASTECE.ombro : 0.45 - 0.5 * balanco) : encaixado ? 0.7 : 0.25 - s * balanco
            if (lado && encaixado) treme = 0.012 * Math.sin(t * 41)
            if (lado) ferramenta = BICO
          } else if (venceu && parado) ombro = 2.8 + 0.15 * Math.sin(t * 6 + j)
          else if (festa && parado) ombro = 1.25 + 0.3 * Math.sin(t * 14 + j + lado * Math.PI) // aplaudindo
          else if (a === "roda") {
            // a pistola na porca (treme apertando e soltando); com a roda fora, as mãos nela; no
            // fim a mão livre sobe: a roda dele está pronta
            const bate = u0 < RODA.solta || (u0 >= RODA.entrou && u0 < RODA.aperta) ? 0.05 * Math.sin(t * 70) : 0
            const pronto = u0 >= RODA.aperta || g.agora?.o !== "pneus"
            ombro = u0 >= RODA.solta && u0 < RODA.entrou ? 1.05 : !lado && pronto ? 2.75 : 1.25
            if (ombro === 1.25) treme = bate
            if (lado) ferramenta = 0
          } else if (a === "carrega") ombro = 0.95 + 0.25 * (pneuNaMao(u0)?.pe ?? 0) // as duas mãos no pneu
          else if (macaco) ombro = noMacaco(g.cabo, ag).ombro // as duas mãos na ponta do cabo
          else if (a === "chave") { ombro = lado ? 1.35 + 0.3 * Math.sin(t * 7 + j) : 1.1; if (lado) ferramenta = 1 }
          else if (a === "painel") ombro = 1.45 // segurando o painel novo no lugar
          else if (a === "martelo") { ombro = lado ? 1.1 + 0.8 * Math.max(0, Math.sin(t * 9 + j)) : 1.0; if (lado) ferramenta = 2 }
          else if (a === "asa") {
            // com a asa na mão, os braços na altura dela (deitada no cavalete fica baixa); indo de um cavalete ao outro, soltos
            const m = asaNaTroca(u0, this.pit.lado)
            ombro = m.carrega ? Math.max(0.55, Math.min(1.9, 1.4 + 1.3 * m.mao.h)) : -s * balanco
          }
          else { ombro = -s * balanco; if (lado && a === "espera") ferramenta = 0 }
          ombro = this.seguirBraco(2 * u + lado, ombro) + treme
          this.parte(bracos, 2 * u + lado, -0.56 * si, quadril + 0.56 * ci, s * 0.265, ombro)
          if (lado) mao = ombro
        }
        this.parte(troncos, u, -0.3 * si, quadril + 0.3 * ci, 0, inclina)
        this.parte(cabecas, u, -0.77 * si, quadril + 0.77 * ci, 0, inclina)
        this.parte(viseiras, u, -0.77 * si, quadril + 0.77 * ci, 0, inclina)
        this.parte(rostos, u, -0.77 * si, quadril + 0.77 * ci, 0, inclina)
        this.parte(faixas, u, -0.06 * si, quadril + 0.06 * ci, 0, inclina)
        if (j === 4 || j === 5) this.posarMacaco(k, j - 4, pe, mao, inclina)
        for (let n = 0; n < this.ferramentas.length; n++) {
          const f = this.ferramentas[n]
          if (n === ferramenta) this.parte(f, u, -0.56 * si, quadril + 0.56 * ci, 0.265, mao)
          else f.setMatrixAt(u, this.zero)
        }
        if (j === ABASTECEDOR) this.posarMangueira(g, k, pe, mao)
      }
      this.posarPecas(g, k, c)
      this.posarPneus(g, k, c)
      this.semaforos?.setColorAt(k, this.cor.setHex(SEMAFORO.cores[g.luz]))
    }
    // as bombas não se mexem: as matrizes delas já subiram ao montar
    for (const m of this.todas()) { if (m === this.bombas) continue; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true }
  }

  /**
   * O macaco `n` (0 o da frente, 1 o de trás) da garagem `k`, na mão de quem o leva: o eixo das
   * rodinhas fica à frente da mão (o ombro `mao`), na direção do macaco (o rumo dele mais o giro de
   * levar), e o cabo inclinado no ângulo de agora.
   */
  private posarMacaco(k: number, n: number, pe: Pessoa, mao: number, inclina: number) {
    const M = this.macacos
    if (!M) return
    const g = this.garagens[k], b = g.cabo, rumo = pe.face + pe.macaco
    const naMao = BRACO * Math.sin(mao) - (OMBRO - 0.8) * Math.sin(inclina), fora = MACACO.cabo * Math.cos(b)
    const x = pe.x + Math.cos(pe.face) * naMao + Math.cos(rumo) * fora, y = pe.y + Math.sin(pe.face) * naMao + Math.sin(rumo) * fora
    this.q.makeRotationY(rumo + Math.PI).setPosition(x, alturaNaPista(this.p, x, y) + MACACO.eixo, -y)
    this.m.makeRotationZ(b)
    M.setMatrixAt(2 * k + n, this.q.multiply(this.m))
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
      const C = PNEU_CHAO
      const novoNoChao = troca && g.pneuU < RODA.larga
      if (novoNoChao) { pneu.setMatrixAt(n, this.pneuNoCarro(troca, j, s, C.novo, C.fora, 0.13, 0)); faixa.setMatrixAt(n, this.m); faixa.setColorAt(n, cor) }
      else { pneu.setMatrixAt(n, this.zero); faixa.setMatrixAt(n, this.zero) }
      pneu.setMatrixAt(R4 + n, g.velhos ? this.pneuNoCarro(g.velhos, j, s, C.velho, C.fora, 0.13, 0) : this.zero)
    }
  }

  /** O pneu `j` (lado `s`) a (f, l, h) do carro `q`, `pe` 0 deitado a 1 de pé com a faixa para fora (em `this.m`). */
  private pneuNoCarro(q: { x: number; y: number; psi: number; a: number; b: number }, j: number, s: number, f: number, l: number, h: number, pe: number, ergue = 0) {
    const ff = (j < 2 ? q.a : -q.b) + f, cs = Math.cos(q.psi), sn = Math.sin(q.psi)
    const x = q.x + cs * ff - sn * s * l, y = q.y + sn * ff + cs * s * l
    this.b.makeRotationY(q.psi).setPosition(x, alturaNaPista(this.p, x, y) + h + ergue, -y)
    return this.m.multiplyMatrices(this.b, this.q.makeRotationX(-s * (Math.PI / 2) * pe))
  }

  /** Uma parte no ponto (x, y, z) do corpo, girada `rz` (para a frente) em volta do ponto. */
  private parte(m: InstancedMesh, u: number, x: number, y: number, z: number, rz: number) {
    this.q.makeRotationZ(rz).setPosition(x, y, z)
    this.m.multiplyMatrices(this.b, this.q)
    m.setMatrixAt(u, this.m)
  }

  destruir() {
    for (const m of this.todas()) { m.removeFromParent(); m.geometry.dispose(); (m.material as MeshLambertMaterial).dispose(); m.dispose() }
    this.partes = []; this.ferramentas = []; this.pecas = []; this.chao = []; this.mangueira = null; this.bombas = null; this.macacos = null; this.semaforos = null
  }
}

/**
 * A bandeirada: rad que a haste vai para cada lado, a fração disso que vem do ombro, s até o
 * movimento abrir todo, e a rapidez (rad/s) da ida e volta. O fiscal de verdade agita a
 * quadriculada num oito a ~1 balanço por segundo (antes 0,67), o corpo torcendo junto (`torce`
 * rad), e o pano vem atrasado, arrastado pelo ar (`arrasto`: m de curva do pano por rad/s da haste).
 */
export const BANDEIRA = { lado: 0.9, ombro: 0.35, comeca: 0.6, vel: 6.3, torce: 0.12, arrasto: 0.05 }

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
  /** O braço erguido do fiscal (a haste vai na mão dele) e o ângulo dele parado. */
  private braco: Group | null
  private bracoBase = 0
  /** s desde que a bandeira apareceu (zera quando some). */
  private t = 0
  private fiscal: Group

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
    this.fiscal = fiscal
    // a haste vai na mão do braço erguido (o ombro balança junto com a bandeira); antes ela
    // girava solta no ar em cima de um braço parado
    this.braco = ((fiscal.userData.bracos as Group[] | undefined) ?? [])[0] ?? null
    if (this.braco) { this.bracoBase = this.braco.rotation.z; this.haste.position.set(0, -0.6, 0.1); this.braco.add(this.haste) }
    else this.haste.position.set(0.5, 1.1 + 2.0, 0.1)
    const vara = new Mesh(new CylinderGeometry(0.025, 0.025, 1.4, 6).translate(0, 0.7, 0), new MeshLambertMaterial({ color: 0x3b3b3b }))
    this.haste.add(vara)
    const geo = new PlaneGeometry(1.1, 0.75, 10, 1).translate(0.55, 1.4 - 0.375, 0)
    this.pano = new Mesh(geo, new MeshBasicMaterial({ map: texBandeira(), side: DoubleSide }))
    this.base = Float32Array.from(geo.attributes.position.array as Float32Array)
    this.haste.add(this.pano)
    if (!this.braco) this.grupo.add(this.haste)
    this.grupo.visible = false
    this.passo(true, 0)
    this.grupo.visible = false
  }

  /** Agita a bandeira (`ligada`) ou esconde o fiscal. */
  passo(ligada: boolean, dt: number) {
    this.grupo.visible = ligada
    if (!ligada) { this.t = 0; return }
    this.t += dt
    const t = this.t, k = suave(t / BANDEIRA.comeca)
    // o oito no ar: a haste vai de um lado a outro (0,9 rad, um terço disso no ombro) e balança
    // para a frente e para trás; começa parada e abre o movimento em BANDEIRA.comeca s
    const B = BANDEIRA, lado = B.lado * k * Math.sin(t * B.vel)
    // a rapidez da haste (rad/s): o pano se curva para trás dela
    const giro = B.lado * k * B.vel * Math.cos(t * B.vel)
    this.fiscal.rotation.y = B.torce * lado / B.lado
    if (this.braco) {
      this.braco.rotation.z = this.bracoBase + BANDEIRA.ombro * lado
      this.haste.rotation.z = 0.25 - this.bracoBase + (1 - BANDEIRA.ombro) * lado
    } else this.haste.rotation.z = 0.25 + lado
    this.haste.rotation.x = 0.35 * k * Math.sin(t * 2 * B.vel)
    // o pano ondula, mais na ponta solta
    const pos = this.pano.geometry.attributes.position, a = pos.array as Float32Array
    for (let v = 0; v < pos.count; v++) {
      const x = this.base[3 * v]
      a[3 * v + 2] = this.base[3 * v + 2] + Math.sin(x * 6 - t * 14) * 0.09 * x * (0.35 + 0.65 * k) - B.arrasto * giro * x * x
    }
    pos.needsUpdate = true
  }

  destruir() {
    this.grupo.removeFromParent()
    this.grupo.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); const m = o.material as MeshBasicMaterial; m.map?.dispose(); m.dispose() } })
  }
}
