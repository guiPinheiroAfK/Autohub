// AutoDash V4 — a trilha da abertura de Shibuya. Dono, 26/12: "sabe o que ta faltando? um rockzao",
// e depois: "quero uma track mais pesada, pique metal agressivo [...] nu metal junto com dream
// theater [...] Mais triste, não esse riff feliz aí não, 0 0 0 6, bem essa quebrada saca", e por
// fim: "Falta música mais bruta". Então: ganho alto em dois estágios, chug curto cortado seco,
// grave cheio, bumbo e caixa com ataque duro, china nas pancadas, rajadas de bumbo duplo.
// Metal nosso, sem citar música nenhuma: Mi menor puxado pro frígio (o Fá, segunda menor, em cima
// do Mi) e o trítono (Si bemol, a casa 6 da corda solta), ~152 BPM, afinação padrão (Mi2 solto).
// O riff é o "0 0 0 6" do dono: três chugs abafados na corda solta e a pancada na casa 6, quebrado
// em grupos de 3 + 3 + 2 semicolcheias, a pancada caindo fora do tempo, e um compasso de 7/8 no
// fim de cada volta (o tempero prog). O bumbo dobra cada chug, o baixo vai junto uma oitava abaixo.
// Nada de arquivo de áudio (custo zero): tudo sai de osciladores e de ruído branco do Web Audio.
//
// A forma segue o ROTEIRO (se o filme mudar, a música vai junto):
//   0 → 1º corte      intro escura: arpejo limpo e triste, um drone grave abrindo, ruído ao contrário subindo
//   1º corte          a banda cai de uma vez: o riff "0 0 0 6"
//   travelling        o peso arrastado (meio tempo): Mi – Dó – Lá – Si bemol, acordes soando e chugs
//   escape            parada seca, o "0 0 0 6" sozinho no silêncio, bumbo duplo e rufo, a volta no estouro do escape
//   volta → tv        o riff de novo; na tv, o peso arrastado com rajadas de bumbo duplo até a grua
//   grua              o solo triste (Dó – Lá – Si, menor harmônica), bends lentos
//   título            a pancada no Mi segurado, o riff mais uma vez por baixo do solo, Si bemol – Fá – Mi soando
// Cada trecho encaixa um número par de tempos no seu pedaço do filme (o BPM varia um nada de um
// trecho pro outro): assim os acentos caem nos cortes.
//
// Leve pro celular: as distorções, os gabinetes, a sala da caixa e o eco são um só por instrumento
// (montados uma vez); cada nota só cria os osciladores e o envelope dela, e só ~0,3 s antes de tocar
// (agendador com antecedência, guiado pelo tempo do filme).
import { DURACAO, ROTEIRO, TITULO_EM } from "./abertura"
import type { TipoTomada } from "./abertura"

export const MUSICA = {
  bpm: 152,
  tom: "Mi menor frígio, afinação padrão (Mi2 solto); o 6 do riff é o Si bemol, o trítono",
  /** s depois do começo do escape em que a banda volta (o estouro do escape, ~24 s do filme). */
  volta: 2.3,
  /** s que o acorde final soa depois que o filme acaba. */
  cauda: 1.5,
  /** Volume da música (× o volume pedido): uns -6 dB abaixo dos motores, que seguem sendo ouvidos. */
  mestre: 0.32,
  /** s agendados à frente a cada quadro, e o descompasso com o filme que faz a música pular. */
  adiante: 0.3, folga: 0.35,
  nivel: { guitarra: 0.16, baixo: 0.42, bateria: 0.85, solo: 0.15, limpa: 0.22, drone: 0.2, sala: 0.22 },
  /** A distorção da guitarra em dois estágios (o ganho que entra em cada um), a do solo, a do baixo e a sujeira da bateria. */
  drive: { guitarra: [11, 5] as const, solo: 12, baixo: 4, bateria: 1.8 },
  /** s que o "noise gate" leva pra fechar o chug: curto, pra pausa ficar muda e o chug morder. */
  portao: 0.012,
  /** s de eco do solo e do arpejo, e quanto volta. */
  eco: { tempo: 0.33, volta: 0.32, mistura: 0.3 },
}

export type Instrumento = "bumbo" | "caixa" | "chimbal" | "prato" | "china" | "guitarra" | "baixo" | "solo" | "limpa" | "drone" | "reverso"
/** Um evento da música: em `t` s do filme, `dur` s, força `vel` (0..1). Na guitarra `midi` é a fundamental do power chord. */
export interface Nota {
  t: number; inst: Instrumento; midi: number; dur: number; vel: number
  /** Guitarra abafada (palm mute): só fundamental e quinta, curta, cortada seco pelo "gate". */
  abafada?: boolean
  /** A nota morre aos poucos até o fim (o acorde final soando). */
  queda?: boolean
  /** No solo: a nota chega num bend lento de tantos semitons abaixo. */
  bend?: number
}

// as fundamentais (midi) na sexta corda, afinação padrão: a solta (Mi2) e as casas 1, 3, 5, 6 e 7
const Mi = 40, Fa = 41, Sol = 43, La = 45, Sib = 46, Si = 47, Do = 48
// o bumbo, a caixa, o chimbal, o prato e a china pelos números do General MIDI (só pra ler os eventos)
const BUMBO = 36, CAIXA = 38, CHIMBAL = 42, PRATO = 49, CHINA = 52

