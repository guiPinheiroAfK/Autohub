// AutoDash V4 — registro (logs) do controle no navegador (dono, 16/12: "algo de LOGS, alguma
// coisa no navegador que identifique que tipo de controle está sendo usado e, caso seja um
// volante, gere logs sobre tudo").
//
// Sem servidor: fica tudo no navegador. Para qualquer controle, anota o que foi ligado e
// desligado (id, mapeamento, quantos eixos e botões) e o tipo que o jogo entendeu. Para o
// volante, guarda também as leituras cruas e o que o jogo fez com elas (giro, pedais), 20 vezes
// por segundo, nos últimos 3 minutos, e o resumo de cada eixo (mínimo, máximo, repouso) e a
// frequência com que o navegador atualiza o volante. O jogador baixa um .json no menu do volante e
// manda para quem for ajudar (os índices dos eixos de cada volante em cada navegador não estão
// documentados em lugar nenhum: é esse arquivo que diz).

import type { MapaVolante } from "./volante"

export type TipoControle = "volante" | "volante-sem-calibrar" | "controle" | null

export interface Amostra {
  /** ms desde o começo do registro. */
  t: number
  eixos: number[]
  /** Os botões apertados (índices). */
  botoes: number[]
  /** O que o jogo leu: giro (graus, > 0 à esquerda) e pedais de 0 a 1. */
  giro: number; gas: number; freio: number; embreagem: number
}

export interface EventoControle { t: number; tipo: string; detalhe?: unknown }

interface EstatEixo { min: number; max: number; primeiro: number; ultimo: number }

export const REGISTRO = {
  /** ms entre amostras (20 por segundo) e quantas guardar (3 minutos). */
  intervalo: 50, amostras: 3600,
  /** eventos guardados (os mais velhos saem). */
  eventos: 400,
}

const arred = (v: number, casas = 4) => Math.round(v * 10 ** casas) / 10 ** casas

/** Os dados do navegador que ajudam a entender um problema (sem nada pessoal). */
function ambiente() {
  if (typeof navigator === "undefined") return {}
  const n = navigator as Navigator & { userAgentData?: { brands?: { brand: string; version: string }[]; platform?: string } }
  return {
    navegador: n.userAgent,
    marcas: n.userAgentData?.brands?.map((b) => `${b.brand} ${b.version}`),
    plataforma: n.userAgentData?.platform ?? n.platform,
    tela: typeof screen !== "undefined" ? `${screen.width}x${screen.height}@${typeof devicePixelRatio === "number" ? devicePixelRatio : 1}` : undefined,
  }
}

export class RegistroControle {
  private t0 = typeof performance !== "undefined" ? performance.now() : 0
  private amostras: Amostra[] = []
  private eventos: EventoControle[] = []
  private eixos: EstatEixo[] = []
  private ultimaAmostra = -Infinity
  private idAtual: string | null = null
  private tipoAtual: TipoControle = null
  /** Atualizações do navegador (o `Gamepad.timestamp` mudou) e leituras, para a frequência. */
  private atualizacoes = 0
  private leituras = 0
  private tsAntes = -1
  private botoesAntes: boolean[] = []
  private desde = 0
  dispositivo: { id: string; mapping: string; eixos: number; botoes: number; vibra: boolean } | null = null

  private agora(): number { return (typeof performance !== "undefined" ? performance.now() : 0) - this.t0 }

  evento(tipo: string, detalhe?: unknown) {
    this.eventos.push({ t: Math.round(this.agora()), tipo, detalhe })
    if (this.eventos.length > REGISTRO.eventos) this.eventos.splice(0, this.eventos.length - REGISTRO.eventos)
  }

