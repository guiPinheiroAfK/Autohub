// AutoDash V4 — a carreira (dono, 23/12: "pode começar pelos bots e dps carreira"). Em cima do
// campeonato (campeonato.ts): as mesmas copas, só que com dinheiro. Você começa sem carro e com
// `CARREIRA.inicial`, compra o primeiro na concessionária, corre as copas e ganha por posição em
// cada etapa (mais o prêmio do troféu no fim). O dinheiro compra outros carros e as peças da
// mecânica (preparacao.ts), carro por carro.
// A preparação da carreira é só dela: a aba Mecânica da Garagem segue livre e de graça para o
// resto do jogo, e a carreira não lê nem grava a de lá. As copas abrem em ordem: a seguinte
// precisa de um pódio na anterior (dentro da carreira).
// Tudo aqui é conta pura sobre um objeto que vira JSON (no aparelho, como o campeonato).
import type { Campeonato } from "./campeonato"
import { COPAS, acabou, copaDe, posicaoFinal } from "./campeonato"
import { CARROS, type CarroV4, type Classe } from "./carros"
import { GRUPOS_PREP, type GrupoPrep, PREPARACAO_ORIGINAL, type Preparacao } from "./preparacao"
import type { Nivel } from "./ritmo"
import { gravar, ler } from "./salvos"

export const CARREIRA = {
  /** R$ no começo: dá para o carro mais barato e sobra para a primeira peça. */
  inicial: 25000,
  /** Fração do preço que a concessionária paga por um carro seu. */
  revenda: 0.6,
  /** Quantos ganhos o extrato guarda. */
  extrato: 12,
}

/** Preço de cada carro (R$). Na mesma classe, o mais forte custa mais. */
export const PRECO_CARRO: Record<string, number> = {
  faisca: 12000, oni: 18000, tropeiro: 20000, kitsune: 22000, hayate: 22000, taifu: 30000, raijin: 34000,
  carcara: 65000, tormenta: 65000, cangaceiro: 72000, sucuarana: 80000, brasa: 95000,
  estrela: 180000, zenite: 210000,
}
const PRECO_DA_CLASSE: Record<Classe, number> = { rua: 25000, gt: 75000, prototipo: 200000 }

/** Os carros à venda (os de corrida: o da arrancada não corre copa). */
export const CARROS_CARREIRA: readonly CarroV4[] = CARROS.filter((c) => !c.so)
export const precoDoCarro = (c: CarroV4) => PRECO_CARRO[c.id] ?? PRECO_DA_CLASSE[c.classe]

/** Preço de cada peça por grupo (o índice é o de GRUPOS_PREP; o "Original" é de graça). */
export const PRECO_PECA: Record<GrupoPrep, readonly number[]> = {
  motor: [0, 4000, 9000, 16000],
  cambio: [0, 3000, 3000],
  pneu: [0, 2500, 6000],
  peso: [0, 3500, 8000],
  freio: [0, 2500, 5500],
  hibrido: [0, 12000, 26000],
  // os grupos de 24/12 (preparacao.ts): o turbo grande e o nitro são os sonhos caros da garagem
  turbo: [0, 7000, 11000, 18000],
  suspensao: [0, 3500, 8500, 5000],
  diferencial: [0, 1500, 4500, 6000],
  embreagem: [0, 3000, 6500],
  aero: [0, 3000, 4000, 6500],
  nitro: [0, 6000, 10000, 15000],
}
/** As peças de carro mais caro custam mais (o turbo de um protótipo não é o de um hatch). */
export const PECA_DA_CLASSE: Record<Classe, number> = { rua: 1, gt: 2, prototipo: 3.5 }
export const precoDaPeca = (c: CarroV4, grupo: GrupoPrep, k: number) => Math.round(PRECO_PECA[grupo][k] * PECA_DA_CLASSE[c.classe])

