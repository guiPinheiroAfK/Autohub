// AutoDash V4 — HUD da Arrancada (arrancada.ts), na escala do HUD de sempre (960×540): a
// árvore no alto, a reação e o tempo correndo, as duas faixas até os 402 m e, no fim, o placar
// lado a lado (reação · 60 pés · 201 m · 402 m · km/h).
import { ARRANCADA, type Arrancada, type Corredor, type RecordeArrancada, total } from "./arrancada"

export interface EstadoArrancada {
  a: Arrancada
  recorde: RecordeArrancada | null
  novoRecorde: boolean
  /** Como o rival aparece (ele corre no mesmo carro do jogador). */
  rival: string
}

const seg = (t: number | null) => t === null ? "—" : t.toFixed(3).replace(".", ",")
const reac = (c: Corredor) => c.reacao === null ? "—" : c.queimou ? `${seg(c.reacao)} (queimou)` : seg(c.reacao)

export function desenharArrancada(x: CanvasRenderingContext2D, W: number, H: number, e: EstadoArrancada) {
  const s = H / 540, L = W / s, a = e.a
  x.save(); x.scale(s, s)
  x.textBaseline = "alphabetic"; x.textAlign = "center"
  x.shadowColor = "rgba(0,0,0,.7)"; x.shadowBlur = 6
  if (a.fase === "fim") { placar(x, L, e); x.restore(); return }
  arvore(x, L / 2 + 250, 70, a)
  x.textAlign = "center"
  if (a.fase === "preparar" || a.fase === "arvore") {
    x.font = "bold 22px system-ui"; x.fillStyle = "#fde68a"
    x.fillText(a.fase === "preparar" ? "NA LINHA" : "ATENÇÃO…", L / 2, 120)
    x.font = "13px system-ui"; x.fillStyle = "#e5e7eb"
    x.fillText("Saia na verde. Andar antes é queimar (luz vermelha).", L / 2, 142)
    x.fillText("Dica: segure a embreagem e o gás para subir o giro, e solte na verde.", L / 2, 160)
  } else {
    const j = a.jog, t = j.saiuEm === null ? null : j.t402 ?? a.t - j.saiuEm
    x.font = "bold 34px ui-monospace, monospace"; x.fillStyle = j.queimou ? "#f87171" : "#fff"
    x.fillText(seg(t), L / 2, 120)
    x.font = "bold 13px system-ui"; x.fillStyle = j.queimou ? "#f87171" : j.reacao !== null && j.reacao <= ARRANCADA.perfeita + 0.2 ? "#4ade80" : "#e5e7eb"
    x.fillText(j.queimou ? "QUEIMOU · LUZ VERMELHA" : j.reacao === null ? "VAI! VERDE" : `REAÇÃO ${seg(j.reacao)}`, L / 2, 140)
    // as duas faixas até a chegada
    x.shadowBlur = 0
    const bw = 300, bx = L / 2 - bw / 2
    const faixa = (rot: string, c: Corredor, y: number, cor: string) => {
      x.fillStyle = "rgba(0,0,0,.5)"; x.fillRect(bx, y, bw, 10)
      x.fillStyle = cor; x.fillRect(bx, y, bw * Math.max(0, Math.min(1, c.s / ARRANCADA.distancia)), 10)
      x.fillStyle = "#e5e7eb"; x.font = "bold 11px system-ui"; x.textAlign = "right"; x.fillText(rot, bx - 8, y + 9)
      x.textAlign = "left"; x.fillText(c.t402 !== null ? seg(c.t402) : `${Math.max(0, Math.round(ARRANCADA.distancia - c.s))} m`, bx + bw + 8, y + 9)
    }
    faixa("VOCÊ", a.jog, 152, "#facc15")
    faixa(e.rival, a.rival, 168, "#60a5fa")
    x.shadowBlur = 6
  }
  x.restore()
}

