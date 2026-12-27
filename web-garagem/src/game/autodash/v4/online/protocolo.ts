// AutoDash V4 — protocolo das salas ao vivo (E2; ADR 0017; 06-online-host.md, seção 5).
// Dois canais: `evento` (JSON, confiável e em ordem) e `estado` (binário de 60 bytes, 30 Hz,
// sem retransmissão). Tudo que chega de outro jogador é dado de fora: validado aqui, e o que
// não passa é jogado fora sem lançar exceção.
import { ESTACOES, TEMPOS, type Estacao, type Tempo } from "../clima"
import type { Furos, Rodas } from "../dano"
import type { FaseSafetyCar } from "../safetycar"
import { type Composto, LISTA_COMPOSTOS } from "../pneus"
import { NIVEIS, type Nivel } from "../ritmo"
import type { ViaTransito } from "../salvos"
import { type VisualCarro, normalizarVisual } from "../visual"
import { type VisualPiloto, normalizarPiloto } from "../traje"
import type { Classe } from "../carros"
import { JEITOS_DOS_RIVAIS, JEITO_DOS_RIVAIS_PADRAO, type JeitoDosRivais } from "../disputa"
import { AJUSTES_FINOS, GRUPOS_PREP, PREPARACAO_ORIGINAL, type Preparacao } from "../preparacao"

/**
 * Sobe quando o formato muda: versões diferentes não entram na mesma sala. 2: visual do carro no
 * "ola". 3: "chegada" sem tempo (desclassificado na arrancada). 5: clima da sala. 6: pneus e
 * dano ligados pelo dono. 8: trânsito com amigos (a via, o placar e o pacote de transito-sala.ts). 9: a estética por
 * disciplina no visual (estudo 14), e a mensagem cabe em 8000 caracteres (12 receitas maiores).
 * 10: o dano e o pneu de cada um vão no pacote de estado (60 bytes). 11: a "pista" (a chuva do
 * "Vai chover" e o safety car), que o dono decide e manda a todos. 12 (estudo 22): a sala de
 * sorteio (votação, carro de cada um e a oficina com a preparação no perfil) e o jeito dos bots.
 */
export const VERSAO_PROTOCOLO = 12
/**
 * Carros por sala, gente e bots somados (dono, 08/12: "total de 12 é mais legal"). Era 4
 * (decisão C1). 4: sala com espera (carro do dono, pronto), bots e classificação.
 */
export const MAX_JOGADORES = 12

/**
 * `visual`: a receita do carro dele (visual.ts), para cada um ver o carro do outro como ele é.
 * `pronto`: marcou que está pronto na espera; `bot`: carro do computador, que o dono simula.
 */
export interface Jogador {
  id: number; nome: string; idFisica: string; carro: string; pintura: number; visual: VisualCarro; pronto: boolean; bot: boolean
  /** O traje (traje.ts): o macacão de cada um, para os outros verem no carro dele (22/12). Ausente: o de fábrica. */
  piloto?: VisualPiloto
  /** A preparação da oficina do sorteio (por cima do acerto do `idFisica`); ausente: o carro original. */
  prep?: Preparacao
}

/** A classe que se vota no sorteio; "qualquer" sorteia a classe também (todos na mesma). */
export type ClasseSorteio = Classe | "qualquer"
export const CLASSES_SORTEIO: readonly ClasseSorteio[] = ["rua", "gt", "prototipo", "qualquer"]
/** As fases da sala de sorteio: esperando gente, votando e na oficina (depois, a pista). */
export type FaseSorteio = "espera" | "votacao" | "oficina"
export interface Voto { id: number; classe: ClasseSorteio; classif: boolean }
/**
 * A sala de sorteio (dono, 26/12: "um modo aleatório, sempre track, que sorteia carro, track
 * específica e te dá um tanto de dinheiro X"): a fase e até quando (relógio da sala, ms), os
 * votos, o que a votação decidiu e a semente de onde sai tudo (online/sorteio.ts).
 */
