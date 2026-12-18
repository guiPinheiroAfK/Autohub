// Pilotos automáticos da V4, só para os testes: medem se pilotar bem vale tempo.
import { type CarroDef, HZ, velocidade } from "../carro"
import { type Trajeto, centro, curvatura, linhaDeCorrida, perfil } from "../linha"
import { type Piloto, comandar } from "../piloto"
import { type Pista } from "../pista"
export { type Piloto, type Trajeto, centro, comandar, curvatura, linhaDeCorrida, perfil }
import { type Mundo, novoMundo, passoMundo, resgatar } from "../mundo"

export interface Resultado {
  tempos: number[]   // voltas lançadas (a primeira, saindo parado, fica de fora), valendo ou não
  melhor: number
  invalidas: number  // voltas com as quatro rodas fora ou batida
  erros: string[]    // motivos anunciados, na ordem
  mundo: Mundo
}

/** Corre até fechar `n` voltas lançadas com o piloto. */
export function correr(p: Pista, def: CarroDef, pil: Piloto, n = 2, limite = 400, soPenalidade = false): Resultado {
  const w = novoMundo(p, def)
  w.soPenalidade = soPenalidade // como na corrida com voltas
  const tempos: number[] = []
  let invalidas = 0, linhas = 0, parado = 0
  for (let q = 0; q < limite * HZ && tempos.length < n; q++) {
    const antes = w.voltaIni
    passoMundo(w, comandar(w, pil))
    // preso (no muro, de frente para fora): usa o [R], como o jogador faria
    parado = velocidade(w.carro) < 1.5 ? parado + 1 / HZ : 0
    if (parado > 1.5) { resgatar(w); parado = 0 }
    if (w.voltaIni !== antes) {
      linhas++
      if (linhas >= 3) { tempos.push(w.ultima!); if (!w.ultimaValida) invalidas++ }
    }
  }
  return { tempos, melhor: tempos.length ? Math.min(...tempos) : Infinity, invalidas, erros: w.eventos.map((e) => e.erro), mundo: w }
}
