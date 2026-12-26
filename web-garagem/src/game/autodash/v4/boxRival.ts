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
import { gravidade } from "./dano"
import { type PlanoDaParada, concluirParada, planoDaParada } from "./oficina"
import { type Trajeto } from "./linha"
import { type Pilotado, type Piloto, comandar } from "./piloto"
import { PIT, type Pit, entre, faixaPassagem, faixaTrabalho } from "./pit"
import { type Pista, pontoLateral } from "./pista"
import { type Composto, pneuDoBox } from "./pneus"

export const BOX_RIVAL = {
  /**
   * A janela da troca pelo pneu (dono, 23/12: "o pneu deve ser trocado entre 60 a 40% ...
   * dependendo de quantas voltas faltam e também do tipo de pneu"): o gasto em que ele entra
   * no box, do mais cedo (muita prova pela frente) ao mais tarde (pouca). O de chuva e o de
   * cravos trocam antes ("os de chuva abaixo de 80% já perdem muito, e abaixo de 70% se torna
   * genuinamente perigoso").
   */
  janela: { macio: [0.4, 0.6], medio: [0.4, 0.6], duro: [0.4, 0.6], chuva: [0.2, 0.3], neve: [0.2, 0.3] } as Record<Composto, readonly [number, number]>,
  /**
   * Gasto que o pneu aguenta até a bandeirada sem parar: no seco, o penhasco (25% restando);
   * no de chuva e no de cravos, 30% (70% restando). Quem vai chegar ao fim abaixo disso não para.
   */
  aguenta: { macio: 0.75, medio: 0.75, duro: 0.75, chuva: 0.3, neve: 0.3 } as Record<Composto, number>,
  /** Quanto o jeito do rival (0..1) mexe na janela, para não pararem todos na mesma volta. */
  variaJeito: 0.4,
  /** Fração da prova antes da qual ele não para pelo pneu (não troca pneu quase novo). */
  cedo: 0.3,
  /** Gravidade do dano (dano.ts) que leva ao box, como o aviso do jogador. */
  dano: 0.45,
  /** m antes da entrada em que ele já vai para o lado da pit lane. */
  aproxima: 250,
  /**
   * m em que ele troca de faixa: chegando (da passagem até a vaga) e saindo (da vaga de volta
   * à passagem). A saída é curta: o carro da vaga da frente está a 9 m, e quem sai da de trás
   * tem que desviar dele (antes, com 16 m, ficava atrás dele até ele sair: dono, 09/12, "a
   * parte para sair fica meio sufocada").
   */
  muda: 14, sai: 11,
  /** m/s com que ele arranca da vaga, mais `arranca` m/s por metro andado (até o limitador). */
  arranca0: 3, arranca: 1.2,
  /** m/s² da freada até a linha do limitador e até a vaga. */
  freada: 6,
  /** m/s em que ele chega se arrastando na vaga, e m dela em que conta como parado. */
  arrasta: 1.6, chegou: 0.9,
  /**
   * m depois da vaga a partir dos quais ele desiste da parada e sai (dono, 23/12: "alguns bots
   * bugam e ficam ... parados ... no meio da pit lane"). Antes, depois da vaga o alvo era 0 até
   * o fim da pit lane, e a troca só começava a 1,5 m dela: quem passava um pouco (empurrado,
   * esperando outro carro) ficava parado ali para sempre.
   */
  passou: 1.5,
  /**
   * Volta de desaceleração (dono, 09/12: "os pilotos continuam dando volta, ninguém vai pro pit
   * no final"): depois da bandeirada, fração do ritmo de corrida até a pit lane, onde ele para
   * na vaga da equipe e fica.
   */
  calma: 0.8,
}

export type FaseBox = "vai" | "troca" | "sai"

/** A parada de um rival: a vaga (s), a fase e o tempo de troca que falta. */
export interface ParadaRival {
  vaga: number; fase: FaseBox; troca: number; piloto: Piloto; motivo: "pneu" | "dano" | "fim" | "tempo"
  /** O pneu que a equipe põe (sem: o mesmo composto); "tempo": o da pista que molhou ou secou. */
  composto?: Composto
  /** O que a equipe faz nesta parada (oficina.ts): o rival sempre arruma tudo. */
  plano?: PlanoDaParada
  /** Fim de prova: para na vaga e fica (não troca nem sai). */
  fica?: boolean
  /** Passou da vaga (ou estava do lado da pista): sai sem trocar, e a parada não conta. */
  desistiu?: boolean
}