/** Os instantes (s do filme) em que cada trecho começa, tirados do ROTEIRO. */
export function marcosDaMusica() {
  const inicio: number[] = []
  let s = 0
  for (const tm of ROTEIRO) { inicio.push(s); s += tm.dura }
  const de = (tipo: TipoTomada, senao: number) => { const k = ROTEIRO.findIndex((t) => t.tipo === tipo); return k < 0 ? senao : inicio[k] }
  const kGrua = ROTEIRO.findIndex((t) => t.tipo === "grua")
  const corte = ROTEIRO[0]?.dura ?? 5.5
  const grua = Math.max(corte, de("grua", DURACAO - 8.5))
  const titulo = grua + TITULO_EM * (kGrua < 0 ? DURACAO - grua : ROTEIRO[kGrua].dura)
  const escape = Math.min(grua, Math.max(corte, de("escape", corte + (grua - corte) * 0.55)))
  const travelling = Math.min(escape, Math.max(corte, de("travelling", corte + (escape - corte) / 2)))
  const volta = Math.min(grua, escape + Math.min(MUSICA.volta, (ROTEIRO.find((t) => t.tipo === "escape")?.dura ?? 4) * 0.8))
  const tv = Math.min(grua, Math.max(volta, de("tv", volta + (grua - volta) / 2)))
  return { corte, travelling, escape, volta, tv, grua, titulo, fim: DURACAO }
}

/** A grade de tempos de um trecho: `n` tempos (par, ou o pedido) que enchem [a, b] exatos. */
function grade(a: number, b: number, n?: number) {
  const bt0 = 60 / MUSICA.bpm
  const nn = n ?? Math.max(2, Math.round((b - a) / bt0 / 2) * 2)
  return { n: nn, bt: (b - a) / nn }
}

/** Um golpe do riff: em que semicolcheia, que fundamental, quantas semicolcheias, abafado ou aberto. */
type Golpe = [passo: number, raiz: number, semis: number, abafada: boolean]
/** Um compasso do riff: os golpes, quantas semicolcheias ele tem e onde cai a caixa. */
interface Compasso { golpes: Golpe[]; semis: number; caixa: number[] }
// o "0 0 0 6": três chugs na solta e o Si bemol (casa 6) na quarta semicolcheia, pausa de duas,
// de novo, e o fim do compasso pendurado no Fá (casa 1, a segunda menor)
//   e|----------------|----------------|----------------|--------------|
//   B|----------------|----------------|----------------|--------------|
//   G|----------------|----------------|----------------|--------------|
//   D|---8-----8------|---8-----8------|---8-----8------|---8-----8----|
//   A|---8-----8--3---|---8-----8--5-3-|---8-----8--3---|---8-----83---|
//   E|0006--0006--1-0-|0006--0006--3-1-|0006--0006--1-0-|0006--00061-00|
//      4/4              4/4              4/4              7/8
const BASE: Golpe[] = [[0, Mi, 1, true], [1, Mi, 1, true], [2, Mi, 1, true], [3, Sib, 2, false], [6, Mi, 1, true], [7, Mi, 1, true], [8, Mi, 1, true]]
const RIFF_A: Compasso = { golpes: [...BASE, [9, Sib, 2, false], [12, Fa, 1, false], [14, Mi, 1, true]], semis: 16, caixa: [4, 12] }
const RIFF_B: Compasso = { golpes: [...BASE, [9, Sib, 2, false], [12, Sol, 2, false], [14, Fa, 2, false]], semis: 16, caixa: [4, 12] }
const RIFF_7: Compasso = { golpes: [...BASE, [9, Sib, 1, false], [10, Fa, 2, false], [12, Mi, 1, true], [13, Mi, 1, true]], semis: 14, caixa: [4, 10] }
const RIFF = [RIFF_A, RIFF_B, RIFF_A, RIFF_7]

