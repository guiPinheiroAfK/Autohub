// AutoDash V4 — a música do lobby (estudo 22; dono, 26/12: "o lobby tem que ficar mais a cara da
// abertura"). O pedaço calmo da trilha da abertura ("Metal - Metal Music", JonasBlakewood,
// Pixabay): a subida e a quebra uma vez e depois a intro de arpejo limpo (seis compassos, 8 s a
// 180 BPM) em laço sem emenda, baixinha, por baixo do lobby. O arquivo é um só, curto
// (public/autodash/musica/lobby-loop.mp3, ~190 KB, -20 LUFS), montado por tools/som/lobby_loop.py
// com a emenda já cruzada dentro dele: o laço é o do próprio AudioBufferSourceNode (loopStart e
// loopEnd), sem agendar nada a cada volta.
//
// As regras: só toca depois de um gesto (o navegador não deixa antes; quem chega da abertura ou
// volta de uma corrida já fez um), não toca com o som do jogo desligado (a tecla M, CHAVE_MUDO) nem
// com o volume geral no zero, tem o botão de ligar e desligar que fica gravado (CHAVE_MUSICA_LOBBY)
// e para quando o lobby sai (a corrida começa ou a abertura abre: o Lobby desmonta e fecha).
import { type Opcoes, lerOpcoes } from "./opcoes"
import { CHAVE_MUDO, gravar, ler } from "./salvos"

/** "0": o jogador desligou a música do lobby (o botão do lobby); qualquer outra coisa, ligada. */
export const CHAVE_MUSICA_LOBBY = "autodash_v4_musica_lobby"

export const MUSICA_LOBBY = {
  arquivo: "lobby-loop.mp3",
  /** s do arquivo onde o laço começa e acaba (a intro, k1 a k7 da original: tools/som/lobby_loop.py). */
  laco: [3.1163, 11.1163] as const,
  /** O volume (× o volume geral das opções): baixinho, por baixo do lobby. */
  volume: 0.32,
  /** s de subida ao começar e de descida ao calar. */
  entra: 2.5, sai: 0.5,
  /** s de espera antes de começar sem gesto novo (o acorde final da abertura ainda soa uns instantes). */
  espera: 1.2,
}

export const musicaDoLobbyLigada = (): boolean => ler(CHAVE_MUSICA_LOBBY) !== "0"
export const gravarMusicaDoLobby = (liga: boolean) => gravar(CHAVE_MUSICA_LOBBY, liga ? "1" : "0")

/** Pode tocar? A música ligada no botão, o som do jogo ligado e o volume geral acima de zero. */
export function podeTocarNoLobby(o: Pick<Opcoes, "geral"> & Partial<Pick<Opcoes, "musica">>, mudoGeral: boolean, ligada: boolean): boolean {
  return ligada && !mudoGeral && o.geral > 0 && (o.musica ?? 1) > 0
}

/** O estado salvo agora (o botão, a tecla M e as opções). */
export const podeTocarAgora = () => podeTocarNoLobby(lerOpcoes(), ler(CHAVE_MUDO) === "1", musicaDoLobbyLigada())

const url = () => `${import.meta.env?.BASE_URL ?? "/"}autodash/musica/${MUSICA_LOBBY.arquivo}`
let baixado: Promise<ArrayBuffer | null> | null = null
/** Baixa o arquivo (uma vez só; falhou, a próxima tenta de novo). */
export function baixarMusicaDoLobby(): Promise<ArrayBuffer | null> {
  if (baixado) return baixado
  const p: Promise<ArrayBuffer | null> = fetch(url())
    .then((r) => (r.ok ? r.arrayBuffer() : null))
    .catch(() => null)
    .then((b) => { if (!b && baixado === p) baixado = null; return b })
  baixado = p
  return p
}

function decodificar(ctx: AudioContext, b: ArrayBuffer): Promise<AudioBuffer> {
  return new Promise((ok, erro) => {
    const p = ctx.decodeAudioData(b, ok, erro) as Promise<AudioBuffer> | undefined
    if (p && typeof p.then === "function") p.then(ok, erro)
  })
}

/**
 * O tocador do lobby. `gesto()` a cada gesto do jogador (o primeiro libera o som), `atualizar()`
 * quando o botão ou as opções mudam, `fechar()` quando o lobby sai. O AudioContext só nasce no
 * primeiro `gesto` que pode tocar (antes dele o navegador o deixaria suspenso).
 */
