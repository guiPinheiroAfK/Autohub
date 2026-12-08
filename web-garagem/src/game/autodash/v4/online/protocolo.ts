// AutoDash V4 — protocolo das salas ao vivo (E2; ADR 0017; 06-online-host.md, seção 5).
// Dois canais: `evento` (JSON, confiável e em ordem) e `estado` (binário de 52 bytes, 30 Hz,
// sem retransmissão). Tudo que chega de outro jogador é dado de fora: validado aqui, e o que
// não passa é jogado fora sem lançar exceção.
import { type VisualCarro, normalizarVisual } from "../visual"

/**
 * Sobe quando o formato muda: versões diferentes não entram na mesma sala. 2: visual do carro no
 * "ola". 3: "chegada" sem tempo (desclassificado na arrancada).
 */
export const VERSAO_PROTOCOLO = 3
/** Jogadores por sala (decisão C1: grade de até 4 carros). */
export const MAX_JOGADORES = 4

/** `visual`: a receita do carro dele (visual.ts), para cada um ver o carro do outro como ele é. */
export interface Jogador { id: number; nome: string; idFisica: string; carro: string; pintura: number; visual: VisualCarro }

export type Evento =
  /** convidado → host, logo ao conectar */
  | { t: "ola"; v: number; fisica: number; pista: string; idFisica: string; carro: string; nome: string; pintura: number; visual: VisualCarro }
  /** host → convidado: não pode entrar (e fecha) */
  | { t: "recusa"; motivo: string }
  /** host → todos: quem está na sala; `voce` é o id de quem recebe */
  | { t: "sala"; voce: number; voltas: number; pista: string; jogadores: Jogador[] }
  /** relógio: convidado manda a hora dele; o host devolve com a hora da sala */
  | { t: "ping"; a: number }
  | { t: "pong"; a: number; h: number }
  /** host → todos: o semáforo começa em `em` (relógio da sala, ms) com esta sorte */
  | { t: "largada"; em: number; sorte: number }
  /** convidado → host: terminei a prova em `tempo` s (relógio da sala); null: fora (queimou ou desclassificado) */
  | { t: "chegada"; tempo: number | null }
  /** host → todos: a ordem (null = não terminou ou saiu) */
  | { t: "resultado"; ordem: { id: number; tempo: number | null }[]; final: boolean }
  /** host → todos: alguém saiu */
  | { t: "saiu"; id: number }
  /** host → todos: o dono fechou a sala */
  | { t: "fim" }

const texto = (v: unknown, max: number): v is string => typeof v === "string" && v.length > 0 && v.length <= max
const inteiro = (v: unknown, lo: number, hi: number): v is number => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi
const numero = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v)
const tempo = (v: unknown): v is number => numero(v) && v >= 0 && v < 3600
/** A receita vem de fora: tem de ser um objeto; campo estranho vira o padrão (normalizarVisual). */
const visual = (v: unknown): VisualCarro | null => (v && typeof v === "object" && !Array.isArray(v) ? normalizarVisual(v) : null)

function jogador(j: unknown): Jogador | null {
  const o = j as Record<string, unknown>
  if (!o || typeof o !== "object") return null
  const vis = visual(o.visual)
  return inteiro(o.id, 0, MAX_JOGADORES - 1) && texto(o.nome, 12) && texto(o.idFisica, 40) && texto(o.carro, 40) && inteiro(o.pintura, 0, 99) && vis
    ? { id: o.id, nome: o.nome, idFisica: o.idFisica, carro: o.carro, pintura: o.pintura, visual: vis } : null
}

/** Texto de um canal → evento válido, ou null. */
export function lerEvento(dado: unknown): Evento | null {
  if (typeof dado !== "string" || dado.length > 4000) return null
  let o: Record<string, unknown>
  try { o = JSON.parse(dado) } catch { return null }
  if (!o || typeof o !== "object") return null
  switch (o.t) {
    case "ola": {
      const vis = visual(o.visual)
      return inteiro(o.v, 0, 999) && inteiro(o.fisica, 0, 999) && texto(o.pista, 40) && texto(o.idFisica, 40) && texto(o.carro, 40) && texto(o.nome, 12) && inteiro(o.pintura, 0, 99) && vis
        ? { t: "ola", v: o.v, fisica: o.fisica, pista: o.pista, idFisica: o.idFisica, carro: o.carro, nome: o.nome, pintura: o.pintura, visual: vis } : null
    }
    case "recusa": return texto(o.motivo, 200) ? { t: "recusa", motivo: o.motivo } : null
    case "sala": {
      if (!inteiro(o.voce, 0, MAX_JOGADORES - 1) || !inteiro(o.voltas, 1, 9) || !texto(o.pista, 40) || !Array.isArray(o.jogadores) || o.jogadores.length > MAX_JOGADORES) return null
      const js = o.jogadores.map(jogador)
      return js.every((j) => j) ? { t: "sala", voce: o.voce, voltas: o.voltas, pista: o.pista, jogadores: js as Jogador[] } : null
    }
    case "ping": return numero(o.a) ? { t: "ping", a: o.a } : null
    case "pong": return numero(o.a) && numero(o.h) ? { t: "pong", a: o.a, h: o.h } : null
    case "largada": return numero(o.em) && numero(o.sorte) && o.sorte >= 0 && o.sorte < 1 ? { t: "largada", em: o.em, sorte: o.sorte } : null
    case "chegada": return o.tempo === null || tempo(o.tempo) ? { t: "chegada", tempo: o.tempo as number | null } : null
    case "resultado": {
      if (!Array.isArray(o.ordem) || o.ordem.length > MAX_JOGADORES || typeof o.final !== "boolean") return null
      const ordem = o.ordem.map((x: Record<string, unknown>) => (x && inteiro(x.id, 0, MAX_JOGADORES - 1) && (x.tempo === null || tempo(x.tempo)) ? { id: x.id, tempo: x.tempo as number | null } : null))
      return ordem.every((x) => x) ? { t: "resultado", ordem: ordem as { id: number; tempo: number | null }[], final: o.final } : null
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
}

export const TAMANHO_PACOTE = 52

export function escreverPacote(p: Pacote): ArrayBuffer {
  const b = new ArrayBuffer(TAMANHO_PACOTE), d = new DataView(b)
  d.setUint8(0, p.id)
  d.setUint8(1, Math.max(0, Math.min(255, p.volta)))
  d.setUint8(2, Math.round(Math.max(0, Math.min(1, p.gas)) * 255))
  d.setUint8(3, Math.round(Math.max(0, Math.min(1, p.freio)) * 255))
  d.setInt8(4, Math.max(-1, Math.min(9, p.marcha)))
  d.setUint8(5, (p.terminou ? 1 : 0) | (p.mao ? 2 : 0))
  d.setUint16(6, Math.max(0, Math.min(65535, Math.round(p.rpm))), true)
  d.setUint32(8, p.seq >>> 0, true)
  d.setFloat64(12, p.tempo, true)
  const f = [p.x, p.y, p.psi, p.vx, p.vy, p.r, p.delta, p.s]
  f.forEach((v, k) => d.setFloat32(20 + 4 * k, v, true))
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
  const flags = d.getUint8(5)
  return {
    id, seq: d.getUint32(8, true), tempo: tempoMs, x, y, psi, vx, vy, r, delta, s,
    volta: d.getUint8(1), gas: d.getUint8(2) / 255, freio: d.getUint8(3) / 255, marcha: d.getInt8(4), rpm: d.getUint16(6, true),
    terminou: (flags & 1) !== 0, mao: (flags & 2) !== 0,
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
