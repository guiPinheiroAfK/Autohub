// AutoDash V4 — a beirada de onde o carro cai (dono, 28/12: "seria legal existir a possibilidade
// do carro cair para fora em alguns cantos"). No Quarto o autorama sobe a pilha de livros e lá em
// cima, a uns 5 m do taco (a escala do brinquedo), a borda laranja some: quem passa da beirada
// cai no chão do quarto. A queda dura `BEIRADA.cai` s e o carro volta para a pista na frente, como
// o [R] (mundo.ts resgatar): parado, de frente, e a volta não vale.
//
// Só o carro do jogador cai: os rivais seguem a linha deles e não chegam na beirada.
import type { Pista, Projecao } from "./pista"

export const BEIRADA = {
  /** m acima do ponto mais baixo da pista em que a borda some (a PistaDef liga com `beirada`). */
  altura: 2.5,
  /** m além da linha da borda que o centro do carro passa para cair (meio carro para fora). */
  passa: 0.9,
  /** s caindo até voltar para a pista. */
  cai: 1.6,
  /** m/s² da queda no desenho. */
  g: 9.81,
}

const CACHE = new WeakMap<Pista, Uint8Array | null>()

/** As amostras da pista sem borda (1), ou null se a pista não tem beirada. */
export function beiradasDa(p: Pista): Uint8Array | null {
  let m = CACHE.get(p)
  if (m !== undefined) return m
  m = null
  if (p.def.beirada) {
    let baixo = Infinity
    for (let i = 0; i < p.n; i++) baixo = Math.min(baixo, p.z[i])
    m = new Uint8Array(p.n)
    for (let i = 0; i < p.n; i++) if (p.z[i] - baixo > BEIRADA.altura) m[i] = 1
  }
  CACHE.set(p, m)
  return m
}

/** Nesta projeção não há borda (a amostra está no alto)? */
export const semBorda = (p: Pista, proj: Projecao) => beiradasDa(p)?.[proj.i] === 1

/** O carro passou da beirada (o centro além da borda que não existe): começa a cair. */
export const passouDaBeirada = (p: Pista, proj: Projecao) => semBorda(p, proj) && Math.abs(proj.lado) > p.muro + BEIRADA.passa

/** Quanto o carro desceu (m) depois de `t` s caindo, até `ate` (a altura que ele tinha do chão). */
export const desceu = (t: number, ate: number) => Math.min(ate, 0.5 * BEIRADA.g * t * t)
