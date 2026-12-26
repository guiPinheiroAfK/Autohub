// Força no volante (pacote 3, dono 20/12: "force feedback, na medida do possível").
//
// A API de controles do navegador (Gamepad) só tem o tremor de controle; volante nenhum recebe
// força por ela. O caminho que sobra é o WebHID (Chrome e Edge no computador): o jogador escolhe o
// volante uma vez numa janela do navegador e o jogo fala direto com ele, no protocolo clássico
// da Logitech (o do driver hid-lg4ff do Linux: G25, G27, G29 e Driving Force GT). O G920 e o
// G923 de Xbox usam outro protocolo (HID++) e ficam de fora; o MOZA e os outros também.
//
// EXPERIMENTAL: escrito sem um volante para testar. O sentido da força pode sair trocado (por
// isso o "inverter") e o relatório pode não ser aceito em algum modelo (aí o jogo desliga e avisa).
//
// A força é a do alinhamento das rodas: a força lateral nos pneus da frente (`fyF`, da física)
// sobre o peso no eixo da frente, que puxa o volante de volta para o centro e fica leve quando
// a frente escorrega (`usoF` > 1), como num carro de verdade.

import type { Carro } from "./carro"

/** O pedaço do WebHID que usamos (a lib do TypeScript não traz os tipos). */
interface DispositivoHid {
  opened: boolean; vendorId: number; productId: number; productName: string
  open(): Promise<void>; close(): Promise<void>
  sendReport(id: number, dados: Uint8Array): Promise<void>
}
interface Hid { requestDevice(o: { filters: { vendorId: number; productId?: number }[] }): Promise<DispositivoHid[]>; getDevices(): Promise<DispositivoHid[]> }
const hid = (): Hid | null => (typeof navigator !== "undefined" && "hid" in navigator ? (navigator as unknown as { hid: Hid }).hid : null)

const LOGITECH = 0x046d
/** Os volantes que falam o protocolo clássico (G29 nos dois modos, G27, G25, Driving Force GT). */
export const VOLANTES_FORCA: Record<number, string> = { 0xc24f: "G29", 0xc260: "G29 (PS4)", 0xc29b: "G27", 0xc299: "G25", 0xc29a: "Driving Force GT" }

export const FORCA_VOLANTE = {
  /** Até quanto da força do motor do volante (0..1): o G29 no máximo assusta. */
  teto: 0.75,
  /** A força só muda o relatório se andar mais que isto (0..255), para não encher o USB. */
  passo: 2,
  /** A mola de centro, parado (0..1 do teto): sem ela o volante fica solto no box. */
  molaParado: 0.25,
  /**
   * A batida que se sente (estudo 22): o tranco puxa o volante para o lado batido (`golpe`, 0..1 do
   * teto, pela força da pancada, dano.ts) e a roda torta bambeia (`bambeia` por roda toda torta, uma
   * vez por volta da roda).
   */
  golpe: 0.8, bambeia: 0.18,
}

export interface AjusteForca { ligada: boolean; forca: number; inverte: boolean }
export const AJUSTE_FORCA_PADRAO: AjusteForca = { ligada: false, forca: 0.6, inverte: false }
const CHAVE = "autodash_v4_forca_volante"

export function lerAjusteForca(): AjusteForca {
  try {
    const o = JSON.parse(localStorage.getItem(CHAVE) ?? "null") as Partial<AjusteForca> | null
    if (!o) return { ...AJUSTE_FORCA_PADRAO }
    const f = typeof o.forca === "number" && Number.isFinite(o.forca) ? Math.max(0, Math.min(1, o.forca)) : AJUSTE_FORCA_PADRAO.forca
    return { ligada: o.ligada === true, forca: f, inverte: o.inverte === true }
  } catch { return { ...AJUSTE_FORCA_PADRAO } }
}
export function gravarAjusteForca(a: AjusteForca) { try { localStorage.setItem(CHAVE, JSON.stringify(a)) } catch { /* sem espaço: vale só agora */ } }

/**
 * A força no volante agora (-1..1; > 0 puxa para a esquerda) para o carro: o alinhamento das rodas
 * da frente, que some quando a frente escorrega. Parado, uma mola leve de centro.
 */
export function forcaDoCarro(c: Carro): number {
  const d = c.def, pesoFrente = d.massa * 9.81 * d.b / (d.a + d.b)
  const v = Math.hypot(c.vx, c.vy)
  // a força lateral nos pneus da frente puxa o volante para onde as rodas apontam de volta
  const lateral = Math.max(-1, Math.min(1, -c.fyF / (pesoFrente * d.mu)))
  // a frente saturada (usoF > 1) perde o "peso": o volante fica leve, e quem pilota sente
  const leve = c.usoF > 1 ? Math.max(0.35, 1 - (c.usoF - 1) * 1.5) : 1
  // parado e devagar, a mola de centro puxa contra o lado para onde o volante está virado
  const mola = -Math.sign(c.delta) * Math.min(1, Math.abs(c.delta) / 0.3) * FORCA_VOLANTE.molaParado * Math.max(0, 1 - v / 5)
  return Math.max(-1, Math.min(1, lateral * leve * Math.min(1, v / 5) + mola + sentirBatida(c, v))) + 0 // + 0: sem o -0
}

