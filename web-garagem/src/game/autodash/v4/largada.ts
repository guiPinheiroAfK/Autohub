// AutoDash V4 — largada com semáforo: cinco luzes acendem, uma por vez, e apagam todas
// juntas depois de um tempo que o jogador não sabe. Apagou, vai.
//
// Começa cada tentativa com tensão (estudo de emoção, item 4) e faz do lançamento um
// pequeno desafio: o carro fica preso no freio enquanto as luzes estão acesas, e quem
// segura o gás no fundo na hora que apagam patina (sem controle de tração). O tempo de
// reação é medido do apagar até o gás começar a subir; quem já estava com o gás
// apertado tem reação zero (não há queima de largada: o carro está preso).
// O cronômetro da volta continua começando na linha, 40 m depois do grid.

export const LARGADA = {
  luzes: 5,
  intervalo: 0.6,   // s entre uma luz e a próxima
  esperaMin: 0.3,   // s com as cinco acesas, no mínimo
  esperaMax: 1.4,   // e no máximo
  boa: 0.3,         // reação até aqui é "largada perfeita"
  gas: 0.1,         // gás que conta como reagir (no teclado a rampa leva ~0,25 s até a metade)
}

export interface Largada {
  t: number              // s desde o começo da sequência
  apaga: number          // instante sorteado para as luzes apagarem
  apagouEm: number | null // instante (no passo) em que apagaram de fato
  acesas: number         // luzes acesas agora (0..5)
  apagou: boolean
  reacao: number | null  // s do apagar até o gás; null antes de reagir
}

export type EventoLargada = { tipo: "luz"; n: number } | { tipo: "apagou" } | { tipo: "reagiu"; reacao: number; perfeita: boolean }

/** `sorte` em [0, 1): onde cai a espera entre o mínimo e o máximo. */
export function novaLargada(sorte = Math.random()): Largada {
  const { luzes, intervalo, esperaMin, esperaMax } = LARGADA
  return { t: 0, apaga: luzes * intervalo + esperaMin + sorte * (esperaMax - esperaMin), acesas: 0, apagou: false, apagouEm: null, reacao: null }
}

/** O carro deve ficar preso no freio? */
export const presa = (l: Largada) => !l.apagou

/** Um passo. Devolve o que aconteceu (para som e HUD). */
export function passoLargada(l: Largada, dt: number, gas: number): EventoLargada[] {
  const ev: EventoLargada[] = []
  l.t += dt
  if (!l.apagou) {
    const n = Math.min(LARGADA.luzes, Math.floor(l.t / LARGADA.intervalo))
    while (l.acesas < n) { l.acesas++; ev.push({ tipo: "luz", n: l.acesas }) }
    if (l.t >= l.apaga) { l.apagou = true; l.apagouEm = l.t; l.acesas = 0; ev.push({ tipo: "apagou" }) }
  }
  if (l.apagou && l.reacao === null && gas > LARGADA.gas) {
    l.reacao = Math.max(0, l.t - (l.apagouEm ?? l.t))
    ev.push({ tipo: "reagiu", reacao: l.reacao, perfeita: l.reacao <= LARGADA.boa })
  }
  return ev
}
