// AutoDash V4 — medalhas: tempos-alvo por pista, para a primeira sessão já ter meta.
//
// Os tempos vêm dos pilotos automáticos na linha de corrida, com vento, no acerto padrão
// (Motor atrás + aderência, `ACERTO_PADRAO`), na volta lançada. A regra: ouro = piloto a
// 92% da aderência − 0,2 s; prata = piloto a 88% (a linha pintada) + 0,4 s; bronze =
// piloto a 80% + 1,2 s. Ouro pede andar acima do piloto mais rápido; bronze é uma volta
// limpa sem atacar. Refeitas em 05/12 com a linha de menor curvatura (linha.ts): o dono
// tinha feito 43,73 s na Serra com o ouro em 51,7.

export type Medalha = "ouro" | "prata" | "bronze"

export const MEDALHAS: Record<string, Record<Medalha, number>> = {
  // a 80% / 88% / 92%: 44,86 / 43,81 / 43,37 s
  "proto-1": { ouro: 43.2, prata: 44.2, bronze: 46.1 },
  // a 80% / 88% / 92%: 70,68 / 68,94 / 68,15 s (traçado de 3,5 km, 05/12; antes, com 2 km:
  // 45,80 / 44,52 / 44,10 s e medalhas 43,9 / 44,9 / 47,0)
  "serra-longa": { ouro: 67.9, prata: 69.3, bronze: 71.9 },
}

const ORDEM: Medalha[] = ["bronze", "prata", "ouro"]

/** A medalha que `melhor` já ganhou e a próxima, com quanto falta (s). */
export function metas(pista: string, melhor: number | null): { tem: Medalha | null; proxima: Medalha | null; alvo: number | null; falta: number | null } {
  const m = MEDALHAS[pista]
  if (!m) return { tem: null, proxima: null, alvo: null, falta: null }
  let tem: Medalha | null = null
  for (const k of ORDEM) if (melhor !== null && melhor <= m[k]) tem = k
  const proxima = tem === null ? "bronze" : tem === "ouro" ? null : ORDEM[ORDEM.indexOf(tem) + 1]
  const alvo = proxima ? m[proxima] : null
  return { tem, proxima, alvo, falta: alvo !== null && melhor !== null ? melhor - alvo : null }
}

/** A volta `tempo` acabou de ganhar uma medalha nova (melhor que a anterior)? */
export function ganhou(pista: string, antes: number | null, tempo: number): Medalha | null {
  const a = metas(pista, antes).tem, d = metas(pista, Math.min(tempo, antes ?? Infinity)).tem
  return d !== null && d !== a ? d : null
}