/**
 * O que o dano põe no volante (dano.ts): o tranco da última batida, para o lado batido (de frente
 * ou de trás, um tremor curto), e a roda da frente torta, que bambeia uma vez por volta da roda.
 * `t`: s do relógio (só a fase dos tremores; a física não lê nada daqui).
 */
export function sentirBatida(c: Carro, v: number, t = performance.now() / 1000): number {
  const d = c.dano
  if (!d) return 0
  const F = FORCA_VOLANTE, g = d.golpe ?? 0
  let f = g > 0 ? F.golpe * g * (d.golpeLado ? d.golpeLado : Math.sin(t * 2 * Math.PI * 18)) : 0
  const torta = d.rodas ? Math.max(d.rodas[0], d.rodas[1]) : 0
  if (torta > 0.05 && v > 3) f += F.bambeia * torta * Math.min(1, v / 15) * Math.sin(t * v / c.def.motor.raioRoda)
  return f
}

/** O byte de força do protocolo (0..255; 0x80 = nada). */
export const byteDaForca = (f: number) => Math.max(0, Math.min(255, Math.round(0x80 + f * 0x7f)))

/** Os relatórios de 7 bytes do protocolo clássico da Logitech (hid-lg4ff). */
export const RELATORIO = {
  /** Força constante no slot 1 (0x11), tipo constante (0x08). */
  constante: (b: number) => new Uint8Array([0x11, 0x08, b, 0x80, 0x00, 0x00, 0x00]),
  /** Para a força do slot 1. */
  parar: () => new Uint8Array([0x13, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]),
  /** Desliga a mola de centro do próprio volante (a força do jogo manda). */
  semCentro: () => new Uint8Array([0xf5, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]),
}

/** O volante com força ligado nesta página (um só). */
class ForcaVolante {
  private dev: DispositivoHid | null = null
  private ultimo = -1
  private enviando = false
  ajuste: AjusteForca = typeof localStorage !== "undefined" ? lerAjusteForca() : { ...AJUSTE_FORCA_PADRAO }
  /** O último problema (null: nenhum), para o menu mostrar. */
  erro: string | null = null

  /** O navegador tem WebHID? (Chrome e Edge no computador) */
  get possivel() { return !!hid() }
  get nome() { return this.dev ? VOLANTES_FORCA[this.dev.productId] ?? this.dev.productName : null }
  get pronto() { return !!this.dev?.opened && this.ajuste.ligada }

  /** Pede o volante ao jogador (precisa vir de um clique). */
  async escolher(): Promise<boolean> {
    const h = hid()
    if (!h) { this.erro = "Este navegador não fala com volantes (use Chrome ou Edge no computador)."; return false }
    try {
      const [d] = await h.requestDevice({ filters: Object.keys(VOLANTES_FORCA).map((p) => ({ vendorId: LOGITECH, productId: Number(p) })) })
      if (!d) return false
      return await this.abrir(d)
    } catch (e) { this.erro = `Não deu para abrir o volante: ${(e as Error).message}`; return false }
  }

  /** Volta a abrir o volante já escolhido antes (sem janela), se o jogador deixou a força ligada. */
  async retomar() {
    const h = hid()
    if (!h || !this.ajuste.ligada || this.dev) return
    try {
      const d = (await h.getDevices()).find((x) => x.vendorId === LOGITECH && VOLANTES_FORCA[x.productId])
      if (d) await this.abrir(d)
    } catch { /* sem licença: o jogador escolhe de novo no menu */ }
  }

  private async abrir(d: DispositivoHid) {
    if (!d.opened) await d.open()
    this.dev = d; this.erro = null; this.ultimo = -1
    await this.mandar(RELATORIO.semCentro())
    return !this.erro
  }

  mudar(a: Partial<AjusteForca>) {
    this.ajuste = { ...this.ajuste, ...a }
    gravarAjusteForca(this.ajuste)
    if (!this.ajuste.ligada) void this.soltar()
  }

  /** A força deste quadro (-1..1). Manda só quando muda, um relatório por vez. */
  aplicar(f: number) {
    if (!this.pronto || this.enviando) return
    const b = byteDaForca((this.ajuste.inverte ? -f : f) * this.ajuste.forca * FORCA_VOLANTE.teto)
    if (Math.abs(b - this.ultimo) < FORCA_VOLANTE.passo) return
    this.ultimo = b
    void this.mandar(RELATORIO.constante(b))
  }

  /** Para a força (pausa, fim da corrida, saindo do jogo). */
  async soltar() {
    if (!this.dev?.opened || this.ultimo === 0x80) return
    this.ultimo = 0x80
    await this.mandar(RELATORIO.parar())
  }

  private async mandar(r: Uint8Array) {
    if (!this.dev) return
    this.enviando = true
    try { await this.dev.sendReport(0, r) } catch (e) {
      // o volante não aceitou: desliga para não ficar mandando, e o menu avisa
      this.erro = `O volante não aceitou a força: ${(e as Error).message}`
      this.ajuste = { ...this.ajuste, ligada: false }
    } finally { this.enviando = false }
  }
}

export const forcaVolante = new ForcaVolante()
