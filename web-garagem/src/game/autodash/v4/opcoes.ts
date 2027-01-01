// AutoDash V4 — opções do aparelho (12/12): como virar no celular, o tamanho dos botões, a
// vibração e os volumes. Guardadas no navegador; o lobby, a pausa e os botões de toque leem daqui.
import type { EstiloReflexo } from "./espelho3d"
import { gravar, ler } from "./salvos"
import { JEITOS_DOS_RIVAIS, JEITO_DOS_RIVAIS_PADRAO, type JeitoDosRivais } from "./disputa"
import { type EscolhaGrafico, nivelDe } from "./graficos"

/** Como se vira no toque: os botões ◀ ▶, um volante que o dedo arrasta ou inclinando o celular. */
export type DirecaoToque = "botoes" | "volante" | "inclinar"
export type TamanhoToque = "pequeno" | "normal" | "grande"
/**
 * Gráficos (dono, 28/12: o controle de gráficos; antes, pacote 2 do celular, "leve"/"completo"):
 * Baixo, Médio ou Alto (a tabela é graficos.ts `NIVEIS`), ou "auto", que escolhe pelo aparelho
 * (graficos.ts `detectarNivel`). O Baixo é o "leve" de antes: sem retrovisor (desenhar o espelho é
 * a cena de novo, um terço do quadro: estudo 04-otimizacao.md), um terço da torcida, HUD sem
 * sombra no texto (a sombra borrada é o mais caro do canvas 2D no celular), 1 pixel por pixel de
 * tela e sem pós-processo. O guardado de antes vira: "leve" → "baixo", "completo" → "alto".
 */
export type Graficos = EscolhaGrafico

export interface Opcoes {
  direcao: DirecaoToque
  tamanho: TamanhoToque
  vibrar: boolean
  graficos: Graficos
  /** Os quadros por segundo no canto (a tecla 9 também liga; no celular não há tecla). */
  fps: boolean
  /** O asfalto molhado espelhando a pista no Alto (espelho3d.ts `ESTILOS_REFLEXO`; dono, 30/12). */
  reflexo: EstiloReflexo
  /**
   * A nitidez (dono, 30/12): "nativa" desenha nos pixels de verdade da tela (com o Windows em 125%,
   * 1,25 × 1,25 = 1,56 vezes os pixels); "leve", 1 pixel por pixel do Windows, ~2 ms a menos no F4.
   */
  nitidez: "nativa" | "leve"
  /**
   * O retrovisor (dono, 30/12): "sempre" na tela, ou "tab", que aparece só depois de olhar para trás
   * (o Tab), por `retroSegundos` (5..30), e some de novo; a tecla 1 e a pausa seguem ligando e desligando.
   */
  retroModo: "sempre" | "tab"; retroSegundos: number
  /** Imagens por segundo do retrovisor (dono, 31/12): 30, 60, 90, 120 ou 0 (livre: todo quadro do jogo). */
  retroQps: number
  /**
   * Sensibilidade (pacote 3, dono 20/12: "controle de sensibilidade"). `sensibilidade`: quão
   * rápido o volante vira nas teclas e nas setas do toque e quanto o dedo ou o celular precisa
   * virar (1 = como sempre). `zonaMorta` e `curva`: o analógico do controle (curva > 1 = mais
   * fino perto do centro). `gatilho`: a curva dos gatilhos (> 1 = mais fino no começo).
   */
  sensibilidade: number; zonaMorta: number; curva: number; gatilho: number
  /**
   * Acessibilidade (pacote 3, acessivel.ts): câmera calma (sem tremida, sem inclinar e sem abrir
   * a visão com a velocidade), letras do HUD com contorno, cores para daltônico e os sons
   * importantes escritos na tela.
   */
  calma: boolean; contraste: boolean; daltonico: boolean; legendas: boolean
  /** 0..1 */
  geral: number; motor: number; efeitos: number
  /** A música do lobby e da abertura (dono, 26/12: "tinha que poder abaixar o volume da música"), 0..1, × o geral. */
  musica: number
  /**
   * Modo desenvolvedor (dono, 01/01): libera as ferramentas de teste (medidor F4, barra do tour F6,
   * bancada F7, vitrine F8, demonstração do bot F9, o tour das novidades e as páginas de estudo).
   * Ligado, o online fica bloqueado. O contador de FPS não é disso: é uma opção de todo mundo.
   */
  dev: boolean
}

