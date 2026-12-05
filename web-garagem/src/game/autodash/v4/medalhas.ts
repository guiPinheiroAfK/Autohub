// AutoDash V4 — medalhas: tempos-alvo por pista, para a primeira sessão já ter meta.
//
// Os tempos vêm dos pilotos automáticos (PROTOTIPO-V4.md), com vento, refeitos com o
// pneu e a asa de GT3 (física 5): seguir a linha pintada certinho (88% da aderência)
// fecha o Autódromo em ~49,0 s; a 92%, em ~48,4 s; a 80%, em ~50,1 s. Ouro pede andar
// acima da linha pintada; bronze é uma volta limpa sem atacar.

export type Medalha = "ouro" | "prata" | "bronze"

export const MEDALHAS: Record<string, Record<Medalha, number>> = {
  "proto-1": { ouro: 48.6, prata: 49.7, bronze: 51.6 },
  // Serra: a linha a 88% fecha em 52,1 s com vento; a 92%, em 51,6 s; a 80%, em 53,4 s
  serra: { ouro: 51.7, prata: 52.8, bronze: 54.8 },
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
