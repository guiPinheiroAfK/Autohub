// AutoDash V4 — controle (Gamepad API do navegador, sem dependência).
//
// No teclado todo comando é 0 ou 1 e a rampa adivinha a dose; com o analógico e os
// gatilhos o jogador dosa volante, gás e freio de verdade. Mapeamento "standard" do
// navegador (Xbox, PlayStation e a maioria dos genéricos):
//   analógico esquerdo: volante · RT/R2: gás · LT/L2: freio · A/✕: freio de mão · B/○: embreagem
//   RB/R1 sobe marcha · LB/L1 reduz (liga o câmbio sequencial)
//   Start/Options: pausa · Y/△: volta para a pista · X/□: câmera · Back/Share: recomeça

export interface Analogico { volante: number; gas: number; freio: number; mao: boolean; embreagem?: boolean }

export type AcaoPad = "pausa" | "resgate" | "camera" | "recomeca" | "sobe" | "reduz"

export const PAD = {
  zonaMorta: 0.08,   // analógico parado nunca está em zero
  curva: 1.6,        // expoente do volante: mais fino perto do centro
  gatilho: 0.04,     // gatilho solto às vezes fica em 0,01–0,03
}

const BOTAO_ACAO: Record<number, AcaoPad> = { 9: "pausa", 3: "resgate", 2: "camera", 8: "recomeca", 5: "sobe", 4: "reduz" }

/** Leitura de um eixo com zona morta, reescalado para começar do zero depois dela. */
export function eixo(v: number, zona = PAD.zonaMorta): number {
  const a = Math.abs(v)
  if (a <= zona) return 0
  return Math.sign(v) * Math.min(1, (a - zona) / (1 - zona))
}

/** Converte o estado cru de um controle no comando analógico (volante > 0 à esquerda). */
export function converter(eixos: readonly number[], botoes: readonly { value: number; pressed: boolean }[]): Analogico {
  const x = eixo(eixos[0] ?? 0)
  const volante = -Math.sign(x) * Math.pow(Math.abs(x), PAD.curva) // analógico para a esquerda é x < 0
  const g = (i: number) => { const v = botoes[i]?.value ?? 0; return v > PAD.gatilho ? v : 0 }
  return { volante, gas: g(7), freio: g(6), mao: !!botoes[0]?.pressed, embreagem: !!botoes[1]?.pressed }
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

  ler(): { cmd: Analogico | null; acoes: AcaoPad[] } {
    const pads = typeof navigator !== "undefined" && navigator.getGamepads ? navigator.getGamepads() : []
    const p = Array.from(pads).find((g) => g && g.connected)
    this.pad = p ?? null
    if (!p) return { cmd: null, acoes: [] }
    const cmd = converter(p.axes, p.buttons)
    const acoes: AcaoPad[] = []
    p.buttons.forEach((b, i) => {
      if (b.pressed && !this.antes[i] && BOTAO_ACAO[i]) acoes.push(BOTAO_ACAO[i])
      this.antes[i] = b.pressed
    })
    if (cmd.volante !== 0 || cmd.gas > 0 || cmd.freio > 0 || cmd.mao) this.ativo = true
    return { cmd, acoes }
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