const suave = (u: number) => { const v = Math.min(1, Math.max(0, u)); return v * v * (3 - 2 * v) }

/**
 * Para no box nesta volta? Pelo pneu: se no ritmo de até aqui ele chega à bandeirada passando do
 * que o composto `aguenta`, entra quando o gasto chega na `janela`: perto do começo dela com
 * muita prova pela frente, perto do fim com pouca; `jeito` (0..1) adianta ou atrasa um pouco
 * cada rival. Faltando 2 voltas é a última chance, mas só entra com o pneu já dentro da janela:
 * antes dela não troca (na prova de 3 voltas paravam com 75% de pneu). Nunca no começo da prova
 * (`cedo`) nem na última volta. Pelo dano: grave como o aviso do jogador, faltando ao menos 1 volta.
 * `feitas` e `voltas` são da corrida; `jaParou` conta as paradas dele (uma pelo pneu basta).
 */
export function querBox(c: Carro, feitas: number, voltas: number, jaParou: number, pede: Composto | null = null, jeito = 0.5): ParadaRival["motivo"] | null {
  const faltam = voltas - feitas
  if (c.dano && faltam >= 1 && gravidade(c.dano) >= BOX_RIVAL.dano) return "dano"
  // a pista molhou (ou secou) e o pneu é o errado: troca, mesmo que já tenha parado
  if (c.pneu && pede && pede !== c.pneu.composto && faltam >= 1) return "tempo"
  if (c.pneu && !jaParou && faltam >= 2 && feitas >= Math.max(1, voltas * BOX_RIVAL.cedo)) {
    const d = c.pneu.desgaste, noFim = d * voltas / Math.max(1, feitas)
    if (noFim <= BOX_RIVAL.aguenta[c.pneu.composto]) return null
    // a projeção acima usa voltas inteiras e, no meio da volta, exagera o gasto: a janela segura
    const limite = faltam <= 2 ? BOX_RIVAL.janela[c.pneu.composto][0] : limiteDaTroca(c.pneu.composto, faltam / voltas, jeito)
    return d >= limite ? "pneu" : null
  }
  return null
}

/** O gasto em que o rival troca: `resta` é a fração da prova que falta (1: toda; 0: nada). */
export function limiteDaTroca(composto: Composto, resta: number, jeito = 0.5): number {
  const [cedo, tarde] = BOX_RIVAL.janela[composto], u = 1 - resta + (jeito - 0.5) * BOX_RIVAL.variaJeito
  return cedo + (tarde - cedo) * Math.min(1, Math.max(0, u))
}

/**
 * "Vai chover": o pneu que a pista pede a um rival (null: o que ele tem serve). Cada um tem o
 * seu `limiar` (0..1) de molhado para ir buscar o de chuva, para não pararem todos na mesma
 * volta; e volta para o seco quando a pista seca abaixo da metade dele.
 */
