// AutoDash V4 — HUD da corrida (corrida.ts), por cima do HUD de sempre e na mesma escala
// (960×540): a classificação (volta n/2 e a melhor), a grade (em que casa larga), a corrida
// (volta n/N, posição e a penalidade de corte) e a classificação final na bandeirada.
import { COR } from "./acessivel"
import { CORRIDA, type Corrida, type Resultado, restaClass, tempoCorrida } from "./corrida"
import { noCanto } from "./hud-zoom"

export interface EstadoCorrida {
  corrida: Corrida
  /** Celular deitado: os blocos crescem a partir do alto no meio (hud-zoom.ts). */
  zoom?: number
  /**
   * HUD enxuto do toque (hud-zoom.ts hudCompacto): a posição, a volta e a penalidade vão para a
   * faixa do alto (hud.ts); aqui ficam só a bandeira e, antes da largada, uma linha do que vem.
   */
  compacto?: boolean
  t: number
  /** Há um aviso no mesmo lugar (hud.ts): a grade espera ele sair. */
  comAviso: boolean
  /** Antes de cruzar a linha a primeira vez (a volta de saída da classificação). */
  foraDaLinha: boolean
  volta: number
  posicao: number
  total: number
  /** s de penalidade somados até agora. */
  penal: number
  /** A bandeira que o fiscal mostra agora (bandeiras.ts), ou nenhuma. */
  bandeira?: BandeiraNaTela | null
  resultado: Resultado[] | null
  /** A última linha do resultado: o que Enter e Esc fazem. */
  rodape: string
}

export function desenharCorrida(x: CanvasRenderingContext2D, W: number, H: number, e: EstadoCorrida) {
  const s = H / 540, L = W / s, c = e.corrida
  x.save(); x.scale(s, s)
  x.textAlign = "center"; x.textBaseline = "alphabetic"
  x.shadowColor = "rgba(0,0,0,.7)"; x.shadowBlur = 6
  // logo abaixo do retrovisor (que ocupa o alto do meio até ~78)
  const y = 106
  x.save(); noCanto(x, L / 2, 80, e.zoom)
  if (e.compacto) {
    // uma linha, miúda, logo abaixo da faixa dos botões do alto
    x.font = "bold 13px system-ui"
    if (c.fase === "classificacao") {
      const resta = restaClass(c, e.t)
      x.fillStyle = "#c4b5fd"
      x.fillText(`CLASSIFICAÇÃO · ${e.foraDaLinha || resta === null ? "VOLTA DE SAÍDA" : resta > 0 ? `${Math.floor(resta / 60)}:${String(Math.floor(resta % 60)).padStart(2, "0")}` : "ÚLTIMA VOLTA"}`, L / 2, 92)
    } else if (c.fase === "grade" && !e.comAviso) {
      x.fillStyle = "#fde047"
      x.fillText(`LARGA EM P${c.grade.findIndex((g) => g.eu) + 1} DE ${c.grade.length} · ${c.voltas} VOLTAS`, L / 2, 92)
    } else if (c.fase === "corrida" && e.bandeira) bandeira(x, L / 2 - 20, 80, e.bandeira, e.t)
  } else if (c.fase === "classificacao") {
    x.font = "bold 12px system-ui"; x.fillStyle = "#c4b5fd"
    x.fillText("CLASSIFICAÇÃO", L / 2, y - 8)
    x.font = "bold 22px system-ui"; x.fillStyle = "#fff"
    // o relógio da sessão; acabado, a volta aberta é a última
    const resta = restaClass(c, e.t)
    x.fillText(e.foraDaLinha || resta === null ? "VOLTA DE SAÍDA" : resta > 0 ? `${Math.floor(resta / 60)}:${String(Math.floor(resta % 60)).padStart(2, "0")}` : "ÚLTIMA VOLTA", L / 2, y + 16)
    x.font = "12px system-ui"; x.fillStyle = "#e5e7eb"
    x.fillText(c.melhorClass === null ? "a melhor volta válida decide a sua casa na grade" : `melhor ${tempoCorrida(c.melhorClass)}`, L / 2, y + 34)
  } else if (c.fase === "grade" && !e.comAviso) {
    const casa = c.grade.findIndex((g) => g.eu)
    x.font = "bold 22px system-ui"; x.fillStyle = "#fde047"
    x.fillText(`LARGA EM P${casa + 1} DE ${c.grade.length}`, L / 2, y + 16)
    x.font = "12px system-ui"; x.fillStyle = "#e5e7eb"
    x.fillText(c.base ? `começa na ${c.base + 1}ª de ${c.voltas + c.base} voltas, com o pneu gasto · cada corte ou limite soma ${CORRIDA.penalidade} s` : `${c.voltas} voltas · cada corte ou passada do limite soma ${CORRIDA.penalidade} s`, L / 2, y + 34)
  } else if (c.fase === "corrida") {
    x.font = "bold 30px ui-monospace, monospace"; x.fillStyle = "#fde047"
    x.fillText(`P${e.posicao}`, L / 2 - 60, y + 18)
    x.fillStyle = "#fff"
    x.fillText(`${e.volta + c.base}/${c.voltas + c.base}`, L / 2 + 50, y + 18)
    x.font = "bold 10px system-ui"; x.fillStyle = "#e5e7eb"
    x.fillText(`DE ${e.total}`, L / 2 - 60, y + 32); x.fillText(e.volta === c.voltas ? "ÚLTIMA VOLTA" : "VOLTA", L / 2 + 50, y + 32)
    if (e.penal > 0) { x.font = "bold 13px system-ui"; x.fillStyle = COR.ruim; x.fillText(`+${e.penal} s de penalidade`, L / 2, y + 52) }
    if (e.bandeira) bandeira(x, L / 2 - 165, y - 6, e.bandeira, e.t)
  }
  x.restore()
  x.save(); noCanto(x, L / 2, 270, e.zoom)
  if (e.resultado) final(x, L, c, e.resultado, e.rodape)
  x.restore()
  x.restore()
}

