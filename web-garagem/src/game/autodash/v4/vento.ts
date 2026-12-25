// AutoDash V4 — vento: direção e força médias com rajadas.
//
// As rajadas vêm de uma soma de senos no tempo da simulação, não de sorteio: a mesma
// volta, no mesmo instante, pega o mesmo vento. Assim o fantasma e os testes repetem.
// Efeito no carro (carro.ts): arrasto e asa pelo ar relativo (vento contra tira
// velocidade de reta e dá mais carga; a favor, o contrário) e um empurrão de lado.
import type { Ar } from "./carro"
import { INTERIORES, type PistaDef } from "./pista"

export interface VentoDef {
  rumo: number     // rad, para onde o ar anda (0 = +x)
  media: number    // m/s
  rajada: number   // m/s acima ou abaixo da média
  giro: number     // rad que a direção oscila
}

/** O vento do jogo: brisa de ~18 km/h com rajadas até ~32 km/h. */
export const VENTO_PADRAO: VentoDef = { rumo: 2.2, media: 5, rajada: 4, giro: 0.35 }

/** O vento de cada pista: dentro de casa (quarto, subsolo: estudo 19) não venta. */
export const ventoDaPista = (p: PistaDef): VentoDef | null => (INTERIORES.has(p.ambiente ?? "dia") ? null : VENTO_PADRAO)

/** Vento no instante `t` (s). Com `em`, escreve nele (o passo de 240 Hz não cria objeto). */
export function ventoEm(v: VentoDef, t: number, em?: Ar): Ar {
  // três períodos que não se repetem juntos (~20 s, ~7,6 s, ~3,1 s): rajada com cara de natural
  const r = 0.55 * Math.sin(0.31 * t) + 0.3 * Math.sin(0.83 * t + 1.3) + 0.15 * Math.sin(2.05 * t + 0.4)
  const forca = Math.max(0, v.media + v.rajada * r)
  const rumo = v.rumo + v.giro * Math.sin(0.07 * t + 0.5)
  if (em) { em.x = Math.cos(rumo) * forca; em.y = Math.sin(rumo) * forca; return em }
  return { x: Math.cos(rumo) * forca, y: Math.sin(rumo) * forca }
}
