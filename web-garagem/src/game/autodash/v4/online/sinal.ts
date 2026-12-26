// AutoDash V4 — sinalização das salas ao vivo pela API (E2; ADR 0017). A API só passa a oferta
// do convidado ao host e a resposta de volta; depois tudo vai direto entre os jogadores. Na
// largada o host fecha a sala e para de consultar: nenhuma chamada à API durante a corrida.
import type { Agenda } from "./transporte"

export const SINAL = {
  /** O host procura ofertas novas a cada (ms). */
  ofertas: 2000,
  /** O convidado procura a resposta a cada (ms), até `desiste`. */
  resposta: 1000,
  desiste: 40_000,
}

type Buscar = (url: string, init?: RequestInit) => Promise<Response>
/** `fetch` solto: chamado como método (`this.buscar(...)`) daria "Illegal invocation". */
const buscarPadrao: Buscar = (url, init) => fetch(url, init)

export interface InfoSala { code: string; fisica: number; pista: string; voltas: number; convidados?: number }

/** Identidade de quem está na sala (não é segredo de conta: só separa um jogador do outro). */
export function novoId() {
  const b = crypto.getRandomValues(new Uint8Array(12))
  return Array.from(b, (x) => x.toString(36).padStart(2, "0")).join("").slice(0, 20)
}

async function json<T>(r: Response): Promise<T> {
  const o = await r.json().catch(() => null) as (T & { error?: string }) | null
  if (!r.ok || !o) throw new Error(o?.error ?? `A API respondeu ${r.status}`)
  return o
}

const postar = (buscar: Buscar, url: string, corpo: unknown) =>
  buscar(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) })

/**
 * O lado do host: cria a sala e, a cada 2 s, pega as ofertas novas e entrega a `aoConvidado`,
 * que devolve a resposta (ou null para não responder). `fechar` para tudo e apaga a sala.
 */
export class SinalHost {
  readonly hostId = novoId()
  info: InfoSala | null = null
  erro: string | null = null
  private vistos = new Set<string>()
  private parado = false
  private cancelar: (() => void) | null = null
  private readonly agenda: Agenda
  private readonly buscar: Buscar
  private readonly base: string
  aoConvidado: ((peerId: string, nome: string, oferta: string) => Promise<string | null>) | null = null

  constructor(agenda: Agenda, buscar: Buscar = buscarPadrao, base = "/api/autodash/v4") {
    this.agenda = agenda
    this.buscar = buscar
    this.base = base
  }

  async criar(cfg: { fisica: number; pista: string; voltas: number }): Promise<InfoSala> {
    this.info = await json<InfoSala>(await postar(this.buscar, `${this.base}/sala`, { hostId: this.hostId, ...cfg }))
    this.agendar()
    return this.info
  }

  private agendar() {
    if (this.parado) return
    this.cancelar = this.agenda.depois(SINAL.ofertas, () => void this.consultar())
  }

  private async consultar() {
    if (this.parado || !this.info) return
    try {
      const { ofertas } = await json<{ ofertas: { peerId: string; nome: string; oferta: string }[] }>(
        await this.buscar(`${this.base}/sala/${this.info.code}/ofertas?hostId=${encodeURIComponent(this.hostId)}`))
      for (const o of ofertas) {
        if (this.parado || this.vistos.has(o.peerId) || !this.aoConvidado) continue
        this.vistos.add(o.peerId)
        const resposta = await this.aoConvidado(o.peerId, o.nome, o.oferta)
        if (resposta && !this.parado) await postar(this.buscar, `${this.base}/sala/${this.info.code}/resposta`, { hostId: this.hostId, peerId: o.peerId, resposta })
      }
      this.erro = null
    } catch (e) {
      this.erro = e instanceof Error ? e.message : String(e)
    }
    this.agendar()
  }

  /** Para de consultar e apaga a sala (na largada ou ao sair). Uma chamada, sem esperar. */
  fechar() {
    if (this.parado) return
    this.parado = true
    this.cancelar?.()
    if (this.info) void postar(this.buscar, `${this.base}/sala/${this.info.code}/fechar`, { hostId: this.hostId }).catch(() => { /* a sala some sozinha em 2 h */ })
  }
}

/** O que o convidado precisa saber antes de entrar (pista, voltas, física). */
export async function lerSala(code: string, buscar: Buscar = buscarPadrao, base = "/api/autodash/v4"): Promise<InfoSala> {
  const c = code.trim().toUpperCase()
  return { ...(await json<Omit<InfoSala, "code">>(await buscar(`${base}/sala/${encodeURIComponent(c)}`))), code: c }
}

/**
 * O lado do convidado: manda a oferta e espera a resposta do host (consulta a cada 1 s, até
 * 40 s). Depois de receber, não chama mais a API.
 */
export async function pedirEntrada(agenda: Agenda, code: string, peerId: string, nome: string, oferta: string, buscar: Buscar = buscarPadrao, base = "/api/autodash/v4", desiste = SINAL.desiste): Promise<string> {
  await json(await postar(buscar, `${base}/sala/${code}/oferta`, { peerId, nome, oferta }))
  const t0 = agenda.agora()
  for (;;) {
    await new Promise<void>((ok) => agenda.depois(SINAL.resposta, ok))
    const { resposta } = await json<{ resposta: string | null }>(await buscar(`${base}/sala/${code}/resposta/${peerId}`))
    if (resposta) return resposta
    if (agenda.agora() - t0 > desiste) throw new Error("O dono da sala não respondeu. Ele ainda está na tela da sala?")
  }
}

/**
 * A sala de sorteio aberta mais antiga desta versão da física (a API só lista as que nasceram
 * há pouco: a votação fecha a sala), ou null. Quem acha entra; quem não acha cria e espera.
 */
export async function procurarSorteio(fisica: number, buscar: Buscar = buscarPadrao, base = "/api/autodash/v4"): Promise<string | null> {
  const { code } = await json<{ code: string | null }>(await buscar(`${base}/sorteio?fisica=${fisica}`))
  return typeof code === "string" && /^[A-Z0-9]{4}$/.test(code) ? code : null
}
