// AutoDash V4 — HUD da aula da abertura (aula-abertura.ts), na escala do HUD de sempre (960×540,
// maior no celular). Embaixo do placar da corrida (a posição e a volta): uma faixa fina com a aula
// e quanto o carro está ajudando e, quando a pista pede, a dica de agora em letra grande com os
// comandos do aparelho (tecla, botão do controle ou o da tela, que pisca). Quem faz vê o elogio no
// lugar da dica; quem não faz não vê nada de errado: a dica some quando a hora dela passa.
import { COR } from "./acessivel"
import { type Aula, DICAS, dicaAtual } from "./aula-abertura"
import type { AcaoControle } from "./controles"

export interface DadosDaAula {
  aula: Aula
  t: number
  /** O nome de cada comando no aparelho de agora (jogo-aula.ts nomeDoComando). */
  nome: (a: AcaoControle) => string
  /** Teclado: a dica do Tab embaixo (no toque e no controle há o botão Pular). */
  teclado: boolean
  /** Quanto o HUD cresce (hud-zoom.ts: o celular deitado). */
  zoom: number
  /**
   * HUD enxuto do toque (hud-zoom.ts hudCompacto): a posição e a volta foram para a faixa do alto
   * à esquerda, então a aula sobe para logo abaixo dos botões do alto, mais estreita (entre a faixa
   * e o mapa) e mais baixa; a mensagem do meio (hud.ts) desce para embaixo dela.
   */
  compacto?: boolean
}

const ROTULO: Record<AcaoControle, string> = {
  gas: "acelerar", freio: "frear", esq: "esquerda", dir: "direita", mao: "freio de mão", embreagem: "embreagem", sobe: "subir", reduz: "reduzir",
  hibrido: "híbrido", drs: "DRS", nitro: "nitro", buzina: "buzina", farol: "farol", alerta: "alerta", setaEsq: "seta", setaDir: "seta",
}
const ROSA = "#ff3fbf", CIANO = "#22e2ff"
/**
 * Onde a aula começa: embaixo do placar da corrida (hud-corrida.ts: de 80 a ~140, crescendo em volta
 * do 80 pelo zoom), na escala desta tela (que cresce a partir do 0).
 */
const topo = (zoom: number, z: number) => (80 + 78 * zoom) / z
/** No HUD enxuto: o alto da aula em unidades de tela (abaixo dos botões do alto, ~50 px de tela); a mensagem do meio (hud.ts CENTRO_COMPACTO.comCartao) fica embaixo do cartão. */
const TOPO_COMPACTO = 62

export function desenharAula(x: CanvasRenderingContext2D, W: number, H: number, d: DadosDaAula) {
  const a = d.aula
  if (a.parte !== "aula") return
  const z = Math.min(1.35, d.zoom), s = (H / 540) * z, L = W / s, TOPO = d.compacto ? TOPO_COMPACTO / z : topo(Math.max(1, d.zoom), z)
  x.save(); x.scale(s, s)
  x.textAlign = "center"; x.textBaseline = "alphabetic"
  x.shadowColor = "rgba(0,0,0,.75)"; x.shadowBlur = 6
  const w = Math.min(d.compacto ? 340 : 520, L - 24), px = L / 2 - w / 2
  // a faixa: a aula, as dicas (feitas em ciano, a de agora em rosa) e quanto o carro ajuda
  x.font = "bold 11px system-ui"; x.fillStyle = "#9ff5ff"
  const ajuda = Math.round(100 * Math.max(a.ajuda.volante, a.ajuda.pedais))
  x.fillText(`AULA · 1ª VOLTA · O CARRO AJUDA ${ajuda}%`, L / 2, TOPO)
  const n = DICAS.length, pw = 22, entre = 6, bx0 = L / 2 - (n * pw + (n - 1) * entre) / 2
  x.shadowBlur = 0
  for (let k = 0; k < n; k++) {
    x.fillStyle = k < a.dica ? CIANO : k === a.dica && a.fase !== "espera" ? ROSA : "rgba(255,255,255,.22)"
    x.fillRect(bx0 + k * (pw + entre), TOPO + 6, pw, 3)
  }
  const dc = dicaAtual(a)
  if (dc) {
    const py = TOPO + 16, alto = 92
    const u = Math.min(1, (d.t - a.desde) * 4)
    x.globalAlpha = u
    x.fillStyle = "rgba(6,4,18,.66)"; x.fillRect(px, py, w, alto)
    x.shadowBlur = 6
    if (a.fase === "boa" && dc.boa) {
      x.font = "bold 26px system-ui"; x.fillStyle = COR.bom
      x.fillText(dc.boa, L / 2, py + 56, w - 20)
    } else {
      x.font = "bold 21px system-ui"; x.fillStyle = "#fff"
      x.fillText(dc.titulo, L / 2, py + 26, w - 20)
      x.font = "13px system-ui"; x.fillStyle = "#e5e7eb"
      x.fillText(dc.linha, L / 2, py + 45, w - 20)
      chips(x, dc.acoes, d, L / 2, py + 58)
    }
    x.globalAlpha = 1
  }
  if (d.teclado) {
    x.font = "12px system-ui"; x.fillStyle = "rgba(229,231,235,.7)"; x.shadowBlur = 6
    x.fillText("Tab pula a aula · R volta para a pista · Esc pausa", L / 2, 540 / z - 14)
  }
  x.restore()
}

/** Uma tecla por comando, piscando, com o que ela faz embaixo. */
function chips(x: CanvasRenderingContext2D, acoes: readonly AcaoControle[], d: DadosDaAula, centro: number, cy: number) {
  const pisca = 0.65 + 0.35 * Math.sin(d.t * 6)
  x.font = "bold 14px system-ui"
  const teclas = acoes.map((ac) => d.nome(ac))
  const larg = teclas.map((t) => Math.max(40, x.measureText(t).width + 18))
  x.font = "10px system-ui"
  const cel = acoes.map((ac, k) => Math.max(larg[k], x.measureText(ROTULO[ac]).width + 6))
  let cx = centro - (cel.reduce((t, c) => t + c, 0) + 10 * (acoes.length - 1)) / 2
  for (let k = 0; k < acoes.length; k++) {
    const kw = larg[k], cw = cel[k]
    x.shadowBlur = 0
    x.save(); x.globalAlpha *= pisca
    x.strokeStyle = ROSA; x.lineWidth = 2; x.fillStyle = "rgba(255,63,191,.18)"
    caixa(x, cx + (cw - kw) / 2, cy, kw, 20)
    x.restore()
    x.shadowBlur = 6
    x.font = "bold 14px system-ui"; x.fillStyle = "#fff"
    x.fillText(teclas[k], cx + cw / 2, cy + 15, kw - 4)
    x.font = "10px system-ui"; x.fillStyle = "rgba(229,231,235,.85)"
    x.fillText(ROTULO[acoes[k]], cx + cw / 2, cy + 31)
    cx += cw + 10
  }
}

function caixa(x: CanvasRenderingContext2D, px: number, py: number, w: number, h: number) {
  const r = 5
  x.beginPath()
  x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r)
  x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r)
  x.closePath(); x.fill(); x.stroke()
}