export interface EstadoSorteio {
  fase: FaseSorteio; ate: number; semente: number; votos: Voto[]
  classe: Classe | null; classif: boolean | null
  /** R$ da oficina num carro de rua (oficina.ts, `orcamentoDo` escala pela classe). */
  orcamento: number
}

/**
 * O que o dono escolhe na espera: o carro de todos (cada um escolhe o acerto e a estética dele),
 * os bots (quantos e o nível), os minutos de classificação (0: sem, a grade é a ordem da sala)
 * e se já começou (todos vão da espera para a pista).
 */
/** estacao e tempo: o cenário e a pista molhada ou com neve são os mesmos para todos (o dono escolhe). */
/** pneus e dano: desgaste com pit lane e batidas que amassam (dono, 09/12: desligados por padrão). */
/**
 * `reviver` (7, dono 10/12): com o carro destruído, o guincho leva e ele volta na garagem com dano
 * zero e pneu novo, e segue na prova; sem, fica fora. As voltas da sala 0 são livres (não acaba).
 */
export interface CfgSala {
  carro: string; bots: number; nivel: Nivel; classif: number; estacao: Estacao; tempo: Tempo; pneus: boolean; dano: boolean; reviver: boolean
  /** Sala de trânsito: mão dupla ou expressa (trafego.ts). */ via: ViaTransito
  /** O safety car na sala de corrida com voltas (o dono escolhe; ligado de início). */ safety: boolean
  /** Como os bots disputam (estudo 22: educados, duros ou sujos; o dono escolhe). */ rivais: JeitoDosRivais
  /** Só na sala de sorteio. */ sorteio: EstadoSorteio | null
  iniciou: boolean
}
export const CFG_PADRAO: CfgSala = { carro: "carcara", bots: 0, nivel: "pareo", classif: 0, estacao: "pista", tempo: "seco", pneus: false, dano: false, reviver: true, via: "expressa", safety: true, rivais: JEITO_DOS_RIVAIS_PADRAO, sorteio: null, iniciou: false }
/** Minutos de classificação que a sala oferece (0: sem). */
export const CLASSIF_SALA = [0, 2, 5] as const

/**
 * A pista da sala, que só o dono decide (dono, 22/12: "para todo mundo poder ver as coisas
 * iguais"): a chuva do "Vai chover" (quanta cai e quanto a pista está molhada) e o safety car
 * (a fase e onde ele está). Os outros aplicam o que chega; ninguém sorteia nada.
 */
export interface PistaDaSala {
  /** Relógio da sala (ms) em que o dono mandou: o convidado adianta o safety car pelo atraso. */
  em: number
  chuva: { forca: number; molhada: number } | null
  sc: EstadoSC | null
}
/** O safety car como a sala o manda (safetycar.ts). */
export interface EstadoSC { fase: FaseSafetyCar; s: number; m: number; v: number; naPit: boolean; vezes: number }
const FASES_SC: readonly FaseSafetyCar[] = ["fora", "pista", "entrando", "relargada"]

/** O placar de um jogador na sala de trânsito: os pontos da rodada, a melhor dela e o combo. */
export interface PlacarSala { pontos: number; melhor: number; combo: number }

