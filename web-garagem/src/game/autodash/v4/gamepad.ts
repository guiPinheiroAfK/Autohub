// AutoDash V4 — controle (Gamepad API do navegador, sem dependência).
//
// No teclado todo comando é 0 ou 1 e a rampa adivinha a dose; com o analógico e os
// gatilhos o jogador dosa volante, gás e freio de verdade. Mapeamento "standard" do
// navegador (Xbox, PlayStation e a maioria dos genéricos):
//   analógico esquerdo (ou a cruz): volante · RT/R2: gás · LT/L2: freio · A/✕: freio de mão ·
//   B/○: embreagem · RB/R1 sobe marcha · LB/L1 reduz (liga o câmbio sequencial). Esses mudam
//   nos controles personalizados (controles.ts); os de baixo ficam fixos.
//   Start/Options: pausa · Y/△: volta para a pista · X/□: câmera · Back/Share: recomeça
//   (o híbrido e o DRS também mudam: X/□ e R3, no padrão; o nitro não tem botão de fábrica: todos
//   já são de alguém, e o jogador escolhe um em Controles)

import { ACOES_SINAL, type AcaoControle, type AcaoSinal, CONTROLES_PADRAO, type Controles } from "./controles"
import { registroControle } from "./registro-controle"
import { type MapaVolante, ehVolante, lerVolante, mapaSemCalibrar, suavizar } from "./volante"

export interface Analogico {
  volante: number; gas: number; freio: number; mao: boolean; embreagem?: boolean; hibrido?: boolean; drs?: boolean
  /**
   * Volante de verdade (volante.ts): o ângulo dele (rad, > 0 à esquerda) e os graus de batente a
   * batente. Com ele, a direção é 1:1 (controle.ts) e o volante da tela gira junto.
   */
  real?: { giro: number; graus: number; reduzEmAlta?: number }
}

export type AcaoPad = "pausa" | "resgate" | "camera" | "recomeca" | "sobe" | "reduz" | AcaoSinal

export const PAD = {
  zonaMorta: 0.08,   // analógico parado nunca está em zero
  curva: 1.6,        // expoente do volante: mais fino perto do centro
  gatilho: 0.04,     // gatilho solto às vezes fica em 0,01–0,03
}

/** Botões fixos (pausa, resgate, câmera, recomeça); as marchas vêm dos controles (controles.ts). */
const BOTAO_FIXO: Record<number, AcaoPad> = { 9: "pausa", 3: "resgate", 2: "camera", 8: "recomeca" }

/** Botão → ação: os fixos, menos os que o jogador pôs para dirigir, mais as marchas dele. */
export function acoesDosBotoes(b: Controles["botoes"]): Record<number, AcaoPad> {
  const m: Record<number, AcaoPad> = { ...BOTAO_FIXO }
  for (const i of Object.values(b)) if (i !== null) delete m[i]
  if (b.sobe !== null) m[b.sobe] = "sobe"
  if (b.reduz !== null) m[b.reduz] = "reduz"
  for (const a of ACOES_SINAL) if (b[a] !== null) m[b[a]] = a
  return m
}

/** Leitura de um eixo com zona morta, reescalado para começar do zero depois dela. */
export function eixo(v: number, zona = PAD.zonaMorta): number {
  const a = Math.abs(v)
  if (a <= zona) return 0
  return Math.sign(v) * Math.min(1, (a - zona) / (1 - zona))
}

/** O ajuste do analógico e dos gatilhos (opcoes.ts; o padrão é o de sempre). */
export interface AjustePad { zonaMorta: number; curva: number; gatilho: number }
export const AJUSTE_PAD: AjustePad = { zonaMorta: PAD.zonaMorta, curva: PAD.curva, gatilho: 1 }

