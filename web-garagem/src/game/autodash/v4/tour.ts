// AutoDash V4 — o "Tour das novidades" (estudo 22, frente 9). Dono, 26/12: "montar um preview de
// tudo que eu preciso ver, com uma opção pra eu passar ou voltar pro próximo item, pique do F8".
//
// Aqui ficam a lista (só dados: fácil de editar), o índice (sessionStorage, sobrevive ao recarregar
// e à troca lobby↔jogo) e o que cada item grava nas chaves que o jogo já lê. As opções do jogador
// são guardadas antes do primeiro item e voltam ao sair. Sem React e sem Three: o jogo importa
// daqui só o F6; a barra é pages/autodash-v4/Tour.tsx.
import { CHAVE_ESTACAO, CHAVE_TEMPO } from "./clima"
import { CHAVE_HORA, CHAVE_NEVOA } from "./hora"
import { type Escolhas, CHAVE_MODO_LOBBY, gravarEscolhas, lerEscolhas } from "./lobby"
import { CHAVE_JEITO_RIVAIS, gravarJeitoDosRivais } from "./opcoes"
import { type Preparacao, PREPARACAO_ORIGINAL, gravarPreparacao, lerPreparacao } from "./preparacao"
import type { JeitoDosRivais } from "./disputa"
import {
  CHAVE_ACERTO, CHAVE_AJUDAS, CHAVE_CAMBIO, CHAVE_CAMERA, CHAVE_CARRO, CHAVE_CLASSIFICACAO, CHAVE_COMBUSTIVEL, CHAVE_DANO, CHAVE_DRIFT,
  CHAVE_DRIFT_PARQUE, CHAVE_DRIFT_TRASEIRA, CHAVE_DRS, CHAVE_LARGADA, CHAVE_PICAPE, CHAVE_PISTA, CHAVE_PNEU, CHAVE_POLICIA, CHAVE_QUANTOS,
  CHAVE_RIVAIS, CHAVE_SAFETY_CAR, CHAVE_TRANSITO, CHAVE_VIA, CHAVE_VOLTAS_CORRIDA,
} from "./salvos"
import { CHAVE_VISUAL, lerVisual } from "./visual"

/**
 * O que o item abre: a abertura, uma corrida (com `cena`, a vitrine do F8 já nela), a sala do
 * sorteio ou uma janela do lobby.
 */
export type AbreTour =
  | { tipo: "abertura" | "sorteio" | "carreira" | "garagem" }
  | { tipo: "jogo"; cena?: string }

export interface ItemTour {
  /** O número que aparece na barra ("9a", "9b"...). */
  numero: string
  titulo: string
  olhar: string
  abre: AbreTour
  /** Por cima de `NEUTRO`; sem isto o item usa as opções do próprio jogador. */
  escolhas?: Partial<Escolhas>
  jeito?: JeitoDosRivais
  preparacao?: { carro: string; pecas: Partial<Preparacao> }
  /** A barra embaixo, para não tapar o letreiro da vitrine (alto à esquerda). */
  embaixo?: boolean
}

/** O ponto de partida de todo item com opções: o que o jogador tinha escolhido não muda o que se vê. */
export const NEUTRO: Partial<Escolhas> = {
  modo: "relogio", rivais: null, transito: false, drift: false, parque: false, picape: false, dano: false, acerto: "",
  voltas: 0, quantos: 3, largada: "meio", classificacao: false, safety: true, combustivel: false, pneu: "auto", drs: "f1",
  camera: 0, hora: "pista", nevoa: false, estacao: "pista", tempo: "seco",
}

const corrida = (pista: string, carro: string, voltas: 3 | 5 | 8, extra: Partial<Escolhas> = {}): Partial<Escolhas> =>
  ({ modo: "corrida", rivais: "pareo", pista, carro, voltas, ...extra })
const livre = (pista: string, carro: string): Partial<Escolhas> => ({ modo: "relogio", pista, carro })
const cena = (id: string): AbreTour => ({ tipo: "jogo", cena: id })