export type Evento =
  /** convidado → host, logo ao conectar */
  | { t: "ola"; v: number; fisica: number; pista: string; idFisica: string; carro: string; nome: string; pintura: number; visual: VisualCarro; piloto?: VisualPiloto }
  /** host → convidado: não pode entrar (e fecha) */
  | { t: "recusa"; motivo: string }
  /** host → todos: quem está na sala e como ela está; `voce` é o id de quem recebe */
  | { t: "sala"; voce: number; voltas: number; pista: string; jogadores: Jogador[]; cfg: CfgSala }
  /** convidado → host: o carro dele (acerto no idFisica), a estética, a preparação do sorteio e se está pronto */
  | { t: "perfil"; idFisica: string; carro: string; visual: VisualCarro; pronto: boolean; prep?: Preparacao }
  /** convidado → host: o voto dele na sala de sorteio */
  | { t: "voto"; classe: ClasseSorteio; classif: boolean }
  /** host → todos: a classificação vai de `em` até `ate` (relógio da sala, ms) */
  | { t: "classif"; em: number; ate: number }
  /** convidado → host: a melhor volta dele na classificação (null: nenhuma valeu) */
  | { t: "volta"; tempo: number | null }
  /** relógio: convidado manda a hora dele; o host devolve com a hora da sala */
  | { t: "ping"; a: number }
  | { t: "pong"; a: number; h: number }
  /** host → todos: o semáforo começa em `em` (relógio da sala, ms) com esta sorte; `grade`: os ids da pole para trás */
  | { t: "largada"; em: number; sorte: number; grade: number[] }
  /** convidado → host: terminei a prova em `tempo` s (relógio da sala); null: fora (queimou ou desclassificado) */
  | { t: "chegada"; tempo: number | null }
  /** host → todos: a ordem (null = não terminou ou saiu) */
  | { t: "resultado"; ordem: { id: number; tempo: number | null }[]; final: boolean }
  /** convidado → host: o meu placar no trânsito */
  | ({ t: "placar" } & PlacarSala)
  /** host → todos: o placar de cada um */
  | { t: "placares"; lista: ({ id: number } & PlacarSala)[] }
  /** host → todos: a chuva e o safety car (`PistaDaSala`), algumas vezes por segundo */
  | ({ t: "pista" } & PistaDaSala)
  /** host → todos: alguém saiu */
  | { t: "saiu"; id: number }
  /** host → todos: o dono fechou a sala */
  | { t: "fim" }

const texto = (v: unknown, max: number): v is string => typeof v === "string" && v.length > 0 && v.length <= max
const inteiro = (v: unknown, lo: number, hi: number): v is number => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi
const numero = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v)
const pontos = (v: unknown): v is number => numero(v) && v >= 0 && v < 1e10
const placar = (o: Record<string, unknown>): PlacarSala | null =>
  pontos(o.pontos) && pontos(o.melhor) && inteiro(o.combo, 0, 99) ? { pontos: o.pontos, melhor: o.melhor, combo: o.combo } : null
const tempo = (v: unknown): v is number => numero(v) && v >= 0 && v < 3600
/** A receita vem de fora: tem de ser um objeto; campo estranho vira o padrão (normalizarVisual). */
const visual = (v: unknown): VisualCarro | null => (v && typeof v === "object" && !Array.isArray(v) ? normalizarVisual(v) : null)

function jogador(j: unknown): Jogador | null {
  const o = j as Record<string, unknown>
  if (!o || typeof o !== "object") return null
  const vis = visual(o.visual)
  return inteiro(o.id, 0, MAX_JOGADORES - 1) && texto(o.nome, 12) && texto(o.idFisica, 40) && texto(o.carro, 40) && inteiro(o.pintura, 0, 99) && vis
    ? { id: o.id, nome: o.nome, idFisica: o.idFisica, carro: o.carro, pintura: o.pintura, visual: vis, pronto: o.pronto === true, bot: o.bot === true, ...(o.piloto ? { piloto: normalizarPiloto(o.piloto) } : {}), ...comPrep(o.prep) } : null
}

/**
 * A preparação vinda de fora: cada grupo um índice que existe e cada ajuste fino dentro do
 * limite; o que não for, original. Não é objeto: sem preparação. (O orçamento, quem confere é o
 * dono da sala: oficina.ts, `limparPrep`.)
 */