/** A árvore: três amarelas, a verde e a vermelha (queimou), numa coluna. */
function arvore(x: CanvasRenderingContext2D, cx: number, y: number, a: Arrancada) {
  x.shadowBlur = 0
  x.fillStyle = "rgba(15,15,15,.85)"; x.fillRect(cx - 22, y - 14, 44, 148)
  const luz = (cy: number, acesa: boolean, cor: string) => {
    x.beginPath(); x.arc(cx, cy, 12, 0, 2 * Math.PI)
    x.fillStyle = acesa ? cor : "rgba(255,255,255,.08)"; x.fill()
    if (acesa) { x.shadowColor = cor; x.shadowBlur = 16; x.fill(); x.shadowBlur = 0; x.shadowColor = "rgba(0,0,0,.7)" }
  }
  for (let k = 0; k < ARRANCADA.amarelas; k++) luz(y + 6 + k * 28, a.fase === "arvore" && a.acesas > k, "#facc15")
  luz(y + 6 + 3 * 28, a.verde && !a.jog.queimou, "#22c55e")
  luz(y + 6 + 4 * 28, a.jog.queimou, "#ef4444")
  x.shadowBlur = 6
}

function placar(x: CanvasRenderingContext2D, L: number, e: EstadoArrancada) {
  const a = e.a, w = 460, h = 250, px = L / 2 - w / 2, py = 110
  x.shadowBlur = 0
  x.fillStyle = "rgba(0,0,0,.74)"; x.fillRect(px, py, w, h)
  x.fillStyle = "#facc15"; x.fillRect(px, py, w, 3)
  x.textAlign = "center"
  const titulo = a.jog.queimou ? "QUEIMOU · LUZ VERMELHA" : a.vencedor === "jogador" ? "VOCÊ VENCEU!" : a.vencedor === "rival" ? "O RIVAL VENCEU" : "EMPATE"
  x.font = "bold 24px system-ui"; x.fillStyle = a.vencedor === "jogador" ? "#4ade80" : "#f87171"
  x.fillText(titulo, L / 2, py + 36)
  const dif = total(a.jog) - total(a.rival)
  x.font = "13px system-ui"; x.fillStyle = "#e5e7eb"
  if (a.rival.queimou && !a.jog.queimou) x.fillText("o rival queimou a largada (luz vermelha)", L / 2, py + 56)
  else if (Number.isFinite(dif)) x.fillText(`por ${seg(Math.abs(dif))} s (reação + tempo)`, L / 2, py + 56)
  // a tabela
  const c1 = px + 150, c2 = px + 290, c3 = px + 400
  x.font = "bold 11px system-ui"; x.fillStyle = "rgba(229,231,235,.7)"
  x.fillText("VOCÊ", c2, py + 82); x.fillText(e.rival, c3, py + 82)
  const linhas: [string, string, string][] = [
    ["Reação", reac(a.jog), reac(a.rival)],
    ["60 pés (18 m)", seg(a.jog.t60), seg(a.rival.t60)],
    ["201 m", seg(a.jog.t201), seg(a.rival.t201)],
    ["402 m", seg(a.jog.t402), seg(a.rival.t402)],
    ["Velocidade", a.jog.v402 === null ? "—" : `${Math.round(a.jog.v402)} km/h`, a.rival.v402 === null ? "—" : `${Math.round(a.rival.v402)} km/h`],
  ]
  linhas.forEach(([r, v1, v2], k) => {
    const y = py + 104 + k * 22
    x.textAlign = "right"; x.font = "13px system-ui"; x.fillStyle = "#e5e7eb"; x.fillText(r, c1, y)
    x.textAlign = "center"; x.font = "bold 13px ui-monospace, monospace"; x.fillStyle = "#fff"; x.fillText(v1, c2, y)
    x.fillStyle = "#bfdbfe"; x.fillText(v2, c3, y)
  })
  x.textAlign = "center"; x.font = "12px system-ui"
  x.fillStyle = e.novoRecorde ? "#4ade80" : "rgba(229,231,235,.8)"
  x.fillText(e.novoRecorde ? "NOVO RECORDE neste carro!" : e.recorde ? `Recorde neste carro: ${seg(e.recorde.et)} s a ${Math.round(e.recorde.v402)} km/h` : "Sem recorde ainda (queimar não vale)", L / 2, py + h - 30)
  x.fillStyle = "rgba(229,231,235,.75)"
  x.fillText("Enter corre de novo · Esc lobby", L / 2, py + h - 12)
  x.shadowBlur = 6
}