/** A partitura inteira, pura (sem Web Audio): os eventos em ordem de tempo. */
export function partitura(): readonly Nota[] {
  const m = marcosDaMusica()
  const ns: Nota[] = []
  const por = (t: number, inst: Instrumento, midi: number, dur: number, vel: number, extra?: Partial<Nota>) => {
    ns.push({ t, inst, midi, dur, vel: Math.max(0, Math.min(1, vel)), ...extra })
  }
  const gtr = (t: number, raiz: number, dur: number, vel: number, abafada = false, extra?: Partial<Nota>) => por(t, "guitarra", raiz, dur, vel, abafada ? { abafada, ...extra } : extra)
  const baixo = (t: number, raiz: number, dur: number, vel: number, extra?: Partial<Nota>) => por(t, "baixo", raiz - 12, dur, vel, extra)
  const bumbo = (t: number, vel = 0.9) => por(t, "bumbo", BUMBO, 0.3, vel)
  const caixa = (t: number, vel = 0.9) => por(t, "caixa", CAIXA, 0.25, vel)
  const chimbal = (t: number, vel = 0.4) => por(t, "chimbal", CHIMBAL, 0.05, vel)
  const prato = (t: number, vel = 0.8, dur = 1.8) => por(t, "prato", PRATO, dur, vel)
  const china = (t: number, vel = 0.8) => por(t, "china", CHINA, 1, vel)
  /** Guitarra, baixo e bumbo juntos (o bumbo dobra a guitarra). */
  const golpe = (t: number, raiz: number, dur: number, vel: number, abafada: boolean, extra?: Partial<Nota>) => {
    gtr(t, raiz, dur, vel, abafada, extra); baixo(t, raiz, dur, vel, extra); bumbo(t, abafada ? 0.85 : 1)
  }
  /** Rufo na caixa de `a` até `b` em passos de `st`, crescendo de `v0` a `v1`. */
  const rufo = (a: number, b: number, st: number, v0: number, v1: number) => {
    const k = Math.max(1, Math.round((b - a) / st))
    for (let i = 0; i < k; i++) caixa(a + ((b - a) * i) / k, v0 + ((v1 - v0) * i) / Math.max(1, k - 1))
  }
  /** Bumbo duplo em semicolcheias de `a` até `b`. */
  const duplo = (a: number, b: number, st: number) => { for (let t = a; t < b - 1e-6; t += st) bumbo(t, 0.8) }

  // ── intro (helicóptero sobre o Cruzamento): escura. Arpejo limpo (Mi menor com nona, Dó com sétima
  // maior, Fá sobre Mi: o frígio), o drone grave abrindo e um ruído ao contrário subindo até o corte
  {
    const a = 0, g = grade(a, m.corte), st = g.bt / 2, passos = g.n * 2
    const ARPEJO = [
      52, 59, 66, 67, 59, 64, 66, 59,
      48, 55, 64, 71, 55, 64, 67, 64,
      52, 53, 60, 65, 64, 60, 57, 53,
    ]
    for (let s = 0; s < passos - 4; s++) por(a + s * st, "limpa", ARPEJO[s % ARPEJO.length], st * 2.5, 0.55 + 0.25 * (s / passos) + (s % 8 === 0 ? 0.15 : 0))
    por(a, "drone", Mi - 12, m.corte - a, 0.8)
    const sobe = a + (passos - 6) * st
    por(sobe, "reverso", 0, m.corte - sobe, 1)
  }

  /** O riff de [a, b): o "0 0 0 6" com o bumbo e o baixo juntos, caixa forte no 2 e no 4. */
  const riff = (a: number, b: number) => {
    const g = grade(a, b), st = g.bt / 4, total = g.n * 4
    let s0 = 0
    for (let k = 0; s0 < total; k++) {
      const cp = RIFF[k % RIFF.length]
      for (const [p, raiz, semis, ab] of cp.golpes) {
        const s = s0 + p
        if (s >= total) break
        const t = a + s * st, dur = Math.min(semis, total - s) * st
        golpe(t, raiz, ab ? dur * 0.75 : dur, ab ? 0.9 : 1, ab)
        if (!ab && raiz === Sib && p === 3) china(t, k % 2 ? 0.7 : 0.9) // a china no 6 que cai fora do tempo
      }
      // o compasso de 7/8 vem com rajada de bumbo duplo por baixo (a cada volta e meia, pra não cansar)
      if (cp === RIFF_7 && k % 8 === 3) duplo(a + s0 * st, a + Math.min(total, s0 + cp.semis) * st, st)
      for (const c of cp.caixa) if (s0 + c < total) caixa(a + (s0 + c) * st, 1)
      for (let c = 0; c < cp.semis; c += 2) if (s0 + c < total) chimbal(a + (s0 + c) * st, c % 4 ? 0.3 : 0.45)
      s0 += cp.semis
    }
    prato(a, 1, 2.2)
  }

  /** O peso arrastado de [a, b): meio tempo, acordes soando (Mi – Dó – Lá – Si bemol) e chugs no Mi;
   *  com `rajada`, bumbo duplo nos dois últimos compassos (a subida pra grua). */
  const pesado = (a: number, b: number, rajada = false) => {
    const g = grade(a, b), st = g.bt / 4, total = g.n * 4, acordes = [Mi, Do, La, Sib]
    const compassos = Math.ceil(total / 16)
    for (let k = 0; k < compassos; k++) {
      const s0 = k * 16, raiz = acordes[k % 4], ultimo = rajada && k === compassos - 1, penultimo = rajada && k === compassos - 2
      const t0 = a + s0 * st, fimC = Math.min(total, s0 + 16)
      if (ultimo) {
        // o último compasso: chug em todas as semicolcheias, bumbo duplo junto, a caixa crescendo
        for (let s = s0; s < fimC; s++) golpe(a + s * st, Mi, st * 0.85, 0.75 + 0.25 * ((s - s0) / 16), true)
        rufo(a + (s0 + 8) * st, b, st, 0.55, 1)
        for (let s = s0; s < s0 + 8 && s < fimC; s += 2) caixa(a + s * st, 0.7)
        continue
      }
      const golpes: Golpe[] = [[0, raiz, 4, false], [6, raiz, 4, false], [10, Mi, 1, true], [11, Mi, 1, true], [12, raiz, 2, false], [14, Mi, 1, true], [15, Mi, 1, true]]
      for (const [p, r, semis, ab] of golpes) {
        const s = s0 + p
        if (s >= total) break
        golpe(a + s * st, r, (ab ? 0.85 : 1) * Math.min(semis, total - s) * st, ab ? 0.85 : 1, ab)
      }
      if (s0 + 8 < total) caixa(a + (s0 + 8) * st, 1) // meio tempo: a caixa no 3, com a sala soando
      china(t0, k % 2 ? 0.65 : 0.85)
      for (let c = 0; c < 16 && s0 + c < total; c += 4) chimbal(a + (s0 + c) * st, 0.3)
      if (penultimo) duplo(a + (s0 + 8) * st, a + fimC * st, st)
    }
    prato(a, 0.9, 2)
  }

  // ── o riff no rasante e no parachoque; o peso no travelling e na roda
  riff(m.corte, m.travelling)
  pesado(m.travelling, m.escape)

  // ── a parada do escape: pancada seca no Mi, silêncio, o "0 0 0 6" sozinho, bumbo duplo, rufo e
  // o ruído ao contrário, e a banda volta no estouro do escape
  {
    const a = m.escape, b = m.volta, g = grade(a, b), st = g.bt / 4, total = g.n * 4
    const segura = Math.min(0.9, (b - a) * 0.4)
    gtr(a, Mi, segura, 1, false, { queda: true }); baixo(a, Mi, segura, 1, { queda: true })
    bumbo(a, 1); caixa(a, 1); prato(a, 1, 2.2); china(a, 0.9)
    const z = Math.max(4, total - 14)
    for (let i = 0; i < 3; i++) golpe(a + (z + i) * st, Mi, st * 0.85, 0.85, true)
    golpe(a + (z + 3) * st, Sib, st * 2, 1, false)
    const d = Math.max(z + 6, total - 8)
    duplo(a + d * st, b, st)
    rufo(a + d * st, b, st, 0.4, 1)
    por(a + (z + 4) * st, "reverso", 0, b - (a + (z + 4) * st), 0.9)
  }

  // ── a volta: o riff na perseguição; o peso na tv, com o bumbo duplo subindo pra grua
  riff(m.volta, m.tv)
  pesado(m.tv, m.grua, true)

  // ── a grua: o solo triste por cima de Dó – Lá – Si (6 tempos, o Si puxando o Mi do título);
  // menor harmônica (o Ré sustenido) e o Fá, bends lentos
  {
    const a = m.grua, g = grade(a, m.titulo, 6), bt = g.bt, st = bt / 4, acordes = [Do, La, Si]
    for (let k = 0; k < 3; k++) {
      const t = a + 2 * k * bt
      golpe(t, acordes[k], 2 * bt, 1, false)
      golpe(t + 1.5 * bt, acordes[k], st * 0.85, 0.8, true)
      caixa(t + bt, 1)
      prato(t, k ? 0.8 : 1, 2)
    }
    duplo(a + 5 * bt, m.titulo, st)
    rufo(a + 5 * bt, m.titulo, st, 0.6, 1)
    const SOLO_GRUA: [batida: number, midi: number, tempos: number, bend?: number][] = [
      [0, 76, 1.5, 2], [1.5, 77, 0.5], [2, 76, 1], [3, 74, 0.5], [3.5, 72, 0.5], [4, 71, 1, 1], [5, 75, 1],
    ]
    for (const [b0, midi, tempos, bend] of SOLO_GRUA) por(a + b0 * bt, "solo", midi, tempos * bt, 0.9, bend ? { bend } : undefined)
  }

  // ── o título: a pancada no Mi segurado, o riff mais uma vez por baixo do solo, e a cadência
  // escura (Si bemol – Fá – Mi) com o Mi final soando depois do filme
  {
    const a = m.titulo, g = grade(a, m.fim, 16), bt = g.bt, st = bt / 4
    gtr(a, Mi, 4 * bt, 1); baixo(a, Mi, 4 * bt, 1)
    bumbo(a, 1); caixa(a, 1); prato(a, 1, 2.8); china(a, 1)
    por(a, "solo", 76, 4 * bt, 1)
    caixa(a + 2 * bt, 0.85)
    for (const [k, cp] of [RIFF_A, RIFF_B].entries()) {
      const s0 = 16 + k * 16
      for (const [p, raiz, semis, ab] of cp.golpes) golpe(a + (s0 + p) * st, raiz, (ab ? 0.85 : 1) * semis * st, ab ? 0.85 : 1, ab)
      for (const c of cp.caixa) caixa(a + (s0 + c) * st, 1)
      china(a + (s0 + 3) * st, 0.8)
    }
    const SOLO_FIM: [number, number, number, number?][] = [[4, 79, 1.5, 2], [5.5, 77, 0.5], [6, 76, 1], [7, 72, 1], [8, 71, 1.5, 1], [9.5, 72, 0.5], [10, 71, 2]]
    for (const [b0, midi, tempos, bend] of SOLO_FIM) por(a + b0 * bt, "solo", midi, tempos * bt, 0.9, bend ? { bend } : undefined)
    // o trítono e a segunda menor, secos, todo mundo junto, e a caixa puxando
    golpe(a + 12 * bt, Sib, bt, 1, false); caixa(a + 12 * bt, 0.9); china(a + 12 * bt, 0.8)
    golpe(a + 13 * bt, Fa, bt, 1, false); caixa(a + 13 * bt, 0.9)
    caixa(a + 13.5 * bt, 0.8); caixa(a + 13.75 * bt, 1)
    // o Mi final: soa até MUSICA.cauda s depois do filme e morre
    const tf = a + 14 * bt, durF = m.fim + MUSICA.cauda - tf
    gtr(tf, Mi, durF, 1, false, { queda: true }); baixo(tf, Mi, durF, 1, { queda: true })
    por(tf, "solo", 64, durF, 0.85, { queda: true, bend: 1 })
    bumbo(tf, 1); caixa(tf, 1); prato(tf, 1, durF); china(tf, 0.9)
  }

  return ns.filter((n) => n.vel > 0).sort((x, y) => x.t - y.t)
}