export type BandeiraNaTela = "amarela" | "verde" | "azul" | "pretaBranca" | "safety" | "relargada"

/**
 * Só a bandeira, no mesmo lugar da corrida: nas voltas livres com rivais não há P nem volta
 * para mostrar, mas as bandeiras valem (dono, 19/12: "não vi nada das bandeiras").
 */
export function desenharBandeira(x: CanvasRenderingContext2D, W: number, H: number, b: BandeiraNaTela, t: number, zoom?: number, compacto?: boolean) {
  const s = H / 540, L = W / s
  x.save(); x.scale(s, s); noCanto(x, L / 2, 80, zoom)
  // no enxuto, no meio do alto (à esquerda ela caía em cima da faixa da posição e do tempo)
  if (compacto) bandeira(x, L / 2 - 20, 80, b, t)
  else bandeira(x, L / 2 - 165, 100, b, t)
  x.restore()
}

const BANDEIRA: Record<BandeiraNaTela, { rotulo: string; dica: string }> = {
  amarela: { rotulo: "AMARELA", dica: "não ultrapasse" },
  verde: { rotulo: "VERDE", dica: "pista livre" },
  azul: { rotulo: "AZUL", dica: "deixe passar" },
  pretaBranca: { rotulo: "ADVERTÊNCIA", dica: `a próxima soma ${CORRIDA.penalidade} s` },
  safety: { rotulo: "SAFETY CAR", dica: "em fila, não ultrapasse" },
  relargada: { rotulo: "RELARGADA", dica: "só depois da linha" },
}

