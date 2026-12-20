// AutoDash V4 — opções do aparelho (12/12): como virar no celular, o tamanho dos botões, a
// vibração e os volumes. Guardadas no navegador; o lobby, a pausa e os botões de toque leem daqui.
import { gravar, ler } from "./salvos"

/** Como se vira no toque: os botões ◀ ▶, um volante que o dedo arrasta ou inclinando o celular. */
export type DirecaoToque = "botoes" | "volante" | "inclinar"
export type TamanhoToque = "pequeno" | "normal" | "grande"
/**
 * Gráficos (pacote 2 do celular): "leve" tira o retrovisor (desenhar o espelho é a cena de novo,
 * um terço do quadro: estudo 04-otimizacao.md), deixa um terço da torcida, desenha o HUD sem
 * sombra no texto (a sombra borrada é o mais caro do canvas 2D no celular) e não passa de 1 pixel
 * por pixel de tela. "auto": leve nas telas de toque, completo no resto.
 */
export type Graficos = "auto" | "completo" | "leve"

export interface Opcoes {
  direcao: DirecaoToque
  tamanho: TamanhoToque
  vibrar: boolean
  graficos: Graficos
  /** Os quadros por segundo no canto (a tecla 9 também liga; no celular não há tecla). */
  fps: boolean
  /** 0..1 */
  geral: number; motor: number; efeitos: number
}

export const OPCOES_PADRAO: Opcoes = { direcao: "botoes", tamanho: "normal", vibrar: true, graficos: "auto", fps: false, geral: 1, motor: 1, efeitos: 1 }
export const ESCALA_TOQUE: Record<TamanhoToque, number> = { pequeno: 0.85, normal: 1, grande: 1.18 }
export const CHAVE_OPCOES = "autodash_v4_opcoes"

const volume = (v: unknown, padrao: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : padrao)

export function lerOpcoes(txt: string | null = ler(CHAVE_OPCOES)): Opcoes {
  const p = OPCOES_PADRAO
  try {
    const o = JSON.parse(txt ?? "null") as Partial<Opcoes> | null
    if (!o || typeof o !== "object") return { ...p }
    return {
      direcao: o.direcao === "volante" || o.direcao === "inclinar" ? o.direcao : "botoes",
      tamanho: o.tamanho === "pequeno" || o.tamanho === "grande" ? o.tamanho : "normal",
      vibrar: o.vibrar !== false,
      graficos: o.graficos === "completo" || o.graficos === "leve" ? o.graficos : "auto",
      fps: o.fps === true,
      geral: volume(o.geral, p.geral), motor: volume(o.motor, p.motor), efeitos: volume(o.efeitos, p.efeitos),
    }
  } catch { return { ...p } }
}
export const gravarOpcoes = (o: Opcoes) => gravar(CHAVE_OPCOES, JSON.stringify(o))

/** O aparelho é de toque (o dedo é o ponteiro principal)? Sem `matchMedia` (testes), não. */
export const aparelhoDeToque = (): boolean => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches

/** Os gráficos leves valem? (no "auto", nas telas de toque) */
export const graficosLeves = (o: Pick<Opcoes, "graficos">, toque: boolean): boolean => o.graficos === "leve" || (o.graficos === "auto" && toque)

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

/** Graus de giro → volante (-1..1, > 0 à esquerda), com zona morta e mais fino perto do centro. */
export function volanteDoGiro(graus: number): number {
  const a = Math.abs(graus) - INCLINAR.morta
  if (a <= 0) return 0
  return -Math.sign(graus) * Math.min(1, a / (INCLINAR.cheio - INCLINAR.morta)) ** 1.25
}

/** Quanto o dedo andou para o lado (px) no volante da tela → volante (> 0 à esquerda). */
export const volanteDoDedo = (dx: number, curso: number) => -Math.sign(dx) * Math.min(1, Math.abs(dx) / curso) ** 1.2

/** px de tela que os botões do canto de baixo à direita ocupam (Toque.tsx): o HUD desvia deles. */
export const larguraDoToque = (o: Opcoes, manual: boolean) => Math.round((206 + (manual ? 62 : 0)) * ESCALA_TOQUE[o.tamanho])