// ─────────────────────────── o sintetizador ───────────────────────────

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12)

/** A curva da distorção: tanh, mais dura com `k`. */
function curva(k: number, n = 2048) {
  const c = new Float32Array(n), d = Math.tanh(k)
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(k * x) / d }
  return c
}

interface Cadeias {
  mestre: GainNode
  guitarra: [GainNode, GainNode] // esquerda e direita (a guitarra gravada duas vezes, abertas de vez)
  baixo: GainNode; solo: GainNode; limpa: GainNode; drone: GainNode
  bateria: GainNode; caixa: GainNode; chimbal: GainNode; prato: GainNode; china: GainNode
}

/**
 * A música da abertura tocada no Web Audio, guiada pelo tempo do filme. `tocar` no gesto do
 * jogador, `em(t)` a cada quadro, `calar` quando ele pula, `fechar` ao desmontar.
 */
export class MusicaDaAbertura {
  private ctx: AudioContext
  private proprio: boolean
  private notas = partitura()
  private prox = 0
  /** O tempo do contexto em que o filme estaria em 0. */
  private origem = 0
  private tocando = false
  private c: Cadeias | null = null
  private ruido: AudioBuffer | null = null
  /** Para os testes: cada evento agendado (índice na partitura, a nota e quando, no tempo do contexto). */
  aoAgendar?: (i: number, n: Nota, quando: number) => void

