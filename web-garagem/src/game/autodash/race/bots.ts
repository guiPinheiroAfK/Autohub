// AutoDash — bots do modo corrida.
//
// Existem por dois motivos: dá pra testar a corrida sozinho, e dá pra encher a
// sala quando faltam pilotos. Um bot NÃO roda a física completa do carro — ele
// segue um ritmo alvo com variação, o que é barato e já convence, porque o que
// o jogador vê do rival é posição, velocidade e faixa.

import { KMH2UPS, CAM_HEIGHT, CAM_DEPTH } from "../data"
import { aceleracaoBot, NITRO_BOT, FECHADA, type RitmoBot } from "./niveis"
import { LADEIRA } from "../sim/longitudinal"
import { corPorIndice, type Rival } from "./types"

const NOMES = ["KAMI", "L4BT", "TURBO", "DIESEL", "NITRO", "GHOST", "V8", "ZERO"]

/** z da linha de largada: onde o carro do jogador está quando a distância é zero. */
const LARGADA_Z = CAM_HEIGHT * CAM_DEPTH
/** Grid: os bots saem um pouco à frente, um em cada faixa, à vista no semáforo. */
export const GRID = { primeiro: 900, entre: 650, faixas: [-0.5, 0.5, -0.75, 0.75] }

/**
 * O que o bot enxerga da pista. Sem isso ele atravessa o trânsito e nunca é
 * segurado por nada — enquanto o jogador toma freada atrás de caminhão. Era
 * essa assimetria que fazia os bots sumirem na frente.
 */
export interface PistaInfo {
  /** Veículo mais próximo à frente na faixa `x`, dentro de `alcance`. */
  aFrente(z: number, x: number, alcance: number): { dz: number; v: number } | null
  /** A faixa está livre num raio de `alcance` em Z? */
  faixaLivre(z: number, x: number, alcance: number): boolean
  /** Ramal (atalho) que passa por `z`, se a pista tiver um ali (ADR 0014). */
  ramal?(z: number): RamalInfo | null
  /** Inclinação da pista em `z` (> 0 sobe): o bot sente a ladeira como o jogador. */
  rampa?(z: number): number
  /** O jogador: quanto está ATRÁS deste `z` (u, negativo se à frente) e em que faixa. */
  jogador?(z: number): { atras: number; x: number }
}

/** O que o bot precisa saber do ramal no ponto em que está. */
export interface RamalInfo {
  centro: number    // x do meio do ramal (com sinal)
  ganho: number     // multiplicador de avanço no miolo
  miolo: boolean    // já descolou da pista (é onde o ganho vale)
  voltar: boolean   // trecho final colado: hora de voltar para a pista
}

/** Perfil de pilotagem — dá personalidade e evita que todos andem colados. */
interface Perfil {
  ritmo: number       // km/h de cruzeiro almejado
  agressao: number    // 0..1 — quanto troca de faixa
  erro: number        // 0..1 — chance de perder tempo (simula batida/erro)
  arranque: number    // fator sobre a curva de aceleração (race/niveis.ts)
  nitro: number       // s entre rajadas (0 = não usa)
  fecha: number       // 0..1, vontade de fechar a porta
}

export class BotRacer {
  readonly rival: Rival
  private perfil: Perfil
  private trocaT = 0
  private alvoX: number
  private penalidadeT = 0
  private nitroT = 0        // s até a próxima rajada
  private rajadaT = 0       // s restantes da rajada
  private fechaT = 2        // s até poder fechar de novo
  private olhandoT = 0      // s olhando o retrovisor antes de fechar
  /** Decisão desta passagem pelo ramal: null = ainda não decidiu. */
  private pegaRamal: boolean | null = null