export class MusicaDoLobby {
  private ctx: AudioContext | null = null
  private buffer: AudioBuffer | null = null
  private fonte: AudioBufferSourceNode | null = null
  private ganho: GainNode | null = null
  private fechado = false
  /** Já houve um gesto (ou a página já tinha sido usada): pode criar o contexto. */
  private liberado = false
  private readonly criar: () => AudioContext
  private readonly baixar: () => Promise<ArrayBuffer | null>
  private readonly pode: () => boolean
  private readonly volume: () => number

  constructor(o: { criar?: () => AudioContext; baixar?: () => Promise<ArrayBuffer | null>; pode?: () => boolean; volume?: () => number } = {}) {
    this.criar = o.criar ?? (() => new AudioContext())
    this.baixar = o.baixar ?? baixarMusicaDoLobby
    this.pode = o.pode ?? podeTocarAgora
    this.volume = o.volume ?? (() => { const op = lerOpcoes(); return op.geral * op.musica })
  }

  /** Está tocando (ou subindo) agora. */
  get tocando() { return !!this.fonte }

  /**
   * Um gesto do jogador (ou a página que já teve um: `espera` s antes, para não somar com o fim da
   * abertura). Liga se pode tocar.
   */
  gesto(espera = 0) {
    if (this.fechado) return
    this.liberado = true
    this.atualizar(espera)
  }

  /** O botão ou as opções mudaram: liga, desliga ou acerta o volume. */
  atualizar(espera = 0) {
    if (this.fechado || !this.liberado) return
    if (!this.pode()) { this.calar(); return }
    if (this.fonte) { this.acertarVolume(); return }
    void this.comecar(espera)
  }

  private alvo() { return MUSICA_LOBBY.volume * Math.max(0, Math.min(1, this.volume())) }

  private acertarVolume() {
    const g = this.ganho, ctx = this.ctx
    if (!g || !ctx) return
    const agora = ctx.currentTime
    g.gain.cancelScheduledValues(agora)
    g.gain.setValueAtTime(g.gain.value, agora)
    g.gain.linearRampToValueAtTime(this.alvo(), agora + 0.3)
  }

  private comecando = false
  private async comecar(espera: number) {
    if (this.comecando) return
    this.comecando = true
    try {
      if (!this.ctx) {
        try { this.ctx = this.criar() } catch { this.fechado = true; return } // sem Web Audio: sem música
      }
      const ctx = this.ctx
      void ctx.resume?.()?.catch?.(() => {})
      if (!this.buffer) {
        const b = await this.baixar()
        if (!b || this.fechado) return
        try { this.buffer = await decodificar(ctx, b.slice(0)) } catch { return }
      }
      // enquanto baixava, o jogador pode ter desligado, ou o lobby saiu
      if (this.fechado || this.fonte || !this.pode()) return
      const src = ctx.createBufferSource(), g = ctx.createGain()
      src.buffer = this.buffer
      src.loop = true
      src.loopStart = MUSICA_LOBBY.laco[0]
      src.loopEnd = MUSICA_LOBBY.laco[1]
      src.connect(g).connect(ctx.destination)
      const q = ctx.currentTime + Math.max(0, espera)
      g.gain.setValueAtTime(0, q)
      g.gain.linearRampToValueAtTime(this.alvo(), q + MUSICA_LOBBY.entra)
      src.start(q)
      this.fonte = src; this.ganho = g
    } finally { this.comecando = false }
  }

  /** Desce em `seg` s e para (o botão desligou ou o som do jogo foi desligado). */
  calar(seg = MUSICA_LOBBY.sai) {
    const src = this.fonte, g = this.ganho, ctx = this.ctx
    this.fonte = null; this.ganho = null
    if (!src || !g || !ctx) return
    const agora = ctx.currentTime
    try {
      g.gain.cancelScheduledValues(agora)
      g.gain.setValueAtTime(g.gain.value, agora)
      g.gain.linearRampToValueAtTime(0, agora + Math.max(0.01, seg))
      src.stop(agora + Math.max(0.01, seg) + 0.05)
    } catch { /* já parou */ }
    src.onended = () => { try { g.disconnect() } catch { /* já solto */ } }
  }

  /** O lobby saiu (a corrida, a abertura): desce rápido e fecha o contexto. */
  fechar(seg = 0.35) {
    if (this.fechado) return
    this.fechado = true
    this.calar(seg)
    const ctx = this.ctx
    this.ctx = null
    if (ctx) setTimeout(() => { void ctx.close?.()?.catch?.(() => {}) }, (seg + 0.1) * 1000)
  }
}
