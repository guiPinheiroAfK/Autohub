// AutoDash V4 — a oficina rápida da sala de sorteio (estudo 22, frente 5). Dono, 26/12: "te dá
// um tanto de dinheiro X para modificar o básico daquele carro (acerto, suspensão, aero e
// estética pode mexer em tudo sem custo)". A mecânica básica custa o preço da carreira
// (carreira.ts, `precoDaPeca`); suspensão, aero, acerto fino, asa e estética são de graça. O
// híbrido e o nitro não entram: é o básico do carro, todos no mesmo pé.
import { PECA_DA_CLASSE, precoDaPeca } from "../carreira"
import type { CarroV4 } from "../carros"
import { AJUSTES_FINOS, GRUPOS_PREP, type GrupoPrep, PREPARACAO_ORIGINAL, type Preparacao } from "../preparacao"

/** R$ para a mecânica num carro de rua; GT e protótipo ganham a proporção do preço das peças deles. */
export const ORCAMENTO_SORTEIO = 15_000
/** Os grupos que custam (a mecânica básica). */
export const GRUPOS_PAGOS: readonly GrupoPrep[] = ["motor", "cambio", "pneu", "peso", "freio", "turbo", "diferencial", "embreagem"]
/** Os grupos de graça (dono: "suspensão, aero"). */
export const GRUPOS_LIVRES: readonly GrupoPrep[] = ["suspensao", "aero"]

/** O dinheiro deste carro (as peças de GT custam o dobro das de rua; as de protótipo, 3,5 vezes). */
export const orcamentoDo = (carro: CarroV4, base = ORCAMENTO_SORTEIO) => Math.round(base * PECA_DA_CLASSE[carro.classe])

/** Quanto custam as peças pagas desta preparação. */
export function custoDaPrep(carro: CarroV4, p: Preparacao): number {
  let soma = 0
  for (const g of GRUPOS_PAGOS) soma += precoDaPeca(carro, g, p[g] ?? 0)
  return soma
}

/**
 * A preparação que vale na sala: só os grupos da oficina e o acerto fino; o que não é da
 * oficina volta ao original, e se as peças pagas passam do orçamento (veio de fora, ou de
 * uma versão com outros preços) a mecânica paga volta inteira ao original.
 */
export function limparPrep(carro: CarroV4, p: Preparacao | null | undefined, orcamento: number): Preparacao {
  const n: Preparacao = { ...PREPARACAO_ORIGINAL }
  if (!p) return n
  for (const g of [...GRUPOS_PAGOS, ...GRUPOS_LIVRES]) {
    const pecas = GRUPOS_PREP.find((x) => x.chave === g)!.pecas, v = p[g] ?? 0
    if (Number.isInteger(v) && v >= 0 && v < pecas.length) n[g] = v
  }
  for (const a of AJUSTES_FINOS) {
    const v = p[a.chave] ?? 0
    if (Number.isInteger(v) && Math.abs(v) <= a.max && v !== 0) n[a.chave] = v
  }
  if (custoDaPrep(carro, n) > orcamento) for (const g of GRUPOS_PAGOS) n[g] = 0
  return n
}

/** Esta peça cabe no que sobra (trocando a do grupo, que volta ao caixa)? */
export function cabe(carro: CarroV4, p: Preparacao, grupo: GrupoPrep, k: number, orcamento: number): boolean {
  if (!GRUPOS_PAGOS.includes(grupo)) return true
  return custoDaPrep(carro, { ...p, [grupo]: k }) <= orcamento
}