/** As escolhas de imagens por segundo do retrovisor (0: livre, todo quadro do jogo). */
export const QPS_RETRO: readonly number[] = [30, 60, 90, 120, 0]

export const OPCOES_PADRAO: Opcoes = { direcao: "botoes", tamanho: "normal", vibrar: true, graficos: "auto", fps: false, reflexo: "bonito", nitidez: "nativa", retroModo: "sempre", retroSegundos: 15, retroQps: 30, sensibilidade: 1, zonaMorta: 0.08, curva: 1.6, gatilho: 1, calma: false, contraste: false, daltonico: false, legendas: false, geral: 1, motor: 1, efeitos: 1, musica: 1, dev: false }
export const ESCALA_TOQUE: Record<TamanhoToque, number> = { pequeno: 0.85, normal: 1, grande: 1.18 }
export const CHAVE_OPCOES = "autodash_v4_opcoes"

const volume = (v: unknown, padrao: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : padrao)
const entre = (v: unknown, padrao: number, [min, max]: readonly [number, number]) => (typeof v === "number" && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : padrao)

/** Os segundos do retrovisor depois do Tab (`retroModo` "tab"). */
export const FAIXA_RETRO = [5, 30] as const

/** Até onde vai cada ajuste de sensibilidade (as faixas do menu). */
export const FAIXA_SENSIBILIDADE = { sensibilidade: [0.5, 1.6], zonaMorta: [0.02, 0.25], curva: [1, 2.4], gatilho: [0.6, 2] } as const

/** O guardado de gráficos (com o de antes de 28/12 migrado); estranho ou nenhum, "auto". */
export function lerGraficos(v: unknown): Graficos {
  if (v === "leve") return "baixo"
  if (v === "completo") return "alto"
  return v === "baixo" || v === "medio" || v === "alto" ? v : "auto"
}

export function lerOpcoes(txt: string | null = ler(CHAVE_OPCOES)): Opcoes {
  const p = OPCOES_PADRAO
  try {
    const o = JSON.parse(txt ?? "null") as Partial<Opcoes> | null
    if (!o || typeof o !== "object") return { ...p }
    return {
      direcao: o.direcao === "volante" || o.direcao === "inclinar" ? o.direcao : "botoes",
      tamanho: o.tamanho === "pequeno" || o.tamanho === "grande" ? o.tamanho : "normal",
      vibrar: o.vibrar !== false,
      graficos: lerGraficos(o.graficos),
      fps: o.fps === true,
      reflexo: o.reflexo === "leve" || o.reflexo === "desligado" ? o.reflexo : "bonito",
      nitidez: o.nitidez === "leve" ? "leve" : "nativa",
      retroModo: o.retroModo === "tab" ? "tab" : "sempre", retroSegundos: Math.round(entre(o.retroSegundos, p.retroSegundos, FAIXA_RETRO)),
      retroQps: QPS_RETRO.includes(o.retroQps as number) ? o.retroQps as number : p.retroQps,
      calma: o.calma === true, contraste: o.contraste === true, daltonico: o.daltonico === true, legendas: o.legendas === true,
      sensibilidade: entre(o.sensibilidade, p.sensibilidade, FAIXA_SENSIBILIDADE.sensibilidade),
      zonaMorta: entre(o.zonaMorta, p.zonaMorta, FAIXA_SENSIBILIDADE.zonaMorta),
      curva: entre(o.curva, p.curva, FAIXA_SENSIBILIDADE.curva),
      gatilho: entre(o.gatilho, p.gatilho, FAIXA_SENSIBILIDADE.gatilho),
      geral: volume(o.geral, p.geral), motor: volume(o.motor, p.motor), efeitos: volume(o.efeitos, p.efeitos), musica: volume(o.musica, p.musica),
      dev: o.dev === true,
    }
  } catch { return { ...p } }
}
/** O modo desenvolvedor está ligado (opções guardadas)? */
export const modoDev = (): boolean => lerOpcoes().dev

