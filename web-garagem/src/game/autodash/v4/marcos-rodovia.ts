// AutoDash V4 — os lugares marcados da rodovia (trafego.ts): ponte, túnel, viaduto e radares, em
// metros da largada. O cenário desenha (obras-rodovia3d.ts), o som dá o eco do túnel e a polícia
// usa os radares. Sem Three e sem física: a estrada é a mesma, isto é só o que há em volta.

export const MARCOS = {
  /** A ponte em arco na Reta da Ponte, por cima do Rio Pardo (o rio passa no meio dela). */
  ponte: { de: 3240, ate: 3420, rio: 70 },
  /** O túnel na mata do Retorno. */
  tunel: { de: 7900, ate: 8300 },
  /** O viaduto que cruza por cima, na Reta do Viaduto. */
  viaduto: { em: 5600, largura: 11 },
} as const

/** Onde ficam os radares (policia.ts), em m da largada: longe das obras (bloqueios.ts) e do túnel. */
export const RADARES = [1450, 4350, 6380, 8640] as const

/** Dentro do túnel (0..1: entra e sai em 15 m, para a luz e o som não darem um pulo)? */
export function noTunel(s: number): number {
  const { de, ate } = MARCOS.tunel
  return Math.max(0, Math.min(1, (s - de) / 15, (ate - s) / 15))
}

/** O ambiente do som neste ponto: eco longo no túnel, curto embaixo do viaduto. */
export function acusticaDaRodovia(s: number): "aberto" | "fechado" | "tunel" {
  if (noTunel(s) > 0) return "tunel"
  return Math.abs(s - MARCOS.viaduto.em) < MARCOS.viaduto.largura ? "fechado" : "aberto"
}
