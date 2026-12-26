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

/** O estado da mola de desenho de um carro (rolagem e arfagem, ângulo e velocidade). */
interface Molas { rol: number; rolV: number; arf: number; arfV: number }

/**
 * A carroceria de um rival (ou de quem não tem câmera presa nele) na mola de desenho, como a do
 * jogador (estudo 19, frente 5): rola e mergulha pela aceleração da física (`ax`, `ay`), passando
 * um pouco do ponto. Antes o rival ia direto ao ângulo: na troca de marcha e na batida, a
 * carroceria pulava num quadro. O estado fica no próprio carro (`userData.molas`).
 */
export function suspender(g: { userData: Record<string, unknown> }, c: { ax: number; ay: number; def: { suspensao?: { rolagem: number } } }, h: number) {
  const ch = g.userData.chassi as { rotation: { x: number; z: number } } | undefined
  if (!ch) return
  const S = SUSPENSAO, rola = rolagemDe(c.def), m = (g.userData.molas ??= { rol: porG(c.ay, rola), rolV: 0, arf: porG(c.ax, S.arfagemPorG), arfV: 0 }) as Molas
  const r = mola(m.rol, m.rolV, porG(c.ay, rola), S.mola, S.amortece, h); m.rol = r[0]; m.rolV = r[1]
  const a = mola(m.arf, m.arfV, porG(c.ax, S.arfagemPorG), S.mola, S.amortece, h); m.arf = a[0]; m.arfV = a[1]
  ch.rotation.x = m.rol
  ch.rotation.z = m.arf
}

/** A rolagem por g do carro: a peça de suspensão (preparacao.ts, `def.suspensao.rolagem`) multiplica a de fábrica; sem ela, a de fábrica. */
export const rolagemDe = (def: { suspensao?: { rolagem: number } }) => SUSPENSAO.rolagemPorG * (def.suspensao?.rolagem ?? 1)
/** Quanto o carro pula na zebra (o tremor da câmera): a peça (`def.suspensao.pulo`) multiplica; sem ela, 1. */
export const puloDe = (def: { suspensao?: { pulo: number } }) => def.suspensao?.pulo ?? 1