/** R$ por posição numa etapa (daí para trás, `PREMIO_RESTO`; quem abandona não ganha). */
export const PREMIO_ETAPA: readonly number[] = [6000, 4500, 3500, 2800, 2200, 1800, 1500, 1200, 1000, 800]
export const PREMIO_RESTO = 500
/** R$ do troféu: campeão, vice e terceiro. */
export const PREMIO_COPA: readonly number[] = [20000, 10000, 6000]
/** Copa mais longa e mais difícil paga mais; rivais mais fortes também. */
export const PESO_COPA: Record<string, number> = { estreia: 1, chuvas: 1.5, brasil: 2.2 }
export const PESO_NIVEL: Record<Nivel, number> = { tranquilos: 0.6, pareo: 1, dificeis: 1.5 }

export interface Ganho { oque: string; quanto: number }

export interface Carreira {
  dinheiro: number
  /** Ids dos carros comprados (o primeiro é o comprado primeiro). */
  carros: string[]
  /** O carro com que ela corre a próxima copa. */
  atual: string | null
  /** Peças compradas por carro: "motor:2", "pneu:1"... (a original não entra). */
  pecas: Record<string, string[]>
  /** A peça instalada em cada grupo, por carro. */
  prep: Record<string, Preparacao>
  /** A melhor posição final em cada copa, dentro da carreira (abre a copa seguinte). */
  melhor: Record<string, number>
  /** Os últimos ganhos (o mais novo primeiro). */
  extrato: Ganho[]
}

export const novaCarreira = (): Carreira => ({ dinheiro: CARREIRA.inicial, carros: [], atual: null, pecas: {}, prep: {}, melhor: {}, extrato: [] })

const somar = (c: Carreira, g: Ganho): Carreira => ({ ...c, dinheiro: c.dinheiro + g.quanto, extrato: [g, ...c.extrato].slice(0, CARREIRA.extrato) })

/** Compra um carro (null: não dá, já tem ou falta dinheiro). O primeiro vira o atual. */
export function comprarCarro(c: Carreira, carro: CarroV4): Carreira | null {
  const preco = precoDoCarro(carro)
  if (c.carros.includes(carro.id) || c.dinheiro < preco) return null
  return { ...c, dinheiro: c.dinheiro - preco, carros: [...c.carros, carro.id], atual: c.atual ?? carro.id }
}

/** Vende um carro seu pela `revenda` do preço (o último não: sem carro não há carreira). As peças vão junto. */
export function venderCarro(c: Carreira, carro: CarroV4): Carreira | null {
  if (!c.carros.includes(carro.id) || c.carros.length < 2) return null
  const carros = c.carros.filter((x) => x !== carro.id)
  const pecas = { ...c.pecas }, prep = { ...c.prep }
  delete pecas[carro.id]; delete prep[carro.id]
  return { ...c, dinheiro: c.dinheiro + Math.round(precoDoCarro(carro) * CARREIRA.revenda), carros, pecas, prep, atual: c.atual === carro.id ? carros[0] : c.atual }
}

export const prepDe = (c: Carreira, carro: string): Preparacao => c.prep[carro] ?? PREPARACAO_ORIGINAL
export const temPeca = (c: Carreira, carro: string, grupo: GrupoPrep, k: number) => k === 0 || !!c.pecas[carro]?.includes(`${grupo}:${k}`)

/**
 * Instala a peça `k` do grupo no carro: comprada antes, de graça; senão paga o preço. A original
 * sempre de graça (a peça comprada fica guardada). null: o carro não é seu ou falta dinheiro.
 */
export function instalarPeca(c: Carreira, carro: CarroV4, grupo: GrupoPrep, k: number): Carreira | null {
  if (!c.carros.includes(carro.id) || !GRUPOS_PREP.find((g) => g.chave === grupo)?.pecas[k]) return null
  const tem = temPeca(c, carro.id, grupo, k), preco = tem ? 0 : precoDaPeca(carro, grupo, k)
  if (c.dinheiro < preco) return null
  return {
    ...c, dinheiro: c.dinheiro - preco,
    pecas: tem ? c.pecas : { ...c.pecas, [carro.id]: [...(c.pecas[carro.id] ?? []), `${grupo}:${k}`] },
    prep: { ...c.prep, [carro.id]: { ...prepDe(c, carro.id), [grupo]: k } },
  }
}