export const gravarOpcoes = (o: Opcoes) => gravar(CHAVE_OPCOES, JSON.stringify(o))

/** O aparelho é de toque (o dedo é o ponteiro principal)? Sem `matchMedia` (testes), não. */
export const aparelhoDeToque = (): boolean => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches

/** Os gráficos leves (o nível Baixo) valem? No "auto", o que graficos.ts detecta no aparelho. */
export const graficosLeves = (o: Pick<Opcoes, "graficos">, toque: boolean): boolean => nivelDe(o, toque) === "baixo"

export const INCLINAR = { morta: 2.5, cheio: 26 } // graus: parado na mão nunca é zero; volante no batente

/**
 * Quantos graus o celular está girado como um volante (> 0 no sentido do relógio), pelos ângulos
 * do `deviceorientation` e por `angulo` (screen.orientation.angle). Usa para onde aponta o "para
 * cima" no plano da tela: funciona com o celular em pé na mão ou quase deitado.
 */
export function giroDoCelular(beta: number, gamma: number, angulo: number): number {
  const b = beta * Math.PI / 180, g = gamma * Math.PI / 180
  const x = -Math.cos(b) * Math.sin(g), y = Math.sin(b) // o "para cima" do mundo nos eixos do aparelho
  if (Math.hypot(x, y) < 0.2) return 0 // deitado na mesa: não há como saber
  const a = ((angulo % 360) + 360) % 360
  const r = a === 90 ? Math.atan2(y, x) : a === 270 ? Math.atan2(-y, -x) : a === 180 ? Math.atan2(x, -y) : Math.atan2(-x, y)
  return r * 180 / Math.PI
}

/**
 * Graus de giro → volante (-1..1, > 0 à esquerda), com zona morta e mais fino perto do centro.
 * Com `sens` maior, chega ao batente girando menos.
 */
export function volanteDoGiro(graus: number, sens = 1): number {
  const a = Math.abs(graus) - INCLINAR.morta
  if (a <= 0) return 0
  return -Math.sign(graus) * Math.min(1, a / ((INCLINAR.cheio - INCLINAR.morta) / sens)) ** 1.25
}

/** Quanto o dedo andou para o lado (px) no volante da tela → volante (> 0 à esquerda). Com `sens` maior, arrasta menos. */
export const volanteDoDedo = (dx: number, curso: number, sens = 1) => -Math.sign(dx) * Math.min(1, Math.abs(dx) / (curso / sens)) ** 1.2

/** px de tela que os botões do canto de baixo à direita ocupam (Toque.tsx): o HUD desvia deles. */
export const larguraDoToque = (o: Opcoes, manual: boolean) => Math.round((206 + (manual ? 62 : 0)) * ESCALA_TOQUE[o.tamanho])

/**
 * Como os rivais disputam (estudo 22; dono, 26/12: "subir o nível da IA"): educados, duros ou
 * sujos (disputa.ts). Opção de corrida, guardada à parte das do aparelho; valor estranho ou
 * nenhum, o padrão ("duros").
 */
export const CHAVE_JEITO_RIVAIS = "autodash_v4_jeito_rivais"
export const lerJeitoDosRivais = (): JeitoDosRivais => {
  const v = ler(CHAVE_JEITO_RIVAIS)
  return JEITOS_DOS_RIVAIS.some((j) => j.id === v) ? v as JeitoDosRivais : JEITO_DOS_RIVAIS_PADRAO
}
export const gravarJeitoDosRivais = (j: JeitoDosRivais) => gravar(CHAVE_JEITO_RIVAIS, j)
