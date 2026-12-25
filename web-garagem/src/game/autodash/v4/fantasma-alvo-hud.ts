// AutoDash V4 — o HUD do contra o relógio da carreira (fantasma-alvo.ts), na escala do HUD de
// sempre (960×540) e no lugar do placar do Drift: a volta n de N, o alvo e a diferença para o
// fantasma dele; no fim, o placar com a melhor volta, a medalha e se bateu o alvo.
import { type ProvaRelogio, bateuOAlvo, melhorDoRelogio, voltaDoRelogio } from "./fantasma-alvo"
import type { Medalha } from "./medalhas"

const volta = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(3).padStart(6, "0").replace(".", ",")}`
const dif = (s: number) => `${s > 0 ? "+" : "−"}${Math.abs(s).toFixed(2).replace(".", ",")}`
const NOME_MEDALHA: Record<Medalha, string> = { ouro: "OURO", prata: "PRATA", bronze: "BRONZE" }
const COR_MEDALHA: Record<Medalha, string> = { ouro: "#facc15", prata: "#e5e7eb", bronze: "#d97706" }

export interface EstadoRelogio {
  r: ProvaRelogio
  /** Diferença para o fantasma do alvo agora (s, > 0 = atrás), ou null. */
  delta: number | null
  /** A medalha da melhor volta da prova (medalhas.ts metas). */
  medalha: Medalha | null
  /** A última linha do placar final (vazia no toque, que tem botão). */
  rodape: string
  /** Quanto cada medalha paga agora (prova.ts premioRelogio), ou sem ele fora da carreira. */
  premio?: Readonly<Record<Medalha | "sem", number>>
}

/**
 * O prêmio de cada medalha menos o que uma tentativa de antes da mesma prova já pagou (`pago`):
 * os valores da prova são contados do começo dela, e a carreira só paga a melhora.
 */
export function descontarPago(premio: Readonly<Record<Medalha | "sem", number>> | undefined, pago: Medalha | "sem" | null) {
  if (!premio || pago === null) return premio
  const ja = premio[pago], menos = (v: number) => Math.max(0, v - ja)
  return { ouro: menos(premio.ouro), prata: menos(premio.prata), bronze: menos(premio.bronze), sem: menos(premio.sem) }
}

const reais = (v: number) => `R$ ${v.toLocaleString("pt-BR")}`

/** A linha do prêmio no placar: o que esta medalha pagou, ou o que o ouro ainda paga. */
export function linhaDoPremio(medalha: Medalha | null, premio: Readonly<Record<Medalha | "sem", number>> | undefined): string {
  if (!premio) return "A medalha decide o prêmio: ouro paga tudo"
  const ganhou = premio[medalha ?? "sem"], ouro = premio.ouro
  const resto = medalha !== "ouro" && ouro > ganhou ? ` · o ouro paga ${reais(ouro)}` : ""
  return ganhou > 0 ? `Prêmio: ${reais(ganhou)}${resto}` : `Esse prêmio você já recebeu${resto}`
}

export function desenharRelogio(x: CanvasRenderingContext2D, W: number, H: number, e: EstadoRelogio) {
  const s = H / 540, L = W / s, r = e.r
  x.save(); x.scale(s, s)
  x.textAlign = "center"; x.textBaseline = "alphabetic"
  x.shadowColor = "rgba(0,0,0,.7)"; x.shadowBlur = 6
  if (!r.fim) {
    const y = 104
    x.font = "bold 11px system-ui"; x.fillStyle = "#e5e7eb"
    x.fillText(`CONTRA O RELÓGIO · VOLTA ${voltaDoRelogio(r)}/${r.voltas}${r.alvo !== null ? ` · ALVO ${volta(r.alvo)}` : ""}`, L / 2, y)
    if (e.delta !== null) {
      x.font = "bold 20px ui-monospace, monospace"; x.fillStyle = e.delta <= 0 ? "#4ade80" : "#f87171"
      x.fillText(`${dif(e.delta)} ${e.delta <= 0 ? "à frente do alvo" : "atrás do alvo"}`, L / 2, y + 24)
    }
  } else placarFinal(x, L, e)
  x.restore()
}

function placarFinal(x: CanvasRenderingContext2D, L: number, e: EstadoRelogio) {
  const r = e.r, w = 380, h = 200, px = L / 2 - w / 2, py = 180
  const melhor = melhorDoRelogio(r), bateu = bateuOAlvo(r)
  x.shadowBlur = 0
  x.fillStyle = "rgba(0,0,0,.72)"; x.fillRect(px, py, w, h)
  x.fillStyle = bateu ? "#4ade80" : "#38bdf8"; x.fillRect(px, py, w, 3)
  x.textAlign = "center"; x.fillStyle = bateu ? "#4ade80" : "#fff"; x.font = "bold 18px system-ui"
  x.fillText(bateu ? "BATEU O ALVO!" : r.alvo !== null ? "NÃO BATEU O ALVO" : "FIM DO CONTRA O RELÓGIO", L / 2, py + 30)
  x.font = "bold 36px ui-monospace, monospace"; x.fillStyle = "#fff"
  x.fillText(melhor !== null ? volta(melhor) : "sem volta válida", L / 2, py + 72)
  x.font = "bold 14px system-ui"; x.fillStyle = e.medalha ? COR_MEDALHA[e.medalha] : "rgba(229,231,235,.7)"
  x.fillText(e.medalha ? `MEDALHA DE ${NOME_MEDALHA[e.medalha]}` : "SEM MEDALHA", L / 2, py + 96)
  x.font = "13px system-ui"; x.fillStyle = "#e5e7eb"
  if (r.alvo !== null) x.fillText(`Alvo (ouro): ${volta(r.alvo)}${melhor !== null ? ` · você: ${dif(melhor - r.alvo)} s` : ""}`, L / 2, py + 120)
  x.fillText(r.feitas.map((t, k) => `${k + 1}ª ${t === null ? "inválida" : volta(t)}`).join(" · "), L / 2, py + 140)
  x.fillStyle = "rgba(229,231,235,.75)"; x.font = "12px system-ui"
  x.fillText(linhaDoPremio(e.medalha, e.premio), L / 2, py + 160)
  x.fillText(e.rodape, L / 2, py + 186)
}
