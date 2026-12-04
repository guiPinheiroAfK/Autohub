// AutoDash V4 — tempos por setor, com as cores de transmissão de corrida.
//
// A volta tem três setores de mesmo comprimento. Ao fechar cada um, o tempo aparece
// com uma cor: roxo é o melhor setor da sessão, verde é melhor que o mesmo setor da sua
// melhor volta, amarelo é mais lento. É a notícia boa ou ruim a cada 15 s, em vez de
// só no fim da volta (playtest: "a emoção não existe"). Volta inválida não vale recorde.

export type CorSetor = "roxo" | "verde" | "amarelo" | "invalido"

export interface Setor { setor: number; tempo: number; delta: number | null; cor: CorSetor; t: number }

export interface Setores {
  limites: number[]            // s (m) onde terminam o 1º e o 2º setor
  atual: number                // setor em andamento (0..2)
  inicio: number | null        // t (s) em que o setor atual começou; null antes da linha
  tempos: (number | null)[]    // setores da volta em andamento
  cores: (CorSetor | null)[]   // e a cor de cada um
  melhores: (number | null)[]  // melhor de cada setor na sessão (voltas válidas)
  daMelhorVolta: (number | null)[] // setores da melhor volta válida
  melhorVolta: number | null
  ultimo: Setor | null         // o último fechado (o HUD mostra por uns segundos)
}

export const N_SETORES = 3

export function novosSetores(comprimento: number): Setores {
  return {
    limites: Array.from({ length: N_SETORES - 1 }, (_, k) => (comprimento * (k + 1)) / N_SETORES),
    atual: 0, inicio: null, tempos: Array(N_SETORES).fill(null), cores: Array(N_SETORES).fill(null), melhores: Array(N_SETORES).fill(null),
    daMelhorVolta: Array(N_SETORES).fill(null), melhorVolta: null, ultimo: null,
  }
}

function fechar(st: Setores, k: number, tempo: number, valido: boolean, t: number): Setor {
  st.tempos[k] = tempo
  const ref = st.daMelhorVolta[k], melhor = st.melhores[k]
  let cor: CorSetor = "invalido"
  if (valido) {
    if (melhor === null || tempo < melhor) { cor = "roxo"; st.melhores[k] = tempo }
    else cor = ref !== null && tempo < ref ? "verde" : "amarelo"
  }
  st.cores[k] = cor
  st.ultimo = { setor: k, tempo, delta: ref !== null ? tempo - ref : null, cor, t }
  return st.ultimo
}

/**
 * Um passo: `sAntes`/`sDepois` em metros, `t` o tempo da simulação, `invalida` se a
 * volta já não vale. Devolve o setor que fechou neste passo, se algum.
 */
export function passoSetores(st: Setores, sAntes: number, sDepois: number, t: number, invalida: boolean): Setor | null {
  if (st.inicio === null || st.atual >= N_SETORES - 1) return null
  const lim = st.limites[st.atual]
  if (!(sAntes < lim && sDepois >= lim && sDepois - sAntes < 50)) return null
  const s = fechar(st, st.atual, t - st.inicio, !invalida, t)
  st.atual++; st.inicio = t
  return s
}

/**
 * Cruzou a linha em `tLinha`. Com uma volta em andamento, fecha o último setor e, se a
 * volta valeu e foi a melhor, guarda os setores dela. Devolve o setor fechado e se a
 * volta foi a melhor.
 */
export function cruzarLinha(st: Setores, tLinha: number, tempoVolta: number | null, valida: boolean): { setor: Setor | null; melhor: boolean } {
  let setor: Setor | null = null, melhor = false
  if (st.inicio !== null && st.atual === N_SETORES - 1 && tempoVolta !== null) {
    setor = fechar(st, N_SETORES - 1, tLinha - st.inicio, valida, tLinha)
    if (valida && (st.melhorVolta === null || tempoVolta < st.melhorVolta)) {
      st.melhorVolta = tempoVolta; st.daMelhorVolta = [...st.tempos]; melhor = true
    }
  }
  st.atual = 0; st.inicio = tLinha; st.tempos = Array(N_SETORES).fill(null); st.cores = Array(N_SETORES).fill(null)
  return { setor, melhor }
}

/** Recomeçou do grid: a volta em andamento some, os recordes ficam. */
export function zerarVolta(st: Setores) { st.atual = 0; st.inicio = null; st.tempos = Array(N_SETORES).fill(null); st.cores = Array(N_SETORES).fill(null); st.ultimo = null }