export function pneuQueAPistaPede(atual: Composto, molhada: number, limiar: number, seco: Composto): Composto | null {
  const deChuva = atual === "chuva"
  if (!deChuva && molhada >= limiar) return "chuva"
  if (deChuva && molhada <= limiar * 0.4) return seco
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
    // na faixa de aceleração segue na de passagem, e só volta para a pista depois do muro
    else if (s > pit.funde) lado = F + (base.n[i] - F) * suave((s - pit.funde) / (pit.sai - pit.funde))
    else if (s > pit.libera) lado = F
    else {
      // na faixa de passagem, e na de trabalho só perto da vaga (entra e sai em diagonal)
      const perto = s < vaga ? 1 - Math.min(1, Math.max(0, (vaga - s - 3.5) / B.muda)) : 1 - Math.min(1, Math.max(0, (s - vaga - 0.5) / B.sai))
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
export function pilotoDoBox(p: Pista, pit: Pit, base: Piloto, vaga: number, fase: () => FaseBox, calma = 1): Piloto {
  const B = BOX_RIVAL, L = p.comprimento, N = base.trajeto.n.length, passo = L / N
  const lim = PIT.limite / 3.6 - 1, F = faixaPassagem(pit)
  return {
    trajeto: tracadoDoBox(p, pit, base.trajeto, vaga),
    alvo: (w: Pilotado, i: number) => {
      const s = i * passo, corrida = base.alvo(w, i) * calma
      // saindo: arranca devagar da vaga (desviando do carro da frente) e acelera até o limitador.
      // Até chegar à faixa de passagem ele não segue o alvo da corrida: esse alvo vê o carro
      // parado na vaga da frente como alguém no caminho e o segurava ali atrás (dono, 09/12)
      if (fase() === "sai") {
        if (!entre(s, pit.limita, pit.libera)) return corrida
        const naPassagem = Math.abs(w.proj.lado - F) < 1.5
        return Math.min(lim, naPassagem ? corrida : lim, B.arranca0 + B.arranca * Math.max(0, s - vaga))
      }
      // indo: freia para chegar a 80 km/h na linha do limitador, e depois para na vaga
      if (entre(s, pit.limita, pit.sai)) {
        const ate = vaga - s
        // passou da vaga (só no fim da prova: fora dele, `passoDoBox` desiste): segue no limitador
        // e tenta de novo na próxima volta
        if (ate < -B.passou) return entre(s, pit.limita, pit.libera) ? lim : corrida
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
// parado de vez (fim de prova): sem o pé no freio, que com o carro parado engataria a ré
const GUARDADO: Comando = { volante: 0, gas: 0, freio: 0, mao: true }

/**
 * A parada do fim da prova: a volta de desaceleração no ritmo `calma` e a vaga. Montar longe da
 * janela do box (`naJanela`): cruzando a chegada a entrada fica logo ali, rápido demais.
 */
export function paradaFinal(p: Pista, pit: Pit, base: Piloto, vaga: number): ParadaRival {
  const b: ParadaRival = { vaga, fase: "vai", troca: 0, motivo: "fim", fica: true, piloto: null! }
  b.piloto = pilotoDoBox(p, pit, base, vaga, () => b.fase, BOX_RIVAL.calma)
  return b
}

/**
 * O comando do rival que vai ao box, ou null se ainda não chegou a hora (fora da janela) ou
 * se a parada acabou (`acabou` true: saiu da pit lane). Faz a troca: segura o carro parado o
 * tempo dela, e no fim põe pneu novo do mesmo composto e conserta o dano.
 */
export function passoDoBox(b: ParadaRival, w: Pilotado, p: Pista, pit: Pit, dt: number): { cmd: Comando | null; acabou: boolean } {
  const s = w.proj.s, c = w.carro
  if (b.fase === "vai") {
    // fim de prova: a volta toda no ritmo calmo (sem fica, fora da janela ele corre como sempre)
    if (!naJanela(p, pit, s)) return { cmd: b.fica ? comandar(w, b.piloto) : null, acabou: false }
    if (entre(s, pit.limita, pit.libera)) {
      // do lado da pista, na frente das garagens (não entrou, ou foi resgatado para a linha de
      // corrida): larga a parada. O traçado do box o jogaria contra a mureta, e o alvo dele, depois
      // da vaga, o parava na reta (dono, 23/12: "estava parado na hora que a gente corre a 250")
      if (w.proj.lado * pit.lado < pit.mureta) { b.desistiu = true; return { cmd: null, acabou: true } }
      // passou da vaga: sai sem trocar (no fim da prova, dá outra volta calma e tenta de novo)
      const alem = ((s - b.vaga) % p.comprimento + p.comprimento) % p.comprimento
      if (!b.fica && alem > BOX_RIVAL.passou && alem < p.comprimento / 2) { b.desistiu = true; b.fase = "sai" }
    }
    if (entre(s, pit.limita, pit.libera) && Math.abs(s - b.vaga) < BOX_RIVAL.chegou + 0.6 && velocidade(c) < PIT.parado) {
      b.fase = "troca"
      b.plano = planoDaParada(!!c.pneu, c.dano, "tudo")
      b.troca = b.plano.total
    }
  }
  if (b.fase === "troca") {
    c.vx = 0; c.vy = 0; c.r = 0
    if (b.fica) return { cmd: GUARDADO, acabou: false }
    b.troca -= dt
    if (b.troca <= 0) {
      if (c.pneu) c.pneu = pneuDoBox(b.composto ?? c.pneu.composto, c.pneu.volta)
      if (b.plano) concluirParada(b.plano, c.dano)
      b.fase = "sai"
    }
    return { cmd: PARADO, acabou: false }
  }
  // saindo: até deixar a pit lane (passou da saída, ou de volta antes da entrada numa volta nova)
  if (b.fase === "sai" && !entre(s, pit.limita, pit.sai)) return { cmd: null, acabou: true }
  return { cmd: comandar(w, b.piloto), acabou: false }
}
