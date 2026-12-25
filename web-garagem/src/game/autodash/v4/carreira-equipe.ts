// AutoDash V4 — equipe e oficina da carreira (dono, 24/12: "suba o nível do carreira"): o
// engenheiro que se contrata (a equipe dele troca pneu e conserta mais rápido, e ele sugere o
// acerto da próxima prova) e o reparo do dano entre provas, que custa dinheiro. Sem dinheiro, a
// oficina conserta fiado e a dívida sai dos próximos prêmios: ninguém trava sem poder correr.
import type { Carreira } from "./carreira"
import { anotar } from "./carreira"
import { CARROS, type Classe } from "./carros"
import type { EventoCarreira } from "./carreira-temporada"
import { PISTAS } from "./pista"

export interface Engenheiro {
  nome: string
  /** Quantas vezes mais rápida que a equipe de sempre é a parada (prova.ts `equipe`). */
  equipe: number
  /** R$ para contratar (uma vez; ele fica). */
  preco: number
  /** Nível de reputação que ele pede para aceitar. */
  nivel: number
  resumo: string
}

export const ENGENHEIROS: readonly Engenheiro[] = [
  { nome: "Zé da Chave", equipe: 1, preco: 0, nivel: 1, resumo: "O mecânico do bairro: faz o básico, sem pressa." },
  { nome: "Lúcia Andrade", equipe: 1.2, preco: 7000, nivel: 2, resumo: "Engenheira de pista: parada 20% mais rápida e dica de acerto." },
  { nome: "Takeshi Ono", equipe: 1.4, preco: 18000, nivel: 4, resumo: "Veio da categoria de cima: parada 40% mais rápida." },
  { nome: "Equipe Sabiá", equipe: 1.7, preco: 40000, nivel: 6, resumo: "Equipe completa de box, treinada: a parada mais rápida da grade." },
]

export const engenheiroDe = (c: Carreira): Engenheiro => ENGENHEIROS[c.engenheiro] ?? ENGENHEIROS[0]

/** Contrata o engenheiro `k` (só para cima: ninguém demite um engenheiro melhor). null: não dá. */
export function contratar(c: Carreira, k: number, nivel: number): Carreira | null {
  const e = ENGENHEIROS[k]
  if (!e || k <= c.engenheiro || nivel < e.nivel || c.dinheiro < e.preco) return null
  return { ...c, engenheiro: k, dinheiro: c.dinheiro - e.preco, extrato: anotar(c, `Contratou ${e.nome}`, -e.preco) }
}

/** R$ para consertar um carro inteiro (dano 1): o de corrida mais caro custa mais. */
export const REPARO_CLASSE: Record<Classe, number> = { rua: 6000, gt: 15000, prototipo: 32000 }

export function precoDoReparo(c: Carreira, carro: string): number {
  const d = c.dano[carro] ?? 0, k = CARROS.find((x) => x.id === carro)?.classe ?? "rua"
  return Math.round(d * REPARO_CLASSE[k] / 50) * 50
}

/**
 * Conserta o carro: paga o reparo; o que faltar de dinheiro vira dívida (sai dos próximos ganhos,
 * carreira.ts `somar`). Sem dano, nada muda.
 */
export function consertar(c: Carreira, carro: string): Carreira {
  const preco = precoDoReparo(c, carro)
  if (!c.dano[carro]) return c
  const dano = { ...c.dano }
  delete dano[carro]
  const paga = Math.min(preco, Math.max(0, c.dinheiro)), fiado = preco - paga
  const nome = CARROS.find((x) => x.id === carro)?.nome ?? carro
  return { ...c, dano, dinheiro: c.dinheiro - paga, divida: c.divida + fiado, extrato: anotar(c, `Reparo: ${nome}${fiado ? " (parte fiado)" : ""}`, -preco) }
}

/** O dano que a corrida deixou no carro (soma com o que já tinha, até 1). */
export function amassar(c: Carreira, carro: string, dano: number): Carreira {
  if (!(dano > 0.005)) return c
  return { ...c, dano: { ...c.dano, [carro]: Math.min(1, (c.dano[carro] ?? 0) + dano) } }
}

/**
 * A dica do engenheiro para o evento (a partir da Lúcia; o Zé só diz para tomar cuidado): pneu
 * para a chuva, asa para a pista de muita curva ou de reta, e a parada na resistência.
 */
export function dicaDoEngenheiro(c: Carreira, ev: EventoCarreira): string | null {
  const e = engenheiroDe(c)
  if (e.equipe <= 1) return null
  const p = PISTAS.find((x) => x.id === ev.pista)
  const partes: string[] = []
  if (ev.tempo === "chuva") partes.push("vai chover: pneu de chuva na largada e freada mais cedo")
  if (p) {
    const curvas = (p.nome.match(/Serra|Quarto|Subsolo|Porto|Centro/) ?? []).length > 0
    partes.push(curvas ? "pista travada: asa alta e saída de curva limpa" : "pista de reta: asa baixa e use o vácuo")
  }
  if (ev.tipo === "resistencia") partes.push("pare na metade da prova; com a nossa equipe a parada é curta")
  if (ev.tipo === "eliminacao") partes.push("não fique em último na linha: o resto é lucro")
  if (ev.tipo === "drift") partes.push("traseira solta e entre de lado, sem tocar o muro")
  if (ev.tipo === "arrancada") partes.push("esquente o pneu no burnout e solte na amarela")
  return partes.length ? `${e.nome}: ${partes.join("; ")}.` : null
}