  constructor(id: string, nome: string, car: number, paint: number, nivel: RitmoBot, cor: string) {
    // o ritmo é o TETO dele em pista limpa (race/niveis.ts); o trânsito segura o
    // resto, igual segura você. Cada bot sai um pouco acima ou abaixo (±3%).
    this.perfil = {
      ritmo: nivel.ritmo * (1 + (Math.random() - 0.5) * 0.06),
      agressao: 0.3 + Math.random() * 0.5,
      erro: nivel.erro,
      arranque: nivel.arranque,
      nitro: nivel.nitro,
      fecha: nivel.fecha,
    }
    this.nitroT = nivel.nitro * (0.5 + Math.random())
    this.alvoX = [-0.75, -0.25, 0.25, 0.75][Math.floor(Math.random() * 4)]
    this.rival = {
      id, nome, car, paint, bot: true, cor,
      z: LARGADA_Z, lap: 0, d: 0, v: 0, x: this.alvoX,
      crashed: false, finished: false, staleFor: 0,
    }
  }

  static gerar(qtd: number, nivel: RitmoBot, evitarNomes: string[] = []): BotRacer[] {
    const pool = NOMES.filter(n => !evitarNomes.includes(n))
    const out: BotRacer[] = []
    for (let i = 0; i < qtd; i++) {
      const nome = pool.splice(Math.floor(Math.random() * pool.length), 1)[0] ?? `BOT_${i + 1}`
      const bot = new BotRacer(`bot_${i}_${Math.random().toString(36).slice(2, 7)}`, nome, i % 4, i % 6, nivel, corPorIndice(i))
      bot.noGrid(i)
      out.push(bot)
    }
    return out
  }

  /** Põe o bot no seu lugar do grid. */
  noGrid(i: number) {
    const r = this.rival
    r.d = GRID.primeiro + GRID.entre * i
    r.z = LARGADA_Z + r.d
    r.x = this.alvoX = GRID.faixas[i % GRID.faixas.length]
    r.v = 40 // sai embalado, como a sua largada
    this.trocaT = 2 + i * 0.4
  }

  /**
   * Fechar a porta: com você chegando por trás em outra faixa, o bot "olha" e,
   * meio segundo depois, vai para a sua. A finta funciona: ele decidiu pela faixa
   * que viu. Nunca entra em você se já está colado.
   */
  private fecharPorta(dt: number, pista?: PistaInfo) {
    if (this.perfil.fecha <= 0 || !pista?.jogador) return
    if (this.fechaT > 0) { this.fechaT -= dt; return }
    const j = pista.jogador(this.rival.z)
    const naJanela = j.atras > FECHADA.de && j.atras < FECHADA.ate
    if (this.olhandoT > 0) {
      this.olhandoT -= dt
      if (this.olhandoT > 0) return
      this.fechaT = FECHADA.descanso / this.perfil.fecha
      if (naJanela && pista.faixaLivre(this.rival.z, this.vistaX, 900)) { this.alvoX = this.vistaX; this.trocaT = 1.8 }
      return
    }
    if (naJanela && Math.abs(j.x - this.rival.x) > 0.3) {
      this.olhandoT = FECHADA.reage
      this.vistaX = Math.max(-0.75, Math.min(0.75, j.x))
    }
  }
  private vistaX = 0

