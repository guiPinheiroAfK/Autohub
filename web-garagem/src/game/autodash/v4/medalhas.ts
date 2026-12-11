// AutoDash V4 — medalhas: tempos-alvo por pista e por carro, para cada sessão já ter meta.
//
// Uma regra só (decisão C4 da consolidação V5): as medalhas saem do piloto automático, pela
// tabela de ritmo (ritmo.ts: tempo de volta do piloto em cada fator, com vento, volta
// lançada). Pista nova ou carro novo ganham a sua linha na tabela e as medalhas vêm sozinhas.
//
// A regra: ouro = o piloto mais rápido (100%) − 0,2 s; prata = piloto a 88% (a linha
// pintada) + 0,4 s; bronze = piloto a 80% + 1,2 s. Ouro pede andar acima do piloto mais
// rápido; bronze é uma volta limpa sem atacar. Até 05/12 o piloto mais rápido era o de 92%
// e era 3–4 s mais lento que o dono; o da C1 chega a 100% (PROTOTIPO-V4.md, C1).
import { CARROS, type Classe } from "./carros"
import { FATORES, RITMO } from "./ritmo"

export type Medalha = "ouro" | "prata" | "bronze"

/** Fator do piloto e folga (s) de cada medalha. */
export const REGRA: Record<Medalha, { fator: number; folga: number }> = {
  ouro: { fator: 1, folga: -0.2 },
  prata: { fator: 0.88, folga: 0.4 },
  bronze: { fator: 0.8, folga: 1.2 },
}

/** Medalhas a partir dos tempos do piloto na ordem de `FATORES` (décimo de segundo). */
export function medalhasDoPiloto(tempos: readonly number[]): Record<Medalha, number> {
  const de = (m: Medalha) => Math.round((tempos[FATORES.indexOf(REGRA[m].fator as (typeof FATORES)[number])] + REGRA[m].folga) * 10) / 10
  return { ouro: de("ouro"), prata: de("prata"), bronze: de("bronze") }
}

/** Medalhas por pista e por carro (id de carros.ts), geradas da tabela de ritmo. */
export const MEDALHAS: Record<string, Record<string, Record<Medalha, number>>> = Object.fromEntries(
  Object.entries(RITMO).map(([pista, carros]) => [pista, Object.fromEntries(Object.entries(carros).map(([c, t]) => [c, medalhasDoPiloto(t)]))]),
)

/**
 * Medalhas por classe (dono, 06/12: "todos iguais → por carro; torneio com diferenças → por
 * classe"): a meta da classe é a média das metas dos carros dela, que empatam ±0,5% na média das
 * pistas (balanco.test). Qualquer carro da classe vale; o quadro de recordes mostra a melhor.
 */
export const MEDALHAS_CLASSE: Record<string, Partial<Record<Classe, Record<Medalha, number>>>> = Object.fromEntries(
  Object.entries(MEDALHAS).map(([pista, porCarro]) => {
    const porClasse: Partial<Record<Classe, Record<Medalha, number>>> = {}
    for (const classe of ["rua", "gt", "prototipo"] as const) {
      const ms = CARROS.filter((c) => c.classe === classe).map((c) => porCarro[c.id]).filter(Boolean)
      if (!ms.length) continue
      const media = (k: Medalha) => Math.round(ms.reduce((s, m) => s + m[k], 0) / ms.length * 10) / 10
      porClasse[classe] = { ouro: media("ouro"), prata: media("prata"), bronze: media("bronze") }
    }
    return [pista, porClasse]
  }),
)

const ORDEM: Medalha[] = ["bronze", "prata", "ouro"]

/** A medalha da classe que `tempo` ganha na pista (null sem medalha). */
export function medalhaDaClasse(pista: string, classe: Classe, tempo: number | null): Medalha | null {
  const m = MEDALHAS_CLASSE[pista]?.[classe]
  if (!m || tempo === null) return null
  let tem: Medalha | null = null
  for (const k of ORDEM) if (tempo <= m[k]) tem = k
  return tem
}

/** A medalha que `melhor` já ganhou e a próxima, com quanto falta (s). */
export function metas(pista: string, carro: string, melhor: number | null): { tem: Medalha | null; proxima: Medalha | null; alvo: number | null; falta: number | null } {
  const m = MEDALHAS[pista]?.[carro]
  if (!m) return { tem: null, proxima: null, alvo: null, falta: null }
  let tem: Medalha | null = null
  for (const k of ORDEM) if (melhor !== null && melhor <= m[k]) tem = k
  const proxima = tem === null ? "bronze" : tem === "ouro" ? null : ORDEM[ORDEM.indexOf(tem) + 1]
  const alvo = proxima ? m[proxima] : null
  return { tem, proxima, alvo, falta: alvo !== null && melhor !== null ? melhor - alvo : null }
}

/** A volta `tempo` acabou de ganhar uma medalha nova (melhor que a anterior)? */
export function ganhou(pista: string, carro: string, antes: number | null, tempo: number): Medalha | null {
  const a = metas(pista, carro, antes).tem, d = metas(pista, carro, Math.min(tempo, antes ?? Infinity)).tem
  return d !== null && d !== a ? d : null
}