export function prepDeFora(v: unknown): Preparacao | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null
  const o = v as Record<string, unknown>, p: Preparacao = { ...PREPARACAO_ORIGINAL }
  for (const g of GRUPOS_PREP) { const k = o[g.chave]; if (inteiro(k, 0, g.pecas.length - 1)) p[g.chave] = k }
  for (const a of AJUSTES_FINOS) { const k = o[a.chave]; if (inteiro(k, -a.max, a.max) && k !== 0) p[a.chave] = k }
  return p
}
const comPrep = (v: unknown) => { const p = prepDeFora(v); return p ? { prep: p } : {} }

function sorteioDeFora(v: unknown): EstadoSorteio | null | undefined {
  if (v === null || v === undefined) return null
  const o = v as Record<string, unknown>
  if (typeof o !== "object" || !["espera", "votacao", "oficina"].includes(o.fase as string) || !numero(o.ate) || !inteiro(o.semente, 0, 0xffffffff) || !inteiro(o.orcamento, 0, 1e7)) return undefined
  if (!Array.isArray(o.votos) || o.votos.length > MAX_JOGADORES) return undefined
  const votos = o.votos.map((x: Record<string, unknown>) => (x && inteiro(x.id, 0, MAX_JOGADORES - 1) && CLASSES_SORTEIO.includes(x.classe as ClasseSorteio) && typeof x.classif === "boolean" ? { id: x.id, classe: x.classe as ClasseSorteio, classif: x.classif } : null))
  if (!votos.every((x) => x)) return undefined
  const classe = o.classe === null || o.classe === undefined ? null : CLASSES_SORTEIO.includes(o.classe as ClasseSorteio) && o.classe !== "qualquer" ? o.classe as Classe : undefined
  if (classe === undefined) return undefined
  return { fase: o.fase as FaseSorteio, ate: o.ate, semente: o.semente, votos: votos as Voto[], classe, classif: typeof o.classif === "boolean" ? o.classif : null, orcamento: o.orcamento }
}

function cfg(c: unknown): CfgSala | null {
  const o = c as Record<string, unknown>
  if (!o || typeof o !== "object") return null
  const sorteio = sorteioDeFora(o.sorteio)
  if (sorteio === undefined) return null
  const rivais = JEITOS_DOS_RIVAIS.some((j) => j.id === o.rivais) ? o.rivais as JeitoDosRivais : JEITO_DOS_RIVAIS_PADRAO
  return texto(o.carro, 40) && inteiro(o.bots, 0, MAX_JOGADORES - 1) && NIVEIS.includes(o.nivel as Nivel) && inteiro(o.classif, 0, 30) && typeof o.iniciou === "boolean" && typeof o.pneus === "boolean" && typeof o.dano === "boolean" && typeof o.reviver === "boolean" && (o.via === "dupla" || o.via === "expressa")
    && ESTACOES.some((e) => e.id === o.estacao) && TEMPOS.some((t) => t.id === o.tempo)
    ? { carro: o.carro, bots: o.bots, nivel: o.nivel as Nivel, classif: o.classif, estacao: o.estacao as Estacao, tempo: o.tempo as Tempo, pneus: o.pneus, dano: o.dano, reviver: o.reviver, via: o.via, safety: o.safety !== false, rivais, sorteio, iniciou: o.iniciou } : null
}

const fracao = (v: unknown): v is number => numero(v) && v >= 0 && v <= 1
function estadoSC(v: unknown): EstadoSC | null {
  const o = v as Record<string, unknown>
  if (!o || typeof o !== "object") return null
  return FASES_SC.includes(o.fase as FaseSafetyCar) && numero(o.s) && o.s >= 0 && o.s < 1e5 && numero(o.m) && Math.abs(o.m) < 1e7 && numero(o.v) && o.v >= 0 && o.v < 100
    && typeof o.naPit === "boolean" && inteiro(o.vezes, 0, 9)
    ? { fase: o.fase as FaseSafetyCar, s: o.s, m: o.m, v: o.v, naPit: o.naPit, vezes: o.vezes } : null
}