/** A bandeira tremulando à esquerda do P e da volta (a ponta de cima em (px, py)), com o que ela pede embaixo. */
function bandeira(x: CanvasRenderingContext2D, px: number, py: number, b: BandeiraNaTela, t: number) {
  const w = 40, h = 26, n = 8
  x.save(); x.shadowBlur = 0
  x.fillStyle = "#d4d4d8"; x.fillRect(px - 3, py - 2, 3, h + 14) // o mastro
  // tremula: cada faixa vertical sobe e desce um pouco, em onda
  for (let i = 0; i < n; i++) {
    const dx = i * w / n, dy = Math.sin(t * 9 - i * 0.8) * 2 * (i / n)
    const cor = (yy: number) => {
      if (b === "amarela" || b === "relargada") return "#facc15"
      // o safety car: a amarela com as letras SC por cima (desenhadas depois)
      if (b === "safety") return "#facc15"
      if (b === "verde") return "#22c55e"
      if (b === "azul") return "#2563eb"
      // preta e branca na diagonal: o triângulo de cima à esquerda é branco
      return dx / w + yy / h < 1 ? "#f8fafc" : "#0a0a0a"
    }
    if (b === "pretaBranca") for (let k = 0; k < 4; k++) { x.fillStyle = cor((k + 0.5) * h / 4); x.fillRect(px + dx, py + dy + k * h / 4, w / n + 0.5, h / 4 + 0.5) }
    else { x.fillStyle = cor(0); x.fillRect(px + dx, py + dy, w / n + 0.5, h) }
  }
  if (b === "safety" || b === "relargada") {
    x.textAlign = "center"; x.font = "bold 13px system-ui"; x.fillStyle = "#111"
    x.fillText(b === "safety" ? "SC" : "SC↓", px + w / 2, py + h / 2 + 5)
  }
  x.textAlign = "center"; x.shadowColor = "rgba(0,0,0,.8)"; x.shadowBlur = 4
  x.font = "bold 10px system-ui"; x.fillStyle = "#fff"; x.fillText(BANDEIRA[b].rotulo, px + w / 2, py + h + 14)
  x.font = "9px system-ui"; x.fillStyle = "#e5e7eb"; x.fillText(BANDEIRA[b].dica, px + w / 2, py + h + 25)
  x.restore()
}

function final(x: CanvasRenderingContext2D, L: number, c: Corrida, r: Resultado[], rodape: string) {
  const linhas = r.length, w = 380, h = 92 + linhas * 19, px = L / 2 - w / 2, py = Math.max(96, 270 - h / 2)
  const pos = r.findIndex((q) => q.eu) + 1, largou = c.grade.findIndex((g) => g.eu) + 1
  x.shadowBlur = 0
  x.fillStyle = "rgba(0,0,0,.78)"; x.fillRect(px, py, w, h)
  // faixa xadrez em cima
  for (let k = 0; k < w / 8; k++) for (const f of [0, 1]) { x.fillStyle = (k + f) % 2 ? "#fff" : "#111"; x.fillRect(px + k * 8, py + f * 4, 8, 4) }
  x.textAlign = "center"; x.font = "bold 18px system-ui"; x.fillStyle = pos === 1 ? COR.bom : "#fff"
  const fora = r.find((q) => q.eu)?.abandonou
  x.fillText(fora ? "ABANDONOU · carro destruído" : pos === 1 ? "VITÓRIA!" : `P${pos} DE ${linhas}`, L / 2, py + 32)
  x.font = "12px system-ui"; x.fillStyle = "#e5e7eb"
  const ganhou = largou - pos
  x.fillText(`largou em P${largou}${ganhou > 0 ? ` · ganhou ${ganhou} posiç${ganhou === 1 ? "ão" : "ões"}` : ganhou < 0 ? ` · perdeu ${-ganhou}` : ""}`, L / 2, py + 50)
  const vencedor = r[0].tempo
  x.font = "13px ui-monospace, monospace"
  r.forEach((q, k) => {
    const yy = py + 74 + k * 19
    if (q.eu) { x.fillStyle = "rgba(250,204,21,.18)"; x.fillRect(px + 10, yy - 13, w - 20, 18) }
    x.fillStyle = q.eu ? "#fde047" : "#e5e7eb"
    x.textAlign = "left"; x.fillText(`${k + 1}`.padStart(2, " ") + `  ${q.nome}`, px + 20, yy)
    x.textAlign = "right"
    if (q.abandonou) { x.fillText("ABANDONOU", px + w - 20, yy); return }
    const dif = k ? `+${(q.tempo - vencedor).toFixed(2).replace(".", ",")}` : tempoCorrida(q.tempo)
    x.fillText(`${q.estimado ? "~" : ""}${dif}${q.penal ? ` (+${q.penal}s)` : ""}`, px + w - 20, yy)
  })
  x.textAlign = "center"; x.fillStyle = "rgba(229,231,235,.75)"; x.font = "12px system-ui"
  x.fillText(rodape, L / 2, py + h - 10)
}
