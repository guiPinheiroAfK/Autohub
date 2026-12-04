// AutoDash V4 — controle (Gamepad API do navegador, sem dependência).
//
// No teclado todo comando é 0 ou 1 e a rampa adivinha a dose; com o analógico e os
// gatilhos o jogador dosa volante, gás e freio de verdade. Mapeamento "standard" do
// navegador (Xbox, PlayStation e a maioria dos genéricos):
//   analógico esquerdo: volante · RT/R2: gás · LT/L2: freio · A/✕: freio de mão
//   RB/R1 sobe marcha · LB/L1 reduz (liga o câmbio sequencial)
//   Start/Options: pausa · Y/△: volta para a pista · X/□: câmera · Back/Share: recomeça

export interface Analogico { volante: number; gas: number; freio: number; mao: boolean }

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
  return { volante, gas: g(7), freio: g(6), mao: !!botoes[0]?.pressed }
}

/** Lê o primeiro controle conectado e as ações apertadas agora (só a borda de descida). */
export class LeitorPad {
  private antes: boolean[] = []
  ativo = false // algum controle mexeu nesta sessão: o HUD mostra que ele vale

  ler(): { cmd: Analogico | null; acoes: AcaoPad[] } {
    const pads = typeof navigator !== "undefined" && navigator.getGamepads ? navigator.getGamepads() : []
    const p = Array.from(pads).find((g) => g && g.connected)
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
}