  constructor(ctx?: AudioContext) {
    this.proprio = !ctx
    this.ctx = ctx ?? new AudioContext()
  }

  tocar(volume: number) {
    if (this.tocando) return
    const ctx = this.ctx
    void ctx.resume?.()?.catch?.(() => {})
    if (!this.c) this.c = this.montar()
    const agora = ctx.currentTime
    this.c.mestre.gain.cancelScheduledValues(agora)
    this.c.mestre.gain.setValueAtTime(Math.max(0, Math.min(1, volume)) * MUSICA.mestre, agora)
    this.origem = agora + 0.05
    this.prox = 0
    this.tocando = true
    this.agendar(MUSICA.adiante - 0.05)
  }

  /** O filme está em `tFilme` s: agenda o que vem pela frente e, se o filme se desgarrou, pula junto. */
  em(tFilme: number) {
    if (!this.tocando) return
    const agora = this.ctx.currentTime
    if (Math.abs(agora - this.origem - tFilme) > MUSICA.folga) {
      // o filme anda devagar no aparelho lento (ou deu um salto): a música vai pra onde ele está;
      // o que já foi agendado fica como está (nada toca duas vezes) e o resto segue do ponto novo
      this.origem = agora - tFilme
      this.prox = Math.max(this.prox, this.indice(tFilme))
    }
    this.agendar(agora - this.origem + MUSICA.adiante)
  }

  /** Abaixa em `seg` s e para de agendar (o jogador pulou). */
  calar(seg = 0.6) {
    this.tocando = false
    const g = this.c?.mestre.gain
    if (!g) return
    const agora = this.ctx.currentTime
    g.cancelScheduledValues(agora)
    g.setValueAtTime(g.value, agora)
    g.linearRampToValueAtTime(0, agora + Math.max(0.01, seg))
  }

  fechar() {
    this.tocando = false
    try { this.c?.mestre.disconnect() } catch { /* já solto */ }
    this.c = null
    if (this.proprio) void this.ctx.close?.()?.catch?.(() => {})
  }

  /** O primeiro evento em `t` ou depois. */
  private indice(t: number) {
    let lo = 0, hi = this.notas.length
    while (lo < hi) { const m = (lo + hi) >> 1; if (this.notas[m].t < t) lo = m + 1; else hi = m }
    return lo
  }

  /** Agenda tudo até `ate` s do filme. Nota que já passou (mais de 60 ms) não toca atrasada. */
  private agendar(ate: number) {
    const agora = this.ctx.currentTime
    while (this.prox < this.notas.length && this.notas[this.prox].t <= ate) {
      const i = this.prox++, n = this.notas[i], quando = this.origem + n.t
      if (quando < agora - 0.06) continue
      const q = Math.max(quando, agora)
      this.soar(n, q)
      this.aoAgendar?.(i, n, q)
    }
  }

