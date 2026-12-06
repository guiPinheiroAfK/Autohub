// AutoDash V4 — HUD do modo Trânsito (estudo 10-trafego.md), por cima do HUD de sempre e na
// mesma escala (960×540): pontos, combo com a barra do tempo que sobra, volta n/3, o
// "QUASE! +400 x2" de cada passagem raspando e o placar no fim da prova.
import { PLACAR, type Placar, type RecordeTransito } from "./trafego"

const pts = (n: number) => Math.round(n).toLocaleString("pt-BR")
const seg = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, "0").replace(".", ",")}`

export interface EstadoTransito {
  placar: Placar
  /** O recorde de antes desta prova (null sem recorde). */
  recorde: RecordeTransito | null
  /** Esta prova bateu o recorde. */
  novo: boolean
  /** Relógio do mundo (o QUASE fica 1,2 s na tela). */
  t: number
}

export function desenharTransito(x: CanvasRenderingContext2D, W: number, H: number, e: EstadoTransito) {
  const s = H / 540, L = W / s, pl = e.placar
  x.save(); x.scale(s, s)
  x.textAlign = "center"; x.textBaseline = "alphabetic"
  x.shadowColor = "rgba(0,0,0,.7)"; x.shadowBlur = 6
  // pontos e volta, logo abaixo do retrovisor (que ocupa o alto do meio até ~78)
  const y = 108
  x.font = "bold 30px ui-monospace, monospace"; x.fillStyle = "#fde047"
  x.fillText(`${pts(pl.pontos)}`, L / 2, y)
  x.font = "bold 11px system-ui"; x.fillStyle = "#e5e7eb"
  const volta = Math.min(PLACAR.voltas, pl.voltas.length + 1)
  x.fillText(`PONTOS · VOLTA ${volta}/${PLACAR.voltas}${e.recorde ? ` · RECORDE ${pts(e.recorde.pontos)}` : ""}`, L / 2, y + 16)
  // combo: o multiplicador e quanto tempo falta para o próximo QUASE
  if (pl.combo > 0) {
    x.font = "bold 16px system-ui"; x.fillStyle = "#fb923c"
    x.fillText(`COMBO x${pl.combo + 1}`, L / 2, y + 38)
    x.shadowBlur = 0
    x.fillStyle = "rgba(0,0,0,.45)"; x.fillRect(L / 2 - 60, y + 44, 120, 5)
    x.fillStyle = "#fb923c"; x.fillRect(L / 2 - 60, y + 44, 120 * Math.max(0, pl.comboT / PLACAR.janela), 5)
    x.shadowBlur = 6
  }
  // o último QUASE, subindo e sumindo
  const u = pl.ultimo, idade = u ? e.t - u.t : Infinity
  if (u && idade < 1.2 && !pl.fim) {
    x.globalAlpha = 1 - idade / 1.2
    x.font = "bold 26px system-ui"; x.fillStyle = "#fde047"
    x.fillText(`QUASE! +${pts(u.pontos)}  x${u.mult}`, L / 2, 230 - idade * 30)
    x.globalAlpha = 1
  }
  if (pl.fim) placarFinal(x, L, e)
  x.restore()
}

function placarFinal(x: CanvasRenderingContext2D, L: number, e: EstadoTransito) {
  const pl = e.placar, w = 360, h = 190, px = L / 2 - w / 2, py = 190
  x.shadowBlur = 0
  x.fillStyle = "rgba(0,0,0,.72)"; x.fillRect(px, py, w, h)
  x.fillStyle = "#fde047"; x.fillRect(px, py, w, 3)
  x.textAlign = "center"; x.fillStyle = e.novo ? "#4ade80" : "#fff"; x.font = "bold 18px system-ui"
  x.fillText(e.novo ? "NOVO RECORDE!" : "FIM DA PROVA", L / 2, py + 30)
  x.font = "bold 40px ui-monospace, monospace"; x.fillStyle = "#fde047"
  x.fillText(pts(pl.pontos), L / 2, py + 76)
  x.font = "13px system-ui"; x.fillStyle = "#e5e7eb"
  const total = pl.voltas.reduce((a, b) => a + b, 0)
  x.fillText(`${pl.quase} QUASE · maior combo x${pl.maiorCombo + 1} · ${pl.batidas} batida${pl.batidas === 1 ? "" : "s"}`, L / 2, py + 104)
  x.fillText(`${PLACAR.voltas} voltas em ${seg(total)}`, L / 2, py + 124)
  if (e.recorde && !e.novo) x.fillText(`Recorde: ${pts(e.recorde.pontos)} pontos`, L / 2, py + 144)
  x.fillStyle = "rgba(229,231,235,.75)"; x.font = "12px system-ui"
  x.fillText("Enter corre de novo · O troca o modo · Esc lobby", L / 2, py + 174)
}
