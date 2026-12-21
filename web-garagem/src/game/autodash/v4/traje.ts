// AutoDash V4 — o traje do piloto (dono, 15/12: escolher a cor do macacão e a cor da pele;
// "por organização e testes" a pele clara é o padrão).
//
// O piloto aparece no pódio. Lá ele sobe sem o capacete, de boné na cor do detalhe do carro,
// como na F1, e é aí que a pele aparece. O macacão vem "de fábrica" na cor do carro e pode
// ser trocado por qualquer cor da paleta das pinturas. É um traje só, do jogador, e não um
// por carro (salvo à parte da receita do carro, visual.ts).
import { PINTURAS } from "./visual"

/** Tons de pele, do mais claro ao mais escuro. O primeiro é o padrão. */
export const PELES = [
  { nome: "Clara", cor: 0xf6c49c },
  { nome: "Clara rosada", cor: 0xe8a985 },
  { nome: "Média", cor: 0xc89068 },
  { nome: "Morena", cor: 0xa26a44 },
  { nome: "Escura", cor: 0x704630 },
  { nome: "Bem escura", cor: 0x4b2e20 },
] as const

/** Cabelo que aparece debaixo do boné. */
export const CABELO = 0x2a1d15

export interface VisualPiloto {
  /** Cor do macacão: índice de `PINTURAS`, ou -1 = a cor do carro (de fábrica). */
  macacao: number
  /** Índice de `PELES`. */
  pele: number
}

export const PILOTO_PADRAO: Readonly<VisualPiloto> = { macacao: -1, pele: 0 }

/** Lê um traje de qualquer coisa: campo ausente ou fora da faixa vira o padrão. */
export function normalizarPiloto(x: unknown): VisualPiloto {
  const o = (x && typeof x === "object" ? x : {}) as Partial<Record<keyof VisualPiloto, unknown>>
  const indice = (v: unknown, max: number, padrao: number, min = 0) => (typeof v === "number" && Number.isInteger(v) && v >= min && v < max ? v : padrao)
  return { macacao: indice(o.macacao, PINTURAS.length, PILOTO_PADRAO.macacao, -1), pele: indice(o.pele, PELES.length, PILOTO_PADRAO.pele) }
}

/** O capacete e o boné de quem tem o detalhe do carro escuro: atrás do vidro, o escuro sumia (21/12). */
export const CAPACETE_CLARO = 0xe9ebee
const escura = (c: number) => 0.3 * (c >> 16) + 0.59 * ((c >> 8) & 255) + 0.11 * (c & 255) < 70

/** As cores do piloto: o macacão (o escolhido ou a cor do carro), o capacete e o boné (o detalhe do carro, ou claro) e a pele. */
export function coresDoPiloto(p: VisualPiloto, carro: { corpo: number; detalhe: number }) {
  return {
    terno: p.macacao >= 0 ? PINTURAS[p.macacao].corpo : carro.corpo,
    capacete: escura(carro.detalhe) ? CAPACETE_CLARO : carro.detalhe,
    pele: PELES[p.pele].cor,
  }
}

export const CHAVE_PILOTO = "autodash_v4_piloto"

type Armazem = Pick<Storage, "getItem" | "setItem">
function armazemPadrao(): Armazem | null {
  try { return globalThis.localStorage ?? null } catch { return null }
}

/** O traje salvo (ou o padrão). */
export function lerPiloto(a: Armazem | null = armazemPadrao()): VisualPiloto {
  if (!a) return { ...PILOTO_PADRAO }
  try { const t = a.getItem(CHAVE_PILOTO); return normalizarPiloto(t ? JSON.parse(t) : null) } catch { return { ...PILOTO_PADRAO } }
}

/** Guarda o traje. Falha calada (vale só nesta visita). */
export function salvarPiloto(p: VisualPiloto, a: Armazem | null = armazemPadrao()) {
  try { a?.setItem(CHAVE_PILOTO, JSON.stringify(normalizarPiloto(p))) } catch { /* armazém cheio ou bloqueado */ }
}