  // ── as cadeias fixas (uma vez só)
  private montar(): Cadeias {
    const ctx = this.ctx, N = MUSICA.nivel
    const mestre = ctx.createGain()
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -18; comp.knee.value = 6; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.15
    mestre.connect(comp).connect(ctx.destination)

    const filtro = (tipo: BiquadFilterType, f: number, q = 0.7, ganho = 0) => {
      const b = ctx.createBiquadFilter(); b.type = tipo; b.frequency.value = f; b.Q.value = q
      if (ganho) b.gain.value = ganho
      return b
    }
    const panear = (x: number): AudioNode => {
      if (!ctx.createStereoPanner) return ctx.createGain() // Safari velho: no meio
      const p = ctx.createStereoPanner(); p.pan.value = x; return p
    }
    const distorcao = (k: number) => { const w = ctx.createWaveShaper(); w.curve = curva(k); w.oversample = "2x"; return w }
    const ganho = (v: number) => { const g = ctx.createGain(); g.gain.value = v; return g }

    // guitarra: corta o grave antes de distorcer (o chug fica justo, não embola), dois estágios de
    // drive com um aperto em ~400 Hz no meio, o médio cavado depois (o "scoop"), presença em cima,
    // e cada gravação aberta de vez pra um lado
    const [d1, d2] = MUSICA.drive.guitarra
    const lado = (pan: number) => {
      const ent = ganho(1)
      ent.connect(filtro("highpass", 85)).connect(ganho(d1)).connect(distorcao(4)).connect(filtro("peaking", 400, 0.8, -3))
        .connect(ganho(d2)).connect(distorcao(6)).connect(filtro("lowshelf", 110, 0.7, 5)).connect(filtro("peaking", 720, 0.9, -7)).connect(filtro("peaking", 2800, 1, 3))
        .connect(filtro("lowpass", 5500, 0.8)).connect(filtro("highpass", 75)).connect(ganho(N.guitarra)).connect(panear(pan)).connect(mestre)
      return ent
    }
    const guitarra: [GainNode, GainNode] = [lado(-0.9), lado(0.9)]

    // baixo: sujo (distorce, depois tira o chiado), com o grave reforçado
    const baixo = ganho(MUSICA.drive.baixo)
    baixo.connect(distorcao(3)).connect(filtro("lowpass", 1000, 0.9)).connect(filtro("peaking", 110, 1, 3)).connect(ganho(N.baixo)).connect(mestre)

    // o eco (do solo e do arpejo)
    const eco = ctx.createDelay(1); eco.delayTime.value = MUSICA.eco.tempo
    const volta = ganho(MUSICA.eco.volta)
    eco.connect(volta).connect(eco)
    eco.connect(ganho(MUSICA.eco.mistura)).connect(mestre)

    // solo: distorção redonda, sem chiado (triste, não estridente)
    const solo = ganho(MUSICA.drive.solo)
    const seco = ganho(N.solo)
    solo.connect(distorcao(6)).connect(filtro("highpass", 220)).connect(filtro("lowpass", 3000, 0.9)).connect(seco).connect(mestre)
    seco.connect(eco)

    // a guitarra limpa do arpejo e o drone da intro
    const limpa = ganho(1)
    const limpaSai = ganho(N.limpa)
    limpa.connect(filtro("lowpass", 2200, 0.7)).connect(limpaSai).connect(mestre)
    limpaSai.connect(eco)
    const drone = ganho(N.drone)
    drone.connect(mestre)

    // o ruído branco, gerado uma vez (2 s): caixa, chimbal, pratos, o estalo do bumbo e o ruído ao contrário
    const sr = ctx.sampleRate, len = Math.floor(sr * 2)
    this.ruido = ctx.createBuffer(1, len, sr)
    const d = this.ruido.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1

    // a bateria passa por uma saturação leve (menos polida, o ataque estoura um pouco)
    const bateria = ganho(MUSICA.drive.bateria)
    bateria.connect(distorcao(1.6)).connect(ganho(N.bateria / MUSICA.drive.bateria)).connect(mestre)
    // a caixa com uma sala curta (convolução de ruído caindo, 0,5 s): a "plate" da caixa
    const caixa = ganho(1)
    const caixaF = filtro("bandpass", 1900, 0.7)
    caixa.connect(caixaF).connect(bateria)
    if (ctx.createConvolver) {
      const sala = ctx.createConvolver(), ir = ctx.createBuffer(2, Math.floor(sr * 0.5), sr)
      for (let ch = 0; ch < 2; ch++) {
        const x = ir.getChannelData(ch)
        for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / x.length, 3)
      }
      sala.buffer = ir
      caixaF.connect(sala).connect(ganho(N.sala)).connect(mestre)
    }
    const chimbal = ganho(1); chimbal.connect(filtro("highpass", 7000, 0.7)).connect(bateria)
    const prato = ganho(1); prato.connect(filtro("highpass", 4500, 0.5)).connect(bateria)
    // a china: mais suja, um meio-agudo anasalado
    const china = ganho(1); china.connect(filtro("highpass", 1500, 0.7)).connect(filtro("peaking", 3300, 2.5, 9)).connect(bateria)
    return { mestre, guitarra, baixo, solo, limpa, drone, bateria, caixa, chimbal, prato, china }
  }

  /**
   * Um envelope com "gate": sobe em 2 ms, cai um pouco e fecha seco no fim (a pausa fica muda e o
   * chug morde); com `queda`, morre aos poucos até o fim (o acorde final soando).
   */
  private portao(g: GainNode, q: number, dur: number, pico: number, queda = false, resto = 0.6) {
    const p = g.gain, fecha = MUSICA.portao
    p.setValueAtTime(0, q)
    p.linearRampToValueAtTime(pico, q + 0.002)
    if (queda) { p.setValueAtTime(pico, q + 0.1); p.exponentialRampToValueAtTime(0.0005, q + Math.max(dur, 0.2)); return }
    p.linearRampToValueAtTime(pico * resto, q + Math.max(0.004, dur - fecha))
    p.linearRampToValueAtTime(0, q + Math.max(0.006, dur))
  }

  private fonteDeRuido(q: number, dur: number) {
    const r = this.ctx.createBufferSource()
    r.buffer = this.ruido
    r.start(q, Math.random() * 0.5)
    r.stop(q + dur)
    return r
  }

  private soar(n: Nota, q: number) {
    const c = this.c
    if (!c) return
    const ctx = this.ctx, v = n.vel
    switch (n.inst) {
      case "guitarra": {
        const intervalos = n.abafada ? [0, 7] : [0, 7, 12]
        for (let lado = 0; lado < 2; lado++) {
          // a segunda guitarra entra uns ms depois e um pouco desafinada: duas gravações, não uma copiada
          const ql = q + lado * 0.006, g = ctx.createGain()
          this.portao(g, ql, n.dur, (n.abafada ? 0.3 : 0.26) * v, n.queda, n.abafada ? 0.45 : 0.8)
          g.connect(c.guitarra[lado])
          let ultimo: OscillatorNode | null = null
          for (const iv of intervalos) {
            const o = ctx.createOscillator()
            o.type = "sawtooth"; o.frequency.value = hz(n.midi + iv); o.detune.value = lado ? 7 + iv * 0.3 : -6
            o.connect(g); o.start(ql); o.stop(ql + n.dur + 0.01)
            ultimo = o
          }
          if (ultimo) ultimo.onended = () => g.disconnect()
        }
        return
      }
      case "baixo": {
        const g = ctx.createGain()
        this.portao(g, q, n.dur, 0.5 * v, n.queda, 0.75)
        g.connect(c.baixo)
        const s = ctx.createOscillator(); s.type = "sawtooth"; s.frequency.value = hz(n.midi)
        const sub = ctx.createOscillator(); sub.type = "sine"; sub.frequency.value = hz(n.midi)
        s.connect(g); sub.connect(g); s.start(q); sub.start(q); s.stop(q + n.dur + 0.01); sub.stop(q + n.dur + 0.01)
        sub.onended = () => g.disconnect()
        return
      }
      case "solo": {
        const g = ctx.createGain(), p = g.gain, pico = 0.35 * v
        p.setValueAtTime(0, q); p.linearRampToValueAtTime(pico, q + 0.01)
        if (n.queda) { p.setValueAtTime(pico, q + 0.3); p.exponentialRampToValueAtTime(0.0005, q + Math.max(n.dur, 0.4)) }
        else { p.setTargetAtTime(pico * 0.85, q + 0.01, 0.3); p.setTargetAtTime(0, q + n.dur, 0.06) }
        g.connect(c.solo)
        const fim = q + n.dur + (n.queda ? 0.02 : 0.3)
        const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = hz(n.midi)
        // o bend lento chegando na nota (ou só a palheta entrando um pouco abaixo)
        const b = n.bend ?? 0, chega = b ? 0.18 + 0.08 * b : 0.05
        o.detune.setValueAtTime(b ? -100 * b : -40, q); o.detune.setValueAtTime(b ? -100 * b : -40, q + 0.03)
        o.detune.linearRampToValueAtTime(0, q + 0.03 + chega)
        o.connect(g); o.start(q); o.stop(fim)
        if (n.dur > 0.3) {
          // vibrato largo e lento na nota longa, chegando depois do bend
          const lfo = ctx.createOscillator(), fundo = ctx.createGain(), entra = q + Math.min(0.03 + chega + 0.1, n.dur * 0.5)
          lfo.type = "sine"; lfo.frequency.value = 4.8
          fundo.gain.setValueAtTime(0, q); fundo.gain.setValueAtTime(0, entra); fundo.gain.linearRampToValueAtTime(32, entra + 0.35)
          lfo.connect(fundo).connect(o.detune); lfo.start(q); lfo.stop(fim)
          lfo.onended = () => fundo.disconnect()
        }
        o.onended = () => g.disconnect()
        return
      }
      case "limpa": {
        // a guitarra limpa: triângulo e serra baixinha, a palhetada caindo
        const g = ctx.createGain()
        g.gain.setValueAtTime(0, q); g.gain.linearRampToValueAtTime(0.3 * v, q + 0.004); g.gain.exponentialRampToValueAtTime(0.001, q + n.dur)
        g.connect(c.limpa)
        const o = ctx.createOscillator(); o.type = "triangle"; o.frequency.value = hz(n.midi)
        const o2 = ctx.createOscillator(); o2.type = "sawtooth"; o2.frequency.value = hz(n.midi); o2.detune.value = 6
        const g2 = ctx.createGain(); g2.gain.value = 0.25
        o.connect(g); o2.connect(g2).connect(g)
        o.start(q); o2.start(q); o.stop(q + n.dur + 0.01); o2.stop(q + n.dur + 0.01)
        o2.onended = () => { g2.disconnect(); g.disconnect() }
        return
      }
      case "drone": {
        // o drone grave: duas serras (a fundamental e a oitava) num filtro que vai abrindo, e cai seco no corte
        const g = ctx.createGain(), f = ctx.createBiquadFilter(), fim = q + n.dur
        f.type = "lowpass"; f.Q.value = 2; f.frequency.setValueAtTime(110, q); f.frequency.exponentialRampToValueAtTime(900, fim)
        g.gain.setValueAtTime(0, q); g.gain.linearRampToValueAtTime(0.5 * v, q + n.dur * 0.4)
        g.gain.setValueAtTime(0.5 * v, fim - 0.03); g.gain.linearRampToValueAtTime(0, fim)
        g.connect(f).connect(c.drone)
        const a = ctx.createOscillator(); a.type = "sawtooth"; a.frequency.value = hz(n.midi)
        const b = ctx.createOscillator(); b.type = "sawtooth"; b.frequency.value = hz(n.midi + 12); b.detune.value = 8
        a.connect(g); b.connect(g); a.start(q); b.start(q); a.stop(fim + 0.01); b.stop(fim + 0.01)
        b.onended = () => { g.disconnect(); f.disconnect() }
        return
      }
      case "reverso": {
        // o ruído ao contrário: sobe de nada até o corte, o filtro abrindo, e para seco
        const r = this.fonteDeRuido(q, n.dur), g = ctx.createGain(), f = ctx.createBiquadFilter(), fim = q + n.dur
        r.loop = true
        f.type = "bandpass"; f.Q.value = 0.9; f.frequency.setValueAtTime(600, q); f.frequency.exponentialRampToValueAtTime(7000, fim)
        g.gain.setValueAtTime(0.001, q); g.gain.exponentialRampToValueAtTime(0.5 * v, fim - 0.01); g.gain.linearRampToValueAtTime(0, fim)
        r.connect(f).connect(g).connect(c.drone)
        r.onended = () => { g.disconnect(); f.disconnect() }
        return
      }
      case "bumbo": {
        const o = ctx.createOscillator(), g = ctx.createGain()
        // o corpo: começa alto (o "tac" do pedal) e despenca pro grave; triângulo pra ter um pouco de borda
        o.type = "triangle"; o.frequency.setValueAtTime(220, q); o.frequency.exponentialRampToValueAtTime(46, q + 0.045)
        g.gain.setValueAtTime(0, q); g.gain.linearRampToValueAtTime(1.15 * v, q + 0.001); g.gain.exponentialRampToValueAtTime(0.001, q + 0.26)
        o.connect(g).connect(c.bateria); o.start(q); o.stop(q + 0.28)
        o.onended = () => g.disconnect()
        // o estalo do batedor (o bumbo de metal é mais "clique" que "tum")
        const r = this.fonteDeRuido(q, 0.02), gr = ctx.createGain()
        gr.gain.setValueAtTime(0.9 * v, q); gr.gain.exponentialRampToValueAtTime(0.001, q + 0.01)
        r.connect(gr).connect(c.chimbal)
        r.onended = () => gr.disconnect()
        return
      }
      case "caixa": {
        const r = this.fonteDeRuido(q, 0.25), g = ctx.createGain()
        g.gain.setValueAtTime(0, q); g.gain.linearRampToValueAtTime(1.3 * v, q + 0.001); g.gain.exponentialRampToValueAtTime(0.001, q + 0.24)
        r.connect(g).connect(c.caixa)
        r.onended = () => g.disconnect()
        const o = ctx.createOscillator(), go = ctx.createGain()
        o.type = "triangle"; o.frequency.setValueAtTime(200, q); o.frequency.exponentialRampToValueAtTime(155, q + 0.05)
        go.gain.setValueAtTime(0.85 * v, q); go.gain.exponentialRampToValueAtTime(0.001, q + 0.1)
        o.connect(go).connect(c.caixa); o.start(q); o.stop(q + 0.12)
        o.onended = () => go.disconnect()
        return
      }
      case "chimbal": {
        const r = this.fonteDeRuido(q, 0.07), g = ctx.createGain()
        g.gain.setValueAtTime(0.4 * v, q); g.gain.exponentialRampToValueAtTime(0.001, q + 0.04)
        r.connect(g).connect(c.chimbal)
        r.onended = () => g.disconnect()
        return
      }
      case "prato":
      case "china": {
        const china = n.inst === "china"
        const r = this.fonteDeRuido(q, n.dur), g = ctx.createGain()
        r.loop = true
        g.gain.setValueAtTime(0, q); g.gain.linearRampToValueAtTime((china ? 0.45 : 0.5) * v, q + 0.002)
        g.gain.exponentialRampToValueAtTime(0.001, q + n.dur)
        r.connect(g).connect(china ? c.china : c.prato)
        r.onended = () => g.disconnect()
        return
      }
    }
  }
}
