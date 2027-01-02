// AutoDash V4 — os níveis de gráficos (dono, 28/12: "passar sensação de finalizado e profissional,
// não um jogo hiper realista" e "achei muito interessante o controle de gráficos"). Baixo, Médio e
// Alto, e o Automático que escolhe um pelo aparelho. Sem Three aqui: o lobby e as opções leem esta
// tabela sem carregar o 3D.
import { ESCALA } from "./escala"

export type NivelGrafico = "baixo" | "medio" | "alto"
/** O que se guarda nas opções: um nível, ou "auto" (o aparelho decide). */
export type EscolhaGrafico = "auto" | NivelGrafico

export const ORDEM_NIVEIS: readonly NivelGrafico[] = ["baixo", "medio", "alto"]
export const NOME_NIVEL: Record<NivelGrafico, string> = { baixo: "Baixo", medio: "Médio", alto: "Alto" }

export interface ConfigGrafica {
  /** Teto de pixels por pixel de tela (× a escala automática), no toque e no computador. */
  pixel: { toque: number; mesa: number }
  /** Passa pelo acabamento (acabamento.ts): a imagem vai para uma textura e sai com a cor da pista. */
  posProcesso: boolean
  /**
   * Fração da resolução em que a cena 3D é desenhada, no toque e no computador (só com pós-processo):
   * o passe final amplia para a tela inteira com nitidez (acabamento.ts, `NITIDEZ`); o HUD segue na
   * resolução da tela. Em 1 em todos (30/12: a 85% os carros perderam qualidade na abertura e o
   * dono quase não ganhou fps); a bancada (bancada.ts) mede outras frações.
   */
  cena: { toque: number; mesa: number }
  /**
   * Amostras de antisserrilhado da textura do acabamento (sem pós-processo vale o da tela). 0 com
   * pós-processo: o passe final faz FXAA (acabamento.ts). No computador é 0 (30/12, o medidor no
   * PC do dono: o MSAA 4× custava 3,65 ms de placa por quadro na Radeon integrada; o FXAA ~0,3).
   */
  amostras: { toque: number; mesa: number }
  /** Sombra de verdade do sol no jogador e nos 3 rivais mais perto (sombras-reais.ts). */
  sombras: boolean
  /** Oclusão de ambiente na tela (GTAO): escurece os cantos e o pé dos muros. */
  ao: boolean
  /** Desfoque de velocidade radial (desliga com a câmera calma). */
  borrao: boolean
  /** Brilho (bloom) nas luzes fortes das pistas de noite (dono, 28/12: ligado no Alto). */
  bloom: boolean
  /** Lado (px) do cubo do reflexo capturado da cena; 0 = o cubo pintado de 64 px (reflexo.ts). */
  reflexoPx: 0 | 128 | 256
  /** Partículas no lote da fumaça. */
  fumaca: number
  /** Partículas no lote das faíscas (faíscas, pedras, neve, terra e gotas). */
  faiscas: number
  /** Quadriláteros no anel das marcas de pneu. */
  marcas: number
  /** Fração da torcida que aparece (1/3 = um assento a cada três). */
  torcida: number
  /** O retrovisor começa ligado (a tecla 1 e a pausa mandam depois). */
  retrovisor: boolean
  /** Sombra no texto do HUD (o borrado é o mais caro do canvas 2D no celular) e HUD a 2 px por px. */
  hudSombra: boolean
  /** Amostras de ruído para quebrar a repetição do chão (variacao-chao.ts): 1 ou 2. */
  ruidoChao: 1 | 2
  /** O facho do farol vivo: poeira mexendo, e acende na névoa e no túnel de dia (farois3d.ts). */
  farolVivo: boolean
}

/** A tabela dos níveis (PLANO.md, decisão 6). Do Baixo para o Alto nada fica menor. */
export const NIVEIS: Record<NivelGrafico, ConfigGrafica> = {
  baixo: {
    pixel: { toque: 1, mesa: 1 }, cena: { toque: 1, mesa: 1 }, posProcesso: false, amostras: { toque: 0, mesa: 0 },
    sombras: false, ao: false, borrao: false, bloom: false, reflexoPx: 0,
    fumaca: 450, faiscas: 160, marcas: 2400, torcida: 1 / 3,
    retrovisor: false, hudSombra: false, ruidoChao: 1, farolVivo: false,
  },
  medio: {
    pixel: { toque: 1.25, mesa: 1.5 }, cena: { toque: 1, mesa: 1 }, posProcesso: true, amostras: { toque: 2, mesa: 0 },
    sombras: false, ao: false, borrao: false, bloom: false, reflexoPx: 128,
    fumaca: 900, faiscas: 400, marcas: 4000, torcida: 1,
    retrovisor: true, hudSombra: true, ruidoChao: 2, farolVivo: true,
  },
  alto: {
    pixel: { toque: 1.25, mesa: 1.5 }, cena: { toque: 1, mesa: 1 }, posProcesso: true, amostras: { toque: 4, mesa: 0 },
    // sem borrão de velocidade (30/12, o dono: "o motion blur incomoda") e sem oclusão (30/12: 2,2 ms
    // de placa no PC do dono, e a meia resolução com poucas amostras deixava o Alto "picotado"); o
    // código dos dois fica (acabamento.ts, pos-alto.ts)
    sombras: true, ao: false, borrao: false, bloom: true, reflexoPx: 256,
    fumaca: 900, faiscas: 400, marcas: 4000, torcida: 1,
    retrovisor: true, hudSombra: true, ruidoChao: 2, farolVivo: true,
  },
}

