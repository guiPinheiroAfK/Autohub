// AutoDash V4 — o rival vai ao box (lote 4, dono 09/12: "os rivais também param no box,
// igual eu").
//
// Ele decide parar pelo pneu (a conta do quanto o pneu vai estar gasto no fim da prova) ou
// pelo dano (o mesmo aviso que o jogador recebe). Na volta em que decidiu, perto da entrada,
// troca o piloto da corrida por um do box: um traçado que sai da linha de corrida, entra na
// faixa de passagem da pit lane, encosta na faixa de trabalho na porta da garagem da equipe
// dele, para, espera a troca e volta para a pista na saída. A velocidade é a da linha até a
// linha do limitador, 80 km/h dentro dele e o freio até parar na vaga.
import { type Carro, type Comando, velocidade } from "./carro"
import { consertar, gravidade, tempoDeConserto } from "./dano"
import { type Trajeto } from "./linha"
import { type Pilotado, type Piloto, comandar } from "./piloto"
import { PIT, type Pit, entre, faixaPassagem, faixaTrabalho } from "./pit"
import { type Pista, pontoLateral } from "./pista"
import { PNEU_GASTO, novoPneu } from "./pneus"

export const BOX_RIVAL = {
  /** Gasto do pneu previsto para a bandeirada a partir do qual vale parar. */
  gastoNoFim: 0.8,
  /** Fração da prova antes da qual ele não para pelo pneu (não troca pneu quase novo). */
  cedo: 0.3,
  /** Gravidade do dano (dano.ts) que leva ao box, como o aviso do jogador. */
  dano: 0.45,
  /** m antes da entrada em que ele já vai para o lado da pit lane. */
  aproxima: 250,
  /** m da reta depois do limitador e antes da vaga em que ele troca de faixa. */
  muda: 16,
  /** m/s² da freada até a linha do limitador e até a vaga. */
  freada: 6,
  /** m/s em que ele chega se arrastando na vaga, e m dela em que conta como parado. */
  arrasta: 1.6, chegou: 0.9,
}

export type FaseBox = "vai" | "troca" | "sai"

/** A parada de um rival: a vaga (s), a fase e o tempo de troca que falta. */
export interface ParadaRival { vaga: number; fase: FaseBox; troca: number; piloto: Piloto; motivo: "pneu" | "dano" }

const suave = (u: number) => { const v = Math.min(1, Math.max(0, u)); return v * v * (3 - 2 * v) }

/**
 * Para no box nesta volta? Pelo pneu: o gasto até aqui, no ritmo de até aqui, passa de
 * `gastoNoFim` na bandeirada, faltando ao menos 2 voltas (e não no começo da prova). Pelo
 * dano: grave como o aviso do jogador, faltando ao menos 1 volta. `feitas` e `voltas` são da
 * corrida; `jaParou` conta as paradas dele (uma pelo pneu basta).
 */
export function querBox(c: Carro, feitas: number, voltas: number, jaParou: number): ParadaRival["motivo"] | null {
  const faltam = voltas - feitas
  if (c.dano && faltam >= 1 && gravidade(c.dano) >= BOX_RIVAL.dano) return "dano"
  if (c.pneu && !jaParou && faltam >= 2 && feitas >= Math.max(1, voltas * BOX_RIVAL.cedo)) {
    const noFim = c.pneu.desgaste * voltas / Math.max(1, feitas)
    if (noFim >= BOX_RIVAL.gastoNoFim && c.pneu.desgaste < PNEU_GASTO.penhasco + 0.2) return "pneu"
  }
  return null
}

/** O traçado do box (lado de cada ponto), feito uma vez por linha de corrida e vaga. */
const tracados = new WeakMap<Trajeto, Map<number, Trajeto>>()