export const ITENS_TOUR: readonly ItemTour[] = [
  {
    numero: "1", titulo: "Abertura", abre: { tipo: "abertura" },
    olhar: "os quatro JDM de noite em Shibuya, o som e o logo no fim; qualquer tecla pula",
  },
  {
    numero: "2", titulo: "Circuito de Shibuya", abre: { tipo: "jogo" }, escolhas: corrida("shibuya", "taifu", 3, { quantos: 5, hora: "noite" }),
    olhar: "3 voltas à noite: cruzamento, telões, neon, viaduto e o reflexo no chão",
  },
  {
    numero: "3", titulo: "Shibuya na chuva", abre: { tipo: "jogo" }, escolhas: corrida("shibuya", "raijin", 3, { quantos: 3, hora: "noite", tempo: "chuva", camera: 3 }),
    olhar: "de dentro: as gotas no para-brisa, o limpador varrendo e os faróis na chuva",
  },
  {
    numero: "4", titulo: "Chuva de verdade (F8)", abre: cena("chuva"), escolhas: livre("proto-1", "raijin"), embaixo: true,
    olhar: "as gotas sobem com a velocidade, o limpador varre, a refração e os faróis no asfalto molhado",
  },
  {
    numero: "5", titulo: "Rivais sujos", abre: { tipo: "jogo" }, escolhas: corrida("proto-1", "kitsune", 5, { quantos: 7 }), jeito: "sujos",
    olhar: "espremem na saída, mergulham na freada, freada de teste (rara) e a direção de prova pune com +3 s",
  },
  {
    numero: "6", titulo: "Resistência", abre: { tipo: "jogo" }, escolhas: corrida("serra-longa", "kitsune", 8, { dano: true }),
    preparacao: { carro: "kitsune", pecas: { freio: 3 } },
    olhar: "o estado do carro no HUD (FREIO, MOTOR, CHASSI) e o freio leve cedendo depois de umas 4 voltas",
  },
  {
    numero: "7", titulo: "Fim de corrida (F8)", abre: cena("fim"), escolhas: livre("proto-1", "kitsune"), embaixo: true,
    olhar: "volta de desaceleração, fila no parque fechado, a festa da equipe e o pódio",
  },
  {
    numero: "8", titulo: "Champanhe no pódio (F8)", abre: cena("champanhe"), escolhas: livre("proto-1", "kitsune"), embaixo: true,
    olhar: "os troféus, o vencedor chacoalha, a rolha voa e o jato cai em arco nos outros",
  },
  {
    numero: "9a", titulo: "Fundo vivo: Sertão", abre: { tipo: "jogo" }, escolhas: livre("sertao", "hayate"),
    olhar: "a feira, os cata-ventos e a vida em volta da pista",
  },
  {
    numero: "9b", titulo: "Fundo vivo: Porto", abre: { tipo: "jogo" }, escolhas: livre("porto", "hayate"),
    olhar: "o terminal e os barcos no fundo",
  },
  {
    numero: "9c", titulo: "Fundo vivo: Litoral", abre: { tipo: "jogo" }, escolhas: livre("litoral-longo", "hayate"),
    olhar: "a vila, o mar e os barcos",
  },
  {
    numero: "10", titulo: "Sorteio online", abre: { tipo: "sorteio" },
    olhar: "sozinho, os bots entram em 30 s; depois vêm a votação e a oficina",
  },
  {
    numero: "11", titulo: "Carreira-história", abre: { tipo: "carreira" },
    olhar: "os capítulos, as cenas entre as corridas e os rivais com nome",
  },
  {
    numero: "12", titulo: "Visuais de Shibuya", abre: { tipo: "garagem" }, escolhas: livre("shibuya", "taifu"),
    olhar: "na aba Estilo, os quatro prontos \"Shibuya · ...\" (Tufão, Raposa, Trovão e Demônio)",
  },
]
/** Quantos assuntos (o 9 tem três pistas). */
export const TOTAL_TOUR = new Set(ITENS_TOUR.map((i) => parseInt(i.numero, 10))).size

