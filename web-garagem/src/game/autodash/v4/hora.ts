// AutoDash V4 — hora do dia e névoa (estudo 01-cenarios.md, passo 3). Só desenho: a física,
// as medalhas, o fantasma e o online não sabem a hora. Sem Three (o lobby importa daqui).
//
// Cada hora é um jogo de números de céu, luz e névoa. A paisagem de cada pista (morro,
// árvores, chão, peças) continua a dela; a hora só troca a luz. "Da pista" é a hora em
// que cada pista foi desenhada (Autódromo de dia, Serra no fim da tarde, Porto à noite).
import { gravar, ler } from "./salvos"

export type Hora = "pista" | "manha" | "tarde" | "por" | "noite"
export const HORAS: { id: Hora; nome: string }[] = [
  { id: "pista", nome: "Da pista" }, { id: "manha", nome: "Manhã" }, { id: "tarde", nome: "Tarde" },
  { id: "por", nome: "Pôr do sol" }, { id: "noite", nome: "Noite" },
]

export const CHAVE_HORA = "autodash_v4_hora"
export const CHAVE_NEVOA = "autodash_v4_nevoa"
export function lerHora(): Hora {
  const h = ler(CHAVE_HORA)
  return HORAS.find((x) => x.id === h)?.id ?? "pista"
}
export const lerNevoa = (): boolean => ler(CHAVE_NEVOA) === "1"
export const gravarHora = (h: Hora) => gravar(CHAVE_HORA, h)
export const gravarNevoa = (n: boolean) => gravar(CHAVE_NEVOA, n ? "1" : "0")

/** O que a hora troca no ambiente: céu, horizonte, luz do sol e do céu, nuvens, névoa. */
export interface Luz {
  zenite: number; horizonte: number; morro: number; morroLonge: number
  sol: { cor: number; forca: number; pos: [number, number, number] }
  ceuLuz: number; chaoLuz: number; hemisferio: number; ambiente: number
  neblina: [number, number]; nuvem: number
  /** Multiplica o número de nuvens da pista (à noite, poucas). */
  fracaoNuvens?: number
  /** Estrelas no céu (noite). */
  estrelas?: boolean
  /** Faróis acesos e luzes de cenário ligadas. */
  escuro?: boolean
}

/**
 * Números de partida. A noite segue a da Rua do Porto (lua fraca e azul, hemisfério que
 * deixa a noite azul e não preta), mais escura: lá o concreto é cinza e as janelas acendem;
 * aqui a grama verde no claro do Porto parecia dia; o pôr do sol, o da Serra; a tarde, o dia claro do
 * Autódromo. A manhã é sol baixo do outro lado, frio e claro, com o horizonte mais
 * branco (bruma da manhã).
 */
export const LUZES: Record<Exclude<Hora, "pista">, Luz> = {
  manha: {
    zenite: 0x6c9fd8, horizonte: 0xe3ecf2, morro: 0x93abb6, morroLonge: 0xbccdd6,
    sol: { cor: 0xfff1dc, forca: 1.5, pos: [380, 220, -260] }, ceuLuz: 0xe6f1ff, chaoLuz: 0x3a5530, hemisferio: 1.5, ambiente: 0.38,
    neblina: [240, 1200], nuvem: 0xffffff, fracaoNuvens: 0.8,
  },
  tarde: {
    zenite: 0x4f8fd6, horizonte: 0xcfe4f4, morro: 0x7f9fae, morroLonge: 0xa9c2cf,
    sol: { cor: 0xffffff, forca: 1.6, pos: [300, 500, 200] }, ceuLuz: 0xdcefff, chaoLuz: 0x3c5a2a, hemisferio: 1.6, ambiente: 0.35,
    neblina: [300, 1400], nuvem: 0xffffff,
  },
  por: {
    zenite: 0x35558f, horizonte: 0xf3c592, morro: 0x4a6158, morroLonge: 0x8f8aa3,
    sol: { cor: 0xffd29e, forca: 2.1, pos: [-420, 170, 260] }, ceuLuz: 0xffe0bd, chaoLuz: 0x31452a, hemisferio: 1.25, ambiente: 0.28,
    neblina: [260, 1300], nuvem: 0xffe4cf, fracaoNuvens: 0.7,
  },
  noite: {
    zenite: 0x070c22, horizonte: 0x243362, morro: 0x111833, morroLonge: 0x1a2347,
    sol: { cor: 0xa9bcff, forca: 0.6, pos: [-250, 400, 150] }, ceuLuz: 0x4a5c9a, chaoLuz: 0x1c1a26, hemisferio: 0.9, ambiente: 0.2,
    neblina: [160, 900], nuvem: 0x2a3560, fracaoNuvens: 0.3, estrelas: true, escuro: true,
  },
}

/** Mistura duas cores 0xRRGGBB (t = 0: a; t = 1: b). */
export function misturar(a: number, b: number, t: number): number {
  const c = (n: number, s: number) => (n >> s) & 255
  const m = (s: number) => Math.round(c(a, s) + (c(b, s) - c(a, s)) * t) << s
  return m(16) | m(8) | m(0)
}

/** Cinza da névoa: o horizonte esbranquiçado (de noite, um azul baixo). */
const CINZA_NEVOA = 0xc9cfd4

/**
 * A luz com névoa leve: a névoa chega perto (começa a 25 m e fecha a ~380 m), o horizonte
 * vira cinza e o céu e os morros somem nele (eles não pegam a névoa do Three: são pintados
 * já misturados). O sol enfraquece e o céu ilumina mais. Leve: a placa de 100 m e a linha
 * seguem legíveis; o fim da reta longa some.
 */
export function comNevoa<T extends Luz>(l: T): T {
  const cinza = misturar(CINZA_NEVOA, l.horizonte, l.escuro ? 0.75 : 0.35)
  return {
    ...l,
    horizonte: cinza,
    zenite: misturar(l.zenite, cinza, 0.55),
    morro: misturar(l.morro, cinza, 0.85),
    morroLonge: misturar(l.morroLonge, cinza, 0.95),
    nuvem: misturar(l.nuvem, cinza, 0.6),
    sol: { ...l.sol, forca: l.sol.forca * 0.6 },
    hemisferio: l.hemisferio * 1.12,
    neblina: [25, Math.min(l.neblina[1], l.escuro ? 300 : 380)],
    estrelas: false,
  }
}