/** A copa está aberta na carreira: a primeira sempre; as outras com pódio na anterior. */
export function copaAberta(c: Carreira, copa: string): boolean {
  const k = COPAS.findIndex((x) => x.id === copa)
  if (k <= 0) return k === 0
  const antes = c.melhor[COPAS[k - 1].id]
  return antes !== undefined && antes <= 3
}

const reais = (n: number) => `R$ ${Math.round(n).toLocaleString("pt-BR")}`
export { reais }

/** O prêmio de uma etapa (posição 0 = vencedor). */
export function premioDaEtapa(pos: number, fora: boolean, copa: string, nivel: Nivel): number {
  if (fora) return 0
  return Math.round((PREMIO_ETAPA[pos] ?? PREMIO_RESTO) * (PESO_COPA[copa] ?? 1) * PESO_NIVEL[nivel])
}
export function premioDaCopa(pos: number, copa: string, nivel: Nivel): number {
  return Math.round((PREMIO_COPA[pos - 1] ?? 0) * (PESO_COPA[copa] ?? 1) * PESO_NIVEL[nivel])
}

/**
 * Paga a etapa `k` que o campeonato acabou de somar (e o troféu, se ela fechou a copa). O
 * campeonato soma cada etapa uma vez só (`somarEtapa`): esta conta segue ele.
 */
export function pagarEtapa(c: Carreira, camp: Campeonato, k: number, eu: string): { carreira: Carreira; ganhos: Ganho[] } {
  const r = camp.resultados[k], copa = copaDe(camp), ganhos: Ganho[] = []
  const i = r?.ordem.findIndex((x) => x.nome === eu) ?? -1
  if (i >= 0) {
    const q = premioDaEtapa(i, r.ordem[i].fora, camp.copa, camp.nivel)
    if (q > 0) ganhos.push({ oque: `${copa.nome}, etapa ${k + 1}: ${i + 1}º`, quanto: q })
  }
  let nova = c
  if (acabou(camp)) {
    const pos = posicaoFinal(camp)!, q = premioDaCopa(pos, camp.copa, camp.nivel)
    if (q > 0) ganhos.push({ oque: `${copa.nome}: troféu de ${pos}º`, quanto: q })
    const antes = c.melhor[camp.copa]
    if (antes === undefined || pos < antes) nova = { ...nova, melhor: { ...nova.melhor, [camp.copa]: pos } }
  }
  for (const g of ganhos) nova = somar(nova, g)
  return { carreira: nova, ganhos }
}

// ---------- no navegador ----------

export const CHAVE_CARREIRA = "autodash_v4_carreira"

const ehPrep = (p: unknown): p is Preparacao => !!p && typeof p === "object"
  && GRUPOS_PREP.every((g) => { const v = (p as Record<string, unknown>)[g.chave] ?? 0; return Number.isInteger(v) && (v as number) >= 0 && (v as number) < g.pecas.length })

function valida(v: unknown): v is Carreira {
  const c = v as Partial<Carreira> | null
  return !!c && typeof c.dinheiro === "number" && Number.isFinite(c.dinheiro) && Array.isArray(c.carros) && c.carros.every((x) => CARROS_CARREIRA.some((k) => k.id === x))
    && (c.atual === null || (typeof c.atual === "string" && c.carros.includes(c.atual)))
    && !!c.pecas && typeof c.pecas === "object" && Object.values(c.pecas).every((l) => Array.isArray(l) && l.every((x) => typeof x === "string"))
    && !!c.prep && typeof c.prep === "object" && Object.values(c.prep).every(ehPrep)
    && !!c.melhor && typeof c.melhor === "object" && Array.isArray(c.extrato)
}
export function lerCarreira(): Carreira | null {
  try { const c: unknown = JSON.parse(ler(CHAVE_CARREIRA) ?? "null"); return valida(c) ? c : null } catch { return null }
}
export const gravarCarreira = (c: Carreira | null) => gravar(CHAVE_CARREIRA, JSON.stringify(c))