/** Converte o estado cru de um controle no comando analógico (volante > 0 à esquerda). */
export function converter(eixos: readonly number[], botoes: readonly { value: number; pressed: boolean }[], b: Controles["botoes"] = CONTROLES_PADRAO.botoes, aj: AjustePad = AJUSTE_PAD): Analogico {
  const x = eixo(eixos[0] ?? 0, aj.zonaMorta)
  const aperta = (i: number | null) => i !== null && !!botoes[i]?.pressed
  // analógico para a esquerda é x < 0; sem analógico, os botões de virar (a cruz, no padrão)
  const volante = x !== 0 ? -Math.sign(x) * Math.pow(Math.abs(x), aj.curva) : (aperta(b.esq) ? 1 : 0) - (aperta(b.dir) ? 1 : 0)
  // o gatilho com a curva do jogador (1 = reto, como sempre foi)
  const g = (i: number | null) => { const v = i === null ? 0 : botoes[i]?.value ?? 0; return v > PAD.gatilho ? Math.pow(Math.min(1, v), aj.gatilho) : 0 }
  return { volante, gas: g(b.gas), freio: g(b.freio), mao: aperta(b.mao), embreagem: aperta(b.embreagem), hibrido: aperta(b.hibrido), drs: aperta(b.drs) }
}

/** O comando de um volante de verdade: pedais nos eixos; os botões como no controle (as borboletas trocam marcha). */
export function doVolante(eixos: readonly number[], botoes: readonly { value: number; pressed: boolean }[], b: Controles["botoes"], m: MapaVolante): Analogico {
  const v = lerVolante(eixos, m), meio = (m.graus / 2) * Math.PI / 180
  const aperta = (i: number | null) => i !== null && !!botoes[i]?.pressed
  return {
    volante: Math.max(-1, Math.min(1, v.giro / meio)), gas: v.gas, freio: v.freio,
    mao: aperta(b.mao), embreagem: v.embreagem > 0.5 || aperta(b.embreagem), hibrido: aperta(b.hibrido), drs: aperta(b.drs),
    real: { giro: v.giro, graus: m.graus, reduzEmAlta: m.ajuste?.reduzEmAlta ?? 0 },
  }
}

/**
 * Vibração do controle para a batida e a raspagem (null = nada). Batida: um tranco forte
 * e curto, maior quanto mais forte; raspando: um zumbido fraco contínuo.
 */
export function vibracao(batida: number, raspa: number): { forte: number; fraco: number; ms: number } | null {
  if (batida > 0.002) return { forte: Math.min(1, 0.25 + Math.sqrt(batida)), fraco: Math.min(1, 0.4 + Math.sqrt(batida)), ms: Math.round(90 + 260 * Math.sqrt(batida)) }
  if (raspa > 0.05) return { forte: 0, fraco: 0.15 + 0.45 * raspa, ms: 120 }
  return null
}

/** Lê o primeiro controle conectado e as ações apertadas agora (só a borda de descida). */
export class LeitorPad {
  private antes: boolean[] = []
  private pad: Gamepad | null = null
  private zumbe = 0 // ms (performance.now) em que o zumbido da raspagem acaba
  ativo = false // algum controle mexeu nesta sessão: o HUD mostra que ele vale
  private botoes: Controles["botoes"] = CONTROLES_PADRAO.botoes
  private acaoDoBotao = acoesDosBotoes(CONTROLES_PADRAO.botoes)

  /** Os botões que o jogador escolheu (controles.ts). */
  usar(b: Controles["botoes"]) { this.botoes = b; this.acaoDoBotao = acoesDosBotoes(b) }
  /** A sensibilidade do analógico e dos gatilhos (opcoes.ts). */
  private ajuste: AjustePad = AJUSTE_PAD
  ajustar(a: AjustePad) { this.ajuste = a }

  /** O volante calibrado (null: nenhum; um volante sem calibrar só vira, sem pedais). */
  private mapa: MapaVolante | null = null
  usarVolante(m: MapaVolante | null) { this.mapa = m }
  /** O que está ligado agora: "volante" (calibrado ou não), "controle" ou null. */
  tipo: "volante" | "volante-sem-calibrar" | "controle" | null = null

  /** Os analógicos de um controle comum (assistindo à corrida, espectador.ts); null sem controle ou com volante. */
  analogicos(): { x: number; y: number; olhaX: number; olhaY: number } | null {
    if (!this.pad || this.tipo !== "controle") return null
    const e = (i: number) => eixo(this.pad!.axes[i] ?? 0, Math.max(0.12, this.ajuste.zonaMorta))
    return { x: e(0), y: e(1), olhaX: e(2), olhaY: e(3) }
  }

