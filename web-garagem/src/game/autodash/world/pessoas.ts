// AutoDash — world/pessoas.ts. Onde há gente e como ela reage (Fase 10).
//
// Regras puras: nada de sorteio no render (tudo sai de hash do segmento) e
// ninguém é atropelado — se o carro sai da pista para o lado de alguém, a pessoa
// recua (PROMPT-V3 §3.8). O desenho mora em render/pessoas.ts.
import { ENF, hash01, type Enfeite } from "./cenario"
import { type TrechoInfo } from "./circuits"
import { type Ramal } from "./ramais"

export type Reacao = "nada" | "filmar" | "acenar" | "torcer" | "susto"

/** Enfeites que são gente: o render calcula reação e recuo para eles. */
export const ENFEITE_DE_GENTE = new Set<number>([ENF.pedestres, ENF.multidao, ENF.plateia, ENF.fotografo, ENF.arquibancada])

export const REACAO = {
  perto: 55,        // segmentos à frente em que reparam no seu carro
  rapido: 150,      // km/h a partir dos quais viram para olhar
  // o recuo começa BEM à frente: colado no carro a pessoa já saiu da tela e o
  // jogador não via nada (playtest 01/12: "não entendi o que ver")
  susto: 42,        // segmentos à frente em que se assustam com um carro vindo na beira
  beira: 0.62,      // |x| do carro a partir do qual quem está daquele lado se assusta
  correndo: 60,     // km/h mínimos para assustar
  folga: 0.55,      // meias-pistas entre o carro e a pessoa que recuou
  pulo: 0.35,       // quanto pula para trás, no mínimo
}

export interface OlharDaGente {
  n: number          // segmentos entre o jogador e a pessoa (0 = ao lado)
  velocidade: number // km/h
  drift: boolean     // jogador derrapando com pontos
  seed: number
  plateia: boolean   // público de corrida: foi lá para torcer
}

export function reacaoDaGente(o: OlharDaGente): Reacao {
  const s = Math.abs(o.seed)
  if (o.plateia) return o.n < REACAO.perto ? "torcer" : s % 3 === 0 ? "acenar" : "nada"
  if (o.n >= REACAO.perto) return "nada"
  if (o.drift) return s % 5 === 0 ? "filmar" : "torcer"
  if (o.velocidade < REACAO.rapido) return "nada"
  return s % 2 === 0 ? "filmar" : s % 3 === 0 ? "torcer" : "acenar"
}

/** O carro vem na beira, do lado desta pessoa, e ela está perto o bastante para se assustar. */
export function assustou(lado: -1 | 1, playerX: number, n: number, velocidade: number): boolean {
  return n >= 0 && n < REACAO.susto && playerX * lado > REACAO.beira && velocidade > REACAO.correndo
}

/**
 * Distância da beira (meias-pistas) em que a pessoa está AGORA: se o carro vem
 * na beira do lado dela, ela pula para trás, sempre além dele (ninguém é
 * atropelado, mesmo com o carro fora da pista).
 */
export function distanciaComRecuo(dist: number, lado: -1 | 1, playerX: number, n: number): number {
  if (n >= REACAO.susto || playerX * lado <= REACAO.beira) return dist
  return Math.max(dist + REACAO.pulo, Math.abs(playerX) + REACAO.folga)
}

/** Hora do dia (0..24) a partir da fração do dia do relógio (0 = 6h). */
export const horaDe = (fracaoDoDia: number) => (fracaoDoDia * 24 + 6) % 24

/** De madrugada (2h às 5h) a calçada esvazia: some uma parte fixa dos grupos. */
export function grupoNaRua(seed: number, hora: number): boolean {
  return hora < 2 || hora >= 5 || Math.abs(seed) % 100 < 45
}

export const PLATEIA = {
  largada: 70,      // segmentos de arquibancada antes e depois da linha
  passoArquibancada: 14,
  curva: 26,        // segmentos de grade com público na entrada de cada curva com nome
}

/**
 * Público da corrida neste segmento: arquibancadas na reta de largada, gente
 * atrás da grade do lado de fora das curvas com nome e fotógrafo nos atalhos.
 */
export function plateiaDaCorrida(idx: number, N: number, trechos: TrechoInfo[], ramais: Ramal[], curvaEm: (i: number) => number, reta: number = PLATEIA.largada): Enfeite[] {
  const out: Enfeite[] = []
  const seed = (k: number) => Math.floor(hash01(idx, 40 + k) * 1e6)
  const add = (kind: number, lado: -1 | 1, dist: number, escala: number) => out.push({ kind, lado, dist, escala, seed: seed(out.length) })
  const daLinha = Math.min(idx, N - idx)
  if (daLinha < reta) {
    if (idx % PLATEIA.passoArquibancada === 7) { add(ENF.arquibancada, -1, 2.35, 1.5); add(ENF.arquibancada, 1, 2.35, 1.5) }
    else if (idx % 5 === 2) add(ENF.plateia, idx % 10 === 2 ? -1 : 1, 1.38, 0.45)
    return out
  }
  for (const t of trechos) {
    if (idx < t.ini || idx >= t.ini + PLATEIA.curva) continue
    const c = curvaEm(Math.min(t.fim, t.ini + PLATEIA.curva * 2))
    if (Math.abs(c) < 2.5) continue
    const fora: -1 | 1 = c > 0 ? -1 : 1
    if (idx % 4 === 0) add(ENF.plateia, fora, 1.45, 0.5)
  }
  for (const r of ramais) {
    if (idx === r.a + 20 || idx === r.a + 34) add(ENF.fotografo, r.lado > 0 ? -1 : 1, 1.35, 0.22)
  }
  return out
}
