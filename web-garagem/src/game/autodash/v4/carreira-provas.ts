// AutoDash V4 — o que os eventos da carreira pedem ao jogo durante a prova (dono, 24/12: "suba o
// nível do carreira"). Fica fora do jogo.ts para dar teste sem Three: a eliminação (o último sai a
// cada volta do líder) e a equipe do engenheiro (a parada mais rápida). Rodam no passo de 240 Hz:
// nada de objeto novo aqui.
import { type Corrida, EU } from "./corrida"
import type { Box } from "./mundo"

/**
 * Eliminação: quando o líder fecha a volta `k` (de 1 a voltas − 1), já tem que ter saído `k`
 * pilotos; quem saiu de guincho conta como o eliminado daquela volta. Sempre sobram dois para a
 * última volta. Devolve quem sai agora (o que andou menos entre os que seguem), ou null.
 */
export function quemSai(c: Corrida, quem: readonly { nome: string; m: number }[], L: number): string | null {
  if (c.fase !== "corrida") return null
  let lider = 0, vivos = 0
  for (const q of quem) {
    if (c.abandono.has(q.nome) || c.chegada.has(q.nome)) continue
    vivos++
    if (q.m > lider) lider = q.m
  }
  const k = Math.min(c.voltas - 1, Math.floor(lider / L))
  if (k < 1 || vivos <= 2) return null
  // quem já saiu: os de guincho também contam
  const devidos = Math.min(k, quem.length - 2)
  if (c.abandono.size >= devidos) return null
  let ultimo: string | null = null, menos = Infinity
  for (const q of quem) {
    if (c.abandono.has(q.nome) || c.chegada.has(q.nome)) continue
    // empate: sai o rival (o jogador tem a vantagem da dúvida)
    if (q.m < menos || (q.m === menos && q.nome !== EU)) { menos = q.m; ultimo = q.nome }
  }
  return ultimo
}

/**
 * A equipe do engenheiro (carreira-equipe): a parada em andamento anda `fator` vezes mais rápido.
 * Nunca zera aqui: o passo seguinte do mundo é quem fecha a parada (troca o pneu e conserta), senão
 * a equipe começava outra.
 */
export function acelerarParada(b: Box, dt: number, fator: number) {
  if (b.troca <= 0 || fator <= 1) return
  b.troca = Math.max(1e-4, b.troca - dt * (fator - 1))
}
