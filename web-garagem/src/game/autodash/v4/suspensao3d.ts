// AutoDash V4 — a suspensão só de desenho (saiu do render3d.ts, 22/12): quanto a carroceria
// inclina por g e a mola que a leva até lá. O carro do jogador, os rivais e o caminhão do guincho.

/** Suspensão só de desenho: quanto a carroceria inclina por g e a mola que a leva até lá. */
// rolagem 4°/g → 2,5°/g (08/12): carro esportivo rola uns 1,5–3°/g; com 4° parecia um sedã mole
export const SUSPENSAO = { rolagemPorG: 2.5 * Math.PI / 180, arfagemPorG: 2.2 * Math.PI / 180, mola: 11, amortece: 0.45 }

/** O par que `mola` devolve: o mesmo a cada chamada (quem chama desmonta na hora; nada novo por quadro). */
const PAR: [number, number] = [0, 0]

/** Um passo `h` s da mola de desenho (frequência `w`, amortecimento `z`): [ângulo, velocidade]. */
export function mola(ang: number, vel: number, alvo: number, w: number, z: number, h: number): readonly [number, number] {
  vel += (w * w * (alvo - ang) - 2 * z * w * vel) * h
  PAR[0] = ang + vel * h; PAR[1] = vel
  return PAR
}

/** A aceleração (m/s²) virada em ângulo de desenho por g, até 1,6 g. */
export const porG = (a: number, k: number) => Math.max(-1.6, Math.min(1.6, a / 9.81)) * k