  /**
   * A leitura deste quadro: o controle (`null`: nenhum), o tipo que o jogo entendeu e o que ele
   * leu. Com volante, guarda a amostra (no máximo a cada `REGISTRO.intervalo` ms).
   */
  ver(p: Pick<Gamepad, "id" | "mapping" | "axes" | "buttons" | "timestamp"> & { vibrationActuator?: unknown } | null, tipo: TipoControle, lido?: { giro: number; gas: number; freio: number; embreagem: number }) {
    const id = p?.id ?? null
    if (id !== this.idAtual || tipo !== this.tipoAtual) {
      if (p) {
        this.dispositivo = { id: p.id, mapping: p.mapping || "(vazio)", eixos: p.axes.length, botoes: p.buttons.length, vibra: !!p.vibrationActuator }
        this.evento(this.idAtual === id ? "tipo" : "ligado", { ...this.dispositivo, tipo })
      } else if (this.idAtual) this.evento("desligado", { id: this.idAtual })
      this.idAtual = id; this.tipoAtual = tipo
      this.eixos = []; this.atualizacoes = 0; this.leituras = 0; this.tsAntes = -1; this.desde = this.agora(); this.botoesAntes = []
    }
    if (!p || (tipo !== "volante" && tipo !== "volante-sem-calibrar")) return
    this.leituras++
    if (p.timestamp !== this.tsAntes) { this.atualizacoes++; this.tsAntes = p.timestamp }
    p.axes.forEach((v, i) => {
      const e = (this.eixos[i] ??= { min: v, max: v, primeiro: v, ultimo: v })
      if (v < e.min) e.min = v
      if (v > e.max) e.max = v
      e.ultimo = v
    })
    // botão apertado ou solto vira evento (as borboletas, os botões do volante)
    p.buttons.forEach((b, i) => {
      const ap = b.pressed || b.value > 0.5
      if (ap !== !!this.botoesAntes[i]) { if (ap) this.evento("botao", { i, valor: arred(b.value, 2) }); this.botoesAntes[i] = ap }
    })
    const t = this.agora()
    if (t - this.ultimaAmostra < REGISTRO.intervalo) return
    this.ultimaAmostra = t
    const botoes: number[] = []
    p.buttons.forEach((b, i) => { if (b.pressed || b.value > 0.5) botoes.push(i) })
    this.amostras.push({
      t: Math.round(t), eixos: p.axes.map((v) => arred(v)), botoes,
      giro: arred(((lido?.giro ?? 0) * 180) / Math.PI, 1), gas: arred(lido?.gas ?? 0, 3), freio: arred(lido?.freio ?? 0, 3), embreagem: arred(lido?.embreagem ?? 0, 3),
    })
    if (this.amostras.length > REGISTRO.amostras) this.amostras.splice(0, this.amostras.length - REGISTRO.amostras)
  }

  /** Resumo para o menu: o controle, o tipo, quantas amostras e a frequência do navegador (Hz). */
  resumo() {
    const s = Math.max(0.001, (this.agora() - this.desde) / 1000)
    return {
      dispositivo: this.dispositivo, tipo: this.tipoAtual, amostras: this.amostras.length, eventos: this.eventos.length,
      hz: this.leituras ? Math.round(this.atualizacoes / s) : 0,
      eixos: this.eixos.map((e, i) => ({ i, min: arred(e.min, 3), max: arred(e.max, 3), primeiro: arred(e.primeiro, 3), agora: arred(e.ultimo, 3) })),
    }
  }

  /** Tudo, para baixar: o ambiente, o mapa e o ajuste em uso, os eventos e as amostras. */
  exportar(mapa: MapaVolante | null, extra: Record<string, unknown> = {}) {
    return { versao: 1, gerado: new Date().toISOString(), ambiente: ambiente(), resumo: this.resumo(), mapa, ...extra, eventos: this.eventos, amostras: this.amostras }
  }

  limpar() { this.amostras = []; this.eventos = []; this.eixos = []; this.atualizacoes = 0; this.leituras = 0; this.desde = this.agora(); this.evento("limpo") }
}

/** O registro da página (o menu e a corrida escrevem no mesmo). */
export const registroControle = new RegistroControle()

if (typeof window !== "undefined") {
  addEventListener("gamepadconnected", (e) => registroControle.evento("navegador: ligou", { id: (e as GamepadEvent).gamepad.id, indice: (e as GamepadEvent).gamepad.index, mapping: (e as GamepadEvent).gamepad.mapping || "(vazio)" }))
  addEventListener("gamepaddisconnected", (e) => registroControle.evento("navegador: desligou", { id: (e as GamepadEvent).gamepad.id }))
}