  /** Avança o bot um frame. `trackLen` fecha a volta; `voltas` encerra a corrida. */
  update(dt: number, trackLen: number, voltas: number, pista?: PistaInfo) {
    const r = this.rival
    if (r.finished) { r.v = 0; return }

    // erro de pilotagem: para um pouco, como se tivesse batido
    if (this.penalidadeT > 0) {
      this.penalidadeT -= dt
      r.crashed = true
      r.v = Math.max(0, r.v - 260 * dt)
    } else {
      r.crashed = false
      if (Math.random() < this.perfil.erro * 0.0016) this.penalidadeT = 1.4 + Math.random() * 1.6
      // ritmo alvo — mas o TRÂNSITO manda: preso atrás de alguém, ele freia e
      // só passa se abrir faixa. É o que o jogador enfrenta.
      let alvo = this.perfil.ritmo + Math.sin(performance.now() / 2600 + r.d * 1e-5) * 9
      // rajada de nitro: no relógio dele, não no seu
      if (this.perfil.nitro > 0) {
        if (this.rajadaT > 0) this.rajadaT -= dt
        else if ((this.nitroT -= dt) <= 0) { this.rajadaT = NITRO_BOT.dura; this.nitroT = this.perfil.nitro * (0.7 + Math.random() * 0.6) }
        if (this.rajadaT > 0) alvo *= NITRO_BOT.teto
      }
      this.fecharPorta(dt, pista)
      const olha = Math.max(2600, this.perfil.ritmo * 16) // quem anda mais rápido olha mais longe
      const frente = pista?.aFrente(r.z, r.x, olha)
      if (frente && frente.v < alvo) {
        // quanto mais perto, mais colado no ritmo do da frente
        const aperto = 1 - Math.min(1, frente.dz / olha)
        alvo = Math.min(alvo, frente.v + (alvo - frente.v) * (1 - aperto))
        if (frente.dz < 700) alvo = Math.min(alvo, Math.max(0, frente.v - 12))
        // tenta ultrapassar: só muda se a faixa estiver realmente livre
        if (this.trocaT <= 0.4 && pista) {
          for (const lado of Math.random() < 0.5 ? [-0.5, 0.5] : [0.5, -0.5]) {
            const faixa = r.x + lado
            if (faixa < -0.9 || faixa > 0.9) continue
            if (pista.faixaLivre(r.z, faixa, 1600)) { this.alvoX = faixa; this.trocaT = this.perfil.erro < 0.1 ? 0.9 : 1.6; break }
          }
        }
      }
      const forca = this.perfil.arranque * (this.rajadaT > 0 ? NITRO_BOT.forca : 1)
      r.v += Math.max(-150 * dt, Math.min(aceleracaoBot(r.v) * forca * dt, alvo - r.v))
      const rampa = pista?.rampa?.(r.z) ?? 0
      r.v = Math.max(0, r.v - rampa * (rampa > 0 ? LADEIRA.sobe : LADEIRA.desce * 0.5) * dt)
    }

    // troca de faixa de vez em quando (só pra faixa livre)
    this.trocaT -= dt
    if (this.trocaT <= 0) {
      this.trocaT = 2.5 + Math.random() * 5 * (1 - this.perfil.agressao)
      const cand = [-0.75, -0.25, 0.25, 0.75][Math.floor(Math.random() * 4)]
      if (!pista || pista.faixaLivre(r.z, cand, 1400)) this.alvoX = cand
    }
    // ramal (atalho): decide UMA vez na entrada. Só entra quem já está do lado
    // dele e tem perfil agressivo; quem entra segue o centro do ramal e volta
    // para a pista no fim. No miolo o risco de erro é maior, como para o jogador.
    const rm = pista?.ramal?.(r.z) ?? null
    let ganho = 1
    if (!rm) this.pegaRamal = null
    else {
      const lado = Math.sign(rm.centro)
      if (this.pegaRamal === null) {
        this.pegaRamal = r.x * lado > 0 && Math.random() < 0.15 + this.perfil.agressao * 0.6
      }
      if (this.pegaRamal) {
        this.alvoX = rm.voltar ? 0.75 * lado : rm.centro
        this.trocaT = Math.max(this.trocaT, 0.5) // não troca de faixa por conta própria aqui
        if (rm.miolo && Math.abs(r.x - rm.centro) < 0.35) {
          ganho = rm.ganho
          if (this.penalidadeT <= 0 && Math.random() < this.perfil.erro * 0.004) this.penalidadeT = 1.2 + Math.random() * 1.2
        }
      }
    }
    const passo = (rm && this.pegaRamal ? 1.6 : 0.9) * dt
    r.x += Math.max(-passo, Math.min(passo, this.alvoX - r.x))

    // avança e fecha volta
    const avanco = r.v * KMH2UPS * dt * ganho
    r.d += avanco
    r.z = (LARGADA_Z + r.d) % trackLen
    r.lap = Math.floor(r.d / trackLen)
    if (r.lap >= voltas && !r.finished) { r.finished = true; r.finishT = performance.now(); r.v = 0 }
  }
}
