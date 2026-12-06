// AutoDash V4 — a chave da sala ao vivo (E2). Com a API no ar, a chave é o código de 4 letras
// e a API troca oferta e resposta. Sem a API, a sala funciona como a sonda: o dono gera um
// convite por vaga (a oferta WebRTC comprimida, com pista e voltas), o amigo cola e devolve
// uma resposta, o dono cola a resposta. Nada passa por servidor nosso; só o STUN público.
import { CONFIG_RTC, aberto, aceitarResposta, criarCanais, desempacotar, empacotar, oferta } from "./rtc"
import { MAX_JOGADORES, VERSAO_PROTOCOLO } from "./protocolo"
import type { SalaHost } from "./sala"
import { canalRtc } from "./transporte"

const CONVITE = "AD4C."
const RESPOSTA = "AD4R."

export interface Convite { v: number; fisica: number; pista: string; voltas: number; oferta: string }

export type Chave =
  | { tipo: "codigo"; code: string }
  | { tipo: "convite"; convite: Convite }
  | { tipo: "resposta"; resposta: string }
  | { tipo: "erro"; erro: string }

export async function criarConvite(c: Convite): Promise<string> {
  return CONVITE + await empacotar(JSON.stringify(c))
}

export async function criarResposta(resposta: string): Promise<string> {
  return RESPOSTA + await empacotar(resposta)
}

/** Link que abre a página da sala já com o convite (o amigo só clica). */
export const linkDoConvite = (convite: string, origem = location.origin) => `${origem}/autodash/v4/sala#k=${convite}`

const ehDescricao = (t: string, tipo: "offer" | "answer") => {
  try { const d = JSON.parse(t); return d?.type === tipo && typeof d.sdp === "string" && d.sdp.startsWith("v=0") } catch { return false }
}

/** O que a pessoa colou: código da API, convite (texto ou link) ou resposta. Texto de fora: validado. */
export async function lerChave(texto: string): Promise<Chave> {
  let t = texto.trim()
  const k = t.indexOf("#k=")
  if (k >= 0) t = t.slice(k + 3)
  if (/^[A-Za-z0-9]{4}$/.test(t)) return { tipo: "codigo", code: t.toUpperCase() }
  try {
    if (t.startsWith(CONVITE)) {
      const o = JSON.parse(await desempacotar(t.slice(CONVITE.length))) as Partial<Convite>
      if (!Number.isInteger(o.v) || !Number.isInteger(o.fisica) || typeof o.pista !== "string" || o.pista.length > 40 || !Number.isInteger(o.voltas) || o.voltas! < 1 || o.voltas! > 9 || typeof o.oferta !== "string" || !ehDescricao(o.oferta, "offer"))
        return { tipo: "erro", erro: "Convite estragado: peça outro ao dono da sala." }
      if (o.v !== VERSAO_PROTOCOLO) return { tipo: "erro", erro: "Convite de outra versão do jogo: os dois precisam recarregar a página." }
      return { tipo: "convite", convite: o as Convite }
    }
    if (t.startsWith(RESPOSTA)) {
      const r = await desempacotar(t.slice(RESPOSTA.length))
      return ehDescricao(r, "answer") ? { tipo: "resposta", resposta: r } : { tipo: "erro", erro: "Resposta estragada: peça para o amigo copiar de novo." }
    }
  } catch {
    return { tipo: "erro", erro: "Não consegui ler: confira se copiou o texto inteiro." }
  }
  return { tipo: "erro", erro: "Isso não é uma chave de sala: cole o código de 4 letras, o convite ou a resposta." }
}

// ── o lado do dono sem API: um convite por vaga ──────────────────────────────

/** Até a resposta colada virar conexão (ms). */
const ESPERA_LIGAR = 20_000

/**
 * Convites do dono da sala quando a API não está no ar. Cada convite é uma conexão nova (uma
 * por amigo): gera, o amigo responde, o dono cola a resposta e já sai o próximo convite.
 */
export class ConvitesHost {
  convite: string | null = null
  private pc: RTCPeerConnection | null = null
  private canais: { estado: RTCDataChannel; evento: RTCDataChannel } | null = null
  private readonly sessao: SalaHost
  private readonly cfg: { fisica: number; pista: string; voltas: number }
  private fechado = false

  constructor(sessao: SalaHost, cfg: { fisica: number; pista: string; voltas: number }) {
    this.sessao = sessao
    this.cfg = cfg
  }

  /** Prepara o convite da próxima vaga (null quando a sala está cheia). */
  async gerar() {
    this.pc?.close()
    this.pc = null; this.canais = null; this.convite = null
    if (this.fechado || 1 + this.sessao.conexoes >= MAX_JOGADORES || this.sessao.largada) return
    const pc = new RTCPeerConnection(CONFIG_RTC)
    this.pc = pc
    this.canais = criarCanais(pc)
    const of = await oferta(pc)
    if (this.pc !== pc) return
    this.convite = await criarConvite({ v: VERSAO_PROTOCOLO, ...this.cfg, oferta: of })
  }

  /** O dono colou a resposta do amigo: liga, põe na sala e prepara o próximo convite. Devolve o erro, ou null. */
  async colar(texto: string): Promise<string | null> {
    const k = await lerChave(texto)
    if (k.tipo === "erro") return k.erro
    if (k.tipo !== "resposta") return "Aqui vai a resposta do amigo (começa com AD4R.), não um convite ou código."
    const pc = this.pc, canais = this.canais
    if (!pc || !canais) return "Não há convite esperando resposta."
    try { await aceitarResposta(pc, k.resposta) } catch { return "Essa resposta é de outro convite: mande o convite atual de novo." }
    if (!(await aberto(canais.evento, ESPERA_LIGAR))) {
      await this.gerar()
      return "Não deu para conectar direto (a rede de um dos dois bloqueia; a sonda mostra o porquê). Saiu um convite novo."
    }
    this.pc = null; this.canais = null
    this.sessao.adicionar(canalRtc(pc, canais.estado, canais.evento))
    await this.gerar()
    return null
  }

  fechar() {
    this.fechado = true
    this.pc?.close()
    this.pc = null; this.convite = null
  }
}