/** O que se sabe do aparelho para o Automático. `memoria` em GB (navigator.deviceMemory), quando há. */
export interface Aparelho { toque: boolean; nucleos?: number; memoria?: number; gpu: string }

/** Placas que rodam o jogo, mas não o Alto: as integradas antigas e as de celular. */
// (o "(R)" e o "(TM)" aparecem no nome que o ANGLE devolve: "Intel(R) Iris(R) Xe", "Adreno (TM) 740";
// do Adreno, só a série 7 e a 8 ficam fora)
const GPU_FRACA = /Intel.*(HD|UHD)|Iris(?!(\(R\))? Xe)|Mali|Adreno (\(TM\) )?[1-6]\d\d\b|PowerVR|Apple GPU/i
/** Sem placa de vídeo (o navegador desenha na CPU). */
const SEM_PLACA = /SwiftShader|llvmpipe|Basic Render/i

/** O nível do Automático para o aparelho (PLANO.md, decisão 6). */
export function detectarNivel({ toque, nucleos, memoria, gpu }: Aparelho): NivelGrafico {
  if (SEM_PLACA.test(gpu)) return "baixo"
  const fraca = GPU_FRACA.test(gpu)
  if (!toque) return fraca ? "medio" : "alto"
  // no toque, placa que o navegador esconde ("") conta como fraca: celular errado no Médio pesa mais
  // do que um bom no Baixo
  return (nucleos ?? 0) >= 8 && (memoria === undefined || memoria >= 6) && !fraca && gpu !== "" ? "medio" : "baixo"
}

let gpuGuardada: string | null = null
/**
 * O nome da placa de vídeo (WEBGL_debug_renderer_info), lido uma vez num canvas de 1×1 jogado fora
 * (o contexto é devolvido na hora). "" sem `document` (testes) ou se o navegador esconde.
 */
export function gpuDoAparelho(): string {
  if (gpuGuardada !== null) return gpuGuardada
  gpuGuardada = ""
  if (typeof document === "undefined" || typeof document.createElement !== "function") return gpuGuardada
  try {
    const cv = document.createElement("canvas"); cv.width = cv.height = 1
    const gl = cv.getContext?.("webgl2") as WebGL2RenderingContext | null | undefined
    if (gl && typeof gl.getExtension === "function") {
      const info = gl.getExtension("WEBGL_debug_renderer_info")
      const nome = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
      gpuGuardada = typeof nome === "string" ? nome : ""
      gl.getExtension("WEBGL_lose_context")?.loseContext()
    }
  } catch { gpuGuardada = "" }
  return gpuGuardada
}

/**
 * O teto desta visita: o Automático baixou um nível porque o jogo pesava (não fica guardado: na
 * próxima visita ele tenta de novo). null = sem teto.
 */
let tetoDaVisita: NivelGrafico | null = null
export const baixarNaVisita = (n: NivelGrafico) => { tetoDaVisita = n }
/** Só para os testes: esquece o teto e a placa lida. */
export const esquecerVisita = () => { tetoDaVisita = null; gpuGuardada = null }

const menor = (a: NivelGrafico, b: NivelGrafico) => (ORDEM_NIVEIS.indexOf(a) <= ORDEM_NIVEIS.indexOf(b) ? a : b)

/** O nível que o Automático escolhe neste aparelho agora (com o teto da visita). */
export function nivelDetectado(toque: boolean): NivelGrafico {
  const nav = typeof navigator === "undefined" ? undefined : navigator as Navigator & { deviceMemory?: number }
  const n = detectarNivel({ toque, nucleos: nav?.hardwareConcurrency, memoria: nav?.deviceMemory, gpu: gpuDoAparelho() })
  return tetoDaVisita ? menor(n, tetoDaVisita) : n
}

/** O nível que vale: o escolhido, ou no "auto" o detectado (`detectado`, se já calculado). */
export function nivelDe(o: { graficos: EscolhaGrafico }, toque: boolean, detectado?: NivelGrafico): NivelGrafico {
  return o.graficos === "auto" ? detectado ?? nivelDetectado(toque) : o.graficos
}

/** Um nível abaixo (o Baixo fica no Baixo). */
export const nivelAbaixo = (n: NivelGrafico): NivelGrafico => ORDEM_NIVEIS[Math.max(0, ORDEM_NIVEIS.indexOf(n) - 1)]

/** Janelas pesadas seguidas com a resolução já no piso (escala.ts) para o Automático baixar o nível. */
export const JANELAS_PARA_BAIXAR = 3
/** O Automático baixa um nível? (a resolução já caiu tudo e o quadro segue pesado) */
export const deveBaixarNivel = (janelasPesadasSeguidas: number, escala: number) => janelasPesadasSeguidas >= JANELAS_PARA_BAIXAR && escala <= ESCALA.piso

/**
 * Fim de um ShaderMaterial que escreve a cor "crua" (pensada já em sRGB, sem `colorspace_fragment`):
 * na tela não muda nada (sRGB de volta para sRGB) e na textura linear do acabamento (Médio/Alto)
 * vira linear, senão sairia clara demais depois do passe final. Ponha depois do último
 * `gl_FragColor = ...` (o ShaderMaterial do Three já declara as duas funções).
 */
export const SAIDA_CRUA = /* glsl */ `gl_FragColor = linearToOutputTexel( sRGBTransferEOTF( gl_FragColor ) );`