/** Ids de uma grade: inteiros da sala, sem repetir. */
const grade = (g: unknown): number[] | null =>
  Array.isArray(g) && g.length <= MAX_JOGADORES && g.every((x) => inteiro(x, 0, MAX_JOGADORES - 1)) && new Set(g).size === g.length ? g as number[] : null

/** Texto de um canal → evento válido, ou null. */
export function lerEvento(dado: unknown): Evento | null {
  if (typeof dado !== "string" || dado.length > 8000) return null
  let o: Record<string, unknown>
  try { o = JSON.parse(dado) } catch { return null }
  if (!o || typeof o !== "object") return null
  switch (o.t) {
    case "ola": {
      const vis = visual(o.visual)
      return inteiro(o.v, 0, 999) && inteiro(o.fisica, 0, 999) && texto(o.pista, 40) && texto(o.idFisica, 40) && texto(o.carro, 40) && texto(o.nome, 12) && inteiro(o.pintura, 0, 99) && vis
        ? { t: "ola", v: o.v, fisica: o.fisica, pista: o.pista, idFisica: o.idFisica, carro: o.carro, nome: o.nome, pintura: o.pintura, visual: vis, ...(o.piloto ? { piloto: normalizarPiloto(o.piloto) } : {}) } : null
    }
    case "recusa": return texto(o.motivo, 200) ? { t: "recusa", motivo: o.motivo } : null
    case "sala": {
      if (!inteiro(o.voce, 0, MAX_JOGADORES - 1) || !inteiro(o.voltas, 0, 9) || !texto(o.pista, 40) || !Array.isArray(o.jogadores) || o.jogadores.length > MAX_JOGADORES) return null
      const js = o.jogadores.map(jogador), c = cfg(o.cfg)
      return js.every((j) => j) && c ? { t: "sala", voce: o.voce, voltas: o.voltas, pista: o.pista, jogadores: js as Jogador[], cfg: c } : null
    }
    case "perfil": {
      const vis = visual(o.visual)
      return texto(o.idFisica, 40) && texto(o.carro, 40) && vis && typeof o.pronto === "boolean" ? { t: "perfil", idFisica: o.idFisica, carro: o.carro, visual: vis, pronto: o.pronto, ...comPrep(o.prep) } : null
    }
    case "voto": return CLASSES_SORTEIO.includes(o.classe as ClasseSorteio) && typeof o.classif === "boolean" ? { t: "voto", classe: o.classe as ClasseSorteio, classif: o.classif } : null
    case "classif": return numero(o.em) && numero(o.ate) && o.ate > o.em && o.ate - o.em <= 31 * 60_000 ? { t: "classif", em: o.em, ate: o.ate } : null
    case "volta": return o.tempo === null || tempo(o.tempo) ? { t: "volta", tempo: o.tempo as number | null } : null
    case "ping": return numero(o.a) ? { t: "ping", a: o.a } : null
    case "pong": return numero(o.a) && numero(o.h) ? { t: "pong", a: o.a, h: o.h } : null
    case "largada": {
      const g = grade(o.grade)
      return numero(o.em) && numero(o.sorte) && o.sorte >= 0 && o.sorte < 1 && g ? { t: "largada", em: o.em, sorte: o.sorte, grade: g } : null
    }
    case "chegada": return o.tempo === null || tempo(o.tempo) ? { t: "chegada", tempo: o.tempo as number | null } : null
    case "resultado": {
      if (!Array.isArray(o.ordem) || o.ordem.length > MAX_JOGADORES || typeof o.final !== "boolean") return null
      const ordem = o.ordem.map((x: Record<string, unknown>) => (x && inteiro(x.id, 0, MAX_JOGADORES - 1) && (x.tempo === null || tempo(x.tempo)) ? { id: x.id, tempo: x.tempo as number | null } : null))
      return ordem.every((x) => x) ? { t: "resultado", ordem: ordem as { id: number; tempo: number | null }[], final: o.final } : null
    }
    case "placar": { const pl = placar(o); return pl ? { t: "placar", ...pl } : null }
    case "placares": {
      if (!Array.isArray(o.lista) || o.lista.length > MAX_JOGADORES) return null
      const lista = o.lista.map((x: Record<string, unknown>) => { const pl = x && typeof x === "object" ? placar(x) : null; return pl && inteiro(x.id, 0, MAX_JOGADORES - 1) ? { id: x.id, ...pl } : null })
      return lista.every((x) => x) ? { t: "placares", lista: lista as ({ id: number } & PlacarSala)[] } : null
    }
    case "pista": {
      const ch = o.chuva as Record<string, unknown> | null, chuva = ch && typeof ch === "object" && fracao(ch.forca) && fracao(ch.molhada) ? { forca: ch.forca, molhada: ch.molhada } : null
      const sc = o.sc === null ? null : estadoSC(o.sc)
      return numero(o.em) && (o.chuva === null || chuva) && (o.sc === null || sc) ? { t: "pista", em: o.em, chuva, sc } : null
    }
    case "saiu": return inteiro(o.id, 0, MAX_JOGADORES - 1) ? { t: "saiu", id: o.id } : null
    case "fim": return { t: "fim" }
    default: return null
  }
}

