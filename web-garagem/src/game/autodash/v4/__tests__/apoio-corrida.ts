// A corrida como o jogo monta, para os testes dos rivais (bots.test.ts, sanfona.test.ts).
import { type Comando, HZ, velocidade } from "../carro"
import { CARROS } from "../carros"
import { difS, tocou } from "../disputa"
import { linhaGuardada, perfilGuardado } from "../linha"
import { MEDALHAS } from "../medalhas"
import { type Mundo, novoMundo, passoMundo } from "../mundo"
import { comandar } from "../piloto"
import { PASSO, type Pista, projetar } from "../pista"
import { type Nivel, fatorPara, temposDosRivais } from "../ritmo"
import { type PosicaoLargada, RIVAIS, type Rival, casaDaGrade, casaDoJogador, colisoes, naGrade, novosRivais, passoRivais } from "../rivais"
import { VENTO_PADRAO } from "../vento"

const def = CARROS[0].def
const dt = 1 / HZ

/** Os rivais e o jogador como o jogo monta (jogo.ts criarRivais): grade parada, jogador na casa dele. */
export function montarCorrida(p: Pista, n: number, nivel: Nivel, semente: number, pos: PosicaoLargada = "sorteio", ref = MEDALHAS[p.def.id].carcara.ouro) {
  const quais = temposDosRivais(nivel, ref, n).map((T, k) => ({ ...RIVAIS[k], fator: fatorPara(p.def.id, "carcara", T) ?? RIVAIS[k].fator }))
  const casa = casaDoJogador(pos, n + 1, semente)
  const rs = novosRivais(p, def, naGrade(quais, casa), semente, true)
  const w = novoMundo(p, def); w.vento = VENTO_PADRAO
  const g = casaDaGrade(casa), i = ((Math.round(g.s / PASSO) % p.n) + p.n) % p.n, h = p.rumo[i]
  w.carro.x = p.x[i] - Math.sin(h) * g.lado; w.carro.y = p.y[i] + Math.cos(h) * g.lado; w.carro.psi = h
  w.proj = projetar(p, w.carro.x, w.carro.y, i)
  return { rs, w, casa }
}

/** Um jogador de teste: piloto a `fator`, que segue quem vai na frente sem bater (como uma pessoa). */
export function jogadorQueOlha(p: Pista, fator: number, rs: () => readonly Rival[]) {
  const t = linhaGuardada(p), v = perfilGuardado(t, def, fator), L = p.comprimento
  let teto = Infinity
  const pil = { trajeto: t, alvo: (_: unknown, i: number) => Math.min(v[i], teto) }
  return (w: Mundo): Comando => {
    teto = Infinity
    for (const r of rs()) {
      const ds = difS(r.proj.s - w.proj.s, L)
      if (ds > 0 && ds < 80 && Math.abs(r.proj.lado - w.proj.lado) < 2.1) teto = Math.min(teto, Math.sqrt(velocidade(r.carro) ** 2 + 2 * 8 * Math.max(0, ds - 7)))
    }
    return comandar(w, pil)
  }
}

/** Passos do jogo: jogador, rivais (vendo o jogador), colisões; devolve os toques do jogador. */
export function passoDoJogo(w: Mundo, rs: Rival[], p: Pista, cmd: Comando, longe: number[]) {
  passoMundo(w, cmd)
  passoRivais(rs, p, w.ar, dt, [w])
  const toques = []
  for (const c of colisoes([w.carro, ...rs.map((r) => r.carro)], longe, dt)) {
    if (c.novo) for (const k of [c.a, c.b]) if (k > 0 && c.tipo !== "raspao") tocou(rs[k - 1].mente)
    if (c.novo && c.a === 0) toques.push(c)
  }
  return toques
}