// ---- o índice ----------------------------------------------------------------------------------

export const CHAVE_TOUR = "autodash_v4_tour"
/** As opções de antes do tour: na aba (sessionStorage) e no navegador, se a aba fechar no meio. */
export const CHAVE_TOUR_ANTES = "autodash_v4_tour_antes"

export interface EstadoTour {
  ativo: boolean
  i: number
  /** A barra à mostra (F6). */
  visivel: boolean
  /** O item atual foi montado pelo tour (o F6 no meio de uma corrida só abre a barra). */
  montou: boolean
  /** Sobe a cada vez que a página precisa montar de novo. */
  vez: number
}
const PARADO: EstadoTour = { ativo: false, i: 0, visivel: true, montou: false, vez: 0 }

const armazem = (qual: "sessionStorage" | "localStorage"): Storage | null => {
  try { return globalThis[qual] ?? null } catch { return null }
}
const lerDe = (qual: "sessionStorage" | "localStorage", k: string): string | null => {
  try { return armazem(qual)?.getItem(k) ?? null } catch { return null }
}
/** Grava (null apaga); cheio ou bloqueado, segue só na memória. */
const porEm = (qual: "sessionStorage" | "localStorage", k: string, v: string | null) => {
  try { if (v === null) armazem(qual)?.removeItem(k); else armazem(qual)?.setItem(k, v) } catch { /* sem armazém */ }
}

const prender = (i: number) => Math.max(0, Math.min(ITENS_TOUR.length - 1, Math.trunc(i) || 0))
function doArmazem(): EstadoTour {
  try {
    const o = JSON.parse(lerDe("sessionStorage", CHAVE_TOUR) ?? "null") as Partial<EstadoTour> | null
    return o ? { ativo: !!o.ativo, i: prender(o.i ?? 0), visivel: o.visivel !== false, montou: !!o.montou, vez: Number(o.vez) || 0 } : PARADO
  } catch { return PARADO }
}

let estado: EstadoTour | null = null
const ouvintes = new Set<() => void>()
export const lerTour = (): EstadoTour => (estado ??= doArmazem())
export const assinarTour = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f) } }
/** Só para os testes: esquece a memória e relê o armazenamento (como um recarregar). */
export const relerTour = () => { estado = null }

function mudar(p: Partial<EstadoTour>) {
  estado = { ...lerTour(), ...p }
  porEm("sessionStorage", CHAVE_TOUR, JSON.stringify(estado))
  for (const f of ouvintes) f()
}

/** Vai para o item `i` (nas pontas, fica) e pede para montá-lo. */
export const irPara = (i: number) => mudar({ ativo: true, visivel: true, montou: true, i: prender(i), vez: lerTour().vez + 1 })
export const proximo = () => { const t = lerTour(); if (t.i < ITENS_TOUR.length - 1) irPara(t.i + 1) }
export const anterior = () => { const t = lerTour(); if (t.i > 0) irPara(t.i - 1) }
export const repetir = () => irPara(lerTour().i)

/** `?tour`: começa no item 1; com o tour já andando (recarregou), fica onde estava. */
export function comecarTour() {
  const t = lerTour()
  if (!t.ativo) irPara(0)
  else if (!t.montou || !t.visivel) mudar({ montou: true, visivel: true })
}

export function sairDoTour() {
  const t = lerTour()
  // só a barra aberta pelo F6: fecha sem tirar ninguém da corrida
  mudar({ ativo: false, montou: false, visivel: true, i: 0, vez: t.montou ? t.vez + 1 : t.vez })
}

/** F6 no jogo: abre a barra (sem trocar o que está na tela) e depois esconde e mostra. */
export function alternarBarraDoTour() {
  const t = lerTour()
  mudar(t.ativo ? { visivel: !t.visivel } : { ativo: true, visivel: true })
}

// ---- as opções do jogador ----------------------------------------------------------------------