// ── pacote de estado (binário) ───────────────────────────────────────────────

/** O que vai a 30 Hz: o carro (para extrapolar com a mesma física) e o comando. */
export interface Pacote {
  id: number      // de quem é
  seq: number     // sobe a cada envio (canal fora de ordem)
  tempo: number   // relógio da sala, ms
  x: number; y: number; psi: number; vx: number; vy: number; r: number; delta: number
  s: number       // metros na volta
  gas: number; freio: number // 0..1
  marcha: number
  rpm: number
  volta: number   // linhas cruzadas (a primeira, saindo do grid, abre a volta 1)
  terminou: boolean
  mao: boolean
  /** Buzina, farol, setas e alerta (sinais.ts, `bitsDosSinais`); versões antigas mandam 0. */
  sinais?: number
  /** O estado do carro que os outros veem (amassado, fumaça, pneu); sem dizer, inteiro e sem pneu de prova. */
  estado?: EstadoCarro
}

/** Dano e pneu para mostrar: a física de cada um continua só no computador dele. */
export interface EstadoCarro {
  /** O dano que ainda tira desempenho (0..1): frente, traseira, esquerda, direita. */
  zonas: [number, number, number, number]
  /** Roda torta (0..1, em 15 passos) e pneu furado, na ordem de `Rodas`. */
  rodas: Rodas
  furos: Furos
  destruido: boolean
  composto: Composto | null
  /** Desgaste médio do pneu (0..1). */
  desgaste: number
}

export const TAMANHO_PACOTE = 60
/** 0..1 num inteiro de 0 a `max`. */
const cabe = (v: number, max: number) => Math.round(Math.max(0, Math.min(1, v)) * max)

export function escreverPacote(p: Pacote): ArrayBuffer {
  const b = new ArrayBuffer(TAMANHO_PACOTE), d = new DataView(b)
  d.setUint8(0, p.id)
  d.setUint8(1, Math.max(0, Math.min(255, p.volta)))
  d.setUint8(2, Math.round(Math.max(0, Math.min(1, p.gas)) * 255))
  d.setUint8(3, Math.round(Math.max(0, Math.min(1, p.freio)) * 255))
  d.setInt8(4, Math.max(-1, Math.min(9, p.marcha)))
  d.setUint8(5, (p.terminou ? 1 : 0) | (p.mao ? 2 : 0) | ((p.sinais ?? 0) & 0x3c))
  d.setUint16(6, Math.max(0, Math.min(65535, Math.round(p.rpm))), true)
  d.setUint32(8, p.seq >>> 0, true)
  d.setFloat64(12, p.tempo, true)
  const f = [p.x, p.y, p.psi, p.vx, p.vy, p.r, p.delta, p.s]
  f.forEach((v, k) => d.setFloat32(20 + 4 * k, v, true))
  const e = p.estado
  if (e) {
    e.zonas.forEach((v, k) => d.setUint8(52 + k, cabe(v, 255)))
    const composto = e.composto ? LISTA_COMPOSTOS.indexOf(e.composto) + 1 : 0
    d.setUint8(56, e.furos.reduce((n, furou, k) => n | (furou ? 1 << k : 0), 0) | (composto << 4) | (e.destruido ? 128 : 0))
    d.setUint8(57, cabe(e.desgaste, 255))
    d.setUint16(58, e.rodas.reduce((n, v, k) => n | (cabe(v, 15) << (4 * k)), 0), true)
  }
  return b
}

