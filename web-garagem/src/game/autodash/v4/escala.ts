// AutoDash V4 — escala automática: o que fazer quando o quadro pesa.
//
// Até 05/12 a escala olhava só `custo` (o tempo de CPU de desenhar), que acaba antes de
// a placa de vídeo terminar: presa na GPU ela não agia, e presa na CPU baixava a
// resolução até 0,5 sem ganhar quadro nenhum (estudos-v5/04-otimizacao.md, seção 5).
// Agora o sinal é o intervalo entre quadros (o que quem joga sente), e `custo` só diz
// quem está apertando: se é a CPU, baixar a resolução não ajuda, então o retrovisor (um
// terço do desenho) é que sai; se é a GPU, a resolução cai um degrau, nunca abaixo de 0,6.
//
// Para subir de volta basta o intervalo calmo, mesmo com a CPU ocupada (29/12): num monitor de
// 144 Hz o quadro é curto e a CPU sempre passa da metade dele, então um tranco no carregamento
// da pista deixava a resolução baixa a corrida inteira (o "parece 480p" do dono). Subir a
// resolução só pesa na placa; se pesar, ela desce de novo e o degrau fica marcado.
//
// Num monitor de 60 Hz o intervalo fica em 16,7 ms mesmo com folga, então "pesado" só
// conta abaixo de 50 fps, e para subir a resolução é preciso várias janelas calmas
// seguidas (mais ainda para voltar ao degrau que já pesou: assim não fica subindo e
// descendo).

export const ESCALA = {
  janela: 60,      // quadros por decisão
  pesado: 20,      // ms de intervalo (mediana) acima disto = abaixo de 50 fps
  folga: 17.5,     // ms: no limite de 60 Hz ou melhor
  cpuAlta: 0.5,    // `custo` acima desta fração do intervalo = a CPU é que aperta
  piso: 0.6,
  passo: 0.1,
  calma: 4,        // janelas calmas para subir um degrau
  calmaNoTeto: 30, // ... para voltar ao degrau que já pesou
  carregando: 3000, // ms depois de montar a pista (ou os rivais) em que nenhuma janela decide
}

export interface EstadoEscala {
  escala: number
  calmas: number
  /** Menor escala que já pesou (1,01 = nenhuma). */
  pesou: number
}

export const novaEscala = (): EstadoEscala => ({ escala: 1, calmas: 0, pesou: 1.01 })

export interface Janela {
  intervalo: number // mediana do intervalo entre quadros (ms)
  custo: number     // média do tempo de CPU de desenhar (ms)
  retrovisor: boolean
  /** O automático ainda pode desligar o retrovisor (só uma vez; a tecla 1 manda). */
  podeDesligarRetro: boolean
}

export interface Decisao { escala: number; desligarRetro: boolean }

const degrau = (x: number) => Math.round(x * 10) / 10

/** Decide a próxima escala (e se o retrovisor sai) depois de uma janela. Muda `e`. */
export function decidirEscala(e: EstadoEscala, j: Janela): Decisao {
  const pesado = j.intervalo > ESCALA.pesado
  const cpu = j.custo >= ESCALA.cpuAlta * j.intervalo
  if (pesado) {
    e.calmas = 0
    if (cpu) return { escala: e.escala, desligarRetro: j.retrovisor && j.podeDesligarRetro }
    e.pesou = Math.min(e.pesou, e.escala)
    e.escala = Math.max(ESCALA.piso, degrau(e.escala - ESCALA.passo))
    return { escala: e.escala, desligarRetro: false }
  }
  if (e.escala < 1 && j.intervalo <= ESCALA.folga) {
    e.calmas++
    const alvo = Math.min(1, degrau(e.escala + ESCALA.passo))
    if (e.calmas >= (alvo >= e.pesou ? ESCALA.calmaNoTeto : ESCALA.calma)) {
      e.escala = alvo
      e.calmas = 0
      if (alvo >= e.pesou) e.pesou = 1.01 // tentou de novo: se pesar, marca outra vez
    }
  } else e.calmas = 0
  return { escala: e.escala, desligarRetro: false }
}