/** Tudo que um item (ou as teclas do jogo durante ele) pode gravar, fora a preparação. */
const CHAVES_DE_OPCOES = [
  CHAVE_MODO_LOBBY, CHAVE_PISTA, CHAVE_CARRO, CHAVE_PICAPE, CHAVE_ACERTO, CHAVE_RIVAIS, CHAVE_TRANSITO, CHAVE_VIA, CHAVE_DANO, CHAVE_POLICIA,
  CHAVE_DRIFT, CHAVE_DRIFT_TRASEIRA, CHAVE_DRIFT_PARQUE, CHAVE_LARGADA, CHAVE_QUANTOS, CHAVE_VOLTAS_CORRIDA, CHAVE_SAFETY_CAR,
  CHAVE_COMBUSTIVEL, CHAVE_DRS, CHAVE_CLASSIFICACAO, CHAVE_CAMERA, CHAVE_CAMBIO, CHAVE_AJUDAS, CHAVE_PNEU, CHAVE_HORA, CHAVE_NEVOA,
  CHAVE_ESTACAO, CHAVE_TEMPO, CHAVE_JEITO_RIVAIS, CHAVE_VISUAL,
]
/** Os carros em que o tour mexe na preparação (ou na garagem). */
const carrosDoTour = () => [...new Set(ITENS_TOUR.flatMap((i) => [i.preparacao?.carro, i.abre.tipo === "garagem" ? i.escolhas?.carro : undefined]).filter((c): c is string => !!c))]

interface Antes { chaves: Record<string, string | null>; preparacoes: Record<string, Preparacao> }
const lerAntes = (): Antes | null => {
  try { return JSON.parse(lerDe("sessionStorage", CHAVE_TOUR_ANTES) ?? lerDe("localStorage", CHAVE_TOUR_ANTES) ?? "null") as Antes | null } catch { return null }
}

/** Guarda as opções do jogador (uma vez por tour: não troca pelas de um item). */
export function guardarOpcoes() {
  if (lerAntes()) return
  const antes: Antes = {
    chaves: Object.fromEntries(CHAVES_DE_OPCOES.map((k) => [k, lerDe("localStorage", k)])),
    preparacoes: Object.fromEntries(carrosDoTour().map((c) => [c, lerPreparacao(c)])),
  }
  porEm("sessionStorage", CHAVE_TOUR_ANTES, JSON.stringify(antes))
  porEm("localStorage", CHAVE_TOUR_ANTES, JSON.stringify(antes))
}

function repor(a: Antes) {
  for (const [k, v] of Object.entries(a.chaves)) porEm("localStorage", k, v)
  for (const [c, p] of Object.entries(a.preparacoes)) gravarPreparacao(c, p)
}

/** Devolve as opções de antes do tour e esquece a cópia. */
export function devolverOpcoes() {
  const a = lerAntes()
  if (a) repor(a)
  porEm("sessionStorage", CHAVE_TOUR_ANTES, null)
  porEm("localStorage", CHAVE_TOUR_ANTES, null)
}

/** A aba do tour fechou no meio: na visita seguinte as opções voltam. */
export function devolverSeSobrou() {
  if (!lerTour().ativo) devolverOpcoes()
}

/**
 * Grava o que o item precisa, partindo sempre das opções do jogador (o item sem escolhas fica
 * com elas, não com as do item anterior).
 */
export function montarItem(item: ItemTour) {
  guardarOpcoes()
  repor(lerAntes() ?? { chaves: {}, preparacoes: {} })
  if (item.escolhas) {
    const e: Escolhas = { ...lerEscolhas(), ...NEUTRO, ...item.escolhas }
    // a pintura é a do carro do item (gravarEscolhas a gravaria por cima da dele)
    gravarEscolhas({ ...e, pintura: lerVisual(e.carro).pintura })
    gravarJeitoDosRivais(item.jeito ?? "duros")
  }
  // a preparação também é por item: o carro sai de fábrica, só com as peças pedidas
  if (item.preparacao) gravarPreparacao(item.preparacao.carro, { ...PREPARACAO_ORIGINAL, ...item.preparacao.pecas })
}