/** Bytes de fora → pacote válido, ou null (tamanho, números finitos e limites). */
export function lerPacote(b: unknown): Pacote | null {
  if (!(b instanceof ArrayBuffer) || b.byteLength !== TAMANHO_PACOTE) return null
  const d = new DataView(b)
  const id = d.getUint8(0)
  if (id >= MAX_JOGADORES) return null
  const tempoMs = d.getFloat64(12, true)
  const f = Array.from({ length: 8 }, (_, k) => d.getFloat32(20 + 4 * k, true))
  if (!Number.isFinite(tempoMs) || !f.every(Number.isFinite)) return null
  const [x, y, psi, vx, vy, r, delta, s] = f
  if (Math.abs(x) > 1e5 || Math.abs(y) > 1e5 || Math.abs(vx) > 150 || Math.abs(vy) > 150 || Math.abs(r) > 50 || Math.abs(delta) > 1.5 || s < -10 || s > 1e5) return null
  const flags = d.getUint8(5), b56 = d.getUint8(56), composto = (b56 >> 4) & 7, tortas = d.getUint16(58, true)
  if (composto > LISTA_COMPOSTOS.length) return null
  const quatro = <T>(de: (k: number) => T): [T, T, T, T] => [de(0), de(1), de(2), de(3)]
  return {
    id, seq: d.getUint32(8, true), tempo: tempoMs, x, y, psi, vx, vy, r, delta, s,
    volta: d.getUint8(1), gas: d.getUint8(2) / 255, freio: d.getUint8(3) / 255, marcha: d.getInt8(4), rpm: d.getUint16(6, true),
    terminou: (flags & 1) !== 0, mao: (flags & 2) !== 0, sinais: flags & 0x3c,
    estado: {
      zonas: quatro((k) => d.getUint8(52 + k) / 255), rodas: quatro((k) => ((tortas >> (4 * k)) & 15) / 15), furos: quatro((k) => (b56 & (1 << k)) !== 0),
      destruido: (b56 & 128) !== 0, composto: composto ? LISTA_COMPOSTOS[composto - 1] : null, desgaste: d.getUint8(57) / 255,
    },
  }
}

/** O host junta os estados de até 3 jogadores numa mensagem só (menos pacotes, menos cabeçalho). */
export function lerPacotes(b: unknown): Pacote[] {
  if (!(b instanceof ArrayBuffer) || b.byteLength === 0 || b.byteLength % TAMANHO_PACOTE !== 0 || b.byteLength > TAMANHO_PACOTE * (MAX_JOGADORES - 1)) return []
  const ps: Pacote[] = []
  for (let k = 0; k < b.byteLength; k += TAMANHO_PACOTE) {
    const p = lerPacote(b.slice(k, k + TAMANHO_PACOTE))
    if (p) ps.push(p)
  }
  return ps
}

export function juntarPacotes(bs: ArrayBuffer[]): ArrayBuffer {
  const u = new Uint8Array(bs.length * TAMANHO_PACOTE)
  bs.forEach((b, k) => u.set(new Uint8Array(b), k * TAMANHO_PACOTE))
  return u.buffer
}