function tracadoDoBox(p: Pista, pit: Pit, base: Trajeto, vaga: number): Trajeto {
  let m = tracados.get(base)
  if (!m) { m = new Map(); tracados.set(base, m) }
  const pronto = m.get(vaga)
  if (pronto) return pronto
  const N = base.n.length, passo = p.comprimento / N, B = BOX_RIVAL
  const F = faixaPassagem(pit), W = faixaTrabalho(p, pit)
  const n = Float64Array.from(base.n), x = Float64Array.from(base.x), y = Float64Array.from(base.y)
  for (let i = 0; i < N; i++) {
    const s = i * passo
    if (!entre(s, pit.entra, pit.sai)) continue
    let lado: number
    if (s < pit.limita) lado = base.n[i] + (F - base.n[i]) * suave((s - pit.entra) / (pit.limita - pit.entra))
    else if (s > pit.libera) lado = F + (base.n[i] - F) * suave((s - pit.libera) / (pit.sai - pit.libera))
    else {
      // na faixa de passagem, e na de trabalho só perto da vaga (entra e sai em diagonal)
      const perto = 1 - Math.min(1, Math.max(0, (Math.abs(s - vaga) - 2) / B.muda))
      lado = F + (W - F) * suave(perto)
    }
    n[i] = lado
    const q = pontoLateral(p, i, lado); x[i] = q.x; y[i] = q.y
  }
  const t: Trajeto = { ...base, n, x, y }
  m.set(vaga, t)
  return t
}

/**
 * O piloto do box: o traçado acima e a velocidade da fase. `corrida` é o alvo do piloto de
 * sempre (fora da pit lane ele anda como sempre).
 */
export function pilotoDoBox(p: Pista, pit: Pit, base: Piloto, vaga: number, fase: () => FaseBox): Piloto {
  const B = BOX_RIVAL, L = p.comprimento, N = base.trajeto.n.length, passo = L / N
  const lim = PIT.limite / 3.6 - 1
  return {
    trajeto: tracadoDoBox(p, pit, base.trajeto, vaga),
    alvo: (w: Pilotado, i: number) => {
      const s = i * passo, corrida = base.alvo(w, i)
      if (fase() === "sai") return entre(s, pit.limita, pit.libera) ? Math.min(lim, corrida) : corrida
      // indo: freia para chegar a 80 km/h na linha do limitador, e depois para na vaga
      if (entre(s, pit.limita, pit.sai)) {
        const ate = vaga - s
        if (ate < B.chegou) return 0
        return Math.min(lim, Math.max(B.arrasta, Math.sqrt(2 * B.freada * ate)))
      }
      const ateLinha = ((pit.limita - s) % L + L) % L
      return Math.min(corrida, Math.sqrt(lim * lim + 2 * B.freada * ateLinha))
    },
  }
}

/** O rival na janela do box: perto da entrada (até `aproxima` m antes) ou dentro da pit lane. */
export function naJanela(p: Pista, pit: Pit, s: number): boolean {
  const ateEntrada = ((pit.entra - s) % p.comprimento + p.comprimento) % p.comprimento
  return ateEntrada < BOX_RIVAL.aproxima || entre(s, pit.entra, pit.sai)
}

const PARADO: Comando = { volante: 0, gas: 0, freio: 1, mao: false }

/**
 * O comando do rival que vai ao box, ou null se ainda não chegou a hora (fora da janela) ou
 * se a parada acabou (`acabou` true: saiu da pit lane). Faz a troca: segura o carro parado o
 * tempo dela, e no fim põe pneu novo do mesmo composto e conserta o dano.
 */
export function passoDoBox(b: ParadaRival, w: Pilotado, p: Pista, pit: Pit, dt: number): { cmd: Comando | null; acabou: boolean } {
  const s = w.proj.s, c = w.carro
  if (b.fase === "vai") {
    if (!naJanela(p, pit, s)) return { cmd: null, acabou: false }
    if (entre(s, pit.limita, pit.libera) && Math.abs(s - b.vaga) < BOX_RIVAL.chegou + 0.6 && velocidade(c) < PIT.parado) {
      b.fase = "troca"
      b.troca = (c.pneu ? PIT.troca : 0) + (c.dano ? tempoDeConserto(c.dano) : 0)
    }
  }
  if (b.fase === "troca") {
    c.vx = 0; c.vy = 0; c.r = 0
    b.troca -= dt
    if (b.troca <= 0) {
      if (c.pneu) c.pneu = novoPneu(c.pneu.composto, c.pneu.volta)
      if (c.dano) consertar(c.dano)
      b.fase = "sai"
    }
    return { cmd: PARADO, acabou: false }
  }
  // saindo: até deixar a pit lane (passou da saída, ou de volta antes da entrada numa volta nova)
  if (b.fase === "sai" && !entre(s, pit.limita, pit.sai)) return { cmd: null, acabou: true }
  return { cmd: comandar(w, b.piloto), acabou: false }
}