  /** O botão da ação está apertado agora? (buzina, farol e o nitro valem enquanto seguram) */
  segura(a: AcaoControle): boolean { const i = this.botoes[a]; return i !== null && !!this.antes[i] }

  ler(): { cmd: Analogico | null; acoes: AcaoPad[] } {
    const pads = typeof navigator !== "undefined" && navigator.getGamepads ? navigator.getGamepads() : []
    // o volante calibrado primeiro (com um controle e um volante ligados, vale o volante)
    const ligados = Array.from(pads).filter((g): g is Gamepad => !!g && g.connected)
    const p = ligados.find((g) => g.id === this.mapa?.id) ?? ligados.find((g) => ehVolante(g.id)) ?? ligados[0]
    this.pad = p ?? null
    if (!p) { this.antes = []; this.tipo = null; registroControle.ver(null, null); return { cmd: null, acoes: [] } }
    const m = p.id === this.mapa?.id ? this.mapa : ehVolante(p.id) ? mapaSemCalibrar(p.id) : null
    this.tipo = !m ? "controle" : m.gas ? "volante" : "volante-sem-calibrar"
    const cmd = m ? doVolante(p.axes, p.buttons, this.botoes, m) : converter(p.axes, p.buttons, this.botoes, this.ajuste)
    // a suavização da direção do volante (o ajuste do jogador): filtra o giro entre os quadros
    const agora = typeof performance !== "undefined" ? performance.now() : 0, dt = this.lidoEm ? (agora - this.lidoEm) / 1000 : 0
    this.lidoEm = agora
    if (cmd.real && m?.ajuste?.suavizacao) {
      const meio = (m.graus / 2) * Math.PI / 180
      cmd.real.giro = this.giroSuave = suavizar(this.giroSuave ?? cmd.real.giro, cmd.real.giro, m.ajuste.suavizacao, Math.min(dt, 0.1))
      cmd.volante = Math.max(-1, Math.min(1, cmd.real.giro / meio))
    } else this.giroSuave = cmd.real?.giro ?? null
    registroControle.ver(p, this.tipo, cmd.real ? { giro: cmd.real.giro, gas: cmd.gas, freio: cmd.freio, embreagem: cmd.embreagem ? 1 : 0 } : undefined)
    const acoes: AcaoPad[] = []
    p.buttons.forEach((b, i) => {
      if (b.pressed && !this.antes[i] && this.acaoDoBotao[i]) acoes.push(this.acaoDoBotao[i])
      this.antes[i] = b.pressed
    })
    if ((m && this.mexeu(cmd)) || (!m && cmd.volante !== 0) || cmd.gas > 0 || cmd.freio > 0 || cmd.mao || cmd.embreagem || acoes.length) this.ativo = true
    return { cmd, acoes }
  }

  private lidoEm = 0
  private giroSuave: number | null = null

  /** O volante parado num ângulo (mal centrado) não conta como mexer: só se andou 3° desde o último. */
  private giroAntes: number | null = null
  private mexeu(cmd: Analogico) {
    const g = cmd.real?.giro ?? 0, a = this.giroAntes
    this.giroAntes = g
    return a !== null && Math.abs(g - a) > 0.05
  }

  /**
   * Vibra o controle (batida 0..1 e raspagem 0..1, de forcaDaBatida e forcaDaRaspa).
   * Onde o navegador ou o controle não vibram, não faz nada.
   */
  vibrar(batida: number, raspa: number) {
    const v = vibracao(batida, raspa), a = this.pad?.vibrationActuator
    if (!v || !a) return
    const agora = performance.now()
    if (batida <= 0.002 && agora < this.zumbe - 40) return // o zumbido ainda está tocando
    this.zumbe = agora + v.ms
    a.playEffect("dual-rumble", { duration: v.ms, strongMagnitude: v.forte, weakMagnitude: v.fraco }).catch(() => { /* controle sem vibração */ })
  }
}
